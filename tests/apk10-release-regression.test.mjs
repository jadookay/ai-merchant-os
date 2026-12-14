import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Script} from 'node:vm';
const html=readFileSync(new URL('../preview-live/index.html',import.meta.url),'utf8');
const credit=readFileSync(new URL('../preview-live/credit-payment-workflow.js',import.meta.url),'utf8');
const staff=readFileSync(new URL('../preview-live/staff-responsibility-presets.js',import.meta.url),'utf8');
const fast=readFileSync(new URL('../preview-live/performance-fastpath.js',import.meta.url),'utf8');
const receipt=readFileSync(new URL('../preview-live/receipt-workflow.js',import.meta.url),'utf8');
const documents=readFileSync(new URL('../preview-live/document-workflow.js',import.meta.url),'utf8');
const android=readFileSync(new URL('../android/app/src/main/java/rw/jadookay/aibos/MainActivity.java',import.meta.url),'utf8');
const gradle=readFileSync(new URL('../android/app/build.gradle',import.meta.url),'utf8');
const businessSettings=readFileSync(new URL('../preview-live/business-settings-localization.js',import.meta.url),'utf8');
test('APK10 preview modules parse as JavaScript',()=>{for(const source of [credit,staff,fast,receipt,documents,businessSettings])assert.doesNotThrow(()=>new Script(source));});
test('merchant settings persist address and display AIBOSX logo',()=>{
 assert.match(html,/id="setBusinessAddress"/);
 assert.match(html,/getElementById\('setBusinessAddress'\)\?\.value\.trim\(\)/);
 assert.match(html,/business_address:businessAddress/);
 assert.match(html,/assets\/aibosx-logo\.webp/);
 assert.match(html,/businessAddress:state\.merchant\.business_address/);
});
test('customer repayments use the protected receipt RPC without unsupported provider arguments',()=>{
 assert.match(credit,/shericeri_record_customer_receipt/);
 assert.match(credit,/p_payment_id:pending\.payment_id/);
 assert.match(credit,/p_reference:pending\.reference/);
 assert.doesNotMatch(credit,/p_provider:/);
 assert.match(credit,/pending_customer_receipt:/);
 assert.match(credit,/sheriLoadAccountingSnapshot\(merchantId\)/);
 assert.match(credit,/loadAll\(true\)/);
 assert.match(credit,/amount>active\.balance\+0\.005/);
});
test('credit modal labels cover English, French, Kinyarwanda and Kiswahili',()=>{
 for(const marker of ['Enregistrer le paiement du client','Andika ubwishyu bw’umukiriya','Rekodi malipo ya mteja','Airtel Money','MTN MoMo'])assert.ok(credit.includes(marker));
});
test('staff responsibilities are composable without granting additional permissions',()=>{
 for(const marker of ['Daily cash and MoMo closing','Receive and verify stock','Supplier orders and purchasing','delivery confirmation','Shift supervision'])assert.ok(staff.includes(marker));
 assert.match(staff,/access permissions above still control/);
});
test('receipt print layout suppresses unrelated app pages and supports compact receipt media',()=>{
 assert.match(receipt,/@page\{size:80mm auto;margin:0\}/);
 assert.match(receipt,/page-break-inside:avoid/);
 assert.match(receipt,/assets\/aibosx-logo\.webp/);
});
test('Shericeri does not mistake the compatibility shim for an installed TTS engine',()=>{
 assert.match(html,/!window\.SHERICERI_VOICE_BRIDGE\?\.hasTtsBridge/);
 assert.match(html,/UtteranceCtor\?new UtteranceCtor\(next\):\{\}/);
 assert.match(html,/Kinyarwanda TTS fallback/);
 assert.match(html,/Habari! Mimi ni Shericeri/);
 assert.match(html,/AIBOSXNativeVoice/);
 assert.match(html,/android-native-tts-complete/);
 assert.match(android,/class ShericeriTtsBridge/);
 assert.match(android,/TextToSpeech\.QUEUE_FLUSH/);
 assert.match(android,/NATIVE_TTS_READY/);
});
test('dashboard language picker has white background and navy text',()=>{
 assert.match(html,/#appRoot #aibosLanguageSwitcher\{background:#fff!important/);
 assert.match(html,/#appRoot #aibosLanguageSwitcher select\{background:#fff!important;color:#010080!important/);
});

test('Android report exports and backup exports use the trusted in-app save bridge',()=>{
 assert.match(html,/src="document-workflow\.js\?v=1"/);
 assert.match(documents,/AIBOSXNativeFiles\.saveFile/);
 assert.match(documents,/x\.write\(/);
 assert.match(documents,/this\.output\('blob'\)/);
 assert.match(android,/class FileSaveBridge/);
 assert.match(android,/Intent\.ACTION_CREATE_DOCUMENT/);
 assert.match(android,/FILE_SAVE/);
 assert.match(android,/FILE_SAVE_BLOCKED_UNTRUSTED_ORIGIN|ai-merchant-os-locale-preview\/preview-live/);
});
test('backup restore remains fail-closed until atomic accounting-safe import exists',()=>{
 assert.match(html,/Backup import is temporarily paused to protect your accounting and inventory history/);
});

test('merchant receipt settings labels are localized across all four languages',()=>{
 for(const phrase of ['Identité AIBOSX sur les reçus','Ikirango cya AIBOSX ku nyemezabuguzi','Nembo ya AIBOSX kwenye risiti','Business address (shown on receipts)'])assert.ok(businessSettings.includes(phrase));
 assert.match(html,/src="business-settings-localization\.js\?v=1"/);
});

test('Android receipt printing renders an isolated receipt document instead of paginating the app WebView',()=>{
 assert.match(receipt,/printReceipt\(mode,activeReceipt\.paperWidth\|\|'58mm',buildReceipt\(activeReceipt\)\)/);
 assert.match(android,/private WebView receiptPrintWebView/);
 assert.match(android,/isolated=true/);
 assert.match(android,/PRINT_BLOCKED_ACTIVE_RECEIPT_CONTENT/);
});
test('credit payment flow verifies the exact persisted receipt before clearing the pending identity',()=>{
 assert.match(credit,/data\?\.payment_id!==pending\.payment_id/);
 assert.match(credit,/Payment was not confirmed by the accounting receipt service/);
 assert.match(credit,/source_type:'sale_invoice',source_id:pending\.transaction_id/);
});
test('staff duty presets include POS, payment verification, credit collection, returns and reconciliation without changing permissions',()=>{
 for(const marker of ['POS checkout and receipt handling','Mobile Money reference checks and payment confirmation','Customer credit follow-up and collection reminders','Returns, exchanges and refund requests intake','Daily sales, cash and stock reconciliation'])assert.ok(staff.includes(marker));
 assert.match(staff,/access permissions above still control/);
});

test('APK10 bundles the complete web application and boots from local WebView assets',()=>{
 assert.match(gradle,/assets\.srcDirs \+= \["\.\.\/\.\.\/preview-live"\]/);
 assert.match(android,/APP_PATH_PREFIX/);
 assert.match(android,/ServiceWorkerController\.getInstance\(\)\.setServiceWorkerClient/);
 assert.match(android,/interceptBundledAsset\(request\.getUrl\(\)\)/);
 assert.match(android,/webView\.loadUrl\(APP_URL\)/);
 assert.match(android,/ai-merchant-os-locale-preview\/preview-live\/\?aibos_locale_review=1/);
 assert.match(android,/shouldInterceptRequest/);
 assert.match(android,/getAssets\(\)\.open\(relative\)/);
 assert.match(android,/LOCAL_ASSET_NOT_FOUND/);
 assert.match(android,/preservingOrigin=true/);
});

test('dashboard language picker remains visibly readable against the navy dashboard',()=>{
 assert.match(businessSettings,/aibosLanguageSelectContrast/);
 assert.match(businessSettings,/#aibosLanguageSelect\{background:#fff!important;color:#111827!important/);
});
test('Android Shericeri waits briefly for native TTS startup and reports start before completion',()=>{
 assert.match(android,/speakNativeWhenReady/);
 assert.match(android,/SystemClock\.uptimeMillis\(\) \+ 5000/);
 assert.match(android,/notifyNativeTtsStarted/);
 assert.match(html,/__aibosNativeTtsStarted/);
 assert.match(html,/Android speech engine did not start in time/);
 assert.match(html,/ready:stt/);
});

const previewBackend=readFileSync(new URL('../preview-live/backend-config.js',import.meta.url),'utf8');
const productionBackend=readFileSync(new URL('../android/config/production-backend-config.js',import.meta.url),'utf8');
const androidWorkflow=readFileSync(new URL('../.github/workflows/build-android-apk.yml',import.meta.url),'utf8');
test('APK10 loads the selected backend before auth and fails closed if its config is missing',()=>{
 assert.ok(html.indexOf('<script src="./backend-config.js"></script>')>=0);
 assert.ok(html.indexOf('<script src="./backend-config.js"></script>')<html.indexOf('SHERI AUTH SAFETY NET'));
 assert.match(html,/window\.AIBOSX_BACKEND_CONFIG\?\.url/);
 assert.match(html,/window\.AIBOSX_BACKEND_CONFIG\?\.publishableKey/);
 assert.match(html,/if\(!URL\|\|!KEY\)throw new Error/);
 assert.match(html,/if\(!SUPABASE_URL\|\|!SUPABASE_ANON_KEY\)throw new Error/);
});
test('preview backend remains isolated and production client config is separate from preview web assets',()=>{
 assert.match(previewBackend,/target:'preview'/);
 assert.match(previewBackend,/hicvgrkltwkqhnioakcg\.supabase\.co/);
 assert.match(productionBackend,/target:'production'/);
 assert.match(productionBackend,/bhtodxjhgucgwarpaqzy\.supabase\.co/);
 assert.doesNotMatch(previewBackend,/bhtodxjhgucgwarpaqzy/);
});
test('device authorization checks are single-flight and cached briefly rather than writing on every refresh',()=>{
 assert.match(html,/sheriDeviceSessionVerifiedAt/);
 assert.match(html,/now-sheriDeviceSessionVerifiedAt<60000/);
 assert.match(html,/sheriDeviceSessionVerification\?\.key===key/);
 assert.match(html,/sheriResetDeviceSessionVerification\(\)/);
});
test('realtime refresh cannot subscribe to the audit records created by device authorization',()=>{
 const realtime=html.slice(html.indexOf('function sheriSubscribeMerchantRealtime'),html.indexOf('async function onAuthed'));
 assert.doesNotMatch(realtime,/['"]audit_log['"]/);
 assert.match(realtime,/audit_log is intentionally not a realtime trigger/);
});
test('Android workflow runs tests against preview before selecting production for packaging',()=>{
 assert.match(androidWorkflow,/backend_target/);
 assert.match(androidWorkflow,/production-backend-config\.js/);
 assert.match(androidWorkflow,/preview-live\/backend-config\.js/);
 assert.match(androidWorkflow,/workflow_dispatch/);
 assert.ok(androidWorkflow.includes("rw.jadookay.aibos.preview.recovery"));
 const browserJob=androidWorkflow.slice(androidWorkflow.indexOf('  browser-offline-and-documents:'),androidWorkflow.indexOf('  build:'));
 assert.doesNotMatch(browserJob,/production-backend-config\.js/);
 const buildJob=androidWorkflow.slice(androidWorkflow.indexOf('  build:'),androidWorkflow.indexOf('  android-device-matrix:'));
 assert.ok(buildJob.indexOf('Run APK10 preview regression')<buildJob.indexOf('Select isolated preview or production-connected backend'));
});

const backendServiceWorker=readFileSync(new URL('../preview-live/shericeri_v14_4_aibos_sync_sw.js',import.meta.url),'utf8');
test('offline shell preserves the selected backend config instead of falling back to the preview project',()=>{
 assert.match(backendServiceWorker,/const BACKEND_CONFIG='\.\/backend-config\.js'/);
 assert.match(backendServiceWorker,/cache\.put\(BACKEND_CONFIG,config\.clone\(\)\)/);
 assert.match(backendServiceWorker,/shericeri-preview-v14\.4-aibos-sync-v102/);
});

test('existing business users cannot accidentally create a second merchant during recovery',()=>{
 assert.match(html,/Already had an AIBOSX business\?/);
 assert.match(html,/onboardNewBusinessConfirm/);
 assert.match(html,/Before creating a business, confirm that this is a new business/);
 assert.match(html,/id="onboardBackToSignIn"[^>]*onclick="signOut\(\)"/);
 const ensureBlock=html.slice(html.indexOf('async function ensureMerchant'),html.indexOf('async function completeOnboarding'));
 assert.doesNotMatch(ensureBlock,/\.insert\(/);
});
