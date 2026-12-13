import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { resolve, extname, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const ROOT=resolve(fileURLToPath(new URL('../..',import.meta.url)));
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json'};
const server=createServer(async(req,res)=>{
  try{
    const pathname=decodeURIComponent(new URL(req.url,'http://127.0.0.1').pathname);
    const file=resolve(ROOT,'.'+pathname);
    if(file!==ROOT&&!file.startsWith(ROOT+sep)){res.writeHead(403);res.end('Forbidden');return;}
    const body=await readFile(file);
    res.writeHead(200,{'content-type':mime[extname(file)]||'application/octet-stream','cache-control':'no-store'});
    res.end(body);
  }catch(_){res.writeHead(404);res.end('Not found');}
});
await new Promise(resolveListen=>server.listen(4174,'127.0.0.1',resolveListen));
const browser=await chromium.launch({headless:true});
const context=await browser.newContext({serviceWorkers:'block'});
const page=await context.newPage();

try{
  await page.addInitScript(()=>{
    localStorage.setItem('__aibos_test_online','true');
    window.__AIBOS_TEST_STATE={failNextSale:false,committedTransactions:new Set(),rpcCalls:[]};
    Object.defineProperty(navigator,'onLine',{configurable:true,get:()=>localStorage.getItem('__aibos_test_online')!=='false'});
    const chainFactory=()=>{
      const chain={};
      const methods=['select','eq','neq','in','order','limit','range','insert','update','upsert','delete','match','is','filter','gte','lte'];
      for(const method of methods)chain[method]=()=>chain;
      chain.maybeSingle=async()=>({data:null,error:null});
      chain.single=async()=>({data:null,error:null});
      chain.then=(resolve,reject)=>Promise.resolve({data:[],error:null}).then(resolve,reject);
      return chain;
    };
    const client={
      auth:{
        getSession:async()=>({data:{session:null},error:null}),
        onAuthStateChange:()=>({data:{subscription:{unsubscribe(){}}}}),
        signOut:async()=>({error:null}),
        refreshSession:async()=>({data:{session:null},error:null})
      },
      from:()=>chainFactory(),
      rpc:async(name,args)=>{
        const state=window.__AIBOS_TEST_STATE;
        state.rpcCalls.push({name,args});
        if(name==='shericeri_register_device_session')return {data:{ok:true},error:null};
        if(name==='shericeri_sync_sale_cart'){
          const tx=args?.p_sales?.[0]?.transaction_id;
          if(state.failNextSale){
            state.failNextSale=false;
            state.committedTransactions.add(tx); // server committed; response was lost
            return {data:null,error:{message:'fetch failed: simulated lost response',status:0}};
          }
          if(state.committedTransactions.has(tx))
            return {data:{ok:true,already_recorded:true,stock_conflict:false},error:null};
          state.committedTransactions.add(tx);
          return {data:{ok:true,already_recorded:false,stock_conflict:false},error:null};
        }
        return {data:{ok:true},error:null};
      }
    };
    window.__AIBOS_TEST_CLIENT=client;
    window.supabase={createClient:()=>client};
  });

  await page.goto('http://127.0.0.1:4174/preview-live/index.html',{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>typeof window.sheriQueue==='function'&&typeof window.sheriGetAll==='function',{timeout:20000});

  // Queue a sale while offline. The app's actual IndexedDB/outbox functions are used.
  const key=await page.evaluate(async()=>{
    localStorage.setItem('__aibos_test_online','false');
    window.dispatchEvent(new Event('offline'));
    const record={
      id:'70000000-0000-4000-8000-000000000001',
      merchant_id:'10000000-0000-4000-8000-000000000001',
      product_id:'40000000-0000-4000-8000-000000000001',
      transaction_id:'60000000-0000-4000-8000-000000000099',
      invoice_number:'OFFLINE-RESTART-001',
      product_name_snapshot:'Offline restart test item',
      qty:1,price:50,cost:25,payment_method:'cash',
      created_at:'2026-12-13T00:00:00.000Z'
    };
    return await sheriQueue({type:'sale_cart_upsert',records:[record],stockChecks:[{
      product_id:record.product_id,expected_server_stock:3,local_stock:2,qty:1
    }]});
  });
  assert.ok(key,'the app should return a durable outbox key');
  let queued=await page.evaluate(()=>sheriGetAll('outbox'));
  assert.equal(queued.length,1);
  assert.equal(queued[0].key,key);
  assert.equal(queued[0].op.type,'sale_cart_upsert');

  // Reload while offline: the same IndexedDB outbox item must survive.
  await page.reload({waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>typeof window.sheriGetAll==='function',{timeout:20000});
  const afterRestart=await page.evaluate(async key=>{
    await sheriOpenLocalDb();
    const rows=await sheriGetAll('outbox');
    return rows.find(x=>x.key===key)||null;
  },key);
  assert.ok(afterRestart,'queued sale must survive an app restart');
  assert.equal(afterRestart.op.records[0].transaction_id,'60000000-0000-4000-8000-000000000099');

  // Reconnect. First server call commits but its response is lost; the retry
  // must reuse the exact transaction IDs and clear the durable queue only
  // after the server confirms the already-committed invoice.
  await page.evaluate(()=>{
    localStorage.setItem('__aibos_test_online','true');
    session={access_token:'simulation-token',user:{id:'20000000-0000-4000-8000-000000000001'}};
    state.merchant={id:'10000000-0000-4000-8000-000000000001',user_id:'20000000-0000-4000-8000-000000000001',_localOnly:false};
    sb=window.__AIBOS_TEST_CLIENT;
    loadAll=async()=>true;
    sheriScheduleSyncRetry=async()=>{};
    sherriSyncKick=()=>{};
    window.__AIBOS_TEST_STATE.failNextSale=true;
  });
  const readiness=await page.evaluate(()=>({
    online:navigator.onLine,
    hasLock:!!navigator.locks?.request,
    hasSession:!!session?.access_token,
    merchantId:state?.merchant?.id||null,
    busy:!!sheriSyncBusy,
    batchDepth:sheriSyncBatchDepth,
    localDbReady:!!sheriOfflineDb
  }));
  assert.equal(readiness.online,true);
  assert.equal(readiness.hasLock,true,'Chromium must expose the Web Locks API on localhost');
  assert.equal(readiness.hasSession,true);
  assert.ok(readiness.merchantId);
  await page.evaluate(()=>{sheriSyncBusy=false;sheriSyncBatchDepth=0;return sheriSyncOutbox()});
  const firstAttempt=await page.evaluate(async key=>{
    const rows=await sheriGetAll('outbox');
    return {item:rows.find(x=>x.key===key)||null,rpcCalls:window.__AIBOS_TEST_STATE.rpcCalls.map(x=>x.name),busy:sheriSyncBusy};
  },key);
  if(!firstAttempt.item||firstAttempt.item.attempts!==1)console.log('Outbox first-attempt diagnostics:',JSON.stringify({readiness,after:firstAttempt}));
  assert.ok(firstAttempt.item,'a lost response must not discard the outbox record');
  assert.equal(firstAttempt.item.attempts,1);
  const retryItem=firstAttempt.item;
  assert.equal(retryItem.blocked,false);
  assert.ok(retryItem.next_retry_at,'a retry time should be scheduled');

  await page.evaluate(async key=>{
    const item=(await sheriGetAll('outbox')).find(x=>x.key===key);
    await sheriPut('outbox',key,{...item,next_retry_at:null});
  },key);
  await page.evaluate(()=>sheriSyncOutbox());

  const finalState=await page.evaluate(async key=>{
    const rows=await sheriGetAll('outbox');
    const saleCalls=window.__AIBOS_TEST_STATE.rpcCalls.filter(x=>x.name==='shericeri_sync_sale_cart');
    return {
      remaining:rows.some(x=>x.key===key),
      saleCallCount:saleCalls.length,
      transactionIds:saleCalls.map(x=>x.args.p_sales[0].transaction_id),
      serverCommitCount:window.__AIBOS_TEST_STATE.committedTransactions.size
    };
  },key);
  assert.equal(finalState.remaining,false,'successful exact retry should remove the outbox item');
  assert.equal(finalState.saleCallCount,2,'one lost response and one idempotent retry are expected');
  assert.deepEqual(finalState.transactionIds,[
    '60000000-0000-4000-8000-000000000099',
    '60000000-0000-4000-8000-000000000099'
  ]);
  assert.equal(finalState.serverCommitCount,1,'the server-side transaction must be committed once');

  console.log('PASS: real app IndexedDB outbox survives offline reload.');
  console.log('PASS: lost sale-sync response leaves a retryable durable queue item.');
  console.log('PASS: reconnect retries the same transaction ID and clears the queue after idempotent confirmation.');
  console.log('PASS: simulated server commit occurs exactly once.');
} finally {
  await context.close();
  await browser.close();
  await new Promise(resolveClose=>server.close(resolveClose));
}
