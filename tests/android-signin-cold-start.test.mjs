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
  assert.match(activity, /if \(!startupVerified && !startupContentCommitted && webView != null\)/);
  assert.match(activity, /if \(startupVerified \|\| startupContentCommitted \|\| webView == null\) return/);
  assert.match(activity, /STARTUP_TIMEOUT_RECHECK/);
  assert.match(activity, /verifyEntrySurface\(webView, "STARTUP_TIMEOUT_DOM_ENTRY_SURFACE_VISIBLE", 0, 9, true\)/);
  assert.match(activity, /private void verifyEntrySurface\(/);
  assert.match(activity, /visible\('authScreen'\)\|\|visible\('appRoot'\)\|\|visible\('onboardingScreen'\)/);
  assert.match(activity, /handler\.removeCallbacks\(startupRecoveryFallback\)/);
  assert.match(activity, /hideRecovery\(\)/);
  assert.match(activity, /NATIVE_SIGNIN_SURFACE_FORCED=/);
  assert.match(activity, /verifyEntrySurface\(view, "DOM_ENTRY_SURFACE_VISIBLE_EARLY", 0, 8, true\)/);
  assert.match(emulator, /NATIVE_FIRST_PAINT_REVEALED=true/);
  assert.match(emulator, /OFFLINE_LAUNCH_OK=1/);
  assert.match(emulator, /Killing .*fonts\.provider\.FontsProvider/);
});

test('slow first paint receives repeated DOM checks rather than an immediate false recovery screen', () => {
  assert.match(activity, /verifyEntrySurface\(view, "DOM_ENTRY_SURFACE_VISIBLE", 0, 7, true\)/);
  assert.match(activity, /postDelayed\(\(\) -> verifyEntrySurface\(target, stage, attempt \+ 1, maxAttempts, recoverOnFailure\), 150L\)/);
  assert.match(activity, /startupRecoveryFallback = \(\) ->/);
  assert.match(activity, /postDelayed\(startupRecoveryFallback, 1500L\)/);
  assert.match(activity, /startupTimeout/);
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
