import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const app = readFileSync(new URL('../preview-live/index.html', import.meta.url), 'utf8');
const migration = readFileSync(new URL('../supabase/migrations/20261214130801_restore_owner_select_on_merchants.sql', import.meta.url), 'utf8');

test('preview auth callback stays on the exact preview origin and preserves locale-review mode', () => {
  assert.match(app, /const REDIRECT=window\.location\.origin\+window\.location\.pathname\+window\.location\.search;/);
  assert.doesNotMatch(app, /const REDIRECT='https:\/\/jadookay\.github\.io\/ai-merchant-os\/preview-live\//);
});

test('language review remains available without an injected blocking notice', () => {
  assert.doesNotMatch(app, /aibosLocaleReviewNotice|PREVIEW REVIEW ONLY/);
  assert.match(app, /function isIsolatedLocaleReviewPreview\(\)/);
});

test('merchant owners can read their own merchant profile without widening team access', () => {
  assert.match(migration, /on public\.merchants\s+for select\s+to authenticated\s+using\s*\(\(select auth\.uid\(\)\) = user_id\)/i);
  assert.match(migration, /merchants_owner_select/);
});

test('Android wrapper displays a retry surface instead of a blank page on main-frame load failure', () => {
  const activity = readFileSync(new URL('../android/app/src/main/java/rw/jadookay/aibos/MainActivity.java', import.meta.url), 'utf8');
  assert.ok(activity.includes('https://appassets.androidplatform.net/index.html'));
  assert.ok(activity.includes('shouldInterceptRequest'));
  assert.ok(activity.includes('getAssets().open(relative)'));
  assert.match(activity, /Retry AIBOSX/);
  assert.match(activity, /onReceivedHttpError/);
});

test('Android WebView does not present a blank startup: it verifies a visible entry surface and exposes recovery', () => {
  const activity = readFileSync(new URL('../android/app/src/main/java/rw/jadookay/aibos/MainActivity.java', import.meta.url), 'utf8');
  assert.match(activity, /DOM_ENTRY_SURFACE_VISIBLE=/);
  assert.match(activity, /visible\('authScreen'\)\|\|visible\('appRoot'\)\|\|visible\('onboardingScreen'\)/);
  assert.match(activity, /STARTUP_TIMEOUT/);
  assert.match(activity, /Open sign-in in browser/);
  assert.match(activity, /loadInProgress/);
  assert.match(activity, /onConsoleMessage/);
});

test('Android CI includes a real emulator launch and requires the login surface to render', () => {
  const workflow = readFileSync(new URL('../.github/workflows/build-android-apk.yml', import.meta.url), 'utf8');
  assert.match(workflow, /reactivecircus\/android-emulator-runner@v2/);
  const smoke = readFileSync(new URL('../scripts/android-emulator-smoke.sh', import.meta.url), 'utf8');
  assert.match(smoke, /DOM_ENTRY_SURFACE_VISIBLE=true/);
  assert.match(workflow, /assets\/index\.html/);
  assert.match(workflow, /AIBOSX-APK10-Package-Evidence/);
  assert.match(workflow, /aibosx-android-\$\{\{ matrix\.label \}\}\.png/);
  assert.match(workflow, /profile: pixel_2[\s\S]*?memory_mb: 2048/);
  assert.match(workflow, /profile: pixel_4[\s\S]*?memory_mb: 3072/);
  assert.match(workflow, /memory_mb: 1024[\s\S]*?label: low-memory/);
  assert.match(smoke, /^set -eu$/m); // emulator smoke script is explicitly POSIX sh
  assert.match(smoke, /am send-trim-memory rw\.jadookay\.aibos\.preview RUNNING_LOW/);
  assert.match(smoke, /Capture full system \+ WebView diagnostics/);
  assert.match(smoke, /dumpsys webviewupdate/);
  assert.match(smoke, /did not remain alive after launch/);
  assert.match(smoke, /pidof rw\.jadookay\.aibos\.preview/);
  assert.match(workflow, /android-device-matrix:[\s\S]*?needs: build/);
  assert.equal((workflow.match(/api-level: 34/g)||[]).length,1);
  assert.match(workflow, /target: google_apis/);
  assert.match(workflow, /emulator-boot-timeout: 900/);
  assert.doesNotMatch(workflow,/api-level: 35/);
});

test('startup races authentication CDNs and prepares local storage before waiting for the auth SDK', () => {
  assert.match(app, /Promise\.any\(sources\.map\(load\)\)/);
  assert.match(app, /const offlineReady=sheriWithTimeout\(sheriOfflineInit\(\)/);
  assert.ok(app.indexOf('const offlineReady=sheriWithTimeout(sheriOfflineInit()') < app.indexOf('try{await sheriInitSupabase();}'));
});

test('logout returns to the sign-in screen without reloading the full application', () => {
  assert.match(app, /async function signOut\(\)[\s\S]*?showSignIn\(\)/);
  assert.match(app, /if\(event==='SIGNED_OUT'\)\{session=null;sheriLastAuthedSessionKey=null;sheriDeviceSessionCache\.clear\(\);showSignIn\(\);\}/);
  assert.doesNotMatch(app, /if\(event==='SIGNED_OUT'\)location\.reload\(\)/);
});
