import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const html = readFileSync(new URL('../preview-live/index.html', import.meta.url), 'utf8');
const java = readFileSync(new URL('../android/app/src/main/java/rw/jadookay/aibos/MainActivity.java', import.meta.url), 'utf8');
const worker = readFileSync(new URL('../preview-live/shericeri_v14_4_aibos_sync_sw.js', import.meta.url), 'utf8');

test('offline PIN is a four-digit Android Keystore-backed verifier', () => {
  assert.match(java, /KeyStore\.getInstance\("AndroidKeyStore"\)/);
  assert.match(java, /Mac\.getInstance\("HmacSHA256"\)/);
  assert.match(java, /pin\.matches\("\[0-9\]\{4\}"\)/);
  assert.match(java, /MessageDigest\.isEqual\(expected, actual\)/);
  assert.match(java, /OFFLINE_PIN_VALIDITY_MS/);
  assert.match(java, /Cipher.getInstance\("AES\/GCM\/NoPadding"\)/);
  assert.match(java, /KeyProperties.KEY_ALGORITHM_AES/);
  assert.match(java, /public boolean setOfflinePin\(String pin, String userId, String merchantId\)/);
  assert.match(java, /public boolean verifyOfflinePin\(String pin, String userId, String merchantId\)/);
  assert.match(java, /public boolean storeOfflineSession\(String accessToken, String refreshToken, String userId, String merchantId\)/);
  assert.match(java, /public String getOfflineSession/);
  assert.match(java, /!hasValidatedNetwork\(\).*pin == null/);
  assert.match(java, /hasValidatedNetwork\(\).*pin == null/);
});

test('offline PIN is bound to the previously authorized user and merchant', () => {
  assert.match(java, /userId\.equals\(prefs\.getString\("user_id", ""\)\)/);
  assert.match(java, /merchantId\.equals\(prefs\.getString\("merchant_id", ""\)\)/);
  assert.match(html, /cached\.user_id===profile\.userId\|\|cached\.local_user_id===profile\.userId\|\|cached\.membership\?\.user_id===profile\.userId/);
  assert.match(html, /snapshot\.device_id!==device\.id/);
  assert.match(html, /snapshot\.user_id!==profile\.userId/);
  assert.match(html, /b\?\.verifyOfflinePin\?\.\(\.\.\.\(b\?\.isBrowserVault\?\[pin,profile\.userId,profile\.merchantId,sheriDeviceIdentity\(\)\.id\]:\[pin,profile\.userId,profile\.merchantId\]\)\)/);
});

test('PIN-only access restores local snapshots without creating a server session', () => {
  assert.match(html, /session=\{user:\{id:profile\.userId\},access_token:null,offlinePinUnlock:true\}/);
  assert.match(html, /window\.__SHERI_OFFLINE_PIN_SESSION=true/);
  assert.match(html, /if\(window\.__SHERI_OFFLINE_PIN_SESSION\)return false/);
  assert.match(html, /bridge\(\)\?\.getOfflineSession\?\.\(\)/);
  assert.match(html, /client\.auth\.setSession\(\{access_token:tokens\.accessToken,refresh_token:tokens\.refreshToken\}\)/);
  assert.match(html, /await onAuthed\(result\.data\.session\)/);
  assert.match(html, /event==='TOKEN_REFRESHED'[\s\S]*storeOfflineSession/);
  assert.match(html, /if\(window\.__SHERI_EXPLICIT_SIGNOUT_IN_PROGRESS\|\|!session\?\.access_token\|\|session\?\.user\?\.id!==userId\|\|state\.merchant\?\.id!==merchantId\)return false/);
  assert.match(html, /window\.__SHERI_EXPLICIT_SIGNOUT_IN_PROGRESS=true/);
  assert.match(html, /Sign in with your account password to verify access and synchronize pending transactions/);
});

test('offline PIN unlock marks the restored accounting snapshot ready before the first app render', () => {
  const start = html.indexOf('async function unlockWithPin(){');
  const end = html.indexOf('window.__AIBOSX_BROWSER_UNLOCK_VAULT', start);
  assert.ok(start >= 0 && end > start);
  const unlock = html.slice(start, end);
  const load = unlock.indexOf('await sheriLoadLocalSnapshot(profile.merchantId)');
  const ready = unlock.indexOf('sheriAccountingBaseReady=Array.isArray(state.accounts)&&Array.isArray(state.journalEntries)&&Array.isArray(state.journalLines)');
  const render = unlock.indexOf('render()');
  assert.ok(load >= 0 && ready > load && render > ready, 'reports and money views must render only after the offline accounting stores are restored');
});

test('PIN setup saves the local business snapshots before enabling unlock', () => {
  const setup = html.indexOf('async function maybeOfferPinSetup()');
  const snapshot = html.indexOf('await sheriSaveSnapshot();', setup);
  const accounting = html.indexOf('await sheriSaveAccountingSnapshot();', snapshot);
  const setPin = html.indexOf('b.setOfflinePin(...(b.isBrowserVault?[pin,session.user.id,state.merchant.id,sheriDeviceIdentity().id]:[pin,session.user.id,state.merchant.id]))', accounting);
  assert.ok(snapshot >= 0 && accounting > snapshot && setPin > accounting);
  assert.ok(html.indexOf('storeOfflineSession?.(...(bridge()?.isBrowserVault?', setPin) > setPin);
  assert.match(html, /function changeOfflinePin\(\)/);
  assert.match(html, /aibosxChangeOfflinePin/);
});

test('every Android offline PIN and encrypted-session call uses the native bridge argument contract', () => {
  const pinStart = html.indexOf('function ensureUnlockButton()');
  const pinEnd = html.indexOf('function ensureSettingsPinButton()', pinStart);
  const pinFlow = html.slice(pinStart, pinEnd);
  assert.match(pinFlow, /b\?\.setOfflinePin\?\.\(\.\.\.\(b\?\.isBrowserVault\?\[pin,session\.user\.id,state\.merchant\.id,sheriDeviceIdentity\(\)\.id\]:\[pin,session\.user\.id,state\.merchant\.id\]\)\)/);
  assert.doesNotMatch(pinFlow, /setOfflinePin\?\.\(pin,session\.user\.id,state\.merchant\.id,sheriDeviceIdentity\(\)\.id\)/);
  assert.doesNotMatch(pinFlow, /storeOfflineSession\?\.\(session\.access_token,session\.refresh_token,session\.user\.id,state\.merchant\.id,sheriDeviceIdentity\(\)\.id\)/);
  assert.match(pinFlow, /storeOfflineSession\?\.\(\.\.\.\(bridge\(\)\?\.isBrowserVault\?/);
  assert.match(java, /public boolean setOfflinePin\(String pin, String userId, String merchantId\)/);
  assert.match(java, /public boolean verifyOfflinePin\(String pin, String userId, String merchantId\)/);
  assert.match(java, /public boolean storeOfflineSession\(String accessToken, String refreshToken, String userId, String merchantId\)/);
});

test('explicit sign-out still exposes offline PIN unlock without loading Supabase', () => {
  const offlineGate = html.indexOf("if(sheriIsActuallyOffline()){", html.indexOf("(async function boot()"));
  const supabaseInit = html.indexOf("try{await sheriInitSupabase();sheriPerfMark('supabase-ready')", offlineGate);
  const helperExport = html.indexOf("window.__AIBOSX_ENSURE_OFFLINE_PIN_BUTTON=ensureUnlockButton");
  assert.ok(offlineGate >= 0, 'offline boot branch exists');
  assert.ok(supabaseInit > offlineGate, 'offline branch runs before Supabase initialization');
  const branch = html.slice(offlineGate, supabaseInit);
  assert.match(branch, /showSignIn\(\)/);
  assert.match(branch, /__AIBOSX_ENSURE_OFFLINE_PIN_BUTTON\?\.\(\)/);
  assert.match(branch, /offline-pin-signin-ready/);
  assert.ok(helperExport > 0, 'PIN script exports its button initializer for early boot');
});

test('Android native validated network state controls offline restore and PIN cold boot', () => {
  assert.match(html, /function sheriRestoreOfflineWorkspace\(\)\{[\s\S]*?if\(!sheriIsActuallyOffline\(\)\|\|!window\.indexedDB\|\|sheriMemoryOnly\)return false/);
  const boot = html.slice(html.indexOf('(async function boot()'));
  assert.match(boot, /if\(sheriIsActuallyOffline\(\)\)\{/);
  assert.match(boot, /Offline sign-in is ready/);
  assert.match(boot, /offline-pin-signin-ready/);
});

test('offline PIN client script has valid JavaScript syntax', () => {
  const match = html.match(/<script id="aibosx-offline-pin-v1">([\s\S]*?)<\/script>/);
  assert.ok(match, 'offline PIN client script is present');
  assert.doesNotThrow(() => new vm.Script(match[1], { filename: 'aibosx-offline-pin-v1.js' }));
});


test('browser users get a WebCrypto-encrypted, device-bound offline vault',()=>{
  const browserVault=readFileSync(new URL('../preview-live/browser-offline-vault.js',import.meta.url),'utf8');
  assert.match(html,/<script src="\.\/browser-offline-vault\.js"><\/script>/);
  assert.match(html,/function sheriNativeOfflineVault\(\)\{return window\.AIBOSX_NATIVE\|\|window\.AIBOSX_BROWSER_VAULT\|\|null;\}/);
  assert.match(html,/b\?\.verifyOfflinePin\?\.\(\.\.\.\(b\?\.isBrowserVault\?\[pin,profile\.userId,profile\.merchantId,sheriDeviceIdentity\(\)\.id\]:\[pin,profile\.userId,profile\.merchantId\]\)\)/);
  assert.match(browserVault,/PBKDF2/);
  assert.match(browserVault,/iterations:ITERATIONS/);
  assert.match(browserVault,/AES-GCM/);
  assert.match(browserVault,/additionalData:aad\(/);
  assert.match(browserVault,/passphrase\.length<12/);
  assert.match(browserVault,/wrapped-key/);
  assert.match(browserVault,/unlockedRawKey/);
  assert.match(browserVault,/contextMatches\(userId,merchantId,deviceId\)/);
  assert.match(browserVault,/storeOfflineSession/);
  assert.match(browserVault,/getOfflineSession/);
  assert.doesNotMatch(browserVault,/localStorage\.setItem\(SESSION_KEY,raw\)/);
  assert.doesNotThrow(()=>new vm.Script(browserVault,{filename:'browser-offline-vault.js'}));
});


test('browser service worker precaches all first-party business modules for offline cold start',()=>{
  assert.match(worker,/const CACHE_NAME='shericeri-preview-v14\.4-aibos-sync-v108'/);
  for(const asset of ['./browser-offline-vault.js','./payroll.js?v=1','./contractors.js?v=1','./pos-payment-summary.js?v=3'])assert.ok(worker.includes(asset),asset);
  assert.match(worker,/for\(const asset of CORE_ASSETS\)/);
  assert.match(worker,/cache\.put\(request,response\.clone\(\)\)/);
  assert.ok(worker.includes('https://unpkg.com/@zxing/library@0.21.3/umd/index.min.js'));
  assert.match(worker,/isZxingRuntime/);
  assert.match(html,/typeof window\.BarcodeDetector==='function'/);
  assert.match(html,/decodeFromVideoDevice/);
  assert.doesNotThrow(()=>new vm.Script(worker,{filename:'aibosx-service-worker.js'}));
});


test('cross-browser barcode scanner fallback is syntactically valid and feature-detected',()=>{
  const start=html.indexOf('// ── Cross-browser barcode scanning');
  const end=html.indexOf('async function handleBarcodeResult',start);
  assert.ok(start>=0&&end>start);
  const scanner=html.slice(start,end);
  assert.match(scanner,/typeof window\.BarcodeDetector==='function'/);
  assert.match(scanner,/SHERI_ZXING_FALLBACK_URL/);
  assert.match(scanner,/BrowserMultiFormatReader/);
  assert.match(scanner,/decodeFromVideoDevice/);
  assert.doesNotThrow(()=>new vm.Script(scanner,{filename:'aibosx-browser-barcode.js'}));
});
