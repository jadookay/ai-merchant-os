import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = path => readFileSync(new URL(path, import.meta.url), 'utf8');
const html = read('../preview-live/index.html');
const java = read('../android/app/src/main/java/rw/jadookay/aibos/MainActivity.java');
const gradle = read('../android/app/build.gradle');
const emulator = read('../scripts/verify-android-emulator.sh');
const payroll = read('../preview-live/payroll.js');
const contractors = read('../preview-live/contractors.js');
const migrationTests = read('./offline-sensitive-drafts.test.mjs');
const outboxTest = read('./browser/offline-outbox-restart-recovery.mjs');

test('1. APK launches its bundled app shell without a network request for the document', () => {
  assert.match(java, /LOCAL_APP_URL\s*=\s*"https:\/\/appassets\.androidplatform\.net\/assets\/preview-live\/index\.html"/);
  assert.match(java, /webView\.loadUrl\(LOCAL_APP_URL\)/);
  assert.match(java, /new WebViewAssetLoader\.Builder\(\)/);
  assert.match(gradle, /from\(rootProject\.file\("\.\.\/preview-live"\)\)/);
  assert.match(gradle, /copyPreviewWebAssets/);
  assert.match(gradle, /copyPreviewLocaleAssets/);
  assert.match(java, /SERVICE_WORKER_LOCAL_ASSET/);
});

test('2. Offline PIN is device-bound, four digits, rate-limited and unavailable while online', () => {
  assert.match(java, /pin\.matches\("\[0-9\]\{4\}"\)/);
  assert.match(java, /AndroidKeyStore/);
  assert.match(java, /aibosx_offline_pin_hmac_v1/);
  assert.match(java, /OFFLINE_PIN_VALIDITY_MS\s*=\s*30L\s*\*\s*24L\s*\*\s*60L\s*\*\s*60L\s*\*\s*1000L/);
  assert.match(java, /!hasValidatedNetwork\(\)/);
  assert.match(java, /attempts\s*<\s*5/);
  assert.match(java, /locked_until/);
  assert.match(java, /Cipher\.getInstance\("AES\/GCM\/NoPadding"\)/);
  assert.match(java, /OFFLINE_SESSION_KEY_ALIAS/);
  assert.match(java, /session_user_id/);
  assert.match(java, /session_merchant_id/);
  assert.match(html, /bridge\(\)\?\.verifyOfflinePin\?\.\(pin,profile\.userId,profile\.merchantId\)/);
  assert.match(html, /bridge\(\)\?\.getOfflineSession\?\.\(\)/);
});

test('3. PIN unlock requires a complete, same-user, same-merchant, same-device snapshot', () => {
  assert.match(html, /await sheriSaveSnapshot\(\)/);
  assert.match(html, /await sheriSaveAccountingSnapshot\(\)/);
  assert.match(html, /offline_snapshot:/);
  assert.match(html, /snapshot\.user_id!==profile\.userId/);
  assert.match(html, /snapshot\.device_id!==device\.id/);
  assert.match(html, /cached\.user_id===profile\.userId/);
  assert.match(html, /merchantProfileComplete\(state\.merchant\)/);
  assert.match(html, /await sheriLoadLocalSnapshot\(profile\.merchantId\)/);
  assert.match(html, /await sheriLoadAccountingSnapshot\(profile\.merchantId\)/);
});

test('4. Offline work is durable and private drafts stay encrypted; protected payments stay online-only', () => {
  assert.match(html, /indexedDB\.open\(SHERI_LOCAL_DB,SHERI_LOCAL_DB_VERSION\)/);
  assert.match(html, /await sheriPut\('outbox',key/);
  assert.match(html, /if\(!navigator\.onLine\)/);
  assert.match(html, /sheriLoadLocalSnapshot\(mId\)/);
  assert.match(html, /bridge\.encryptOfflineDraft/);
  assert.match(html, /ciphertext:encrypted/);
  assert.match(payroll, /sheriStoreSecureDraft\('payroll_employee_draft'/);
  assert.match(contractors, /sheriStoreSecureDraft\('contractor_draft'/);
  assert.match(payroll, /payrollIsOffline\(\)\)throw new Error\(t\('offlineOnlineOnly'\)\)/);
  assert.match(contractors, /offlineOnlineOnly/);
});

test('5. Session continuity has explicit PIN unlock after app restart; emulator must not mislabel a shell test as authenticated proof', () => {
  assert.match(java, /getOfflineSession\(\)/);
  assert.match(java, /offlinePinUnlockUntil/);
  assert.match(html, /async function unlockWithPin\(\)/);
  assert.match(html, /aibosxOfflinePinButton/);
  assert.match(emulator, /AIRPLANE_MODE_COLD_RESTART_ENTRY_SURFACE_VISIBLE=true/);\n  assert.match(emulator, /adb reboot/);\n  assert.match(emulator, /AIRPLANE_MODE_OS_REBOOT_ENTRY_SURFACE_VISIBLE=true/);
  assert.match(emulator, /does not claim an authenticated merchant workspace was/);
  assert.doesNotMatch(emulator, /AUTHENTICATED_OFFLINE_SESSION_VERIFIED=true/);
});

test('6. Reconnection verifies saved credentials before synchronization; PIN-only sessions cannot sync or heartbeat', () => {
  assert.match(html, /async function restoreVerifiedSessionOnReconnect\(\)/);
  assert.match(html, /client\.auth\.setSession\(\{access_token:tokens\.accessToken,refresh_token:tokens\.refreshToken\}\)/);
  assert.match(html, /if\(window\.__SHERI_OFFLINE_PIN_SESSION\)return false/);
  assert.match(html, /if\(window\.__SHERI_OFFLINE_PIN_SESSION\)return false;return originalHeartbeat/);
  assert.match(html, /window\.addEventListener\('online',[\s\S]*restoreVerifiedSessionOnReconnect/);
  assert.match(outboxTest, /Reload while offline/);
  assert.match(outboxTest, /lost response/);
  assert.match(outboxTest, /same transaction ID/);
  assert.match(migrationTests, /atomic migration restore writes real business rows and encrypted draft envelopes/);
});

test('migration restore test uses semantic business rows; marker-only ADB check is explicitly labelled as a marker check', () => {
  assert.match(migrationTests, /sales:\[\{key:'sale-1'/);
  assert.match(migrationTests, /products:\[\{key:'product-1'/);
  assert.match(migrationTests, /ciphertext:'AES-GCM:test-ciphertext'/);
  assert.match(emulator, /MIGRATION_REL="app_webview\/Default\/IndexedDB\/aibosx_migration_test"/);
  assert.match(emulator, /ANDROID_INDEXEDDB_MARKER_ROUNDTRIP_ONLY=true/);
});
