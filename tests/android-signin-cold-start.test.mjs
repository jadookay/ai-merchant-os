import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const activity = fs.readFileSync(new URL('../android/app/src/main/java/rw/jadookay/aibos/MainActivity.java', import.meta.url), 'utf8');
const gradle = fs.readFileSync(new URL('../android/app/build.gradle', import.meta.url), 'utf8');
const workflow = fs.readFileSync(new URL('../.github/workflows/build-android-apk.yml', import.meta.url), 'utf8');
const emulator = fs.readFileSync(new URL('../scripts/verify-android-emulator.sh', import.meta.url), 'utf8');

test('Android reveals the locally rendered sign-in shell immediately at first paint', () => {
  assert.match(activity, /startupContentCommitted = true/);
  assert.match(activity, /NATIVE_FIRST_PAINT_REVEALED=true/);
  assert.match(activity, /if \(!startupVerified && !startupContentCommitted && webView != null && !pageLoadFailed\)/);
  assert.match(activity, /if \(startupVerified \|\| startupContentCommitted \|\| webView == null\) return/);
  assert.match(activity, /\(!startupVerified && !startupContentCommitted && !loadInProgress\) \|\| pageLoadFailed/);
  assert.match(activity, /STARTUP_TIMEOUT_RECHECK/);
  assert.match(activity, /verifyEntrySurface\(webView, "STARTUP_TIMEOUT_DOM_ENTRY_SURFACE_VISIBLE", 0, 12, false\)/);
  assert.match(activity, /private void verifyEntrySurface\(/);
  assert.match(activity, /return visible\('authScreen'\)\|\|visible\('appRoot'\)\|\|visible\('onboardingScreen'\)/);
  assert.doesNotMatch(activity, /window\.__AIBOSX_APP_BOOT_READY===true/, 'entry-screen visibility must not wait for all app scripts to finish');
  assert.match(activity, /handler\.removeCallbacks\(startupRecoveryFallback\)/);
  assert.match(activity, /hideRecovery\(\)/);
  assert.match(activity, /if \("true"\.equals\(value\)\)/);
  assert.match(emulator,/NATIVE_FIRST_PAINT_REVEALED=true/);
  assert.match(emulator,/OFFLINE_LAUNCH_OK=1/);
  assert.match(emulator,/Killing .*fonts\.provider\.FontsProvider/);
});

test('slow first paint receives repeated DOM checks rather than an immediate false recovery screen', () => {
  assert.match(activity, /verifyEntrySurface\(view, "DOM_ENTRY_SURFACE_VISIBLE_EARLY", 0, 5, false\)/);
  assert.match(activity, /verifyEntrySurface\(view, "DOM_ENTRY_SURFACE_VISIBLE", 0, 16, true\)/);
  assert.match(activity, /postDelayed\(\(\) -> verifyEntrySurface\(target, stage, attempt \+ 1, maxAttempts, recoverOnFailure\), 90L\)/);
  assert.match(activity, /setSaveFormData\(true\)/);
  assert.match(activity, /IMPORTANT_FOR_AUTOFILL_YES/);
  assert.match(activity, /startupRecoveryFallback = \(\) ->/);
  assert.match(activity, /postDelayed\(startupRecoveryFallback, 2500L\)/);
  assert.match(activity, /postDelayed\(startupTimeout, 7000\)/);
  assert.match(activity, /STARTUP_STILL_RENDERING/);
  assert.match(activity, /setFocusableInTouchMode\(true\)/);
  assert.match(activity, /WEBVIEW_AUTOFILL_ENABLED=true/);
});

test('V15 retains the original AIBOSX package identity and offline PIN native bridge', () => {
  assert.match(gradle, /applicationId 'rw\.jadookay\.aibos'/);
  assert.match(gradle, /versionCode 15/);
  assert.match(workflow, /AIBOSX-V15-Migration-Debug/);
  assert.match(workflow, /test \"\$PACKAGE\" = \"rw\.jadookay\.aibos\"/);
  assert.match(emulator, /PACKAGE=rw\.jadookay\.aibos/);
  for (const method of ['setOfflinePin', 'getOfflinePinProfile', 'verifyOfflinePin', 'storeOfflineSession', 'getOfflineSession']) {
    assert.ok(activity.includes(method), `Missing native offline PIN method: ${method}`);
  }
});

const androidEntry = fs.readFileSync(new URL('../preview-live/android-entry.html', import.meta.url), 'utf8');

test('Android entry renders the sign-in shell before ordered app scripts execute', () => {
  assert.match(activity, /LOCAL_APP_URL = "https:\\/\\/appassets\\.androidplatform\\.net\\/assets\\/preview-live\\/android-entry\\.html"/);
  const tags = [...androidEntry.matchAll(/<script\\b([^>]*)>/gi)];
  assert.ok(tags.length >= 20, 'Android entry must retain the complete application script chain');
  for (const [, attrs] of tags) {
    assert.match(attrs, /\\bdefer\\b/, 'every Android script must defer until the HTML sign-in shell is parsed');
    const src = attrs.match(/\\bsrc=["']([^"']+)["']/i)?.[1];
    assert.ok(src, 'Android entry scripts must be external assets');
    const localPath = new URL('../preview-live/' + src.split('?')[0], import.meta.url);
    assert.ok(fs.existsSync(localPath), 'deferred Android script asset must be bundled: ' + src);
  }
  assert.match(androidEntry, /id="authScreen"/);
  assert.match(androidEntry, /id="authSignInBtn"/);
  assert.match(androidEntry, /id="aibosx-offline-pin-v1"/);
});
