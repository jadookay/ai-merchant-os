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
  const reports=body(preview,'function renderReports(){','function sheriWrapSyncBatch(');
  // The same source block also contains later mutation wrappers; isolate report rendering itself.
  const reportRender=reports.slice(0,reports.indexOf("\nconst _v14_1_addOSPurchase"));
  assert.ok(reportRender.length>1000,'Report renderer must be present');
  assert.doesNotMatch(reportRender,/\bsb\.(?:from|rpc)\s*\(/);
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


test('AI Advisor local agent is parsed and routed before any cloud request',()=>{
  for(const source of [root,preview]){
    const agent=body(source,'async function sheriAdvisorLocalAgent(question){','async function askAI(webSearch){');
    assert.doesNotThrow(()=>new Function(agent),'Local AI Advisor agent must be valid JavaScript');
    assert.doesNotMatch(agent,/\bsb\.(?:from|rpc|functions\.invoke)\s*\(/);
    const ask=body(source,'async function askAI(webSearch){','function offlineAnswer(q){');
    assert.ok(ask.indexOf('await sheriAdvisorLocalAgent(typedQuestion)')<ask.indexOf("sb.functions.invoke('quick-service'"),'Local agent must run before cloud AI');
    assert.match(agent,/sheriAiAccessScope\(\)/);
    assert.match(agent,/await sheriGetAll\('outbox'\)/);
    assert.match(agent,/toolTrace/);
    for(const language of ["en:","fr:","rw:","sw:"])assert.ok(agent.includes(language),'Missing Advisor language '+language);
  }
});

test('AI Advisor respects module permissions and refuses unsupported debt or cash certainty',()=>{
  const agent=body(preview,'async function sheriAdvisorLocalAgent(question){','async function askAI(webSearch){');
  for(const permission of ['scope.sales','scope.inventory','scope.customers','scope.suppliers','scope.expenses','scope.finance','scope.audit','scope.team'])assert.ok(agent.includes(permission));
  assert.match(agent,/Credit sales linked to customer records/);
  assert.match(agent,/not confirmed outstanding balances/);
  assert.match(agent,/not a live cash balance/);
  assert.match(agent,/Your current staff permissions do not allow me/);
  assert.match(agent,/The local data is incomplete/);
});

test('AI Advisor covers core business domains from device-local state',()=>{
  const agent=body(preview,'async function sheriAdvisorLocalAgent(question){','async function askAI(webSearch){');
  for(const store of ['sales','products','customers','suppliers','purchases','expenses','payments','cashEntries','journalEntries','journalLines','accounts','auditLog','teamMembers'])assert.ok(agent.includes("records('"+store+"')")||agent.includes("has('"+store+"')")||agent.includes("unavailable('"+store+"')"),'Missing local tool data source '+store);
  assert.match(agent,/Business snapshot/);
  assert.match(agent,/inventory\.expiry/);
  assert.match(agent,/accounting\.trial_balance/);
});

test('AI Advisor combines sales, cost of goods and expenses for cross-domain questions',()=>{
  const agent=body(preview,'async function sheriAdvisorLocalAgent(question){','async function askAI(webSearch){');
  assert.match(agent,/if\(isSales&&isFinance\)/);
  assert.match(agent,/grossProfit|gross=/);
  assert.match(agent,/operational estimate; not a full ledger profit/);
});

test('AI Advisor executes a local sales question and enforces the caller permission',async()=>{
  const agent=body(preview,'async function sheriAdvisorLocalAgent(question){','async function askAI(webSearch){');
  const normalizer=body(preview,'function sheriAdvisorNormalizeQuestion(value){','async function sheriAdvisorLocalAgent(question){');
  const make=new Function('state','sheriAiAccessScope','sheriUiLangCode','sheriGetAll','money','profit',normalizer+agent+';return sheriAdvisorLocalAgent;');
  const state={sales:[{id:'s1',qty:2,price:150,created_at:'2026-12-23T08:00:00Z'}],products:[],expenses:[],customers:[],suppliers:[],purchases:[],payments:[],cashEntries:[],journalEntries:[],journalLines:[],accounts:[],auditLog:[],teamMembers:[]};
  const scope={sales:true,inventory:false,customers:false,suppliers:false,expenses:false,finance:false,audit:false,team:false,inventoryCosts:false};
  const agentRun=make(state,()=>scope,()=>'en',async()=>[],n=>'RF '+Number(n||0).toFixed(2),()=>0);
  const answer=await agentRun('How much did I sell?');
  assert.equal(answer.handled,true);
  assert.match(answer.answer,/RF 300\.00/);
  assert.match(answer.answer,/sales\.aggregate/);
  scope.sales=false;
  const denied=await agentRun('How much did I sell?');
  assert.match(denied.answer,/permissions do not allow/);
});

test('AI Advisor payroll and contractor tools read encrypted local module caches behind their own permissions',()=>{
  const agent=body(preview,'async function sheriAdvisorLocalAgent(question){','async function askAI(webSearch){');
  const payroll=readFileSync(new URL('../preview-live/payroll.js',import.meta.url),'utf8');
  const contractors=readFileSync(new URL('../preview-live/contractors.js',import.meta.url),'utf8');
  assert.match(agent,/scope\.payroll/);
  assert.match(agent,/scope\.contractors/);
  assert.match(agent,/window\.aibosPayrollAdvisorSnapshot/);
  assert.match(agent,/window\.aibosContractorAdvisorSnapshot/);
  assert.match(payroll,/window\.aibosPayrollAdvisorSnapshot=async function/);
  assert.match(payroll,/sheriLoadSecureDrafts\('payroll_employee_cache'\)/);
  assert.match(payroll,/sheriLoadSecureDrafts\('payroll_runs_cache'\)/);
  assert.match(contractors,/window\.aibosContractorAdvisorSnapshot=function/);
  assert.match(contractors,/sheriCan\('manage_finance'\)/);
});
test('unknown offline AI Advisor questions receive honest clarification in all four supported languages',()=>{
  const fallback=body(preview,'function sheriAdvisorOfflineClarification(){','function sheriAdvisorNormalizeQuestion(value){');
  for(const language of ['en','rw','fr','sw']) assert.match(fallback,new RegExp(language+':'));
  assert.match(fallback,/Sinzihimbira imibare/);
  assert.match(fallback,/Je n’inventerai aucun chiffre/);
  assert.match(fallback,/Sitabuni takwimu/);
  assert.match(fallback,/I will not guess or invent figures/);
  assert.match(preview,/safeLocalFallback/);
});

test('Shericeri offline conversation uses the full permission-aware local agent before legacy quick answers',async()=>{
  const route=body(preview,'async function sheriOfflineRouteText(text){','// ── Authentication + Business Identity');
  const calls=[];
  const messageBox={innerHTML:'',scrollTop:0,scrollHeight:0};
  const run=new Function(
    'sheriAdvisorLocalAgent','sheriOfflineLocalAnswer','sheriPushHistory','document','esc',
    'sheriDiagSet','window','sheriLocalTts','currentShericeriLang',
    route+';return sheriOfflineRouteText;'
  );
  const handler=run(
    async question=>{calls.push(['agent',question]);return {handled:true,answer:'Réponse métier locale\nTools used: sales.aggregate'}},
    ()=>{calls.push(['legacy']);return 'legacy answer'},
    (...args)=>calls.push(['history',...args]),
    {getElementById:id=>id==='shericeriMessages'?messageBox:null},
    value=>String(value),
    (...args)=>calls.push(['diag',...args]),
    {speechSynthesis:true},
    async(answer,lang)=>calls.push(['tts',answer,lang]),
    ()=>'fr-FR'
  );
  const handled=await handler('Combien ai-je vendu ?');
  assert.equal(handled,true);
  assert.deepEqual(calls[0],['agent','Combien ai-je vendu ?']);
  assert.equal(calls.some(x=>x[0]==='legacy'),false);
  assert.ok(calls.some(x=>x[0]==='tts'&&x[1]==='Réponse métier locale'&&x[2]==='fr-FR'));
  assert.match(messageBox.innerHTML,/Réponse métier locale/);
});

test('Shericeri recognizes expanded everyday sales questions in all four languages',async()=>{
  const agent=body(preview,'async function sheriAdvisorLocalAgent(question){','async function askAI(webSearch){');
  const normalizeQuestion=value=>String(value||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[’']/g,' ').replace(/[-–—]/g,' ').replace(/\s+/g,' ').trim();
  const make=new Function('state','sheriAiAccessScope','sheriUiLangCode','sheriGetAll','money','profit','sheriAdvisorNormalizeQuestion',agent+';return sheriAdvisorLocalAgent;');
  const state={sales:[{id:'s1',qty:2,price:150,created_at:'2026-12-23T08:00:00Z'}],products:[],expenses:[],customers:[],suppliers:[],purchases:[],payments:[],cashEntries:[],journalEntries:[],journalLines:[],accounts:[],auditLog:[],teamMembers:[]};
  const scope={sales:true,inventory:true,customers:true,suppliers:true,expenses:true,finance:true,audit:true,team:true,inventoryCosts:true,payroll:false,contractors:false};
  const cases=[['en','How much did I sell?'],['fr','Combien ai-je vendu ?'],['rw','Twacuruje angahe?'],['sw','Mauzo ya leo ni kiasi gani?']];
  for(const [lang,question] of cases){
    const run=make(state,()=>scope,()=>lang,async()=>[],n=>'RF '+Number(n||0).toFixed(2),()=>0,normalizeQuestion);
    const result=await run(question);
    assert.ok(result&&result.handled,lang+' question should be handled; got '+JSON.stringify(result));
    assert.match(result.answer,/RF 300\.00/,lang+' answer should use local sales data');
  }
});

test('Android startup forces the sign-in surface at first paint without waiting for remote services',()=>{
  const authStart=preview.indexOf('<div id="authScreen"');
  const appStart=preview.indexOf('<div class="app" id="appRoot"');
  assert.ok(authStart>=0&&appStart>authStart,'Sign-in surface must precede the application workspace');
  const authMarkup=preview.slice(authStart,appStart);
  assert.match(authMarkup,/id="authScreen" class="auth-wrap"/);
  assert.doesNotMatch(authMarkup,/id="authScreen"[^>]*style="[^"]*display:\s*none/);
  assert.match(preview,/id="appRoot" style="display:none"/);
  assert.match(native,/NATIVE_FIRST_PAINT_REVEALED=true/);
  assert.match(native,/NATIVE_SIGNIN_SURFACE_FORCED=/);
  assert.match(native,/window\.__AIBOSX_REVEAL_ENTRY/);
  assert.match(native,/a\.style\.display='flex'/);
  assert.match(native,/p\.style\.display='none'/);
  assert.match(native,/postDelayed\(startupTimeout,\s*8000\)/);
  assert.match(native,/verifyEntrySurface\(view, "DOM_ENTRY_SURFACE_VISIBLE_EARLY", 0, 8, true\)/);
});
test('Shericeri records voice offline into durable local storage for later transcription',()=>{
  const voice=body(preview,'const SHERI_OFFLINE_VOICE_DB=','function startVoice(){');
  assert.match(voice,/aibosx_offline_voice_recordings_v1/);
  assert.match(voice,/indexedDB\.open\(SHERI_OFFLINE_VOICE_DB,1\)/);
  assert.match(voice,/objectStore\('recordings'\)\.put/);
  assert.match(voice,/sheriStoreOfflineVoiceRecording\(blob,statusId,hint\)/);
  assert.match(voice,/sheriRetryOfflineVoice/);
  assert.match(voice,/sheriGetOfflineVoiceRecordings/);
  assert.doesNotMatch(voice,/if\(!navigator\.onLine&&!window\.SHERICERI_VOICE_BRIDGE\?\.transcribeBlob\)throw/);
});

test('POS receipt preview stays at the selected thermal paper width',()=>{
  const viewer=body(preview,'function sheriOpenDocumentViewer(blob,filename,previewHtml){','function downloadBlob(blob,filename,previewHtml){');
  assert.ok(viewer.includes("const isReceipt=/^receipt-/i.test(name);"));
  assert.ok(viewer.includes("const receiptWidth=/@page\\s*\\{\\s*size:\\s*80mm/i.test"));
  assert.ok(viewer.includes("width:min(100%,'+(isReceipt?'420px':'980px')+"));
  assert.ok(viewer.includes("width:'+(isReceipt?receiptWidth:'100%')+"));
  const receipt=body(preview,'printLastReceipt=function(){','printSaleTransaction=function(transactionId){');
  assert.ok(receipt.includes("@page{size:'+width+' auto;margin:2mm}"));
  assert.ok(receipt.includes("html,body{width:'+inner+';"));
  assert.ok(receipt.includes("sheriOpenDocumentViewer(new Blob([html],{type:'text/html'}),"));
  assert.ok(receipt.includes("String(r.invoice||'sale')+'.html',html);"));
  assert.ok(native.includes("PRINT_RECEIPT_MEDIA_SIZE"));
  assert.ok(native.includes("new PrintAttributes.MediaSize"));
  assert.ok(native.includes("printView.getContentHeight()"));
});

test('Shericeri keeps all four voice languages selectable even when offline engines are not installed',()=>{
  const selector=body(preview,'<select id="shericeriLang"','</select>');
  for(const code of ['en-US','fr-FR','rw-RW','sw-KE']){
    const option=selector.match(new RegExp('<option value="'+code+'"[^>]*>'));
    assert.ok(option,'Missing Shericeri language '+code);
    assert.doesNotMatch(option[0],/\sdisabled(?:=|\s|>)/,'Language must remain selectable: '+code);
  }
});
