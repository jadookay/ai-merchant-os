import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const root=readFileSync(new URL('../index.html',import.meta.url),'utf8');
const preview=readFileSync(new URL('../preview-live/index.html',import.meta.url),'utf8');
const worker=readFileSync(new URL('../preview-live/shericeri_v14_4_aibos_sync_sw.js',import.meta.url),'utf8');
const native=readFileSync(new URL('../android/app/src/main/java/rw/jadookay/aibos/MainActivity.java',import.meta.url),'utf8');

function body(source,startMarker,endMarker){
  const start=source.indexOf(startMarker),end=source.indexOf(endMarker,start);
  assert.ok(start>=0&&end>start,'Missing source block '+startMarker);
  return source.slice(start,end);
}

test('offline workspace hydrates operational and accounting records from IndexedDB',()=>{
  const local=body(preview,'async function sheriLoadLocalSnapshot(merchantId){','function sherriSyncKick(){');
  assert.match(local,/sheriGetAll\('products'\)/);
  assert.match(local,/sheriGetAll\('sales'\)/);
  assert.match(local,/sheriGetAll\('customers'\)/);
  assert.match(local,/sheriGetAll\('suppliers'\)/);
  assert.match(local,/await sheriLoadAccountingSnapshot\(merchantId\)/);
  const accounting=body(preview,'async function sheriLoadAccountingSnapshot(merchantId){','async function sheriLoadLocalSnapshot(merchantId){');
  for(const store of ['accounts','journalEntries','journalLines','invoices','bills','payments','bankAccounts','taxRates','auditLog']) assert.ok(accounting.includes("'"+store+"'"),'Missing offline accounting store '+store);
});

test('offline sales and accounting mutations persist before any synchronization attempt',()=>{
  const queue=body(preview,'async function sheriQueue(op){','async function sheriWithSyncBatch(task){');
  assert.ok(queue.indexOf("await sheriPut('outbox'")<queue.indexOf('if(navigator.onLine'));
  assert.match(queue,/await sheriApplyLocalBatchOperation\(op\)/);
  assert.match(queue,/if\(navigator\.onLine&&sheriSyncBatchDepth===0\)sherriSyncKick\(\)/);
  const sync=body(preview,'async function sheriSyncOutboxUnlocked(){','async function sheriSyncOutbox(');
  assert.match(sync,/!navigator\.onLine/);
});

test('new owner businesses can provision the standard accounting chart offline',()=>{
  for(const source of [root,preview]){
    const ensure=body(source,'async function accEnsureBase(){','async function accEnsureOperationalLedger(');
    assert.match(ensure,/Offline-first provisioning/);
    assert.match(ensure,/sheriCan\('manage_finance'\)/);
    assert.match(ensure,/await accUpsert\('chart_of_accounts',account\)/);
    assert.match(ensure,/Duplicate local chart accounts need review/);
    assert.match(ensure,/Required accounting accounts are inactive/);
    const sync=body(source,'async function sheriSyncChartAccount(record){','function sheriSyncErrorInfo(');
    assert.match(sync,/\.eq\('merchant_id',record\.merchant_id\)\.eq\('code',record\.code\)/);
    assert.match(sync,/const oldId=record\.id, serverId=existing\.id/);
    assert.match(source,/function sheriOutboxPriority\(op\)\{if\(op\?\.type==='accounting_upsert'&&op\.table==='chart_of_accounts'\)return 1/);
  }
});

test('financial reports calculate from local state without making network requests',()=>{
  const reports=body(preview,'function renderReports(){','// POS sale revenue and COGS are posted atomically');
  assert.doesNotMatch(reports,/\bsb\.(?:from|rpc)\s*\(/);
  assert.match(reports,/state\.journalEntries/);
  assert.match(reports,/state\.journalLines/);
  assert.match(reports,/state\.sales/);
  assert.match(reports,/state\.expenses/);
  assert.match(reports,/Local ledger snapshot is incomplete/);
  const fallback=reports.slice(0,reports.indexOf('const integrity=accLedgerIntegrity(reportEnd)'));
  assert.match(fallback,/canReviewFallback=navigator\.onLine&&accServerSnapshotAuthoritative/);
  assert.match(fallback,/accLedgerIntegrity\(reportEnd\)/);
  assert.match(fallback,/\['sale','sale_cogs','expense','payment','purchase'\]/);
  assert.match(fallback,/fallbackRepairButton\.style\.display=repairableFallback\?'inline-flex':'none'/);
});

test('Android opens the bundled app shell and service worker serves cached shell offline',()=>{
  assert.match(native,/LOCAL_APP_URL\s*=\s*"https:\/\/appassets\.androidplatform\.net\/assets\/preview-live\/android-entry\.html"/);
  assert.match(native,/webView\.loadUrl\(LOCAL_APP_URL\)/);
  assert.match(worker,/caches\.match\(APP_URL\)/);
  assert.match(worker,/if\(coreAsset\)/);
  assert.match(worker,/const CACHE_NAME=/);
});

test('network-only integrations are isolated from local transaction storage',()=>{
  for(const source of [root,preview]){
    const queue=body(source,'async function sheriQueue(op){','async function sheriWithSyncBatch(task){');
    assert.match(queue,/await sheriPut\('outbox'/);
    assert.doesNotMatch(queue,/await sb\.(?:from|rpc)\(/);
  }
});

test('multi-device sale stock conflicts remain queued for manual review instead of being silently cleared',()=>{
  for(const source of [root,preview]){
    const sale=body(source,'async function sheriSyncSaleOperation(op){','async function sheriSyncSaleCartOperation(op){');
    assert.match(sale,/if\(data\?\.stock_conflict\)\{/);
    assert.match(sale,/conflict\.status=422;throw conflict/);
    const cart=body(source,'async function sheriSyncSaleCartOperation(op){','async function sheriEnsureProductBeforeStockChange(op){');
    assert.match(cart,/conflict\.status=422;throw conflict/);
  }
});

test('multi-device inventory adjustment conflicts remain queued for manual review',()=>{
  for(const source of [root,preview]){
    const stock=body(source,'async function sheriSyncInventoryAdjustmentOperation(op){','async function sheriSyncVoidSale(op){');
    assert.match(stock,/inventory_adjustment_conflict/);
    assert.match(stock,/conflict\.status=422;throw conflict/);
  }
});

test('offline owner chart provisioning creates all standard accounts locally and queues them',async()=>{
  const match=preview.match(/const ACC_DEFAULT_ACCOUNTS=(\[[\s\S]*?\]);/);
  assert.ok(match,'Standard chart definition must be present');
  const defaults=new Function('return '+match[1])();
  const start=preview.indexOf('async function accEnsureBase(){');
  const end=preview.indexOf('async function accEnsureOperationalLedger(',start);
  const source=preview.slice(start,end);
  let nextId=0;const state={merchant:{id:'merchant-offline'},accounts:[],accountingSettings:null},queued=[];
  const run=new Function('navigator','state','session','ACC_DEFAULT_ACCOUNTS','sheriCan','sheriUuid','sheriNow','sheriCurrentActor','accUpsert','sheriSaveAccountingSnapshot',source+';return accEnsureBase();');
  await run({onLine:false},state,{user:{id:'owner-offline'}},defaults,p=>p==='manage_finance',()=> 'local-account-'+(++nextId),()=>'2026-12-23T00:00:00.000Z',()=>'Owner',async(table,record)=>{assert.equal(table,'chart_of_accounts');state.accounts.push(record);queued.push(record)},async()=>{});
  assert.equal(state.accounts.length,defaults.length);
  assert.equal(queued.length,defaults.length);
  assert.deepEqual(state.accounts.map(x=>x.code).sort(),defaults.map(x=>x[0]).sort());
  assert.ok(state.accounts.every(x=>x.active===true&&x.merchant_id==='merchant-offline'));
});

test('offline staff cannot silently create a missing accounting chart',async()=>{
  const match=preview.match(/const ACC_DEFAULT_ACCOUNTS=(\[[\s\S]*?\]);/);
  const defaults=new Function('return '+match[1])();
  const start=preview.indexOf('async function accEnsureBase(){');
  const end=preview.indexOf('async function accEnsureOperationalLedger(',start);
  const source=preview.slice(start,end);
  const state={merchant:{id:'merchant-offline'},accounts:[],accountingSettings:null};
  const run=new Function('navigator','state','session','ACC_DEFAULT_ACCOUNTS','sheriCan','sheriUuid','sheriNow','sheriCurrentActor','accUpsert','sheriSaveAccountingSnapshot',source+';return accEnsureBase();');
  await assert.rejects(()=>run({onLine:false},state,{user:{id:'staff-offline'}},defaults,()=>false,()=>'id',()=>'now',()=>'Staff',async()=>{throw new Error('must not seed')},async()=>{}),/standard chart of accounts is not cached/);
  assert.equal(state.accounts.length,0);
});

test('Android cold start reveals the sign-in surface before complete app boot and recovers once from a killed WebView renderer',()=>{
  assert.match(preview,/window\.__AIBOSX_APP_BOOT_READY=true/);
  assert.match(native,/return visible\('authScreen'\)\|\|visible\('appRoot'\)\|\|visible\('onboardingScreen'\)/);
  assert.doesNotMatch(native,/window\.__AIBOSX_APP_BOOT_READY===true/);
  assert.match(native,/webView\.setRendererPriorityPolicy\(WebView\.RENDERER_PRIORITY_BOUND,\s*true\)/);
  assert.match(native,/WEBVIEW_RENDERER_AUTO_RECOVERY=1/);
  assert.match(native,/handler\.postDelayed\(\(\)\s*->\s*\{[\s\S]*?loadAppUrl\(\)/);
  assert.doesNotMatch(native,/showRecovery\("AIBOSX restarted its app display"/);
});

// Historical repair must follow the original stock movement, never infer inventory consumption.
test('historical COGS repair is limited to sales whose stock was actually applied',()=>{
  const repair=body(preview,'async function accEnsureOperationalLedger({approved=false}={}){','function accShowRepairConfirmation(');
  assert.match(repair,/if\(s\.stock_applied&&cost>0&&inv&&cogs\)/);
});

test('financial reports rehydrate the local accounting ledger when opened offline',()=>{
  const show=body(preview,'function show(v,fromBack=false){','function sheriRecentActivitiesHtml(){');
  assert.match(show,/if\(v==='reports'\)\{/);
  assert.match(show,/drawLocalReports\(\)/);
  assert.match(show,/sheriIsActuallyOffline\(\)&&state\.merchant\?\.id/);
  assert.match(show,/const merchantId=state\.merchant\.id/);
  assert.match(show,/sheriLoadLocalSnapshot\(merchantId\)\.then\(loaded=>/);
  assert.match(show,/if\(!loaded\)throw new Error/);
  const reports=body(preview,'function renderReports(){','\nfunction sheriWrapSyncBatch(');
  assert.match(reports,/if\(!ledgerReady\)/);
  assert.match(reports,/document\.getElementById\('accPL'\)\.innerHTML/);
  assert.match(reports,/document\.getElementById\('accCF'\)\.innerHTML/);
  assert.match(reports,/Local ledger snapshot is incomplete/);
  const fallback=reports.slice(0,reports.indexOf('const integrity=accLedgerIntegrity(reportEnd)'));
  assert.match(fallback,/canReviewFallback=navigator\.onLine&&accServerSnapshotAuthoritative/);
  assert.match(fallback,/accLedgerIntegrity\(reportEnd\)/);
  assert.match(fallback,/\['sale','sale_cogs','expense','payment','purchase'\]/);
  assert.match(fallback,/fallbackRepairButton\.style\.display=repairableFallback\?'inline-flex':'none'/);
  assert.match(fallback,/sheriLocalized\('Review and repair missing ledger entries'/);
});


test('offline PIN unlock restores operational and accounting records before rendering the workspace',()=>{
  const unlockStart=preview.indexOf('async function unlockWithPin');
  const unlock=preview.slice(unlockStart,preview.indexOf('async function changeOfflinePin',unlockStart));
  assert.match(unlock,/const loaded=await sheriLoadLocalSnapshot\(profile\.merchantId\)/);
  assert.match(unlock,/if\(!loaded\|\|!state\.merchant\|\|!merchantProfileComplete\(state\.merchant\)\)throw new Error/);
  const local=body(preview,'async function sheriLoadLocalSnapshot(merchantId){','function sherriSyncKick(){');
  for(const store of ['products','sales','expenses','customers','suppliers','purchases','cashEntries','budgets'])assert.match(local,new RegExp("sheriGetAll\\('"+store+"'\\)"));
  assert.match(local,/await sheriLoadAccountingSnapshot\(merchantId\)/);
});
