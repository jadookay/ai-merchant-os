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
  const reports=body(preview,'function renderReports(){','function accReportTotals(');
  assert.doesNotMatch(reports,/\bsb\.(?:from|rpc)\s*\(/);
  assert.match(reports,/state\.journalEntries/);
  assert.match(reports,/state\.journalLines/);
  assert.match(reports,/state\.sales/);
  assert.match(reports,/state\.expenses/);
  assert.match(reports,/Local ledger snapshot is incomplete/);
});

test('Android opens the bundled app shell and service worker serves cached shell offline',()=>{
  assert.match(native,/LOCAL_APP_URL\s*=\s*"https:\/\/appassets\.androidplatform\.net\/assets\/preview-live\/index\.html"/);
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
