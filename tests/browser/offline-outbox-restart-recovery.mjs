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
  const saleCapture=await page.evaluate(async()=>{
    localStorage.setItem('__aibos_test_online','false');
    window.dispatchEvent(new Event('offline'));
    const merchantId='10000000-0000-4000-8000-000000000001';
    const productId='40000000-0000-4000-8000-000000000001';
    state.merchant={id:merchantId,user_id:'20000000-0000-4000-8000-000000000001',name:'Offline batch simulation'};
    state.products=[{id:productId,merchant_id:merchantId,name:'Offline restart test item',stock:3,cost:25,sell:50,expiry_date:'2026-12-31'}];
    state.productBatches=[
      {id:'a0000000-0000-4000-8000-000000000011',merchant_id:merchantId,product_id:productId,batch_number:'LOT-EARLY',expiry_date:'2026-12-31',quantity_received:1,quantity_remaining:1,unit_cost:20,source_type:'purchase_receipt',received_at:'2026-01-01T00:00:00Z'},
      {id:'a0000000-0000-4000-8000-000000000012',merchant_id:merchantId,product_id:productId,batch_number:'LOT-LATE',expiry_date:'2027-01-31',quantity_received:2,quantity_remaining:2,unit_cost:25,source_type:'purchase_receipt',received_at:'2026-01-02T00:00:00Z'}
    ];
    await sheriPut('merchants',merchantId,{user_id:state.merchant.user_id,record:{...state.merchant}});
    await sheriBulkPut('products',state.products.map(x=>({key:x.id,merchant_id:merchantId,record:{...x}})));
    await sheriBulkPut('batches',state.productBatches.map(x=>({key:x.id,merchant_id:merchantId,record:{...x}})));
    window.sheriCan=()=>true;
    window.confirm=()=>true;
    window.render=()=>{};
    window.renderSaleCart=()=>{};
    window.sheriToast=()=>{};
    saleCart=[{productId,qty:1,price:50}];
    state.sales=[];
    await recordSale();
    const record=state.sales[0];
    if(!record||record.qty!==1||record.price!==50)throw new Error('recordSale did not create the expected sale line');
    const outboxRows=await sheriGetAll('outbox');
    const saleOutbox=outboxRows.find(x=>x.op?.type==='sale_cart_upsert');
    if(!saleOutbox)throw new Error('recordSale did not persist a sale_cart_upsert outbox operation');
    window.__receiptBlob=null;
    window.sheriOpenDocumentViewer=blob=>{window.__receiptBlob=blob};
    printLastReceipt();
    if(!window.__receiptBlob)throw new Error('The actual receipt renderer did not open a receipt document');
    const receiptHtml=await window.__receiptBlob.text();
    if(!receiptHtml.includes(record.invoice_number)||!receiptHtml.includes('Offline restart test item'))throw new Error('The actual receipt renderer did not include the recorded sale');
    return {key:saleOutbox.key,transactionId:record.transaction_id,invoice:record.invoice_number,receiptHtml};
  });
  const key=saleCapture.key;
  const transactionId=saleCapture.transactionId;
  assert.ok(key,'the app should return a durable outbox key');
  assert.ok(transactionId,'recordSale must generate a transaction ID');
  assert.ok(saleCapture.receiptHtml.includes(saleCapture.invoice),'receipt should contain the actual generated invoice number');
  let queued=await page.evaluate(()=>sheriGetAll('outbox'));
  assert.equal(queued.length,1);
  assert.equal(queued[0].key,key);
  assert.equal(queued[0].op.type,'sale_cart_upsert');
  const batchDiagnostics=await page.evaluate(()=>({
    merchantId:state.merchant?.id||null,
    cachedBatches:(state.productBatches||[]).map(b=>({id:b.id,product_id:b.product_id,batch_number:b.batch_number,expiry_date:b.expiry_date,remaining:b.quantity_remaining})),
    allocations:queued=>queued.local_batch_allocations||null
  }));
  console.log('Offline FEFO batch diagnostics:',JSON.stringify({batchDiagnostics,operation:queued[0].op.local_batch_allocations||null}));
  assert.equal(queued[0].op.local_batch_allocations?.[0]?.batches?.[0]?.batch_number,'LOT-EARLY','offline sale must consume the earliest-expiring batch first');
  const batchAfterQueue=await page.evaluate(async()=>sheriGetAll('batches'));
  assert.equal(batchAfterQueue.find(x=>x.record?.batch_number==='LOT-EARLY')?.record?.quantity_remaining,0);
  assert.equal(batchAfterQueue.find(x=>x.record?.batch_number==='LOT-LATE')?.record?.quantity_remaining,2);

  // Reload while offline: both the outbox item and batch cache must survive.
  await page.reload({waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>typeof window.sheriGetAll==='function',{timeout:20000});
  const afterRestart=await page.evaluate(async key=>{
    await sheriLoadLocalSnapshot('10000000-0000-4000-8000-000000000001');
    const rows=await sheriGetAll('outbox');
    return {item:rows.find(x=>x.key===key)||null,batches:state.productBatches};
  },key);
  assert.ok(afterRestart.item,'queued sale must survive an app restart');
  assert.equal(afterRestart.item.op.records[0].transaction_id,transactionId);
  assert.equal(afterRestart.batches.find(x=>x.batch_number==='LOT-EARLY')?.quantity_remaining,0,'offline batch depletion must survive restart');
  assert.equal(afterRestart.batches.find(x=>x.batch_number==='LOT-LATE')?.quantity_remaining,2);

  // A purchase received while offline must add its batch to the same durable cache.
  const offlinePurchaseBatch=await page.evaluate(async()=>{
    const p=state.products.find(x=>x.id==='40000000-0000-4000-8000-000000000001');
    p.stock+=2;
    await sheriPut('products',p.id,{merchant_id:state.merchant.id,record:{...p}});
    await sheriApplyLocalBatchOperation({type:'purchase_upsert',record:{
      id:'90000000-0000-4000-8000-000000000011',batch_id:'a0000000-0000-4000-8000-000000000013',
      product_id:p.id,status:'received',qty:2,unit_cost:15,batch_number:'LOT-OFFLINE',
      expiry_date:'2027-02-15',purchased_at:'2026-12-13T00:00:00Z'
    }});
    return {stock:p.stock,batch:state.productBatches.find(x=>x.batch_number==='LOT-OFFLINE')||null};
  });
  assert.equal(offlinePurchaseBatch.stock,4);
  assert.equal(offlinePurchaseBatch.batch?.quantity_remaining,2,'offline purchase receipt must cache its new batch');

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
    transactionId,
    transactionId
  ]);
  assert.equal(finalState.serverCommitCount,1,'the server-side transaction must be committed once');

  // Seed a complete, internally balanced finance snapshot and prove that the
  // actual Reports renderer can restore and display it after an offline restart.
  await page.evaluate(async()=>{
    localStorage.setItem('__aibos_test_online','false');
    window.dispatchEvent(new Event('offline'));
    const merchantId='10000000-0000-4000-8000-000000000001';
    const saleId='70000000-0000-4000-8000-000000000101';
    const entryIds={sale:'71000000-0000-4000-8000-000000000101',cogs:'71000000-0000-4000-8000-000000000102',opening:'71000000-0000-4000-8000-000000000103'};
    const accountIds={cash:'72000000-0000-4000-8000-000000000101',inventory:'72000000-0000-4000-8000-000000000102',sales:'72000000-0000-4000-8000-000000000103',cogs:'72000000-0000-4000-8000-000000000104',equity:'72000000-0000-4000-8000-000000000105'};
    state.merchant={id:merchantId,user_id:'20000000-0000-4000-8000-000000000001',name:'Offline financial report simulation'};
    state.products=[{id:'40000000-0000-4000-8000-000000000101',merchant_id:merchantId,name:'Report test item',stock:0,cost:25,sell:50,active:true}];
    state.sales=[{id:saleId,merchant_id:merchantId,product_id:state.products[0].id,product_name_snapshot:'Report test item',qty:1,price:50,cost:25,stock_applied:true,voided:false,created_at:'2026-12-26T08:00:00.000Z'}];
    state.expenses=[];state.memory=[];state.customers=[];state.suppliers=[];state.purchases=[];state.productBatches=[];state.cashEntries=[];state.budgets=[];
    state.accounts=[
      {id:accountIds.cash,merchant_id:merchantId,code:'1000',name:'Cash',type:'asset',normal_balance:'debit',active:true},
      {id:accountIds.inventory,merchant_id:merchantId,code:'1200',name:'Inventory',type:'asset',normal_balance:'debit',active:true},
      {id:accountIds.sales,merchant_id:merchantId,code:'4000',name:'Sales revenue',type:'income',normal_balance:'credit',active:true},
      {id:accountIds.cogs,merchant_id:merchantId,code:'5000',name:'Cost of goods sold',type:'cogs',normal_balance:'debit',active:true},
      {id:accountIds.equity,merchant_id:merchantId,code:'3000',name:'Owner equity',type:'equity',normal_balance:'credit',active:true}
    ];
    state.journalEntries=[
      {id:entryIds.sale,merchant_id:merchantId,entry_date:'2026-12-26',description:'POS sale',source_type:'sale',source_id:saleId,voided:false},
      {id:entryIds.cogs,merchant_id:merchantId,entry_date:'2026-12-26',description:'POS cost of goods sold',source_type:'sale_cogs',source_id:saleId,voided:false},
      {id:entryIds.opening,merchant_id:merchantId,entry_date:'2026-12-25',description:'Opening inventory',source_type:'product_opening_stock',source_id:state.products[0].id,voided:false}
    ];
    state.journalLines=[
      {id:'73000000-0000-4000-8000-000000000101',merchant_id:merchantId,journal_entry_id:entryIds.sale,account_id:accountIds.cash,debit:50,credit:0},
      {id:'73000000-0000-4000-8000-000000000102',merchant_id:merchantId,journal_entry_id:entryIds.sale,account_id:accountIds.sales,debit:0,credit:50},
      {id:'73000000-0000-4000-8000-000000000103',merchant_id:merchantId,journal_entry_id:entryIds.cogs,account_id:accountIds.cogs,debit:25,credit:0},
      {id:'73000000-0000-4000-8000-000000000104',merchant_id:merchantId,journal_entry_id:entryIds.cogs,account_id:accountIds.inventory,debit:0,credit:25},
      {id:'73000000-0000-4000-8000-000000000105',merchant_id:merchantId,journal_entry_id:entryIds.opening,account_id:accountIds.inventory,debit:25,credit:0},
      {id:'73000000-0000-4000-8000-000000000106',merchant_id:merchantId,journal_entry_id:entryIds.opening,account_id:accountIds.equity,debit:0,credit:25}
    ];
    state.invoices=[];state.bills=[];state.payments=[];state.bankAccounts=[];state.taxRates=[];state.recurringTransactions=[];state.accountingSettings=null;state.auditLog=[];
    await sheriSaveSnapshot();
    await sheriSaveAccountingSnapshot();
  });
  await page.reload({waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>typeof sheriLoadLocalSnapshot==='function'&&typeof renderReports==='function',{timeout:20000});
  const offlineReport=await page.evaluate(async()=>{
    // The test harness initializes online mode on every navigation; explicitly
    // restore airplane-mode simulation after this reload before hydrating reports.
    localStorage.setItem('__aibos_test_online','false');
    window.dispatchEvent(new Event('offline'));
    const loaded=await sheriLoadLocalSnapshot('10000000-0000-4000-8000-000000000001');
    if(!loaded)throw new Error('Seeded merchant snapshot was not restored');
    renderReports();
    return {
      online:navigator.onLine,
      accounts:state.accounts.length,
      journalEntries:state.journalEntries.length,
      journalLines:state.journalLines.length,
      trialBalance:document.getElementById('accTB')?.innerText||'',
      generalLedger:document.getElementById('accGL')?.innerText||'',
      profitLoss:document.getElementById('accPL')?.innerText||'',
      balanceSheet:document.getElementById('accBS')?.innerText||''
    };
  });
  assert.equal(offlineReport.online,false,'the report restoration scenario must remain offline');
  assert.equal(offlineReport.accounts,5);
  assert.equal(offlineReport.journalEntries,3);
  assert.equal(offlineReport.journalLines,6);
  assert.doesNotMatch(offlineReport.trialBalance,/Local ledger snapshot is incomplete/);
  assert.doesNotMatch(offlineReport.generalLedger,/Accounting ledger not installed yet/);
  assert.match(offlineReport.trialBalance,/Debit|Credit|1000|1200/);
  assert.match(offlineReport.generalLedger,/Cash|Sales revenue|5000/);
  assert.match(offlineReport.profitLoss,/50/);
  assert.match(offlineReport.balanceSheet,/50/);
  console.log('PASS: complete financial statements rehydrate from IndexedDB and render after offline restart.');

  console.log('PASS: actual POS recordSale path creates sale, reduces stock, consumes FEFO batch, persists outbox and renders receipt.');
  console.log('PASS: real app IndexedDB outbox survives offline reload.');
  console.log('PASS: lost sale-sync response leaves a retryable durable queue item.');
  console.log('PASS: reconnect retries the same transaction ID and clears the queue after idempotent confirmation.');
  console.log('PASS: simulated server commit occurs exactly once.');
} finally {
  await context.close();
  await browser.close();
  await new Promise(resolveClose=>server.close(resolveClose));
}
