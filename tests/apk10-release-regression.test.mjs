import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Script, runInNewContext} from 'node:vm';
const html=readFileSync(new URL('../preview-live/index.html',import.meta.url),'utf8');
const credit=readFileSync(new URL('../preview-live/credit-payment-workflow.js',import.meta.url),'utf8');
const staff=readFileSync(new URL('../preview-live/staff-responsibility-presets.js',import.meta.url),'utf8');
const fast=readFileSync(new URL('../preview-live/performance-fastpath.js',import.meta.url),'utf8');
const receipt=readFileSync(new URL('../preview-live/receipt-workflow.js',import.meta.url),'utf8');
const documents=readFileSync(new URL('../preview-live/document-workflow.js',import.meta.url),'utf8');
const android=readFileSync(new URL('../android/app/src/main/java/rw/jadookay/aibos/MainActivity.java',import.meta.url),'utf8');
const gradle=readFileSync(new URL('../android/app/build.gradle',import.meta.url),'utf8');
const smoke=readFileSync(new URL('../scripts/android-emulator-smoke.sh',import.meta.url),'utf8');
const businessSettings=readFileSync(new URL('../preview-live/business-settings-localization.js',import.meta.url),'utf8');
const productionBuildWorkflow=readFileSync(new URL('../.github/workflows/build-production-connected-validation-apk.yml',import.meta.url),'utf8');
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
 assert.match(android,/loadDataWithBaseURL/);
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

test('APK10 bundles the web application, all isolated-preview locale packs and the local WebView worker',()=>{
 assert.match(gradle,/assets\.srcDirs \+= \["\.\.\/\.\.\/preview-live", generatedLocaleAssets, generatedSupabaseAssets\]/);
 assert.match(gradle,/def generatedLocaleAssets = layout\.buildDirectory\.dir\("generated\/aibosxLocaleAssets"\)/);
 assert.match(gradle,/def generatedSupabaseAssets = layout\.buildDirectory\.dir\("generated\/aibosxSupabaseAssets"\)/);
 assert.match(gradle,/from\("\.\.\/\.\.\/locales"\)/);
 for(const pack of ['manifest.v14.5.0-rc.6.json','rw.v14.5.0-rc.6.json','fr.v14.5.0-rc.6.json','sw.v14.5.0-rc.6.json'])assert.ok(gradle.includes(pack),pack+' must be packaged');
 assert.match(gradle,/copyAibosxLocaleAssets/);
 assert.match(gradle,/downloadAibosxSupabaseSdk/);
 assert.match(gradle,/@supabase\/supabase-js@2\.120\.0\/dist\/umd\/supabase\.js/);
 assert.match(html,/load\('\.\/supabase\.min\.js'\)/);
 assert.match(html,/\[Shericeri auth\] bundled SDK loaded/);
 assert.match(smoke,/bundled SDK loaded/);
 assert.match(html,/let sheriOfflineDbOpenPromise=null/);
 assert.match(html,/if\(sheriOfflineDbOpenPromise\)return sheriOfflineDbOpenPromise/);
 assert.match(html,/\[Shericeri offline\] local workspace ready/);
 assert.match(smoke,/local workspace ready; durable=true/);
 assert.match(smoke,/Local workspace initialization timed out/);
 assert.match(android,/https:\/\/appassets\.androidplatform\.net\/index\.html/);
 assert.match(android,/ServiceWorkerController/);
 assert.match(android,/shouldInterceptRequest/);
 assert.match(android,/getAssets\(\)\.open\(relative\)/);
 assert.match(android,/LOCAL_ASSET_NOT_FOUND/);
 assert.match(android,/appassets\.androidplatform\.net/);
 assert.match(html,/\[Shericeri SW\] registration and update succeeded/);
 assert.match(smoke,/registration and update succeeded/);
 assert.match(smoke,/LOCAL_ASSET_NOT_FOUND path=locales/);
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

test('device authorization deduplicates concurrent checks and briefly caches successful verification',()=>{
 assert.match(html,/SHERI_DEVICE_SESSION_CACHE_MS=30000/);
 assert.match(html,/sheriDeviceSessionCache\.get\(cacheKey\)/);
 assert.match(html,/sheriDeviceSessionInFlight\.get\(cacheKey\)/);
 assert.match(html,/sheriDeviceSessionInFlight\.set\(cacheKey,request\)/);
 assert.match(html,/sheriDeviceSessionCache\.set\(cacheKey,\{expiresAt:Date\.now\(\)\+SHERI_DEVICE_SESSION_CACHE_MS\}\)/);
 assert.match(html,/sheriRegisterDeviceSession\(merchantId\)/);
});
test('periodic connectivity heartbeat does not poll device authorization every ten seconds',()=>{
 assert.match(html,/connectivity\/device heartbeat[\s\S]{0,180}setInterval\([\s\S]{0,180},60000\)/);
 assert.doesNotMatch(html,/setInterval\(\(\)=>\{if\(navigator\.onLine\)\{sherriSyncKick\(\);sheriServerHeartbeat\(\)\}\},10000\)/);
});

test('device authorization RPC is deduplicated across concurrent calls and expires safely',async()=>{
 const start=html.indexOf('const SHERI_DEVICE_SESSION_CACHE_MS=30000;');
 const end=html.indexOf('async function sheriVerifyActiveStaffMembership',start);
 assert.ok(start>=0&&end>start,'device-session cache implementation is present');
 const source=html.slice(start,end)+'globalThis.__verifyDevice=sheriRegisterDeviceSession;';
 let now=1000,rpcCalls=0;
 class FakeDate extends Date { static now(){return now;} }
 const context={
  Date:FakeDate,
  session:{user:{id:'test-user'},access_token:'token-1'},
  sheriDeviceIdentity:()=>({id:'test-device',name:'Android Chrome device',platform:'Android'}),
  sb:{rpc:async(name,args)=>{rpcCalls++;await Promise.resolve();return {data:{ok:true},error:null};}}
 };
 runInNewContext(source,context);
 await Promise.all([context.__verifyDevice('merchant-1'),context.__verifyDevice('merchant-1'),context.__verifyDevice('merchant-1')]);
 assert.equal(rpcCalls,1,'concurrent checks share a single server request');
 await context.__verifyDevice('merchant-1');
 assert.equal(rpcCalls,1,'successful verification is cached within its TTL');
 context.session.access_token='token-2';
 await context.__verifyDevice('merchant-1');
 assert.equal(rpcCalls,2,'a new authenticated session on the same device is registered separately');
 now+=30001;
 await context.__verifyDevice('merchant-1');
 assert.equal(rpcCalls,3,'verification is refreshed after the short TTL');
});
test('dashboard refresh requests share one in-flight data load',()=>{
 assert.match(html,/async function sheriLoadAllInternal\(silent=false\)/);
 assert.match(html,/let sheriLoadAllInFlight=null;[\s\S]{0,450}function loadAll\(silent=false\)/);
 assert.match(html,/if\(sheriLoadAllInFlight\)return sheriLoadAllInFlight/);
 assert.match(html,/sheriLoadAllInFlight=request\.finally\(\(\)=>\{sheriLoadAllInFlight=null\}\)/);
});

test('production-connected APK rewrites both early and main Supabase clients and rejects preview credentials',()=>{
 assert.ok(productionBuildWorkflow.includes("const URL='[^']+';"),'early auth client URL is rewritten');
 assert.ok(productionBuildWorkflow.includes("const KEY='[^']+';"),'early auth client key is rewritten');
 assert.ok(productionBuildWorkflow.includes("const SUPABASE_URL = '[^']+';"),'main client URL is rewritten');
 assert.ok(productionBuildWorkflow.includes("const SUPABASE_ANON_KEY = '[^']+';"),'main client key is rewritten');
 assert.match(productionBuildWorkflow,/Preview backend configuration remains in the production-connected build/);
 assert.match(productionBuildWorkflow,/replaceAll\('hicvgrkltwkqhnioakcg\.supabase\.co'/);
 assert.match(productionBuildWorkflow,/Preview URL remains in packaged APK/);
 assert.match(productionBuildWorkflow,/Preview key remains in packaged APK/);
 assert.match(productionBuildWorkflow,/applicationId 'rw\.jadookay\.aibos\.preview'.*applicationId 'rw\.jadookay\.aibos\.recovery'/);
 assert.match(productionBuildWorkflow,/rw\.jadookay\.aibos\.recovery\/rw\.jadookay\.aibos\.MainActivity/);
 assert.match(productionBuildWorkflow,/android:label="AIBOSX Recovery"/);
});

test('authentication completion is single-flight when SDK events and team login resolve together',()=>{
 assert.match(html,/async function sheriOnAuthedInternal\(sess\)/);
 assert.match(html,/let sheriOnAuthedInFlight=null/);
 assert.match(html,/if\(sheriOnAuthedInFlight&&sheriOnAuthedUserId===sess\.user\.id\)return sheriOnAuthedInFlight/);
 assert.match(html,/sheriLastAuthedSessionKey===sessionKey&&state\.merchant\?\.id/);
 assert.match(html,/sheriLastAuthedSessionKey=null/);
});

test('concurrent auth callbacks for the same account initialize the workspace once',async()=>{
 const start=html.indexOf('let sheriOnAuthedInFlight=null;');
 const end=html.indexOf('function showSignIn(){',start);
 assert.ok(start>=0&&end>start,'single-flight auth wrapper is present');
 let calls=0;
 const context={
  state:{merchant:null},
  sheriOnAuthedInternal:async sess=>{
   calls++;
   await new Promise(resolve=>setTimeout(resolve,5));
   context.state.merchant={id:'merchant-1'};
  }
 };
 runInNewContext(html.slice(start,end)+'globalThis.__onAuthed=onAuthed;',context);
 const sess={user:{id:'user-1'},access_token:'token-1'};
 await Promise.all([context.__onAuthed(sess),context.__onAuthed(sess),context.__onAuthed(sess)]);
 assert.equal(calls,1,'concurrent auth callbacks share one initialization');
 await context.__onAuthed(sess);
 assert.equal(calls,1,'the already-initialized session is not initialized again');
});


test('APK10 is hard-pinned to isolated preview and owner lookup restores the existing business before staff fallback',()=>{
 assert.match(html,/https:\/\/hicvgrkltwkqhnioakcg\.supabase\.co/);
 assert.doesNotMatch(html,/https:\/\/bhtodxjhgucgwarpaqzy\.supabase\.co/);
 const ownerLookup=html.indexOf("const own=await sheriWithTimeout(sb.from('merchants').select('*').eq('user_id',session.user.id).maybeSingle()");
 const ownerSuccess=html.indexOf('if(own.data){state.merchant=own.data;',ownerLookup);
 const staffFallback=html.indexOf("let memberQuery=sb.from('merchant_members')",ownerLookup);
 assert.ok(ownerLookup>=0,'owner merchant lookup is present');
 assert.ok(ownerSuccess>ownerLookup,'existing owner merchant is restored from the owner lookup');
 assert.ok(staffFallback>ownerSuccess,'staff membership fallback runs only after owner lookup');
 assert.ok(gradle.includes("applicationId 'rw.jadookay.aibos.preview'"));
});


test('dashboard render stays local-only and defers team/device loading until Settings',()=>{
 const start=html.indexOf('function render(){');
 const end=html.indexOf('\n}\nfunction fillSelects()',start);
 assert.ok(start>=0&&end>start,'dashboard renderer is present');
 const source=html.slice(start,end);
 assert.doesNotMatch(source,/accEnsureBase\(/,'render must not issue accounting setup RPCs or writes');
 assert.doesNotMatch(source,/loadTeamMembers\(/,'dashboard render must not fetch team members');
 assert.doesNotMatch(source,/renderTeamAuditTrail\(/,'dashboard render must not rebuild the audit table');
 assert.match(source,/if\(sheriCurrentView==='money'\)renderMoney\(\)/);
 assert.match(source,/if\(sheriCurrentView==='reports'\)renderReports\(\)/);
 assert.match(html,/if\(v==='settings'\)\{if\(sheriCan\('manage_team'\)\)loadTeamMembers\(\);renderTeamAuditTrail\(\);\}/);
});