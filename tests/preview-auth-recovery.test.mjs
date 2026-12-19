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

// Guard the offline trusted-device fallback and its online reauthorization independently of live Supabase availability.
test('offline restart restores only a previously authorized workspace on the same device', () => {
  assert.match(app, /const SHERI_OFFLINE_AUTH_KEY='aibosx_offline_authorized_v1'/);
  assert.match(app, /function sheriRememberOfflineAuthorization\(userId,merchantId\)/);
  assert.match(app, /function sheriClearOfflineAuthorization\(merchantId=null\)/);
  assert.match(app, /async function sheriRestoreOfflineWorkspace\(\)/);
  assert.match(app, /record\.device_id!==sheriDeviceIdentity\(\)\.id/);
  assert.match(app, /cachedUser!==record\.user_id/);
  assert.match(app, /if\(refreshed&&navigator\.onLine&&sess\.access_token\)/);
  assert.match(app, /if\(await sheriRestoreOfflineWorkspace\(\)\)\{/);
  assert.match(app, /sheriGet\('meta','offline_snapshot:'\+record\.merchant_id\)/);
  assert.match(app, /snapshot\.version!==1\|\|snapshot\.user_id!==record\.user_id\|\|snapshot\.device_id!==record\.device_id/);
  assert.match(app, /if\(refreshed&&navigator\.onLine&&sess\.access_token\)/);
  assert.match(app, /await sheriSaveSnapshot\(\);\s*await sheriSaveAccountingSnapshot\(\);[\s\S]*?sheriPut\('meta','offline_snapshot:'/);
  assert.match(app, /if\(sheriRememberOfflineAuthorization\(sess\.user\.id,state\.merchant\.id\)\)/);
  assert.match(app, /return !sheriAccountingRefreshError;/);
  const markerPosition = app.indexOf('sheriRememberOfflineAuthorization(sess.user.id,state.merchant.id)');
  const refreshPosition = app.indexOf('loadAll(true,true,localLoaded).then(async refreshed=>');
  assert.ok(markerPosition > refreshPosition, 'trusted offline authorization must be written only after the complete refresh and durable snapshot');
  assert.match(app, /window\.addEventListener\('online',async\(\)=>\{/);
  assert.match(app, /await sheriInitSupabase\(\)/);
  assert.match(app, /if\(restored\?\.data\?\.session\)await onAuthed\(restored\.data\.session\)/);
  assert.match(app, /async function signOut\(\)\{\s* sheriPerfMark\('signout-start'\);\s* sheriClearOfflineAuthorization\(\);/);
  assert.match(app, /async function sheriClearMerchantLocalData\(merchantId\)\{\s* sheriClearOfflineAuthorization\(merchantId\);/);
});

test('Android offline detection uses validated native connectivity rather than stale WebView onLine state', () => {
  const activity = readFileSync(new URL('../android/app/src/main/java/rw/jadookay/aibos/MainActivity.java', import.meta.url), 'utf8');
  const manifest = readFileSync(new URL('../android/app/src/main/AndroidManifest.xml', import.meta.url), 'utf8');
  assert.ok(activity.includes('public boolean isNetworkConnected()'));
  assert.match(activity, /NET_CAPABILITY_VALIDATED/);
  assert.match(activity, /Settings\.Global\.AIRPLANE_MODE_ON/);
  assert.match(activity, /registerDefaultNetworkCallback/);
  assert.match(activity, /NATIVE_VALIDATED_NETWORK=/);
  assert.match(manifest, /android.permission.ACCESS_NETWORK_STATE/);
  assert.match(app, /aibosx-native-network-state/);
  assert.ok(app.includes('native.isNetworkConnected()===true'));
});

test('trusted device authorization falls back only for transport failures and never explicit device revocation', () => {
  assert.ok(app.includes('function sheriHasTrustedOfflineAuthorization(userId,merchantId)'));
  assert.ok(app.includes('if(!explicitDenial&&sheriHasTrustedOfflineAuthorization(session.user.id,merchantId))'));
  assert.ok(app.includes('if(explicitDenial)await sheriClearMerchantLocalData(merchantId)'));
  assert.ok(app.includes("state.currentMembership?.status==='active'"));
});

test('saved owner credentials expose standard password-manager autofill hints', () => {
  assert.match(app, /id="authEmail"[^>]*autocomplete="username"/);
  assert.match(app, /id="authPassword"[^>]*type="password" autocomplete="current-password"/);
  assert.match(app, /id="keepMeLoggedIn"[^>]*checked/);
});

test('Android wrapper displays a retry surface instead of a blank page on main-frame load failure', () => {
  const activity = readFileSync(new URL('../android/app/src/main/java/rw/jadookay/aibos/MainActivity.java', import.meta.url), 'utf8');
  assert.ok(activity.includes('ai-merchant-os-locale-preview/preview-live/?aibos_locale_review=1'));
  assert.match(activity, /Retry AIBOSX/);
  assert.match(activity, /onReceivedHttpError/);
});

test('Android WebView does not present a blank startup: it verifies a visible entry surface and exposes recovery', () => {
  const activity = readFileSync(new URL('../android/app/src/main/java/rw/jadookay/aibos/MainActivity.java', import.meta.url), 'utf8');
  assert.ok(activity.includes('verifyEntrySurface(view, "DOM_ENTRY_SURFACE_VISIBLE", 0, 7, true)'));
  assert.ok(activity.includes('NATIVE_FIRST_PAINT_REVEALED=true'));
  assert.match(activity, /visible\('authScreen'\)\|\|visible\('appRoot'\)\|\|visible\('onboardingScreen'\)/);
  assert.match(activity, /STARTUP_TIMEOUT/);
  assert.match(activity, /Open sign-in in browser/);
  assert.match(activity, /loadInProgress/);
  assert.match(activity, /onConsoleMessage/);
});

test('Android CI includes a real emulator launch and requires the login surface to render', () => {
  const workflow = readFileSync(new URL('../.github/workflows/build-android-apk.yml', import.meta.url), 'utf8');
  assert.match(workflow, /reactivecircus\/android-emulator-runner@v2/);
  const emulatorScript = readFileSync(new URL('../scripts/verify-android-emulator.sh', import.meta.url), 'utf8');
  assert.match(workflow, /script:\s+bash scripts\/verify-android-emulator\.sh/);
  assert.match(emulatorScript, /DOM_ENTRY_SURFACE_VISIBLE_EARLY=true\|DOM_ENTRY_SURFACE_VISIBLE=true/);
  assert.match(emulatorScript, /WEBVIEW_FIRST_PAINT_MS=/);
  assert.match(emulatorScript, /NATIVE_DOCUMENT_BRIDGE_READY=true/);
  assert.match(emulatorScript, /aibosx-android-startup\.png/);
  assert.match(emulatorScript, /cmd connectivity airplane-mode enable/);
  assert.match(emulatorScript, /AIRPLANE_MODE_COLD_RESTART_ENTRY_SURFACE_VISIBLE=true/);
});

test('offline restore APK uses a fresh side-by-side package identity', () => {
  const gradle = readFileSync(new URL('../android/app/build.gradle', import.meta.url), 'utf8');
  const workflow = readFileSync(new URL('../.github/workflows/build-android-apk.yml', import.meta.url), 'utf8');
  const emulatorScript = readFileSync(new URL('../scripts/verify-android-emulator.sh', import.meta.url), 'utf8');
  assert.ok(gradle.includes("applicationId 'rw.jadookay.aibos.preview.offlinerestore.testv15'"));
  assert.match(gradle, /versionCode 15/);
  assert.ok(workflow.includes("rw.jadookay.aibos.preview.offlinerestore.testv15"));
  assert.ok(emulatorScript.includes("PACKAGE=rw.jadookay.aibos.preview.offlinerestore.testv15"));
});
