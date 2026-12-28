
// ── Supabase config ──────────────────────────────────────────────────────
// Paste your own project's values here (Project Settings → API in Supabase).
const SUPABASE_URL = 'https://hicvgrkltwkqhnioakcg.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_fIWrWaweGHxj1kvZRY7RQA_lR1GP0mk';
let sb = window.__SHERI_EARLY_CLIENT || null;
async function sheriInitSupabase(){
  if(sb)return sb;
  if(window.__SHERI_SUPABASE_READY){
    await Promise.race([
      window.__SHERI_SUPABASE_READY,
      new Promise((_,reject)=>setTimeout(()=>reject(new Error('Supabase authentication library timed out')),10000))
    ]);
  }
  if(!window.supabase?.createClient)throw new Error('Supabase authentication library could not be loaded.');
  sb=window.__SHERI_EARLY_CLIENT||(window.__SHERI_EARLY_CLIENT=window.supabase.createClient(SUPABASE_URL,SUPABASE_ANON_KEY,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true,storage:window.__SHERI_AUTH_STORAGE}}));
  return sb;
}

function sheriWithTimeout(promise,ms,label='Operation timed out'){
  let timer=null;
  const timeout=new Promise((_,reject)=>{timer=setTimeout(()=>reject(new Error(label+' — please check your connection and try again.')),ms)});
  return Promise.race([promise,timeout]).finally(()=>{if(timer)clearTimeout(timer)});
}
const SHERI_PERF_EVENTS=window.__AIBOSX_PERF_EVENTS||(window.__AIBOSX_PERF_EVENTS=[]);
function sheriPerfMark(label){
  try{
    const event={label:String(label),elapsed_ms:Math.round(performance.now())};
    SHERI_PERF_EVENTS.push(event);
    if(SHERI_PERF_EVENTS.length>80)SHERI_PERF_EVENTS.shift();
    performance.mark('aibosx:'+event.label);
    if(window.AIBOSX_NATIVE&&typeof console!=='undefined')console.info('AIBOSX_PERF '+JSON.stringify(event));
  }catch(_){}
}
try{
  if(typeof PerformanceObserver!=='undefined'){
    const observer=new PerformanceObserver(list=>{
      for(const entry of list.getEntries()){
        const event={label:'long-task',elapsed_ms:Math.round(entry.startTime),duration_ms:Math.round(entry.duration)};
        SHERI_PERF_EVENTS.push(event);
        if(SHERI_PERF_EVENTS.length>80)SHERI_PERF_EVENTS.shift();
        if(entry.duration>=200)console.warn('[AIBOSX performance] Main-thread task exceeded 200 ms',event);
      }
    });
    observer.observe({type:'longtask',buffered:true});
    window.__AIBOSX_LONG_TASK_OBSERVER=observer;
  }
}catch(_){}


function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
function merchantCurrency(){return state?.merchant?.currency||'RWF'}
function merchantCountry(){return state?.merchant?.country||'RW'}
function merchantLocale(){try{return new Intl.Locale('en-'+merchantCountry().toUpperCase()).toString()}catch(_){return 'en-RW'}}
function money(n){try{return new Intl.NumberFormat(merchantLocale(),{style:'currency',currency:merchantCurrency(),maximumFractionDigits:6}).format(Number(n)||0)}catch(_){return merchantCurrency()+' '+Number(n||0).toLocaleString(merchantLocale(),{maximumFractionDigits:6})}}
function sheriExactQtyAmount(quantity,unitAmount,scale=4){
  const q=Number(quantity),amount=Number(unitAmount);
  if(!Number.isSafeInteger(q)||!Number.isFinite(amount)||!Number.isInteger(scale)||scale<0||scale>8)throw new Error('Invalid quantity or unit amount for exact decimal multiplication.');
  const fixed=amount.toFixed(scale),negative=fixed.startsWith('-'),parts=(negative?fixed.slice(1):fixed).split('.');
  const factor=10n**BigInt(scale),whole=BigInt(parts[0]||'0'),fraction=BigInt((parts[1]||'').padEnd(scale,'0')||'0');
  const product=BigInt(q)*(whole*factor+fraction),abs=product<0n?-product:product;
  const sign=(product<0n)!==(negative)?'-':'';
  const wholePart=abs/factor,fractionPart=(abs%factor).toString().padStart(scale,'0');
  return scale?sign+wholePart.toString()+'.'+fractionPart:sign+wholePart.toString();
}

let session=null;
let state={merchant:null,products:[],sales:[],expenses:[],memory:[],customers:[],suppliers:[],purchases:[],productBatches:[],cashEntries:[],budgets:[],accounts:[],journalEntries:[],journalLines:[],invoices:[],bills:[],payments:[],bankAccounts:[],taxRates:[],recurringTransactions:[],accountingSettings:null,auditLog:[],teamMembers:[],currentMembership:null};
let editingProductId=null;
let selectedBatchProductId=null;
let selectedProductBatchId=null;

let advisorAvailable=null; // null=unknown, true/false once tested

// ── V12 Offline-first layer ────────────────────────────────────────────────
// Durable local cache: IndexedDB is used instead of localStorage so business
// records can survive offline sessions without bloating the synchronous store.
const SHERI_LOCAL_DB='shericeri_offline_v13';
const SHERI_LOCAL_DB_VERSION=15;
let sheriOfflineDb=null;
let sheriConnectivity=navigator.onLine?'online':'offline';
let sheriSyncBusy=false;
let sheriSyncBatchDepth=0;
let accServerSnapshotAuthoritative=false;
let accServerSnapshotRefreshing=false;
let sheriSyncQueued=0;
let sheriSyncRetryTimer=null;
let sheriOfflineVoiceNote='';

function sheriNow(){return new Date().toISOString()}
function sheriUuid(){try{return crypto.randomUUID()}catch(_){return 'local-'+Date.now()+'-'+Math.random().toString(16).slice(2)}}
function sheriIsOffline(){return !navigator.onLine||sheriConnectivity==='offline'}
function sheriToast(message,kind='success'){
  try{message=window.AIBOS_I18N?.translate?.(String(message||''))||message}catch(_){}
  let el=document.getElementById('sheriToast');
  if(!el){el=document.createElement('div');el.id='sheriToast';el.className='sheri-toast';el.setAttribute('role','status');el.setAttribute('aria-live','polite');document.body.appendChild(el);}
  el.textContent=String(message||'');el.style.background=kind==='error'?'#7f1d1d':kind==='warning'?'#78350f':'#172554';
  clearTimeout(window._sheriToastTimer);window._sheriToastTimer=setTimeout(()=>el.remove(),4200);
}
function sheriPendingText(value){
  const raw=String(value??'');
  try{return window.AIBOS_I18N?.translate?.(raw)||raw}catch(_){return raw}
}
function sheriPendingActivityDetails(op){
  const r=op.record||{},fmt=v=>money(Number(v||0));
  if(op.type==='sale_cart_upsert'){const rows=op.records||op.sales||[],total=rows.reduce((s,x)=>s+Number(x.qty||0)*Number(x.price||0),0);return rows.length+' line(s) · Total '+fmt(total);}
  if(op.type==='sale_upsert')return (r.product_name_snapshot||'Sale')+' · '+Number(r.qty||0)+' × '+fmt(r.price)+' = '+fmt(Number(r.qty||0)*Number(r.price||0));
  if(op.type==='expense_upsert')return (r.description||'Expense')+' · '+fmt(r.amount);
  if(op.type==='product_upsert')return (r.name||'Product')+' · Stock '+Number(r.stock||0)+' · Cost value '+fmt(Number(r.stock||0)*Number(r.cost||0));
  if(op.type==='inventory_adjustment')return (product(op.product_id)?.name||'Product')+' · Quantity '+(Number(op.quantity_delta)>0?'+':'')+Number(op.quantity_delta||0)+' · '+(op.reason||'Adjustment');
  if(op.type==='purchase_upsert')return (r.product_name_snapshot||'Purchase')+' · '+Number(r.qty||0)+' × '+fmt(r.unit_cost)+' = '+fmt(Number(r.qty||0)*Number(r.unit_cost||0));
  if(op.type==='cash_upsert')return (r.description||'Cash movement')+' · '+fmt(r.amount);
  if(op.type==='accounting_journal_batch')return (op.entry?.description||'Journal entry')+' · Debit '+fmt((op.lines||[]).reduce((s,x)=>s+Number(x.debit||0),0));
  if(op.type==='accounting_upsert')return (r.name||r.description||op.table||'Accounting record')+(r.amount!=null?' · '+fmt(r.amount):'');
  return r.name||r.description||r.reason||'Saved activity; details will appear after synchronization';
}
async function sheriTogglePendingSync(){
  const panel=document.getElementById('sheriPendingSyncPanel');if(!panel)return;
  panel.style.maxHeight='440px';panel.style.overflowY='auto';panel.style.overscrollBehavior='contain';
  const opening=panel.style.display!=='block';panel.style.display=opening?'block':'none';if(!opening)return;
  panel.innerHTML='<b>'+esc(sheriPendingText('Loading pending activities…'))+'</b>';
  try{
    const pending=(await sheriGetAll('outbox')).slice().sort((a,b)=>String(b.created_at||'').localeCompare(String(a.created_at||'')));
    const blocked=pending.filter(x=>x.blocked).length;
    const labels={inventory_adjustment:'Inventory adjustment',sale_cart_upsert:'Sale invoice recorded',sale_upsert:'Sale recorded',sale_delete:'Sale voided',sale_void:'Sale voided',product_upsert:'Product saved',product_delete:'Product deleted',expense_upsert:'Expense recorded',expense_delete:'Expense deleted',accounting_journal_batch:'Accounting entry',customer_credit_receipt:'Customer credit repayment',accounting_upsert:'Accounting record',memory_insert:'Shericeri memory',merchant_upsert:'Business profile',purchase_upsert:'Purchase recorded',cash_upsert:'Cash movement',budget_upsert:'Budget updated'};
    let out='<b>'+pending.length+' '+esc(sheriPendingText('pending activities on this device'))+'</b> · '+blocked+' '+esc(sheriPendingText('need attention'));if(!pending.length)out='<b>'+esc(sheriPendingText('Everything is synchronized.'))+'</b>';
    for(const item of pending){
      const op=item.op||{},status=item.blocked?'Needs attention':item.next_retry_at&&new Date(item.next_retry_at)>new Date()?'Waiting for retry':'Waiting to sync';
      const reason=item.last_error?sheriLocalized('This activity could not be synchronized. Review your connection and permissions; detailed diagnostics are retained for support.','Cette activité n’a pas pu être synchronisée. Vérifiez votre connexion et vos autorisations ; les diagnostics détaillés sont conservés pour le support.','Iki gikorwa nticyoherejwe. Genzura internet n’uburenganzira; ibisobanuro birambuye bibikwa kugira ngo ubufasha bubashe kubigenzura.'):(item.blocked?sheriLocalized('The server needs this activity reviewed before it can be retried.','Le serveur nécessite une vérification de cette activité avant une nouvelle tentative.','Seriveri isaba ko iki gikorwa kibanza gusuzumwa mbere yo kongera kugerageza.') :item.next_retry_at?sheriLocalized('A previous sync attempt failed; automatic retry is scheduled.','Une tentative de synchronisation a échoué ; une nouvelle tentative automatique est programmée.','Igerageza ryo kohereza amakuru ryabanje kunanirana; hazongera kugeragezwa byikora.') :sheriLocalized('Saved on this device and waiting for the next sync attempt.','Enregistré sur cet appareil et en attente de la prochaine synchronisation.','Byabitswe kuri iki gikoresho kandi bitegereje kongera koherezwa.'));
      out+='<div class="sheri-pending-item"><b>'+esc(sheriPendingText(labels[op.type]||String(op.type||'Business update').replace(/_/g,' ')))+'</b> <span class="pill">'+esc(sheriPendingText(status))+'</span><div>'+esc(sheriPendingText(sheriPendingActivityDetails(op)))+'</div><div class="sub">'+esc(item.created_at?new Date(item.created_at).toLocaleString():'Time unavailable')+' · '+esc(sheriPendingText('attempts:'))+' '+(Number(item.attempts)||0)+'</div><div>'+esc(sheriPendingText(reason))+'</div>'+(item.next_retry_at?'<div class="sub">'+esc(sheriPendingText('Next retry:'))+' '+esc(new Date(item.next_retry_at).toLocaleString())+'</div>':'')+'</div>';
    }
    out+='<div class="actions" style="margin-top:10px"><button class="btn small secondary" onclick="sheriTogglePendingSync()">Close</button>'+(blocked?'<button class="btn small" onclick="sheriRetryBlockedWithConfirm()">Review and retry blocked items</button>':'')+'</div>';panel.innerHTML=out;
  }catch(e){console.warn('[Pending sync panel]',e);panel.innerHTML='<b>'+esc(sheriPendingText('Could not read pending activities.'))+'</b>';}
}
async function sheriRetryBlockedWithConfirm(){
  const n=(await sheriGetAll('outbox')).filter(x=>x.blocked).length;if(!n)return sheriToast('There are no blocked activities.','warning');
  if(!confirm('Retry '+n+' blocked activities? This resubmits them without changing their business details.'))return;
  const count=await sheriRetryBlockedSync();sheriToast(count+' activities returned to the sync queue.');
  const panel=document.getElementById('sheriPendingSyncPanel');if(panel){panel.style.display='none';await sheriTogglePendingSync();}
}
function sheriSetStorageHealth(mode){
  const el=document.getElementById('sheriStorageLabel');
  const copy=mode==='durable'
    ?sheriLocalized('Local storage: ready','Stockage local : prêt','Ububiko bwo kuri iki gikoresho buriteguye')
    :mode==='memory'
      ?sheriLocalized('⚠ Temporary memory only — saving business changes is paused until durable storage is available.','⚠ Mémoire temporaire uniquement — l’enregistrement des opérations est suspendu jusqu’au rétablissement du stockage durable.','⚠ Ububiko burambye ntibuboneka — kwandika ibikorwa by’ubucuruzi byahagaritswe kugeza bubonetse.')
      :sheriLocalized('Checking local storage…','Vérification du stockage local…','Haragenzurwa ububiko bwo kuri iki gikoresho…');
  if(el){el.textContent=copy;el.dataset.storageMode=mode;el.title=copy;}
  const bar=document.getElementById('sheriOfflineBar');
  if(bar){bar.dataset.storageMode=mode;bar.style.borderColor=mode==='memory'?'#d97706':'#cbd5e1';}
}
function sheriSetConnectivity(mode,reason=''){
  sheriConnectivity=mode;
  if(mode==='offline'&&sheriMemoryOnly)reason=sheriLocalized('WARNING: durable local storage is unavailable. Do not record transactions offline; changes may be lost.','AVERTISSEMENT : le stockage local durable est indisponible. Ne saisissez pas de transactions hors ligne ; les changements peuvent être perdus.','UMUBURO: ububiko burambye bwo kuri iki gikoresho ntibuboneka. Ntukore ibikorwa udafite interineti; ibyo uhinduye bishobora gutakara.');
  sheriSetStorageHealth(sheriMemoryOnly?'memory':(sheriOfflineDb?'durable':'checking'));
  const dot=mode==='online'?'🟢':mode==='degraded'?'🟠':'🔴';
  const label=mode==='online'?'Online':mode==='degraded'?'Syncing with retry':'Offline';
  const el=document.getElementById('sheriConnectivityLabel'); if(el)el.textContent=`${dot} ${label}`;
  const bar=document.getElementById('sheriOfflineBar'); if(bar)bar.style.background=mode==='offline'?'#fef2f2':mode==='degraded'?'#fffbeb':'#f8fafc';
  const sync=document.getElementById('sheriSyncLabel'); if(sync)sync.textContent=reason||`${sheriSyncQueued} pending local change(s)`;
  const pendingButton=document.getElementById('sheriPendingSyncButton');
  if(pendingButton)pendingButton.textContent=sheriPendingText('Pending activity')+` (${Number(sheriSyncQueued)||0})`;
}
let sheriMemoryOnly=false;
let sheriOfflineDbOpening=null;
const sheriMemoryStores=new Map();
function sheriMemoryStore(name){if(!sheriMemoryStores.has(name))sheriMemoryStores.set(name,new Map());return sheriMemoryStores.get(name);}
function sheriOpenLocalDb(){
  if(sheriOfflineDb){sheriSetStorageHealth('durable');return Promise.resolve(sheriOfflineDb);}
  if(sheriOfflineDbOpening)return sheriOfflineDbOpening;
  if(sheriMemoryOnly||!window.indexedDB){sheriMemoryOnly=true;sheriSetStorageHealth('memory');return Promise.resolve(null);}
  const opening=new Promise(resolve=>{
    let settled=false;const finish=value=>{if(settled)return;settled=true;resolve(value)};
    let req;try{req=indexedDB.open(SHERI_LOCAL_DB,SHERI_LOCAL_DB_VERSION)}catch(_){sheriMemoryOnly=true;sheriSetStorageHealth('memory');finish(null);return;}
    req.onupgradeneeded=()=>{
      const db=req.result,tx=req.transaction;
      for(const store of ['meta','merchants','products','sales','expenses','outbox','conflicts','memory','customers','suppliers','purchases','productBatches','cashEntries','budgets','accounts','journalEntries','journalLines','invoices','bills','payments','bankAccounts','taxRates','recurringTransactions','accountingSettings','auditLog','batches'])if(!db.objectStoreNames.contains(store))db.createObjectStore(store,{keyPath:'key'});
      try{tx.objectStore('meta').put({key:'schema',version:15,migrated_at:new Date().toISOString()})}catch(_){}
    };
    req.onsuccess=()=>{
      if(settled){try{req.result.close()}catch(_){};return}
      sheriOfflineDb=req.result;
      req.result.onversionchange=()=>{try{req.result.close()}catch(_){};if(sheriOfflineDb===req.result)sheriOfflineDb=null};
      sheriSetStorageHealth('durable');finish(req.result);
    };
    req.onerror=()=>{sheriMemoryOnly=true;sheriSetStorageHealth('memory');finish(null)};
    req.onblocked=()=>{sheriMemoryOnly=true;sheriSetStorageHealth('memory');finish(null)};
  });
  sheriOfflineDbOpening=opening;
  opening.then(()=>{if(sheriOfflineDbOpening===opening)sheriOfflineDbOpening=null});
  return opening;
}
function sheriTx(store,mode='readonly'){if(!sheriOfflineDb)throw new Error('Offline database not initialized');return sheriOfflineDb.transaction(store,mode).objectStore(store);}
async function sheriPut(store,key,value){
  const db=await sheriOpenLocalDb();
  if(!db)throw new Error(sheriLocalized(
    'Saving is paused because durable local storage is unavailable. Re-enable site storage or reconnect before recording business changes.',
    'Enregistrement suspendu : le stockage local durable est indisponible. Réactivez le stockage du site ou reconnectez-vous avant de saisir des opérations.',
    'Kubika byahagaritswe kuko ububiko burambye bwo kuri iki gikoresho butaboneka. Ongera wemere ububiko bw’urubuga cyangwa wongere uhuze na interineti mbere yo kwandika ibikorwa by’ubucuruzi.'
  ));
  return new Promise((resolve,reject)=>{const req=sheriTx(store,'readwrite').put({key,...value});req.onsuccess=()=>resolve(true);req.onerror=()=>reject(req.error)});
}
async function sheriBulkPut(store,rows){
  const items=(rows||[]).filter(x=>x&&x.key);
  if(!items.length)return true;
  const db=await sheriOpenLocalDb();
  if(!db)throw new Error(sheriLocalized(
    'Saving is paused because durable local storage is unavailable. Re-enable site storage or reconnect before recording business changes.',
    'Enregistrement suspendu : le stockage local durable est indisponible. Réactivez le stockage du site ou reconnectez-vous avant de saisir des opérations.',
    'Kubika byahagaritswe kuko ububiko burambye bwo kuri iki gikoresho butaboneka. Ongera wemere ububiko bw’urubuga cyangwa wongere uhuze na interineti mbere yo kwandika ibikorwa by’ubucuruzi.'
  ));
  return new Promise((resolve,reject)=>{
    let settled=false;
    const finish=(fn,value)=>{if(settled)return;settled=true;fn(value);};
    let tx;
    try{tx=db.transaction(store,'readwrite');const os=tx.objectStore(store);for(const item of items)os.put(item);}
    catch(e){finish(reject,e);return;}
    tx.oncomplete=()=>finish(resolve,true);
    tx.onerror=()=>finish(reject,tx.error||new Error('Local cache batch write failed'));
    tx.onabort=()=>finish(reject,tx.error||new Error('Local cache batch write was aborted'));
  });
}
async function sheriGet(store,key){const db=await sheriOpenLocalDb();if(!db)return sheriMemoryStore(store).get(key)||null;return new Promise((resolve,reject)=>{const req=sheriTx(store).get(key);req.onsuccess=()=>resolve(req.result||null);req.onerror=()=>reject(req.error)});}
async function sheriGetAll(store){const db=await sheriOpenLocalDb();if(!db)return [...sheriMemoryStore(store).values()];return new Promise((resolve,reject)=>{const req=sheriTx(store).getAll();req.onsuccess=()=>resolve(req.result||[]);req.onerror=()=>reject(req.error)});}
async function sheriDelete(store,key){const db=await sheriOpenLocalDb();if(!db){sheriMemoryStore(store).delete(key);return true;}return new Promise((resolve,reject)=>{const req=sheriTx(store,'readwrite').delete(key);req.onsuccess=()=>resolve(true);req.onerror=()=>reject(req.error)});}
function sheriNativeOfflineVault(){return window.AIBOSX_NATIVE||window.AIBOSX_BROWSER_VAULT||null;}
async function sheriAuthorizeOfflineVault(){
  if(!state.merchant?.id||!session?.user?.id)return false;
  const bridge=sheriNativeOfflineVault();
  if(!bridge||typeof bridge.authorizeOfflineVault!=='function')return false;
  try{
    if(bridge.isBrowserVault&&!(await bridge.authorizeOfflineVault(session.user.id,state.merchant.id,sheriDeviceIdentity().id))){
      const unlocked=await window.__AIBOSX_BROWSER_UNLOCK_VAULT?.();
      if(!unlocked)return false;
    }
    return await bridge.authorizeOfflineVault(session.user.id,state.merchant.id,sheriDeviceIdentity().id)===true;
  }catch(_){return false}
}
async function sheriStoreSecureDraft(kind,recordId,record){
  if(!state.merchant?.id||!session?.user?.id)throw new Error(sheriMigrationText('Sign in or unlock this business before saving a private offline draft.','Connectez-vous ou déverrouillez cette entreprise avant d’enregistrer un brouillon privé hors ligne.','Injira cyangwa ufungure ubu bucuruzi mbere yo kubika inyandiko y’ibanga ya offline.','Ingia au fungua biashara hii kabla ya kuhifadhi rasimu ya faragha ya nje ya mtandao.'));
  const bridge=sheriNativeOfflineVault();
  if(!bridge||typeof bridge.encryptOfflineDraft!=='function')throw new Error(sheriMigrationText('Secure offline storage is unavailable on this device. No private draft was saved.','Le stockage hors ligne sécurisé est indisponible sur cet appareil. Aucun brouillon privé n’a été enregistré.','Ububiko bwizewe bwa offline ntibuboneka kuri iki gikoresho. Nta nyandiko y’ibanga yabitswe.','Hifadhi salama ya nje ya mtandao haipatikani kwenye kifaa hiki. Hakuna rasimu ya faragha iliyohifadhiwa.'));
  if(navigator.onLine&&!window.__SHERI_OFFLINE_PIN_SESSION)await sheriAuthorizeOfflineVault();
  const id=String(kind)+':'+String(recordId);
  const encrypted=await bridge.encryptOfflineDraft(session.user.id,state.merchant.id,id,JSON.stringify(record));
  if(!encrypted)throw new Error(sheriMigrationText('Unlock the offline vault with your device PIN before saving private business information.','Déverrouillez le coffre hors ligne avec le PIN de l’appareil avant d’enregistrer des informations professionnelles privées.','Fungura ububiko bwa offline ukoresheje PIN y’igikoresho mbere yo kubika amakuru y’ibanga y’ubucuruzi.','Fungua hifadhi ya nje ya mtandao kwa PIN ya kifaa kabla ya kuhifadhi taarifa za siri za biashara.'));
  const key='secure-offline-draft:'+state.merchant.id+':'+id;
  await sheriPut('meta',key,{kind:'secure_offline_draft',draft_kind:String(kind),record_id:String(recordId),merchant_id:state.merchant.id,user_id:session.user.id,ciphertext:encrypted,updated_at:sheriNow()});
  return key;
}
async function sheriLoadSecureDrafts(kind){
  if(!state.merchant?.id||!session?.user?.id)return [];
  const bridge=sheriNativeOfflineVault();
  if(!bridge||typeof bridge.decryptOfflineDraft!=='function')return [];
  if(bridge.isBrowserVault&&navigator.onLine&&!window.__SHERI_OFFLINE_PIN_SESSION)await sheriAuthorizeOfflineVault();
  const rows=(await sheriGetAll('meta')).filter(x=>x.kind==='secure_offline_draft'&&x.draft_kind===String(kind)&&x.merchant_id===state.merchant.id&&x.user_id===session.user.id);
  const out=[];
  for(const row of rows){
    try{
      const id=String(kind)+':'+String(row.record_id);
      const raw=await bridge.decryptOfflineDraft(session.user.id,state.merchant.id,id,row.ciphertext);
      if(!raw)continue;
      const record=JSON.parse(raw);
      if(record&&typeof record==='object')out.push({record_id:row.record_id,record,updated_at:row.updated_at});
    }catch(_){}
  }
  return out;
}
async function sheriDeleteSecureDraft(kind,recordId){
  if(!state.merchant?.id)return false;
  const key='secure-offline-draft:'+state.merchant.id+':'+String(kind)+':'+String(recordId);
  return sheriDelete('meta',key);
}

const SHERI_MIGRATION_STORES=['merchants','products','sales','expenses','outbox','conflicts','memory','customers','suppliers','purchases','productBatches','cashEntries','budgets','accounts','journalEntries','journalLines','invoices','bills','payments','bankAccounts','taxRates','recurringTransactions','accountingSettings','auditLog','batches'];
function sheriMigrationText(en,fr,rw,sw){return sheriDocumentText(en,fr,rw,sw)}
function sheriMigrationBytesToBase64(bytes){
  let binary='';for(let i=0;i<bytes.length;i+=0x8000)binary+=String.fromCharCode(...bytes.subarray(i,i+0x8000));
  return btoa(binary);
}
function sheriMigrationBase64ToBytes(value){return Uint8Array.from(atob(value),c=>c.charCodeAt(0))}
async function sheriMigrationEncrypt(payload,passphrase){
  if(!crypto?.subtle)throw new Error(sheriMigrationText('Secure backup encryption is unavailable in this browser.','Le chiffrement sécurisé des sauvegardes est indisponible dans ce navigateur.','Muri uru rubuga, gushishoza kopi y’amakuru mu buryo bwizewe ntibishoboka.','Usimbaji fiche salama wa nakala rudufu haupatikani kwenye kivinjari hiki.'));
  const salt=crypto.getRandomValues(new Uint8Array(16)),iv=crypto.getRandomValues(new Uint8Array(12));
  const material=await crypto.subtle.importKey('raw',new TextEncoder().encode(passphrase),'PBKDF2',false,['deriveKey']);
  const key=await crypto.subtle.deriveKey({name:'PBKDF2',salt,iterations:310000,hash:'SHA-256'},material,{name:'AES-GCM',length:256},false,['encrypt']);
  const cipher=await crypto.subtle.encrypt({name:'AES-GCM',iv},key,new TextEncoder().encode(JSON.stringify(payload)));
  return {format:'AIBOSX-DEVICE-BACKUP',version:1,iterations:310000,salt:sheriMigrationBytesToBase64(salt),iv:sheriMigrationBytesToBase64(iv),ciphertext:sheriMigrationBytesToBase64(new Uint8Array(cipher))};
}
async function sheriMigrationDecrypt(envelope,passphrase){
  if(!envelope||envelope.format!=='AIBOSX-DEVICE-BACKUP'||envelope.version!==1||!Number.isInteger(envelope.iterations)||envelope.iterations<200000||envelope.iterations>600000)throw new Error(sheriMigrationText('This is not a supported AIBOSX migration backup.','Cette sauvegarde de migration AIBOSX n’est pas prise en charge.','Iyi kopi yo kwimura AIBOSX ntiyemewe.','Hii si nakala rudufu inayotumika ya uhamishaji wa AIBOSX.'));
  const material=await crypto.subtle.importKey('raw',new TextEncoder().encode(passphrase),'PBKDF2',false,['deriveKey']);
  const salt=sheriMigrationBase64ToBytes(envelope.salt),iv=sheriMigrationBase64ToBytes(envelope.iv);
  const key=await crypto.subtle.deriveKey({name:'PBKDF2',salt,iterations:envelope.iterations,hash:'SHA-256'},material,{name:'AES-GCM',length:256},false,['decrypt']);
  const plain=await crypto.subtle.decrypt({name:'AES-GCM',iv},key,sheriMigrationBase64ToBytes(envelope.ciphertext));
  return JSON.parse(new TextDecoder().decode(plain));
}
function sheriMigrationBelongsToMerchant(store,row,merchantId){
  const record=row?.record||row,op=row?.op||row?.info?.operation||{};
  if(store==='merchants')return row?.key===merchantId||record?.id===merchantId;
  return row?.merchant_id===merchantId||record?.merchant_id===merchantId||op?.merchant_id===merchantId||op?.record?.merchant_id===merchantId||(Array.isArray(op?.records)&&op.records.some(x=>x?.merchant_id===merchantId))||row?.info?.merchant_id===merchantId;
}
async function sheriMigrationCommitRestoreAtomically(db,additions,draftRows){
  const stores=[...SHERI_MIGRATION_STORES,'meta'];
  return new Promise((resolve,reject)=>{
    let settled=false;
    const finish=(fn,value)=>{if(settled)return;settled=true;fn(value)};
    let tx;
    try{
      tx=db.transaction(stores,'readwrite');
      for(const store of SHERI_MIGRATION_STORES)for(const row of (additions[store]||[]))tx.objectStore(store).put(row);
      for(const row of draftRows)tx.objectStore('meta').put(row);
    }catch(error){
      try{tx?.abort()}catch(_){}
      finish(reject,error);return;
    }
    tx.oncomplete=()=>finish(resolve,draftRows.length);
    tx.onerror=()=>finish(reject,tx.error||new Error('Atomic migration restore failed'));
    tx.onabort=()=>finish(reject,tx.error||new Error('Atomic migration restore was aborted'));
  });
}
function sheriRenderMigrationBackupPanel(){
  const host=document.getElementById('sheriMigrationBackupHost');if(!host)return;
  const title=sheriMigrationText('Encrypted device migration backup','Sauvegarde chiffrée pour migration d’appareil','Kopi y’amakuru ibitswe mu buryo bwizewe yo kwimura igikoresho','Nakala rudufu fiche ya kuhamisha kifaa');
  const help=sheriMigrationText('Use this before replacing the installed V14 app. It includes this device’s saved business records, pending outbox operations and encrypted private drafts. It does not replace your online Supabase backup or your account sign-in. Sign in to the same business and set a new offline PIN before restoring. Keep the passphrase safe.','Utilisez ceci avant de remplacer l’application V14 installée. La sauvegarde comprend les données métier locales, les opérations en attente et les brouillons privés chiffrés. Elle ne remplace pas la sauvegarde Supabase ni votre connexion. Connectez-vous à la même entreprise et définissez un nouveau PIN hors ligne avant la restauration. Conservez la phrase secrète.','Bikoreshe mbere yo gusimbuza porogaramu ya V14 iri kuri telefoni. Harimo amakuru y’ubucuruzi abitswe kuri iki gikoresho, ibikorwa bitegereje koherezwa n’inyandiko z’ibanga zishishoje. Ntibisimbura ububiko bwa Supabase cyangwa kwinjira muri konti. Injira mu bucuruzi bumwe wongere ushyireho PIN nshya ya offline mbere yo kugarura amakuru. Bika ijambo ry’ibanga neza.','Tumia kabla ya kubadilisha programu ya V14 iliyosakinishwa. Inajumuisha rekodi za biashara za kifaa hiki, shughuli zinazosubiri kusawazishwa na rasimu fiche za faragha. Haibadilishi nakala rudufu ya Supabase wala kuingia kwenye akaunti. Ingia kwenye biashara ileile na uweke PIN mpya ya nje ya mtandao kabla ya kurejesha. Hifadhi kauli-siri yako kwa usalama.');
  const pass=sheriMigrationText('Backup passphrase (12+ characters)','Phrase secrète de sauvegarde (12 caractères ou plus)','Ijambo ry’ibanga rya kopi (inyuguti 12 cyangwa zirenga)','Kauli-siri ya nakala rudufu (herufi 12 au zaidi)');
  const exportLabel=sheriMigrationText('Export encrypted device backup','Exporter la sauvegarde chiffrée','Kuramo kopi y’amakuru ishishoje','Hamisha nakala rudufu fiche');
  const importLabel=sheriMigrationText('Restore encrypted device backup','Restaurer la sauvegarde chiffrée','Garura kopi y’amakuru ishishoje','Rejesha nakala rudufu fiche');
  const note=sheriMigrationText('Restore only into the same signed-in user and merchant. Existing records with conflicting IDs are never overwritten.','Restaurez uniquement pour le même utilisateur et la même entreprise. Les enregistrements existants avec des identifiants conflictuels ne sont jamais écrasés.','Garura gusa amakuru y’umukoresha n’ubucuruzi bimwe. Amakuru asanzwe afite nimero zitandukanye ntasimbuzwa.','Rejesha kwa mtumiaji na biashara yuleyule pekee. Rekodi zilizopo zenye vitambulisho vinavyokinzana hazifutwi wala kubadilishwa.');
  host.innerHTML='<div class="card"><h2>'+title+'</h2><p class="sub">'+help+'</p><div class="formgrid"><div><label>'+pass+'</label><input id="sheriMigrationBackupPassphrase" type="password" minlength="12" autocomplete="new-password"></div></div><div class="actions" style="margin-top:12px"><button class="btn" type="button" onclick="sheriExportMigrationBackup()">'+exportLabel+'</button><label class="btn secondary" style="cursor:pointer">'+importLabel+'<input type="file" accept="application/json,.json" style="display:none" onchange="sheriImportMigrationBackup(this)"></label></div><div id="sheriMigrationBackupStatus" class="sub" style="margin-top:10px">'+note+'</div></div>';
}
async function sheriExportMigrationBackup(){
  const status=document.getElementById('sheriMigrationBackupStatus'),pass=document.getElementById('sheriMigrationBackupPassphrase')?.value||'';
  const say=(en,fr,rw,sw)=>{if(status)status.textContent=sheriMigrationText(en,fr,rw,sw)};
  try{
    if(!state.merchant?.id||!session?.user?.id)throw new Error(sheriMigrationText('Sign in to the business before creating a device backup.','Connectez-vous à l’entreprise avant de créer une sauvegarde.','Injira mu bucuruzi mbere yo gukora kopi y’amakuru.','Ingia kwenye biashara kabla ya kutengeneza nakala rudufu.'));
    if(pass.length<12)throw new Error(sheriMigrationText('Use a backup passphrase of at least 12 characters.','Utilisez une phrase secrète d’au moins 12 caractères.','Koresha ijambo ry’ibanga rifite nibura inyuguti 12.','Tumia kauli-siri yenye angalau herufi 12.'));
    const db=await sheriOpenLocalDb();if(!db)throw new Error(sheriMigrationText('Durable local storage is unavailable. No backup was created.','Le stockage local durable est indisponible. Aucune sauvegarde n’a été créée.','Ububiko burambye bwo kuri iki gikoresho ntibuboneka. Nta kopi yakozwe.','Hifadhi ya kudumu haipatikani. Hakuna nakala rudufu iliyoundwa.'));
    if(navigator.onLine&&!window.__SHERI_OFFLINE_PIN_SESSION)await sheriAuthorizeOfflineVault();
    const payload={app:'AIBOSX',schemaVersion:1,userId:session.user.id,merchantId:state.merchant.id,exportedAt:sheriNow(),stores:{},secureDrafts:[]};
    for(const store of SHERI_MIGRATION_STORES){
      const rows=await sheriGetAll(store);
      payload.stores[store]=rows.filter(row=>sheriMigrationBelongsToMerchant(store,row,state.merchant.id));
    }
    const privateRows=(await sheriGetAll('meta')).filter(row=>row.kind==='secure_offline_draft'&&row.merchant_id===state.merchant.id&&row.user_id===session.user.id);
    const bridge=sheriNativeOfflineVault();
    for(const row of privateRows){
      if(!bridge||typeof bridge.decryptOfflineDraft!=='function')throw new Error(sheriMigrationText('Private offline drafts could not be decrypted. Unlock the offline vault and try again.','Les brouillons privés ne peuvent pas être déchiffrés. Déverrouillez le coffre hors ligne et réessayez.','Inyandiko z’ibanga ntizashoboye gufungurwa. Fungura ububiko bwa offline wongere ugerageze.','Rasimu za faragha hazikuweza kufunguliwa. Fungua hifadhi ya nje ya mtandao kisha ujaribu tena.'));
      const recordId=String(row.draft_kind)+':'+String(row.record_id),raw=bridge.decryptOfflineDraft(session.user.id,state.merchant.id,recordId,row.ciphertext);
      if(!raw)throw new Error(sheriMigrationText('A private draft could not be unlocked. No backup was created.','Un brouillon privé n’a pas pu être déverrouillé. Aucune sauvegarde créée.','Inyandiko y’ibanga ntiyafungutse. Nta kopi yakozwe.','Rasimu ya faragha haikuweza kufunguliwa. Hakuna nakala rudufu iliyoundwa.'));
      payload.secureDrafts.push({kind:row.draft_kind,recordId:row.record_id,record:JSON.parse(raw)});
    }
    const envelope=await sheriMigrationEncrypt(payload,pass),json=JSON.stringify(envelope);
    if(json.length>24_000_000)throw new Error(sheriMigrationText('The backup is too large for this app to export safely.','La sauvegarde est trop volumineuse pour être exportée en toute sécurité.','Kopi y’amakuru irenze ingano ishobora gukururwa neza muri porogaramu.','Nakala rudufu ni kubwa mno kuhamishwa kwa usalama na programu hii.'));
    const filename='AIBOSX-device-backup-'+new Date().toISOString().slice(0,10)+'.json';
    if(window.AIBOSX_NATIVE?.saveFile){const bytes=new TextEncoder().encode(json);window.AIBOSX_NATIVE.saveFile(filename,'application/json',sheriMigrationBytesToBase64(bytes))}
    else downloadBlob(new Blob([json],{type:'application/json'}),filename);
    say('Encrypted device backup prepared. Save it somewhere safe before uninstalling V14.','Sauvegarde chiffrée préparée. Enregistrez-la en lieu sûr avant de désinstaller V14.','Kopi y’amakuru ishishoje yateguwe. Yibike ahantu hatekanye mbere yo gukuraho V14.','Nakala rudufu fiche imetayarishwa. Ihifadhi mahali salama kabla ya kuondoa V14.');
  }catch(error){say('Backup failed: '+(error?.message||String(error)),'Échec de la sauvegarde : '+(error?.message||String(error)),'Kopi ntiyakozwe: '+(error?.message||String(error)),'Nakala rudufu imeshindwa: '+(error?.message||String(error)))}
  finally{const field=document.getElementById('sheriMigrationBackupPassphrase');if(field)field.value=''}
}
async function sheriImportMigrationBackup(input){
  const status=document.getElementById('sheriMigrationBackupStatus'),pass=document.getElementById('sheriMigrationBackupPassphrase')?.value||'';
  const say=(en,fr,rw,sw)=>{if(status)status.textContent=sheriMigrationText(en,fr,rw,sw)};
  try{
    const file=input?.files?.[0];if(!file)return;
    if(!state.merchant?.id||!session?.user?.id)throw new Error(sheriMigrationText('Sign in to the same business before restoring.','Connectez-vous à la même entreprise avant la restauration.','Injira mu bucuruzi bumwe mbere yo kugarura amakuru.','Ingia kwenye biashara ileile kabla ya kurejesha.'));
    if(pass.length<12)throw new Error(sheriMigrationText('Enter the backup passphrase (12+ characters).','Saisissez la phrase secrète (12 caractères ou plus).','Andika ijambo ry’ibanga (inyuguti 12 cyangwa zirenga).','Weka kauli-siri (herufi 12 au zaidi).'));
    if(file.size>24*1024*1024)throw new Error(sheriMigrationText('The selected backup exceeds the safe import size.','La sauvegarde dépasse la taille d’importation autorisée.','Kopi wahisemo irenze ingano yemerewe.','Nakala rudufu iliyochaguliwa imezidi ukubwa salama wa kuingiza.'));
    const envelope=JSON.parse(await file.text()),payload=await sheriMigrationDecrypt(envelope,pass);
    if(payload.app!=='AIBOSX'||payload.schemaVersion!==1||payload.userId!==session.user.id||payload.merchantId!==state.merchant.id)throw new Error(sheriMigrationText('This backup belongs to a different user, business or app version. Nothing was changed.','Cette sauvegarde appartient à un autre utilisateur, une autre entreprise ou version. Aucune donnée modifiée.','Iyi kopi ni iy’undi mukoresha, ubucuruzi cyangwa verisiyo. Nta makuru yahinduwe.','Nakala hii ni ya mtumiaji, biashara au toleo tofauti. Hakuna kilichobadilishwa.'));
    if(!payload.stores||typeof payload.stores!=='object'||!Array.isArray(payload.secureDrafts))throw new Error(sheriMigrationText('The backup contents are incomplete. Nothing was changed.','Le contenu de la sauvegarde est incomplet. Aucune donnée modifiée.','Ibirimo muri kopi ntibyujuje ibisabwa. Nta makuru yahinduwe.','Maudhui ya nakala rudufu hayajakamilika. Hakuna kilichobadilishwa.'));
    const db=await sheriOpenLocalDb();if(!db)throw new Error(sheriMigrationText('Durable local storage is unavailable. Nothing was restored.','Le stockage local durable est indisponible. Rien n’a été restauré.','Ububiko burambye ntibuboneka. Nta makuru yagaruwe.','Hifadhi ya kudumu haipatikani. Hakuna kilichorejeshwa.'));
    let total=0;
    for(const store of SHERI_MIGRATION_STORES){
      const rows=payload.stores[store];if(!Array.isArray(rows))throw new Error(sheriMigrationText('The backup is incomplete. Nothing was changed.','La sauvegarde est incomplète. Aucune donnée n’a été modifiée.','Kopi ntiyuzuye. Nta makuru yahinduwe.','Nakala rudufu haijakamilika. Hakuna kilichobadilishwa.'));
      total+=rows.length;if(total>100000)throw new Error(sheriMigrationText('The backup contains too many records. Nothing was changed.','La sauvegarde contient trop d’enregistrements. Aucune donnée modifiée.','Kopi irimo amakuru menshi cyane. Nta makuru yahinduwe.','Nakala rudufu ina rekodi nyingi mno. Hakuna kilichobadilishwa.'));
      for(const row of rows)if(!row||!row.key||!sheriMigrationBelongsToMerchant(store,row,state.merchant.id))throw new Error(sheriMigrationText('The backup contains an invalid or cross-business record. Nothing was changed.','La sauvegarde contient un enregistrement invalide ou lié à une autre entreprise.','Kopi irimo amakuru atari yo cyangwa ajyanye n’ubundi bucuruzi. Nta makuru yahinduwe.','Nakala ina rekodi batili au ya biashara nyingine. Hakuna kilichobadilishwa.'));
    }
    if(payload.secureDrafts.length&&!await sheriAuthorizeOfflineVault())throw new Error(sheriMigrationText('Set up the new device-bound offline PIN before restoring private drafts. No records were changed.','Configurez le nouveau PIN hors ligne lié à l’appareil avant de restaurer les brouillons privés. Aucune donnée modifiée.','Banza ushyireho PIN nshya ya offline kuri iki gikoresho mbere yo kugarura inyandiko z’ibanga. Nta makuru yahinduwe.','Weka PIN mpya ya kifaa ya nje ya mtandao kabla ya kurejesha rasimu za faragha. Hakuna rekodi zilizobadilishwa.'));
    const additions={};
    for(const store of SHERI_MIGRATION_STORES){
      const existing=await sheriGetAll(store),byKey=new Map(existing.filter(row=>sheriMigrationBelongsToMerchant(store,row,state.merchant.id)).map(row=>[row.key,row]));
      additions[store]=[];
      for(const row of payload.stores[store]){
        const current=byKey.get(row.key);
        if(current&&JSON.stringify(current)!==JSON.stringify(row))throw new Error(sheriMigrationText('A local record conflicts with this backup. Nothing was restored; keep the backup file and resolve the conflict first.','Un enregistrement local est en conflit avec cette sauvegarde. Rien n’a été restauré ; conservez le fichier et résolvez le conflit.','Hari amakuru asanzwe atandukanye n’ari muri kopi. Nta makuru yagaruwe; bika dosiye ubanze ukemure itandukaniro.','Rekodi ya ndani inakinzana na nakala hii. Hakuna kilichorejeshwa; hifadhi faili na utatue mgongano kwanza.'));
        if(!current)additions[store].push(row);
      }
    }
    const currentPrivate=(await sheriGetAll('meta')).filter(row=>row.kind==='secure_offline_draft'&&row.merchant_id===state.merchant.id&&row.user_id===session.user.id);
    const privateByKey=new Map(currentPrivate.map(row=>[row.key,row]));
    for(const draft of payload.secureDrafts){
      if(!draft||!draft.kind||!draft.recordId||!draft.record)throw new Error(sheriMigrationText('A private draft in this backup is invalid. Nothing was changed.','Un brouillon privé de cette sauvegarde est invalide. Aucune donnée n’a été modifiée.','Inyandiko y’ibanga iri muri kopi si yo. Nta makuru yahinduwe.','Rasimu ya faragha kwenye nakala hii si sahihi. Hakuna kilichobadilishwa.'));
      const key='secure-offline-draft:'+state.merchant.id+':'+draft.kind+':'+draft.recordId,existing=privateByKey.get(key);
      if(existing){const raw=sheriNativeOfflineVault()?.decryptOfflineDraft?.(session.user.id,state.merchant.id,String(draft.kind)+':'+String(draft.recordId),existing.ciphertext);if(!raw||raw!==JSON.stringify(draft.record))throw new Error(sheriMigrationText('A private draft conflicts with this backup. Nothing was restored.','Un brouillon privé est en conflit avec cette sauvegarde. Rien n’a été restauré.','Inyandiko y’ibanga itandukanye n’iri muri kopi. Nta makuru yagaruwe.','Rasimu ya faragha inakinzana na nakala hii. Hakuna kilichorejeshwa.'));}
    }
    const bridge=sheriNativeOfflineVault(),draftRows=[];
    for(const draft of payload.secureDrafts){
      const key='secure-offline-draft:'+state.merchant.id+':'+draft.kind+':'+draft.recordId;
      if(privateByKey.has(key))continue;
      if(!bridge||typeof bridge.encryptOfflineDraft!=='function')throw new Error(sheriMigrationText('Secure offline storage is unavailable. Nothing was restored.','Le stockage hors ligne sécurisé est indisponible. Rien n’a été restauré.','Ububiko bwizewe bwa offline ntibuboneka. Nta makuru yagaruwe.','Hifadhi salama ya nje ya mtandao haipatikani. Hakuna kilichorejeshwa.'));
      const draftKey=String(draft.kind)+':'+String(draft.recordId);
      const ciphertext=bridge.encryptOfflineDraft(session.user.id,state.merchant.id,draftKey,JSON.stringify(draft.record));
      if(!ciphertext)throw new Error(sheriMigrationText('Unlock the new device offline vault before restoring private drafts. Nothing was restored.','Déverrouillez le coffre hors ligne du nouvel appareil avant de restaurer les brouillons privés. Rien n’a été restauré.','Fungura ububiko bwa offline kuri iki gikoresho mbere yo kugarura inyandiko z’ibanga. Nta makuru yagaruwe.','Fungua hifadhi ya nje ya mtandao kwenye kifaa kipya kabla ya kurejesha rasimu za faragha. Hakuna kilichorejeshwa.'));
      draftRows.push({key,kind:'secure_offline_draft',draft_kind:String(draft.kind),record_id:String(draft.recordId),merchant_id:state.merchant.id,user_id:session.user.id,ciphertext,updated_at:sheriNow()});
    }
    const restoredDrafts=await sheriMigrationCommitRestoreAtomically(db,additions,draftRows);
    await sheriLoadLocalSnapshot(state.merchant.id);
    await sheriLoadAccountingSnapshot(state.merchant.id);
    render();
    say('Restore completed: '+total+' local records checked and '+restoredDrafts+' private drafts restored. Sign-in and offline PIN were not transferred.','Restauration terminée : '+total+' enregistrements locaux vérifiés et '+restoredDrafts+' brouillons privés restaurés. La connexion et le PIN hors ligne ne sont pas transférés.','Kugarura byarangiye: amakuru '+total+' yasuzumwe n’inyandiko z’ibanga '+restoredDrafts+' zagaruwe. Kwinjira na PIN ya offline ntibimuwe.','Urejeshaji umekamilika: rekodi '+total+' zimekaguliwa na rasimu '+restoredDrafts+' za faragha zimerejeshwa. Kuingia na PIN ya nje ya mtandao hazikuhamishwa.');
  }catch(error){say('Restore failed: '+(error?.message||String(error)),'Échec de la restauration : '+(error?.message||String(error)),'Kugarura byanze: '+(error?.message||String(error)),'Urejeshaji umeshindwa: '+(error?.message||String(error)))}
  finally{if(input)input.value='';const field=document.getElementById('sheriMigrationBackupPassphrase');if(field)field.value=''}
}

async function sheriClearMerchantLocalData(merchantId){
  sheriClearOfflineAuthorization(merchantId);
  if(state.merchant?.id===merchantId){try{sheriNativeOfflineVault()?.clearOfflineVaultGrant?.()}catch(_){}}
  if(!merchantId)return;
  const privateRows=(await sheriGetAll('meta')).filter(x=>x.kind==='secure_offline_draft'&&x.merchant_id===merchantId);
  for(const row of privateRows)await sheriDelete('meta',row.key);
  const stores=['merchants','products','sales','expenses','outbox','conflicts','memory','customers','suppliers','purchases','cashEntries','budgets','accounts','journalEntries','journalLines','invoices','bills','payments','bankAccounts','taxRates','recurringTransactions','accountingSettings','auditLog','batches'];
  for(const store of stores){
    const rows=await sheriGetAll(store);
    for(const row of rows){
      const op=row.op||row.info?.operation||{};
      const recordMatches=row.merchant_id===merchantId||row.record?.merchant_id===merchantId||
        op.merchant_id===merchantId||op.record?.merchant_id===merchantId||
        (Array.isArray(op.records)&&op.records.some(x=>x?.merchant_id===merchantId))||
        (Array.isArray(row.info?.sale_ids)&&row.info?.merchant_id===merchantId);
      const merchantMatches=store==='merchants'&&(row.key===merchantId||row.record?.id===merchantId);
      if(recordMatches||merchantMatches)await sheriDelete(store,row.key);
    }
  }
  if(state.merchant?.id===merchantId){
    state.merchant=null;state.currentMembership=null;
    for(const key of ['products','sales','expenses','memory','customers','suppliers','purchases','productBatches','cashEntries','budgets','accounts','journalEntries','journalLines','invoices','bills','payments','bankAccounts','taxRates','recurringTransactions','auditLog'])state[key]=[];
    state.accountingSettings=null;
  }
}
let sheriEphemeralDeviceId='';
function sheriDeviceIdentity(){
  let id='';
  try{id=window.localStorage.getItem('aibos_device_id')||'';if(!id){id=sheriUuid();window.localStorage.setItem('aibos_device_id',id)}}catch(_){}
  if(!id){try{id=window.sessionStorage.getItem('aibos_device_id')||'';if(!id){id=sheriUuid();window.sessionStorage.setItem('aibos_device_id',id)}}catch(_){}}
  if(!id){if(!sheriEphemeralDeviceId)sheriEphemeralDeviceId=sheriUuid();id=sheriEphemeralDeviceId;}
  const ua=navigator.userAgent||'';
  const platform=/Android/i.test(ua)?'Android':/iPhone|iPad|iPod/i.test(ua)?'iOS':/Windows/i.test(ua)?'Windows':/Macintosh/i.test(ua)?'macOS':'Web';
  const browser=/Edg\//i.test(ua)?'Edge':/Firefox\//i.test(ua)?'Firefox':/Chrome\//i.test(ua)?'Chrome':/Safari\//i.test(ua)?'Safari':'Browser';
  return {id,name:(platform+' '+browser+' device').slice(0,100),platform};
}

const SHERI_OFFLINE_AUTH_KEY='aibosx_offline_authorized_v1';
function sheriRememberOfflineAuthorization(userId,merchantId){
  if(!userId||!merchantId||!state.merchant||state.merchant.id!==merchantId)return false;
  try{
    const device=sheriDeviceIdentity();
    const record={version:1,user_id:String(userId),merchant_id:String(merchantId),device_id:device.id,authorized_at:new Date().toISOString(),membership:state.currentMembership||null};
    localStorage.setItem(SHERI_OFFLINE_AUTH_KEY,JSON.stringify(record));
    return true;
  }catch(error){console.warn('[Shericeri offline auth] trusted-device record unavailable',error);return false}
}
function sheriHasTrustedOfflineAuthorization(userId,merchantId){
  try{
    const record=JSON.parse(localStorage.getItem(SHERI_OFFLINE_AUTH_KEY)||'null');
    return !!(record&&record.version===1&&record.user_id===String(userId)&&record.merchant_id===String(merchantId)&&record.device_id===sheriDeviceIdentity().id);
  }catch(_){return false}
}
function sheriClearOfflineAuthorization(merchantId=null){
  try{
    const raw=localStorage.getItem(SHERI_OFFLINE_AUTH_KEY);
    const record=raw?JSON.parse(raw):null;
    if(!merchantId||!record||record.merchant_id===merchantId)localStorage.removeItem(SHERI_OFFLINE_AUTH_KEY);
  }catch(_){try{localStorage.removeItem(SHERI_OFFLINE_AUTH_KEY)}catch(__){}}
}
async function sheriRestoreOfflineWorkspace(){
  if(!sheriIsActuallyOffline()||!window.indexedDB||sheriMemoryOnly)return false;
  let record;
  try{record=JSON.parse(localStorage.getItem(SHERI_OFFLINE_AUTH_KEY)||'null')}catch(_){return false}
  if(!record||record.version!==1||!record.user_id||!record.merchant_id||!record.device_id)return false;
  if(record.device_id!==sheriDeviceIdentity().id)return false;
  const snapshot=await sheriGet('meta','offline_snapshot:'+record.merchant_id).catch(()=>null);
  if(!snapshot||snapshot.version!==1||snapshot.user_id!==record.user_id||snapshot.device_id!==record.device_id)return false;
  const cached=await sheriGet('merchants',record.merchant_id).catch(()=>null);
  if(!cached)return false;
  const merchant=cached.record||cached;
  const cachedUser=cached.local_user_id||merchant.user_id||cached.user_id;
  if(cachedUser!==record.user_id)return false;
  if(!merchantProfileComplete(merchant))return false;
  state.currentMembership=record.membership||cached.membership||null;
  session={user:{id:record.user_id},access_token:null,offline:true};
  const loaded=await sheriLoadLocalSnapshot(record.merchant_id).catch(error=>{console.warn('[Shericeri offline auth] snapshot restore failed',error);return false});
  if(!loaded)return false;
  document.getElementById('authScreen').style.display='none';
  document.getElementById('onboardingScreen').style.display='none';
  document.getElementById('appRoot').style.display='';
  sheriSetConnectivity('offline','Previously authorized device — using saved business data. Reconnect to verify access and synchronize.');
  render();
  const notice=document.getElementById('shericeriNotice');
  if(notice)notice.textContent='Offline mode — this previously authorized device is using its saved business workspace. Reconnect to verify access and synchronize.';
  sheriPerfMark('offline-trusted-workspace-restored');
  return true;
}
async function sheriRegisterDeviceSession(merchantId){
  const device=sheriDeviceIdentity();
  const {data,error}=await sb.rpc('shericeri_register_device_session',{
    p_merchant_id:merchantId,p_device_id:device.id,p_device_name:device.name,p_platform:device.platform
  });
  if(error)throw error;
  if(data?.ok!==true){
    const reason=data?.device_mismatch?'This login is already registered to another device.':
      data?.revoked?'This device session has been revoked.':'The server did not authorize this device session.';
    throw new Error(reason);
  }
  return true;
}
async function sheriVerifyActiveStaffMembership(merchantId=state.merchant?.id){
  sheriPerfMark('security-verification-start');
  if(!merchantId||!session?.user?.id)return true;
  if(state.merchant?.user_id===session.user.id){
    // Online owner access is granted only after the server confirms this device
    // session. Offline use remains available from the previously saved workspace.
    if(!navigator.onLine){sheriPerfMark('security-verification-offline-cache');return true}
    try{await sheriRegisterDeviceSession(merchantId);sheriPerfMark('security-verification-success');return true}
    catch(e){
      console.warn('[Shericeri device] owner session verification failed',e);
      const message=String(e?.message||e);
      const explicitDenial=/already registered to another device|device session has been revoked|did not authorize this device session/i.test(message);
      if(!explicitDenial&&sheriHasTrustedOfflineAuthorization(session.user.id,merchantId)){
        sheriSetConnectivity('offline','Server unavailable — continuing with this device’s previously authorized local workspace.');
        sheriPerfMark('security-verification-local-fallback');
        return true;
      }
      if(explicitDenial)await sheriClearMerchantLocalData(merchantId);
      try{await sb.auth.signOut({scope:'local'})}catch(_){}
      return false;
    }
  }
  const {data,error}=await sb.from('merchant_members').select('id,merchant_id,user_id,full_name,role,permissions,responsibility,status').eq('merchant_id',merchantId).eq('user_id',session.user.id).maybeSingle();
  if(error){
    if(sheriHasTrustedOfflineAuthorization(session.user.id,merchantId)&&state.currentMembership?.status==='active'){
      sheriSetConnectivity('offline','Server unavailable — continuing with this device’s previously authorized local workspace.');
      sheriPerfMark('security-verification-local-fallback');
      return true;
    }
    throw error;
  }
  if(data?.status==='active'){
    try{await sheriRegisterDeviceSession(merchantId);state.currentMembership=data;sheriPerfMark('security-verification-success');return true;}
    catch(e){
      console.warn('[Shericeri device] staff session rejected',e);
      if(/already registered to another device|device session has been revoked|did not authorize this device session/i.test(String(e?.message||e))){
        await sheriClearMerchantLocalData(merchantId);
      }
      try{await sb.auth.signOut({scope:'local'})}catch(_){}
      return false;
    }
  }
  // A missing or suspended membership is an explicit authorization denial.
  sheriPerfMark('security-verification-denied');
  await sheriClearMerchantLocalData(merchantId);
  try{await sb.auth.signOut({scope:'local'})}catch(_){}
  return false;
}
async function sheriSaveSnapshot(){
  if(!state.merchant)return;
  const mid=state.merchant.id;
  const jobs=[
    sheriBulkPut('merchants',[{key:mid,user_id:state.merchant.user_id,local_user_id:session?.user?.id||null,membership:state.currentMembership||null,record:{...state.merchant}}]),
    ...[['products',state.products],['sales',state.sales],['expenses',state.expenses],['memory',state.memory],['customers',state.customers],['suppliers',state.suppliers],['purchases',state.purchases],['batches',state.productBatches],['cashEntries',state.cashEntries],['budgets',state.budgets]].map(([store,rows])=>
      sheriBulkPut(store,(rows||[]).map(row=>({key:row.id,merchant_id:mid,record:{...row}})))
    )
  ];
  await Promise.all(jobs);
}
async function sheriSaveAccountingSnapshot(){
  if(!state.merchant)return;
  const mid=state.merchant.id;
  const groups=[['accounts',state.accounts],['journalEntries',state.journalEntries],['journalLines',state.journalLines],['invoices',state.invoices],['bills',state.bills],['payments',state.payments],['bankAccounts',state.bankAccounts],['taxRates',state.taxRates],['recurringTransactions',state.recurringTransactions],['auditLog',state.auditLog]];
  const jobs=groups.map(([store,rows])=>sheriBulkPut(store,(rows||[]).map(row=>({key:row.id||row.key,merchant_id:mid,record:{...row}}))));
  if(state.accountingSettings)jobs.push(sheriBulkPut('accountingSettings',[{key:'settings',merchant_id:mid,record:{...state.accountingSettings}}]));
  await Promise.all(jobs);
}
async function sheriLoadAccountingSnapshot(merchantId){
  await sheriOpenLocalDb();
  const stores=['accounts','journalEntries','journalLines','invoices','bills','payments','bankAccounts','taxRates','recurringTransactions','accountingSettings','auditLog'];
  const vals=await Promise.all(stores.map(x=>sheriGetAll(x)));
  const [as,jes,jls,ins,bills,pays,banks,taxes,recs,sets]=vals;
  const pick=a=>a.filter(x=>x.merchant_id===merchantId).map(x=>x.record||x);
  state.accounts=pick(as); state.journalEntries=pick(jes); state.journalLines=pick(jls); state.invoices=pick(ins); state.bills=pick(bills); state.payments=pick(pays); state.bankAccounts=pick(banks); state.taxRates=pick(taxes); state.recurringTransactions=pick(recs); state.auditLog=pick(vals[10]||[]);
  const setting=sets.find(x=>x.merchant_id===merchantId); state.accountingSettings=setting?.record||null;
  return true;
}

async function sheriLoadLocalSnapshot(merchantId){
  await sheriOpenLocalDb();
  const m=await sheriGet('merchants',merchantId);
  const [ps,ss,es,ms,cs,sups,purs,bs,cash,buds]=await Promise.all([sheriGetAll('products'),sheriGetAll('sales'),sheriGetAll('expenses'),sheriGetAll('memory'),sheriGetAll('customers'),sheriGetAll('suppliers'),sheriGetAll('purchases'),sheriGetAll('batches'),sheriGetAll('cashEntries'),sheriGetAll('budgets')]);
  if(!m)return false;
  state.merchant=m.record||m;
  state.products=ps.filter(x=>x.merchant_id===merchantId).map(x=>x.record||x);
  state.sales=ss.filter(x=>x.merchant_id===merchantId).map(x=>x.record||x);
  state.expenses=es.filter(x=>x.merchant_id===merchantId).map(x=>x.record||x);
  state.memory=ms.filter(x=>x.merchant_id===merchantId).map(x=>x.record||x)
    .sort((a,b)=>String(b.created_at||'').localeCompare(String(a.created_at||'')));
  state.customers=cs.filter(x=>x.merchant_id===merchantId).map(x=>x.record||x);
  state.suppliers=sups.filter(x=>x.merchant_id===merchantId).map(x=>x.record||x);
  state.purchases=purs.filter(x=>x.merchant_id===merchantId).map(x=>x.record||x);
  state.productBatches=bs.filter(x=>x.merchant_id===merchantId).map(x=>x.record||x);
  state.cashEntries=cash.filter(x=>x.merchant_id===merchantId).map(x=>x.record||x);
  state.budgets=buds.filter(x=>x.merchant_id===merchantId).map(x=>x.record||x);
  await sheriLoadAccountingSnapshot(merchantId);
  return true;
}
function sherriSyncKick(){
  Promise.resolve().then(()=>sheriSyncOutbox()).catch(()=>{});
  sheriRegisterBackgroundSync().catch(()=>{});
}
async function sheriScheduleSyncRetry(){
  if(sheriSyncRetryTimer){clearTimeout(sheriSyncRetryTimer);sheriSyncRetryTimer=null;}
  if(!navigator.onLine||!session?.access_token||!state.merchant)return;
  try{
    const pending=(await sheriGetAll('outbox')).filter(item=>!item.blocked);
    if(!pending.length)return;
    const dueAt=Math.min(...pending.map(item=>item.next_retry_at?new Date(item.next_retry_at).getTime():Date.now()));
    const delay=Math.max(0,Math.min(2147483000,dueAt-Date.now()));
    sheriSyncRetryTimer=setTimeout(()=>{sheriSyncRetryTimer=null;if(navigator.onLine)sherriSyncKick();},delay);
  }catch(e){console.warn('[Shericeri sync] retry scheduling failed',e);}
}
function sheriBatchLocalTodayKey(){
  const d=new Date();
  return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
}
function sheriBatchFefoOrder(a,b){
  const ae=String(a.expiry_date||'9999-12-31'),be=String(b.expiry_date||'9999-12-31');
  return ae.localeCompare(be)||String(a.received_at||a.created_at||'').localeCompare(String(b.received_at||b.created_at||''))||String(a.id).localeCompare(String(b.id));
}
async function sheriApplyLocalBatchOperation(op){
  if(!state.merchant||!Array.isArray(state.productBatches))return;
  const batches=state.productBatches,touched=new Set(),touchedProducts=new Set(),today=sheriBatchLocalTodayKey();
  const persist=async batch=>{
    batch.merchant_id=state.merchant.id;
    await sheriPut('batches',batch.id,{merchant_id:state.merchant.id,record:{...batch}});
    touched.add(batch.id);
  };
  const consume=async(productId,quantity,allowExpired,sourcePurchaseId=null)=>{
    let remaining=Math.max(0,Number(quantity)||0),allocations=[];
    let candidates=batches.filter(b=>b.product_id===productId&&Number(b.quantity_remaining||0)>0);
    if(sourcePurchaseId){
      const exact=candidates.find(b=>b.purchase_id===sourcePurchaseId);
      candidates=exact?[exact]:candidates.sort(sheriBatchFefoOrder);
    }else{
      candidates=candidates.filter(b=>allowExpired||!b.expiry_date||String(b.expiry_date)>=today).sort(sheriBatchFefoOrder);
    }
    for(const batch of candidates){
      if(remaining<=0)break;
      const take=Math.min(remaining,Number(batch.quantity_remaining||0));
      if(take<=0)continue;
      const before=Number(batch.quantity_remaining||0);
      batch.quantity_remaining=before-take;
      batch._pending=true;
      touchedProducts.add(productId);
      await persist(batch);
      allocations.push({batch_id:batch.id,batch_number:batch.batch_number,expiry_date:batch.expiry_date||null,quantity:take});
      remaining-=take;
    }
    return {allocations,unallocated:remaining};
  };

  if(op.type==='purchase_upsert'&&op.record){
    const r=op.record;
    r.batch_id=r.batch_id||r.id;
    r.batch_number=String(r.batch_number||('PURCHASE-'+String(r.id||'').slice(0,8))).slice(0,120);
    r.expiry_date=r.expiry_date||null;
    if(r.status==='received'&&r.product_id&&Number(r.qty)>0){
      let batch=batches.find(b=>b.id===r.batch_id);
      if(!batch){
        batch={id:r.batch_id,merchant_id:state.merchant.id,product_id:r.product_id,purchase_id:r.id,
          batch_number:r.batch_number,expiry_date:r.expiry_date,quantity_received:Number(r.qty),
          quantity_remaining:Number(r.qty),unit_cost:Number(r.unit_cost||0),source_type:'purchase_receipt',
          source_id:r.id,received_at:r.purchased_at||r.created_at||sheriNow(),_pending:true};
        batches.push(batch);
      }
      touchedProducts.add(r.product_id);
      await persist(batch);
    }
  }else if(op.type==='inventory_adjustment'&&op.product_id){
    const delta=Math.trunc(Number(op.quantity_delta)||0),p=product(op.product_id);
    if(delta>0){
      const id=op.source_id||sheriUuid();op.source_id=id;
      if(!batches.some(b=>b.id===id)){
        const hasActive=batches.some(b=>b.product_id===op.product_id&&Number(b.quantity_remaining||0)>0);
        const movementType=op.movement_type||'adjustment';
        const batch={id,merchant_id:state.merchant.id,product_id:op.product_id,
          batch_number:(movementType==='opening_balance'?'OPENING-':movementType==='customer_return'?'RETURN-':'ADJUST-')+String(id).slice(0,8),
          expiry_date:movementType==='opening_balance'?(p?.expiry_date||null):movementType==='customer_return'?null:(!hasActive?(p?.expiry_date||null):null),
          quantity_received:delta,quantity_remaining:delta,unit_cost:Number(op.unit_cost??p?.cost??0),
          source_type:movementType,source_id:id,received_at:sheriNow(),_pending:true};
        batches.push(batch);touchedProducts.add(op.product_id);await persist(batch);
      }
    }else if(delta<0){
      const result=await consume(op.product_id,-delta,true,op.movement_type==='supplier_return'?op.source_id:null);
      op.local_batch_allocations=result.allocations;
      op.local_batch_unallocated=result.unallocated;
    }
  }else if(op.type==='sale_cart_upsert'){
    const records=op.records||op.sales||[],groups=new Map();
    for(const row of records){
      if(!row?.product_id)continue;
      groups.set(row.product_id,(groups.get(row.product_id)||0)+Math.max(0,Number(row.qty)||0));
    }
    const allocations=[];
    for(const [productId,qty] of groups){
      if(!batches.some(b=>b.product_id===productId))continue;
      const result=await consume(productId,qty,false);
      allocations.push({product_id:productId,batches:result.allocations,unallocated:result.unallocated});
    }
    if(allocations.length)op.local_batch_allocations=allocations;
  }
  for(const productId of touchedProducts){
    const p=product(productId);
    if(!p)continue;
    p.expiry_date=batches.filter(b=>b.product_id===productId&&Number(b.quantity_remaining||0)>0&&b.expiry_date)
      .map(b=>String(b.expiry_date)).sort()[0]||null;
    await sheriPut('products',p.id,{merchant_id:state.merchant.id,record:{...p}});
  }
  state.productBatches=batches;
}
async function sheriQueue(op){
  const key=sheriUuid();
  await sheriApplyLocalBatchOperation(op);
  await sheriPut('outbox',key,{created_at:sheriNow(),op,attempts:0,blocked:false});
  await sheriQueueCount();
  sheriSetConnectivity(sheriConnectivity);
  if(navigator.onLine&&sheriSyncBatchDepth===0)sherriSyncKick();
  return key;
}
async function sheriWithSyncBatch(task){
  sheriSyncBatchDepth++;
  try{return await task();}
  finally{
    sheriSyncBatchDepth=Math.max(0,sheriSyncBatchDepth-1);
    if(sheriSyncBatchDepth===0&&navigator.onLine)sherriSyncKick();
  }
}
async function sheriQueueMemory(category,content){
  if(!state.merchant||!content||!content.trim())return null;
  const record={
    id:sheriUuid(),
    merchant_id:state.merchant.id,
    category,
    content:content.trim().slice(0,2000),
    created_at:sheriNow(),
    last_referenced_at:null,
    reference_count:0,
    deleted:false,
  };
  state.memory.unshift(record);
  await sheriPut('memory',record.id,{merchant_id:state.merchant.id,record:{...record}});
  await sheriQueue({type:'memory_insert',record});
  return record;
}
// V12.14.1 mechanical memory-write rule (deliberately simple for a first
// working version — an LLM-judged "is this memory-worthy" pass is a
// reasonable next step, but starting mechanical keeps this debuggable and
// cheap while the plumbing gets proven out).
const SHERI_REMEMBER_TRIGGER=/\b(remember that|remember this|please remember|note that|keep in mind that|souviens[- ]toi que|n'oublie pas que|retiens que|wibuke ko|wibuke)\b/i;
function sheriDecideMemoryWrite(userText,answerText,route){
  const u=String(userText||'').trim();
  if(!u)return null;
  if(SHERI_REMEMBER_TRIGGER.test(u)){
    return {category:'preference',content:u.slice(0,500)};
  }
  // Casual/general small talk isn't worth a durable memory row; anything
  // that reached business data, deep analysis, or web search is.
  if(route==='local_business'||route==='deep'||route==='search'||route==='general'){
    const a=String(answerText||'').trim();
    const compact=`Q: ${u.slice(0,200)}${a?` — A: ${a.slice(0,300)}`:''}`;
    return {category:'summary',content:compact};
  }
  return null;
}
// Selects a small, prompt-budget-conscious set of memory rows to inject
// into the next request — most recent preferences/insights first (they're
// durable and cheap), then a handful of recent summaries for continuity.
// Deliberately recency-based rather than semantic/relevance-ranked for v1;
// see project notes for why that ordering was chosen deliberately.
function sheriRecentMemoryForPrompt(){
  const active=(state.memory||[]).filter(m=>!m.deleted);
  const durable=active.filter(m=>m.category==='preference'||m.category==='insight').slice(0,6);
  const summaries=active.filter(m=>m.category==='summary').slice(0,4);
  return [...durable,...summaries]
    .sort((a,b)=>String(b.created_at||'').localeCompare(String(a.created_at||'')))
    .map(m=>({category:m.category,content:m.content}));
}
async function sheriRegisterBackgroundSync(){
  try{
    if(!('serviceWorker' in navigator)||!('SyncManager' in window))return false;
    const reg=await navigator.serviceWorker.ready;
    await reg.sync.register('shericeri-outbox-sync');
    return true;
  }catch(_){return false}
}
async function sheriQueueCount(){
  const items=await sheriGetAll('outbox');
  sheriSyncQueued=items.length;
  const pendingButton=document.getElementById('sheriPendingSyncButton');
  if(pendingButton)pendingButton.textContent=sheriPendingText('Pending activity')+` (${sheriSyncQueued})`;
  return sheriSyncQueued;
}

async function sheriRecordConflict(info){
  const key=sheriUuid(); await sheriPut('conflicts',key,{created_at:sheriNow(),info});
}
function sheriServerRecord(record){
  const out={};
  for(const [k,v] of Object.entries(record||{})){
    if(k.startsWith('_')||k==='updated_at')continue;
    out[k]=v;
  }
  return out;
}
async function sheriReconcileMerchantId(){
  if(!session?.user?.id||!navigator.onLine||!state.merchant?._localOnly)return;
  try{
    const local={...state.merchant};
    const oldId=local.id;
    let {data,error}=await sb.from('merchants').select('*').eq('user_id',session.user.id).maybeSingle();
    if(error)throw error;
    if(!data){
      const insertRecord=sheriServerRecord(local);
      delete insertRecord.id;
      const r=await sb.from('merchants').insert({user_id:session.user.id,...insertRecord}).select().single();
      if(r.error)throw r.error;
      data=r.data;
    }
    const newId=data.id;
    // A server merchant already exists: keep its canonical id but apply the
    // complete offline profile that the user just entered before syncing the
    // rest of the outbox. This prevents loss of TIN/country/currency/fiscal year.
    if(newId!==oldId){
      const profile={...sheriServerRecord(local),user_id:session.user.id};
      delete profile.id;
      const r=await sb.from('merchants').update(profile).eq('id',newId).select().single();
      if(r.error)throw r.error;
      data=r.data;
      for(const p of state.products){p.merchant_id=newId;await sheriPut('products',p.id,{merchant_id:newId,record:{...p}})}
      for(const x of state.sales){x.merchant_id=newId;await sheriPut('sales',x.id,{merchant_id:newId,record:{...x}})}
      for(const x of state.expenses){x.merchant_id=newId;await sheriPut('expenses',x.id,{merchant_id:newId,record:{...x}})}
      for(const m of state.memory){m.merchant_id=newId;await sheriPut('memory',m.id,{merchant_id:newId,record:{...m}})}
      for(const c of state.customers){c.merchant_id=newId;await sheriPut('customers',c.id,{merchant_id:newId,record:{...c}})}
      for(const x of state.suppliers){x.merchant_id=newId;await sheriPut('suppliers',x.id,{merchant_id:newId,record:{...x}})}
      for(const x of state.purchases){x.merchant_id=newId;await sheriPut('purchases',x.id,{merchant_id:newId,record:{...x}})}
      for(const x of state.productBatches){x.merchant_id=newId;await sheriPut('batches',x.id,{merchant_id:newId,record:{...x}})}
      for(const x of state.cashEntries){x.merchant_id=newId;await sheriPut('cashEntries',x.id,{merchant_id:newId,record:{...x}})}
      for(const x of state.budgets){x.merchant_id=newId;await sheriPut('budgets',x.id,{merchant_id:newId,record:{...x}})}
      const ops=await sheriGetAll('outbox');
      for(const item of ops){
        const op=item.op||{};
        if(op.type==='merchant_upsert'&&op.record?.id===oldId)op.record.id=newId;
        if(op.record?.merchant_id===oldId)op.record.merchant_id=newId;
        if(Array.isArray(op.records))for(const record of op.records){if(record?.merchant_id===oldId)record.merchant_id=newId;}
        await sheriPut('outbox',item.key,{...item,op});
      }
      // The profile was already applied to the real server merchant. Remove
      // only this stale merchant-upsert operation; data operations still sync.
      const refreshed=await sheriGetAll('outbox');
      for(const item of refreshed){if(item.op?.type==='merchant_upsert'&&item.op?.record?.id===newId)await sheriDelete('outbox',item.key)}
      await sheriDelete('merchants',oldId);
    }
    state.merchant={...data};
    await sheriPut('merchants',newId,{user_id:data.user_id,record:{...data}});
    delete state.merchant._localOnly;
  }catch(e){console.warn('[Shericeri offline] merchant reconcile failed',e)}
}
async function sheriSyncChartAccount(record){
  if(!record?.merchant_id||!record?.code)return {error:new Error('Chart account is missing merchant_id or code')};
  const clean=sheriServerRecord(record); delete clean.id;
  const {data:existing,error:findErr}=await sb.from('chart_of_accounts').select('*').eq('merchant_id',record.merchant_id).eq('code',record.code).maybeSingle();
  if(findErr)return {error:findErr};
  if(existing){
    // The local/offline account may have a different UUID from the server-seeded
    // account. Match by the stable merchant+code key, never by a new UUID.
    const oldId=record.id, serverId=existing.id;
    const {error:updateErr}=await sb.from('chart_of_accounts').update({name:clean.name,type:clean.type,normal_balance:clean.normal_balance,active:clean.active,balance_sheet_class:clean.balance_sheet_class??null}).eq('id',serverId).eq('merchant_id',record.merchant_id);
    if(updateErr)return {error:updateErr};
    if(oldId&&serverId&&oldId!==serverId){
      const remap=(arr)=>{for(const x of (arr||[])){if(x.account_id===oldId)x.account_id=serverId;}}
      remap(state.journalLines); remap(state.bankAccounts);
      for(const x of (state.journalLines||[]))await sheriPut('journalLines',x.id,{merchant_id:state.merchant.id,record:{...x}});
      for(const x of (state.bankAccounts||[]))await sheriPut('bankAccounts',x.id,{merchant_id:state.merchant.id,record:{...x}});
      state.accounts=(state.accounts||[]).map(a=>a.id===oldId?{...a,id:serverId}:a);
      for(const item of await sheriGetAll('outbox')){
        const op=item.op||{};
        if(op.record?.account_id===oldId)op.record.account_id=serverId;
        if(op.record?.accountId===oldId)op.record.accountId=serverId;
        if(op.record?.id===oldId && op.table==='chart_of_accounts')op.record.id=serverId;
        if(op.record?.journal_entry_id&&op.record.account_id===oldId)op.record.account_id=serverId;
        await sheriPut('outbox',item.key,{...item,op});
      }
    }
    await sheriSaveAccountingSnapshot();
    return {data:{...existing,...clean,id:serverId}};
  }
  const {data:inserted,error:insertErr}=await sb.from('chart_of_accounts').insert({...clean,id:record.id}).select().single();
  return {data:inserted,error:insertErr};
}
function sheriSyncErrorInfo(err){
  const message=String(err?.message||err||'Sync failed').slice(0,240);
  const status=Number(err?.status||err?.code||0)||0;
  const lower=message.toLowerCase();
  // Database integrity failures cannot be repaired by replaying the same
  // operation. Keep them visible for review instead of retrying every minute.
  const permanent=status>=400&&status<500&&![401,408,409,425,429].includes(status) || /permission denied|row-level security|violates .*constraint|invalid input syntax|does not exist|aibos integrity|opening stock requires exactly one active opening inventory journal/.test(lower);
  return {message,status,permanent};
}
function sheriSyncDelayMs(attempts){return Math.min(60000,Math.max(5000,5000*Math.pow(2,Math.min(Number(attempts)||0,4))))}
async function sheriSyncJournalBatch(op){
  const entry=op.entry||{};
  if(entry.source_type==='purchase'){
    const {data:purchase,error:purchaseError}=await sb.from('purchases').select('id,status,stock_applied')
      .eq('id',entry.source_id).eq('merchant_id',entry.merchant_id).maybeSingle();
    if(purchaseError)throw purchaseError;
    if(!purchase||purchase.status!=='received'||purchase.stock_applied!==true)
      throw new Error('Purchase journal is waiting for the matching received purchase and stock movement to be confirmed on the server.');
  }

  let lines=Array.isArray(op.lines)?op.lines:[];
  // Old offline batches can carry locally-generated/stale account UUIDs.
  // Resolve them by the merchant's account code before the server validates
  // the journal. Never guess an account when its original code is unknown.
  const {data:chartData,error:chartError}=await sb.rpc('shericeri_ensure_operational_accounts',{p_merchant_id:entry.merchant_id});
  if(chartError)throw chartError;
  const serverAccounts=Array.isArray(chartData?.accounts)?chartData.accounts:[];
  const previousAccounts=Array.isArray(state.accounts)?state.accounts:[];
  const serverById=new Map(serverAccounts.map(a=>[a.id,a]));
  const serverByCode=new Map(serverAccounts.map(a=>[a.code,a]));
  const previousById=new Map(previousAccounts.map(a=>[a.id,a]));
  lines=lines.map(line=>{
    if(serverById.has(line.account_id))return line;
    const previous=previousById.get(line.account_id);
    // Opening stock has a fixed, explicit double-entry mapping: Inventory
    // (1200) on the debit side and Owner equity (3000) on the credit side.
    // This safely recovers old queued opening-stock batches even when their
    // stale account IDs are no longer present in the local account cache.
    const knownCode=previous?.code||(entry.source_type==='product_opening_stock'?(Number(line.debit||0)>0?'1200':'3000'):null);
    const replacement=knownCode&&serverByCode.get(knownCode);
    if(!replacement||!replacement.active)throw new Error('Queued journal account '+String(knownCode||line.account_id)+' cannot be matched to an active server ledger account. No entry was posted.');
    return {...line,account_id:replacement.id};
  });
  state.accounts=serverAccounts;
  await sheriSaveAccountingSnapshot();
  const {data,error}=await sb.rpc('shericeri_sync_journal_batch',{
    p_merchant_id:entry.merchant_id,
    p_entry_id:entry.id,
    p_entry_date:entry.entry_date,
    p_description:entry.description,
    p_source_type:entry.source_type||null,
    p_source_id:entry.source_id||null,
    p_lines:lines.map(line=>({id:line.id,account_id:line.account_id,debit:line.debit,credit:line.credit,memo:line.memo||null}))
  });
  if(error)throw error;
  if(data!==entry.id)throw new Error('Atomic journal synchronization returned an unexpected entry ID.');
}
async function sheriSyncSaleOperation(op){
  const {data,error}=await sb.rpc('shericeri_sync_sale_stock',{
    p_sale:sheriServerRecord(op.record),
    p_product_id:op.productId,
    p_local_stock:op.localStock,
    p_expected_server_stock:op.expectedServerStock
  });
  if(error)throw error;
  if(data?.stock_conflict){
    await sheriRecordConflict({type:'stock_conflict',product_id:op.productId,local_stock:op.localStock,server_stock:data.server_stock,sale_id:op.record.id,operation:op});
    const conflict=new Error('Sale stock conflict — manual review is required. The sale remains preserved locally and was not marked synchronized.');
    conflict.status=422;throw conflict;
  }

}
async function sheriSyncSaleCartOperation(op){
  const {data,error}=await sb.rpc('shericeri_sync_sale_cart',{
    p_sales:(op.records||[]).map(sheriServerRecord),
    p_stock_checks:op.stockChecks||[]
  });
  if(error)throw error;
  if(data?.stock_conflict){
    for(const conflict of (data.conflicts||[]))await sheriRecordConflict({
      type:'stock_conflict',product_id:conflict.product_id,
      local_stock:conflict.local_stock,server_stock:conflict.server_stock,
      sale_ids:(op.records||[]).map(x=>x.id),operation:op
    });
    const conflict=new Error('Sale cart stock conflict — manual review is required. The complete cart remains preserved locally and was not marked synchronized.');
    conflict.status=422;throw conflict;
  }
  if(data?.ok!==true)throw new Error('The complete sale cart was not synchronized.');
}
async function sheriEnsureProductBeforeStockChange(op){
  const merchantId=op.merchant_id,productId=op.product_id;
  let {data:serverProduct,error}=await sb.from('products').select('id,merchant_id').eq('id',productId).maybeSingle();
  if(error)throw error;
  if(serverProduct&&serverProduct.merchant_id!==merchantId)throw new Error('The selected product belongs to another business. Its stock was not changed.');
  if(serverProduct)return;
  const queued=await sheriGetAll('outbox');
  const pending=queued.find(x=>x.op?.type==='product_upsert'&&x.op.record?.id===productId);
  const local=product(productId),source=pending?.op?.record||local;
  if(!source)throw new Error('Inventory adjustment is waiting for its product to sync.');
  const openingRecord={...source,merchant_id:merchantId,stock:Number(pending?.op?.record?.stock??op.expected_stock??0)};
  await sheriSyncProductOperation({record:openingRecord});
  const verify=await sb.from('products').select('id').eq('id',productId).eq('merchant_id',merchantId).maybeSingle();
  if(verify.error)throw verify.error;
  if(!verify.data)throw new Error('The product has not reached the server yet; its stock movement remains pending.');
}
async function sheriSyncInventoryAdjustmentOperation(op){
  await sheriEnsureProductBeforeStockChange(op);
  const {data,error}=await sb.rpc('shericeri_adjust_product_stock',{
    p_merchant_id:op.merchant_id,p_product_id:op.product_id,p_expected_stock:op.expected_stock,
    p_quantity_delta:op.quantity_delta,p_reason:op.reason,p_movement_type:op.movement_type||'adjustment',
    p_source_id:op.source_id
  });
  if(error)throw error;
  if(data?.stock_conflict){
    const p=product(op.product_id);if(p&&Number.isFinite(Number(data.server_stock))){p.stock=Number(data.server_stock);await sheriPut('products',p.id,{merchant_id:state.merchant.id,record:{...p}});render();}
    await sheriRecordConflict({type:'inventory_adjustment_conflict',product_id:op.product_id,expected_stock:op.expected_stock,server_stock:data.server_stock,operation:op});
    const conflict=new Error('Inventory stock conflict — manual review is required. The adjustment remains preserved locally and was not marked synchronized.');
    conflict.status=422;throw conflict;
  }else if(data?.ok===true){
    const p=product(op.product_id);if(p&&Number.isFinite(Number(data.stock))){p.stock=Number(data.stock);await sheriPut('products',p.id,{merchant_id:state.merchant.id,record:{...p}});}
  }else throw new Error('Inventory adjustment was not recorded.');
}
async function sheriSyncVoidSale(op){
  const {error}=await sb.rpc('shericeri_void_sale',{
    p_merchant_id:op.merchant_id,p_sale_id:op.id,p_transaction_id:op.transaction_id||null,p_reason:op.reason,p_audit_id:op.audit_id
  });
  if(error)throw error;
  // The server has accepted the audited void; allow the next authoritative refresh to win.
  for(const sale of state.sales||[]){
    if(sale.id===op.id||(op.transaction_id&&sale.transaction_id===op.transaction_id)){
      sale._serverConfirmed=true;
      await sheriPut('sales',sale.id,{merchant_id:op.merchant_id,record:{...sale}});
    }
  }
}
async function sheriSyncProductOperation(op){
  const record=sheriServerRecord(op.record);
  // Product metadata writes must never create stock implicitly. All stock
  // quantities are applied by the audited stock RPC, which also posts the
  // matching inventory journal in the same transaction.
  const productInsertRecord={...record,stock:0};
  if(sheriCan('manage_team')){
    const {data:existing,error:findError}=await sb.from('products').select('id').eq('id',record.id).maybeSingle();
    if(findError)throw findError;
    if(existing){
      // Stock is changed only through the audited inventory-adjustment RPC.
      const {stock,...metadata}=record;
      const {error}=await sb.from('products').update(metadata).eq('id',record.id);if(error)throw error;
    }else{
      const {error}=await sb.from('products').insert(productInsertRecord);if(error)throw error;
    }
    return;
  }
  const {data,error}=await sb.from('products').select('id').eq('id',record.id).maybeSingle();
  if(error)throw error;
  if(data)return; // Non-managers may create a product, but never overwrite an existing one.
  const {error:insertError}=await sb.from('products').insert(productInsertRecord);if(insertError)throw insertError;
}
async function sheriEnsurePurchaseDependencies(op){
  const record=sheriServerRecord(op.record),merchantId=record.merchant_id;
  const productId=op.productId||record.product_id;
  let {data:serverProduct,error:productError}=await sb.from('products').select('id,merchant_id').eq('id',productId).maybeSingle();
  if(productError)throw productError;
  if(serverProduct&&serverProduct.merchant_id!==merchantId)throw new Error('The selected product belongs to another business. The purchase was not posted.');
  if(!serverProduct){
    const queued=await sheriGetAll('outbox');
    const pending=queued.find(x=>x.op?.type==='product_upsert'&&x.op.record?.id===productId);
    const local=product(productId),source=pending?.op?.record||local;
    if(!source)throw new Error('Purchase is waiting for its product to sync. No purchase or stock change was posted.');
    // A missing product is created at zero stock. The purchase receipt RPC
    // applies the quantity and weighted-average cost atomically afterward.
    await sheriSyncProductOperation({record:{...source,merchant_id:merchantId,stock:0}});
    const verify=await sb.from('products').select('id').eq('id',productId).eq('merchant_id',merchantId).maybeSingle();
    if(verify.error)throw verify.error;
    if(!verify.data)throw new Error('Purchase is waiting for its product to sync. No purchase or stock change was posted.');
  }
  if(record.supplier_id){
    let {data:serverSupplier,error:supplierError}=await sb.from('suppliers').select('id,merchant_id').eq('id',record.supplier_id).maybeSingle();
    if(supplierError)throw supplierError;
    if(serverSupplier&&serverSupplier.merchant_id!==merchantId)throw new Error('The selected supplier belongs to another business. The purchase was not posted.');
    if(!serverSupplier){
      const queued=await sheriGetAll('outbox');
      const pending=queued.find(x=>x.op?.type==='supplier_upsert'&&x.op.record?.id===record.supplier_id);
      const local=(state.suppliers||[]).find(x=>x.id===record.supplier_id)||pending?.op?.record;
      if(!local||local.merchant_id!==merchantId)throw new Error('Purchase is waiting for the selected supplier to sync. No purchase was posted.');
      const {data:serverSuppliers,error:listError}=await sb.from('suppliers').select('id,name,phone').eq('merchant_id',merchantId).limit(100);
      if(listError)throw listError;
      const norm=value=>String(value||'').trim().toLocaleLowerCase();
      const phone=value=>String(value||'').replace(/[^0-9+]/g,'');
      const same=(serverSuppliers||[]).filter(x=>norm(x.name)===norm(local.name)&&(!local.phone||!x.phone||phone(x.phone)===phone(local.phone)));
      if(same.length===1){
        record.supplier_id=same[0].id;
        op.record={...op.record,supplier_id:same[0].id};
        const localPurchase=(state.purchases||[]).find(x=>x.id===record.id);
        if(localPurchase){localPurchase.supplier_id=same[0].id;await sheriPut('purchases',localPurchase.id,{merchant_id:merchantId,record:{...localPurchase}});}
      }else if(same.length>1){
        throw new Error('More than one supplier matches this purchase. Select the correct supplier before retrying.');
      }else{
        const {error:upsertError}=await sb.from('suppliers').upsert(sheriServerRecord(local),{onConflict:'id'});
        if(upsertError)throw upsertError;
        const verify=await sb.from('suppliers').select('id').eq('id',local.id).eq('merchant_id',merchantId).maybeSingle();
        if(verify.error)throw verify.error;
        if(!verify.data)throw new Error('Purchase is waiting for its supplier to sync. No purchase was posted.');
      }
    }
  }
  return record;
}
async function sheriSyncPurchaseOperation(op){
  const purchaseRecord=await sheriEnsurePurchaseDependencies(op);
  const {data,error}=await sb.rpc('shericeri_sync_purchase_stock',{
    p_purchase:purchaseRecord,
    p_product_id:op.productId||op.record.product_id,
    p_expected_server_stock:op.expectedServerStock??null,
    p_expected_server_cost:op.expectedServerCost??null,
    p_local_stock:op.localStock??null,
    p_local_cost:op.localCost??null
  });
  if(error)throw error;
  if(data?.stock_conflict){
    await sheriRecordConflict({
      type:'purchase_stock_conflict',product_id:op.productId||op.record.product_id,
      local_stock:op.localStock,server_stock:data.server_stock,
      local_cost:op.localCost,server_cost:data.server_cost,purchase_id:op.record.id,operation:op
    });
    const conflict=new Error('Purchase stock conflict — manual review is required. The purchase remains preserved for review.');
    conflict.status=422;
    throw conflict;
  }
  if(data?.ok!==true)throw new Error('The server did not confirm that this purchase was recorded.');
  // Do not clear the durable outbox operation until the server confirms the
  // purchase row and (for received purchases) its inventory movement exist.
  const {data:confirmed,error:verifyError}=await sb.from('purchases')
    .select('id,merchant_id,status,stock_applied,supplier_id,total')
    .eq('id',purchaseRecord.id).eq('merchant_id',purchaseRecord.merchant_id).maybeSingle();
  if(verifyError)throw verifyError;
  if(!confirmed)throw new Error('Purchase sync was acknowledged but the purchase record is missing. It remains queued for safe retry and review.');
  // The purchase RPC runs as the trusted transaction boundary and verifies
  // the receipt movement internally before returning ok:true (including safe
  // idempotent retries). Do not query inventory_movements from the client:
  // authenticated users intentionally have no direct table access.
  if(confirmed.status==='received'&&confirmed.stock_applied!==true){
    throw new Error('Purchase record exists but the server has not confirmed its stock receipt. The operation remains queued for review.');
  }
}
function sheriOutboxPriority(op){if(op?.type==='accounting_upsert'&&op.table==='chart_of_accounts')return 1;return ({merchant_upsert:0,product_upsert:1,supplier_upsert:1,customer_upsert:1,inventory_adjustment:2,purchase_upsert:3,sale_cart_upsert:4,sale_upsert:4})[op?.type]??5;}
async function sheriUnblockSchemaRepairedOperations(){
  const queued=await sheriGetAll('outbox');
  const canManageInventory=sheriCan('manage_inventory');
  const canManageFinance=sheriCan('manage_finance');
  const candidates=queued.filter(item=>{
    if(!item.blocked)return false;
    const errorText=String(item.last_error||'');
    const openingIntegrity=/aibos integrity|opening stock requires exactly one active opening inventory journal/i.test(errorText);
    const permissionFailure=/row-level security|permission denied|not authorized|requires finance permission/i.test(errorText);
    const productRetry=['product_upsert'].includes(item.op?.type)&&!item.retry_recovered_v88&&canManageInventory&&(openingIntegrity||permissionFailure);
    const stockRetry=item.op?.type==='inventory_adjustment'&&!item.retry_recovered_v88&&canManageInventory&&
      (item.op?.movement_type!=='opening_balance'||canManageFinance)&&(openingIntegrity||permissionFailure);
    return productRetry||stockRetry||
      (/created_by/i.test(errorText)&&/schema cache|column/i.test(errorText)&&['product_upsert','supplier_upsert'].includes(item.op?.type))||
      (item.op?.type==='inventory_adjustment'&&/product not found/i.test(errorText)&&(state.products||[]).some(p=>p.id===item.op.product_id))||
      (item.op?.type==='purchase_upsert'&&(/supplier does not belong|product (was )?not found/i.test(errorText))&&(state.products||[]).some(p=>p.id===(item.op.productId||item.op.record?.product_id))&&(!item.op.record?.supplier_id||(state.suppliers||[]).some(x=>x.id===item.op.record.supplier_id)));
  });
  const settingsRetries=queued.filter(item=>item.blocked&&item.op?.type==='accounting_settings_upsert'&&
    item.op.record?.merchant_id===state.merchant?.id&&!item.accounting_settings_rls_retry&&
    /row-level security|permission denied/i.test(String(item.last_error||'')));
  for(const item of settingsRetries){
    await sheriPut('outbox',item.key,{...item,blocked:false,next_retry_at:null,last_status:null,last_error:null,accounting_settings_rls_retry:true,recovered_at:sheriNow()});
  }
  if(!candidates.length)return;
  const [products,suppliers]=await Promise.all([
    sb.from('products').select('created_by,created_by_name').limit(0),
    sb.from('suppliers').select('created_by,created_by_name').limit(0)
  ]);
  if(products.error||suppliers.error)return;
  for(const item of candidates){
    await sheriPut('outbox',item.key,{...item,blocked:false,next_retry_at:null,last_status:null,last_error:null,retry_recovered_v88:true,recovered_at:sheriNow()});
  }
}
async function sheriSyncAccountingSettingsOperation(op){
  const record=op?.record||{},merchantId=String(record.merchant_id||'');
  if(!merchantId||merchantId!==String(state.merchant?.id||''))throw new Error('Accounting settings sync was stopped because the saved business ID does not match the active business. Refresh the active business before retrying.');
  const {data:existing,error:readError}=await sb.from('accounting_settings')
    .select('merchant_id,locked_through,updated_at,created_at').eq('merchant_id',merchantId).maybeSingle();
  if(readError)throw readError;
  const localStamp=Date.parse(record.updated_at||record.created_at||'');
  const applyNewerSettings=async current=>{
    const serverStamp=Date.parse(current?.updated_at||current?.created_at||'');
    if(Number.isFinite(localStamp)&&(!Number.isFinite(serverStamp)||localStamp>serverStamp)){
      const {data,error}=await sb.from('accounting_settings')
        .update({locked_through:record.locked_through??null,updated_at:record.updated_at||sheriNow()})
        .eq('merchant_id',merchantId).select('merchant_id,locked_through,updated_at').maybeSingle();
      if(error)throw error;
      if(!data)throw new Error('The accounting settings update was not confirmed by the server.');
    }
  };
  if(existing){await applyNewerSettings(existing);return;}
  const {error:insertError}=await sb.from('accounting_settings').insert(sheriServerRecord(record));
  if(!insertError)return;
  if(insertError.code!=='23505')throw insertError;
  const {data:current,error:retryReadError}=await sb.from('accounting_settings')
    .select('merchant_id,locked_through,updated_at,created_at').eq('merchant_id',merchantId).maybeSingle();
  if(retryReadError)throw retryReadError;
  if(!current)throw insertError;
  await applyNewerSettings(current);
}

async function sheriSyncCustomerCreditReceipt(op){
  const {data,error}=await sb.rpc('shericeri_record_customer_receipt',{
    p_payment_id:op.payment_id,p_merchant_id:op.merchant_id,p_transaction_id:op.transaction_id,
    p_amount:op.amount,p_method:op.method,p_payment_date:op.payment_date,
    p_reference:op.reference||null,p_notes:op.notes||'Customer credit repayment',p_provider:op.p_provider||null
  });
  if(error)throw error;
  if(data?.ok!==true)throw new Error(data?.message||'Customer credit receipt was not confirmed.');

  // A successful RPC response is not sufficient by itself: the server must
  // expose the matching payment and its balanced cash/MoMo-to-receivables journal.
  // This also protects retries where the first request committed but its response
  // was lost, and prevents an existing payment row without a journal being acked.
  const {data:payment,error:paymentError}=await sb.from('payments')
    .select('id,merchant_id,direction,source_type,source_id,account_id,amount,payment_date,reference,payment_provider')
    .eq('id',op.payment_id).eq('merchant_id',op.merchant_id).maybeSingle();
  if(paymentError)throw paymentError;
  const close=(a,b)=>Math.abs(Number(a||0)-Number(b||0))<=0.005;
  if(!payment||payment.direction!=='receipt'||payment.source_type!=='sale_invoice'||
     payment.source_id!==op.transaction_id||!close(payment.amount,op.amount)||
     String(payment.payment_date||'').slice(0,10)!==String(op.payment_date||'').slice(0,10)||
     (payment.reference||'')!==(op.reference||'')||(payment.payment_provider||null)!==(op.p_provider||null)){
    throw new Error('Customer repayment server record did not match the queued transaction.');
  }
  const {data:cashAccount,error:cashError}=await sb.from('chart_of_accounts')
    .select('id,code').eq('merchant_id',op.merchant_id).eq('id',payment.account_id).eq('active',true).maybeSingle();
  if(cashError)throw cashError;
  const expectedCashCode=op.method==='momo'?'1020':'1000';
  if(!cashAccount||cashAccount.code!==expectedCashCode)throw new Error('Customer repayment cash/MoMo account could not be verified.');
  const {data:receivable,error:receivableError}=await sb.from('chart_of_accounts')
    .select('id').eq('merchant_id',op.merchant_id).eq('code','1100').eq('active',true).maybeSingle();
  if(receivableError)throw receivableError;
  if(!receivable)throw new Error('Accounts Receivable account could not be verified.');
  const {data:journal,error:journalError}=await sb.from('journal_entries')
    .select('id,merchant_id,source_type,source_id,voided')
    .eq('merchant_id',op.merchant_id).eq('source_type','sale_receipt')
    .eq('source_id',op.payment_id).eq('voided',false).maybeSingle();
  if(journalError)throw journalError;
  if(!journal||journal.source_type!=='sale_receipt'||journal.source_id!==op.payment_id||journal.merchant_id!==op.merchant_id)throw new Error('Customer repayment journal was not confirmed by the server.');
  const {data:lines,error:linesError}=await sb.from('journal_lines')
    .select('account_id,debit,credit').eq('merchant_id',op.merchant_id).eq('journal_entry_id',journal.id);
  if(linesError)throw linesError;
  const valid=Array.isArray(lines)&&lines.length===2&&
    lines.some(x=>x.account_id===cashAccount.id&&close(x.debit,op.amount)&&close(x.credit,0))&&
    lines.some(x=>x.account_id===receivable.id&&close(x.debit,0)&&close(x.credit,op.amount));
  if(!valid)throw new Error('Customer repayment journal is missing, duplicated or does not balance against the correct accounts.');
  if(op.pending_key)await sheriDelete('meta',op.pending_key);
  return data;
}

async function sheriSyncOutboxUnlocked(){
  const authorizationAlreadyVerified=arguments[0]===true;
  if(!session?.access_token||!state.merchant||!navigator.onLine||sheriSyncBusy||sheriSyncBatchDepth>0)return;
  sheriSyncBusy=true;
  try{
    if(!authorizationAlreadyVerified&&!(await sheriVerifyActiveStaffMembership(state.merchant.id)))return;
    // Inheritance-safe auth guard: an expired access token must never turn a
    // perfectly valid offline queue into a permanent blocked queue item.
    try{
      const refreshed=await sb.auth.getSession();
      if(refreshed?.data?.session){session=refreshed.data.session;}
    }catch(_){/* Supabase auto-refresh may still be completing; continue below. */}
    await sheriReconcileMerchantId();
    await sheriUnblockSchemaRepairedOperations();
    const now=Date.now();
    const items=(await sheriGetAll('outbox'))
      .filter(item=>!item.blocked)
      .filter(item=>!item.next_retry_at||new Date(item.next_retry_at).getTime()<=now)
      .sort((a,b)=>String(a.created_at).localeCompare(String(b.created_at))||sheriOutboxPriority(a.op)-sheriOutboxPriority(b.op)||String(a.key).localeCompare(String(b.key)));
    sheriSyncQueued=await sheriQueueCount();
    if(!items.length){
      sheriSetConnectivity('online',sheriSyncQueued?`${sheriSyncQueued} pending local change(s) — waiting to retry`:'Server data synced');
      return;
    }
    sheriSetConnectivity('online',`Syncing ${sheriSyncQueued} local change(s)…`);
    let successCount=0,failedCount=0,firstFailure=null;
    for(const item of items){
      const op=item.op||{};
      const pendingDependencies=(await sheriGetAll('outbox')).filter(x=>x.key!==item.key);
      // A source deletion must wait until its exact accounting reversal has
      // synchronized successfully, even when equal-timestamp outbox keys sort
      // differently or the reversal failed earlier in this sync pass.
      const hasPendingReversal=(sourceType,sourceId)=>pendingDependencies.some(x=>{
        const pending=x.op||{},entry=pending.entry||{};
        return pending.type==='accounting_journal_batch'&&entry.source_type===sourceType&&entry.source_id===sourceId;
      });
      if(op.type==='expense_delete'&&hasPendingReversal('expense_delete',op.id))continue;
      if(op.type==='cash_void'&&hasPendingReversal('cash_entry_delete',op.id))continue;
      const isEarlier=(dependency)=>{
        const dateOrder=String(dependency.created_at||'').localeCompare(String(item.created_at||''));
        if(dateOrder!==0)return dateOrder<0;
        const priorityOrder=sheriOutboxPriority(dependency.op)-sheriOutboxPriority(op);
        if(priorityOrder!==0)return priorityOrder<0;
        return String(dependency.key||'').localeCompare(String(item.key||''))<0;
      };
      const earlierOps=pendingDependencies.filter(isEarlier).map(x=>x.op||{});
      const hasEarlier=(type,predicate)=>earlierOps.some(x=>x.type===type&&predicate(x));
      const hasEarlierProduct=id=>hasEarlier('product_upsert',x=>x.record?.id===id);
      const hasEarlierSupplier=id=>!!id&&hasEarlier('supplier_upsert',x=>x.record?.id===id);
      const hasEarlierCustomer=id=>!!id&&hasEarlier('customer_upsert',x=>x.record?.id===id);
      const hasEarlierStockChange=id=>!!id&&(
        hasEarlier('inventory_adjustment',x=>x.product_id===id)||
        hasEarlier('purchase_upsert',x=>(x.productId||x.record?.product_id)===id)||
        hasEarlier('sale_upsert',x=>(x.productId||x.record?.product_id)===id)||
        hasEarlier('sale_cart_upsert',x=>(x.records||[]).some(r=>r.product_id===id))
      );
      if(op.type==='inventory_adjustment'&&(hasEarlierProduct(op.product_id)||hasEarlierStockChange(op.product_id)))continue;
      if(op.type==='purchase_upsert'){
        const productId=op.productId||op.record?.product_id;
        if(hasEarlierProduct(productId)||hasEarlierSupplier(op.record?.supplier_id)||hasEarlierStockChange(productId))continue;
      }
      if(op.type==='sale_upsert'){
        const productId=op.productId||op.record?.product_id;
        if(hasEarlierProduct(productId)||hasEarlierCustomer(op.record?.customer_id)||hasEarlierStockChange(productId))continue;
      }
      if(op.type==='sale_cart_upsert'&&(op.records||[]).some(x=>hasEarlierProduct(x.product_id)||hasEarlierCustomer(x.customer_id)||hasEarlierStockChange(x.product_id)))continue;
      if(op.type==='customer_credit_receipt'&&hasEarlier('sale_cart_upsert',x=>(x.records||[]).some(r=>r.transaction_id===op.transaction_id)))continue;
      try{
        if(op.type==='merchant_upsert'){const {error}=await sb.from('merchants').upsert(sheriServerRecord(op.record),{onConflict:'id'});if(error)throw error}
        else if(op.type==='product_upsert'){await sheriSyncProductOperation(op)}
        else if(op.type==='product_delete'){const {error}=await sb.from('products').update({deleted:true}).eq('id',op.id);if(error)throw error}
        else if(op.type==='inventory_adjustment'){await sheriSyncInventoryAdjustmentOperation(op)}
        else if(op.type==='sale_cart_upsert'){await sheriSyncSaleCartOperation(op)}
        else if(op.type==='customer_credit_receipt'){await sheriSyncCustomerCreditReceipt(op)}
        else if(op.type==='sale_upsert'){await sheriSyncSaleOperation(op)}
        else if(op.type==='sale_void'){await sheriSyncVoidSale(op)}
        else if(op.type==='expense_upsert'){const {error}=await sb.from('expenses').upsert(sheriServerRecord(op.record),{onConflict:'id'});if(error)throw error}
        else if(op.type==='expense_delete'){const {error}=await sb.from('expenses').update({deleted:true,deleted_at:op.deleted_at||sheriNow(),deleted_by:op.deleted_by||session.user.id,delete_reason:op.reason||'Voided by authorized user'}).eq('id',op.id).eq('merchant_id',op.merchant_id);if(error)throw error}
        else if(op.type==='sale_delete')throw new Error('Direct sale deletion is disabled; use the audited sale-void workflow.')
        else if(op.type==='supplier_upsert'){const {error}=await sb.from('suppliers').upsert(sheriServerRecord(op.record),{onConflict:'id'});if(error)throw error}
        else if(op.type==='supplier_delete'){const {error}=await sb.from('suppliers').update({deleted:true}).eq('id',op.id);if(error)throw error}
        else if(op.type==='purchase_upsert'){await sheriSyncPurchaseOperation(op)}
        else if(op.type==='purchase_delete'){const {error}=await sb.rpc('shericeri_delete_ordered_purchase',{p_merchant_id:op.merchant_id,p_purchase_id:op.id,p_reason:op.reason,p_audit_id:op.audit_id});if(error)throw error}
        else if(op.type==='cash_upsert'){const {error}=await sb.from('cash_entries').upsert(sheriServerRecord(op.record),{onConflict:'id'});if(error)throw error}
        else if(op.type==='cash_void'){const {data,error}=await sb.from('cash_entries').update({voided_at:op.voided_at,voided_by:op.voided_by,voided_by_name:op.voided_by_name,void_reason:op.void_reason}).eq('id',op.id).eq('merchant_id',op.merchant_id).is('voided_at',null).select('id').maybeSingle();if(error)throw error;if(!data){const {data:existing,error:checkError}=await sb.from('cash_entries').select('id,voided_at,void_reason').eq('id',op.id).eq('merchant_id',op.merchant_id).maybeSingle();if(checkError)throw checkError;if(!existing?.voided_at)throw new Error('Cash movement was not found or could not be voided.');}}
        else if(op.type==='budget_upsert'){const {error}=await sb.from('budgets').upsert(sheriServerRecord(op.record),{onConflict:'id'});if(error)throw error}
        else if(op.type==='budget_delete'){const {error}=await sb.from('budgets').delete().eq('id',op.id);if(error)throw error}
        else if(op.type==='accounting_upsert'){
          if(op.table==='chart_of_accounts'){const r=await sheriSyncChartAccount(op.record);if(r?.error)throw r.error}
          else if(op.table==='audit_log'){const {error}=await sb.rpc('shericeri_write_audit',{p_merchant_id:op.record.merchant_id,p_audit_id:op.record.id,p_action:op.record.action,p_entity_type:op.record.entity_type,p_entity_id:op.record.entity_id||null,p_reason:op.record.reason||null,p_details:op.record.details||{}});if(error)throw error}
          else{const {error}=await sb.from(op.table).upsert(sheriServerRecord(op.record),{onConflict:'id'});if(error)throw error}
        }
        else if(op.type==='accounting_settings_upsert'){await sheriSyncAccountingSettingsOperation(op)}
        else if(op.type==='accounting_delete'){const {error}=await sb.from(op.table).delete().eq('id',op.id);if(error)throw error}
        else if(op.type==='accounting_journal_batch'){await sheriSyncJournalBatch(op)}
        else if(op.type==='memory_insert'){const {error}=await sb.from('shericeri_memory').upsert(sheriServerRecord(op.record),{onConflict:'id'});if(error)throw error}
        else if(op.type==='customer_upsert'){const {error}=await sb.from('customers').upsert(sheriServerRecord(op.record),{onConflict:'id'});if(error)throw error}
        else if(op.type==='customer_delete'){const {error}=await sb.from('customers').update({deleted:true}).eq('id',op.id);if(error)throw error}
        else throw new Error('Unsupported sync operation: '+String(op.type||'unknown'));
        await sheriDelete('outbox',item.key);
        successCount++;
      }catch(err){
        if(op.type==='inventory_adjustment'){
          const p=product(op.product_id);
          if(p){p.stock=Number(op.expected_stock);await sheriPut('products',p.id,{merchant_id:state.merchant.id,record:{...p}});}
        }
        // A 401 is an authentication-expiry condition, not a bad business row.
        // Refresh once and retry this same operation before recording a failure.
        if(Number(err?.status||err?.code||0)===401){
          try{
            const refreshed=await sb.auth.refreshSession();
            if(refreshed?.data?.session){
              session=refreshed.data.session;
              // Re-run this operation exactly once with the fresh token.
              if(op.type==='merchant_upsert'){const {error}=await sb.from('merchants').upsert(sheriServerRecord(op.record),{onConflict:'id'});if(error)throw error}
              else if(op.type==='product_upsert'){await sheriSyncProductOperation(op)}
              else if(op.type==='inventory_adjustment'){await sheriSyncInventoryAdjustmentOperation(op)}
        else if(op.type==='sale_cart_upsert'){await sheriSyncSaleCartOperation(op)}
              else if(op.type==='customer_credit_receipt'){await sheriSyncCustomerCreditReceipt(op)}
        else if(op.type==='sale_upsert'){await sheriSyncSaleOperation(op)}
              else if(op.type==='sale_void'){await sheriSyncVoidSale(op)}
              else if(op.type==='purchase_upsert'){await sheriSyncPurchaseOperation(op)}
              else if(op.type==='purchase_delete'){const {error}=await sb.rpc('shericeri_delete_ordered_purchase',{p_merchant_id:op.merchant_id,p_purchase_id:op.id,p_reason:op.reason,p_audit_id:op.audit_id});if(error)throw error}
              else if(op.type==='expense_upsert'){const {error}=await sb.from('expenses').upsert(sheriServerRecord(op.record),{onConflict:'id'});if(error)throw error}
              else if(op.type==='customer_upsert'){const {error}=await sb.from('customers').upsert(sheriServerRecord(op.record),{onConflict:'id'});if(error)throw error}
              else if(op.type==='supplier_upsert'){const {error}=await sb.from('suppliers').upsert(sheriServerRecord(op.record),{onConflict:'id'});if(error)throw error}
              else if(op.type==='purchase_upsert'){const {error}=await sb.from('purchases').upsert(sheriServerRecord(op.record),{onConflict:'id'});if(error)throw error}
              else if(op.type==='cash_upsert'){const {error}=await sb.from('cash_entries').upsert(sheriServerRecord(op.record),{onConflict:'id'});if(error)throw error}
              else if(op.type==='budget_upsert'){const {error}=await sb.from('budgets').upsert(sheriServerRecord(op.record),{onConflict:'id'});if(error)throw error}
              else if(op.type==='accounting_settings_upsert'){await sheriSyncAccountingSettingsOperation(op)}
              else if(op.type==='accounting_journal_batch'){await sheriSyncJournalBatch(op)}
              else if(op.type==='accounting_upsert'){if(op.table==='chart_of_accounts'){const r=await sheriSyncChartAccount(op.record);if(r?.error)throw r.error}else if(op.table==='audit_log'){const {error}=await sb.rpc('shericeri_write_audit',{p_merchant_id:op.record.merchant_id,p_audit_id:op.record.id,p_action:op.record.action,p_entity_type:op.record.entity_type,p_entity_id:op.record.entity_id||null,p_reason:op.record.reason||null,p_details:op.record.details||{}});if(error)throw error}else{const {error}=await sb.from(op.table).upsert(sheriServerRecord(op.record),{onConflict:'id'});if(error)throw error}}
              else if(op.type==='memory_insert'){const {error}=await sb.from('shericeri_memory').upsert(sheriServerRecord(op.record),{onConflict:'id'});if(error)throw error}
              else throw err;
              await sheriDelete('outbox',item.key);
              successCount++;
              continue;
            }
          }catch(refreshErr){
            err=refreshErr;
          }
        }
        failedCount++;
        const info=sheriSyncErrorInfo(err);
        const attempts=(Number(item.attempts)||0)+1;
        const retryAt=new Date(Date.now()+sheriSyncDelayMs(attempts)).toISOString();
        await sheriPut('outbox',item.key,{...item,attempts,last_error:info.message,last_status:info.status||null,last_failed_at:sheriNow(),next_retry_at:retryAt,blocked:!!info.permanent});
        if(!firstFailure)firstFailure={op,error:err,info};
        console.warn('[Shericeri sync] operation failed; continuing with remaining queue',op,info);
        // A bad row must never freeze unrelated offline work. Leave this operation
        // durable and retry it later while the rest of the queue continues.
        continue;
      }
    }
    await sheriQueueCount();
    await sheriQueueCount();
    if(successCount)await loadAll(true);
    if(firstFailure){
      const blockedCount=(await sheriGetAll('outbox')).filter(x=>x.blocked).length;
      const suffix=failedCount>1?` (${failedCount} failed this pass)`:''; 
      const attention=blockedCount?` ${blockedCount} need attention.`:'';
      sheriSetConnectivity('degraded',`${sheriSyncQueued} pending — sync continues${suffix}.${attention} ${sheriLocalized('Some items need attention. Open sync details or contact support.','Certains éléments nécessitent votre attention. Consultez les détails de synchronisation ou contactez le support.','Hari ibintu bikeneye kwitabwaho. Reba ibisobanuro by’iyoherezamakuru cyangwa ubaze ubufasha.')}`);
    }else{
      sheriSetConnectivity('online',sheriSyncQueued?`${sheriSyncQueued} pending local change(s) — continuing automatically`:'All local changes synced');
    }
  }catch(e){
    console.warn('[Shericeri sync service]',e);
    sheriSetConnectivity('degraded',sheriLocalized('Sync service unavailable. Local changes remain saved on this device; check the connection and retry.','Service de synchronisation indisponible. Les modifications restent enregistrées sur cet appareil ; vérifiez la connexion et réessayez.','Serivisi yo kohereza amakuru ntibonetse. Impinduka ziracyabitswe kuri iki gikoresho; genzura internet wongere ugerageze.'));
  }finally{sheriSyncBusy=false; sheriScheduleSyncRetry();}
}


/* Origin-wide merchant-scoped mutex: prevents two tabs on this device from
   concurrently replaying the same durable outbox. */
async function sheriSyncOutbox(authorizationAlreadyVerified=false){
  sheriPerfMark('sync-requested');
  if(!session?.access_token||!state.merchant?.id||!navigator.onLine||sheriSyncBusy||sheriSyncBatchDepth>0)return;
  if(!navigator.locks?.request){
    sheriSetConnectivity('degraded',sheriLocalized(
      'Safe synchronization is paused because this browser does not support cross-tab locking. Your saved changes remain queued.',
      'La synchronisation sécurisée est suspendue : ce navigateur ne prend pas en charge le verrouillage entre onglets. Vos modifications restent en attente.',
      'Guhuza mu mutekano byahagaritswe kuko iyi browser idashyigikira gufunga ibikorwa hagati ya tabs. Ibyo wabitse biracyategereje.'
    ));
    return;
  }
  const lockName='aibosx-sync-'+String(state.merchant.id);
  try{
    await navigator.locks.request(lockName,{mode:'exclusive',ifAvailable:true},async lock=>{
      if(!lock)return;
      await sheriSyncOutboxUnlocked(authorizationAlreadyVerified);
    });
    sheriPerfMark('sync-lock-cycle-complete');
  }catch(error){
    sheriPerfMark('sync-failed');
    const message=String(error?.message||error||'Lock unavailable').slice(0,120);
    sheriSetConnectivity('degraded',sheriLocalized(
      'Safe synchronization could not obtain its device lock. Your saved changes remain queued: '+message,
      'La synchronisation sécurisée n’a pas obtenu le verrou de cet appareil. Vos modifications restent en attente : '+message,
      'Guhuza mu mutekano ntibyashoboye kubona uburenganzira bwo gukoresha iki gikoresho. Ibyo wabitse biracyategereje: '+message
    ));
  }
}

async function sheriRecoverOfflineAuth(){
  if(!sheriOfflineAuthRecoveryPending||sheriIsActuallyOffline()||!session?.refresh_token||!session?.access_token)return false;
  const saved=session;
  try{
    const {data,error}=await sb.auth.setSession({access_token:saved.access_token,refresh_token:saved.refresh_token});
    if(error)throw error;
    if(!data?.session)throw new Error('The saved session could not be restored.');
    session=data.session;
    sheriOfflineAuthRecoveryPending=false;
    await onAuthed(data.session);
    return true;
  }catch(error){
    const message=String(error?.message||error);
    console.warn('[Shericeri offline auth] reconnect verification failed',error);
    if(/invalid refresh token|refresh token.*(not found|invalid|expired)|session.*(missing|not found)/i.test(message)){
      sheriOfflineAuthRecoveryPending=false;
      session=null;
      sheriAuthBootstrapDoneUserId=null;
      showSignIn();
      setAuthStatus('Your saved session could not be verified. Please sign in again.',true);
      return false;
    }
    sheriSetConnectivity('degraded','Connection restored, but secure session verification is retrying.');
    return false;
  }
}
function sheriOnlineEvents(){
  window.addEventListener('online',async()=>{
    sheriAuthDiagnostic('browser-online-event');
    if(sheriOfflineAuthRecoveryPending){await sheriRecoverOfflineAuth();return}
    sheriSetConnectivity('online','Connection restored — syncing…');
    sherriSyncKick();
  });
  window.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'&&navigator.onLine){sherriSyncKick();if(state.merchant?.id)loadAll(true).then(()=>{sheriRenderAfterServerRefresh()}).catch(e=>console.warn('[Shericeri foreground refresh]',e));}});
  window.addEventListener('focus',()=>{if(navigator.onLine&&state.merchant?.id)loadAll(true).then(()=>{sheriRenderAfterServerRefresh()}).catch(e=>console.warn('[Shericeri focus refresh]',e));});
  window.addEventListener('offline',()=>{sheriAuthDiagnostic('browser-offline-event');sheriSetConnectivity('offline','Changes will be saved on this device and synced later.')});
}
if('serviceWorker' in navigator){
  navigator.serviceWorker.addEventListener('message',event=>{
    if(event.data?.type==='SHERICERI_SYNC_REQUEST'&&navigator.onLine)setTimeout(sherriSyncKick,0);
    if(event.data?.type==='SHERICERI_SW_READY')sheriDiagSet?.('Service Worker version',event.data.version);
  });
}
async function sheriServerHeartbeat(){
  if(!session?.user?.id||!navigator.onLine)return false;
  try{
    const {data,error}=await sb.from('merchants').select('id,shericeri_id').eq('user_id',session.user.id).limit(1).maybeSingle();
    if(error)throw error;
    if(data){
      if(state.merchant){state.merchant.shericeri_id=data.shericeri_id||state.merchant.shericeri_id;}
      if(sheriSyncQueued===0)sheriSetConnectivity('online','Server reachable');
      return true;
    }
    return false;
  }catch(e){
    sheriSetConnectivity('degraded','Internet is available, but Shericeri server is not reachable yet.');
    return false;
  }
}
if('serviceWorker' in navigator && window.isSecureContext){
  (async()=>{
    try{
      const expected='./shericeri_v14_4_aibos_sync_sw.js';
      const reg=await navigator.serviceWorker.register(expected,{updateViaCache:'none'});
      sheriDiagSet?.('Service Worker registration','REGISTERED — '+expected);
      const reportSw=()=>{const w=reg.installing||reg.waiting||reg.active;if(w)sheriDiagSet?.('Service Worker lifecycle',String(w.state||'unknown').toUpperCase())};
      [reg.installing,reg.waiting,reg.active].filter(Boolean).forEach(w=>w.addEventListener('statechange',reportSw));
      navigator.serviceWorker.addEventListener('controllerchange',()=>sheriDiagSet?.('Service Worker controller','CONTROLLING — '+(navigator.serviceWorker.controller?.scriptURL||'new worker')));
      await reg.update();
      // If an older controller is still attached, let the new registration take
      // over on the next navigation rather than silently reporting a stale shell.
      if(reg.waiting)try{reg.waiting.postMessage({type:'SKIP_WAITING'})}catch(_){}
      if(reg.active)try{reg.active.postMessage({type:'CLIENT_READY'})}catch(_){}
      if(navigator.serviceWorker.controller && !navigator.serviceWorker.controller.scriptURL.endsWith('shericeri_v14_4_aibos_sync_sw.js')){
        sheriDiagSet?.('Service Worker update','V14.4 Cross-Platform Voice worker registered');
      }
    }catch(e){ console.warn('[Shericeri SW] registration/update failed',e); }
  })();
}

async function sheriOfflineInit(){
  await sheriOpenLocalDb();
  await sheriQueueCount();
  sheriSetConnectivity(navigator.onLine?'online':'offline',navigator.onLine?'Checking server…':'Using on-device business data');
  if(!window._sheriOfflineEventsBound){ sheriOnlineEvents(); window._sheriOfflineEventsBound=true; }
  if(!window._sheriSyncTimer)window._sheriSyncTimer=setInterval(()=>{if(navigator.onLine){if(sheriOfflineAuthRecoveryPending)sheriRecoverOfflineAuth();else{sherriSyncKick();sheriServerHeartbeat()}}},10000);
}
async function sheriRetryBlockedSync(){
  const items=await sheriGetAll('outbox');
  let n=0;
  for(const item of items){
    if(item.blocked){
      await sheriPut('outbox',item.key,{...item,blocked:false,attempts:0,next_retry_at:null,last_error:null,last_status:null});
      n++;
    }
  }
  await sheriQueueCount();
  if(n)sherriSyncKick();
  return n;
}
async function sheriOfflineDiagnostics(){
  const allOutbox=await sheriGetAll('outbox');
  const q=allOutbox.filter(x=>!x.blocked).length,blocked=allOutbox.filter(x=>x.blocked).length,conf=(await sheriGetAll('conflicts')).length;
  const localReady=!!sheriOfflineDb;
  const rwTts=!!window.SHERICERI_VOICE_BRIDGE?.speak;
  const rwStt=!!window.SHERICERI_VOICE_BRIDGE?.transcribeBlob;
  const msg=`Connectivity: ${sheriConnectivity}\nLocal database: ${localReady?'ready':'not ready'}\nPending sync: ${q}\nBlocked sync items needing attention: ${blocked}\nRecorded conflicts: ${conf}\nKinyarwanda offline STT bridge: ${rwStt?'READY':'NOT INSTALLED'}\nKinyarwanda offline TTS bridge: ${rwTts?'READY':'NOT INSTALLED'}\nLocal TTS: ${window.speechSynthesis?'browser SpeechSynthesis available':'not available'}\nLocal STT: ${window.SpeechRecognition||window.webkitSpeechRecognition?'browser speech recognition available (offline support depends on browser/device)':'not available'}\nCloud Whisper: ${navigator.onLine?'available when connected':'offline/unavailable'}\nCloud Groq brain: ${navigator.onLine?'available when connected':'offline/unavailable'}`;
  alert(msg);
}
function sheriOfflineLocalAnswer(q){
  const text=sheriNormalizePhrase(q||'');
  const lang=sheriLanguageKey();
  const low=activeProducts().filter(p=>p.stock<=p.reorder);
  const best=bestProducts()[0];
  const rev=revenue(),pr=profit(),exp=totalExpenses();

  if(lang==='rw'){
    if(/(amafaranga.*ncuruza|ncuruza.*angahe|nagurishije|ninjije|ibyagurishijwe|amafaranga.*gurisha|sales|revenue)/i.test(text))
      return `Kugeza ubu wagurishije ${money(rev)}, mu bikorwa byo kugurisha ${state.sales.filter(s=>!s.voided).length}.`;
    if(/(inyungu|nunguka|inyungu yanjye|igihombo|business.*meze|ubucuruzi.*meze)/i.test(text))
      return pr>=0?`Inyungu igereranijwe ni ${money(pr)}.`:`Ufite igihombo igereranijwe cya ${money(Math.abs(pr))}.`;
    if(/(nakoresheje|amafaranga.*nakoresheje|ibyakoreshejwe|expenses|spending|costs?)/i.test(text))
      return `Amafaranga yose umaze gukoresha ni ${money(exp)}.`;
    if(/(stock|ububiko|ibicuruzwa.*birimo|biri hafi kurangira|byenda kurangira|kongera.*ububiko|ongera.*ibicuruzwa)/i.test(text))
      return low.length?`Ibyo ugomba kongera mu bubiko mbere na mbere ni: ${low.slice(0,3).map(p=>p.name).join(', ')}.`:`Ububiko bwawe bumeze neza; nta gicuruzwa cyihutirwa kongera.`;
    if(/(genda cyane|cyagurishijwe cyane|igicuruzwa.*cyiza|igicuruzwa.*isonga|best product|best sell)/i.test(text))
      return best&&best.rev?`${best.name} ni cyo gicuruzwa kiri ku isonga, gifite amafaranga yinjijwe angana na ${money(best.rev)}.`:'Nta makuru ahagije y’ibicuruzwa yagurishijwe kugira ngo hamenyekane icy’isonga.';
    if(/(ibikorwa.*kugurisha|transactions|transactions zingahe|sales zingahe|ibicuruzwa byagurishijwe kangahe)/i.test(text))
      return `Ufite ibikorwa byo kugurisha ${state.sales.filter(s=>!s.voided).length} kugeza ubu.`;
    return null;
  }
  if(/revenue|sales today|total sales|how much.*sold|how much.*sell/.test(text))return `You've sold ${money(rev)} so far, across ${state.sales.filter(s=>!s.voided).length} transactions.`;
  if(/profit|loss|how am i doing/.test(text))return pr>=0?`You're sitting at ${money(pr)} in estimated profit.`:`You're at a loss of ${money(Math.abs(pr))} right now.`;
  if(/expenses?|spending|costs?/.test(text))return `Your total expenses are ${money(exp)}.`;
  if(/low stock|restock|what should i stock|inventory/.test(text))return low.length?`Top restock priority: ${low.slice(0,3).map(p=>p.name).join(', ')}.`:`Stock levels look healthy — nothing urgent to restock.`;
  if(/best product|best.?sell|sells? best|top product/.test(text))return best&&best.rev?`${best.name} is your star right now — ${money(best.rev)} in revenue.`:'Not enough sales recorded yet to crown a winner.';
  if(/how many (transactions|sales)/.test(text))return `${state.sales.filter(s=>!s.voided).length} transactions recorded so far.`;
  return null;
}
async function sheriLocalTts(text,lang){
  const offlineTurn=++sheriLocalTtsSeq;
  sheriIsSpeaking=true;
  sheriResponsePhase='tts_speaking';
  try{
    if(window.SHERICERI_VOICE_BRIDGE?.hasTtsBridge){
      await window.SHERICERI_VOICE_BRIDGE.speak(String(text),String(lang||'en-US'));
      if(offlineTurn===sheriLocalTtsSeq){sheriIsSpeaking=false;sheriResponsePhase='tts_ended'}
      return true
    }
  }catch(e){console.warn('[Shericeri local TTS bridge]',e)}
  const requestedLang=lang||currentShericeriLang?.()||'en-US';
  if(/^rw/i.test(requestedLang)){if(typeof sheriDiagSet==='function')sheriDiagSet('Offline TTS','Kinyarwanda native bridge required — no browser fallback');if(offlineTurn===sheriLocalTtsSeq){sheriIsSpeaking=false;sheriResponsePhase='idle'}return false;}
  if(!window.speechSynthesis||!window.SpeechSynthesisUtterance){
    if(offlineTurn===sheriLocalTtsSeq){sheriIsSpeaking=false;sheriResponsePhase='idle'}
    return false
  }
  try{
    speechSynthesis.cancel();
    const u=new SpeechSynthesisUtterance(text);
    u.lang=requestedLang;
    u.rate=0.98;u.pitch=0.97;u.volume=1;
    const selectedVoice=pickVoice(requestedLang);
    if(selectedVoice) u.voice=selectedVoice;
    if(/^rw/i.test(requestedLang) && !selectedVoice && typeof sheriDiagSet==='function'){
      sheriDiagSet('Offline TTS','Kinyarwanda: platform/default voice fallback');
    }
    u.onend=()=>{if(offlineTurn===sheriLocalTtsSeq){sheriIsSpeaking=false;sheriResponsePhase='tts_ended'}};
    u.onerror=()=>{if(offlineTurn===sheriLocalTtsSeq){sheriIsSpeaking=false;sheriResponsePhase='idle'}};
    speechSynthesis.resume();speechSynthesis.speak(u);return true
  }catch(_){
    if(offlineTurn===sheriLocalTtsSeq){sheriIsSpeaking=false;sheriResponsePhase='idle'}
    return false
  }
}
async function sheriLocalStt(blob,lang){
  try{
    if(window.SHERICERI_VOICE_BRIDGE?.transcribeBlob){const r=await window.SHERICERI_VOICE_BRIDGE.transcribeBlob(blob,String(lang||'en-US'));return typeof r==='string'?r:(r?.text||'')}
  }catch(e){console.warn('[Shericeri local STT bridge]',e)}
  return null;
}
async function sheriOfflineRouteText(text){
  const answer=sheriOfflineLocalAnswer(text);
  if(answer){
    sheriPushHistory('user',text);sheriPushHistory('assistant',answer);
    const box=document.getElementById('shericeriMessages');if(box){box.innerHTML+=`<div class="msg me">${esc(text)}</div><div class="msg ai">${esc(answer)}</div>`;box.scrollTop=box.scrollHeight}
    sheriDiagSet('Offline route','LOCAL BUSINESS DATA');
    sheriDiagSet('Offline LLM tokens','0');
    sheriDiagSet('Offline TTS',window.speechSynthesis?'local/browser':'unavailable');
    await sheriLocalTts(answer,currentShericeriLang?.()||'en-US');
    return true;
  }
  const fallback=sheriLanguageKey()==='rw'
    ? `Ndi offline, ariko ndacyashobora kureba ibicuruzwa, ububiko, ibyo wagurishije, amafaranga wakoresheje n’inyungu bibitswe kuri telefoni. Ku bushakashatsi bushya cyangwa isesengura ryimbitse, nkeneye internet.`
    : sheriLanguageKey()==='fr'
      ? `Je suis hors ligne, mais je peux encore analyser vos ventes, votre stock, vos dépenses et votre bénéfice enregistrés. Pour des recherches récentes ou une analyse approfondie, j’ai besoin d’internet.`
      : `I’m offline, darling. I can still crunch your saved sales, stock, expenses and profit, but I need internet for fresh research or deeper AI analysis.`;
  sheriDiagSet('Offline route','OFFLINE CAPABILITY LIMIT');
  sheriDiagSet('Offline LLM tokens','0');
  await sheriLocalTts(fallback,currentShericeriLang?.()||'en-US');
  const box=document.getElementById('shericeriMessages');if(box){box.innerHTML+=`<div class="msg me">${esc(text)}</div><div class="msg ai">${esc(fallback)}</div>`;box.scrollTop=box.scrollHeight}
  return true;
}

// ── Authentication + Business Identity V13 ────────────────────────────────
const SHERI_RELEASE='V14.4.31';
const SHERI_PRODUCTION_URL='https://jadookay.github.io/ai-merchant-os-locale-preview/preview-live/';
/* APK-bundled appassets are immutable for this installed build; do not force a second navigation just to add a CDN cache-buster. */
const SHERI_IS_LOCAL=/^(localhost|127\.0\.0\.1|appassets\.androidplatform\.net)$/i.test(window.location.hostname);
const SHERI_AUTH_REDIRECT=window.location.origin+window.location.pathname;
const SHERI_CACHE_VERSION='14.4.31';
const SHERI_CACHE_BUSTER='sheri_v='+SHERI_CACHE_VERSION;
function sheriEnsureFreshRelease(){
  try{
    if(window.top!==window.self)return;
    const u=new URL(window.location.href);
    const current=u.searchParams.get('sheri_v');
    if(current!==SHERI_CACHE_VERSION){
      u.searchParams.set('sheri_v',SHERI_CACHE_VERSION);
      window.location.replace(u.toString());
    }
  }catch(_){/* keep app usable if URL APIs are restricted */}
}
if(!SHERI_IS_LOCAL) sheriEnsureFreshRelease();

const SHERI_COUNTRY_CODES=['AF','AL','DZ','AD','AO','AG','AR','AM','AU','AT','AZ','BS','BH','BD','BB','BY','BE','BZ','BJ','BT','BO','BA','BW','BR','BN','BG','BF','BI','CV','KH','CM','CA','CF','TD','CL','CN','CO','KM','CG','CD','CR','CI','HR','CU','CY','CZ','DK','DJ','DM','DO','EC','EG','SV','GQ','ER','EE','SZ','ET','FJ','FI','FR','GA','GM','GE','DE','GH','GR','GD','GT','GN','GW','GY','HT','HN','HU','IS','IN','ID','IR','IQ','IE','IL','IT','JM','JP','JO','KZ','KE','KI','KP','KR','KW','KG','LA','LV','LB','LS','LR','LY','LI','LT','LU','MG','MW','MY','MV','ML','MT','MH','MR','MU','MX','FM','MD','MC','MN','ME','MA','MZ','MM','NA','NR','NP','NL','NZ','NI','NE','NG','MK','NO','OM','PK','PW','PA','PG','PY','PE','PH','PL','PT','QA','RO','RU','RW','KN','LC','VC','WS','SM','ST','SA','SN','RS','SC','SL','SG','SK','SI','SB','SO','ZA','SS','ES','LK','SD','SR','SE','CH','SY','TW','TJ','TZ','TH','TL','TG','TO','TT','TN','TR','TM','TV','UG','UA','AE','GB','US','UY','UZ','VU','VA','VE','VN','YE','ZM','ZW'];
const SHERI_CURRENCY_CODES=['AED','AFN','ALL','AMD','ANG','AOA','ARS','AUD','AWG','AZN','BAM','BBD','BDT','BGN','BHD','BIF','BMD','BND','BOB','BOV','BRL','BSD','BTN','BWP','BYN','BZD','CAD','CDF','CHE','CHF','CHW','CLF','CLP','CNY','COP','COU','CRC','CUC','CUP','CVE','CZK','DJF','DKK','DOP','DZD','EGP','ERN','ETB','EUR','FJD','FKP','GBP','GEL','GHS','GIP','GMD','GNF','GTQ','GYD','HKD','HNL','HTG','HUF','IDR','ILS','INR','IQD','IRR','ISK','JMD','JOD','JPY','KES','KGS','KHR','KMF','KPW','KRW','KWD','KYD','KZT','LAK','LBP','LKR','LRD','LSL','LYD','MAD','MDL','MGA','MKD','MMK','MNT','MOP','MRU','MUR','MVR','MWK','MXN','MXV','MYR','MZN','NAD','NGN','NIO','NOK','NPR','NZD','OMR','PAB','PEN','PGK','PHP','PKR','PLN','PYG','QAR','RON','RSD','RUB','RWF','SAR','SBD','SCR','SDG','SEK','SGD','SHP','SLE','SLL','SOS','SRD','SSP','STN','SVC','SYP','SZL','THB','TJS','TMT','TND','TOP','TRY','TTD','TWD','TZS','UAH','UGX','USD','USN','UYU','UYW','UZS','VED','VES','VND','VUV','WST','XAF','XAG','XAU','XCD','XOF','XPF','YER','ZAR','ZMW','ZWL'];
const SHERI_COUNTRY_CURRENCY={RW:'RWF',US:'USD',GB:'GBP',FR:'EUR',DE:'EUR',BE:'EUR',CA:'CAD',AU:'AUD',NZ:'NZD',KE:'KES',TZ:'TZS',UG:'UGX',NG:'NGN',GH:'GHS',ZA:'ZAR',ZM:'ZMW',MW:'MWK',BI:'BIF',CD:'CDF',CG:'XAF',CM:'XAF',ET:'ETB',IN:'INR',CN:'CNY',JP:'JPY',AE:'AED',SA:'SAR',QA:'QAR',CH:'CHF',SE:'SEK',NO:'NOK',DK:'DKK'};
function displayName(type,code){try{return new Intl.DisplayNames(['en'],{type}).of(code)||code}catch(_){return code}}
function populateCountrySelect(id,value){const el=document.getElementById(id);if(!el)return;el.innerHTML='<option value="">Select country</option>'+SHERI_COUNTRY_CODES.map(c=>`<option value="${c}">${esc(displayName('region',c))} (${c})</option>`).join('');if(value)el.value=value}
function populateCurrencySelect(id,value){const el=document.getElementById(id);if(!el)return;el.innerHTML='<option value="">Select currency</option>'+SHERI_CURRENCY_CODES.map(c=>`<option value="${c}">${esc(displayName('currency',c))} (${c})</option>`).join('');if(value)el.value=value}
function populateFiscalYear(id,value){const el=document.getElementById(id);if(!el)return;const now=new Date().getFullYear();el.innerHTML='<option value="">Not specified</option>'+Array.from({length:12},(_,i)=>now-i).map(y=>`<option value="${y}">${y}</option>`).join('');if(value)el.value=String(value)}
function initProfileSelectors(){populateCountrySelect('onboardCountry');populateCurrencySelect('onboardCurrency');populateFiscalYear('onboardFiscalYear');populateCountrySelect('setCountry');populateCurrencySelect('setCurrency');populateFiscalYear('setFiscalYear');const c=document.getElementById('onboardCountry');if(c)c.onchange=()=>{const suggested=SHERI_COUNTRY_CURRENCY[c.value];if(suggested)document.getElementById('onboardCurrency').value=suggested}}
function isAppleDevice(){return /iPad|iPhone|iPod|Macintosh/.test(navigator.userAgent)||/Mac|iPhone|iPad|iPod/.test(navigator.platform||'')}
function setAuthStatus(msg,isError=false){const el=document.getElementById('authStatus');if(el){el.textContent=msg;el.className='sub auth-status '+(isError?'bad':'')}}
function switchAuthMode(mode){document.querySelectorAll('.auth-panel').forEach(x=>x.classList.remove('active'));const map={signin:'signinPanel',staff:'staffPanel',signup:'signupPanel','forgot-password':'forgotPasswordPanel','forgot-email':'forgotEmailPanel','reset-password':'resetPasswordPanel'};const target=document.getElementById(map[mode]||'signinPanel');if(target)target.classList.add('active');document.getElementById('authTabSignIn').classList.toggle('active',mode==='signin');document.getElementById('authTabStaff')?.classList.toggle('active',mode==='staff');document.getElementById('authTabSignUp').classList.toggle('active',mode==='signup');document.getElementById('authTitle').textContent=mode==='signup'?'Create your account':mode==='staff'?'Team member sign in':mode==='reset-password'?'Recover your account':'Welcome back';document.getElementById('authSubtitle').textContent=mode==='signup'?'Create one account for your business workspace.':mode==='staff'?'Sign in to your assigned business workspace.':mode==='reset-password'?'Set a new secure password.':'Sign in to access your business workspace.';if(mode==='forgot-email')initRecoveryForm();setAuthStatus('');}
function showForgotPassword(){switchAuthMode('forgot-password');document.getElementById('resetEmail').value=document.getElementById('authEmail').value.trim()}
function showForgotEmail(){switchAuthMode('forgot-email')}
function togglePassword(id,btn){const el=document.getElementById(id);if(!el)return;el.type=el.type==='password'?'text':'password';if(btn)btn.textContent=el.type==='password'?'👁':'🙈'}
const SHERI_TURNSTILE_SITE_KEY='0x4AAAAAAEu6H87iXa9cExGa';
let sheriTurnstileWidgetId=null;
let sheriTurnstileToken='';
let sheriTurnstileBusy=false;
let sheriTurnstileLoadPromise=null;
function sheriLoadTurnstile(){
  if(window.turnstile)return Promise.resolve(true);
  if(sheriTurnstileLoadPromise)return sheriTurnstileLoadPromise;
  sheriTurnstileLoadPromise=new Promise((resolve,reject)=>{
    const script=document.createElement('script');
    script.src='https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
    script.async=true;script.defer=true;
    const timer=setTimeout(()=>reject(new Error('Security check could not be loaded within 8 seconds.')),8000);
    script.onload=()=>{clearTimeout(timer);resolve(true)};
    script.onerror=()=>{clearTimeout(timer);reject(new Error('Security check could not be loaded.'))};
    document.head.appendChild(script);
  });
  return sheriTurnstileLoadPromise;
}
async function sheriTurnstileRender(){
  const wrap=document.getElementById('sheriTurnstileWrap'),host=document.getElementById('sheriTurnstile');
  if(!wrap||!host)return;
  wrap.style.display='block';
  if(sheriTurnstileWidgetId!==null)return;
  try{await sheriLoadTurnstile();}catch(e){setAuthStatus('Security check could not be loaded. Please check your connection and try again.',true);return}
  if(!window.turnstile){setAuthStatus('Security check is unavailable right now. Please try again.',true);return}
  try{
    sheriTurnstileWidgetId=window.turnstile.render(host,{sitekey:SHERI_TURNSTILE_SITE_KEY,theme:'auto',callback:t=>{sheriTurnstileToken=t},'expired-callback':()=>{sheriTurnstileToken=''},'timeout-callback':()=>{sheriTurnstileToken='';setAuthStatus('Security check timed out. Please try again.',true)},'error-callback':()=>{sheriTurnstileToken='';setAuthStatus('Security check could not be completed. Refresh and try again.',true)}});
  }catch(e){sheriTurnstileWidgetId=null;setAuthStatus('Security check could not be loaded. Please refresh and try again.',true)}
}
function sheriTurnstileReset(){sheriTurnstileToken='';try{if(window.turnstile&&sheriTurnstileWidgetId!==null)window.turnstile.reset(sheriTurnstileWidgetId)}catch(_){} }
async function sheriGetCaptchaToken(){
  await sheriWithTimeout(sheriTurnstileRender(),9000,'Security check initialization timed out');
  for(let i=0;i<100&&!sheriTurnstileToken;i++)await new Promise(r=>setTimeout(r,100));
  if(!sheriTurnstileToken)throw new Error('Complete the security check above, then try again.');
  return sheriTurnstileToken;
}
function friendlyAuthError(error){const m=String(error?.message||error||'Authentication failed.'),x=m.toLowerCase();if(x.includes('invalid login credentials')||x.includes('invalid login'))return 'Incorrect email or password. If you do not have an account yet, choose Create account.';if(x.includes('email not confirmed'))return 'Your email is not confirmed yet. Check your inbox or resend the confirmation email.';if(x.includes('user already registered')||x.includes('email_exists')||x.includes('email address already exists'))return 'This email is already registered. Sign in instead, or use Forgot password.';if(x.includes('unsupported provider')||x.includes('provider is not enabled'))return 'This social sign-in is not enabled in the Shericeri Supabase project yet. Enable the provider in Supabase Auth, then try again.';if(x.includes('otp_expired')||x.includes('otp expired')||x.includes('expired'))return 'That recovery link has expired or has already been used. Request a new password-reset link.';return m}
function normalizeAuthEmail(v){return String(v||'').trim().toLowerCase()}
function sheriNormalizeAuthPhone(value){
  const raw=String(value||'').trim();
  if(!raw)return null;
  const digits=raw.replace(/[^0-9]/g,'');
  let phone='';
  if(raw.startsWith('+'))phone='+'+digits;
  else if(digits.startsWith('00'))phone='+'+digits.slice(2);
  else if(digits.startsWith('250'))phone='+'+digits;
  else if(digits.startsWith('0')&&digits.length===10)phone='+250'+digits.slice(1);
  else if(digits.length===9)phone='+250'+digits;
  return /^\+[1-9]\d{7,14}$/.test(phone)?phone:null;
}
function sheriPhoneLoginEmail(phone){
  const normalized=sheriNormalizeAuthPhone(phone);
  if(!normalized)throw new Error('Enter a valid phone number.');
  return 'p'+normalized.slice(1)+'@phone-login.shericeri.test';
}
function sheriNormalizeFullLegalName(value){
  const name=String(value??'').normalize('NFC').trim().replace(/\s+/gu,' ');
  if(name.length<3||name.length>120)return null;
  const parts=name.split(' ');
  const partPattern=/^\p{L}(?:[\p{L}\p{M}]|['’.-][\p{L}\p{M}])*\.?$/u;
  return parts.length>=2&&parts.every(part=>partPattern.test(part))?name:null;
}

function markSignupExistingEmail(message){const email=document.getElementById('signupEmail'),phone=document.getElementById('signupPhone'),target=email?.value?.trim()?email:phone;if(target)target.setAttribute('aria-invalid','true');setAuthStatus(message,true)}
async function handleSignUp(){
  if(sheriTurnstileBusy)return setAuthStatus('Please wait for the current security check to finish.',true);
  const full_name=sheriNormalizeFullLegalName(document.getElementById('signupFullName')?.value);
  const phone=sheriNormalizeAuthPhone(document.getElementById('signupPhone')?.value);
  const email=normalizeAuthEmail(document.getElementById('signupEmail')?.value);
  const password=document.getElementById('signupPassword').value;
  const confirm=document.getElementById('signupConfirm').value;
  document.getElementById('signupFullName').value=full_name||'';
  document.getElementById('signupPhone').value=phone||'';
  document.getElementById('signupEmail').value=email;
  if(!full_name)return setAuthStatus('Enter your full legal name as it appears on your official identification document. Use at least two name parts.',true);
  if(!phone&&!email)return setAuthStatus('Enter either an email address or a phone number to use as your login.',true);
  if(phone&&!sheriNormalizeAuthPhone(phone))return setAuthStatus('Enter a valid phone number in international format, such as +25078… .',true);
  if(email&&!/^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(email))return setAuthStatus('Enter a valid email address.',true);
  if(!password||!confirm)return setAuthStatus('Enter your password and password confirmation.',true);
  if(password.length<8)return setAuthStatus('Use a password with at least 8 characters.',true);
  if(password!==confirm)return setAuthStatus('Passwords do not match.',true);
  if(!navigator.onLine)return setAuthStatus('Creating an account requires internet. After first sign-in, your business workspace can continue offline.',true);
  try{
    if(!sb)await sheriInitSupabase();
    sheriTurnstileBusy=true;setAuthStatus('Creating account…');
    const loginEmail=email||sheriPhoneLoginEmail(phone);
    const options={data:{full_name,contact_phone:phone||null,contact_email:email||null,auth_method:email?'email_password':'phone_password_test'}};
    let result=await sheriWithTimeout(sb.auth.signUp({email:loginEmail,password,options}),12000,'Account creation timed out');
    let {data,error}=result;
    if(error&&/captcha|turnstile|challenge/i.test(String(error?.message||''))){
      setAuthStatus('Security verification required…');
      const captchaToken=await sheriWithTimeout(sheriGetCaptchaToken(),9000,'Security check timed out');
      result=await sheriWithTimeout(sb.auth.signUp({email:loginEmail,password,options:{...options,captchaToken}}),12000,'Verified account creation timed out');
      ({data,error}=result);
    }
    if(error)return markSignupExistingEmail(sheriLocalizedErrorMessage(error,friendlyAuthError(error),'Account creation failed. Check your details and try again.','La création du compte a échoué. Vérifiez vos informations et réessayez.','Konti ntiyafunguwe. Reba amakuru wanditse wongere ugerageze.'));
    const returnedUser=data?.user,identities=Array.isArray(returnedUser?.identities)?returnedUser.identities:[];
    if(returnedUser&&identities.length===0&&!data?.session)return setAuthStatus('An account with that login already exists. Sign in using the same email or phone number, or reset its password.',true);
    if(data.session){setAuthStatus('Account created. Let’s set up your business…');await onAuthed(data.session);}
    else setAuthStatus(email?'Account created. Check your email and confirm it before signing in.':'Account created, but confirmation is required before sign-in. Check your account email.');
  }catch(e){setAuthStatus(sheriLocalizedErrorMessage(e,friendlyAuthError(e),'Account creation failed. Check your details and try again.','La création du compte a échoué. Vérifiez vos informations et réessayez.','Konti ntiyafunguwe. Reba amakuru wanditse wongere ugerageze.'),true)}
  finally{sheriTurnstileBusy=false;sheriTurnstileReset()}
}
async function resendOwnerPhoneOtp(){
  if(sheriTurnstileBusy)return setAuthStatus('Please wait for the current security check to finish.',true);
  const phone=sheriPendingSignupPhone||sheriNormalizeAuthPhone(document.getElementById('signupPhone')?.value);
  if(!phone)return setAuthStatus('Enter the phone number used to create the account.',true);
  if(!navigator.onLine)return setAuthStatus('Resending the SMS code requires internet.',true);
  try{
    sheriTurnstileBusy=true;setAuthStatus('Complete the security check…');
    const captchaToken=await sheriGetCaptchaToken();
    const {error}=await sb.auth.resend({type:'signup',phone,options:{captchaToken}});
    if(error)throw error;
    setAuthStatus('A new verification code was sent to '+phone+'.');
  }catch(e){setAuthStatus(sheriLocalizedErrorMessage(e,friendlyAuthError(e),'La connexion n’a pas pu être établie. Vérifiez vos identifiants et réessayez.','Kwinjira ntibyashobotse. Reba amakuru ukoresha wongere ugerageze.','Kuingia hakukuwezekana. Kagua taarifa zako kisha ujaribu tena.'),true)}
  finally{sheriTurnstileBusy=false;sheriTurnstileReset()}
}
async function verifyOwnerPhoneOtp(){
  if(sheriTurnstileBusy)return setAuthStatus('Please wait for the current security check to finish.',true);
  const phone=sheriPendingSignupPhone,token=String(document.getElementById('signupOtp')?.value||'').trim();
  if(!phone)return setAuthStatus('Create your account first, then verify your phone number.',true);
  if(!/^\d{6}$/.test(token))return setAuthStatus('Enter the 6-digit SMS verification code.',true);
  if(!navigator.onLine)return setAuthStatus('Phone verification requires internet.',true);
  try{
    sheriTurnstileBusy=true;setAuthStatus('Verifying your phone number…');
    const {data,error}=await sb.auth.verifyOtp({phone,token,type:'sms'});
    if(error)throw error;
    if(!data?.session)throw new Error('Phone verification succeeded but no sign-in session was returned. Please sign in with your phone number and password.');
    sheriPendingSignupPhone='';setAuthStatus('Phone verified. Loading your business…');await onAuthed(data.session);
  }catch(e){setAuthStatus(sheriLocalizedErrorMessage(e,friendlyAuthError(e),'La connexion n’a pas pu être établie. Vérifiez vos identifiants et réessayez.','Kwinjira ntibyashobotse. Reba amakuru ukoresha wongere ugerageze.','Kuingia hakukuwezekana. Kagua taarifa zako kisha ujaribu tena.'),true)}
  finally{sheriTurnstileBusy=false;sheriTurnstileReset()}
}

async function handleSignIn(){
  if(sheriTurnstileBusy)return setAuthStatus('Please wait for the current security check to finish.',true);
  const identifier=String(document.getElementById('authEmail').value||'').trim();
  const password=document.getElementById('authPassword').value;
  const isPhone=!identifier.includes('@');
  const phone=isPhone?sheriNormalizeAuthPhone(identifier):null;
  const email=isPhone?null:normalizeAuthEmail(identifier);
  if(!identifier||!password)return setAuthStatus('Enter your phone number or email and password.',true);
  if(isPhone&&!phone)return setAuthStatus('Enter a valid phone number in international format, such as +25078… .',true);
  if(!navigator.onLine)return setAuthStatus('You are offline. Reconnect to sign in, or use an already active saved session.',true);
  try{
    if(!sb)await sheriInitSupabase();
    sheriTurnstileBusy=true;
    setAuthStatus('Signing in…');
    const credentials=isPhone?{email:sheriPhoneLoginEmail(phone),password}:{email,password};
    let authResult=await sheriWithTimeout(sb.auth.signInWithPassword(credentials),10000,'Sign-in request timed out');
    let {data,error}=authResult;
    // Backward compatibility: existing accounts created with native Supabase phone auth.
    if(isPhone&&error&&/invalid login credentials|invalid login/i.test(String(error.message||''))){
      authResult=await sheriWithTimeout(sb.auth.signInWithPassword({phone,password}),10000,'Legacy phone sign-in request timed out');
      ({data,error}=authResult);
    }
    if(error&&/captcha|turnstile|challenge/i.test(String(error?.message||''))){
      setAuthStatus('Security verification required…');
      const captchaToken=await sheriWithTimeout(sheriGetCaptchaToken(),9000,'Security check timed out');
      authResult=await sheriWithTimeout(sb.auth.signInWithPassword({...credentials,options:{captchaToken}}),10000,'Verified sign-in request timed out');
      ({data,error}=authResult);
    }
    if(error){
      if(isPhone&&/phone_provider_disabled|phone logins are disabled/i.test(String(error.code||'')+' '+String(error.message||''))){
        return setAuthStatus(sheriLocalized(
          'This isolated preview uses phone/password test accounts. Native phone-provider sign-in is disabled here, and production trial accounts are not copied into this preview. Create or use a preview account; your production account is unchanged.',
          'Cet aperçu isolé utilise des comptes de test téléphone/mot de passe. La connexion native par téléphone y est désactivée et les comptes d’essai de production n’y sont pas copiés. Créez ou utilisez un compte d’aperçu ; votre compte de production n’est pas modifié.',
          'Iyi preview itandukanye ikoresha konti z’igerageza za telefoni n’ijambo ry’ibanga. Kwinjira ukoresheje uburyo bwa telefoni bwa Supabase ntibukora hano, kandi konti z’igerageza za production ntizimuriwe muri iyi preview. Kora cyangwa ukoreshe konti ya preview; konti yawe ya production ntiyahinduwe.',
          'This isolated preview uses phone/password test accounts. Native phone-provider sign-in is disabled here, and production trial accounts are not copied into this preview. Create or use a preview account; your production account is unchanged.'
        ),true);
      }
      if(email&&/invalid login credentials|invalid login/i.test(String(error.message||''))){
        return setAuthStatus(sheriLocalized('Email sign-in was not accepted. If this is the optional contact email on a phone-first account, use the registered phone number instead; that contact email is not yet linked as an Auth login.','La connexion par e-mail n’a pas été acceptée. Si cette adresse est l’e-mail de contact facultatif d’un compte créé avec un numéro de téléphone, utilisez plutôt le numéro enregistré ; cette adresse de contact n’est pas liée à une connexion.','Kwinjira ukoresheje imeri ntibyemewe. Niba iyi ari imeri y’itumanaho yanditswe kuri konti yafunguwe hakoreshejwe telefoni, koresha nimero ya telefoni yanditswe; iyi meri ntirakoreshwa mu kwinjira.','Kuingia kwa barua pepe hakukukubaliwa. Ikiwa hii ni barua pepe ya mawasiliano ya hiari ya akaunti iliyofunguliwa kwa simu, tumia nambari ya simu iliyosajiliwa; barua pepe hii haijaunganishwa kama njia ya kuingia.'),true);
      }
      return setAuthStatus(sheriLocalizedErrorMessage(error,friendlyAuthError(error),'La connexion n’a pas pu être établie. Vérifiez vos identifiants et réessayez.','Kwinjira ntibyashobotse. Reba amakuru ukoresha wongere ugerageze.','Kuingia hakukuwezekana. Kagua taarifa zako kisha ujaribu tena.'),true);
    }
    if(data?.session){setAuthStatus('Signed in. Loading your business…');await onAuthed(data.session);}
    else setAuthStatus('Authentication completed. Loading your business…');
  }catch(e){setAuthStatus(sheriLocalizedErrorMessage(e,friendlyAuthError(e),'La connexion n’a pas pu être établie. Vérifiez vos identifiants et réessayez.','Kwinjira ntibyashobotse. Reba amakuru ukoresha wongere ugerageze.','Kuingia hakukuwezekana. Kagua taarifa zako kisha ujaribu tena.'),true)}
  finally{sheriTurnstileBusy=false;sheriTurnstileReset()}
}
async function probeAuthProviders(){return null}
async function signInOAuth(provider){
  const signupPanel=document.getElementById('signupPanel');
  if(signupPanel?.classList.contains('active'))return setAuthStatus('New owner accounts must use email registration so the full legal name can be recorded. Google/Apple sign-in remains available for existing accounts.',true);
  if(!navigator.onLine)return setAuthStatus('Social sign-in requires internet.',true);
  if(provider!=='google'&&provider!=='apple')return setAuthStatus('Unsupported social sign-in provider.',true);
  setAuthStatus(`Opening ${provider==='apple'?'Apple':'Google'} sign-in…`);
  try{
    if(!sb)await sheriInitSupabase();
    // Let supabase-js create and handle the OAuth flow, including its PKCE
    // state and callback/session processing. Do not hand-build /authorize URLs.
    const {error}=await sb.auth.signInWithOAuth({
      provider,
      options:{
        redirectTo:SHERI_AUTH_REDIRECT,
        scopes:provider==='google'?'openid email profile':undefined
      }
    });
    if(error)setAuthStatus(sheriLocalizedErrorMessage(error,friendlyAuthError(error),'La connexion n’a pas pu être établie. Vérifiez vos identifiants et réessayez.','Kwinjira ntibyashobotse. Reba amakuru ukoresha wongere ugerageze.','Kuingia hakukuwezekana. Kagua taarifa zako kisha ujaribu tena.'),true);
  }catch(e){setAuthStatus(sheriLocalizedErrorMessage(e,friendlyAuthError(e),'La connexion n’a pas pu être établie. Vérifiez vos identifiants et réessayez.','Kwinjira ntibyashobotse. Reba amakuru ukoresha wongere ugerageze.','Kuingia hakukuwezekana. Kagua taarifa zako kisha ujaribu tena.'),true)}
}
async function sendPasswordReset(){if(sheriTurnstileBusy)return setAuthStatus('Please wait for the current security check to finish.',true);
  const email=normalizeAuthEmail(document.getElementById('resetEmail').value); document.getElementById('resetEmail').value=email;
  if(!email)return setAuthStatus('Enter the email on your account.',true); if(!navigator.onLine)return setAuthStatus('Password recovery requires internet.',true);
  try{ sheriTurnstileBusy=true; setAuthStatus('Complete the security check…'); const captchaToken=await sheriGetCaptchaToken(); setAuthStatus('Sending recovery link…');
    const {error}=await sb.auth.resetPasswordForEmail(email,{redirectTo:SHERI_AUTH_REDIRECT,captchaToken}); if(error)return setAuthStatus(sheriLocalizedErrorMessage(error,friendlyAuthError(error),'La connexion n’a pas pu être établie. Vérifiez vos identifiants et réessayez.','Kwinjira ntibyashobotse. Reba amakuru ukoresha wongere ugerageze.','Kuingia hakukuwezekana. Kagua taarifa zako kisha ujaribu tena.'),true); setAuthStatus('Recovery link sent if an account uses that email. Open the newest email only; older recovery links can expire after a new request.');
  }catch(e){setAuthStatus(sheriLocalizedErrorMessage(e,friendlyAuthError(e),'La connexion n’a pas pu être établie. Vérifiez vos identifiants et réessayez.','Kwinjira ntibyashobotse. Reba amakuru ukoresha wongere ugerageze.','Kuingia hakukuwezekana. Kagua taarifa zako kisha ujaribu tena.'),true)}finally{sheriTurnstileBusy=false;sheriTurnstileReset()}
}
async function updateRecoveredPassword(){const p=document.getElementById('newPassword').value,c=document.getElementById('newPasswordConfirm').value;if(p.length<8)return setAuthStatus('Use a password with at least 8 characters.',true);if(p!==c)return setAuthStatus('Passwords do not match.',true);const {error}=await sb.auth.updateUser({password:p});if(error)return setAuthStatus(sheriLocalizedErrorMessage(error,friendlyAuthError(error),'La connexion n’a pas pu être établie. Vérifiez vos identifiants et réessayez.','Kwinjira ntibyashobotse. Reba amakuru ukoresha wongere ugerageze.','Kuingia hakukuwezekana. Kagua taarifa zako kisha ujaribu tena.'),true);setAuthStatus('Password updated. Signing you in…');const {data:{session:recovered}}=await sb.auth.getSession();if(recovered)await onAuthed(recovered)}
function initRecoveryForm(){const c=document.getElementById('recoveryCountry');if(c){populateCountrySelect('recoveryCountry',c.value||'RW')}}
async function submitBusinessRecovery(){const businessName=document.getElementById('recoveryBusinessName').value.trim(),tin=document.getElementById('recoveryTin').value.trim()||null,country=document.getElementById('recoveryCountry').value,merchantCode=document.getElementById('recoveryMerchantCode').value.trim()||null,contact=document.getElementById('recoveryContact').value.trim();if(!businessName||!country||!contact)return setAuthStatus('Business name, country and a reachable contact are required for recovery.',true);if(!navigator.onLine)return setAuthStatus('Recovery requests require internet.',true);setAuthStatus('Submitting recovery request…');try{const {error}=await sb.from('account_recovery_requests').insert({business_name:businessName,tin,country,merchant_code:merchantCode,contact,source:'forgot_email'});if(error)throw error;setAuthStatus('Recovery request submitted. Support can verify your business details and contact you using the contact information you provided. Shericeri will not reveal the stored account email in the browser.')}catch(e){setAuthStatus('Could not submit the recovery request right now. Please try again when online.',true)}}
function merchantProfileComplete(m){return !!(m&&m.name&&m.name!=='My Business'&&m.country&&m.currency)}
function showOnboarding(){document.getElementById('authScreen').style.display='none';document.getElementById('appRoot').style.display='none';document.getElementById('onboardingScreen').style.display='flex';initProfileSelectors();document.getElementById('onboardCountry').value=state.merchant?.country||'RW';document.getElementById('onboardCurrency').value=state.merchant?.currency||SHERI_COUNTRY_CURRENCY[document.getElementById('onboardCountry').value]||'RWF';document.getElementById('onboardName').value=state.merchant?.name&&state.merchant.name!=='My Business'?state.merchant.name:'';document.getElementById('onboardTin').value=state.merchant?.tin||'';populateFiscalYear('onboardFiscalYear',state.merchant?.fiscal_year)}
async function ensureMerchant(){
  const cached=await sheriGetAll('merchants');
  const mine=cached.find(x=>x.local_user_id===session.user.id||x.record?.user_id===session.user.id||x.user_id===session.user.id);
  if(mine){
    state.merchant=mine.record||mine;
    if(mine.local_user_id===session.user.id&&state.merchant.user_id!==session.user.id)state.currentMembership=mine.membership||state.currentMembership;
    if(!navigator.onLine){sheriSetConnectivity('offline','Using saved business profile');return true}
    // A valid cached profile is enough to start the verified workspace. Refresh
    // it in the background so a slow merchant-row query cannot stall login.
    sheriWithTimeout(sb.from('merchants').select('*').eq('user_id',session.user.id).maybeSingle(),7000,'Business profile refresh timed out')
      .then(async result=>{
        if(result.error)throw result.error;
        if(result.data){
          state.merchant=result.data;
          await sheriPut('merchants',result.data.id,{user_id:result.data.user_id,record:{...result.data}});
          if(document.getElementById('appRoot')?.style.display!=='none')render();
        }
      })
      .catch(error=>{sheriSetConnectivity('degraded','Using saved business profile — server refresh is slow.');console.warn('[Shericeri profile refresh]',error)});
    return true;
  }
  if(!navigator.onLine)return false;
  const own=await sheriWithTimeout(sb.from('merchants').select('*').eq('user_id',session.user.id).maybeSingle(),7000,'Business profile lookup timed out');
  if(own.error)throw own.error;
  if(own.data){state.merchant=own.data;await sheriPut('merchants',own.data.id,{user_id:own.data.user_id,record:{...own.data}});return true}
  // Staff identities are linked to a merchant through an active membership, not merchants.user_id.
  let memberQuery=sb.from('merchant_members').select('id,merchant_id,user_id,full_name,role,permissions,status').eq('user_id',session.user.id);
  if(window.__teamLoginMerchantId)memberQuery=memberQuery.eq('merchant_id',window.__teamLoginMerchantId);
  const memberResult=await sheriWithTimeout(memberQuery.limit(1).maybeSingle(),7000,'Team membership lookup timed out');
  if(memberResult.error)throw memberResult.error;
  if(!memberResult.data)return false;
  if(memberResult.data.status!=='active'||!(await sheriRegisterDeviceSession(memberResult.data.merchant_id))){
    await sheriClearMerchantLocalData(memberResult.data.merchant_id);
    try{await sb.auth.signOut({scope:'local'})}catch(_){}
    return false;
  }
  state.currentMembership=memberResult.data;
  const business=await sheriWithTimeout(sb.from('merchants').select('*').eq('id',memberResult.data.merchant_id).maybeSingle(),7000,'Team business lookup timed out');
  if(business.error)throw business.error;
  if(!business.data)return false;
  state.merchant=business.data;
  await sheriPut('merchants',business.data.id,{user_id:business.data.user_id,local_user_id:session.user.id,membership:memberResult.data,record:{...business.data}});
  return true;
}
async function completeOnboarding(){const name=document.getElementById('onboardName').value.trim(),tin=document.getElementById('onboardTin').value.trim()||null,fy=document.getElementById('onboardFiscalYear').value||null,country=document.getElementById('onboardCountry').value,currency=document.getElementById('onboardCurrency').value,status=document.getElementById('onboardStatus');if(!name||!country||!currency){status.textContent='Business name, country and currency are required.';status.className='sub auth-status bad';return}status.textContent='Saving your business profile…';const record={user_id:session.user.id,name,category:state.merchant?.category||'Other',tin,fiscal_year:fy?Number(fy):null,country,currency};try{let result;if(navigator.onLine){result=state.merchant?.id&&!state.merchant._localOnly?await sb.from('merchants').update(record).eq('id',state.merchant.id).select().single():await sb.from('merchants').insert(record).select().single();if(result.error)throw result.error;state.merchant=result.data}else{state.merchant={id:state.merchant?.id||sheriUuid(),...record,_localOnly:true};await sheriQueue({type:'merchant_upsert',record:{...state.merchant}})}await sheriSaveSnapshot();document.getElementById('onboardingScreen').style.display='none';document.getElementById('appRoot').style.display='';await loadAll();render();if(navigator.onLine)checkAdvisor()}catch(e){status.textContent=sheriLocalizedErrorMessage(e,'Could not save your business profile. Check the details and try again.','Impossible d’enregistrer le profil de votre entreprise. Vérifiez les informations et réessayez.','Ntibyashobotse kubika umwirondoro w’ubucuruzi. Ongera ugenzure amakuru ugerageze nanone.','Haikuwezekana kuhifadhi wasifu wa biashara. Kagua maelezo kisha ujaribu tena.');status.className='sub auth-status bad'}}
let sheriRealtimeChannel=null;
let sheriRealtimeMerchantId=null;
let sheriRealtimeRefreshTimer=null;
let sheriRealtimeRefreshInFlight=false;
let sheriRealtimeRefreshQueued=false;
function sheriStopMerchantRealtime(){
  if(sheriRealtimeRefreshTimer){clearTimeout(sheriRealtimeRefreshTimer);sheriRealtimeRefreshTimer=null;}
  if(sheriRealtimeChannel&&sb){try{sb.removeChannel(sheriRealtimeChannel)}catch(e){console.warn('[Shericeri realtime] unsubscribe failed',e)}}
  sheriRealtimeRefreshQueued=false;
  sheriRealtimeChannel=null;sheriRealtimeMerchantId=null;
}
function sheriDeferBackgroundRender(){
  // A ledger repair dialog owns the report DOM while it is open.
  return !!document.getElementById('accRepairDialog');
}
function sheriRenderAfterServerRefresh(){
  if(sheriDeferBackgroundRender())return;
  // Keep the report controls in place, but refresh the figures from the newly
  // loaded server snapshot. Previously this view was deferred indefinitely.
  if(sheriCurrentView==='reports'&&typeof renderReports==='function'){renderReports();return;}
  render();
}
async function sheriRunRealtimeRefresh(merchantId){
  if(sheriRealtimeRefreshInFlight){sheriRealtimeRefreshQueued=true;return;}
  sheriRealtimeRefreshInFlight=true;
  try{
    if(state.merchant?.id===merchantId&&session?.access_token){
      await loadAll(true);
      sheriRenderAfterServerRefresh();
    }
  }catch(e){console.warn('[Shericeri realtime] refresh failed',e)}
  finally{
    sheriRealtimeRefreshInFlight=false;
    // Multiple row events from one transaction collapse into at most one
    // follow-up snapshot, preventing report status and figures from thrashing.
    if(sheriRealtimeRefreshQueued&&state.merchant?.id===merchantId&&session?.access_token){
      sheriRealtimeRefreshQueued=false;
      if(sheriRealtimeRefreshTimer)clearTimeout(sheriRealtimeRefreshTimer);
      sheriRealtimeRefreshTimer=setTimeout(()=>{
        sheriRealtimeRefreshTimer=null;
        sheriRunRealtimeRefresh(merchantId);
      },650);
    }
  }
}
function sheriSubscribeMerchantRealtime(merchantId){
  if(!sb||!merchantId||!session?.access_token)return;
  if(sheriRealtimeChannel&&sheriRealtimeMerchantId===merchantId)return;
  sheriStopMerchantRealtime();
  // Only changes that can alter posted balances, inventory valuation or the
  // audit/reconciliation result invalidate the financial snapshot.
  const tables=['products','sales','expenses','purchases','inventory_movements','journal_entries','journal_lines',
    'chart_of_accounts','invoices','bills','payments','bank_accounts','accounting_settings','audit_log','cash_entries'];
  let channel=sb.channel('aibos-live-'+merchantId);
  const refreshFromServer=()=>{
    if(sheriRealtimeRefreshTimer)clearTimeout(sheriRealtimeRefreshTimer);
    sheriRealtimeRefreshTimer=setTimeout(()=>{
      sheriRealtimeRefreshTimer=null;
      sheriRunRealtimeRefresh(merchantId);
    },650);
  };
  for(const table of tables){
    // Subscribe only to INSERT/UPDATE. DELETE payloads cannot be reliably
    // filtered by merchant_id and must not leak cross-business event metadata.
    channel=channel
      .on('postgres_changes',{event:'INSERT',schema:'public',table,filter:'merchant_id=eq.'+merchantId},refreshFromServer)
      .on('postgres_changes',{event:'UPDATE',schema:'public',table,filter:'merchant_id=eq.'+merchantId},refreshFromServer);
  }
  sheriRealtimeMerchantId=merchantId;
  sheriRealtimeChannel=channel.subscribe((status,error)=>{
    if(status==='CHANNEL_ERROR'||status==='TIMED_OUT')console.warn('[Shericeri realtime] subscription issue',error||status);
  });
}
// Supabase can emit SIGNED_IN while the explicit sign-in handler also calls
// onAuthed(). Serialize the bootstrap and skip duplicate completed bootstraps.
let sheriAuthBootstrapPromise=null;
let sheriAuthBootstrapUserId=null;
let sheriAuthBootstrapDoneUserId=null;
async function onAuthed(sess){
  if(!sess?.user)return;
  const userId=sess.user.id;
  if(sheriAuthBootstrapPromise&&sheriAuthBootstrapUserId===userId)return sheriAuthBootstrapPromise;
  if(sheriAuthBootstrapDoneUserId===userId&&state.merchant&&document.getElementById('appRoot')?.style.display!=='none'){
    session=sess;
    return;
  }
  const task=sheriRunAuthBootstrap(sess);
  sheriAuthBootstrapPromise=task;
  sheriAuthBootstrapUserId=userId;
  try{return await task}
  finally{
    if(sheriAuthBootstrapPromise===task){sheriAuthBootstrapPromise=null;sheriAuthBootstrapUserId=null;}
  }
}
async function sheriRunAuthBootstrap(sess){
  if(!sess?.user)return;
  sheriPerfMark('auth-session-received');
  session=sess;
  sheriUpdateVoiceDiagnosticsAccess();
  // Keep the login screen visible until membership/device authorization and
  // local workspace hydration are complete; never flash a blank WebView.
  setAuthStatus(sheriDocumentText('Verifying business access and loading your saved workspace…','Vérification de l’accès à votre entreprise et chargement de votre espace de travail…','Turimo kugenzura uburenganzira bwo kugera ku bucuruzi no gutegura amakuru yabwo…','Inathibitisha ruhusa ya biashara na kupakia nafasi yako ya kazi…'));
  document.getElementById('resetPasswordPanel').style.display='none';
  sheriPerfMark('offline-init-started');
  try{await (window.__SHERI_OFFLINE_READY||sheriWithTimeout(sheriOfflineInit(),5000,'Local workspace initialization timed out'))}catch(e){console.warn('[Shericeri auth] offline init delayed',e)}
  sheriPerfMark('offline-init-complete');
  let complete=false;
  try{
    sheriPerfMark('merchant-lookup-started');
    complete=await ensureMerchant();
    sheriPerfMark('merchant-lookup-complete');
  }catch(e){
    console.warn('[Shericeri auth] merchant lookup failed',e);
    // A server lookup failure while online must never expose a cached workspace.
    // Keep local-first fallback strictly for offline sessions.
    if(navigator.onLine){
      try{await sb.auth.signOut({scope:'local'})}catch(_){}
      session=null;showSignIn();
      setAuthStatus('We could not verify your access with the server. Reconnect and sign in again.',true);
      return;
    }
    if(state.merchant&&merchantProfileComplete(state.merchant)){
      const localLoaded=await sheriLoadLocalSnapshot(state.merchant.id).catch(()=>false);
      document.getElementById('authScreen').style.display='none';
      document.getElementById('onboardingScreen').style.display='none';
      document.getElementById('appRoot').style.display='';
      render();
      sheriSubscribeMerchantRealtime(state.merchant.id);
      const n=document.getElementById('shericeriNotice');
      if(n)n.textContent='Signed in. Using your saved business profile while the server reconnects.';
      loadAll(true,true,localLoaded).catch(error=>console.warn('[Shericeri cached refresh]',error));
      return;
    }
    document.getElementById('onboardingScreen').style.display='flex';
    initProfileSelectors();
    return;
  }
  // Do not reveal or hydrate cached business records until online membership
  // and device authorization have been revalidated. This ordering prevents a
  // delayed local read from repopulating data after an explicit device revocation.
  if(complete&&navigator.onLine){
    try{
      sheriPerfMark('membership-check-started');
      const authorized=await sheriVerifyActiveStaffMembership(state.merchant?.id);
      sheriPerfMark('membership-check-complete');
      if(!authorized){session=null;showSignIn();setAuthStatus('This account or device is no longer authorized. Sign in again.',true);return;}
    }catch(e){
      console.warn('[Shericeri auth] online authorization check failed',e);
      try{await sb.auth.signOut({scope:'local'})}catch(_){}
      session=null;showSignIn();
      setAuthStatus('We could not verify your access with the server. Reconnect and sign in again.',true);
      return;
    }
  }
  if(complete&&merchantProfileComplete(state.merchant)){
    sheriPerfMark('auth-access-verified');
    sheriPerfMark('local-snapshot-started');
    const localLoaded=await sheriLoadLocalSnapshot(state.merchant.id).catch(error=>{console.warn('[Shericeri auth] local snapshot delayed',error);return false});
    sheriPerfMark('local-snapshot-ready');
    document.getElementById('authScreen').style.display='none';
    document.getElementById('onboardingScreen').style.display='none';
    document.getElementById('appRoot').style.display='';
    sheriAuthBootstrapDoneUserId=sess.user.id;
    render();
    sheriPerfMark('workspace-first-paint');
    sheriSubscribeMerchantRealtime(state.merchant.id);
    loadAll(true,true,localLoaded).then(async refreshed=>{
      sheriPerfMark('remote-refresh-complete');
      if(refreshed&&navigator.onLine&&sess.access_token){
        try{
          await sheriSaveSnapshot();
          await sheriSaveAccountingSnapshot();
          const device=sheriDeviceIdentity();
          await sheriPut('meta','offline_snapshot:'+state.merchant.id,{version:1,merchant_id:state.merchant.id,user_id:sess.user.id,device_id:device.id,saved_at:new Date().toISOString()});
          if(sheriRememberOfflineAuthorization(sess.user.id,state.merchant.id))sheriPerfMark('offline-authorization-snapshot-committed');
        }catch(snapshotError){
          sheriClearOfflineAuthorization(state.merchant.id);
          console.warn('[Shericeri offline auth] complete local snapshot could not be committed; offline restore remains disabled',snapshotError);
        }
      }
      render();
    }).catch(e=>{
      sheriClearOfflineAuthorization(state.merchant?.id||null);
      console.warn('[Shericeri login] background data refresh failed',e);
      const n=document.getElementById('shericeriNotice');
      if(n)n.textContent='Signed in. Using saved business data while the server reconnects.';
      render();
    });
    if(navigator.onLine){sheriServerHeartbeat();sheriSyncOutbox(true);checkAdvisor()}
    else{const n=document.getElementById('shericeriNotice');if(n)n.textContent='Offline mode — saved business data is still available.'}
  }else showOnboarding()
}
function sheriIsActuallyOffline(){
  // Prefer Android's validated-network/airplane-mode check over WebView's
  // sometimes stale navigator.onLine value. Browser builds retain the fallback.
  try{
    const native=window.AIBOSX_NATIVE;
    if(native&&typeof native.isNetworkConnected==='function')return native.isNetworkConnected()!==true;
  }catch(error){console.warn('[Shericeri native network check]',error)}
  return !navigator.onLine;
}
let sheriOfflineAuthRecoveryPending=false;
function sheriAuthDiagnostic(label,details={}){
  try{
    const entry={label:String(label),at:new Date().toISOString(),online:!!navigator.onLine,sessionPresent:!!session?.user?.id,merchantPresent:!!state.merchant?.id,merchantProfileComplete:merchantProfileComplete(state.merchant),appVisible:document.getElementById('appRoot')?.style.display!=='none',authVisible:document.getElementById('authScreen')?.style.display!=='none',...details};
    const log=window.__AIBOSX_AUTH_DIAGNOSTICS||(window.__AIBOSX_AUTH_DIAGNOSTICS=[]);
    log.push(entry);if(log.length>100)log.shift();
    console.warn('[AIBOSX auth diagnostic]',entry);
  }catch(error){console.warn('[AIBOSX auth diagnostic] logging failed',error)}
}
function showSignIn(){sheriAuthDiagnostic('showSignIn-called',{stack:(new Error()).stack?.split('\\n').slice(1,5).join(' | ')||'unavailable'});sheriAuthBootstrapDoneUserId=null;const a=document.getElementById('authScreen'),p=document.getElementById('appRoot'),o=document.getElementById('onboardingScreen');if(o)o.style.display='none';if(p)p.style.display='none';if(a)a.style.display='flex';if(typeof switchAuthMode==='function')switchAuthMode('signin');const e=document.getElementById('authEmail');if(e)e.focus()}
async function signOut(){
  sheriPerfMark('signout-start');
  sheriClearOfflineAuthorization();
  try{sheriNativeOfflineVault()?.clearOfflineVaultGrant?.()}catch(_){}
  sheriStopMerchantRealtime();
  session=null;
  sheriAuthBootstrapDoneUserId=null;
  showSignIn();
  try{await sb?.auth?.signOut({scope:'local'})}
  catch(error){console.warn('[Shericeri sign out] local session cleanup failed',error)}
}

// ── Data loading ─────────────────────────────────────────────────────────
let sheriAccountingRefreshError=null;
async function sheriFetchAllRows(buildQuery,pageSize=500){
  const rows=[];let offset=0;
  while(true){
    const {data,error}=await buildQuery().range(offset,offset+pageSize-1);
    if(error)return {data:null,error};
    const page=Array.isArray(data)?data:[];
    rows.push(...page);
    if(page.length<pageSize)break;
    offset+=pageSize;
  }
  return {data:rows,error:null};
}
async function loadAll(silent=false,authorizationAlreadyVerified=false,localSnapshotAlreadyLoaded=false){
  const mId=state.merchant?.id; if(!mId)return false;
  if(!authorizationAlreadyVerified&&navigator.onLine&&!(await sheriVerifyActiveStaffMembership(mId)))return false;
  sheriAccountingRefreshError=null;
  accServerSnapshotRefreshing=true;
  // Local-first: reuse the already-hydrated snapshot on first login.
  const hadLocal=localSnapshotAlreadyLoaded||await sheriLoadLocalSnapshot(mId);
  if(hadLocal&&!localSnapshotAlreadyLoaded&&!(silent&&sheriDeferBackgroundRender()))render();
  if(!navigator.onLine){accServerSnapshotRefreshing=false;accServerSnapshotAuthoritative=false;if(!localSnapshotAlreadyLoaded)await sheriLoadAccountingSnapshot(mId);await accEnsureBase();await accEnsureOperationalLedger();sheriAccountingBaseReady=true;sheriSetConnectivity('offline','Using on-device business data');return false}
  try{
    const [{data:products,error:pErr},{data:sales,error:sErr},{data:expenses,error:eErr},{data:memory,error:mErr},{data:customers,error:cErr},{data:suppliers,error:supErr},{data:purchases,error:purErr},{data:cashEntries,error:cashErr},{data:budgets,error:budErr}]=await Promise.all([
      sheriFetchAllRows(()=>sb.from('products').select('*').eq('merchant_id',mId).order('created_at').order('id')),
      sheriFetchAllRows(()=>sb.from('sales').select('*').eq('merchant_id',mId).order('created_at').order('id')),
      sheriFetchAllRows(()=>sb.from('expenses').select('*').eq('merchant_id',mId).order('created_at').order('id')),
      sb.from('shericeri_memory').select('*').eq('merchant_id',mId).eq('deleted',false).order('created_at',{ascending:false}).limit(200),
      sheriFetchAllRows(()=>sb.from('customers').select('*').eq('merchant_id',mId).eq('deleted',false).order('name').order('id')),
      sheriFetchAllRows(()=>sb.from('suppliers').select('*').eq('merchant_id',mId).eq('deleted',false).order('name').order('id')),
      sheriFetchAllRows(()=>sb.from('purchases').select('*').eq('merchant_id',mId).order('created_at').order('id')),
      sheriFetchAllRows(()=>sb.from('cash_entries').select('*').eq('merchant_id',mId).order('created_at').order('id')),
      sheriFetchAllRows(()=>sb.from('budgets').select('*').eq('merchant_id',mId).order('month').order('id'))
    ]);
    if(pErr||sErr||eErr){
      accServerSnapshotRefreshing=false;accServerSnapshotAuthoritative=false;
      const coreErr=pErr||sErr||eErr;
      sheriAccountingRefreshError=coreErr?.message||String(coreErr);
      console.warn('[Shericeri refresh] core server refresh failed; keeping local snapshot',coreErr);
      sheriSetConnectivity('degraded','Server refresh failed — local business data retained.');
      return false;
    }
    // Server is authoritative for records it knows, but never erase a local
    // record that has not reached the server yet. This prevents a transient
    // empty/partial response from turning real merchant numbers into zeros.
    const pendingOutbox=await sheriGetAll('outbox');
    const pendingIdsFor=(store)=>{
      const ids=new Set();
      const typeMap={
        products:['product_upsert','product_delete','inventory_adjustment'],
        sales:['sale_cart_upsert','sale_upsert','sale_void','sale_delete'],
        expenses:['expense_upsert','expense_delete'],memory:['memory_insert'],
        customers:['customer_upsert','customer_delete'],suppliers:['supplier_upsert','supplier_delete'],
        purchases:['purchase_upsert','purchase_delete'],cashEntries:['cash_upsert','cash_void'],
        budgets:['budget_upsert','budget_delete'],accounts:['accounting_upsert'],
        journalEntries:['accounting_journal_batch'],journalLines:['accounting_journal_batch'],
        invoices:['accounting_upsert'],bills:['accounting_upsert'],payments:['accounting_upsert'],
        bankAccounts:['accounting_upsert'],taxRates:['accounting_upsert'],
        recurringTransactions:['accounting_upsert'],auditLog:['accounting_upsert']
      };
      for(const item of pendingOutbox){
        const op=item.op||{};
        if(!(typeMap[store]||[]).includes(op.type))continue;
        if(op.type==='accounting_upsert'){
          const tableMap={accounts:'chart_of_accounts',invoices:'invoices',bills:'bills',payments:'payments',
            bankAccounts:'bank_accounts',taxRates:'tax_rates',recurringTransactions:'recurring_transactions',auditLog:'audit_log'};
          if(op.table!==tableMap[store])continue;
        }
        if(op.record?.id)ids.add(op.record.id);
        if(op.id)ids.add(op.id);
        if(op.product_id&&store==='products')ids.add(op.product_id);
        if(op.sale_id&&store==='sales')ids.add(op.sale_id);
        if(op.entry?.id&&store==='journalEntries')ids.add(op.entry.id);
        if(Array.isArray(op.records))for(const x of op.records)if(x?.id)ids.add(x.id);
        if(Array.isArray(op.lines)&&store==='journalLines')for(const x of op.lines)if(x?.id)ids.add(x.id);
      }
      return ids;
    };
    const mergeKeepLocal=(serverRows,localRows,store)=>{
      const sm=new Map((serverRows||[]).map(x=>[x.id,{...x,_serverConfirmed:true}]));
      for(const x of (localRows||[])){
        // Only an operation still present in the durable outbox may override
        // the server snapshot. A stale IndexedDB row is never treated as truth.
        if(pendingIdsFor(store).has(x.id)&&!sm.has(x.id))sm.set(x.id,{...x,_serverConfirmed:false});
      }
      return [...sm.values()];
    };
    state.products=mergeKeepLocal(products,state.products,'products');state.sales=mergeKeepLocal(sales,state.sales,'sales');state.expenses=mergeKeepLocal(expenses,state.expenses,'expenses');
    // Memory/customers failing to load should never block the rest of the
    // app — fall back to whatever's cached locally rather than throwing
    // the whole sync.
    if(!mErr)state.memory=mergeKeepLocal(memory,state.memory,'memory');
    else console.warn('[Sheri memory] server refresh failed, using local cache',mErr);
    if(!cErr)state.customers=mergeKeepLocal(customers,state.customers,'customers');
    else console.warn('[Sheri customers] server refresh failed, using local cache',cErr);
    if(!supErr)state.suppliers=mergeKeepLocal(suppliers,state.suppliers,'suppliers');
    else console.warn('[Sheri suppliers] server refresh failed, using local cache',supErr);
    if(!purErr)state.purchases=mergeKeepLocal(purchases,state.purchases,'purchases');
    else console.warn('[Sheri purchases] server refresh failed, using local cache',purErr);
    try{
      const {data:serverBatches,error:batchError}=await sb.rpc('shericeri_list_merchant_product_batches',{p_merchant_id:mId});
      if(!batchError&&Array.isArray(serverBatches)){
        const pendingBatchProducts=new Set();
        for(const item of pendingOutbox){
          const op=item.op||{};
          if(op.type==='purchase_upsert'&&op.record?.product_id)pendingBatchProducts.add(op.record.product_id);
          if(op.type==='inventory_adjustment'&&op.product_id)pendingBatchProducts.add(op.product_id);
          if(op.type==='sale_cart_upsert')for(const row of (op.records||op.sales||[]))if(row?.product_id)pendingBatchProducts.add(row.product_id);
        }
        const batchMap=new Map(serverBatches.filter(b=>!pendingBatchProducts.has(b.product_id)).map(b=>[b.id,{...b,_serverConfirmed:true}]));
        for(const b of (state.productBatches||[]))if(pendingBatchProducts.has(b.product_id))batchMap.set(b.id,{...b,_serverConfirmed:false});
        state.productBatches=[...batchMap.values()];
      }else if(batchError)console.warn('[Sheri batches] server refresh failed; cached batch ledger retained',batchError);
    }catch(batchLoadError){console.warn('[Sheri batches] batch refresh failed; cached batch ledger retained',batchLoadError)}
    if(!cashErr)state.cashEntries=mergeKeepLocal(cashEntries,state.cashEntries,'cashEntries');
    else console.warn('[Sheri cash] server refresh failed, using local cache',cashErr);
    if(!budErr)state.budgets=mergeKeepLocal(budgets,state.budgets,'budgets');
    else console.warn('[Sheri budgets] server refresh failed, using local cache',budErr);
    await sheriSaveSnapshot();
    try{
      const q=await Promise.all([
        sheriFetchAllRows(()=>sb.from('chart_of_accounts').select('*').eq('merchant_id',mId).order('code').order('id')),
        sheriFetchAllRows(()=>sb.from('journal_entries').select('*').eq('merchant_id',mId).order('created_at').order('id')),
        sheriFetchAllRows(()=>sb.from('journal_lines').select('*').eq('merchant_id',mId).order('created_at').order('id')),
        sheriFetchAllRows(()=>sb.from('invoices').select('*').eq('merchant_id',mId).order('created_at').order('id')),
        sheriFetchAllRows(()=>sb.from('bills').select('*').eq('merchant_id',mId).order('created_at').order('id')),
        sheriFetchAllRows(()=>sb.from('payments').select('*').eq('merchant_id',mId).order('created_at').order('id')),
        sheriFetchAllRows(()=>sb.from('bank_accounts').select('*').eq('merchant_id',mId).order('name').order('id')),
        sheriFetchAllRows(()=>sb.from('tax_rates').select('*').eq('merchant_id',mId).order('name').order('id')),
        sheriFetchAllRows(()=>sb.from('recurring_transactions').select('*').eq('merchant_id',mId).order('created_at').order('id')),
        sb.from('accounting_settings').select('*').eq('merchant_id',mId).maybeSingle(),
        sb.from('audit_log').select('*').eq('merchant_id',mId).order('created_at',{ascending:false}).limit(100)
      ]);
      // Accounting is also local-first. A temporary empty/partial server response
      // must never erase an offline journal, invoice, bill, payment, or bank snapshot
      // that is still pending synchronization.
      const accountingMerges=[
        ['accounts',q[0].data,q[0].error],['journalEntries',q[1].data,q[1].error],['journalLines',q[2].data,q[2].error],
        ['invoices',q[3].data,q[3].error],['bills',q[4].data,q[4].error],['payments',q[5].data,q[5].error],
        ['bankAccounts',q[6].data,q[6].error],['taxRates',q[7].data,q[7].error],['recurringTransactions',q[8].data,q[8].error],
        ['auditLog',q[10].data,q[10].error]
      ];
      const accountingErrors=accountingMerges.filter(([,rows,error])=>!!error).map(([key,rows,error])=>key+': '+(error.message||String(error)));
      if(q[9].error)accountingErrors.push('accounting settings: '+(q[9].error.message||String(q[9].error)));
      sheriAccountingRefreshError=accountingErrors.length?accountingErrors.join('; '):null;
      for(const [key,rows,error] of accountingMerges){
        if(!error)state[key]=mergeKeepLocal(rows,state[key],key);
      }
      if(!q[9].error){
        const localSetting=state.accountingSettings;
        const serverSetting=q[9].data;
        const pendingSettings=pendingOutbox.some(x=>x.op?.type==='accounting_settings_upsert');
        state.accountingSettings=pendingSettings?(localSetting||serverSetting||null):(serverSetting||null);
      }
      await sheriSaveAccountingSnapshot();
      accServerSnapshotAuthoritative=sheriCan('view_financial_reports')&&accountingMerges.every(([,rows,error])=>!error)&&!q[9].error;
       accServerSnapshotRefreshing=false;
    }catch(e){accServerSnapshotRefreshing=false;accServerSnapshotAuthoritative=false;sheriAccountingRefreshError=e?.message||String(e);console.warn('[Sheri accounting] server refresh failed; local accounting retained',e)}
    await sheriWithSyncBatch(async()=>{await accEnsureBase();await accEnsureOperationalLedger();});
    sheriAccountingBaseReady=true;
    sheriSetConnectivity('online',sheriAccountingRefreshError?'Business data refreshed; financial statements need a fresh ledger check':'Server data synced');
    return !sheriAccountingRefreshError;
  }catch(err){
    accServerSnapshotRefreshing=false;accServerSnapshotAuthoritative=false;
    sheriSetConnectivity('degraded','Using cached data — server refresh failed');
    if(!hadLocal&&!silent)alert(sheriLocalizedErrorMessage(err,'Could not load your data and no local copy is available yet. Check your connection and try again.','Impossible de charger vos données et aucune copie locale n’est disponible. Vérifiez votre connexion et réessayez.','Ntibyashobotse gupakira amakuru kandi nta kopi yabitswe kuri iki gikoresho iraboneka. Reba internet wongere ugerageze.','Imeshindwa kupakia data na hakuna nakala ya ndani inayopatikana. Kagua muunganisho kisha ujaribu tena.'));
    return false;
  }
}
function product(id){return state.products.find(p=>p.id===id)}
function activeProducts(){return state.products.filter(p=>!p.deleted)}
function customer(id){return state.customers.find(c=>c.id===id)}
function activeCustomers(){return state.customers.filter(c=>!c.deleted)}
function customerStats(){
  // One pass over sales, keyed by customer_id — revenue, visit count, and
  // last purchase date per customer. Sales with no customer_id (the
  // majority, most likely — walk-in customers) are excluded entirely.
  const byId={};
  for(const s of state.sales){
    if(s.voided||!s.customer_id)continue;
    const row=byId[s.customer_id]||(byId[s.customer_id]={revenue:0,visits:0,lastPurchase:null});
    row.revenue+=s.qty*s.price;
    row.visits+=1;
    if(!row.lastPurchase||s.created_at>row.lastPurchase)row.lastPurchase=s.created_at;
  }
  return activeCustomers().map(c=>({
    id:c.id,name:c.name,phone:c.phone,
    revenue:byId[c.id]?.revenue||0,
    visits:byId[c.id]?.visits||0,
    lastPurchase:byId[c.id]?.lastPurchase||null,
  })).sort((a,b)=>b.revenue-a.revenue);
}
function topCustomers(n=5){return customerStats().filter(c=>c.revenue>0).slice(0,n)}
function repeatCustomerCount(){return customerStats().filter(c=>c.visits>1).length}
function revenue(){return state.sales.filter(x=>!x.voided).reduce((s,x)=>s+x.qty*x.price,0)}
function cogs(){return state.sales.filter(x=>!x.voided).reduce((s,x)=>s+x.qty*(x.cost??0),0)}
function totalExpenses(){return state.expenses.filter(x=>!x.deleted).reduce((s,x)=>s+Number(x.amount||0),0)}
function osAccountingProfitSnapshot(){
  if(!Array.isArray(state.accounts)||!state.accounts.length||!Array.isArray(state.journalEntries)||typeof accReportTotals!=='function'||typeof accStatementTotal!=='function')return null;
  const balances=accReportTotals(null,sheriLocalDateKey(new Date()));
  const salesRevenue=Number(balances['4000']||0)-Number(balances['4050']||0);
  const totalIncome=accStatementTotal('income',balances,'credit');
  const costOfSales=accStatementTotal('cogs',balances,'debit');
  const expenses=accStatementTotal('expense',balances,'debit');
  return {salesRevenue,totalIncome,costOfSales,expenses,grossProfit:salesRevenue-costOfSales,netProfit:totalIncome-costOfSales-expenses};
}
function profit(){const ledger=osAccountingProfitSnapshot();return ledger?ledger.netProfit:revenue()-cogs()-totalExpenses()}
function categoryBreakdown(){
  let map={};
  state.sales.filter(s=>!s.voided).forEach(s=>{const p=product(s.product_id);const cat=p?p.cat:(s.product_name_snapshot?'Other':null);if(!cat)return;map[cat]=map[cat]||{revenue:0,profit:0};map[cat].revenue+=s.qty*s.price;map[cat].profit+=s.qty*(s.price-(s.cost??0))});
  return Object.entries(map).map(([cat,v])=>({cat,...v})).sort((a,b)=>b.revenue-a.revenue);
}
function bestProducts(){
  return state.products.map(p=>{
    const ps=state.sales.filter(s=>!s.voided&&s.product_id===p.id);
    const rev=ps.reduce((x,s)=>x+s.qty*s.price,0);
    const prof=ps.reduce((x,s)=>x+s.qty*(s.price-(s.cost??0)),0);
    return {...p,rev,profit:prof};
  }).sort((a,b)=>b.rev-a.rev);
}

// ── Forecasting ──────────────────────────────────────────────────────────
// Deliberately simple, explainable heuristics — not a statistical/ML model.
// With the sales volumes a small merchant actually has (often a handful of
// transactions a day), a real trend/seasonality model would be noise
// dressed up as precision. Everything here is a plain average over a
// lookback window, and every function returns null rather than a guess
// when there isn't enough history to say anything real.
//
// Deliberately NOT built: a "cash runway" forecast. That needs a starting
// cash/bank balance, and nothing in this schema tracks one — inventing a
// number for it would be exactly the kind of fabricated-looking-precise
// output this whole build has been trying to avoid. What IS honestly
// computable from real data is whether daily profit is trending up or
// down, so that's what dailyProfitTrend() reports instead.

function sheriDaysAgo(days){return new Date(Date.now()-days*86400000).toISOString()}

function salesVelocity(productId,lookbackDays=14){
  const cutoff=sheriDaysAgo(lookbackDays);
  const recent=state.sales.filter(s=>s.product_id===productId&&s.created_at>=cutoff);
  if(!recent.length)return null;
  const totalQty=recent.reduce((sum,s)=>sum+s.qty,0);
  const earliest=recent.reduce((min,s)=>s.created_at<min?s.created_at:min,recent[0].created_at);
  // Use the actual span of the observed sales, not the full lookback window —
  // one sale on day 1 of a 14-day window is not "1/14th of a unit per day."
  const daysElapsed=Math.max(1,Math.min(lookbackDays,(Date.now()-new Date(earliest).getTime())/86400000));
  return totalQty/daysElapsed;
}

function daysUntilStockout(productId){
  const p=product(productId);
  if(!p)return null;
  const velocity=salesVelocity(productId);
  if(!velocity||velocity<=0)return null; // no recent sales — not forecastable, not "infinite"
  return p.stock/velocity;
}

// Products projected to run out within `withinDays`, soonest first. This is
// a velocity-based forecast, distinct from the existing static reorder-point
// check (stock<=reorder) — a product can be above its reorder point but
// still selling fast enough to run out soon, or below it but barely moving.
function restockForecast(withinDays=14){
  return activeProducts().map(p=>({
    id:p.id,name:p.name,stock:p.stock,
    daysUntilStockout:daysUntilStockout(p.id),
  })).filter(x=>x.daysUntilStockout!=null&&x.daysUntilStockout<=withinDays)
    .sort((a,b)=>a.daysUntilStockout-b.daysUntilStockout);
}

// Recent window vs the window before it — a plain week-over-week (or
// whatever windowDays is) comparison, not a projection into the future.
function revenueTrend(windowDays=7){
  const recentCutoff=sheriDaysAgo(windowDays),priorCutoff=sheriDaysAgo(windowDays*2);
  const recentRevenue=state.sales.filter(s=>!s.voided&&s.created_at>=recentCutoff).reduce((sum,s)=>sum+s.qty*s.price,0);
  const priorRevenue=state.sales.filter(s=>!s.voided&&s.created_at>=priorCutoff&&s.created_at<recentCutoff).reduce((sum,s)=>sum+s.qty*s.price,0);
  if(priorRevenue===0){
    if(recentRevenue===0)return{direction:'flat',changePct:null,recentRevenue,priorRevenue,windowDays};
    return{direction:'up',changePct:null,recentRevenue,priorRevenue,windowDays}; // no prior baseline to compute a % from
  }
  const changePct=((recentRevenue-priorRevenue)/priorRevenue)*100;
  const direction=changePct>5?'up':changePct<-5?'down':'flat';
  return{direction,changePct,recentRevenue,priorRevenue,windowDays};
}

// Same week-over-week comparison, but for profit rather than revenue — a
// business can have flat/rising revenue while profit erodes (rising costs,
// discounting), so this is deliberately a separate signal, not derived from
// revenueTrend().
function dailyProfitTrend(windowDays=7){
  const recentCutoff=sheriDaysAgo(windowDays),priorCutoff=sheriDaysAgo(windowDays*2);
  const profitInWindow=(from,to)=>{
    const salesRev=state.sales.filter(s=>!s.voided&&s.created_at>=from&&(!to||s.created_at<to))
      .reduce((sum,s)=>sum+s.qty*(s.price-(s.cost??0)),0);
    const exp=state.expenses.filter(e=>!e.deleted&&e.created_at>=from&&(!to||e.created_at<to))
      .reduce((sum,e)=>sum+e.amount,0);
    return salesRev-exp;
  };
  const recentProfit=profitInWindow(recentCutoff,null);
  const priorProfit=profitInWindow(priorCutoff,recentCutoff);
  const direction=recentProfit>priorProfit+1?'improving':recentProfit<priorProfit-1?'worsening':'flat';
  return{direction,recentProfit,priorProfit,windowDays};
}

// ── Navigation / render ──────────────────────────────────────────────────
let sheriViewHistory=[];let sheriCurrentView='dashboard';
function sheriEnsureViewBack(v){if(v==='dashboard')return;const view=document.getElementById(v),top=view?.querySelector('.top');if(!top||top.querySelector('.view-back'))return;const back=document.createElement('button');back.type='button';back.className='btn small secondary view-back';back.textContent='← Back';back.setAttribute('aria-label','Go back to previous page');back.onclick=sheriGoBack;top.insertBefore(back,top.firstChild);}
function sheriGoBack(){const previous=sheriViewHistory.pop()||'dashboard';show(previous,true);}
function show(v,fromBack=false){if(!document.getElementById(v))return;if(!fromBack&&sheriCurrentView&&sheriCurrentView!==v)sheriViewHistory.push(sheriCurrentView);document.querySelectorAll('.view').forEach(x=>x.classList.remove('active'));document.getElementById(v).classList.add('active');const commandViews=['customers','suppliersPurchases','expenses','reports','money','advisor','forecast','adjustments','businessInsight','actionCentre','payroll','contractors'];document.querySelectorAll('.nav button').forEach(b=>b.classList.toggle('active',b.dataset.view===v||(b.dataset.view==='businessOS'&&commandViews.includes(v))));if(v!=='businessOS'){const sn=document.getElementById('aibosCommandSubnav'),cb=document.querySelector('[data-nav-command-center=\"1\"]');sn?.classList.remove('open');cb?.setAttribute('aria-expanded','false')}sheriCurrentView=v;sheriEnsureViewBack(v);if(v==='settings')sheriRenderMigrationBackupPanel();if(!sheriWorkspaceRendered){if(!sheriDeferBackgroundRender())render();}if(v==='reports'){const drawLocalReports=()=>{if(sheriCurrentView!=='reports')return;try{renderReports()}catch(error){console.error('[AIBOSX offline reports]',error);sheriToast('Reports could not be refreshed from this device.','error')}};if(sheriIsActuallyOffline()&&state.merchant?.id){const merchantId=state.merchant.id;sheriLoadLocalSnapshot(merchantId).then(loaded=>{if(!loaded)throw new Error('No saved business snapshot is available on this device.');if(!Array.isArray(state.accounts)||!Array.isArray(state.journalEntries)||!Array.isArray(state.journalLines))throw new Error('The saved accounting snapshot is incomplete.');drawLocalReports()}).catch(error=>{console.warn('[AIBOSX offline reports] full local snapshot reload failed',error);drawLocalReports()})}else drawLocalReports()}if(v==='shericeri'){sheriRestoreTranscript();sheriObserveTranscript()}}
document.querySelectorAll('.nav button').forEach(b=>b.onclick=()=>show(b.dataset.view));

function sheriRecentActivitiesHtml(){
  const rows=[];
  for(const s of state.sales||[])if(!s.voided)rows.push({when:s.created_at,type:'Sale',title:s.product_name_snapshot||product(s.product_id)?.name||'Sale',amount:Number(s.qty||0)*Number(s.price||0)});
  for(const s of state.sales||[])if(s.voided)rows.push({when:s.voided_at||s.created_at,type:'Voided sale',title:(s.product_name_snapshot||product(s.product_id)?.name||'Sale')+' — '+(s.void_reason||'No reason recorded'),amount:0});
  for(const e of state.expenses||[])rows.push({when:e.deleted_at||e.created_at,type:e.deleted?'Voided expense':'Expense',title:(e.description||'Expense')+(e.deleted?' — '+(e.delete_reason||'Voided'):''),amount:e.deleted?0:-Number(e.amount||0)});
  for(const p of state.purchases||[])if(p.voided_at)rows.push({when:p.voided_at,type:'Voided purchase',title:(p.product_name_snapshot||product(p.product_id)?.name||'Purchase')+' — '+(p.void_reason||'Voided'),amount:0});else if(p.status!=='ordered')rows.push({when:p.purchased_at||p.created_at,type:'Purchase',title:p.product_name_snapshot||product(p.product_id)?.name||'Purchase',amount:-Number(p.total||Number(p.qty||0)*Number(p.unit_cost||0))});
  for(const c of state.cashEntries||[])rows.push({when:c.voided_at||c.occurred_at||c.created_at,type:c.voided_at?'Voided cash movement':c.kind==='income'?'Cash income':c.kind==='expense'?'Cash expense':'Cash transfer',title:(c.description||'Cash movement')+(c.voided_at?' — '+(c.void_reason||'Voided'):''),amount:c.voided_at?0:c.kind==='income'?Number(c.amount||0):c.kind==='expense'?-Number(c.amount||0):0});
  for(const p of state.payments||[])rows.push({when:p.payment_date||p.created_at,type:p.direction==='receipt'?'Customer receipt':'Payment',title:p.reference||p.source_type||'Payment',amount:p.direction==='receipt'?Number(p.amount||0):-Number(p.amount||0)});
  return rows.filter(x=>sheriDateInReportRange(x.when)).sort((a,b)=>String(b.when||'').localeCompare(String(a.when||''))).slice(0,7).map(x=>{const target=['Sale','Voided sale'].includes(x.type)?'sales':x.type==='Expense'?'expenses':x.type==='Purchase'?'businessOS':'money';return '<button type="button" class="row home-activity" onclick="show(&quot;'+target+'&quot;)"><span><b>'+esc(x.title)+'</b><span class="sub">'+esc(x.type)+' · '+esc(x.when?new Date(x.when).toLocaleString():'Time unavailable')+'</span></span><b>'+money(x.amount)+'</b></button>'}).join('')||'<div class="empty">No recent activity in this date range.</div>';
}
function sheriCan(permission){if(!session?.user||!state.merchant)return false;if(state.merchant.user_id===session.user.id)return true;if(state.currentMembership?.role==='admin')return true;if(['manage_team','manage_sales'].includes(permission)&&state.currentMembership?.role!=='manager')return false;return state.currentMembership?.permissions?.[permission]===true}
function sheriPermissionButton(permission,html){return sheriCan(permission)?html:''}
function sheriAiAccessScope(){
  const owner=state.merchant?.user_id===session?.user?.id||state.currentMembership?.role==='admin';
  return {owner,finance:owner||sheriCan('view_financial_reports')||sheriCan('manage_finance'),sales:owner||sheriCan('view_sales'),inventory:owner||sheriCan('view_inventory'),inventoryCosts:owner||sheriCan('view_inventory_costs')||sheriCan('view_financial_reports'),expenses:owner||sheriCan('view_expenses'),customers:owner||sheriCan('view_customers'),suppliers:owner||sheriCan('view_suppliers'),audit:owner||sheriCan('view_audit_log'),team:owner||sheriCan('manage_team')};
}
function sheriAiSystemSnapshot(calendar){
  const a=sheriAiAccessScope();
  const products=a.inventory?(state.products||[]).map(p=>{if(a.inventoryCosts)return p;const {cost,...safe}=p;return safe;}):[];
  const sales=a.sales?(state.sales||[]).map(s=>{if(a.finance)return s;const {cost,...safe}=s;return safe;}):[];
  return {merchant:state.merchant?{id:state.merchant.id,accountId:state.merchant.shericeri_id||state.merchant.id,shericeri_id:state.merchant.shericeri_id||null,name:state.merchant.name,category:state.merchant.category,country:state.merchant.country,currency:state.merchant.currency,fiscal_year:a.finance?state.merchant.fiscal_year:null,tin:a.finance?state.merchant.tin:null}:null,products,sales,expenses:a.expenses?state.expenses:[],customers:a.customers?state.customers:[],suppliers:a.suppliers?state.suppliers:[],purchases:a.suppliers?state.purchases:[],cashEntries:a.finance?state.cashEntries:[],budgets:a.finance?state.budgets:[],chartOfAccounts:a.finance?state.accounts:[],journalEntries:a.finance?state.journalEntries:[],journalLines:a.finance?state.journalLines:[],invoices:a.finance?state.invoices:[],bills:a.finance?state.bills:[],payments:a.finance?state.payments:[],bankAccounts:a.finance?state.bankAccounts:[],taxRates:a.finance?state.taxRates:[],recurringTransactions:a.finance?state.recurringTransactions:[],accountingSettings:a.finance?state.accountingSettings:null,auditLog:a.audit?state.auditLog:[],teamMembers:a.team?(state.teamMembers||[]):[],calendar:(calendar||[]).filter(x=>x.type==='product_expiry'?a.inventory:a.finance),productImages:a.inventory?(state.products||[]).filter(p=>p.image_url).map(p=>({product_id:p.id,name:p.name,image_url:p.image_url})):[],settings:{merchant:a.finance?state.merchant:{name:state.merchant?.name,currency:state.merchant?.currency},accounting:a.finance?state.accountingSettings:null},appNavigation:['Dashboard','Record Sale','Records','AIBOS Command Center','AI Advisor','Shericeri','Settings','Inventory','Expenses','Customers','Suppliers','Purchases','Financial Reports'],formulas:a.finance?{revenue:'sum(quantity × selling price)',cogs:'sum(quantity × unit cost)',grossProfit:'revenue − cost of goods sold',netProfit:'gross profit − operating expenses'}:null};
}

// Accounting setup is performed by loadAll(), never as a side effect of drawing the UI.
let sheriAccountingBaseReady=false;
// The workspace is built after authentication/data hydration. Navigation only switches views;
// explicit mutations and server refreshes call render() when the underlying data changes.
let sheriWorkspaceRendered=false;
function render(){
  if(!state.merchant)return;
  sheriWorkspaceRendered=true;
  if(typeof loadTeamMembers==='function')loadTeamMembers();
  if(typeof renderTeamAuditTrail==='function')renderTeamAuditTrail();
  document.getElementById('merchantName').textContent=state.merchant.name;
  document.querySelectorAll('[data-currency-label]').forEach(el=>el.textContent=merchantCurrency());
  document.getElementById('today').textContent=new Date().toLocaleDateString('en-RW',{weekday:'long',year:'numeric',month:'long',day:'numeric'});
  let low=activeProducts().filter(p=>p.stock<=p.reorder).length;
  const todayKey=new Date().toISOString().slice(0,10),expiryAlerts=activeProducts().filter(p=>p.expiry_date).map(p=>({p,days:Math.ceil((new Date(p.expiry_date+'T00:00:00')-new Date(todayKey+'T00:00:00'))/86400000)})).filter(x=>x.days<=30).sort((a,b)=>a.days-b.days);
  document.getElementById('metrics').innerHTML=[
    ['Total revenue',money(revenue()),'','sales','Open sales history'],
    ['Estimated profit',money(profit()),profit()>=0?'good':'bad','reports','Open financial reports'],
    ['Transactions',state.sales.filter(s=>!s.voided).length,'','sales','Open transactions'],
    ['Low-stock items',low,low?'warn':'good','inventory','Open inventory']
  ].map(x=>`<button type="button" class="card metric-card" onclick="show('${x[3]}')" aria-label="${x[4]}"><div class="label">${x[0]}</div><div class="metric ${x[2]}">${x[1]}</div><div class="sub" aria-hidden="true">View details →</div></button>`).join('');
  document.getElementById('recent').innerHTML=sheriRecentActivitiesHtml();
  let lowNames=activeProducts().filter(p=>p.stock<=p.reorder).map(p=>esc(p.name));
  let best=bestProducts()[0];
  document.getElementById('priorities').innerHTML=[
    low?`<div>📦 <b>${sheriLocalized('Restock','Réapprovisionnement','Kongera ibicuruzwa')}:</b> ${lowNames.slice(0,3).join(', ')}${low>3?'…':''}</div>`:`<div>✅ ${sheriLocalized('Stock levels look healthy.','Les niveaux de stock sont corrects.','Ibicuruzwa biri mu bubiko birahagije.')}</div>`,
    expiryAlerts.length?`<div>⏳ <b>${sheriLocalized('Expiry attention','Attention aux dates d’expiration','Ibyegereje kurangiza igihe')}:</b> ${expiryAlerts.slice(0,5).map(x=>esc(x.p.name)+' — '+(x.days<0?sheriLocalized('expired '+Math.abs(x.days)+' day(s) ago','expiré depuis '+Math.abs(x.days)+' jour(s)','cyarengeje igiheho iminsi '+Math.abs(x.days)):x.days===0?sheriLocalized('expires today','expire aujourd’hui','kirarangira uyu munsi'):sheriLocalized('expires in '+x.days+' day(s)','expire dans '+x.days+' jour(s)','kizarangira mu minsi '+x.days))).join('; ')}${expiryAlerts.length>5?'…':''}</div>`:'',
    (best&&best.rev>0)?`<div>🔥 <b>${sheriLocalized('Best revenue product','Meilleur chiffre d’affaires produit','Igicuruzwa cyinjije amafaranga menshi')}:</b> ${esc(best.name)}</div>`:'',
    profit()>=0?`<div>💰 <b>${sheriLocalized('Estimated profit','Bénéfice estimé','Inyungu igereranijwe')}:</b> ${money(profit())}</div>`:`<div>⚠️ <b>${sheriLocalized('Estimated loss','Perte estimée','Igihombo kigereranijwe')}:</b> ${money(Math.abs(profit()))}</div>`
  ].filter(Boolean).join('');
  fillSelects();renderSales();renderInventory();renderExpenses();renderCustomers();renderForecast();
  renderBusinessOS();
  renderShericeriActionCentre();
  if(sheriAccountingBaseReady){renderMoney();renderReports();}
  document.getElementById('setName').value=state.merchant.name;
  document.getElementById('setCat').value=state.merchant.category;
  const tinEl=document.getElementById('setTin');if(tinEl)tinEl.value=state.merchant.tin||'';
  populateFiscalYear('setFiscalYear',state.merchant.fiscal_year);populateCountrySelect('setCountry',state.merchant.country||'RW');populateCurrencySelect('setCurrency',state.merchant.currency||'RWF');
  const codeEl=document.getElementById('setMerchantCode');
  if(codeEl)codeEl.textContent=state.merchant.shericeri_id||'(assigned when your business profile is synced)';
}
function fillSelects(){
  const saleSelect=document.getElementById('saleProduct');
  const previouslySelectedProduct=saleSelect?.value||'';
  const products=activeProducts().slice().sort((a,b)=>Number(!!b.favorite)-Number(!!a.favorite)||a.name.localeCompare(b.name));
  saleSelect.innerHTML=products.map(p=>`<option value="${p.id}">${p.favorite?'★ ':''}${esc(p.name)} (stock ${p.stock})</option>`).join('');
  // Re-rendering the app must not silently reset the in-progress POS selection.
  if(previouslySelectedProduct&&products.some(p=>String(p.id)===String(previouslySelectedProduct)))saleSelect.value=previouslySelectedProduct;
  const p=product(saleSelect.value);
  if(p)document.getElementById('salePrice').value=p.sell;
  const custSel=document.getElementById('saleCustomer');
  if(custSel)custSel.innerHTML='<option value="">— Anonymous —</option>'+activeCustomers().map(c=>`<option value="${c.id}">${esc(c.name)}</option>`).join('');
}
document.getElementById('saleProduct').addEventListener('change',event=>{
  // Keep product selection local to the Sell form; never let it bubble into
  // unrelated app-level navigation or delegated view handlers.
  event.stopPropagation();
  const select=event.currentTarget,selectedId=select.value,p=product(selectedId);
  document.getElementById('salePrice').value=p?p.sell:'';
  window.__aibosPosSelectedProductId=selectedId;
});
if(document.getElementById('osPurchaseProduct'))document.getElementById('osPurchaseProduct').onchange=()=>{const p=product(document.getElementById('osPurchaseProduct').value);document.getElementById('osPurchaseCost').value=p?p.cost:''}

// ── Sales ────────────────────────────────────────────────────────────────
let saleCart=[];
function addSaleToCart(){
  const id=document.getElementById('saleProduct').value,qty=Number(document.getElementById('saleQty').value),price=Number(document.getElementById('salePrice').value),p=product(id);
  if(p?.deleted){sheriToast('This product is inactive. Reactivate it before adding it to a sale.','error');return}
  if(!p||!Number.isInteger(qty)||qty<1||!Number.isFinite(price)||price<0){sheriToast('Choose a product and enter a valid quantity and price.','error');return}
  const already=saleCart.filter(x=>x.productId===id).reduce((n,x)=>n+x.qty,0);if(already+qty>p.stock){sheriToast('Cart quantity exceeds available stock for '+p.name+'.','error');return}
  const existing=saleCart.find(x=>x.productId===id&&Number(x.price)===price);if(existing)existing.qty+=qty;else saleCart.push({productId:id,qty,price});renderSaleCart();sheriToast(p.name+' added to cart.');
}
function focusSaleProduct(){const select=document.getElementById('saleProduct');if(select){select.focus();select.scrollIntoView({behavior:'smooth',block:'center'});}sheriToast(sheriLocalized('Choose another product, then tap Add to cart.','Choisissez un autre produit, puis appuyez sur Ajouter au panier.','Hitamo ikindi gicuruzwa, hanyuma ukande Shyira mu byo ngiye kugurisha.'));}
function removeSaleCartItem(i){saleCart.splice(i,1);renderSaleCart()}
function clearSaleCart(){saleCart=[];renderSaleCart()}
function renderSaleCart(){
  const host=document.getElementById('saleCartHost');if(!host)return;if(!saleCart.length){host.innerHTML='<div class="empty">Add products to begin.</div>';return}
  const total=saleCart.reduce((n,x)=>n+x.qty*x.price,0);
  host.innerHTML='<div style="overflow-x:auto"><table class="table" style="min-width:520px"><tr><th>Product</th><th>Qty</th><th>Unit price</th><th>Total</th><th></th></tr>'+saleCart.map((x,i)=>{const p=product(x.productId);return '<tr><td>'+esc(p?.name||'Unavailable product')+'</td><td>'+x.qty+'</td><td>'+money(x.price)+'</td><td>'+money(x.qty*x.price)+'</td><td><button class="btn small danger" onclick="removeSaleCartItem('+i+')">Remove</button></td></tr>'}).join('')+'</table></div><div class="row"><b>Cart total</b><b>'+money(total)+'</b></div>';
}
function printLastReceipt(){
  const r=window.__lastReceipt;
  if(!r?.items?.length){sheriToast(sheriDocumentText('No completed receipt is available yet.','Aucun reçu finalisé n’est disponible.','Nta nyemezabuguzi yuzuye iraboneka.','Hakuna risiti ya mauzo iliyokamilika.'),'warning');return;}
  const locale=sheriDocumentLocale();
  const rows=r.items.map(x=>'<tr><td>'+esc(x.name)+'</td><td>'+x.qty+'</td><td>'+sheriDocumentMoney(x.price)+'</td><td>'+sheriDocumentMoney(x.qty*x.price)+'</td></tr>').join('');
  const label=(en,fr,rw,sw)=>esc(sheriDocumentPdfText(sheriDocumentText(en,fr,rw,sw)));
  const html='<!doctype html><html lang="'+esc(locale)+'"><head><meta charset="utf-8"><title>'+label('Receipt','Reçu','Inyemezabuguzi','Risiti')+' '+esc(r.invoice)+'</title><meta name="viewport" content="width=device-width,initial-scale=1"><style>body{font:14px Arial;padding:18px;color:#111}h2,p{text-align:center;margin:5px}table{width:100%;border-collapse:collapse;margin-top:18px}td,th{padding:7px 3px;border-bottom:1px solid #ddd;text-align:left;font-size:12px}.total{text-align:right;font-weight:bold;margin-top:16px}</style></head><body><h2>'+esc(r.business)+'</h2><p>'+label('Sales receipt','Reçu de vente','Inyemezabuguzi y’igurisha','Risiti ya mauzo')+'</p><p>'+esc(r.invoice)+'</p><p>'+esc(sheriDocumentReceiptDateTime(r.createdAt))+'</p><table><tr><th>'+label('Product','Produit','Igicuruzwa','Bidhaa')+'</th><th>'+label('Qty','Qté','Umubare','Idadi')+'</th><th>'+label('Price','Prix','Igiciro','Bei')+'</th><th>'+label('Total','Total','Igiteranyo','Jumla')+'</th></tr>'+rows+'</table><div class="total">'+label('Total','Total','Igiteranyo','Jumla')+': '+sheriDocumentMoney(r.total)+'</div><p style="margin-top:24px">'+label('Thank you for your business','Merci pour votre confiance','Murakoze gukorana natwe','Asante kwa kufanya biashara nasi')+'</p></body></html>';
  sheriOpenDocumentViewer(new Blob([html],{type:'text/html'}),'receipt-'+String(r.invoice||'sale')+'.html');
}

async function recordSale(){
  if(!sheriCan('create_sale'))return sheriToast('You do not have permission to record sales.','error');
  const custId=document.getElementById('saleCustomer').value||null,items=saleCart.length?saleCart:[{productId:document.getElementById('saleProduct').value,qty:Number(document.getElementById('saleQty').value),price:Number(document.getElementById('salePrice').value)}],checked=[];
  for(const item of items){const p=product(item.productId);if(p?.deleted)return sheriToast('A product in this sale is inactive. Remove it or reactivate the product before recording the sale.','error');if(!p||!Number.isInteger(item.qty)||item.qty<1||!Number.isFinite(item.price)||item.price<0)return sheriToast('Check each product, quantity and selling price.','error');const used=checked.filter(x=>x.productId===p.id).reduce((n,x)=>n+x.qty,0);if(used+item.qty>p.stock)return sheriToast('Not enough stock for '+p.name+'.','error');checked.push({...item,product:p})}
  const saleProductIds=[...new Set(checked.map(x=>x.product.id))];
  if(navigator.onLine&&sb?.rpc&&state.merchant){
    try{
      const pending=await sheriGetAll('outbox'),pendingProducts=new Set();
      for(const item of pending){
        const op=item.op||{};
        if(op.type==='purchase_upsert'&&op.record?.product_id)pendingProducts.add(op.record.product_id);
        if(op.type==='inventory_adjustment'&&op.product_id)pendingProducts.add(op.product_id);
        if(op.type==='sale_cart_upsert')for(const row of (op.records||op.sales||[]))if(row?.product_id)pendingProducts.add(row.product_id);
      }
      const {data:serverBatches,error:batchError}=await sb.rpc('shericeri_list_merchant_product_batches',{p_merchant_id:state.merchant.id});
      if(!batchError&&Array.isArray(serverBatches)){
        const map=new Map(serverBatches.filter(b=>!pendingProducts.has(b.product_id)).map(b=>[b.id,{...b,_serverConfirmed:true}]));
        for(const b of (state.productBatches||[]))if(pendingProducts.has(b.product_id))map.set(b.id,{...b,_serverConfirmed:false});
        state.productBatches=[...map.values()];
        await sheriBulkPut('batches',state.productBatches.map(b=>({key:b.id,merchant_id:state.merchant.id,record:{...b}})));
      }
    }catch(batchRefreshError){console.warn('[Sheri batches] pre-sale batch refresh failed; using local cache',batchRefreshError)}
  }
  const today=sheriBatchLocalTodayKey();
  for(const productId of saleProductIds){
    const rows=(state.productBatches||[]).filter(b=>b.product_id===productId);
    if(!rows.length){
      const currentProduct=product(productId);
      if(Number(currentProduct?.stock||0)>0)return sheriToast(sheriDocumentText(
        'Batch details are not available for this product. Reconnect and refresh inventory before selling; no stock was changed.',
        'Les détails des lots ne sont pas disponibles pour ce produit. Reconnectez-vous et actualisez le stock avant la vente ; aucun stock n’a été modifié.',
        'Ibisobanuro by’icyiciro cy’iki gicuruzwa ntibiboneka. Ongera uhuze na interineti kandi uvugurure ububiko mbere yo kugurisha; nta bubiko bwahinduwe.',
        'Maelezo ya kundi la bidhaa hii hayapatikani. Unganisha tena na uonyeshe upya hesabu kabla ya kuuza; hakuna hisa iliyobadilishwa.'
      ),'warning');
      continue;
    }
    const available=rows.filter(b=>Number(b.quantity_remaining||0)>0&&(!b.expiry_date||String(b.expiry_date)>=today))
      .reduce((sum,b)=>sum+Number(b.quantity_remaining||0),0);
    const required=checked.filter(x=>x.product.id===productId).reduce((sum,x)=>sum+x.qty,0);
    if(available<required)return sheriToast('This sale exceeds unexpired batch stock for '+(product(productId)?.name||'this product')+'. Expired stock cannot be sold.','error');
  }
  const total=checked.reduce((n,x)=>n+x.qty*x.price,0),transactionId=sheriUuid(),createdAt=sheriNow(),invoice='INV-'+String(state.merchant.shericeri_id||'AIBOS')+'-'+Date.now();
  if(!confirm(sheriLocalized('Confirm sale?','Confirmer la vente ?','Wemeza iri gurisha?','Thibitisha mauzo?')+'\n'+checked.map(x=>x.qty+' × '+x.product.name+' — '+money(x.qty*x.price)).join('\\n')+'\\nTotal: '+money(total)))return;
  const rows=checked.map(x=>({id:sheriUuid(),merchant_id:state.merchant.id,transaction_id:transactionId,invoice_number:invoice,product_id:x.product.id,product_name_snapshot:x.product.name,customer_id:custId,qty:x.qty,price:x.price,cost:x.product.cost,created_at:createdAt,created_by:session?.user?.id||null,created_by_name:sheriCurrentActor()}));
  checked.forEach(x=>{x.product.stock-=x.qty});state.sales.push(...rows);window.__lastReceipt={business:state.merchant.name,invoice,createdAt,total,items:checked.map(x=>({name:x.product.name,qty:x.qty,price:x.price}))};
  const pb=document.getElementById('printReceiptBtn');if(pb)pb.disabled=false;saleCart=[];renderSaleCart();render();sheriToast(sheriLocalized('Sale captured. Saving securely…','Vente enregistrée. Enregistrement sécurisé…','Igurisha ryafashwe. Turibika neza…'),'warning');
  const stockChecks=[...new Map(checked.map(x=>[x.product.id,x.product])).values()].map(p=>{
    const qty=checked.filter(x=>x.product.id===p.id).reduce((n,x)=>n+x.qty,0);
    return {product_id:p.id,expected_server_stock:Number(p.stock||0)+qty,local_stock:Number(p.stock||0),qty};
  });
  try{await sheriSaveSnapshot();if(creditLedger){const localEntry=state.journalEntries.find(e=>e.source_type==='sale_credit_local'&&e.source_id===transactionId);if(localEntry){await sheriPut('journalEntries',localEntry.id,{merchant_id:state.merchant.id,record:{...localEntry}});for(const line of state.journalLines.filter(l=>l.journal_entry_id===localEntry.id))await sheriPut('journalLines',line.id,{merchant_id:state.merchant.id,record:{...line}});}}await sheriQueue({type:'sale_cart_upsert',records:rows,stockChecks});sheriToast(sheriLocalized('Sale saved. Syncing to your account…','Vente enregistrée. Synchronisation avec votre compte…','Igurisha ribitswe. Turimo kurihuza na konti yawe…'));if(navigator.onLine)Promise.resolve().then(()=>sheriSyncOutbox()).catch(e=>console.warn('[AIBOS] background sync',e));}
  catch(err){console.error('[AIBOS] sale persistence failed',err);sheriToast(sheriLocalized('Sale is visible on this device, but saving or sync needs attention. Check Pending Sync.','La vente est visible sur cet appareil, mais son enregistrement ou sa synchronisation nécessite une vérification.','Igurisha riragaragara kuri iki gikoresho, ariko kubika cyangwa kohereza amakuru biracyasaba kugenzurwa.'),'error');}
}
async function voidSale(id){
  if(!sheriCan('manage_sales'))return sheriToast('Only an Owner, Admin or authorized Manager can void sales.','error');
  const selected=state.sales.find(x=>x.id===id);if(!selected)return;
  const transactionId=selected.transaction_id||null;
  const rows=transactionId?state.sales.filter(x=>x.transaction_id===transactionId):[selected];
  const invoice=selected.invoice_number||'';
  if(invoice&&navigator.onLine){
    try{
      const {data:linkedInvoice,error:invoiceError}=await sb.from('invoices').select('id,status').eq('merchant_id',state.merchant.id).eq('invoice_number',invoice).maybeSingle();
      if(invoiceError)throw invoiceError;
      if(linkedInvoice){
        const {count,error:paymentError}=await sb.from('payments').select('id',{count:'exact',head:true}).eq('merchant_id',state.merchant.id).eq('source_type','invoice').eq('source_id',linkedInvoice.id);
        if(paymentError)throw paymentError;
        if(linkedInvoice.status!=='void'||Number(count||0)>0){
          return sheriToast('This sale is linked to an accounting invoice. Void or credit the invoice and process any payment refund first.','error');
        }
      }
    }catch(error){
      console.warn('[AIBOS] Could not verify linked invoice before void:',error);
      return sheriToast('Could not verify the linked invoice and payments. No changes were made.','error');
    }
  }
  const total=rows.reduce((n,x)=>n+Number(x.qty||0)*Number(x.price||0),0);
  const reason=prompt('Enter the reason for voiding this sale (required):');
  if(!reason||reason.trim().length<3)return sheriToast('A clear void reason is required.','error');
  const confirmText='Void '+(invoice?'entire invoice '+invoice:'this sale')+'?\\n'+rows.map(x=>(x.qty||0)+' × '+(x.product_name_snapshot||product(x.product_id)?.name||'Product')+' — '+money((x.qty||0)*(x.price||0))).join('\\n')+'\\nTotal: '+money(total)+'\\nReason: '+reason.trim();
  if(!confirm(confirmText))return;
  const auditId=sheriUuid(),saleIds=rows.map(x=>x.id);
  const auditRow={id:auditId,merchant_id:state.merchant.id,actor_user_id:session?.user?.id||null,action:'void',entity_type:'sale',entity_id:id,reason:reason.trim(),details:{actor_name:state.merchant?.user_id===session?.user?.id?'Owner':state.currentMembership?.full_name||session?.user?.email||'Staff',reason:reason.trim(),invoice_number:invoice||null,transaction_id:transactionId,amount:total,sale_ids:saleIds,line_count:rows.length},created_at:sheriNow()};
  state.auditLog.unshift(auditRow);
  await sheriPut('auditLog',auditId,{merchant_id:state.merchant.id,record:{...auditRow}});
  for(const row of rows){
    const p=product(row.product_id);if(p)p.stock=Number(p.stock||0)+Number(row.qty||0);
    // Keep the original sale in history. Voids are status changes, never deletions.
    const preserved={...row,voided:true,void_reason:reason.trim(),voided_at:sheriNow(),voided_by:session?.user?.id||null,stock_applied:false,_serverConfirmed:false};
    Object.assign(row,preserved);
    await sheriPut('sales',row.id,{merchant_id:state.merchant.id,record:{...preserved}});
  }
  for(const entry of state.journalEntries||[]){
    if(saleIds.includes(entry.source_id)&&['sale','sale_cogs'].includes(entry.source_type)&&!entry.voided){
      entry.voided=true;entry.void_reason=reason.trim();entry.voided_at=sheriNow();entry.voided_by=session?.user?.id||null;
      await sheriPut('journalEntries',entry.id,{merchant_id:state.merchant.id,record:{...entry}});
    }
  }
  await sheriSaveSnapshot();await sheriSaveAccountingSnapshot();
  await sheriQueue({type:'sale_void',id,merchant_id:state.merchant.id,reason:reason.trim(),audit_id:auditId,transaction_id:transactionId});
  if(navigator.onLine)await sheriSyncOutbox();
  render();sheriToast((invoice?'Invoice '+invoice:'Sale')+' voided with stock and accounting reversal recorded.');
}

const sheriSearchValues={};
function sheriSearchControl(key,target,placeholder,values){
  const listId=key+'Suggestions',value=esc(sheriSearchValues[key]||''),options=[...new Set((values||[]).filter(Boolean).map(String))].slice(0,100);
  const markup='<input class="sheri-search" type="search" aria-label="'+esc(placeholder)+'" placeholder="'+esc(placeholder)+'" value="'+value+'" list="'+listId+'" data-target="'+target+'" data-search-key="'+key+'" oninput="sheriSearchTable(this)"><datalist id="'+listId+'">'+options.map(x=>'<option value="'+esc(x)+'"></option>').join('')+'</datalist>';
  setTimeout(()=>{const input=document.querySelector('[data-search-key="'+key+'"]');if(input)sheriSearchTable(input);},0);return markup;
}
function sheriSearchTable(input){
  const key=input.dataset.searchKey,target=document.getElementById(input.dataset.target),query=String(input.value||'').trim().toLowerCase();
  if(key)sheriSearchValues[key]=input.value;if(!target)return;
  target.querySelectorAll('tr').forEach((row,index)=>{row.style.display=index===0||!query||row.textContent.toLowerCase().includes(query)?'':'none';});
}
function sheriCurrentActor(){const member=state.currentMembership?.full_name||(state.teamMembers||[]).find(x=>x.user_id===session?.user?.id&&x.status==='active')?.full_name;if(member)return String(member).trim();const m=session?.user?.user_metadata||{};const n=[m.full_name,m.name,m.display_name,m.preferred_username,[m.first_name,m.last_name].filter(Boolean).join(' ')].map(x=>String(x||'').trim()).find(Boolean);if(n)return n;return state.merchant?.user_id===session?.user?.id?'Owner':'Staff';}
function sheriActorNameForId(id){if(!id)return 'System';if(id===session?.user?.id)return sheriCurrentActor();const m=(state.teamMembers||[]).find(x=>x.user_id===id||x.id===id);if(m?.full_name)return m.full_name;if(id===state.merchant?.user_id)return 'Owner';return 'Staff';}
function sheriRecordActor(row){if(!row)return 'Not recorded';if(row.created_by_name)return row.created_by_name;if(row.actor_name)return row.actor_name;if(row.details?.actor_name)return row.details.actor_name;const id=row.created_by||row.created_by_user_id||row.actor_user_id||row.user_id||row.deleted_by;if(id)return sheriActorNameForId(id);return row.created_at?'Not recorded':'—';}
function printSaleTransaction(transactionId){const rows=state.sales.filter(x=>(x.transaction_id||x.id)===transactionId);if(!rows.length)return sheriToast('Sale receipt not found.','warning');const first=rows[0],receipt={business:state.merchant?.name||'Business',invoice:first.invoice_number||transactionId,createdAt:first.created_at,total:rows.reduce((n,x)=>n+Number(x.qty||0)*Number(x.price||0),0),items:rows.map(x=>({name:x.product_name_snapshot||product(x.product_id)?.name||'Product',qty:x.qty,price:x.price}))};const previous=window.__lastReceipt;window.__lastReceipt=receipt;printLastReceipt();window.__lastReceipt=previous;}
function accInvoiceProductChanged(){const id=document.getElementById('accInvoiceProduct')?.value,p=id?product(id):null;if(!p)return;document.getElementById('accInvoiceDesc').value=p.name;document.getElementById('accInvoicePrice').value=Number(p.sell||0);}
function accBillSupplierChanged(){const id=document.getElementById('accBillSupplier')?.value,s=(state.suppliers||[]).find(x=>x.id===id);const host=document.getElementById('accBillSupplierInfo');if(host)host.textContent=s?[s.phone,s.email,s.payment_terms].filter(Boolean).join(' · ')||'Supplier selected; no saved contact details.':'Select a supplier to view saved contact details.';if(typeof accBillPurchaseOptions==='function')accBillPurchaseOptions();}
function osPurchaseSupplierChanged(){const id=document.getElementById('osPurchaseSupplier')?.value,s=(state.suppliers||[]).find(x=>x.id===id);const host=document.getElementById('osPurchaseSupplierInfo');if(host)host.textContent=s?[s.phone,s.email,s.payment_terms].filter(Boolean).join(' · ')||'Supplier selected; no saved contact details.':'';}
async function editCustomer(id){if(!sheriCan('manage_team')||!sheriCan('manage_customers'))return sheriToast('You do not have permission to edit customers.','error');const c=customer(id);if(!c)return;const reason=prompt('Reason for editing this customer (required):');if(!reason||reason.trim().length<3)return sheriToast('A clear reason is required.','error');const name=prompt('Customer name:',c.name);if(name===null||!name.trim())return;const phone=prompt('Phone:',c.phone||'');if(phone===null)return;const credit=prompt('Credit limit:',String(c.credit_limit||0));if(credit===null||!Number.isFinite(Number(credit))||Number(credit)<0)return sheriToast('Enter a valid non-negative credit limit.','error');Object.assign(c,{name:name.trim(),phone:phone.trim()||null,credit_limit:Number(credit),updated_at:sheriNow(),updated_by:session?.user?.id||null,edit_reason:reason.trim()});await sheriPut('customers',id,{merchant_id:state.merchant.id,record:{...c}});await sheriQueue({type:'customer_upsert',record:{...c}});await accAudit('edit','customer',id,{reason:reason.trim(),name:c.name});if(navigator.onLine)await sheriSyncOutbox();render();}
async function editOSSupplier(id){if(!sheriCan('manage_team')||!sheriCan('manage_suppliers'))return sheriToast('You do not have permission to edit suppliers.','error');const x=(state.suppliers||[]).find(s=>s.id===id);if(!x)return;const reason=prompt('Reason for editing this supplier (required):');if(!reason||reason.trim().length<3)return sheriToast('A clear reason is required.','error');const name=prompt('Supplier name:',x.name);if(name===null||!name.trim())return;const phone=prompt('Phone:',x.phone||'');if(phone===null)return;const email=prompt('Email:',x.email||'');if(email===null)return;const terms=prompt('Payment terms:',x.payment_terms||'');if(terms===null)return;Object.assign(x,{name:name.trim(),phone:phone.trim()||null,email:email.trim()||null,payment_terms:terms.trim()||null,updated_at:sheriNow(),updated_by:session?.user?.id||null,edit_reason:reason.trim()});await sheriPut('suppliers',id,{merchant_id:state.merchant.id,record:{...x}});await sheriQueue({type:'supplier_upsert',record:{...x}});await accAudit('edit','supplier',id,{reason:reason.trim(),name:x.name});if(navigator.onLine)await sheriSyncOutbox();render();}
async function toggleOSSupplier(id){if(!sheriCan('manage_team')||!sheriCan('manage_suppliers'))return sheriToast('You do not have permission to change supplier status.','error');const x=(state.suppliers||[]).find(s=>s.id===id);if(!x)return;const action=x.deleted?'activate':'cancel',reason=prompt('Reason to '+action+' supplier '+x.name+' (required):');if(!reason||reason.trim().length<3)return sheriToast('A clear reason is required.','error');x.deleted=!x.deleted;x.status=x.deleted?'inactive':'active';x.updated_at=sheriNow();x.updated_by=session?.user?.id||null;x.status_reason=reason.trim();await sheriPut('suppliers',id,{merchant_id:state.merchant.id,record:{...x}});await sheriQueue({type:'supplier_upsert',record:{...x}});await accAudit(action,'supplier',id,{reason:reason.trim(),name:x.name});if(navigator.onLine)await sheriSyncOutbox();render();}
async function toggleProductStatus(id){
  if(!sheriCan('manage_team')||!sheriCan('manage_inventory'))return sheriToast('You do not have permission to change product status.','error');
  const p=state.products.find(x=>x.id===id);if(!p)return;
  const deactivating=!p.deleted,action=deactivating?'deactivate':'reactivate';
  const reason=prompt('Reason to '+action+' product '+p.name+' (required):');
  if(!reason||reason.trim().length<3)return sheriToast('A clear reason is required.','error');
  const stock=Number(p.stock||0),stockValue=stock*Number(p.cost||0);
  if(deactivating&&!confirm('Deactivate '+p.name+'?\n\nThis prevents new sales and purchases. It does NOT delete the product, remove stock, write off inventory or change its value.\\n\\nStock retained: '+stock+' units\\nInventory value retained: '+money(stockValue)+'\\n\\nReason: '+reason.trim()))return;
  p.deleted=deactivating;p.updated_at=sheriNow();p.updated_by=session?.user?.id||null;
  // Keep the reason in the audit log only; products.status_reason is not a database column.
  await sheriPut('products',id,{merchant_id:state.merchant.id,record:{...p}});
  await sheriQueue({type:'product_upsert',record:{...p}});
  await accAudit(action,'product',id,{reason:reason.trim(),name:p.name,stock_retained:stock,inventory_value_retained:stockValue});
  if(navigator.onLine)await sheriSyncOutbox();
  render();
  sheriToast(deactivating?'Product deactivated. Stock and inventory value are unchanged.':'Product reactivated. No stock movement or accounting entry was created.');
}
function renderSales(){
  const salesSearch=document.getElementById('salesSearchHost');if(salesSearch)salesSearch.innerHTML=sheriSearchControl('sales','salesTable','Search sales by product, customer, amount, date or user',[...state.products.map(p=>p.name),...state.customers.map(c=>c.name),...state.sales.map(sheriRecordActor)]);
  const rows=state.sales.filter(s=>sheriDateInReportRange(s.created_at)).slice().sort((a,b)=>String(b.created_at||'').localeCompare(String(a.created_at||'')));
  document.getElementById('salesTable').innerHTML=rows.length?`<table class="table"><tr><th>Time</th><th>Product</th><th>Customer</th><th>Qty</th><th>Revenue</th><th>User</th><th>Reason / actions</th></tr>${rows.map(s=>{const p=product(s.product_id),c=s.customer_id?customer(s.customer_id):null;return `<tr class="${s.voided?'voided-sale':''}"><td>${new Date(s.created_at).toLocaleString()}</td><td>${esc(p?p.name:(s.product_name_snapshot||'Deleted product'))}</td><td>${c?esc(c.name):'—'}</td><td>${s.qty}</td><td>${money(s.qty*s.price)}</td><td>${esc(sheriRecordActor(s))}</td><td>${s.voided?'<span class="pill">Voided</span><div class="sub">'+esc(s.void_reason||'No reason recorded')+'</div>':(sheriCan('manage_sales')?'<button class="btn small secondary" onclick="printSaleTransaction(&quot;'+(s.transaction_id||s.id)+'&quot;)">Print / Reprint</button> <button class="btn small danger" onclick="voidSale(&quot;'+s.id+'&quot;)">Void</button>':'<button class="btn small secondary" onclick="printSaleTransaction(&quot;'+(s.transaction_id||s.id)+'&quot;)">Print / Reprint</button>')}</td></tr>`}).join('')}</table>`:'<div class="empty">No sales in the selected date range.</div>';
}

// ── Products ─────────────────────────────────────────────────────────────
let pendingProductImage=null; // {dataUrl, mimeType, file}
function clearProductForm(){pName.value=pCost.value=pSell.value=pStock.value=pReorder.value=pBarcode.value=pExpiry.value='';pCat.value='Food & Grocery';editingProductId=null;document.getElementById('prodFormBtn').textContent='Save product';document.getElementById('prodCancelBtn').style.display='none';clearProductImage();document.getElementById('productVoiceStatus').textContent=''}
function clearProductImage(){pendingProductImage=null;document.getElementById('productImagePreview').style.display='none';document.getElementById('productImageThumb').src=''}
async function handleProductImage(input){
  const file=input.files[0];if(!file)return;
  if(!['image/jpeg','image/png','image/webp','image/gif'].includes(file.type)){alert('Please choose a JPG, PNG, WebP or GIF image.');input.value='';return}
  if(file.size>4*1024*1024){alert('Please choose an image under 4MB.');input.value='';return}
  const reader=new FileReader();
  reader.onload=async e=>{
    pendingProductImage={dataUrl:e.target.result,mimeType:file.type,file};
    document.getElementById('productImageThumb').src=e.target.result;
    document.getElementById('productImagePreview').style.display='block';
    const status=document.getElementById('productVoiceStatus');
    status.textContent='Reading photo…';
    if(advisorAvailable===false){status.textContent='Photo attached. (AI reading is offline — fill the form manually.)';return}
    try{
      const {data,error}=await sb.functions.invoke('quick-service',{body:{mode:'extract',image:e.target.result}});
      if(error||!data){status.textContent='Photo attached. Could not read details automatically — fill the form manually.';return}
      if(data.error){status.textContent=data.error;return}
      const f=data.fields||{};
      if(f.name)pName.value=f.name;
      if(f.category&&[...pCat.options].some(o=>o.value===f.category))pCat.value=f.category;
      if(f.cost!=null)pCost.value=f.cost;
      if(f.sell!=null)pSell.value=f.sell;
      if(f.stock!=null)pStock.value=f.stock;
      if(f.reorder!=null)pReorder.value=f.reorder;
      if(f.expiry_date)pExpiry.value=f.expiry_date;
      if(f.barcode&&!pBarcode.value)pBarcode.value=f.barcode;
      status.textContent='Filled in from the photo — please review before saving.';
    }catch(err){status.textContent='Photo attached. Could not read details automatically — fill the form manually.'}
  };
  reader.readAsDataURL(file);
  input.value='';
}
async function uploadProductImage(productId){
  if(!pendingProductImage)return null;
  const ext=(pendingProductImage.file.name.split('.').pop()||'jpg').toLowerCase();
  const path=`${session.user.id}/${productId}-${Date.now()}.${ext}`;
  const {error}=await sb.storage.from('product-images').upload(path,pendingProductImage.file,{upsert:true});
  if(error){alert(sheriLocalizedErrorMessage(error,'The photo was saved locally, but its upload failed. Retry when your connection is available.','La photo a été enregistrée localement, mais son envoi a échoué. Réessayez lorsque la connexion sera disponible.','Ifoto yabitswe kuri iki gikoresho, ariko koherezwa kwayo byanze. Ongera ugerageze igihe internet izaba ihari.','Picha imehifadhiwa kwenye kifaa, lakini upakiaji umeshindwa. Jaribu tena muunganisho utakapopatikana.'));return null}
  const {data}=sb.storage.from('product-images').getPublicUrl(path);
  return data?.publicUrl||null;
}

// ── Cross-browser barcode scanning (native API + ZXing fallback) ──────────
let barcodeStream=null;
let barcodeScanning=false;
let barcodeReaderControls=null;
const SHERI_ZXING_FALLBACK_URL='https://unpkg.com/@zxing/library@0.21.3/umd/index.min.js';
async function sheriLoadBarcodeDecoder(){
  if(window.ZXing?.BrowserMultiFormatReader)return window.ZXing;
  await new Promise((resolve,reject)=>{
    const existing=document.querySelector('script[data-aibosx-zxing]');
    if(existing){existing.addEventListener('load',resolve,{once:true});existing.addEventListener('error',reject,{once:true});return}
    const script=document.createElement('script');script.dataset.aibosxZxing='true';script.src=SHERI_ZXING_FALLBACK_URL;script.async=true;
    script.onload=resolve;script.onerror=()=>reject(new Error('Barcode decoder could not be loaded. Reconnect once to cache the browser scanner, or enter the barcode manually.'));
    document.head.appendChild(script);
  });
  if(!window.ZXing?.BrowserMultiFormatReader)throw new Error('The browser barcode decoder did not initialize.');
  return window.ZXing;
}
async function startBarcodeScan(){
  const overlay=document.getElementById('barcodeScanOverlay');
  const status=document.getElementById('barcodeStatus');
  const video=document.getElementById('barcodeVideo');
  overlay.style.display='flex';
  status.textContent='Requesting camera access…';
  try{
    if(!navigator.mediaDevices?.getUserMedia)throw new Error('Camera access is not supported in this browser. Enter the barcode manually.');
    if(typeof window.BarcodeDetector==='function'){
      barcodeStream=await navigator.mediaDevices.getUserMedia({video:{facingMode:'environment'}});
      video.srcObject=barcodeStream;await video.play();
      status.textContent='Point your camera at the barcode…';
      const detector=new window.BarcodeDetector({formats:['ean_13','ean_8','upc_a','upc_e','code_128','code_39','itf','qr_code']});
      barcodeScanning=true;
      while(barcodeScanning){
        try{
          const codes=await detector.detect(video);
          if(codes.length){
            const code=codes[0].rawValue;status.textContent=`Captured: ${code}. Looking it up…`;
            barcodeScanning=false;stopCameraStream();await handleBarcodeResult(code);return;
          }
        }catch(detectErr){/* ignore transient frame decode errors */}
        await new Promise(r=>setTimeout(r,250));
      }
      return;
    }
    status.textContent='Loading the compatible barcode scanner…';
    const ZXing=await sheriLoadBarcodeDecoder();
    const reader=new ZXing.BrowserMultiFormatReader();
    barcodeScanning=true;status.textContent='Point your camera at the barcode…';
    barcodeReaderControls=await reader.decodeFromVideoDevice(undefined,video,(result,error,controls)=>{
      if(controls)barcodeReaderControls=controls;
      if(result&&barcodeScanning){
        const code=result.getText();barcodeScanning=false;
        try{barcodeReaderControls?.stop()}catch(_){}barcodeReaderControls=null;
        handleBarcodeResult(code);
      }
    });
  }catch(err){
    status.textContent=(err?.message||'Could not access the camera.')+' Check camera permission, or type the barcode in manually.';
    stopCameraStream();
    try{barcodeReaderControls?.stop()}catch(_){}barcodeReaderControls=null;
  }
}
function stopCameraStream(){
  if(barcodeStream){barcodeStream.getTracks().forEach(t=>t.stop());barcodeStream=null}
}
function stopBarcodeScan(){
  barcodeScanning=false;
  try{barcodeReaderControls?.stop()}catch(_){}barcodeReaderControls=null;
  stopCameraStream();
  document.getElementById('barcodeScanOverlay').style.display='none';
}
async function handleBarcodeResult(code){
  const status=document.getElementById('productVoiceStatus');
  try{
    const {data,error}=await sb.functions.invoke('quick-service',{body:{mode:'barcode',barcode:code}});
    stopBarcodeScan();
    document.getElementById('addProduct').style.display='block';
    pBarcode.value=code;
    if(error||!data){status.textContent=`Barcode ${code} captured, but the lookup service is unreachable — please fill the rest in manually.`;return}
    if(data.found&&data.fields){
      const f=data.fields;
      if(f.name)pName.value=f.name;
      if(f.category)pCat.value=f.category;
      if(f.sell!=null)pSell.value=f.sell;
      if(f.cost!=null)pCost.value=f.cost;
      status.textContent=`Found via ${data.source}: filled in what we could — please review price, stock and reorder level.`;
    }else{
      status.textContent=`Barcode ${code} captured, but no product info was found for it — please fill in the rest manually. It's saved with the product either way.`;
    }
  }catch(err){
    stopBarcodeScan();
    document.getElementById('addProduct').style.display='block';
    pBarcode.value=code;
    document.getElementById('productVoiceStatus').textContent=`Barcode ${code} captured, but the lookup failed — please fill in manually.`;
  }
}

// ── AI-generated product image ──────────────────────────────────────────
async function generateProductImage(){
  const name=pName.value.trim();
  const cat=pCat.value;
  if(!name){alert('Type a product name first so the AI knows what to generate.');return}
  const status=document.getElementById('productVoiceStatus');
  status.textContent='Generating an image…';
  try{
    const prompt=`professional e-commerce product photo of ${name}, category ${cat}, clean white background, studio lighting, centered, no text, no watermark`;
    const url=`https://image.pollinations.ai/prompt/${encodeURIComponent(prompt)}?width=600&height=600&nologo=true`;
    const res=await fetch(url);
    if(!res.ok)throw new Error('Image generation failed');
    const blob=await res.blob();
    const file=new File([blob],`generated-${Date.now()}.jpg`,{type:blob.type||'image/jpeg'});
    pendingProductImage={file};
    const reader=new FileReader();
    reader.onload=e=>{
      document.getElementById('productImageThumb').src=e.target.result;
      document.getElementById('productImagePreview').style.display='block';
    };
    reader.readAsDataURL(file);
    status.textContent='AI image generated — review it, then save the product to keep it.';
  }catch(err){
    status.textContent='Could not generate an image right now. Try again, or use a real photo instead.';
  }
}

function startProductVoice(){sheriStartFormVoice('productVoiceStatus',parseVoiceProduct,'Say product name, cost, selling price, stock and reorder level.');}
function parseVoiceProduct(t){
  const status=document.getElementById('productVoiceStatus');
  let text=t.toLowerCase();
  const grab=(re)=>{const m=text.match(re);if(m){text=text.replace(m[0],' ')}return m?+m[1]:null};
  const cost=grab(/cost\s+(\d+)/);
  const sell=grab(/(?:sell|price|selling)\s+(?:for\s+|at\s+)?(\d+)/);
  const stock=grab(/stock\s+(\d+)/);
  const reorder=grab(/reorder\s+(?:at\s+)?(\d+)/);
  const name=text.replace(/\s+/g,' ').trim();
  if(name)pName.value=t.slice(0,t.toLowerCase().indexOf(name)+name.length).trim()||name;
  if(cost!=null)pCost.value=cost;
  if(sell!=null)pSell.value=sell;
  if(stock!=null)pStock.value=stock;
  if(reorder!=null)pReorder.value=reorder;
  status.textContent+=`Filled in what I could hear — please check the name and numbers before saving.`;
}
function toggleAddProduct(){const x=document.getElementById('addProduct');const willShow=x.style.display==='none'||x.style.display==='';x.style.display=willShow?'block':'none';if(willShow)clearProductForm()}
function editProduct(id){const p=product(id);if(!p)return;document.getElementById('addProduct').style.display='block';pName.value=p.name;pCat.value=p.cat;pCost.value=p.cost;pSell.value=p.sell;pStock.value=p.stock;pReorder.value=p.reorder;pBarcode.value=p.barcode||'';pExpiry.value=p.expiry_date||'';editingProductId=id;document.getElementById('prodFormBtn').textContent='Update product';document.getElementById('prodCancelBtn').style.display='inline-block';window.scrollTo(0,0)}
function cancelProductEdit(){document.getElementById('addProduct').style.display='none';clearProductForm()}
async function saveProduct(){
  if(!sheriCan('manage_inventory'))return sheriToast('You do not have permission to add or edit products.','error');
  const name=pName.value.trim(),cat=pCat.value,cost=+pCost.value,sell=+pSell.value,stock=+pStock.value,reorder=+pReorder.value,barcode=pBarcode.value.trim()||null,expiry_date=pExpiry.value||null;
  if(!name||!Number.isFinite(cost)||cost<0||!Number.isFinite(sell)||sell<=0||!Number.isInteger(stock)||stock<0||!Number.isInteger(reorder)||reorder<0)return sheriToast(sheriLocalized('Enter a product name, a positive selling price, non-negative unit cost, and whole-number stock and reorder quantities.','Saisissez un nom de produit, un prix de vente positif, un coût unitaire non négatif et des quantités entières pour le stock et le seuil de réapprovisionnement.','Andika izina ry’igicuruzwa, igiciro cyo kugurisha kirenze zeru, ikiguzi kitari munsi ya zeru, n’imibare yuzuye y’ububiko n’umubare wo kongera ibicuruzwa.'),'error');
  const isEditing=!!editingProductId;if(!isEditing&&stock>0&&cost<=0)return sheriToast(sheriLocalized('Opening stock needs a positive unit cost so its inventory value can be recorded.','Le stock initial doit avoir un coût unitaire positif afin que sa valeur soit comptabilisée.','Ububiko bw’ibanze bugomba kugira ikiguzi cya kimwe kirenze zeru kugira ngo agaciro kabwo kabarurwe.'),'error');if(!isEditing&&stock>0&&accPeriodLocked(sheriNow().slice(0,10)))return sheriToast(sheriLocalized('The current accounting period is locked. Unlock it before recording opening stock.','La période comptable actuelle est verrouillée. Déverrouillez-la avant d’enregistrer le stock initial.','Igihe cy’ibaruramari kirafunze. Banza ugifungure mbere yo kwandika ububiko bw’ibanze.'),'error');if(!isEditing&&stock>0&&!sheriCan('manage_finance'))return sheriToast(sheriLocalized('Opening stock requires finance permission because it creates an Inventory / Owner Equity journal. You can still create the product with zero stock and record a supplier purchase.','Le stock initial nécessite une autorisation financière, car il crée une écriture Stock / Capitaux propres. Vous pouvez créer le produit avec un stock nul puis enregistrer un achat fournisseur.','Ububiko bw’ibanze busaba uburenganzira bw’imari kuko buteza inyandiko ya Konti y’ububiko / Igishoro cya nyir’ubucuruzi. Ushobora gukora igicuruzwa gifite ububiko bwa zeru, hanyuma ukandika ibyo waguze ku muhereza.'),'error');if(isEditing&&!sheriCan('manage_team'))return sheriToast('Only a Manager, Admin or Owner can edit existing products.','error');let editReason=null;if(isEditing){editReason=prompt('Reason for editing this product (required):');if(!editReason||!editReason.trim())return sheriToast('A reason is required to edit a product.','error');}
  if(!confirm((isEditing?'Update':'Save')+' product?\\n'+name+'\\nCost: '+money(cost)+' · Selling price: '+money(sell)+'\\nStock: '+stock+' · Reorder level: '+reorder))return;
  const now=sheriNow();
  let openingStockProduct=null,productCostCorrection=null;
  if(editingProductId){
    const p=product(editingProductId); if(!p)return;
    const previousStock=Number(p.stock||0),previousCost=Number(p.cost||0),stockDelta=(stock||0)-previousStock,costChanged=Math.abs(cost-previousCost)>0.0000001;
    if(stockDelta<0){const reductionValue=Math.abs(stockDelta)*previousCost;const warning='You are reducing stock by '+Math.abs(stockDelta)+' unit(s) for '+p.name+'. Estimated inventory value removed: '+money(reductionValue)+'. This adjustment may create a stock-loss expense. If you are undoing a recent test purchase, cancel/void that purchase instead of editing stock here. Continue only if the physical stock really decreased.';if(!confirm(warning))return;}
    if(expiry_date!==(p.expiry_date||null)&&previousStock>0){
      let productBatches=(state.productBatches||[]).filter(b=>b.product_id===p.id);
      if(!productBatches.length){
        if(!navigator.onLine)return sheriToast('Batch details are not cached. Reconnect before changing expiry information for stock on hand.','warning');
        const {data,error}=await sb.rpc('shericeri_list_product_batches',{p_merchant_id:state.merchant.id,p_product_id:p.id});
        if(error)throw error;
        if(Array.isArray(data)){
          state.productBatches=state.productBatches.filter(b=>b.product_id!==p.id).concat(data);
          productBatches=data;
          await sheriBulkPut('batches',data.map(b=>({key:b.id,merchant_id:state.merchant.id,record:{...b}})));
        }
      }
      const activeBatches=productBatches.filter(b=>Number(b.quantity_remaining||0)>0);
      if(activeBatches.length!==1)return sheriToast('This product has multiple active batches. Change expiry dates individually in the Batches panel.','warning');
      if(!navigator.onLine)return sheriToast('Connect to the internet before changing a batch expiry date.','warning');
      const batch=activeBatches[0];
      const {data,error}=await sb.rpc('shericeri_update_product_batch',{
        p_merchant_id:state.merchant.id,p_batch_id:batch.id,
        p_batch_number:batch.batch_number,p_expiry_date:expiry_date,
        p_reason:'Expiry date corrected through product editor'
      });
      if(error)throw error;
      if(data?.ok!==true)throw new Error('The server did not confirm the batch expiry update.');
      batch.expiry_date=expiry_date;batch._serverConfirmed=true;
      await sheriPut('batches',batch.id,{merchant_id:state.merchant.id,record:{...batch}});
    }
    if(costChanged&&previousStock>0){
      if(!sheriCan('manage_finance'))return sheriToast(sheriLocalized('Changing unit cost for stock on hand requires Finance permission so the inventory correction can be journaled.','La modification du coût unitaire du stock disponible nécessite l’autorisation Finance afin de comptabiliser la correction.','Guhindura ikiguzi cy’igicuruzwa kiri mu bubiko bisaba uburenganzira bw’Imari kugira ngo ihinduka ryandikwe mu bitabo.'),'error');
      if(!navigator.onLine)return sheriToast(sheriLocalized('Connect to the internet before correcting unit cost for stock on hand. No cost or ledger value was changed.','Connectez-vous à Internet avant de corriger le coût unitaire du stock disponible. Aucun coût ni solde comptable n’a été modifié.','Huza na interineti mbere yo gukosora ikiguzi cy’ibicuruzwa biri mu bubiko. Nta kiguzi cyangwa agaciro ko mu bitabo byahinduwe.'),'error');
      const correctionSourceId=sheriUuid();
      const {data:correction,error:correctionError}=await sb.rpc('shericeri_correct_product_cost',{
        p_merchant_id:state.merchant.id,p_product_id:p.id,p_expected_cost:previousCost,p_new_cost:cost,
        p_reason:editReason.trim(),p_source_id:correctionSourceId,p_entry_date:now.slice(0,10)
      });
      if(correctionError){console.warn('[Product cost correction]',correctionError);return sheriToast(sheriSafeErrorMessage(correctionError,'The system could not confirm the cost correction. Check the product and ledger before retrying.','Le système n’a pas pu confirmer la correction du coût. Vérifiez le produit et le grand livre avant de réessayer.','Gukosora ikiguzi ntibyashobotse. Sisitemu ntiyemeje ko igikorwa cyarangiye; banza ugenzure ibicuruzwa n’inyandiko z’ibaruramari mbere yo kongera kugerageza.','Marekebisho ya gharama hayakuweza kukamilika. Hakuna thamani ya bidhaa au leja iliyobadilishwa.'),'error');}
      if(correction?.ok!==true)return sheriToast(sheriLocalized('The cost correction was not confirmed by the server. The product was not updated.','Le serveur n’a pas confirmé la correction du coût. Le produit n’a pas été modifié.','Seriveri ntiyemeje ihinduka ry’ikiguzi. Igicuruzwa nticyahinduwe.'),'error');
      productCostCorrection={old_cost:previousCost,new_cost:cost,stock:previousStock,inventory_delta:Number(correction.inventory_delta||0),journal_entry_id:correction.journal_entry_id||null};
    }
    Object.assign(p,{name,cat,cost,sell,stock:previousStock,reorder:reorder||0,barcode,expiry_date,updated_at:now});
    await sheriPut('products',p.id,{merchant_id:state.merchant.id,record:{...p}});
    await sheriQueue({type:'product_upsert',record:{...p}});
    if(stockDelta!==0){
      await sheriQueue({type:'inventory_adjustment',merchant_id:state.merchant.id,product_id:p.id,expected_stock:previousStock,quantity_delta:stockDelta,reason:editReason.trim(),movement_type:'adjustment',source_id:sheriUuid(),entry_date:sheriNow().slice(0,10)});
      p.stock=stock||0;await sheriPut('products',p.id,{merchant_id:state.merchant.id,record:{...p}});
    }
  }else{
    const initialStock=stock||0;
    const p={id:sheriUuid(),merchant_id:state.merchant.id,name,cat,cost,sell,stock:initialStock,reorder:reorder||0,barcode,expiry_date,created_at:now,updated_at:now,created_by:session?.user?.id||null,created_by_name:sheriCurrentActor()};
    state.products.push(p);openingStockProduct=p;
    await sheriPut('products',p.id,{merchant_id:state.merchant.id,record:{...p}});
    // Create the product at zero stock on the server, then apply opening stock
    // through the audited RPC so inventory_movements records the opening balance.
    await sheriQueue({type:'product_upsert',record:{...p,stock:0}});
    if(initialStock>0)await sheriQueue({type:'inventory_adjustment',merchant_id:state.merchant.id,product_id:p.id,expected_stock:0,quantity_delta:initialStock,reason:'Initial stock entry',movement_type:'opening_balance',source_id:sheriUuid(),entry_date:now.slice(0,10)});
  }
  // The opening-balance inventory RPC now creates the matching Inventory / Owner Equity journal in the same database transaction as the stock movement.
  if(isEditing)await accAudit('edit','product',editingProductId,{reason:editReason.trim(),name,...(productCostCorrection?{cost_correction:productCostCorrection}:{} )});
  if(navigator.onLine)sherriSyncKick();
  document.getElementById('addProduct').style.display='none';clearProductForm();render();sheriToast(isEditing?'Product updated.':'Product saved.','success');
}
async function deleteProduct(id){
  if(!sheriCan('manage_team')||!sheriCan('manage_inventory'))return sheriToast('Only a Manager, Admin or Owner with inventory access can delete products.','error');
  const p=product(id);if(!p)return;
  const reason=prompt('Reason for deleting this product (required):');if(!reason||!reason.trim())return sheriToast('A reason is required to delete a product.','error');
  if(!confirm(`Delete "${p.name}"? Past sales stay in your history, but you won't be able to sell it again.`))return;
  p.deleted=true;p.updated_at=sheriNow();
  await sheriPut('products',p.id,{merchant_id:state.merchant.id,record:{...p}});
  await sheriQueue({type:'product_delete',id});
  await accAudit('delete','product',id,{reason:reason.trim(),name:p.name});
  if(navigator.onLine)await sheriSyncOutbox();
  render();
}
function expiryPill(p){
  if(!p.expiry_date)return '';
  const days=Math.ceil((new Date(p.expiry_date)-new Date())/86400000);
  if(days<0)return `<br><span class="pill" style="background:#fef2f2;color:#b91c1c">Expired ${p.expiry_date}</span>`;
  if(days<=30)return `<br><span class="pill" style="background:#fffbeb;color:#b45309">Expires in ${days}d</span>`;
  return `<br><span class="sub">Exp: ${p.expiry_date}</span>`;
}
function renderInventoryMovementEntry(){
  const panel=document.getElementById('inventoryMovementEntry');if(!panel)return;
  const allowed=sheriCan('manage_team')&&sheriCan('manage_inventory');
  panel.style.display=allowed?'block':'none';
  if(!allowed)return;
  const select=document.getElementById('inventoryMovementProduct');
  if(select)select.innerHTML=activeProducts().map(p=>'<option value="'+esc(p.id)+'">'+esc(p.name)+'</option>').join('');
}
async function recordInventoryMovement(){
  if(!sheriCan('manage_team')||!sheriCan('manage_inventory'))return sheriToast('Only an authorized Manager, Admin or Owner can record stock adjustments.','error');
  const p=product(document.getElementById('inventoryMovementProduct').value);
  const type=document.getElementById('inventoryMovementType').value;
  const direction=document.getElementById('inventoryMovementDirection').value;
  const qty=Number(document.getElementById('inventoryMovementQty').value);
  const reason=document.getElementById('inventoryMovementReason').value.trim();
  if(!p||!Number.isInteger(qty)||qty<1||reason.length<3)return sheriToast('Choose a product, enter a quantity and provide a clear reason.','error');
  const delta=type==='customer_return'?qty:(type==='supplier_return'||type==='writeoff'?-qty:(direction==='increase'?qty:-qty));
  if(Number(p.stock||0)+delta<0)return sheriToast('The movement would make stock negative.','error');
  if(delta<0){const reductionValue=Math.abs(delta)*Number(p.cost||0);const warning=type==='writeoff'?'Confirm genuine stock loss for '+p.name+'?\\nQuantity: '+Math.abs(delta)+'\\nEstimated cost value to expense: '+money(reductionValue)+'\\nThis will record a stock write-off in the accounts.':'You are reducing stock for '+p.name+' by '+Math.abs(delta)+' unit(s).\\nEstimated inventory value: '+money(reductionValue)+'\\nA negative adjustment may be recorded as a stock-loss expense. If this is to undo a purchase, use the purchase cancellation/return workflow instead. Continue only if this stock reduction is genuine.';if(!confirm(warning))return;}
  const expected=Number(p.stock||0);
  p.stock=expected+delta;
  await sheriPut('products',p.id,{merchant_id:state.merchant.id,record:{...p}});
  await sheriQueue({type:'inventory_adjustment',merchant_id:state.merchant.id,product_id:p.id,expected_stock:expected,quantity_delta:delta,reason,movement_type:type,source_id:sheriUuid()});
  document.getElementById('inventoryMovementQty').value='';
  document.getElementById('inventoryMovementReason').value='';
  render();if(navigator.onLine)await sheriSyncOutbox();
  await loadInventoryMovementReport();
}
let inventoryMovementReportCache=null;
function sheriLocalDateInput(date){
  const y=date.getFullYear(),m=String(date.getMonth()+1).padStart(2,'0'),d=String(date.getDate()).padStart(2,'0');
  return y+'-'+m+'-'+d;
}
async function sheriSetInventoryMovementPeriod(){
  const period=document.getElementById('inventoryMovementPeriod')?.value||'custom';
  const start=document.getElementById('inventoryMovementStart'),end=document.getElementById('inventoryMovementEnd');
  if(!start||!end)return;
  const now=new Date(),today=sheriLocalDateInput(now);
  if(period==='daily'){start.value=today;end.value=today;}
  else if(period==='weekly'){const d=new Date(now);d.setDate(d.getDate()-6);start.value=sheriLocalDateInput(d);end.value=today;}
  else if(period==='monthly'){start.value=sheriLocalDateInput(new Date(now.getFullYear(),now.getMonth(),1));end.value=today;}
  else if(period==='yearly'){start.value=sheriLocalDateInput(new Date(now.getFullYear(),0,1));end.value=today;}
  if(period!=='custom')await loadInventoryMovementReport();
}
function sheriApplyInventoryMovementFilters(){
  if(inventoryMovementReportCache)renderInventoryMovementReport(inventoryMovementReportCache);
}
async function loadInventoryMovementReport(){
  const status=document.getElementById('inventoryMovementStatus');
  if(!sheriCan('view_inventory')){if(status)status.textContent='You do not have permission to view inventory movements.';return;}
  if(status)status.textContent='Loading stock movements…';
  try{
    const start=document.getElementById('inventoryMovementStart').value||null;
    const end=document.getElementById('inventoryMovementEnd').value||null;
    if(start&&end&&end<start)throw new Error('The end date cannot be earlier than the start date.');
    const {data,error}=await sb.rpc('shericeri_get_inventory_movement_report',{
      p_merchant_id:state.merchant.id,p_start_date:start,p_end_date:end
    });
    if(error)throw error;
    inventoryMovementReportCache=data||{};
    try{
      const sourceIds=[...new Set((inventoryMovementReportCache.items||[]).flatMap(p=>(p.movements||[]).map(m=>m.source_id).filter(Boolean)))];
      if(sourceIds.length){
        const {data:actorRows,error:actorError}=await sb.from('inventory_movements').select('source_id,product_id,actor_name').eq('merchant_id',state.merchant.id).in('source_id',sourceIds);
        if(!actorError&&Array.isArray(actorRows)){
          const actorMap=new Map(actorRows.map(x=>[String(x.source_id)+'|'+String(x.product_id),x.actor_name]));
          for(const p of inventoryMovementReportCache.items||[])for(const m of p.movements||[])m.actor_name=actorMap.get(String(m.source_id)+'|'+String(p.product_id))||m.actor_name||null;
        }
      }
    }catch(actorLookupError){console.warn('[Shericeri inventory] actor-name lookup unavailable',actorLookupError);}
    const productFilter=document.getElementById('inventoryMovementFilterProduct');
    if(productFilter){
      const selected=productFilter.value;
      const items=Array.isArray(inventoryMovementReportCache.items)?inventoryMovementReportCache.items:[];
      productFilter.innerHTML='<option value="">All products</option>'+items.map(p=>'<option value="'+esc(p.product_id)+'">'+esc(p.product_name||'Product')+'</option>').join('');
      if(items.some(p=>p.product_id===selected))productFilter.value=selected;
    }
    renderInventoryMovementReport(inventoryMovementReportCache);
    if(status)status.textContent=(data?.items||[]).length+' products · '+(data?.can_view_costs?'Valuation and COGS included':'Quantities only; valuation access is restricted')+(data?.movement_detail_truncated?' · '+sheriLocalized('Showing latest 1,000 of '+Number(data.movement_count||0)+' movements; summary totals include all movements.','Affichage des 1 000 mouvements les plus récents sur '+Number(data.movement_count||0)+' ; les totaux du résumé couvrent tous les mouvements.','Hagaragazwa ihinduka 1,000 riheruka muri '+Number(data.movement_count||0)+'; imibare y’incamake ikubiyemo ihinduka ryose.'): '')+(Number(data?.history_incomplete_count||0)>0?' · '+sheriLocalized('Historical stock balances are unavailable for '+Number(data.history_incomplete_count)+' products in this date range; dashes mean unavailable, not zero.','Les soldes historiques de stock ne sont pas disponibles pour '+Number(data.history_incomplete_count)+' produits sur cette période ; les tirets signifient indisponible, pas zéro.','Imibare y’amateka y’ububiko ntiboneka ku bicuruzwa '+Number(data.history_incomplete_count)+' muri iki gihe; uturongo dushushanyije dusobanura ko itaboneka, si zeru.'): '');
  }catch(e){if(status)status.textContent=sheriLocalizedErrorMessage(e,'Could not load the stock movement report. Refresh and try again.','Impossible de charger le rapport des mouvements de stock. Actualisez et réessayez.','Ntibyashobotse gufungura raporo y’ihinduka ry’ububiko. Ongera uvugurure ugerageze nanone.','Haikuwezekana kupakia ripoti ya mabadiliko ya bidhaa. Onyesha upya kisha ujaribu tena.')}
}
function renderInventoryMovementReport(report){
  const summary=document.getElementById('inventoryMovementSummary');
  const details=document.getElementById('inventoryMovementDetails');
  if(!summary||!details)return;
  const tr=(en,fr,rw,sw)=>esc(sheriDocumentText(en,fr,rw,sw));
  const allItems=Array.isArray(report.items)?report.items:[];
  const selectedProduct=document.getElementById('inventoryMovementFilterProduct')?.value||'';
  const direction=document.getElementById('inventoryMovementFilterDirection')?.value||'all';
  const items=selectedProduct?allItems.filter(p=>p.product_id===selectedProduct):allItems;
  const costs=report.can_view_costs===true;
  if(!items.length){
    summary.innerHTML='<div class="empty">'+tr('No inventory movement data for this product and period.','Aucun mouvement de stock pour ce produit et cette période.','Nta ihinduka ry’ububiko ryabonetse kuri iki gicuruzwa no muri iki gihe.','Hakuna mabadiliko ya bidhaa hii katika kipindi hiki.')+'</div>';
    details.innerHTML='';return;
  }
  const headers=[
    tr('Product','Produit','Igicuruzwa','Bidhaa'),tr('Opening','Solde initial','Umubare watangiyeho','Salio la mwanzo'),
    tr('Stock in','Entrées','Ibyinjiye','Vilivyoingia'),tr('Stock out','Sorties','Ibyasohotse','Vilivyotoka'),
    tr('Closing','Solde final','Umubare usigaye','Salio la mwisho'),tr('Receipts','Réceptions','Ibicuruzwa byakiriwe','Vilivyopokelewa'),
    tr('Sales','Ventes','Ibyagurishijwe','Mauzo'),tr('Returns','Retours','Ibicuruzwa byagaruwe','Vilivyorudishwa'),
    tr('Void reversals','Contrepassations d’annulations','Ibyahinduwe nyuma yo gutesha agaciro','Marekebisho ya miamala iliyobatilishwa'),
    tr('Adjustments','Ajustements','Ibyahinduwe','Marekebisho'),tr('Write-offs','Sorties pour pertes','Ibicuruzwa byanditswe nk’ibyangiritse cyangwa byatakaye','Bidhaa zilizoondolewa kama hasara')
  ];
  if(costs)headers.push(tr('Unit cost','Coût unitaire','Ikiguzi cya kimwe','Gharama ya kipande'),tr('Stock value','Valeur du stock','Agaciro k’ububiko','Thamani ya bidhaa zilizopo'),tr('COGS','Coût des marchandises vendues','Ikiguzi cy’ibicuruzwa byagurishijwe','Gharama ya bidhaa zilizouzwa'));
  summary.innerHTML='<table class="table" style="min-width:1050px"><tr>'+headers.map(x=>'<th>'+x+'</th>').join('')+'</tr>'+
    items.map(p=>'<tr><td>'+esc(p.product_name||'Product')+'</td><td>'+(p.opening_history_complete===false?'—':Number(p.opening_quantity||0))+'</td><td>'+Number(p.stock_in||0)+'</td><td>'+Number(p.stock_out||0)+'</td><td><b>'+(p.history_complete===false?'—':Number(p.closing_quantity||0))+'</b></td><td>'+Number(p.receipts||0)+'</td><td>'+Number(p.sales||0)+'</td><td>'+Number(p.returns||0)+'</td><td>'+Number(p.void_reversals||0)+'</td><td>'+Number(p.adjustments||0)+'</td><td>'+Number(p.writeoffs||0)+'</td>'+
    (costs?'<td>'+(p.history_complete===false?'—':sheriDocumentMoney(p.unit_cost||0))+'</td><td>'+(p.history_complete===false?'—':sheriDocumentMoney(p.stock_value||0))+'</td><td>'+sheriDocumentMoney(p.cogs||0)+'</td>':'')+'</tr>').join('')+'</table>';
  const moves=items.flatMap(p=>(p.movements||[]).map(m=>({...m,product_name:p.product_name})))
    .filter(m=>direction==='in'?Number(m.quantity_delta)>0:direction==='out'?Number(m.quantity_delta)<0:true)
    .sort((a,b)=>String(b.created_at||'').localeCompare(String(a.created_at||'')));
  details.innerHTML='<h3>'+tr('Movement details','Détails des mouvements','Ibisobanuro by’ihinduka ry’ububiko','Maelezo ya mabadiliko ya bidhaa')+'</h3>'+(moves.length?'<table class="table" style="min-width:1100px"><tr><th>'+tr('Date','Date','Itariki','Tarehe')+'</th><th>'+tr('Product','Produit','Igicuruzwa','Bidhaa')+'</th><th>'+tr('Movement','Mouvement','Ihinduka','Mabadiliko')+'</th><th>'+tr('Change','Variation','Ihinduka','Mabadiliko')+'</th><th>'+tr('Before','Avant','Mbere','Kabla')+'</th><th>'+tr('After','Après','Nyuma','Baada')+'</th><th>'+tr('Source','Source','Inkomoko','Chanzo')+'</th><th>'+tr('Reason','Motif','Impamvu','Sababu')+'</th><th>'+tr('User','Utilisateur','Uwakoresheje','Mtumiaji')+'</th>'+(costs?'<th>'+tr('Unit cost','Coût unitaire','Ikiguzi cya kimwe','Gharama ya kipande')+'</th>':'')+'</tr>'+
    moves.map(m=>'<tr><td>'+esc(m.created_at?sheriDocumentDateTime(m.created_at):'—')+'</td><td>'+esc(m.product_name||'')+'</td><td>'+esc(sheriDocumentAutoText(m.movement_type||''))+'</td><td>'+Number(m.quantity_delta||0)+'</td><td>'+Number(m.quantity_before||0)+'</td><td>'+Number(m.quantity_after||0)+'</td><td>'+esc(sheriDocumentAutoText(m.source_type||''))+'</td><td>'+esc(m.reason||'')+'</td><td>'+esc(m.actor_name||sheriActorNameForId(m.actor_user_id))+'</td>'+(costs?'<td>'+sheriDocumentMoney(m.unit_cost||0)+'</td>':'')+'</tr>').join('')+'</table>':'<div class="empty">'+tr('No movements match the selected direction in this period.','Aucun mouvement ne correspond au sens sélectionné pour cette période.','Nta ihinduka rihuye n’icyerekezo cyatoranyijwe muri iki gihe.','Hakuna mabadiliko yanayolingana na mwelekeo uliochaguliwa katika kipindi hiki.')+'</div>');
}
function renderInventory(){
  const list=(state.products||[]).slice();renderInventoryMovementEntry();const search=document.getElementById('inventorySearchHost');if(search)search.innerHTML=sheriSearchControl('inventory','inventoryTable','Search products by name, category, barcode or user',list.flatMap(p=>[p.name,p.cat,p.barcode,sheriRecordActor(p)]));
  document.getElementById('inventoryTable').innerHTML=list.length?`<table class="table"><tr><th></th><th>Product</th><th>Category</th><th>Cost</th><th>Price</th><th>Stock</th><th>User</th><th>Status</th><th>Actions</th></tr>${list.map(p=>`<tr><td>${p.image_url?`<img src="${esc(p.image_url)}" style="width:36px;height:36px;object-fit:cover;border-radius:6px">`:''}</td><td><b>${esc(p.name)}</b>${expiryPill(p)}${(()=>{const n=(state.productBatches||[]).filter(b=>b.product_id===p.id&&Number(b.quantity_remaining||0)>0).length;return n?'<div class="sub">'+n+' active batch(es)</div>':''})()}</td><td>${esc(p.cat)}</td><td>${money(p.cost)}</td><td>${money(p.sell)}</td><td>${p.stock}</td><td>${esc(sheriRecordActor(p))}</td><td>${p.deleted?'<span class="pill">Inactive</span>':p.stock<=p.reorder?'<span class="pill" style="background:#fff7ed;color:#c2410c">Restock</span>':'<span class="pill">Healthy</span>'}</td><td><div class="actions">${sheriCan('view_inventory')?'<button class="btn small secondary" onclick="showProductBatches(\''+p.id+'\')">Batches</button>':''}${sheriCan('manage_team')&&sheriCan('manage_inventory')?(!p.deleted?'<button class="btn small secondary" onclick="toggleProductFavorite(\''+p.id+'\')">'+(p.favorite?'★ Favorite':'☆ Favorite')+'</button>':'')+'<button class="btn small secondary" onclick="editProduct(\''+p.id+'\')">Edit</button><button class="btn small '+(p.deleted?'secondary':'danger')+'" onclick="toggleProductStatus(\''+p.id+'\')">'+(p.deleted?'Reactivate':'Deactivate')+'</button>':''}</div></td></tr>`).join('')}</table>`:'<div class="empty">No products yet. Add your first product above.</div>';
  renderCategory();
}

async function showProductBatches(productId){
  if(!sheriCan('view_inventory'))return sheriToast('You do not have permission to view inventory batches.','error');
  const p=product(productId);if(!p)return;
  selectedBatchProductId=productId;selectedProductBatchId=null;
  const pending=await sheriGetAll('outbox');
  const hasPending=pending.some(item=>{
    const op=item.op||{};
    return op.product_id===productId||op.record?.product_id===productId||
      (Array.isArray(op.records)&&op.records.some(x=>x?.product_id===productId));
  });
  if(navigator.onLine&&!hasPending&&sb?.rpc){
    try{
      const {data,error}=await sb.rpc('shericeri_list_product_batches',{p_merchant_id:state.merchant.id,p_product_id:productId});
      if(!error&&Array.isArray(data)){
        state.productBatches=state.productBatches.filter(b=>b.product_id!==productId).concat(data);
        await sheriBulkPut('batches',data.map(b=>({key:b.id,merchant_id:state.merchant.id,record:{...b}})));
      }else if(error)console.warn('[Sheri batches] product batch refresh failed',error);
    }catch(error){console.warn('[Sheri batches] product batch refresh failed',error)}
  }
  document.getElementById('productBatchOverlay').style.display='flex';
  renderProductBatches();
}
function renderProductBatches(){
  const p=product(selectedBatchProductId),host=document.getElementById('productBatchList');
  if(!p||!host)return;
  document.getElementById('productBatchTitle').textContent='Batches — '+p.name;
  const rows=(state.productBatches||[]).filter(b=>b.product_id===p.id).slice().sort(sheriBatchFefoOrder);
  if(!rows.length){host.innerHTML='<div class="empty">No batch details are cached for this product yet. Reconnect and refresh inventory to load the batch ledger.</div>';return;}
  const today=sheriBatchLocalTodayKey();
  host.innerHTML='<div class="sub" style="margin-bottom:10px">Remaining batch quantities reconcile to the product stock. Sales consume the earliest non-expired batch first. Product stock: <b>'+Number(p.stock||0)+'</b>.</div><div style="overflow-x:auto"><table class="table" style="min-width:700px"><tr><th>Batch / lot</th><th>Expiry</th><th>Received</th><th>Remaining</th><th>Unit cost</th><th>Source</th><th>Received date</th><th>Action</th></tr>'+rows.map(b=>{
    const expired=!!b.expiry_date&&String(b.expiry_date)<today;
    const expiry=b.expiry_date?'<span class="pill" style="'+(expired?'background:#fee2e2;color:#991b1b':'')+'">'+esc(b.expiry_date)+(expired?' · Expired':'')+'</span>':'<span class="sub">No expiry date</span>';
    const source=String(b.source_type||'').replaceAll('_',' ');
    const cost=b.unit_cost==null?'—':money(b.unit_cost);
    const action=sheriCan('manage_inventory')&&navigator.onLine?'<button class="btn small secondary" onclick="editProductBatch(\''+b.id+'\')">Edit</button>':'—';
    return '<tr><td><b>'+esc(b.batch_number||'—')+'</b></td><td>'+expiry+'</td><td>'+Number(b.quantity_received||0)+'</td><td>'+Number(b.quantity_remaining||0)+'</td><td>'+cost+'</td><td>'+esc(source)+'</td><td>'+esc(b.received_at?new Date(b.received_at).toLocaleDateString():'—')+'</td><td>'+action+'</td></tr>';
  }).join('')+'</table></div>';
}
function editProductBatch(batchId){
  if(!sheriCan('manage_inventory')||!navigator.onLine)return sheriToast('Connect to the internet and use an authorized inventory account to edit batch details.','warning');
  const b=(state.productBatches||[]).find(x=>x.id===batchId&&x.product_id===selectedBatchProductId);if(!b)return;
  selectedProductBatchId=batchId;
  document.getElementById('batchEditNumber').value=b.batch_number||'';
  document.getElementById('batchEditExpiry').value=b.expiry_date||'';
  document.getElementById('batchEditReason').value='';
  document.getElementById('productBatchEdit').style.display='block';
  document.getElementById('batchEditNumber').focus();
}
function cancelProductBatchEdit(){selectedProductBatchId=null;document.getElementById('productBatchEdit').style.display='none'}
async function saveProductBatchDetails(){
  if(!selectedProductBatchId||!navigator.onLine||!sheriCan('manage_inventory'))return sheriToast('Connect to the internet and use an authorized inventory account to edit batch details.','warning');
  const b=(state.productBatches||[]).find(x=>x.id===selectedProductBatchId);if(!b)return;
  const batchNumber=document.getElementById('batchEditNumber').value.trim();
  const expiryDate=document.getElementById('batchEditExpiry').value||null;
  const reason=document.getElementById('batchEditReason').value.trim();
  if(!batchNumber||reason.length<3)return sheriToast('Enter a batch number and a clear reason of at least 3 characters.','warning');
  try{
    const {data,error}=await sb.rpc('shericeri_update_product_batch',{
      p_merchant_id:state.merchant.id,p_batch_id:b.id,p_batch_number:batchNumber,
      p_expiry_date:expiryDate,p_reason:reason
    });
    if(error)throw error;
    if(data?.ok!==true)throw new Error('The server did not confirm the batch update.');
    b.batch_number=batchNumber;b.expiry_date=expiryDate;b._serverConfirmed=true;
    await sheriPut('batches',b.id,{merchant_id:state.merchant.id,record:{...b}});
    const p=product(b.product_id);
    if(p)p.expiry_date=(state.productBatches||[]).filter(x=>x.product_id===p.id&&Number(x.quantity_remaining||0)>0&&x.expiry_date).map(x=>x.expiry_date).sort()[0]||null;
    cancelProductBatchEdit();renderProductBatches();renderInventory();
    sheriToast('Batch details updated and audit recorded.');
  }catch(error){console.error('[Sheri batches] update failed',error);sheriToast(sheriSafeErrorMessage(error,'Batch details could not be updated. No changes were confirmed.'),'error')}
}
function closeProductBatches(){document.getElementById('productBatchOverlay').style.display='none';selectedBatchProductId=null;selectedProductBatchId=null;document.getElementById('productBatchEdit').style.display='none'}
async function toggleProductFavorite(id){if(!sheriCan('manage_team'))return sheriToast('Only a Manager, Admin or Owner can change sales favorites.','error');const p=product(id);if(!p)return;p.favorite=!p.favorite;await sheriPut('products',p.id,{merchant_id:state.merchant.id,record:{...p}});await sheriQueue({type:'product_upsert',record:{...p}});render();sheriToast(p.favorite?'Added to sales favorites.':'Removed from sales favorites.')}
function renderCategory(){const rows=categoryBreakdown();document.getElementById('categoryTable').innerHTML=rows.length?`<table class="table"><tr><th>Category</th><th>Revenue</th><th>Est. profit</th></tr>${rows.map(r=>`<tr><td>${esc(r.cat)}</td><td>${money(r.revenue)}</td><td>${money(r.profit)}</td></tr>`).join('')}</table>`:'<div class="empty">No sales yet.</div>'}

// ── Export ───────────────────────────────────────────────────────────────
const EXPORT_HEADERS=['Name','Category','Cost','Sell Price','Stock','Reorder Level','Barcode','Expiry Date'];
function exportRows(){return activeProducts().map(p=>[p.name,p.cat,p.cost,p.sell,p.stock,p.reorder,p.barcode||'',p.expiry_date||''])}
const sheriExportScriptPromises=new Map();
function sheriLoadExportScript(url,ready){
  if(ready())return Promise.resolve();
  if(typeof navigator!=='undefined'&&navigator.onLine===false)return Promise.reject(new Error('Export library is not cached and network is unavailable.'));
  if(sheriExportScriptPromises.has(url))return sheriExportScriptPromises.get(url);
  const task=new Promise((resolve,reject)=>{
    const script=document.createElement('script');script.src=url;script.async=true;
    let settled=false;
    const finish=(fn,value)=>{if(settled)return;settled=true;clearTimeout(timer);script.onload=null;script.onerror=null;fn(value)};
    const timer=setTimeout(()=>{script.remove();finish(reject,new Error('Timed out loading an export library.'))},4500);
    script.onload=()=>ready()?finish(resolve):finish(reject,new Error('Export library loaded but its API is unavailable.'));
    script.onerror=()=>finish(reject,new Error('Could not load an export library. Check your connection and try again.'));
    document.head.appendChild(script);
  });
  sheriExportScriptPromises.set(url,task);
  task.catch(()=>sheriExportScriptPromises.delete(url));
  return task;
}
function sheriEnsureXlsx(){
  if(window.__AIBOSX_XLSX_READY)return window.__AIBOSX_XLSX_READY;
  const task=sheriLoadExportScript('https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js',()=>!!window.XLSX?.utils);
  window.__AIBOSX_XLSX_READY=task;task.catch(()=>{if(window.__AIBOSX_XLSX_READY===task)window.__AIBOSX_XLSX_READY=null});return task;
}
async function sheriEnsurePdf(){
  if(window.__AIBOSX_PDF_READY)return window.__AIBOSX_PDF_READY;
  const task=(async()=>{
const loadFirst=async(urls,ready)=>{
    if(ready())return;
    try{await Promise.any(urls.map(url=>sheriLoadExportScript(url,ready)))}catch(error){throw error||new Error('Could not load the PDF export library. Check your connection and try again.')}
    if(!ready())throw new Error('The PDF export library did not initialize.');
  };
  await loadFirst([
    'https://cdn.jsdelivr.net/npm/jspdf@2.5.1/dist/jspdf.umd.min.js',
    'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js',
    'https://unpkg.com/jspdf@2.5.1/dist/jspdf.umd.min.js'
  ],()=>!!window.jspdf?.jsPDF);
  await loadFirst([
    'https://cdn.jsdelivr.net/npm/jspdf-autotable@3.8.2/dist/jspdf.plugin.autotable.min.js',
    'https://cdnjs.cloudflare.com/ajax/libs/jspdf-autotable/3.8.2/jspdf.plugin.autotable.min.js',
    'https://unpkg.com/jspdf-autotable@3.8.2/dist/jspdf.plugin.autotable.min.js'
  ],()=>typeof window.jspdf?.jsPDF?.API?.autoTable==='function');
  const api=window.jspdf?.jsPDF?.API;
  if(api&&typeof api.save==='function'&&!api.__aibosxInAppSave){
    const originalSave=api.save;
    api.save=function(filename){
      sheriOpenDocumentViewer(this.output('blob'),filename||'document.pdf');
      return this;
    };
    api.__aibosxInAppSave=true;
    api.__aibosxOriginalSave=originalSave;
  }
  })();
  window.__AIBOSX_PDF_READY=task;
  task.catch(()=>{if(window.__AIBOSX_PDF_READY===task)window.__AIBOSX_PDF_READY=null});
  return task;
}
async function sheriRenderPdfPreviewHtml(blob,allPages=false){
  const pdfjs=await window.ensurePdfJs();
  const pdf=await pdfjs.getDocument({data:new Uint8Array(await blob.arrayBuffer())}).promise;
  const pages=[];
  const pageLimit=allPages?pdf.numPages:Math.min(pdf.numPages,1);
  for(let number=1;number<=pageLimit;number++){
    const page=await pdf.getPage(number),viewport=page.getViewport({scale:1.08});
    const canvas=document.createElement('canvas');
    canvas.width=Math.ceil(viewport.width);canvas.height=Math.ceil(viewport.height);
    const context=canvas.getContext('2d',{alpha:false});
    await page.render({canvasContext:context,viewport}).promise;
    pages.push(canvas.toDataURL('image/jpeg',0.84));
    canvas.width=0;canvas.height=0;
  }
  return '<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><style>body{margin:0;padding:12px;background:#eef1f6}.page{margin:0 auto 14px;max-width:900px;background:#fff;box-shadow:0 2px 8px #0002;break-after:page;page-break-after:always}.page:last-child{break-after:auto;page-break-after:auto}.page img{display:block;width:100%;height:auto}@media print{body{padding:0;background:#fff}.page{max-width:none;margin:0;box-shadow:none}}</style></head><body>'+pages.map(src=>'<section class="page"><img src="'+src+'" alt="PDF page"></section>').join('')+'</body></html>';
}
function sheriBlobDataUrl(blob){
  return new Promise((resolve,reject)=>{
    const reader=new FileReader();reader.onload=()=>resolve(String(reader.result||''));reader.onerror=()=>reject(reader.error||new Error('Could not read file'));reader.readAsDataURL(blob);
  });
}
function sheriDocumentShell(content){
  return '<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>body{font:14px system-ui,Arial,sans-serif;padding:18px;color:#172033}pre{white-space:pre-wrap;overflow-wrap:anywhere;font:13px ui-monospace,monospace}table{border-collapse:collapse;width:100%}td,th{border:1px solid #d1d5db;padding:6px;text-align:left}img{max-width:100%;height:auto}</style></head><body>'+content+'</body></html>';
}
function sheriOpenDocumentViewer(blob,filename,previewHtml){
  sheriPerfMark('document-preview-open');
  const old=document.getElementById('sheriDocumentViewer');if(old?.__sheriClose)old.__sheriClose();else old?.remove();
  const name=String(filename||'document').replace(/[<>"]/g,'');
  const type=String(blob?.type||'application/octet-stream').toLowerCase();
  const url=URL.createObjectURL(blob);
  const labels={
    print:sheriDocumentText('Print','Imprimer','Gucapa','Chapisha'),
    save:sheriDocumentText('Save','Enregistrer','Bika','Hifadhi'),
    cancel:sheriDocumentText('Cancel','Annuler','Kureka','Ghairi'),
    close:sheriDocumentText('Close','Fermer','Funga','Funga'),
    preparing:sheriDocumentText('Preparing preview…','Préparation de l’aperçu…','Turimo gutegura uko inyandiko igaragara…','Inatayarisha onyesho…')
  };
  const overlay=document.createElement('div');overlay.id='sheriDocumentViewer';
  overlay.style.cssText='position:fixed;inset:0;z-index:100000;background:rgba(9,15,30,.76);display:flex;align-items:center;justify-content:center;padding:10px';
  const panel=document.createElement('section');panel.setAttribute('role','dialog');panel.setAttribute('aria-modal','true');panel.setAttribute('aria-label',sheriDocumentText('Document preview','Aperçu du document','Igaragaza inyandiko','Onyesho la hati'));
  panel.style.cssText='background:#fff;color:#172033;width:min(100%,980px);height:min(96dvh,920px);border-radius:14px;display:flex;flex-direction:column;overflow:hidden;box-shadow:0 20px 70px #0005';
  panel.innerHTML='<header style="display:flex;align-items:center;gap:8px;padding:9px 12px;border-bottom:1px solid #e5e7eb;background:#fff;flex:0 0 auto"><b class="sheri-doc-name" style="min-width:0;flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap"></b><button type="button" data-doc-action="close" aria-label="'+labels.close+'" title="'+labels.close+'" style="border:0;border-radius:9px;background:#010080;color:#F7EB5B;font-weight:700;padding:8px 11px;min-width:40px">✕</button></header><div class="sheri-doc-preview" style="flex:1;min-height:0;background:#eef1f6;overflow:auto"></div><footer style="display:flex;justify-content:center;align-items:center;gap:9px;padding:11px 12px;border-top:1px solid #e5e7eb;background:#fff;flex:0 0 auto;flex-wrap:wrap"><button type="button" data-doc-action="print" style="border:1px solid #010080;border-radius:9px;background:#010080;color:#F7EB5B;font-weight:700;padding:10px 18px">'+labels.print+'</button><button type="button" data-doc-action="save" style="border:1px solid #010080;border-radius:9px;background:#F7EB5B;color:#010080;font-weight:700;padding:10px 18px">'+labels.save+'</button><button type="button" data-doc-action="cancel" style="border:1px solid #010080;border-radius:9px;background:#fff;color:#010080;font-weight:700;padding:10px 18px">'+labels.cancel+'</button></footer>';
  panel.querySelector('.sheri-doc-name').textContent=name;
  const host=panel.querySelector('.sheri-doc-preview'),frame=document.createElement('iframe');
  frame.title='Document preview';frame.style.cssText='display:block;width:100%;height:100%;min-height:100%;border:0;background:#fff';
  frame.setAttribute('sandbox','allow-modals');
  let documentHtml=null,pdfPrintHtml=null,previewReady=false,closed=false;
  const loadingHtml=sheriDocumentShell('<p>'+labels.preparing+'</p>');
  if(previewHtml!==undefined&&previewHtml!==null){
    const raw=String(previewHtml);
    documentHtml=/<html[s>]/i.test(raw)?raw:sheriDocumentShell(raw);
    frame.srcdoc=documentHtml;previewReady=true;
  }else if(type.includes('pdf')){
    frame.srcdoc=loadingHtml;
    if(window.AIBOSX_NATIVE?.printHtml){
      sheriRenderPdfPreviewHtml(blob).then(html=>{
        if(closed)return;documentHtml=html;frame.srcdoc=html;previewReady=true;
      }).catch(error=>{
        if(closed)return;frame.srcdoc=sheriDocumentShell('<p>'+esc(sheriDocumentText('PDF preview could not be prepared. You can still save the original file.','Impossible de préparer l’aperçu PDF. Vous pouvez toujours enregistrer le fichier original.','Ntibyashobotse gutegura PDF. Uracyashobora kubika dosiye y’umwimerere.','Onyesho la PDF halikuweza kutayarishwa. Bado unaweza kuhifadhi faili asili.'))+'</p>');
        sheriToast(error?.message||'PDF preview could not be prepared.','warning');
      });
    }else{frame.removeAttribute('sandbox');frame.src=url;previewReady=true;}
  }else if(type.startsWith('image/')){
    frame.removeAttribute('sandbox');frame.src=url;previewReady=true;
    if(window.AIBOSX_NATIVE?.printHtml){
      sheriBlobDataUrl(blob).then(data=>{
        if(!closed)documentHtml=sheriDocumentShell('<img src="'+data+'" alt="'+esc(name)+'">');
      }).catch(()=>{});
    }
  }else if(type.startsWith('text/')||type.includes('json')||type.includes('csv')||type.includes('xml')||type.includes('html')||type.includes('msword')){
    frame.srcdoc=loadingHtml;
    blob.text().then(value=>{
      if(closed)return;
      if(type.includes('html')||type.includes('msword'))documentHtml=value;
      else documentHtml=sheriDocumentShell('<pre>'+esc(value)+'</pre>');
      frame.srcdoc=documentHtml;previewReady=true;
    }).catch(()=>{
      if(closed)return;documentHtml=sheriDocumentShell('<p>'+esc(sheriDocumentText('Preview unavailable. You can still save this file.','Aperçu indisponible. Vous pouvez toujours enregistrer ce fichier.','Ntibishobotse kwerekana iyi dosiye. Uracyashobora kuyibika.','Onyesho halipatikani. Bado unaweza kuhifadhi faili hii.'))+'</p>');frame.srcdoc=documentHtml;previewReady=true;
    });
  }else{
    documentHtml=sheriDocumentShell('<h3>'+esc(sheriDocumentText('File ready','Fichier prêt','Dosiye iriteguye','Faili iko tayari'))+'</h3><p>'+esc(sheriDocumentText('This file is prepared inside AIBOSX. Use Save to keep it on your device.','Ce fichier est prêt dans AIBOSX. Utilisez Enregistrer pour le conserver sur votre appareil.','Iyi dosiye yateguwe muri AIBOSX. Kanda Bika kugira ngo uyibike ku gikoresho cyawe.','Faili hii imeandaliwa ndani ya AIBOSX. Tumia Hifadhi ili kuiweka kwenye kifaa chako.'))+'</p><p>'+esc(name)+'</p>');
    frame.srcdoc=documentHtml;previewReady=true;
  }
  host.appendChild(frame);overlay.appendChild(panel);document.body.appendChild(overlay);
  let escHandler=null;
  const cleanup=()=>{
    if(closed)return;closed=true;overlay.remove();URL.revokeObjectURL(url);
    if(escHandler)document.removeEventListener('keydown',escHandler);
  };
  overlay.__sheriClose=cleanup;
  panel.addEventListener('click',async event=>{
    const action=event.target.closest('[data-doc-action]')?.dataset.docAction;if(!action)return;
    if(action==='close'||action==='cancel'){cleanup();return}
    if(action==='save'){
      sheriPerfMark('document-save-start');
      try{
        if(window.AIBOSX_NATIVE?.saveFile){
          const bytes=new Uint8Array(await blob.arrayBuffer());let binary='';
          for(let i=0;i<bytes.length;i+=0x8000)binary+=String.fromCharCode(...bytes.subarray(i,i+0x8000));
          window.AIBOSX_NATIVE.saveFile(name,type,btoa(binary));
          return;
        }
        const a=document.createElement('a');a.href=url;a.download=name;document.body.appendChild(a);a.click();a.remove();
      }catch(error){sheriToast(error?.message||'Could not save this file.','error')}
      return;
    }
    if(action==='print'){
      sheriPerfMark('document-print-start');
      if(window.AIBOSX_NATIVE?.printHtml){
        if(type.includes('pdf')){
          try{
            if(!pdfPrintHtml)pdfPrintHtml=await sheriRenderPdfPreviewHtml(blob,true);
            window.AIBOSX_NATIVE.printHtml(name,pdfPrintHtml);
          }catch(error){sheriToast(error?.message||'Could not prepare the full PDF for printing.','error')}
          return;
        }
        if(!documentHtml){sheriToast(labels.preparing,'warning');return}
        try{window.AIBOSX_NATIVE.printHtml(name,documentHtml)}
        catch(error){sheriToast(error?.message||'Could not open the print dialog.','error')}
        return;
      }
      if(!previewReady){sheriToast(labels.preparing,'warning');return}
      try{frame.contentWindow?.focus();frame.contentWindow?.print()}
      catch(error){sheriToast(sheriDocumentText('Printing is not available for this preview. Save the file and print it from your device.','L’impression n’est pas disponible pour cet aperçu. Enregistrez le fichier puis imprimez-le depuis votre appareil.','Gucapa iyi nyandiko ntibishoboka. Bika dosiye hanyuma uyicapire ku gikoresho cyawe.','Uchapishaji haupatikani kwa onyesho hili. Hifadhi faili kisha uchapishe kutoka kwenye kifaa chako.'),'warning')}
    }
  });
  overlay.addEventListener('click',event=>{if(event.target===overlay)cleanup()});
  escHandler=e=>{if(e.key==='Escape'&&!closed)cleanup()};
  document.addEventListener('keydown',escHandler);
  return true;
}
function downloadBlob(blob,filename,previewHtml){
  return sheriOpenDocumentViewer(blob,filename,previewHtml);
}
function sheriPdfOfflineFallback(title,body,filename){
  const note=sheriDocumentText('PDF tools are not available offline. Choose Print, then select Save as PDF in the system print dialog.','Les outils PDF ne sont pas disponibles hors ligne. Choisissez Imprimer, puis Enregistrer au format PDF dans la boîte de dialogue.','Ibikoresho bya PDF ntibiboneka udafite internet. Hitamo Gucapa, hanyuma uhitemo Kubika nka PDF mu idirishya ryo gucapa.','Zana za PDF hazipatikani nje ya mtandao. Chagua Chapisha, kisha uchague Hifadhi kama PDF kwenye kidirisha cha uchapishaji.');
  const html=sheriDocumentShell('<h2>'+esc(title)+'</h2>'+body+'<p class="sub" style="margin-top:24px">'+esc(note)+'</p>');
  downloadBlob(new Blob([html],{type:'text/html'}),String(filename||'document').replace(/\.pdf$/i,'.html'),html);
  sheriToast(sheriDocumentText('Print-ready offline document opened. Use Print → Save as PDF.','Document prêt à imprimer ouvert hors ligne. Utilisez Imprimer → Enregistrer au format PDF.','Inyandiko yiteguye gucapwa yafunguwe udafite internet. Koresha Gucapa → Kubika nka PDF.','Hati tayari kuchapishwa imefunguliwa nje ya mtandao. Tumia Chapisha → Hifadhi kama PDF.'),'warning');
  return true;
}
function sheriInventoryExportHeaders(){
  return [
    sheriDocumentAutoText('Name'),sheriDocumentAutoText('Category'),sheriDocumentAutoText('Cost'),
    sheriDocumentAutoText('Sell Price'),sheriDocumentAutoText('Stock'),sheriDocumentAutoText('Reorder Level'),
    sheriDocumentAutoText('Barcode'),sheriDocumentAutoText('Expiry Date')
  ];
}
function exportCSV(){
  const rows=[sheriInventoryExportHeaders(),...exportRows()];
  const csv=rows.map(r=>r.map(v=>{const s=String(v??'');return /[",\n]/.test(s)?'"'+s.replace(/"/g,'""')+'"':s}).join(',')).join('\n');
  downloadBlob(new Blob([csv],{type:'text/csv'}),'inventory-'+new Date().toISOString().slice(0,10)+'.csv');
}
async function exportExcel(){
  try{
    await sheriEnsureXlsx();
    const rows=[sheriInventoryExportHeaders(),...exportRows()];
    const ws=XLSX.utils.aoa_to_sheet(rows),wb=XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb,ws,sheriDocumentAutoText('Inventory').slice(0,31));
    const bytes=XLSX.write(wb,{bookType:'xlsx',type:'array'});
    const preview=sheriDocumentShell(XLSX.utils.sheet_to_html(ws));
    downloadBlob(new Blob([bytes],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}),'inventory-'+new Date().toISOString().slice(0,10)+'.xlsx',preview);
  }catch(error){
    console.warn('[AIBOS export] Spreadsheet library unavailable; falling back to CSV',error);
    exportCSV();
    sheriToast(sheriDocumentText('Excel is unavailable offline; a CSV copy was prepared instead.','Excel est indisponible hors ligne ; une copie CSV a été préparée.','Excel ntiboneka udafite internet; hateguwe kopi ya CSV.','Excel haipatikani nje ya mtandao; nakala ya CSV imeandaliwa.'),'warning');
  }
}
function exportWord(){
  const rows=exportRows(),headers=sheriInventoryExportHeaders(),locale=sheriDocumentLocale(),title=sheriDocumentAutoText('Inventory');
  const html='<html lang="'+esc(locale)+'" xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40"><head><meta charset="utf-8"><title>'+esc(title)+'</title></head><body><h2>'+esc(state.merchant.name)+' — '+esc(title)+'</h2><table border="1" cellpadding="4" style="border-collapse:collapse"><tr>'+headers.map(h=>'<th>'+esc(h)+'</th>').join('')+'</tr>'+rows.map(r=>'<tr>'+r.map(v=>'<td>'+esc(v)+'</td>').join('')+'</tr>').join('')+'</table></body></html>';
  downloadBlob(new Blob(['\ufeff',html],{type:'application/msword'}),'inventory-'+new Date().toISOString().slice(0,10)+'.doc');
}
async function exportPDF(){
  try{
    await sheriEnsurePdf();
    const doc=new window.jspdf.jsPDF(),locale=sheriDocumentLocale(),title=sheriDocumentAutoText('Inventory');
    if(typeof doc.setLanguage==='function')doc.setLanguage(locale);
    doc.setProperties({title});
    doc.setFontSize(14);
    doc.text(String(state.merchant.name)+' — '+title,14,15);
    doc.autoTable({startY:22,head:[sheriInventoryExportHeaders()],body:exportRows(),styles:{fontSize:8}});
    downloadBlob(doc.output('blob'),'inventory-'+new Date().toISOString().slice(0,10)+'.pdf');
  }catch(error){
    console.warn('[AIBOS export] PDF library unavailable; opening offline print fallback',error);
    const rows=[sheriInventoryExportHeaders(),...exportRows()];
    const table='<table><thead><tr>'+rows[0].map(x=>'<th>'+esc(x)+'</th>').join('')+'</tr></thead><tbody>'+rows.slice(1).map(row=>'<tr>'+row.map(x=>'<td>'+esc(x)+'</td>').join('')+'</tr>').join('')+'</tbody></table>';
    return sheriPdfOfflineFallback(sheriDocumentAutoText('Inventory'),table,'inventory-'+new Date().toISOString().slice(0,10)+'.pdf');
  }
}
// ── Import ───────────────────────────────────────────────────────────────
async function handleImportFile(input){
  const file=input.files[0];if(!file)return;
  const status=document.getElementById('importStatus');
  status.textContent='Reading file…';
  try{
    let items=[];
    if(file.type.startsWith('image/')){
      const dataUrl=await fileToDataUrl(file);
      items=await extractBatchFromImage(dataUrl,status);
    }else if(file.type==='application/pdf'||file.name.toLowerCase().endsWith('.pdf')){
      status.textContent='Loading the PDF reader…';
      const pdfjs=await window.ensurePdfJs();
      status.textContent='Rendering PDF page…';
      const buf=await file.arrayBuffer();
      const pdf=await pdfjs.getDocument({data:buf}).promise;
      const page=await pdf.getPage(1);
      const viewport=page.getViewport({scale:2});
      const canvas=document.createElement('canvas');
      canvas.width=viewport.width;canvas.height=viewport.height;
      await page.render({canvasContext:canvas.getContext('2d'),viewport}).promise;
      const dataUrl=canvas.toDataURL('image/jpeg',0.9);
      items=await extractBatchFromImage(dataUrl,status);
      if(pdf.numPages>1)status.textContent+=` (Note: only the first of ${pdf.numPages} pages was read — import the rest separately if needed.)`;
    }else{
      status.textContent='Loading the spreadsheet reader…';
      await sheriEnsureXlsx();
      if(!window.XLSX)throw new Error('Spreadsheet reader did not initialize.');
      status.textContent='Reading spreadsheet…';
      const buf=await file.arrayBuffer();
      const wb=XLSX.read(buf,{type:'array',cellDates:true});
      const sheet=wb.Sheets[wb.SheetNames[0]];
      const rows=XLSX.utils.sheet_to_json(sheet,{defval:null,raw:true});
      items=await organizeImportRows(rows,status);
    }
    if(!items||!items.length){
      status.textContent=(status.textContent||'')+' No usable product rows were found in that file.';
      input.value='';return;
    }
    showImportPreview(items,status);
  }catch(err){
    status.textContent='Could not read that file. Try a clearer photo, or a standard CSV/Excel export.';
  }
  input.value='';
}
function fileToDataUrl(file){return new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(r.result);r.onerror=reject;r.readAsDataURL(file)})}
async function extractBatchFromImage(dataUrl,status){
  status.textContent='AI is reading the product list from the photo…';
  const {data,error}=await sb.functions.invoke('quick-service',{body:{mode:'extract_batch',image:dataUrl}});
  if(error||!data?.items){status.textContent='Could not read a product list from that photo. Try a clearer, well-lit shot.';return []}
  return data.items;
}
async function organizeImportRows(rows,status){
  if(!rows.length)return [];
  const cleanRows=rows.map(row=>{
    const out={};
    for(const k in row){
      let v=row[k];
      if(typeof v==='string'&&/^\d{4}-\d{2}-\d{2}T/.test(v))v=v.slice(0,10);
      out[k]=v;
    }
    return out;
  });
  status.textContent=`AI is organizing ${cleanRows.length} row(s) into your inventory format…`;
  const {data,error}=await sb.functions.invoke('quick-service',{body:{mode:'organize_import',rows:cleanRows.slice(0,300)}});
  if(error||!data?.items){status.textContent='Could not interpret that spreadsheet\'s columns automatically.';return []}
  return data.items;
}
let pendingImportItems=null;
let pendingImportStatusEl=null;
function showImportPreview(items,status){
  pendingImportItems=items;
  pendingImportStatusEl=status;
  const existing=activeProducts();
  const rows=items.map(it=>{
    const name=(it.name||'').trim();
    const match=name?existing.find(p=>p.name.trim().toLowerCase()===name.toLowerCase()):null;
    const stock=Number(it.stock)||0;
    const tag=!name
      ?'<span class="pill" style="background:#fef2f2;color:#b91c1c">Skipped — no name</span>'
      :match
        ?`<span class="pill" style="background:#eef2ff;color:#3730a3">Merge → +${stock} stock (now ${match.stock+stock})</span>`
        :'<span class="pill" style="background:#f0fdf4;color:#15803d">New product</span>';
    const details=[it.category,it.cost!=null?money(it.cost)+' cost':null,it.sell!=null?money(it.sell)+' sell':null,stock?stock+' stock':null,it.expiry_date?'exp '+it.expiry_date:null]
      .filter(Boolean).map(esc).join(' · ');
    return `<div class="row"><div><b>${esc(name||'(unnamed row)')}</b><div class="sub">${details||'no details read'}</div></div>${tag}</div>`;
  }).join('');
  const newCount=items.filter(it=>it.name&&!existing.find(p=>p.name.trim().toLowerCase()===it.name.trim().toLowerCase())).length;
  const mergeCount=items.filter(it=>it.name&&existing.find(p=>p.name.trim().toLowerCase()===it.name.trim().toLowerCase())).length;
  document.getElementById('importPreviewList').innerHTML=
    `<div class="sub" style="margin-bottom:8px">${newCount} new, ${mergeCount} will merge into existing stock.</div>${rows}`;
  document.getElementById('importPreviewOverlay').style.display='flex';
}
async function confirmImportPreview(){
  const items=pendingImportItems,status=pendingImportStatusEl;
  document.getElementById('importPreviewOverlay').style.display='none';
  pendingImportItems=null;pendingImportStatusEl=null;
  if(items&&status)await mergeImportedProducts(items,status);
}
function cancelImportPreview(){
  document.getElementById('importPreviewOverlay').style.display='none';
  if(pendingImportStatusEl)pendingImportStatusEl.textContent='Import cancelled — nothing was changed.';
  pendingImportItems=null;pendingImportStatusEl=null;
}
async function mergeImportedProducts(items,status){
  let added=0,merged=0,skipped=0;
  for(const raw of items){
    const name=(raw.name||'').trim();
    if(!name){skipped++;continue}
    const existing=activeProducts().find(p=>p.name.trim().toLowerCase()===name.toLowerCase());
    const incomingStock=Number(raw.stock)||0;
    if(existing){
      const previousStock=Number(existing.stock||0),patch={stock:previousStock+incomingStock};
      if(!existing.cost&&raw.cost!=null)patch.cost=Number(raw.cost)||0;
      if(!existing.sell&&raw.sell!=null)patch.sell=Number(raw.sell)||0;
      if(!existing.reorder&&raw.reorder!=null)patch.reorder=Number(raw.reorder)||0;
      if(!existing.barcode&&raw.barcode)patch.barcode=String(raw.barcode);
      if(!existing.expiry_date&&raw.expiry_date)patch.expiry_date=raw.expiry_date;
      Object.assign(existing,patch,{updated_at:sheriNow()});
      await sheriPut('products',existing.id,{merchant_id:state.merchant.id,record:{...existing}});
      await sheriQueue({type:'product_upsert',record:{...existing,stock:previousStock}});
      if(incomingStock>0)await sheriQueue({type:'inventory_adjustment',merchant_id:state.merchant.id,product_id:existing.id,expected_stock:previousStock,quantity_delta:incomingStock,reason:'Imported stock addition',movement_type:'adjustment',source_id:sheriUuid()});
      merged++;
    }else{
      const data={id:sheriUuid(),merchant_id:state.merchant.id,name,
        cat:PRODUCT_CATEGORIES_LIST.includes(raw.category)?raw.category:'Other',
        cost:Number(raw.cost)||0,sell:Number(raw.sell)||0,
        stock:incomingStock,reorder:Number(raw.reorder)||0,
        barcode:raw.barcode?String(raw.barcode):null,
        expiry_date:raw.expiry_date||null,created_at:sheriNow(),updated_at:sheriNow(),deleted:false,created_by:session?.user?.id||null,created_by_name:sheriCurrentActor()};
      state.products.push(data);
      await sheriPut('products',data.id,{merchant_id:state.merchant.id,record:{...data}});
      await sheriQueue({type:'product_upsert',record:{...data,stock:0}});
      if(incomingStock>0)await sheriQueue({type:'inventory_adjustment',merchant_id:state.merchant.id,product_id:data.id,expected_stock:0,quantity_delta:incomingStock,reason:'Imported opening stock',movement_type:'opening_balance',source_id:sheriUuid()});
      added++;
    }
  }
  if(navigator.onLine)await sheriSyncOutbox();
  render();
  status.textContent=`Import done: ${added} new product(s) added, ${merged} merged into existing stock${skipped?`, ${skipped} skipped`:''}. Review prices/categories in Inventory — imported items may need a quick check.`;
}
const PRODUCT_CATEGORIES_LIST=["Food & Grocery","Cosmetics & Beauty","Clothing & Shoes","Phone Accessories","Other"];

// ── Expenses ─────────────────────────────────────────────────────────────
function parseVoiceExpense(transcript){
  const t=String(transcript||'').trim();
  const m=t.match(/(?:amount|for|of)?\s*(\d[\d,.]*)\s*(?:rwf|frw)?\s*$/i);
  if(m)document.getElementById('eAmt').value=Number(m[1].replace(/,/g,''));
  const description=m?t.slice(0,m.index).trim():t;
  if(description)document.getElementById('eDesc').value=description.replace(/^(expense|spent|paid for)\s+/i,'');
}
function toggleExpensePaymentFields(){
  const paid=document.getElementById('ePaymentStatus')?.value!=='unpaid';
  const wrap=document.getElementById('ePaymentAccountWrap'),select=document.getElementById('ePaymentAccount');
  if(wrap)wrap.style.display=paid?'':'none';
  if(select)select.disabled=!paid;
}
function clearExpenseForm(){eDesc.value=eAmt.value='';const mode=document.getElementById('ePaymentStatus');if(mode)mode.value='paid';toggleExpensePaymentFields();const status=document.getElementById('expenseVoiceStatus');if(status)status.textContent='';}
async function addExpense(){
  if(!sheriCan('manage_expenses'))return sheriToast('You do not have permission to record expenses.','error');
  const description=eDesc.value.trim(),amount=+eAmt.value,cat=eCat.value;
  const paymentMode=document.getElementById('ePaymentStatus')?.value||'paid';
  const accountId=document.getElementById('ePaymentAccount')?.value||null;
  if(!description||!Number.isFinite(amount)||amount<=0)return alert('Enter an expense description and a positive amount.');
  if(paymentMode==='paid'&&!accountId)return alert('Choose the cash or bank account used to pay this expense.');
  const paymentAccount=accountId?accAccount(accountId):null;
  if(paymentMode==='paid'&&(!paymentAccount||paymentAccount.type!=='asset'))return alert('Choose a valid cash or bank asset account.');
  if(accPeriodLocked(accToday()))return alert('Today is inside a locked accounting period. Unlock the period before recording this expense.');
  if(!confirm('Record this '+(paymentMode==='paid'?'paid':'unpaid')+' expense?\n'+description+' — '+money(amount)+'\nCategory: '+cat))return;
  const data={id:sheriUuid(),merchant_id:state.merchant.id,description,amount,cat,payment_status:'unpaid',created_at:sheriNow(),created_by:session?.user?.id||null,created_by_name:sheriCurrentActor()};
  state.expenses.push(data);await sheriSaveSnapshot();await sheriQueue({type:'expense_upsert',record:data});
  let warning='';
  try{
    await accEnsureBase();
    const ex=accAccountCode('6000'),payable=accAccountCode('2050');
    if(!ex||!payable)throw new Error('Expense or accrued-expense ledger account is missing.');
    await accPostEntry({date:data.created_at.slice(0,10),description:'Expense '+description,sourceType:'expense',sourceId:data.id,lines:[{accountId:ex.id,debit:amount},{accountId:payable.id,credit:amount}]});
    if(paymentMode==='paid')await accRecordExpensePayment(data,amount,accountId,data.created_at.slice(0,10),null);
    await accAudit('create','expense',data.id,{amount,payment_status:paymentMode});
  }catch(err){warning=' '+sheriLocalizedErrorMessage(err,'The expense was recorded, but its accounting entry needs attention. Review the ledger before retrying.','La dépense a été enregistrée, mais son écriture comptable nécessite une vérification. Contrôlez le grand livre avant de réessayer.','Amafaranga yakoreshejwe yaranditswe, ariko inyandiko yayo mu bitabo by’ibaruramari igomba kugenzurwa. Banza urebe ibitabo mbere yo kongera kugerageza.','Gharama imerekodiwa, lakini ingizo lake la uhasibu linahitaji kuangaliwa. Kagua leja kabla ya kujaribu tena.');console.warn('[Sheri accounting] expense posting failed',err);}
  if(navigator.onLine)sherriSyncKick();clearExpenseForm();render();sheriToast('Expense recorded.'+warning,warning?'warning':'success');
}
async function deleteExpense(id){
  if(!sheriCan('manage_team')||!sheriCan('manage_expenses'))return sheriToast('Only a Manager, Admin or Owner with expense access can delete expenses.','error');
  const expense=state.expenses.find(x=>x.id===id);if(!expense)return;const reason=prompt(sheriLocalized('Reason for deleting this expense (required):','Motif de suppression de cette dépense (obligatoire) :','Impamvu yo gusiba aya mafaranga yakoreshejwe (ni ngombwa):','Sababu ya kufuta gharama hii (inahitajika):'));if(!reason||!reason.trim())return sheriToast('A reason is required to delete an expense.','error');
  if(!confirm(sheriLocalized('Delete this expense?\nReason: ','Supprimer cette dépense ?\nMotif : ','Ushaka gusiba aya mafaranga yakoreshejwe?\nImpamvu: ','Unataka kufuta gharama hii?\nSababu: ')+reason.trim()))return;
  expense.deleted=true;expense.deleted_at=sheriNow();expense.deleted_by=session?.user?.id||null;expense.delete_reason=reason.trim();await sheriPut('expenses',id,{merchant_id:state.merchant.id,record:{...expense}});await sheriSaveSnapshot();
  await sheriQueue({type:'expense_delete',id,merchant_id:state.merchant.id,reason:reason.trim(),deleted_at:expense.deleted_at,deleted_by:expense.deleted_by});
  await accAudit('delete','expense',id,{reason:reason.trim(),description:expense.description,amount:expense.amount});
  if(navigator.onLine)await sheriSyncOutbox();
  render();
}
function renderExpenses(){
  const search=document.getElementById('expenseSearchHost');if(search)search.innerHTML=sheriSearchControl('expenses','expenseTable','Search expenses by description, category, amount, date or user',state.expenses.flatMap(e=>[e.description,e.cat,sheriRecordActor(e)]));
  const paymentSelect=document.getElementById('ePaymentAccount');if(paymentSelect)paymentSelect.innerHTML=accCashAccountOptions();
  toggleExpensePaymentFields();
  const rows=state.expenses.filter(e=>sheriDateInReportRange(e.created_at)).slice().sort((a,b)=>String(b.created_at||'').localeCompare(String(a.created_at||'')));
  document.getElementById('expenseTable').innerHTML=rows.length?`<table class="table"><tr><th>Date</th><th>Description</th><th>Category</th><th>Amount</th><th>Payment status</th><th>User</th><th>Reason / actions</th></tr>${rows.map(e=>`<tr style="${e.deleted?'opacity:.65;text-decoration:line-through':''}"><td>${new Date(e.created_at).toLocaleString()}</td><td>${esc(e.description)}${e.deleted?`<div class="sub">Voided: ${esc(e.delete_reason||'No reason recorded')}</div>`:''}</td><td>${esc(e.cat)}</td><td>${money(e.amount)}</td><td>${e.deleted?'—':esc(accExpenseStatus(e))}</td><td>${esc(sheriRecordActor(e))}</td><td>${e.deleted?'Voided':(sheriCan('manage_team')&&sheriCan('manage_expenses')?`<button class="btn small danger" onclick="deleteExpense('${e.id}')">Void</button>`:'')}</td></tr>`).join('')}</table>`:'<div class="empty">No expenses in the selected date range.</div>';
}

// ── Customers ────────────────────────────────────────────────────────────
function parseVoiceCustomer(transcript){
  const t=String(transcript||'').trim(),phone=t.match(/(?:\+?250\s*7\d{8}|0?7\d{8})/);
  if(phone)document.getElementById('cPhone').value=phone[0].replace(/\s+/g,'');
  const name=t.replace(phone?phone[0]:'','').replace(/^(customer|name|add customer)\s*[:,-]?\s*/i,'').trim();
  if(name)document.getElementById('cName').value=name;
}
function clearCustomerForm(){['cName','cPhone','cNotes'].forEach(id=>document.getElementById(id).value='');const s=document.getElementById('customerVoiceStatus');if(s)s.textContent='';}
async function addCustomer(){
  if(!sheriCan('manage_customers'))return sheriToast('You do not have permission to add customers.','error');
  const name=document.getElementById('cName').value.trim();
  const phone=document.getElementById('cPhone').value.trim();
  const notes=document.getElementById('cNotes').value.trim();
  const credit_limit=Number(document.getElementById('cCreditLimit')?.value||0);
  if(!name)return alert('Enter a customer name.');
  if(!confirm('Add this customer?\n'+name+(phone?'\n'+phone:'')))return;
  const data={id:sheriUuid(),merchant_id:state.merchant.id,name,phone:phone||null,notes:notes||null,credit_limit,created_at:sheriNow(),created_by:session?.user?.id||null,created_by_name:sheriCurrentActor(),deleted:false};
  state.customers.push(data);await sheriSaveSnapshot();
  await sheriQueue({type:'customer_upsert',record:data});
  if(navigator.onLine)await sheriSyncOutbox();
  clearCustomerForm();sheriToast('Customer added.');if(document.getElementById('cCreditLimit'))document.getElementById('cCreditLimit').value='0';
  render();
}
async function toggleCustomerStatus(id){
  if(!sheriCan('manage_team')||!sheriCan('manage_customers'))return sheriToast('You do not have permission to change customer status.','error');const c=customer(id);if(!c)return;const action=c.deleted?'activate':'cancel',reason=prompt('Reason to '+action+' customer '+c.name+' (required):');if(!reason||reason.trim().length<3)return sheriToast('A clear reason is required.','error');c.deleted=!c.deleted;c.updated_at=sheriNow();c.updated_by=session?.user?.id||null;c.status_reason=reason.trim();await sheriPut('customers',id,{merchant_id:state.merchant.id,record:{...c}});await sheriQueue({type:'customer_upsert',record:{...c}});await accAudit(action,'customer',id,{reason:reason.trim(),name:c.name});if(navigator.onLine)await sheriSyncOutbox();render();
}
async function deleteCustomer(id){
  if(!sheriCan('manage_team')||!sheriCan('manage_customers'))return sheriToast('Only a Manager, Admin or Owner with customer access can remove customers.','error');
  const c=customer(id);if(!c)return;
  const reason=prompt('Reason for removing this customer (required):');if(!reason||reason.trim().length<3)return sheriToast('A clear reason is required.','error');
  if(!confirm('Remove '+c.name+'? Past sales remain on record.\nReason: '+reason.trim()))return;
  c.deleted=true;await sheriSaveSnapshot();
  await sheriQueue({type:'customer_delete',id});
  await accAudit('delete','customer',id,{reason:reason.trim(),name:c.name});
  if(navigator.onLine)await sheriSyncOutbox();
  render();
}
function renderCustomers(){
  const stats=customerStats(),byId=new Map(stats.map(x=>[x.id,x]));const rows=(state.customers||[]);const search=document.getElementById('customerSearchHost');if(search)search.innerHTML=sheriSearchControl('customers','customerTable','Search customers by name, phone or user',(state.customers||[]).flatMap(c=>[c.name,c.phone,sheriRecordActor(c)]));
  document.getElementById('customerTable').innerHTML=rows.length?`<table class="table"><tr><th>Name</th><th>Phone</th><th>Revenue</th><th>Credit limit</th><th>Visits</th><th>Last purchase</th><th>User</th><th>Status / actions</th></tr>${rows.map(raw=>{const c=byId.get(raw.id)||{revenue:0,visits:0,lastPurchase:null};return `<tr style="${raw.deleted?'opacity:.6':''}"><td>${esc(raw.name)}</td><td>${esc(raw.phone||'—')}</td><td>${money(c.revenue)}</td><td>${money(raw.credit_limit||0)}</td><td>${c.visits}</td><td>${c.lastPurchase?new Date(c.lastPurchase).toLocaleDateString():'—'}</td><td>${esc(sheriRecordActor(raw))}</td><td>${raw.deleted?'Inactive':'Active'} ${sheriCan('manage_team')&&sheriCan('manage_customers')?`<button class="btn small secondary" onclick="editCustomer('${raw.id}')">Edit</button><button class="btn small ${raw.deleted?'secondary':'danger'}" onclick="toggleCustomerStatus('${raw.id}')">${raw.deleted?'Activate':'Cancel'}</button>`:''}</td></tr>`}).join('')}</table>`:'<div class="empty">No customers added yet — most sales can stay anonymous, add a customer here only when you want Shericeri to track them individually.</div>';
}
function renderForecast(){
  const rev=revenueTrend(),prof=dailyProfitTrend();
  const arrow=d=>d==='up'||d==='improving'?'📈':d==='down'||d==='worsening'?'📉':'➖';
  const pctText=rev.changePct==null?'':` (${rev.changePct>0?'+':''}${rev.changePct.toFixed(2)}%)`;
  document.getElementById('forecastTrends').innerHTML=`
    <div>${arrow(rev.direction)} <b>Revenue:</b> ${money(rev.recentRevenue)} this week vs ${money(rev.priorRevenue)} last week${pctText} — trending <b>${rev.direction}</b></div>
    <div style="margin-top:8px">${arrow(prof.direction)} <b>Profit:</b> ${money(prof.recentProfit)} this week vs ${money(prof.priorProfit)} last week — <b>${prof.direction}</b></div>
    <div class="sub" style="margin-top:8px">Based on the last 7 days vs the 7 days before that. Needs at least a couple weeks of sales history to be meaningful.</div>`;
  const forecast=restockForecast();
  document.getElementById('forecastRestock').innerHTML=forecast.length?`<table class="table"><tr><th>Product</th><th>Stock</th><th>Est. days left</th></tr>${forecast.map(f=>`<tr><td>${esc(f.name)}</td><td>${f.stock}</td><td>${f.daysUntilStockout<1?'Today':Math.round(f.daysUntilStockout)+' days'}</td></tr>`).join('')}</table>`:'<div class="empty">Nothing projected to run out soon — or not enough recent sales history yet to estimate.</div>';
}

// ── Settings ─────────────────────────────────────────────────────────────
let teamLoadedForMerchant=null;
let teamDeviceSessions=[];
async function loadTeamMembers(force=false){
 if(!state.merchant||!sb)return;if(!force&&teamLoadedForMerchant===state.merchant.id)return;teamLoadedForMerchant=state.merchant.id;
 try{const {data,error}=await sb.from('merchant_members').select('id,merchant_id,user_id,full_name,username,email,phone,role,permissions,responsibility,status,created_at,last_login_at').eq('merchant_id',state.merchant.id).order('created_at',{ascending:false});if(error)throw error;state.teamMembers=data||[];state.currentMembership=state.teamMembers.find(x=>x.user_id===session?.user?.id)||null;const can=state.merchant.user_id===session?.user?.id||state.currentMembership?.role==='admin'||(state.currentMembership?.role==='manager'&&state.currentMembership?.permissions?.manage_team===true);const card=document.getElementById('teamAccessCard');if(card)card.style.display=can?'block':'none';renderTeamMembers();renderTeamAuditTrail();await loadTeamDevices()}catch(e){teamLoadedForMerchant=null;console.warn('[AIBOS team]',e)}
}
function renderTeamMembers(){
 const host=document.getElementById('teamMembersTable');if(!host)return;
 const rows=state.teamMembers||[];
 host.innerHTML=rows.length?`
 <table class="table" style="min-width:850px">
 <tr><th>Name</th><th>Login details</th><th>Role</th><th>Responsibilities</th><th>Status</th><th>Actions</th></tr>
 ${rows.map(m=>`<tr>
 <td>${esc(m.full_name)}</td>
 <td>${esc([m.email,m.phone,m.username].filter(Boolean).join(' · ')||'—')}</td>
 <td>${esc(m.role)}</td>
 <td>${esc(m.responsibility||'—')}</td>
 <td>${m.status==='active'?'Enabled':m.status==='suspended'?'Disabled':esc(m.status)}</td>
 <td><div class="actions">
 <button class="btn small secondary" onclick="editTeamMember('${esc(m.id)}')">Edit access</button>
 <button class="btn small secondary" onclick="resetTeamMemberPin('${esc(m.id)}')">Reset PIN</button>
 <button class="btn small ${m.status==='active'?'danger':'secondary'}" onclick="toggleTeamMemberStatus('${esc(m.id)}')">${m.status==='active'?'Disable':'Enable'}</button>
 </div></td>
 </tr>`).join('')}
 </table>
 <div class="field-help">Suspending a staff account preserves its historical sales and audit records. Reactivation restores its assigned permissions.</div>`:'<div class="empty">No team members added yet.</div>';
}
function renderTeamAuditTrail(){
 const host=document.getElementById('teamAuditTrail');if(!host)return;
 if(!sheriCan('view_audit_log')){host.innerHTML='';return;}
 const amountKeys=/^(amount|total|price|quantity|qty|balance|cost|paid|received|debit|credit|value|count|stock|before_amount|after_amount)$/i;
 const numericAmounts=details=>{
  const found=[];
  const visit=obj=>{
   if(!obj||typeof obj!=='object')return;
   Object.entries(obj).forEach(([k,v])=>{
    if(amountKeys.test(k)){
     if(typeof v==='number'&&Number.isFinite(v))found.push(v);
     else if(typeof v==='string'&&v.trim()!==''&&/^-?\d+(?:[,.]\d+)?$/.test(v.trim()))found.push(Number(v.replace(/,/g,'')));
    }else if(v&&typeof v==='object')visit(v);
   });
  };
  visit(details||{});
  return [...new Set(found)].map(v=>new Intl.NumberFormat(undefined,{maximumFractionDigits:6}).format(v)).join(' · ')||'—';
 };
 const rows=(state.auditLog||[]).slice().sort((a,b)=>String(b.created_at||'').localeCompare(String(a.created_at||''))).slice(0,30);
 host.innerHTML='<h3>Recent audit trail</h3>'+ (rows.length?'<table class="table" style="min-width:820px"><tr><th>Time</th><th>User</th><th>Action</th><th>Record</th><th>Reason</th><th>Amount</th></tr>'+rows.map(x=>'<tr><td>'+esc(x.created_at?new Date(x.created_at).toLocaleString():'—')+'</td><td>'+esc(x.details?.actor_name||x.actor_user_id||sheriDocumentAutoText('Owner'))+'</td><td>'+esc(x.action)+'</td><td>'+esc(x.entity_type)+' · '+esc(x.entity_id||'—')+'</td><td>'+esc(x.reason||x.details?.reason||'—')+'</td><td>'+esc(numericAmounts(x.details))+'</td></tr>').join('')+'</table>':'<div class="empty">No audited changes have been recorded yet.</div>');
}
async function loadTeamDevices(){
 const host=document.getElementById('teamDevicesTable');if(!host)return;
 if(!sheriCan('manage_team')){host.innerHTML='';teamDeviceSessions=[];return;}
 const {data,error}=await sb.rpc('shericeri_list_device_sessions',{p_merchant_id:state.merchant.id});
 if(error)throw error;
 if(data?.ok===false)throw new Error(data.error||'The server did not authorize device-session access.');
 teamDeviceSessions=Array.isArray(data)?data:[];
 renderTeamDevices();
}
function renderTeamDevices(){
 const host=document.getElementById('teamDevicesTable');if(!host)return;
 const rows=teamDeviceSessions||[];
 host.innerHTML=rows.length?'<table class="table" style="min-width:760px"><tr><th>Staff member</th><th>Device</th><th>Platform</th><th>Last seen</th><th>Status</th><th>Action</th></tr>'+
 rows.map(d=>'<tr><td>'+esc(d.member_name||d.role||'Staff')+' · '+esc(d.role||'')+'</td><td>'+esc(d.device_name||'Unknown device')+'</td><td>'+esc(d.platform||'—')+'</td><td>'+esc(d.last_seen_at?new Date(d.last_seen_at).toLocaleString():'—')+'</td><td>'+(d.revoked_at?'Revoked':!d.auth_session_active?'Signed out / expired':d.current?'Current session':'Active')+'</td><td>'+(d.revoked_at||!d.auth_session_active||d.current?'—':'<button class="btn small danger" onclick="revokeTeamDeviceSession(\''+esc(d.session_id)+'\')">Revoke session</button>')+'</td></tr>').join('')+'</table>':'<div class="empty">No staff device sessions have been registered yet.</div>';
}
async function revokeTeamDeviceSession(sessionId){
 if(!sessionId||!confirm('Revoke this device session? It will lose access on its next server request.'))return;
 try{
  const {data,error}=await sb.rpc('shericeri_revoke_device_session',{p_merchant_id:state.merchant.id,p_session_id:sessionId});
  if(error||!data?.ok)throw error||new Error('The device session could not be revoked.');
  await loadTeamDevices();
  const status=document.getElementById('teamStatus');if(status)status.textContent=sheriLocalized('Device session revoked. Its next server request will be denied.','La session de cet appareil a été révoquée. Sa prochaine requête au serveur sera refusée.','Isesheni y’iki gikoresho yahagaritswe. Ubutumwa bukurikira bwoherezwa kuri seriveri buzakwa.');
 }catch(e){console.warn('[Device session revocation]',e);const status=document.getElementById('teamStatus');if(status)status.textContent=sheriSafeErrorMessage(e,'The device session could not be revoked.','La session de cet appareil n’a pas pu être révoquée.','Isesheni y’iki gikoresho ntiyahagaritswe.','Kikao cha kifaa hakikuweza kufutwa.');}
}
async function sheriTeamFunctionError(error,data,fallback='The team request could not be completed.'){
 let message=data?.error||'';
 if(error?.context){
  try{const response=typeof error.context.clone==='function'?error.context.clone():error.context;const body=await response.json();message=body?.error||message;}catch(_){}
 }
 return new Error(message||error?.message||fallback);
}
function closeTeamMemberEdit(){document.getElementById('teamMemberEditModal')?.remove();}
async function editTeamMember(id){
 const m=(state.teamMembers||[]).find(x=>x.id===id);if(!m)return;
 if(!sheriCan('manage_team'))return sheriToast('You do not have permission to manage team access.','error');
 const permissionOptions=[
  ['view_sales','View sales'],['create_sale','Record sales'],['manage_sales','Edit / void sales'],
  ['view_inventory','View inventory'],['manage_inventory','Manage inventory'],['view_inventory_costs','View inventory costs'],
  ['view_expenses','View expenses'],['manage_expenses','Manage expenses'],
  ['view_financial_reports','View financial reports'],['manage_finance','Manage accounting and finance'],['manage_payroll','Manage payroll and employee records'],
  ['view_customers','View customers'],['manage_customers','Manage customers'],
  ['view_suppliers','View suppliers'],['manage_suppliers','Manage suppliers'],
  ['view_audit_log','View audit trail'],['manage_team','Manage team access']
 ];
 const selected=m.permissions||{};
 const modal=document.createElement('div');modal.id='teamMemberEditModal';
 modal.style.cssText='position:fixed;inset:0;z-index:1600;background:#11182799;display:flex;align-items:center;justify-content:center;padding:14px;overflow:auto';
 modal.innerHTML=`<div class="card" style="width:min(680px,100%);max-height:92vh;overflow:auto;background:white">
  <div class="top"><div><h2>Edit team access</h2><div class="sub">${esc(m.full_name)} · Changes apply on the next server request</div></div><button class="btn secondary" type="button" onclick="closeTeamMemberEdit()">Close</button></div>
  <div class="formgrid" style="grid-template-columns:1fr 1fr">
   <div><label>Full legal name</label><input id="teamEditName" minlength="3" maxlength="120" value="${esc(m.full_name)}" placeholder="As shown on official ID"><div class="field-help">Use at least two name parts. Existing names can remain unchanged while updating access.</div></div>
   <div><label>Role</label><select id="teamEditRole"><option value="cashier">Cashier</option><option value="inventory">Inventory</option><option value="accountant">Accountant</option><option value="manager">Manager</option><option value="admin">Admin</option><option value="custom">Custom</option></select></div>
   <div><label>Email</label><input id="teamEditEmail" type="email" value="${esc(m.email||'')}" placeholder="Optional"></div>
   <div><label>Phone (international format)</label><input id="teamEditPhone" value="${esc(m.phone||'')}" placeholder="+250…"></div>
   <div><label>Username</label><input id="teamEditUsername" value="${esc(m.username||'')}" placeholder="Optional"></div>
   <div><label>Responsibilities</label><input id="teamEditResponsibility" value="${esc(m.responsibility||'')}" placeholder="e.g. Cashier, stock counts"></div>
  </div>
  <details style="margin-top:14px;border:1px solid var(--line);border-radius:10px;padding:12px" open>
   <summary style="font-weight:700;cursor:pointer">Permissions — select or clear responsibilities</summary>
   <div class="formgrid" style="grid-template-columns:1fr 1fr;margin-top:10px">
    ${permissionOptions.map(([key,label])=>'<label style="display:flex;align-items:center;gap:8px;margin:0"><input type="checkbox" class="team-edit-permission" value="'+key+'" '+(selected[key]===true?'checked':'')+' style="width:auto">'+esc(label)+'</label>').join('')}
   </div>
  </details>
  <div class="actions" style="justify-content:flex-end;margin-top:16px"><button class="btn secondary" type="button" onclick="closeTeamMemberEdit()">Cancel</button><button class="btn" type="button" onclick="saveTeamMemberEdit('${esc(m.id)}')">Save access</button></div>
  <div id="teamEditStatus" class="sub" style="margin-top:8px"></div>
 </div>`;
 document.body.appendChild(modal);
 const role=document.getElementById('teamEditRole');if(role)role.value=m.role||'cashier';
}async function saveTeamMemberEdit(id){
 const m=(state.teamMembers||[]).find(x=>x.id===id);if(!m)return;
 const get=id=>document.getElementById(id)?.value?.trim()||'';
 const full_name_raw=get('teamEditName'),full_name=sheriNormalizeFullLegalName(full_name_raw)||(full_name_raw===String(m.full_name||'').trim()?full_name_raw:''),email=get('teamEditEmail'),phone=get('teamEditPhone'),username=get('teamEditUsername'),role=get('teamEditRole'),responsibility=get('teamEditResponsibility');
 const permissions={};
 document.querySelectorAll('.team-edit-permission:checked').forEach(el=>permissions[el.value]=true);
 if(!full_name)return sheriToast('Enter the staff member’s full legal name (at least two name parts).','error');if(!full_name||full_name.length<2)return sheriToast('Enter the staff member’s full name.','error');
 if(!email&&!phone)return sheriToast('Keep at least one login method: email or phone.','error');
 if(role==='manager'){permissions.manage_team=true;permissions.manage_sales=true;permissions.view_audit_log=true;}
 const status=document.getElementById('teamEditStatus');if(status)status.textContent='Updating staff access…';
 try{
  const {data,error}=await sb.functions.invoke('team-access',{body:{action:'update_member',merchant_id:state.merchant.id,member_id:id,full_name,email,phone,username,role,responsibility,permissions,status:m.status}});
  if(error||!data?.ok)throw await sheriTeamFunctionError(error,data,'Could not update team access.');
  closeTeamMemberEdit();
  const teamStatus=document.getElementById('teamStatus');if(teamStatus)teamStatus.textContent='Staff access updated. Permission changes take effect on the next data request.';
  await loadTeamMembers(true);
 }catch(e){if(status)status.textContent=sheriLocalizedErrorMessage(e,'Could not update team access. Refresh and try again.','Impossible de mettre à jour les accès de l’équipe. Actualisez et réessayez.','Ntibyashobotse kuvugurura uburenganzira bw’abakozi. Ongera uvugurure ugerageze nanone.','Haikuwezekana kusasisha ufikiaji wa timu. Onyesha upya kisha ujaribu tena.')}
}async function resetTeamMemberPin(id){
 const m=(state.teamMembers||[]).find(x=>x.id===id);if(!m)return;
 if(!sheriCan('manage_team'))return sheriToast('Only an authorized Manager, Admin or Owner can reset a staff PIN.','error');
 const pin=prompt('Set a new 6–8 digit PIN for '+m.full_name+':');
 if(pin===null)return;
 if(!/^\d{6,8}$/.test(pin.trim()))return sheriToast('The new PIN must contain 6 to 8 digits.','error');
 const status=document.getElementById('teamStatus');if(status)status.textContent='Resetting staff PIN securely…';
 try{
  const {data,error}=await sb.functions.invoke('team-access',{body:{
   action:'update_member',merchant_id:state.merchant.id,member_id:id,full_name:m.full_name,
   email:m.email||null,phone:m.phone||null,username:m.username||null,role:m.role,
   responsibility:m.responsibility||'',permissions:m.permissions||{},status:m.status,pin:pin.trim()
  }});
  if(error||!data?.ok)throw await sheriTeamFunctionError(error,data,'Could not reset the staff PIN.');
  if(status)status.textContent='PIN reset successfully. Give the new PIN to the employee privately.';
  sheriToast('Staff PIN reset successfully.');
 }catch(e){if(status)status.textContent=sheriLocalizedErrorMessage(e,'Could not reset the staff PIN. Verify the team member and try again.','Impossible de réinitialiser le code PIN du membre. Vérifiez le membre et réessayez.','Ntibyashobotse gusubiramo PIN y’umukozi. Ongera ugenzure uwo mukozi ugerageze nanone.','Haikuwezekana kuweka upya PIN ya mfanyakazi. Hakiki mfanyakazi kisha ujaribu tena.')}
}
async function toggleTeamMemberStatus(id){
 const m=(state.teamMembers||[]).find(x=>x.id===id);if(!m)return;
 const status=m.status==='active'?'suspended':'active';
 if(!confirm((status==='suspended'?'Disable':'Enable')+' '+m.full_name+'? '+(status==='suspended'?'They will no longer be able to access this business.':'Their existing permissions will be restored.')))return;
 try{
  const {data,error}=await sb.functions.invoke('team-access',{body:{action:'update_member',merchant_id:state.merchant.id,member_id:id,full_name:m.full_name,role:m.role,responsibility:m.responsibility||'',permissions:m.permissions||{},status}});
  if(error||!data?.ok)throw await sheriTeamFunctionError(error,data,'Could not update staff status.');
  await loadTeamMembers(true);
  const statusEl=document.getElementById('teamStatus');if(statusEl)statusEl.textContent=m.full_name+' is now '+status+'.';
 }catch(e){const statusEl=document.getElementById('teamStatus');if(statusEl)statusEl.textContent=e?.message||'Could not update staff status.';}
}
async function createTeamMember(){const status=document.getElementById('teamStatus');try{const full_name=sheriNormalizeFullLegalName(document.getElementById('teamFullName').value),username=document.getElementById('teamUsername').value.trim(),email=document.getElementById('teamEmail').value.trim(),phone=sheriNormalizeAuthPhone(document.getElementById('teamPhone').value),pin=document.getElementById('teamPin').value.trim(),role=document.getElementById('teamRole').value,responsibility=document.getElementById('teamResponsibility').value.trim();if(!full_name)throw new Error('Enter the staff member’s full legal name as shown on official identification (at least two name parts).');if(!phone)throw new Error('A valid staff phone number is required. Use +250… or an international number.');if(!/^\d{6,8}$/.test(pin))throw new Error('Enter a 6–8 digit staff PIN.');const sales=document.getElementById('teamSales').checked,inventory=document.getElementById('teamInventory').checked,expenses=document.getElementById('teamExpenses').checked,reports=document.getElementById('teamReports').checked,finance=document.getElementById('teamFinance').checked,customers=document.getElementById('teamCustomers').checked,suppliers=document.getElementById('teamSuppliers').checked,audit=document.getElementById('teamAudit').checked;const permissions={view_sales:sales,create_sale:sales,manage_sales:role==='manager'||document.getElementById('teamSalesManage').checked,view_inventory:sales||inventory,manage_inventory:inventory,view_inventory_costs:document.getElementById('teamInventoryCosts').checked,view_expenses:expenses,manage_expenses:expenses,view_financial_reports:reports,manage_finance:finance,view_customers:customers,manage_customers:customers,view_suppliers:suppliers,manage_suppliers:suppliers,view_audit_log:role==='manager'||audit,manage_team:role==='manager'||document.getElementById('teamManage').checked};status.textContent='Creating secure team login…';const {data,error}=await sb.functions.invoke('team-access',{body:{action:'create_member',merchant_id:state.merchant.id,full_name,username,email,phone,pin,role,permissions,responsibility}});if(error||!data?.ok)throw await sheriTeamFunctionError(error,data,'Could not create member.');status.textContent=data.reused_existing_auth_user?'Existing account linked to this business. The employee can use their existing phone number and the new staff PIN.':'Team member created. They can sign in using their phone number and PIN.';['teamFullName','teamUsername','teamEmail','teamPhone','teamPin','teamResponsibility'].forEach(id=>document.getElementById(id).value='');await loadTeamMembers(true)}catch(e){status.textContent=sheriLocalizedErrorMessage(e,'Could not create team member. Review the details and try again.','Impossible de créer le membre du personnel. Vérifiez les informations et réessayez.','Ntibyashobotse kongeraho umukozi. Ongera ugenzure amakuru ugerageze nanone.','Imeshindwa kuunda mfanyakazi. Kagua maelezo kisha ujaribu tena.')}}async function signInWithTeamPin(){try{if(!sb)await sheriInitSupabase();const merchant_code=document.getElementById('staffMerchantCode').value.trim(),rawIdentifier=document.getElementById('staffIdentifier').value.trim(),identifier=/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(rawIdentifier)?rawIdentifier.toLowerCase():sheriNormalizeAuthPhone(rawIdentifier),pin=document.getElementById('staffPin').value.trim();if(!/^\d{1,6}$/.test(merchant_code)||!identifier||pin.length<6||pin.length>8||!/^[0-9]+$/.test(pin))return setAuthStatus('Enter your business ID, valid phone number or email address, and 6–8 digit PIN.',true);setAuthStatus('Verifying team access…');const {data,error}=await sb.functions.invoke('team-access',{body:{action:'login_with_pin',merchant_code,identifier,pin}});if(error||!data?.token_hash)throw error||new Error(data?.error||'Sign-in failed');const credentials={token_hash:data.token_hash,type:'email'};const {data:authData,error:authError}=await sb.auth.verifyOtp(credentials);if(authError)throw authError;if(!authData?.session)throw new Error('Secure session could not be established.');window.__teamLoginMerchantId=data.merchant_id;setAuthStatus('Signed in. Loading your workspace…');await onAuthed(authData.session)}catch(e){setAuthStatus(e?.message||'Team sign-in failed.',true)}}
async function saveSettings(){const name=document.getElementById('setName').value.trim()||'Merchant',category=document.getElementById('setCat').value,tin=document.getElementById('setTin').value.trim()||null,fiscalYear=document.getElementById('setFiscalYear').value||null,country=document.getElementById('setCountry').value,currency=document.getElementById('setCurrency').value;if(!country||!currency)return alert('Country and currency are required.');const oldCurrency=state.merchant.currency||'RWF';Object.assign(state.merchant,{name,category,tin,fiscal_year:fiscalYear?Number(fiscalYear):null,country,currency,updated_at:sheriNow()});await sheriSaveSnapshot();await sheriQueue({type:'merchant_upsert',record:{...state.merchant}});if(navigator.onLine)await sheriSyncOutbox();render();alert(oldCurrency!==currency?'Settings saved. Existing numeric amounts were not converted; the new currency is now used for display and new transactions.':(navigator.onLine?'Settings saved.':'Settings saved offline — they will sync automatically.'));}
async function seedDemoData(){
  if(!confirm('Add sample products so you can test the app? This will not remove existing data.'))return;
  const items=[
    {name:'Vaseline 250ml',cat:'Cosmetics & Beauty',cost:1800,sell:2500,stock:18,reorder:8},
    {name:'Lipstick',cat:'Cosmetics & Beauty',cost:2200,sell:3500,stock:6,reorder:8},
    {name:'Body Lotion',cat:'Cosmetics & Beauty',cost:3500,sell:5000,stock:12,reorder:5},
    {name:'Phone Case',cat:'Phone Accessories',cost:1800,sell:3000,stock:15,reorder:5},
    {name:'Rice 5kg',cat:'Food & Grocery',cost:6500,sell:8000,stock:9,reorder:4},
    {name:'T-Shirt',cat:'Clothing & Shoes',cost:7000,sell:11000,stock:7,reorder:3}
  ];
  for(const it of items){
    const initialStock=Number(it.stock||0),data={id:sheriUuid(),merchant_id:state.merchant.id,...it,created_at:sheriNow(),updated_at:sheriNow(),deleted:false,created_by:session?.user?.id||null,created_by_name:sheriCurrentActor()};
    state.products.push(data);
    await sheriPut('products',data.id,{merchant_id:state.merchant.id,record:{...data}});
    await sheriQueue({type:'product_upsert',record:{...data,stock:0}});
    if(initialStock>0)await sheriQueue({type:'inventory_adjustment',merchant_id:state.merchant.id,product_id:data.id,expected_stock:0,quantity_delta:initialStock,reason:'Demo opening stock',movement_type:'opening_balance',source_id:sheriUuid()});
  }
  if(navigator.onLine)await sheriSyncOutbox();
  render();
  alert(navigator.onLine?'Sample products added.':'Sample products added offline — they will sync automatically when connected.');
}

// ── Backup / restore ─────────────────────────────────────────────────────
function exportData(){
  const blob=new Blob([JSON.stringify(state,null,2)],{type:'application/json'});
  downloadBlob(blob,`ai-merchant-os-backup-${new Date().toISOString().slice(0,10)}.json`);
}
function importData(input){
  // P0 safety hold: the legacy importer can replace source records outside
  // audited transaction/stock workflows and detach accounting history.
  // Keep export available; restore stays disabled until a server-side atomic restore workflow
  // preserves IDs, references, journals, stock, payments, audit data
  // and pending outbox/idempotency operations.
  const lang=window.AIBOS_I18N?.getLanguage?.()||'en';
  const messages={
    en:'Backup import is temporarily paused to protect your accounting and inventory history. Your existing data has not been changed. Backup export remains available. Restore will return after a verified, atomic restore process is implemented.',
    rw:'Kwinjiza kopi y’amakuru byahagaritswe by’agateganyo kugira ngo turinde amateka y’ibaruramari n’ububiko. Amakuru yawe asanzwe ntiyahinduwe. Gukuramo kopi biracyakora. Kugarura amakuru bizongera kuboneka nyuma yo gushyiraho uburyo bwizewe kandi bukora icyarimwe.',
    fr:'L’importation des sauvegardes est temporairement suspendue afin de protéger votre historique comptable et vos stocks. Vos données existantes n’ont pas été modifiées. L’exportation reste disponible. La restauration sera réactivée après la mise en place d’un processus atomique et vérifié.',
    sw:'Uingizaji wa nakala rudufu umesitishwa kwa muda ili kulinda historia ya uhasibu na hesabu ya bidhaa. Data yako iliyopo haijabadilishwa. Utoaji wa nakala bado unapatikana. Urejeshaji utawezeshwa tena baada ya kutekeleza mchakato salama wa pamoja uliothibitishwa.'
  };
  alert(messages[lang]||messages.en);
  if(input)input.value='';
}
let attachedImage=null; // {dataUrl, mimeType}
let attachedAdvisorFile=null; // {name,text}
function toggleAdvisorUploadMenu(){
  const wrap=document.getElementById('advisorUploadWrap');
  if(wrap)wrap.classList.toggle('open');
}
function handleAdvisorImage(input){
  const file=input.files[0];if(!file)return;
  if(!file.type.startsWith('image/')){alert('Please choose an image file.');input.value='';return}
  if(file.size>4*1024*1024){alert('Please choose an image under 4MB.');input.value='';return}
  const reader=new FileReader();
  reader.onload=e=>{
    attachedImage={dataUrl:e.target.result,mimeType:file.type};
    document.getElementById('advisorImageThumb').src=e.target.result;
    document.getElementById('advisorImagePreview').style.display='block';
  };
  reader.onerror=()=>alert('Could not read that image. Please try another file.');
  reader.readAsDataURL(file);
  input.value='';
  document.getElementById('advisorUploadWrap')?.classList.remove('open');
}
async function sheriLoadAdvisorLibrary(url,ready){
  if(ready())return;
  if(!window._advisorLibraryLoads)window._advisorLibraryLoads={};
  if(!window._advisorLibraryLoads[url]){
    window._advisorLibraryLoads[url]=new Promise((resolve,reject)=>{
      const script=document.createElement('script');script.src=url;script.async=true;
      script.onload=()=>ready()?resolve():reject(new Error('The document reader did not initialize.'));
      script.onerror=()=>reject(new Error('Could not load the document reader. Check your connection.'));
      document.head.appendChild(script);
    }).catch(error=>{delete window._advisorLibraryLoads[url];throw error});
  }
  await window._advisorLibraryLoads[url];
}
async function handleAdvisorFile(input){
  const file=input.files[0];if(!file)return;
  const status=document.getElementById('advisorFilePreview');
  const name=file.name||'Attached file';
  if(file.size>8*1024*1024){alert(sheriDocumentText('Please choose a file smaller than 8 MB.','Veuillez choisir un fichier de moins de 8 Mo.','Hitamo dosiye itarengeje MB 8.','Tafadhali chagua faili lenye ukubwa wa chini ya MB 8.'));input.value='';return}
  if(status){status.style.display='block';status.textContent='Reading '+name+'…'}
  try{
    const ext=name.split('.').pop().toLowerCase();
    let textContent='';
    if(['txt','csv','md','json'].includes(ext)){
      textContent=await file.text();
    }else if(ext==='pdf'){
      const pdfjs=await window.ensurePdfJs();
      const pdf=await pdfjs.getDocument({data:await file.arrayBuffer()}).promise;
      const pages=[];
      for(let n=1;n<=Math.min(pdf.numPages,12);n++){
        const page=await pdf.getPage(n),content=await page.getTextContent();
        pages.push(content.items.map(x=>x.str||'').join(' '));
      }
      textContent=pages.join('\n');
      if(pdf.numPages>12)textContent+='\n[Only the first 12 pages were extracted.]';
    }else if(ext==='xlsx'||ext==='xls'){
      await sheriEnsureXlsx();
      const workbook=XLSX.read(await file.arrayBuffer(),{type:'array'});
      textContent=workbook.SheetNames.slice(0,5).map(sheet=>'Sheet: '+sheet+'\n'+XLSX.utils.sheet_to_csv(workbook.Sheets[sheet])).join('\n\n');
    }else if(ext==='docx'){
      await sheriLoadAdvisorLibrary('https://cdnjs.cloudflare.com/ajax/libs/mammoth/1.8.0/mammoth.browser.min.js',()=>!!window.mammoth);
      const result=await window.mammoth.extractRawText({arrayBuffer:await file.arrayBuffer()});
      textContent=result.value||'';
    }else{
      throw new Error('Supported files: PDF, Word DOCX, Excel XLS/XLSX, CSV, TXT, Markdown and JSON.');
    }
    textContent=String(textContent||'').replace(/\u0000/g,'').trim();
    if(!textContent)throw new Error('No readable text was found in this file.');
    if(textContent.length>24000)textContent=textContent.slice(0,24000)+'\n[Content truncated to 24,000 characters.]';
    attachedAdvisorFile={name,text:textContent};
    if(status){status.style.display='block';status.innerHTML='<span class="advisor-file-name">'+esc(name)+'</span> attached · '+textContent.length.toLocaleString()+' characters <button class="btn small danger" onclick="clearAdvisorFile()">Remove file</button>'}
  }catch(error){
    if(status){status.style.display='block';status.textContent=sheriLocalizedErrorMessage(error,'The selected file could not be read. Check the file format and try again.','Le fichier sélectionné n’a pas pu être lu. Vérifiez son format et réessayez.','Dosiye wahisemo ntisomwe. Reba ubwoko bwayo wongere ugerageze.','Faili iliyochaguliwa haikuweza kusomwa. Kagua muundo wake kisha ujaribu tena.')}
  }finally{
    input.value='';
    document.getElementById('advisorUploadWrap')?.classList.remove('open');
  }
}
function clearAdvisorFile(){
  attachedAdvisorFile=null;
  const status=document.getElementById('advisorFilePreview');
  if(status){status.style.display='none';status.textContent=''}
}
function clearAdvisorImage(){
  attachedImage=null;
  document.getElementById('advisorImagePreview').style.display='none';
  document.getElementById('advisorImageThumb').src='';
}

// ── AI Advisor ───────────────────────────────────────────────────────────
async function checkAdvisor(){
  const notice=document.getElementById('advisorNotice');
  const sNotice=document.getElementById('shericeriNotice');
  try{
    const {error}=await sb.functions.invoke('quick-service',{body:{question:'ping',context:{}}});
    advisorAvailable=!error;
  }catch(e){advisorAvailable=false}
  notice.textContent=advisorAvailable
    ?'Connected to the AI advisor.'
    :'AI advisor function not reachable yet — using offline calculations. Deploy the "quick-service" edge function and set GROQ_API_KEY to enable live AI answers.';
  if(sNotice)sNotice.textContent=advisorAvailable
    ?'Shericeri is connected and ready to talk.'
    :'Shericeri isn\'t reachable yet — same fix as the AI Advisor: deploy the "advisor" function and set GROQ_API_KEY.';
}
async function askAI(webSearch){
  const typedQuestion=document.getElementById('question').value.trim();
  const img=webSearch?null:attachedImage;
  const doc=webSearch?null:attachedAdvisorFile;
  if(!typedQuestion&&!img&&!doc)return;
  if(webSearch&&!typedQuestion){alert('Type a question first, then tap 🔍 to search the web for it.');return}
  const q=typedQuestion+(doc?'\n\nAttached file: '+doc.name+'\n'+doc.text:'');
  const displayQuestion=typedQuestion||'Please analyze the attached file.';
  const box=document.getElementById('messages');
  box.innerHTML+=`<div class="msg me">${esc(displayQuestion)}${img?`<div style="margin-top:6px"><img src="${img.dataUrl}" style="max-height:120px;border-radius:8px"></div>`:''}${doc?`<div class="sub">📎 ${esc(doc.name)}</div>`:''}${webSearch?' <span class="sub">(web search)</span>':''}</div>`;
  document.getElementById('question').value='';
  clearAdvisorImage();clearAdvisorFile();
  const thinkingId='think-'+Date.now();
  box.innerHTML+=`<div class="msg ai" id="${thinkingId}">${webSearch?'Searching the web…':'Thinking…'}</div>`;
  box.scrollTop=box.scrollHeight;
  const wantsWebResearch=/\b(research|look up|look it up|search the web|search online|find online|find the latest|latest information|current information|current prices|recent news|news about|what is happening|what's happening|market research|do some research|can you research|price of|prices? of|how much is|how much are|cost of|costs? of|market price|retail price|supplier price|in kigali|in rwanda|igiciro|ibiciro|igura angahe|bigura angahe|angahe.*kigali|angahe.*rwanda|mu kigali|mu rwanda|shakisha|gushakisha|amakuru agezweho)\b/i.test(q||'');
  const effectiveWebSearch=shericeriSearchOn||wantsWebResearch;
  if(typeof sheriDiagSet==='function'){
    sheriDiagSet('Web research intent',wantsWebResearch?'DETECTED':'not detected');
    sheriDiagSet('Web search mode',effectiveWebSearch?'ON — Groq Compound Mini':'OFF');
  }
  const currentDateTime=new Date().toISOString();
  const currentTimeZone=Intl.DateTimeFormat().resolvedOptions().timeZone||'local';
  const businessCalendar=[
    ...activeProducts().filter(p=>p.expiry_date).map(p=>({date:p.expiry_date,type:'product_expiry',title:'Product expiry: '+p.name,product_id:p.id,barcode:p.barcode||null})),
    ...(state.invoices||[]).filter(x=>x.due_date).map(x=>({date:x.due_date,type:'invoice_due',title:'Invoice due: '+(x.invoice_number||x.number||x.id),amount:x.total,reference:x.invoice_number||x.number||x.id})),
    ...(state.bills||[]).filter(x=>x.due_date).map(x=>({date:x.due_date,type:'bill_due',title:'Bill due: '+(x.bill_number||x.number||x.id),amount:x.total,reference:x.bill_number||x.number||x.id})),
    ...(state.recurringTransactions||[]).filter(x=>x.next_run).map(x=>({date:x.next_run,type:'recurring_transaction',title:x.description||x.name||'Recurring transaction',amount:x.amount||null}))
  ].sort((a,b)=>String(a.date).localeCompare(String(b.date)));
  const context={
    currentDateTime,currentTimeZone,businessCalendar:businessCalendar.filter(x=>x.type==='product_expiry'?sheriAiAccessScope().inventory:sheriAiAccessScope().finance),
    revenue:sheriAiAccessScope().finance?revenue():null,cogs:sheriAiAccessScope().finance?cogs():null,expenses:sheriAiAccessScope().expenses?totalExpenses():null,profit:sheriAiAccessScope().finance?profit():null,
    salesCount:sheriAiAccessScope().sales?state.sales.filter(s=>!s.voided).length:null,
    merchantName:state.merchant.name,merchantCategory:state.merchant.category,merchantTin:sheriAiAccessScope().finance?state.merchant.tin||null:null,fiscalYear:sheriAiAccessScope().finance?state.merchant.fiscal_year||null:null,country:state.merchant.country||'RW',currency:state.merchant.currency||'RWF',
    lowStock:sheriAiAccessScope().inventory?activeProducts().filter(p=>p.stock<=p.reorder).map(p=>({name:p.name,stock:p.stock,reorder:p.reorder})):[],
    topProducts:sheriAiAccessScope().sales?bestProducts().slice(0,5).map(p=>({name:p.name,revenue:p.rev,profit:sheriAiAccessScope().finance?p.profit:null})):[],
    customerCount:sheriAiAccessScope().customers?activeCustomers().length:null,
    repeatCustomers:sheriAiAccessScope().customers?repeatCustomerCount():null,
    topCustomers:sheriAiAccessScope().customers?topCustomers(5).map(c=>({name:c.name,revenue:sheriAiAccessScope().finance?c.revenue:null,visits:c.visits})):[],
    revenueTrend:sheriAiAccessScope().finance?revenueTrend():[],
    profitTrend:sheriAiAccessScope().finance?dailyProfitTrend():[],
    restockForecast:sheriAiAccessScope().inventory?restockForecast().map(f=>({name:f.name,stock:f.stock,daysUntilStockout:Math.round(f.daysUntilStockout)})):[],
    systemSnapshot:sheriAiSystemSnapshot(businessCalendar)
  };
  let answered=false;
  if(advisorAvailable!==false){
    try{
      const body=effectiveWebSearch
        ?{mode:'search',question:q,language:window.AIBOS_I18N?.getLanguage?.()||'en'}
        :{question:q||'What do you see in this photo, and does it relate to my business?',context,image:img?img.dataUrl:null,language:window.AIBOS_I18N?.getLanguage?.()||'en'};
      const {data,error}=await sb.functions.invoke('quick-service',{body});
      if(!error&&data?.answer){
        document.getElementById(thinkingId).innerHTML=esc(data.answer).replace(/\n/g,'<br>');
        answered=true;advisorAvailable=true;
      }
    }catch(err){/* fall through to offline */}
  }
  if(!answered){
    const lang=window.AIBOS_I18N?.getLanguage?.()||'en';
    const webOffline=lang==='rw'?'Gushakisha kuri murandasi ntibikora ubu. Ongera ugerageze nyuma.':lang==='fr'?'La recherche sur le Web est momentanément indisponible. Réessayez plus tard.':'Web search isn\'t reachable right now. Please try again later.';
    const photoOffline=lang==='rw'?'Sinshobora gusoma ifoto igihe ntari kuri murandasi — ':lang==='fr'?'Je ne peux pas analyser les photos hors ligne — ':'I can\'t read photos while offline — ';
    const offlineNote=lang==='rw'?'(Ibarura rishingiye ku makuru abitswe kuri iki gikoresho. Ibitarahuzwa na murandasi bishobora kutagaragaramo.)':lang==='fr'?'(Calcul effectué à partir des données enregistrées sur cet appareil. Les modifications non synchronisées peuvent manquer.)':'(Calculated from records saved on this device. Changes not yet synchronized may be missing.)';
    document.getElementById(thinkingId).innerHTML=webSearch?webOffline:(img?photoOffline:'')+offlineAnswer(q||'how am I doing')+'<div class="sub" style="margin-top:6px">'+offlineNote+'</div>';
  }
  box.scrollTop=box.scrollHeight;
}
function offlineAnswer(q){
  const lang=window.AIBOS_I18N?.getLanguage?.()||'en',raw=String(q||'').toLowerCase();
  const low=activeProducts().filter(p=>p.stock<=p.reorder),best=bestProducts()[0],rev=revenue(),pr=profit();
  const isRestock=/restock|stock|réappro|approvision|kongera.*bubiko|ububiko|kongera.*ibicuruzwa|ibicuruzwa.*kongera|kongera/.test(raw);
  const isTop=/best|top|product|produit|meilleur|gicuruzwa|ibicuruzwa|byiza|binyungura|bigurishwa cyane|rentable|rapporte/.test(raw);
  const isProfit=/profit|benefit|bénéfice|bénéfices|doing|make|inyungu|ubucuruzi.*buhagaze|kunguka|comment se porte|comment va|commerce|chiffre d.?affaires|gagné/.test(raw);
  const isSale=/sale|sell|vente|ventes|vendre|vendu|igurisha|gucuruza|nagurishije|combien.*vendu/.test(raw);
  if(lang==='rw'){
    if(isRestock)return low.length?('Nakugira inama yo kongera ibi bicuruzwa mu bubiko: <b>'+low.map(p=>esc(p.name)).join(', ')+'</b>.'):'Ibicuruzwa biri mu bubiko biracyahagije ugereranyije n’umubare wagennye.';
    if(isTop){const top=bestProducts().slice(0,3).filter(p=>p.rev>0);return top.length?'Dushingiye ku mafaranga yinjiye, ibi ni byo bicuruzwa byitwaye neza:<br>'+top.map((p,i)=>(i+1)+'. <b>'+esc(p.name)+'</b> — '+money(p.rev)+' yinjiye, inyungu igereranyijwe ni '+money(p.profit)).join('<br>'):'Nta makuru ahagije y’igurisha arahari ngo dushyire ibicuruzwa ku rutonde.';}
    if(isProfit)return 'Inyungu igereranyijwe ni <b>'+money(pr)+'</b>. Amafaranga yinjiye ni <b>'+money(rev)+'</b>, ikiguzi cy’ibicuruzwa byagurishijwe ni <b>'+money(cogs())+'</b>, naho amafaranga yakoreshejwe ni <b>'+money(totalExpenses())+'</b>.';
    if(isSale)return 'Wanditse ibikorwa '+state.sales.filter(s=>!s.voided).length+' by’igurisha bifite agaciro ka <b>'+money(rev)+'</b>. Igicuruzwa cyitwaye neza kurusha ibindi ni <b>'+(best&&best.rev>0?esc(best.name):'nta makuru ahagije')+'</b>.';
    return 'Ubu nshobora kugufasha gusesengura <b>ibyagurishijwe, ububiko, amafaranga yinjiye, amafaranga yakoreshejwe n’inyungu igereranyijwe</b>. Gerageza kumbaza uti: “Ubucuruzi bwanjye buhagaze bute?”, “Ni ibihe bicuruzwa nkwiye kongera mu bubiko?” cyangwa “Nungutse angahe?”';
  }
  if(lang==='fr'){
    if(isRestock)return low.length?'Je vous conseille de réapprovisionner en priorité : <b>'+low.map(p=>esc(p.name)).join(', ')+'</b>.':'Les niveaux de stock sont actuellement supérieurs aux seuils de réapprovisionnement.';
    if(isTop){const top=bestProducts().slice(0,3).filter(p=>p.rev>0);return top.length?'D’après le chiffre d’affaires enregistré, voici les produits les plus performants :<br>'+top.map((p,i)=>(i+1)+'. <b>'+esc(p.name)+'</b> — '+money(p.rev)+' de chiffre d’affaires, '+money(p.profit)+' de bénéfice estimé').join('<br>'):'Les ventes enregistrées ne sont pas encore suffisantes pour classer les produits.';}
    if(isProfit)return 'Votre bénéfice estimé est de <b>'+money(pr)+'</b>. Le chiffre d’affaires est de <b>'+money(rev)+'</b>, le coût des marchandises vendues est de <b>'+money(cogs())+'</b> et les dépenses sont de <b>'+money(totalExpenses())+'</b>.';
    if(isSale)return 'Vous avez enregistré <b>'+state.sales.filter(s=>!s.voided).length+'</b> transactions actives, pour un total de <b>'+money(rev)+'</b>. Le produit le plus performant est <b>'+(best&&best.rev>0?esc(best.name):'données insuffisantes')+'</b>.';
    return 'Je peux actuellement analyser <b>les ventes, le stock, le chiffre d’affaires, les dépenses et le bénéfice estimé</b>. Essayez : « Comment se porte mon commerce ? », « Quels produits dois-je réapprovisionner ? » ou « Quel bénéfice ai-je réalisé ? »';
  }
  if(isRestock)return low.length?'I would prioritize <b>'+low.map(p=>esc(p.name)).join(', ')+'</b>.':'Your current stock levels are above the reorder thresholds.';
  if(isTop){const top=bestProducts().slice(0,3).filter(p=>p.rev>0);return top.length?'Based on recorded revenue: '+top.map((p,i)=>'<br>'+(i+1)+'. <b>'+esc(p.name)+'</b> — '+money(p.rev)+' revenue, '+money(p.profit)+' estimated profit').join(''):'Not enough sales recorded yet to rank products.';}
  if(isProfit)return 'Your estimated profit is <b>'+money(pr)+'</b>. Revenue is <b>'+money(rev)+'</b>, estimated cost of goods is <b>'+money(cogs())+'</b>, and expenses are <b>'+money(totalExpenses())+'</b>.';
  if(isSale)return 'You have recorded <b>'+state.sales.filter(s=>!s.voided).length+'</b> active transactions totaling <b>'+money(rev)+'</b>. Best product so far: <b>'+(best&&best.rev>0?esc(best.name):'not enough data')+'</b>.';
  return 'I can currently analyze <b>sales, inventory, revenue, expenses and estimated profit</b>. Try: "How am I doing?", "What should I restock?", "Which product sells best?" or "How much profit did I make?"';
}

// ── Voice entry ──────────────────────────────────────────────────────────
let sheriFormVoiceRecorder=null,sheriFormVoiceStream=null,sheriFormVoiceTimer=null,sheriFormVoiceChunks=[];
async function sheriTranscribeFormAudio(blob){
  if(!navigator.onLine){const local=await sheriLocalStt(blob,(typeof currentShericeriLang==='function'?currentShericeriLang():'en-US'));if(local)return local;throw new Error('Voice transcription is unavailable offline on this device. Reconnect or enter the details manually.');}
  const dataUrl=await blobToDataUrl(blob);let {data:{session:currentSession}}=await sb.auth.getSession();
  if(!currentSession?.access_token){const refreshed=await sb.auth.refreshSession();currentSession=refreshed?.data?.session;if(!currentSession?.access_token)throw new Error('Please sign in again before using voice entry.');}
  const lang=(typeof currentShericeriLang==='function'?currentShericeriLang():'en-US').slice(0,2);
  const body=JSON.stringify({mode:lang==='rw'?'kinya_transcribe':'transcribe',audio:dataUrl,language:lang,diagnostic:false});
  const call=()=>fetch(SUPABASE_URL+'/functions/v1/advisor',{method:'POST',headers:{'Content-Type':'application/json','apikey':SUPABASE_ANON_KEY,'Authorization':'Bearer '+currentSession.access_token},body});
  let res=await call();if(res.status===401){const refreshed=await sb.auth.refreshSession();currentSession=refreshed?.data?.session;if(!currentSession?.access_token)throw new Error('Your session expired. Please sign in again.');res=await call();}
  const raw=await res.text();let out=null;try{out=raw?JSON.parse(raw):null}catch(_){}
  if(!res.ok)throw new Error(out?.provider_error||out?.error||('Speech recognition failed (HTTP '+res.status+').'));
  const transcript=String(out?.transcript||'').trim();if(!transcript)throw new Error('No clear speech was recognized. Please try again.');return transcript;
}
function sheriConfirmVoiceEntry(){const p=window.__sheriPendingVoice;if(!p)return;window.__sheriPendingVoice=null;p.onTranscript(p.transcript);const el=document.getElementById(p.statusId);if(el)el.textContent='Voice entry applied. Review the fields and save when ready.'}
function sheriDiscardVoiceEntry(){const p=window.__sheriPendingVoice;window.__sheriPendingVoice=null;const el=p&&document.getElementById(p.statusId);if(el)el.textContent='Recording discarded. No changes were applied.'}
function sheriStopFormVoice(){if(sheriFormVoiceTimer){clearTimeout(sheriFormVoiceTimer);sheriFormVoiceTimer=null;}if(sheriFormVoiceRecorder&&sheriFormVoiceRecorder.state!=='inactive')sheriFormVoiceRecorder.stop();}
async function sheriStartFormVoice(statusId,onTranscript,hint){
  sheriPerfMark('voice-recording-requested');
  const status=document.getElementById(statusId);if(!status)return;
  if(sheriFormVoiceRecorder&&sheriFormVoiceRecorder.state==='recording'){status.textContent='Processing your recording…';sheriStopFormVoice();return;}
  if(!navigator.mediaDevices?.getUserMedia||!window.MediaRecorder){status.textContent='Audio recording is not supported here. Open the app in Chrome over HTTPS, or type the details.';return;}
  try{
    if(!navigator.onLine&&!window.SHERICERI_VOICE_BRIDGE?.transcribeBlob)throw new Error('Reconnect to use speech recognition. Offline speech recognition is not installed on this device.');
    status.textContent='Requesting microphone permission…';
    sheriFormVoiceStream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:true}});
    const mime=['audio/webm;codecs=opus','audio/webm','audio/mp4','audio/ogg;codecs=opus'].find(x=>!MediaRecorder.isTypeSupported||MediaRecorder.isTypeSupported(x))||'';
    sheriFormVoiceChunks=[];try{sheriFormVoiceRecorder=new MediaRecorder(sheriFormVoiceStream,mime?{mimeType:mime}:undefined)}catch(_){sheriFormVoiceRecorder=new MediaRecorder(sheriFormVoiceStream)}
    const recorder=sheriFormVoiceRecorder,stream=sheriFormVoiceStream;
    recorder.ondataavailable=e=>{if(e.data&&e.data.size)sheriFormVoiceChunks.push(e.data)};
    recorder.onerror=e=>{status.textContent=sheriLocalizedErrorMessage(e.error,'Microphone recording failed. Check microphone permission and try again.','L’enregistrement du microphone a échoué. Vérifiez l’autorisation et réessayez.','Gufata amajwi byanze. Reba uruhushya rwa mikoro wongere ugerageze.','Kurekodi kwa maikrofoni kumeshindwa. Kagua ruhusa kisha ujaribu tena.');stream.getTracks().forEach(t=>t.stop());};
    recorder.onstop=async()=>{
      sheriPerfMark('voice-recording-stopped');
      stream.getTracks().forEach(t=>t.stop());sheriFormVoiceStream=null;sheriFormVoiceRecorder=null;
      const blob=new Blob(sheriFormVoiceChunks,{type:recorder.mimeType||'audio/webm'});sheriFormVoiceChunks=[];
      if(blob.size<800){status.textContent='The recording was too short or silent. Tap Voice and try again.';return;}
      status.textContent='Recognizing your speech…';
      try{const transcript=await sheriTranscribeFormAudio(blob);window.__sheriPendingVoice={transcript,onTranscript,statusId};status.innerHTML='Heard: “'+esc(transcript)+'” <div class="actions" style="margin-top:7px"><button class="btn small" onclick="sheriConfirmVoiceEntry()">Use this recording</button><button class="btn small secondary" onclick="sheriDiscardVoiceEntry()">Discard</button></div>';}
      catch(err){status.textContent=sheriLocalizedErrorMessage(err,'Voice input could not be completed. You can type the details instead.','La saisie vocale n’a pas abouti. Vous pouvez saisir les informations au clavier.','Kwinjiza amakuru ukoresheje ijwi ntibyashobotse. Ushobora kuyandika.','Uingizaji wa sauti haujakamilika. Unaweza kuandika maelezo badala yake.')}
    };
    recorder.start(250);sheriPerfMark('voice-recording-active');status.innerHTML='🔴 Recording… '+esc(hint||'Speak now')+' <button class="btn small" onclick="sheriStopFormVoice()">Done recording</button>';
    sheriFormVoiceTimer=setTimeout(()=>{if(recorder.state==='recording'){status.textContent='Recording time limit reached. Processing…';sheriStopFormVoice();}},12000);
  }catch(err){if(sheriFormVoiceStream){sheriFormVoiceStream.getTracks().forEach(t=>t.stop());sheriFormVoiceStream=null;}status.textContent=sheriLocalizedErrorMessage(err,'Voice input could not be completed. Check microphone permission or type the details instead.','La saisie vocale n’a pas abouti. Vérifiez l’autorisation du microphone ou saisissez les informations.','Kwinjiza amakuru ukoresheje ijwi ntibyashobotse. Reba uruhushya rwa mikoro cyangwa wandike amakuru.','Uingizaji wa sauti haujakamilika. Kagua ruhusa ya maikrofoni au andika maelezo badala yake.')}
}
function startVoice(){sheriStartFormVoice('voiceStatus',parseVoiceSale,'Say quantity, product name and optional price, for example: 3 Vaseline at 2500.');}

function parseVoiceSale(t){
  const m=t.toLowerCase().match(/(\d+)\s+(.+?)(?:\s+at\s+(\d+))?$/);
  if(!m){voiceStatus.textContent+='Could not parse a quantity and product — please fill the form manually.';return}
  const qty=+m[1],name=m[2].trim(),price=m[3]?+m[3]:null;
  const list=activeProducts();
  const match=list.find(p=>p.name.toLowerCase()===name)||list.find(p=>p.name.toLowerCase().includes(name)||name.includes(p.name.toLowerCase()));
  if(!match){voiceStatus.textContent+=`No product matched "${name}" — please select it and check the quantity manually.`;return}
  document.getElementById('saleProduct').value=match.id;
  document.getElementById('saleQty').value=qty;
  document.getElementById('salePrice').value=price??match.sell;
  voiceStatus.textContent+=`Filled in: ${qty} × ${match.name}${price?` at ${money(price)}`:''}. Review and click Record sale.`;
}

function startAdvisorVoice(){sheriStartFormVoice('advisorVoiceStatus',t=>{document.getElementById('question').value=t;},'Ask your question, then tap Voice again to finish.');}

// ── Shericeri: tap-to-talk voice assistant ─────────────────────────────────
// ── Temporary Shericeri voice diagnostics ─────────────────────────────────
let sheriDiagStream=null;
let sheriDiagRecorder=null;
let sheriDiagChunks=[];
let sheriDiagBlob=null;
let sheriDiagMime='audio/webm';
let sheriDiagStartedAt=0;
let sheriDiagMeterTimer=null;
let sheriDiagAnalyser=null;

const SHERI_DEVELOPER_USER_IDS=new Set(['05b3bf21-2267-480b-a3d2-426b4f95271a']);
function sheriCanUseVoiceDiagnostics(){return !!session?.user?.id;}
function sheriUpdateVoiceDiagnosticsAccess(){const b=document.getElementById('sheriVoiceDiagnosticButton');if(b)b.style.display=sheriCanUseVoiceDiagnostics()?'inline-flex':'none';if(!sheriCanUseVoiceDiagnostics()){const p=document.getElementById('sheriDiagnostic');if(p)p.style.display='none';}}
function toggleShericeriDiagnostic(){
  if(!sheriCanUseVoiceDiagnostics())return;
  const el=document.getElementById('sheriDiagnostic');
  if(!el)return;
  if(el.style.display==='none'){sheriDiagReset();sheriDiagShow();}else el.style.display='none';
}
function sheriSpeakerStatusSet(text){
  const el=document.getElementById('sheriDiagStatus');
  if(el)el.innerHTML=text;
}
async function sheriDiagSpeaker(){
  sheriSpeakerStatusSet('🔊 <b>Speaker:</b> testing…');
  try{
    if(!window.speechSynthesis||!window.SpeechSynthesisUtterance)throw new Error('Speech synthesis is not supported');
    await ensureVoicesLoaded();
    speechSynthesis.cancel();
    const lang=currentShericeriLang();
    const utt=new SpeechSynthesisUtterance('Hello Jean. This is Shericeri. Your speaker test is working.');
    utt.lang=lang;utt.rate=1.03;utt.pitch=1;utt.volume=SHERI_TTS_VOLUME;
    const isAndroid=/Android/i.test(navigator.userAgent||'');
    const voices=speechSynthesis.getVoices();
    const voice=pickVoice(lang);
    if(voice)utt.voice=voice;
    if(isAndroid){ utt.rate=SHERI_ANDROID_TTS_RATE; utt.pitch=SHERI_ANDROID_TTS_PITCH; }
    const defaultCandidate=voices.find(v=>v.default);
    const voiceLabel=voice?esc(voice.name):(isAndroid?'Android platform/OS default voice':'browser default voice');
    sheriSpeakerStatusSet(`🔊 <b>Speaker:</b> queued — ${voices.length} voices; ${voiceLabel}; default candidate: ${defaultCandidate?esc(defaultCandidate.name):'not exposed'}`);
    utt.onstart=()=>sheriSpeakerStatusSet(`🔊 <b>Speaker:</b> ✅ onstart — ${voiceLabel}`);
    utt.onend=()=>sheriSpeakerStatusSet('🔊 <b>Speaker:</b> ✅ onend. If you heard nothing, report this screenshot.');
    utt.onerror=e=>sheriSpeakerStatusSet('🔊 <b>Speaker:</b> ❌ '+esc(e.error||'speech synthesis error'));
    const speakTest=()=>{try{speechSynthesis.resume();speechSynthesis.speak(utt)}catch(e){sheriSpeakerStatusSet('🔊 <b>Speaker:</b> ❌ '+esc(e.message||String(e)))}};
    if(isAndroid)setTimeout(speakTest,90);else speakTest();
  }catch(e){sheriSpeakerStatusSet('🔊 <b>Speaker:</b> ❌ '+esc(e.message||String(e)));}
}
async function sheriDiagRecord(){
  try{
    if(sheriDiagRecorder&&sheriDiagRecorder.state!=='inactive')return;
    if(!navigator.mediaDevices?.getUserMedia||!window.MediaRecorder)throw new Error('MediaRecorder/getUserMedia unavailable');
    sheriDiagChunks=[];sheriDiagBlob=null;
    sheriDiagMime='audio/webm';
    for(const t of ['audio/webm;codecs=opus','audio/webm','audio/mp4','audio/ogg;codecs=opus']){
      if(window.MediaRecorder.isTypeSupported?.(t)){sheriDiagMime=t;break}
    }
    await refreshSheriAudioInputs();
    sheriDiagStream=await navigator.mediaDevices.getUserMedia(sheriAudioConstraints());
    const track=sheriDiagStream.getAudioTracks()[0];
    const settings=track?.getSettings?.()||{};
    sheriDiagSet(`🎙 <b>Microphone:</b> permission OK — ${esc(track?.label||'browser-selected input')}<br>Settings: ${settings.sampleRate||'?'} Hz, ${settings.channelCount||'?'} channel(s), echoCancellation=${settings.echoCancellation===undefined?'?':settings.echoCancellation}, noiseSuppression=${settings.noiseSuppression===undefined?'?':settings.noiseSuppression}, autoGainControl=${settings.autoGainControl===undefined?'?':settings.autoGainControl}`);
    try{
      const ctx=new (window.AudioContext||window.webkitAudioContext)();
      const source=ctx.createMediaStreamSource(sheriDiagStream);
      sheriDiagAnalyser=ctx.createAnalyser(); sheriDiagAnalyser.fftSize=512; source.connect(sheriDiagAnalyser);
      const data=new Uint8Array(sheriDiagAnalyser.fftSize);
      clearInterval(sheriDiagMeterTimer);
      sheriDiagMeterTimer=setInterval(()=>{
        if(!sheriDiagAnalyser)return;
        sheriDiagAnalyser.getByteTimeDomainData(data);
        let sum=0,peak=0;
        for(const v of data){const d=Math.abs(v-128);sum+=d*d;if(d>peak)peak=d;}
        const rms=Math.sqrt(sum/data.length);
        const elapsed=((Date.now()-sheriDiagStartedAt)/1000).toFixed(1);
        sheriDiagSet(`🎙 <b>MIC LIVE:</b> elapsed ${elapsed}s — RMS ${rms.toFixed(1)} / 128, peak ${peak} / 128<br>Speak now. If RMS/peak barely move while speaking, the browser is not receiving useful microphone audio.`);
      },150);
      sheriDiagStream._diagAudioCtx=ctx;
    }catch(e){console.warn('Mic meter unavailable',e)}
    sheriDiagRecorder=new MediaRecorder(sheriDiagStream,{mimeType:sheriDiagMime});
    sheriDiagRecorder.ondataavailable=e=>{if(e.data?.size)sheriDiagChunks.push(e.data)};
    sheriDiagRecorder.onstop=()=>{
      sheriDiagBlob=new Blob(sheriDiagChunks,{type:sheriDiagMime});
      sheriDiagSet('Recording bytes',sheriDiagBlob.size+' bytes');
      sheriDiagSet('Recording MIME',sheriDiagBlob.type||sheriDiagMime||'unknown');
      sheriDiagBlob.arrayBuffer().then(buf=>{
        const b=new Uint8Array(buf);
        const first=Array.from(b.slice(0,16)).map(n=>n.toString(16).padStart(2,'0').toUpperCase()).join(' ');
        sheriDiagSet('Recording first bytes',first||'(empty)');
        if((sheriDiagBlob.type||sheriDiagMime||'').toLowerCase().startsWith('audio/webm')){
          const valid=b.length>=4&&b[0]===0x1a&&b[1]===0x45&&b[2]===0xdf&&b[3]===0xa3;
          sheriDiagSet('WebM signature',valid?'VALID (EBML)':'INVALID');
        }
      }).catch(e=>sheriDiagSet('Recording byte check','FAILED: '+String(e)));
      const settings=sheriDiagStream?.getAudioTracks?.()[0]?.getSettings?.()||{};
      const durationMs=Date.now()-sheriDiagStartedAt;
      clearInterval(sheriDiagMeterTimer); sheriDiagMeterTimer=null;
      try{sheriDiagStream?._diagAudioCtx?.close()}catch(_){}
      sheriDiagAnalyser=null;
      sheriDiagSet(`🎙 <b>Microphone:</b> ✅ recorded <b>${(sheriDiagBlob.size/1024).toFixed(1)} KB</b> in <b>${(durationMs/1000).toFixed(1)}s</b><br>Format: ${esc(sheriDiagMime)}<br>Mic: ${settings.sampleRate||'?'} Hz, ${settings.channelCount||'?'} channel(s).<br>Next: tap <b>▶ Play recording</b>, then <b>🧪 Test Audio Transport</b>.`);
      sheriDiagStream?.getTracks().forEach(t=>t.stop());sheriDiagStream=null;
    };
    sheriDiagRecorder.onerror=e=>sheriDiagSet('🎙 <b>Microphone:</b> ❌ '+esc(e.error?.message||'recording error'));
    sheriDiagStartedAt=Date.now();
    sheriDiagRecorder.start(250);
    sheriDiagSet('🎙 <b>Microphone:</b> 🔴 recording… Speak normally for 3–5 seconds, then tap <b>Stop</b>.');
  }catch(e){
    sheriDiagSet('🎙 <b>Microphone:</b> ❌ '+esc(e.message||String(e)));
    sheriDiagStream?.getTracks().forEach(t=>t.stop());sheriDiagStream=null;
  }
}
async function sheriDiagWhisper(){
  if(!sheriDiagBlob){sheriDiagSet('📝 <b>Whisper only:</b> ❌ Record a test first.');return}
  sheriDiagSet('📝 <b>Whisper only:</b> transcribing… <b>NO Shericeri response will be generated.</b>');
  try{
    const dataUrl=await blobToDataUrl(sheriDiagBlob);
    let {data:{session:currentSession}}=await sb.auth.getSession();
    if(!currentSession?.access_token){
      const {data:{session:refreshedSession},error}=await sb.auth.refreshSession();
      if(error||!refreshedSession?.access_token)throw error||new Error('No valid Supabase session');
      currentSession=refreshedSession;
    }
    const lang=currentShericeriLang().slice(0,2);
    const started=performance.now();
    const body=JSON.stringify({mode:'transcribe',audio:dataUrl,language:lang,diagnostic:true});
    const headers={'Content-Type':'application/json','apikey':SUPABASE_ANON_KEY,'Authorization':'Bearer '+currentSession.access_token};
    let res=await fetch(`${SUPABASE_URL}/functions/v1/advisor`,{method:'POST',headers,body});
    if(res.status===401){
      const {data:{session:refreshedSession},error}=await sb.auth.refreshSession();
      if(error||!refreshedSession?.access_token)throw error||new Error('Session refresh failed after 401');
      res=await fetch(`${SUPABASE_URL}/functions/v1/advisor`,{method:'POST',headers:{...headers,Authorization:'Bearer '+refreshedSession.access_token},body});
    }
    const ms=Math.round(performance.now()-started);
    const raw=await res.text(); let out=null; try{out=raw?JSON.parse(raw):null}catch(_){}
    if(!res.ok)throw new Error(`HTTP ${res.status}: ${out?.provider_error||out?.error||raw||'no response body'}`);
    sheriDiagSet(`📝 <b>Whisper only:</b> ✅ ${ms} ms<br><b>Transcript:</b> “${esc(String(out?.transcript||'(empty)'))}”<br><b>Model:</b> ${esc(String(out?.model||'?'))}<br><b>Audio bytes:</b> ${esc(String(out?.audio_bytes??'?'))}<br><b>Audio MIME:</b> ${esc(String(out?.audio_mime||sheriDiagMime))}<br><b>WebM signature:</b> ${esc(String(out?.webm_signature||'N/A'))}<br><b>Shericeri response:</b> <b>NO</b>`);
  }catch(e){sheriDiagSet('📝 <b>Whisper only:</b> ❌ '+esc(e.message||String(e)));}
}
function sheriDiagStop(){
  if(sheriDiagRecorder&&sheriDiagRecorder.state!=='inactive')sheriDiagRecorder.stop();
  else sheriDiagSet('⏹ <b>Stop:</b> nothing is recording.');
}
function sheriDiagPlay(){
  if(!sheriDiagBlob){sheriDiagSet('▶ <b>Playback:</b> ❌ no recording yet. Record something first.');return}
  const url=URL.createObjectURL(sheriDiagBlob);
  const audio=new Audio(url);
  audio.onended=()=>URL.revokeObjectURL(url);
  audio.onerror=()=>{URL.revokeObjectURL(url);sheriDiagSet('▶ <b>Playback:</b> ❌ browser could not play the recording.');};
  audio.play().then(()=>sheriDiagSet('▶ <b>Playback:</b> 🔊 playing your recording…')).catch(e=>sheriDiagSet('▶ <b>Playback:</b> ❌ '+esc(e.message||String(e))));
}
async function sheriDiagAudioProbe(){
  if(!sheriDiagBlob){
    sheriDiagSet('🧪 <b>Audio Transport V9.4:</b> ❌ No recording yet. Record something first.');
    return;
  }

  const sizeKB=(sheriDiagBlob.size/1024).toFixed(1);
  const mime=sheriDiagBlob.type||sheriDiagMime||'unknown';
  const started=performance.now();

  try{
    const dataUrl=await blobToDataUrl(sheriDiagBlob);
    const commaIndex=typeof dataUrl==='string'?dataUrl.indexOf(','):-1;
    const dataUrlHeader=commaIndex>=0?dataUrl.slice(0,commaIndex):String(dataUrl).slice(0,120);

    sheriDiagSet('Data URL header',dataUrlHeader);
    sheriDiagSet(
      '🧪 <b>Audio Transport V9.4:</b> sending '+sizeKB+
      ' KB to advisor.<br><b>Header:</b> '+esc(dataUrlHeader)+
      '<br><b>Groq Whisper will NOT be called by this probe.</b>'
    );

    if(!dataUrl||!dataUrl.startsWith('data:audio/')){
      throw new Error('Recording did not produce a valid audio Data URL. Header: '+dataUrlHeader);
    }

    let currentSession=null;
    const {data:{session:existingSession}}=await sb.auth.getSession();
    currentSession=existingSession;
    if(!currentSession?.access_token){
      const {data:{session:refreshedSession},error:refreshError}=await sb.auth.refreshSession();
      if(refreshError||!refreshedSession?.access_token){
        throw refreshError||new Error('No valid Supabase session. Please sign in again.');
      }
      currentSession=refreshedSession;
    }

    const requestBody=JSON.stringify({
      mode:'audio_probe',
      audio:dataUrl,
      diagnostic:true,
      probe_version:'9.4'
    });

    const doProbe=()=>fetch(`${SUPABASE_URL}/functions/v1/advisor`,{
      method:'POST',
      headers:{
        'Content-Type':'application/json',
        'apikey':SUPABASE_ANON_KEY,
        'Authorization':'Bearer '+currentSession.access_token
      },
      body:requestBody
    });

    let res=await doProbe();

    if(res.status===401){
      const {data:{session:refreshedSession},error:refreshError}=await sb.auth.refreshSession();
      if(refreshError||!refreshedSession?.access_token){
        throw refreshError||new Error('Session refresh failed after audio probe 401.');
      }
      currentSession=refreshedSession;
      res=await doProbe();
    }

    const ms=Math.round(performance.now()-started);
    const responseText=await res.text();
    let body=null;
    try{body=responseText?JSON.parse(responseText):null}catch(_){body=null;}

    if(!res.ok){
      const serverError=body?.error||body?.message||responseText||'(empty response body)';
      const serverHeader=body?.data_url_header||'(not returned)';
      sheriDiagSet(
        '🧪 <b>Audio Transport V9.4:</b> ❌ '+res.status+' '+esc(res.statusText||'')+' — '+ms+' ms<br>'+
        '<b>Client Data URL header:</b> '+esc(dataUrlHeader)+'<br>'+
        '<b>Advisor saw header:</b> '+esc(String(serverHeader))+'<br>'+
        '<b>Advisor response:</b> '+esc(String(serverError))+'<br>'+
        '<b>Groq called:</b> NO'
      );
      return;
    }

    if(!body||body.probe!=='audio_integrity_v9'){
      throw new Error('Unexpected advisor response: audio_probe branch was not reached. Response: '+responseText.slice(0,500));
    }

    sheriDiagSet(
      `🧪 <b>Audio Transport V9.4:</b> ✅ ${ms} ms<br>`+
      `<b>Client Data URL header:</b> ${esc(dataUrlHeader)}<br>`+
      `<b>Advisor Data URL header:</b> ${esc(String(body.data_url_header??'?'))}<br>`+
      `<b>Bytes received by advisor:</b> ${esc(String(body.audio_bytes??'?'))}<br>`+
      `<b>Original MIME:</b> ${esc(String(body.audio_mime??mime))}<br>`+
      `<b>Normalized MIME:</b> ${esc(String(body.normalized_mime??'?'))}<br>`+
      `<b>First bytes:</b> ${esc(String(body.first_bytes??'(none)'))}<br>`+
      `<b>WebM signature:</b> ${esc(String(body.webm_signature??'N/A'))}<br>`+
      `<b>Groq called:</b> NO — isolated transport test`
    );

  }catch(e){
    sheriDiagSet('🧪 <b>Audio Transport V9.4:</b> ❌ '+esc(e.message||String(e)));
  }
}
function sheriDiagClear(){sheriDiagBlob=null;sheriDiagChunks=[];sheriDiagSet('Ready.');}

// Listening uses the device microphone directly (getUserMedia + MediaRecorder),
// with our own volume monitoring to detect when you've stopped talking, then
// sends the clip to Groq Whisper for transcription — this replaces the
// browser's built-in SpeechRecognition, which was unreliable at low volume
// and inconsistent across devices. Speaking (text-to-speech) is unchanged.
let shericeriActive=false;
let shericeriSearchOn=false;
let shericeriVoicesReady=false;
let shericeriMicStream=null;
let shericeriAudioCtx=null;
let shericeriAnalyser=null;
let shericeriRecorder=null;
let shericeriVadTimer=null;
let sheriAwaitingUserTurn=false;
let sheriActiveRecordingId='';
let sheriNextListenTimer=null;

const SHERI_SPEECH_THRESHOLD=14;
const SHERI_ANDROID_SPEECH_THRESHOLD=7; // Android phones commonly expose lower analyser averages.
const SHERI_ANDROID_SILENCE_STOP_MS=240;
const SHERI_ANDROID_MIN_SPEECH_MS=120;
const SHERI_ANDROID_NO_SPEECH_TIMEOUT_MS=1500;
const SHERI_SILENCE_STOP_MS=260;
const SHERI_MIN_SPEECH_MS=140;
const SHERI_NO_SPEECH_TIMEOUT_MS=1500;
const SHERI_MAX_RECORD_MS=12000;   // hard safety cap per turn

function toggleShericeriSearch(){
  shericeriSearchOn=!shericeriSearchOn;
  document.getElementById('shericeriSearchToggle').textContent=shericeriSearchOn?'🔍 Web search: on':'🔍 Web search: off';
}

let sheriVoicesReadyPromise=null;
function ensureVoicesLoaded(timeoutMs=350){
  if(shericeriVoicesReady||!window.speechSynthesis)return Promise.resolve();
  if(sheriVoicesReadyPromise)return sheriVoicesReadyPromise;
  sheriVoicesReadyPromise=new Promise(resolve=>{
    const voices=speechSynthesis.getVoices();
    if(voices.length){shericeriVoicesReady=true;resolve();return}
    let done=false;
    const finish=()=>{if(done)return;done=true;shericeriVoicesReady=true;speechSynthesis.removeEventListener?.('voiceschanged',finish);resolve();};
    speechSynthesis.addEventListener?.('voiceschanged',finish,{once:true});
    setTimeout(finish,Math.max(100,timeoutMs));
  }).finally(()=>{sheriVoicesReadyPromise=null});
  return sheriVoicesReadyPromise;
}
function pickVoice(lang){
  const voices=window.speechSynthesis?speechSynthesis.getVoices():[];
  const normalized=String(lang||'en-US').toLowerCase().replace('_','-');
  const short=normalized.slice(0,2);
  const compatible=v=>{
    const vl=String(v.lang||'').toLowerCase().replace('_','-');
    return vl===normalized || vl===short || vl.startsWith(short+'-');
  };
  const candidates=voices.filter(compatible);
  if(!candidates.length)return null;
  const qualityRank=v=>{
    const n=String(v.name||'').toLowerCase();
    const vl=String(v.lang||'').toLowerCase().replace('_','-');
    let score=0;
    // Prefer a genuinely female-labelled voice when the platform exposes one.
    // Gender metadata is not standardized by Web Speech, so this is intentionally
    // a conservative name/label heuristic; language matching remains the first rule.
    if(/\b(female|woman|girl|samantha|zira|hazel|susan|susan|karen|ava|sara|aria|jenny|libby|sonia|google us english female)\b/.test(n))score-=12;
    if(/\b(david|mark|george|daniel|alex|guy|male|man)\b/.test(n))score+=8;
    if(n.includes('natural')||n.includes('neural')||n.includes('premium')||n.includes('enhanced'))score-=8;
    if(n.includes('google'))score-=5;
    if(n.includes('microsoft'))score-=3;
    if(v.localService===true)score-=2;
    if(v.localService===false)score+=1;
    if(vl===normalized)score-=3;
    if(v.default)score-=1;
    return score;
  };
  return [...candidates].sort((a,b)=>qualityRank(a)-qualityRank(b))[0];
}
function sheriAndroidTtsProfile(lang){
  const voices=window.speechSynthesis?speechSynthesis.getVoices():[];
  const isAndroid=/Android/i.test(navigator.userAgent||'');
  const voice=pickVoice(lang);
  return {
    isAndroid,
    voiceCount:voices.length,
    selectedVoice:voice?voice.name:null,
    selectedLang:voice?voice.lang:null,
    localService:voice?.localService ?? null,
    requestedVolume:SHERI_TTS_VOLUME,
    requestedRate:isAndroid?SHERI_ANDROID_TTS_RATE:1.03
  };
}

let sheriDiagEl=null;
function sheriDiagEnsure(){
  if(sheriDiagEl)return sheriDiagEl;
  const d=document.createElement('div');
  d.id='sheriPhoneDiag';
  d.style.cssText='position:fixed;left:10px;right:10px;bottom:12px;z-index:99999;background:rgba(15,23,42,.96);color:#fff;border:1px solid rgba(255,255,255,.18);border-radius:14px;padding:10px 12px;font:12px/1.45 system-ui,sans-serif;box-shadow:0 8px 30px rgba(0,0,0,.35);max-height:42vh;overflow:auto;display:none;';
  d.innerHTML='<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px"><b>🔧 Shericeri Voice Diagnostics — V14.4.32 Cross-Platform Voice</b><button id="sheriDiagClose" style="background:none;border:0;color:#fff;font-size:18px">×</button></div><div id="sheriDiagRows"></div>';
  document.body.appendChild(d);
  d.querySelector('#sheriDiagClose').onclick=()=>{d.style.display='none'};
  sheriDiagEl=d;
  return d;
}
function sheriDiagShow(){const d=sheriDiagEnsure();d.style.display='block';refreshSheriAudioInputs();const rows=d.querySelector('#sheriDiagRows');if(rows){const set=(label,value)=>{let row=document.getElementById('sheriDiag_'+label.replace(/[^a-z0-9]/gi,''));if(!row){row=document.createElement('div');row.id='sheriDiag_'+label.replace(/[^a-z0-9]/gi,'');row.style.cssText='padding:3px 0;border-bottom:1px solid rgba(255,255,255,.08)';rows.appendChild(row)}row.innerHTML='<span style="opacity:.72">'+esc(label)+'</span>: <b>'+esc(String(value))+'</b>'};set('Runtime version','V14.4 Cross-Platform Voice');set('Service Worker controller',navigator.serviceWorker?.controller?'ACTIVE / CONTROLLING':'NOT CONTROLLING YET');set('Service Worker script',navigator.serviceWorker?.controller?.scriptURL||'none yet')}}
function sheriDiagClearTurn(){
  const d=sheriDiagEnsure(),rows=d.querySelector('#sheriDiagRows');
  if(!rows)return;
  // Keep session-level microphone/greeting measurements visible while replacing
  // only per-turn ASR/AI/TTS details on the next utterance.
  const keep=new Set([
    'Browser','TTSavailable','MediaRecorder','Selectedlanguage','SelectedTTSvoice',
    'Microphonestartupclock','getUserMediapermissionlatency','Micstartupready','Latencybylanguage','Micreadyfirstaudibleresponse','Turnfirstaudibleresponse',
    'Microphoneready','Microphoneautoselection','Microphoneexactdeviceretry',
    'Microphoneselectedinputattempt','Greetinglanguage','Micreadyfirstspeech',
    'Micreadygreetingaudible','Greetingqueueaudiblestart','Turnmode','Sessionstate'
  ]);
  [...rows.children].forEach(row=>{if(!keep.has(row.id.replace(/^sheriDiag_/,'')))row.remove();});
}
function sheriResetTurnDiagnostics(){
  sheriTurnStartedAt=performance.now();
  sheriTtsQueuedAt=0;
  sheriTtsStartedAt=0;
  sheriWhisperFinishedAt=0;
  sheriRecordingStoppedAt=0;
  sheriAdvisorFirstChunkAt=0;
}
function sheriDiagSet(label,value){
  const d=sheriDiagEnsure(), rows=d.querySelector('#sheriDiagRows');
  let row=document.getElementById('sheriDiag_'+label.replace(/[^a-z0-9]/gi,''));
  if(!row){row=document.createElement('div');row.id='sheriDiag_'+label.replace(/[^a-z0-9]/gi,'');row.style.cssText='padding:3px 0;border-bottom:1px solid rgba(255,255,255,.08)';rows.appendChild(row)}
  row.innerHTML='<span style="opacity:.72">'+esc(label)+'</span>: <b>'+esc(String(value))+'</b>';
}
const sheriLatencyByLanguage={};
function sheriRecordLatency(field,value,lang=currentShericeriLang()){
  const key=String(lang||'en-US').slice(0,2).toUpperCase();
  if(!Number.isFinite(Number(value)))return;
  const record=sheriLatencyByLanguage[key]||(sheriLatencyByLanguage[key]={});
  record[field]=Math.round(Number(value));
  const summary=Object.entries(sheriLatencyByLanguage).map(([code,v])=>
    code+': mic '+(v.mic??'—')+' ms, queue '+(v.queue??'—')+' ms, greeting '+(v.greeting??'—')+' ms, first speech '+(v.firstSpeech??'—')+' ms, reply audio '+(v.response??'—')+' ms'
  ).join(' | ');
  sheriDiagSet('Latency by language',summary);
}
let sheriSelectedAudioInputId='';
let sheriAudioInputDevices=[];

function sheriScoreInputDevice(device){
  const label=(device?.label||'').toLowerCase();
  if(/stereo mix|what u hear|loopback|wave out|monitor|virtual|vb-audio|voicemeeter|mix(ing)? output/.test(label)) return -100;
  if(/microphone|mic|internal|built-?in|array|realtek.*microphone|headset microphone|usb microphone|webcam microphone/.test(label)) return 100;
  return 10;
}

async function refreshSheriAudioInputs(preferredId=''){
  const select=document.getElementById('sheriMicSelect');
  if(!select||!navigator.mediaDevices?.enumerateDevices)return;
  try{
    const devices=await navigator.mediaDevices.enumerateDevices();
    sheriAudioInputDevices=devices.filter(d=>d.kind==='audioinput');
    const current=preferredId||sheriSelectedAudioInputId;
    select.innerHTML='';
    if(!sheriAudioInputDevices.length){
      select.innerHTML='<option value="">No microphone inputs reported</option>';
      return;
    }
    const ordered=[...sheriAudioInputDevices].sort((a,b)=>sheriScoreInputDevice(b)-sheriScoreInputDevice(a));
    ordered.forEach((d,i)=>{
      const opt=document.createElement('option');
      opt.value=d.deviceId;
      opt.textContent=d.label||`Microphone ${i+1}`;
      if(d.deviceId===current)opt.selected=true;
      select.appendChild(opt);
    });
    if(!select.value){
      const best=ordered[0];
      select.value=best.deviceId;
    }
    sheriSelectedAudioInputId=select.value||'';
    const label=(ordered.find(d=>d.deviceId===sheriSelectedAudioInputId)?.label||'selected input');
    const status=document.getElementById('sheriMicSelectStatus');
    if(status){
      const bad=sheriScoreInputDevice(ordered.find(d=>d.deviceId===sheriSelectedAudioInputId))<0;
      status.textContent=bad?'⚠️ This is a loopback/system-output input. Select the physical microphone instead.':'✅ Selected input: '+label;
    }
    select.onchange=()=>{
      sheriSelectedAudioInputId=select.value||'';
      const d=sheriAudioInputDevices.find(x=>x.deviceId===sheriSelectedAudioInputId);
      const status=document.getElementById('sheriMicSelectStatus');
      const bad=sheriScoreInputDevice(d)<0;
      if(status)status.textContent=bad?'⚠️ This is a loopback/system-output input. Select the physical microphone instead.':'✅ Selected input: '+(d?.label||'selected input');
    };
  }catch(err){
    sheriDiagSet('Microphone device list','FAILED: '+(err?.message||err));
  }
}

function sheriAudioConstraints(){
  const audio={echoCancellation:true,noiseSuppression:true,autoGainControl:true};
  if(sheriSelectedAudioInputId)audio.deviceId={exact:sheriSelectedAudioInputId};
  return {audio};
}

function sheriDiagReset(){
  const d=sheriDiagEnsure(), rows=d.querySelector('#sheriDiagRows');
  rows.innerHTML='';
  sheriDiagSet('Browser',navigator.userAgent.includes('Android')?'Android':'Other');
  sheriDiagSet('TTS available',!!window.speechSynthesis);
  sheriDiagSet('MediaRecorder',!!window.MediaRecorder);
  refreshSheriAudioInputs();
}

function setSheriStatus(text){
  const a=document.getElementById('shericeriStatus');
  const b=document.getElementById('sheriHeroStatus');
  if(a)a.textContent=text;
  if(b)b.textContent=text;
}
function showSheriHero(){
  const hero=document.getElementById('sheriHero');
  const heroLang=document.getElementById('sheriHeroLang');
  const pageLang=document.getElementById('shericeriLang');
  if(pageLang&&heroLang)heroLang.value=pageLang.value;
  hero.classList.add('active');
  requestAnimationFrame(()=>requestAnimationFrame(()=>hero.classList.add('show-img')));
}
function hideSheriHero(){
  const hero=document.getElementById('sheriHero');
  hero.classList.remove('show-img','listening');
  setTimeout(()=>hero.classList.remove('active'),350);
}
function launchShericeri(){show('shericeri')}
function stopShericeriHero(){stopShericeri()}
function heroShericeriTalk(){
  // The full-screen hero intentionally sits above the page mic button.
  // Give the hero its own talk control so the user is never trapped with only End.
  if(!shericeriActive){
    startShericeriLoop();
    return;
  }
  if(sheriIsSpeaking||sheriResponsePhase==='tts_starting'||sheriResponsePhase==='tts_speaking'){
    setSheriStatus('Shericeri is speaking…');
    return;
  }
  if(sheriAwaitingUserTurn){
    sheriAwaitingUserTurn=false;
    shericeriListenOnce();
    return;
  }
  if(shericeriRecorder?.state==='recording'){
    setSheriStatus('Shericeri is listening…');
    return;
  }
  shericeriListenOnce();
}
function sheriLangCode(){ return currentShericeriLang().slice(0,2).toLowerCase(); }
function sheriIsKinyarwanda(){ return sheriLangCode()==='rw'; }
function sheriUiLangCode(){const c=String(document.documentElement?.lang||'en').slice(0,2).toLowerCase();return ['en','rw','fr','sw'].includes(c)?c:'en';}
function sheriLocalized(en,fr,rw,sw){const c=sheriUiLangCode(),value=c==='rw'?rw:c==='fr'?fr:c==='sw'?sw:en;if(value!=null&&value!=='')return value;try{return c==='en'?en:(window.AIBOS_I18N?.translate?.(en)||en)}catch(_){return en}}
function sheriDocumentLocale(){const c=sheriUiLangCode();return c==='rw'?'rw-RW':c==='fr'?'fr-FR':c==='sw'?'sw-TZ':'en-US';}
function sheriDocumentText(en,fr,rw,sw){return sheriLocalized(en,fr,rw,sw);}
function sheriDocumentAutoText(value){const raw=String(value??'');if(sheriUiLangCode()==='en')return raw;try{return window.AIBOS_I18N?.translate?.(raw)||raw}catch(_){return raw}}
function sheriDocumentDate(value,options){if(!value)return '—';const date=value instanceof Date?value:(/^\d{4}-\d{2}-\d{2}$/.test(String(value))?new Date(String(value)+'T12:00:00'):new Date(value));if(Number.isNaN(date.getTime()))return String(value);try{return new Intl.DateTimeFormat(sheriDocumentLocale(),options||{year:'numeric',month:'short',day:'numeric'}).format(date)}catch(_){return date.toLocaleDateString()}}
function sheriDocumentDateTime(value){return sheriDocumentDate(value,{year:'numeric',month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'});}
function sheriDocumentReceiptDateTime(value){if(!value)return '—';const date=value instanceof Date?value:new Date(value);if(Number.isNaN(date.getTime()))return String(value);try{return new Intl.DateTimeFormat(sheriDocumentLocale(),{year:'numeric',month:'short',day:'numeric',hour:'2-digit',minute:'2-digit',timeZone:'Africa/Kigali'}).format(date)}catch(_){return sheriDocumentDateTime(date)}}
function sheriDocumentMoney(value){try{return new Intl.NumberFormat(sheriDocumentLocale(),{style:'currency',currency:merchantCurrency(),maximumFractionDigits:20}).format(Number(value)||0)}catch(_){return money(value)}}
function sheriDocumentPdfText(value){return String(value??'').replace(/[’‘]/g,"'").replace(/[–—]/g,'-');}

function sheriSafeErrorMessage(error,fallbackEn,fallbackFr,fallbackRw,fallbackSw){
  // Only stable application error identifiers or PostgreSQL SQLSTATE classes
  // are interpreted. Raw server messages are never returned to merchant UI.
  const raw=String(error?.error_code||error?.code||'').trim();
  const code=raw.toUpperCase();
  let category='';
  if(['PERMISSION_DENIED','AIBOS_PERMISSION_DENIED','42501'].includes(code))category='permission';
  else if(['CONFLICT','AIBOS_CONFLICT','40001','40P01','23505'].includes(code))category='conflict';
  else if(['VALIDATION_FAILED','AIBOS_VALIDATION_FAILED'].includes(code))category='validation';
  else if(['INTEGRITY_ERROR','AIBOS_INTEGRITY_ERROR'].includes(code)||/^23[A-Z0-9]{3}$/.test(code))category='integrity';
  else if(['SERVICE_UNAVAILABLE','AIBOS_SERVICE_UNAVAILABLE'].includes(code)||/^08[A-Z0-9]{3}$/.test(code))category='connection';
  const messages={
    permission:[
      'You do not have permission to complete this action.',
      'Vous n’avez pas l’autorisation d’effectuer cette action.',
      'Nta burenganzira ufite bwo gukora iki gikorwa.',
      'Huna ruhusa ya kutekeleza kitendo hiki.'
    ],
    conflict:[
      'This record changed or conflicts with another operation. Refresh and review it before trying again.',
      'Cet enregistrement a changé ou entre en conflit avec une autre opération. Actualisez-le et vérifiez-le avant de réessayer.',
      'Aya makuru yahindutse cyangwa abangamiwe n’ikindi gikorwa. Ongera uyavugurure uyasuzume mbere yo kongera kugerageza.',
      'Rekodi hii imebadilika au inakinzana na shughuli nyingine. Onyesha upya na uikague kabla ya kujaribu tena.'
    ],
    validation:[
      'Some information needs to be checked. Review the entries and try again.',
      'Certaines informations doivent être vérifiées. Contrôlez les données puis réessayez.',
      'Hari amakuru agomba kugenzurwa. Yagenzure wongere ugerageze.',
      'Baadhi ya taarifa zinahitaji kukaguliwa. Kagua maingizo kisha ujaribu tena.'
    ],
    integrity:[
      'The system could not safely complete this action. No further attempt was made; contact support if it continues.',
      'Le système n’a pas pu effectuer cette action en toute sécurité. Aucune autre tentative n’a été faite ; contactez le support si le problème persiste.',
      'Sisitemu ntiyashoboye kurangiza iki gikorwa mu mutekano. Nta yindi gerageza yakozwe; hamagara ubufasha nibikomeza.',
      'Mfumo haukuweza kukamilisha kitendo hiki kwa usalama. Hakuna jaribio jingine lililofanywa; wasiliana na usaidizi tatizo likiendelea.'
    ],
    connection:[
      'The service is temporarily unavailable. Your saved work has not been reported as completed; check the connection and retry.',
      'Le service est temporairement indisponible. Votre travail enregistré n’est pas confirmé comme terminé ; vérifiez la connexion puis réessayez.',
      'Serivisi ntibonetse by’igihe gito. Ntabwo byemejwe ko ibyo wakoze birangiye; genzura internet wongere ugerageze.',
      'Huduma haipatikani kwa muda. Kazi yako haijathibitishwa kuwa imekamilika; angalia muunganisho kisha ujaribu tena.'
    ]
  };
  if(category)return messages[category][({en:0,fr:1,rw:2,sw:3})[sheriUiLangCode()]??0];
  const fallbacks=[fallbackEn,fallbackFr,fallbackRw,fallbackSw];
  return fallbacks[({en:0,fr:1,rw:2,sw:3})[sheriUiLangCode()]??0]||fallbackEn||'The action could not be completed.';
}
function sheriLocalizedErrorMessage(error,fallbackEn,fallbackFr,fallbackRw,fallbackSw){
  const raw=String(error?.message||error||'').trim(),lang=sheriUiLangCode();
  // Translate only a known exact application key. Never surface an unknown
  // server, storage or internal exception message directly to a merchant.
  if(raw&&lang!=='en'){try{const translated=window.AIBOS_I18N?.translate?.(raw);if(translated&&translated!==raw)return translated}catch(_){}}
  return sheriSafeErrorMessage(error,
    fallbackEn||'This action could not be completed. Your saved data has been preserved. Please try again.',
    fallbackFr||'Cette action n’a pas pu être effectuée. Vos données enregistrées ont été conservées. Veuillez réessayer.',
    fallbackRw||'Iki gikorwa nticyashoboye kurangira. Amakuru wabikije yararinzwe. Ongera ugerageze.',
    fallbackSw||'Kitendo hiki hakikuweza kukamilika. Data uliyohifadhi imehifadhiwa. Tafadhali jaribu tena.');
}
window.addEventListener('unhandledrejection',event=>{
  const reason=event.reason;
  console.error('[AIBOS unhandled async action]',reason);
  const message=sheriLocalizedErrorMessage(reason,
    'This action could not be completed. Your saved data has been preserved. Please try again.',
    'Cette action n’a pas pu être effectuée. Vos données enregistrées ont été conservées. Veuillez réessayer.',
    'Iki gikorwa nticyashoboye kurangira. Amakuru wabikije yararinzwe. Ongera ugerageze.',
    'Kitendo hiki hakikuweza kukamilika. Data uliyohifadhi imehifadhiwa. Tafadhali jaribu tena.');
  if(typeof sheriToast==='function')sheriToast(message,'error');
  event.preventDefault();
});

function sheriSyncLangSelectors(source){
  const page=document.getElementById('shericeriLang'), hero=document.getElementById('sheriHeroLang');
  const value=source?.value||currentShericeriLang();
  if(page&&page.value!==value)page.value=value;
  if(hero&&hero.value!==value)hero.value=value;
  /* App display language is independent from Shericeri speech language. */
  if(typeof sheriDiagSet==='function')sheriDiagSet('Selected language',value);
  try{ ensureVoicesLoaded().then(()=>{
    const v=pickVoice(value);
    if(typeof sheriDiagSet==='function')sheriDiagSet('Selected TTS voice',v?`${v.name} (${v.lang})`:(sheriIsKinyarwanda()?'No rw-RW voice exposed; bridge/device fallback required':'platform default'));
  }).catch(()=>{}); }catch(_){}
}
function currentShericeriLang(){
  const heroLang=document.getElementById('sheriHeroLang');
  const pageLang=document.getElementById('shericeriLang');
  return (heroLang&&heroLang.offsetParent!==null?heroLang.value:null)||(pageLang?pageLang.value:'en-US');
}

function toggleShericeri(){
  if(!shericeriActive){startShericeriLoop();return}
  if(sheriAwaitingUserTurn){sheriAwaitingUserTurn=false; const btn=document.getElementById('shericeriTalkBtn'); if(btn){btn.textContent='⏹️';btn.style.background='#dc2626'} shericeriListenOnce(); return}
  stopShericeri();
}
function sheriPrimeAndroidTts(){
  if(!/Android/i.test(navigator.userAgent||''))return;
  try{
    if(window.speechSynthesis){
      speechSynthesis.resume();
      speechSynthesis.getVoices();
    }
    if(typeof sheriDiagSet==='function')sheriDiagSet('Android TTS warm-up','resume + voice enumeration primed');
  }catch(_){}
}

async function startShericeriLoop(){
  // Unlock HTML audio during the user's tap so later Pindo audio is not blocked by Android autoplay policy.
  sheriUnlockKinyaAudio();
  sheriPrimeAndroidTts();
  if(!navigator.mediaDevices||!navigator.mediaDevices.getUserMedia||!window.MediaRecorder){
    setSheriStatus('Voice input is not supported in this browser. Try Chrome.');
    return;
  }
  showSheriHero();
  sheriDiagReset();
  sheriAwaitingUserTurn=false;
  sheriDiagSet('Turn mode','CONTINUOUS / hands-free');
  sheriDiagSet('Microphone request','starting');
  setSheriStatus('Requesting microphone access…');
  const sheriStartIsAndroid=/Android/i.test(navigator.userAgent||'');
  const micStartupStartedAt=performance.now();
  sheriDiagSet('Microphone startup clock','started ('+currentShericeriLang()+')');
  // Warm the speech engine in parallel with microphone permission. Waiting for
  // the voice list before opening the mic adds avoidable startup latency.
  try{ speechSynthesis?.resume(); }catch(_){}
  ensureVoicesLoaded(sheriStartIsAndroid?350:500).catch(()=>{});
  try{
    const isAndroid=/Android/i.test(navigator.userAgent);
    // Android uses the browser-default input; device enumeration is diagnostic
    // only and must not delay the microphone request. Desktop retains explicit
    // physical-input selection and verification.
    if(isAndroid) refreshSheriAudioInputs().catch(()=>{});
    else await refreshSheriAudioInputs();
    const selected=sheriAudioInputDevices.find(d=>d.deviceId===sheriSelectedAudioInputId);
    if(!isAndroid && (!selected || sheriScoreInputDevice(selected)<0)){
      const physical=[...sheriAudioInputDevices].filter(d=>sheriScoreInputDevice(d)>=0);
      const best=physical.sort((a,b)=>sheriScoreInputDevice(b)-sheriScoreInputDevice(a))[0];
      if(best){
        sheriSelectedAudioInputId=best.deviceId;
        const select=document.getElementById('sheriMicSelect'); if(select)select.value=best.deviceId;
        sheriDiagSet('Microphone auto-selection','PHYSICAL INPUT — '+(best.label||'selected microphone'));
      }else{
        sheriDiagSet('Microphone auto-selection','NO VERIFIED PHYSICAL INPUT');
      }
    }
    let micRequestStartedAt=performance.now();
    try{
      micRequestStartedAt=performance.now();
      shericeriMicStream=await navigator.mediaDevices.getUserMedia(sheriAudioConstraints());
      sheriMicReadyAt=performance.now();
      const micPermissionMs=Math.round(sheriMicReadyAt-micRequestStartedAt);
      sheriDiagSet('getUserMedia permission latency',micPermissionMs+' ms ('+currentShericeriLang()+')');
      sheriRecordLatency('mic',micPermissionMs);
      const micStartupMs=Math.round(sheriMicReadyAt-micStartupStartedAt);
      sheriDiagSet('Mic startup → ready',micStartupMs+' ms');
      sheriRecordLatency('startup',micStartupMs);
      sheriDiagSet('Microphone ready','YES — live stream acquired');
    }catch(primaryMicError){
      sheriDiagSet('Microphone selected-input attempt','FAILED — '+(primaryMicError?.name||primaryMicError?.message||primaryMicError));
      if(!isAndroid && sheriSelectedAudioInputId){
        sheriSelectedAudioInputId='';
        sheriDiagSet('Microphone exact-device retry','NOT USING BROWSER DEFAULT — re-enumerating physical inputs');
        await refreshSheriAudioInputs();
        const physical=[...sheriAudioInputDevices].filter(d=>sheriScoreInputDevice(d)>=0);
        const best=physical.sort((a,b)=>sheriScoreInputDevice(b)-sheriScoreInputDevice(a))[0];
        if(!best)throw primaryMicError;
        sheriSelectedAudioInputId=best.deviceId;
        shericeriMicStream=await navigator.mediaDevices.getUserMedia(sheriAudioConstraints());
        sheriMicReadyAt=performance.now();
        const micPermissionMs=Math.round(sheriMicReadyAt-micRequestStartedAt);
        sheriDiagSet('getUserMedia permission latency',micPermissionMs+' ms (fallback device; '+currentShericeriLang()+')');
        sheriRecordLatency('mic',micPermissionMs);
        const micStartupMs=Math.round(sheriMicReadyAt-micStartupStartedAt);
        sheriDiagSet('Mic startup → ready',micStartupMs+' ms');
        sheriRecordLatency('startup',micStartupMs);
        sheriDiagSet('Microphone ready','YES — fallback input acquired');
      }else{
        throw primaryMicError;
      }
    }
    const micTrack=shericeriMicStream.getAudioTracks()[0];
    const micSettings=micTrack?.getSettings?.()||{};
    const returnedDeviceId=micSettings.deviceId||'';
    const returned=sheriAudioInputDevices.find(d=>d.deviceId===returnedDeviceId);
    if(!isAndroid && returnedDeviceId && sheriSelectedAudioInputId && returnedDeviceId!==sheriSelectedAudioInputId){
      sheriDiagSet('Microphone verification','FAILED — browser returned a different input');
      throw new Error('Browser did not open the selected physical microphone.');
    }
    if(!isAndroid && returned && sheriScoreInputDevice(returned)<0){
      sheriDiagSet('Microphone verification','FAILED — loopback/virtual input returned');
      throw new Error('Browser returned a loopback or virtual audio input.');
    }
    sheriDiagSet('Microphone verification',returned?.label||micTrack?.label||'verified');
    sheriDiagSet('Microphone','granted — '+(micTrack?.label||'selected input'));
    sheriDiagSet('Mic settings',(micSettings.sampleRate||'?')+' Hz, '+(micSettings.channelCount||'?')+' channel(s)');
  }catch(err){
    console.warn('[Shericeri microphone access]',err);sheriDiagSet('Microphone',sheriDocumentText('Microphone access failed. Check the site permission and selected device.','L’accès au microphone a échoué. Vérifiez l’autorisation du site et le périphérique sélectionné.','Gukoresha mikoro byanze. Reba uruhushya rwa site n’igikoresho wahisemo.','Ufikiaji wa maikrofoni umeshindwa. Kagua ruhusa ya tovuti na kifaa kilichochaguliwa.'));
    setSheriStatus(sheriDocumentText('Could not access the microphone. Check microphone permission for this site.','Impossible d’accéder au microphone. Vérifiez son autorisation pour ce site.','Ntibyashobotse gukoresha mikoro. Reba uruhushya rw’iyi site.','Imeshindwa kufikia maikrofoni. Kagua ruhusa ya tovuti hii.'));
    hideSheriHero();
    return;
  }
  shericeriAudioCtx=new (window.AudioContext||window.webkitAudioContext)();
  const source=shericeriAudioCtx.createMediaStreamSource(shericeriMicStream);
  shericeriAnalyser=shericeriAudioCtx.createAnalyser();
  shericeriAnalyser.fftSize=256;
  source.connect(shericeriAnalyser);
  shericeriActive=true;
  sheriAwaitingUserTurn=false;
  sheriSleepAfterTtsTurnId=0;
  sheriResetSpeechState();
  const btn=document.getElementById('shericeriTalkBtn');
  if(btn){btn.textContent='⏹️';btn.style.background='#dc2626'}
  const heroBtn=document.getElementById('sheriHeroTalkBtn');
  if(heroBtn){heroBtn.textContent='🔊 Greeting…';heroBtn.disabled=true;}
  setSheriStatus('Shericeri is greeting you…');
  sheriDiagSet('Session state','GREETING before listening');
  sheriGreetingQueuedAt=performance.now();
  sheriDiagSet('Greeting language',currentShericeriLang());
  const micToGreetingQueue=sheriMicReadyAt?Math.round(sheriGreetingQueuedAt-sheriMicReadyAt):null;
  sheriDiagSet('Mic ready → greeting queued',micToGreetingQueue!==null?micToGreetingQueue+' ms ('+currentShericeriLang()+')':'mic timestamp unavailable');
  if(micToGreetingQueue!==null)sheriRecordLatency('queue',micToGreetingQueue,currentShericeriLang());
  sheriDiagSet('Farewell sleep guard','NOT ARMED — session stays active until explicit selected-language farewell');
  sheriEnqueueSpeech(sheriTapGreeting(),sheriTurnId);
}
function sheriSleepAfterGoodbye(turnId){
  if(turnId!==sheriTurnId)return;
  sheriActiveRecordingId='';
  if(sheriNextListenTimer){clearTimeout(sheriNextListenTimer);sheriNextListenTimer=null}
  sheriSleepAfterTtsTurnId=turnId;
  sheriResponsePhase='goodbye_waiting_for_tts';
  shericeriActive=false;
  sheriAwaitingUserTurn=false;
  clearInterval(shericeriVadTimer);
  try{shericeriRecorder&&shericeriRecorder.state!=='inactive'&&shericeriRecorder.stop()}catch(e){}
  if(shericeriMicStream){shericeriMicStream.getTracks().forEach(t=>t.stop());shericeriMicStream=null}
  if(shericeriAudioCtx){try{shericeriAudioCtx.close()}catch(e){}shericeriAudioCtx=null}
  const btn=document.getElementById('shericeriTalkBtn');
  if(btn){btn.textContent='🎙️';btn.style.background=''}
  setSheriStatus('Goodbye — Shericeri is resting.');
  sheriDiagSet('Session state','SLEEPING after goodbye');
}

function stopShericeri(){
  sheriSleepAfterTtsTurnId=0;
  sheriActiveRecordingId='';
  if(sheriNextListenTimer){clearTimeout(sheriNextListenTimer);sheriNextListenTimer=null}
  shericeriActive=false;
  sheriAwaitingUserTurn=false;
  const btn=document.getElementById('shericeriTalkBtn');
  if(btn){btn.textContent='🎙️';btn.style.background=''}
  const heroBtn=document.getElementById('sheriHeroTalkBtn');
  if(heroBtn){heroBtn.textContent='🎙️ Talk';heroBtn.disabled=false;}
  setSheriStatus('Tap to start talking with Shericeri.');
  clearInterval(shericeriVadTimer);
  try{shericeriRecorder&&shericeriRecorder.state!=='inactive'&&shericeriRecorder.stop()}catch(e){}
  if(shericeriMicStream){shericeriMicStream.getTracks().forEach(t=>t.stop());shericeriMicStream=null}
  if(shericeriAudioCtx){try{shericeriAudioCtx.close()}catch(e){}shericeriAudioCtx=null}
  sheriResetSpeechState();
  /* Keep the last four exchanges available when the next voice session starts. */ // each tap-to-talk session starts with a clean memory
  hideSheriHero();
}
function sheriVadDiag(label,value){
  if(typeof sheriDiagSet==='function') sheriDiagSet(label,value);
}
function sheriStopBrowserRecorder(reason='manual'){
  const r=shericeriRecorder;
  if(!r||r.state==='inactive')return false;
  try{
    sheriDiagSet('Recorder stop request',reason);
    if(typeof r.requestData==='function')r.requestData();
  }catch(_){}
  try{r.stop();return true}catch(e){sheriDiagSet('Recorder stop error',String(e?.message||e));return false;}
}
function shericeriListenOnce(){
  // TTS interruption protection: while Shericeri is speaking, microphone VAD must
  // not create a new turn from speaker feedback or audio bleed.
  if(sheriIsSpeaking||sheriResponsePhase==='tts_starting'||sheriResponsePhase==='tts_speaking'){
    sheriVadDiag('VAD blocked','TTS speaking');
    return;
  }
  if(!shericeriActive||!shericeriMicStream)return;
  // Every browser recording gets a unique identity. This prevents a late onstop
  // callback from an older recorder from being mistaken for the current turn.
  const recordingId=sheriUuid();
  sheriActiveRecordingId=recordingId;
  const recordingStartedAt=performance.now();
  const chunks=[];
  let mimeType='audio/webm';
  for(const t of ['audio/webm;codecs=opus','audio/webm','audio/mp4','audio/ogg;codecs=opus']){
    if(window.MediaRecorder.isTypeSupported&&MediaRecorder.isTypeSupported(t)){mimeType=t;break}
  }
  try{
    shericeriRecorder=new MediaRecorder(shericeriMicStream,{mimeType});
  }catch(e){
    shericeriRecorder=new MediaRecorder(shericeriMicStream);
  }
  shericeriRecorder.ondataavailable=e=>{if(e.data&&e.data.size>0)chunks.push(e.data)};
  shericeriRecorder.onstop=async()=>{
    document.getElementById('sheriHero').classList.remove('listening');
    const stoppedAt=performance.now();
    const blob=new Blob(chunks,{type:mimeType});
    // A recorder callback can arrive after stopShericeri() or after a newer
    // recording has already started. Never let that old callback feed Whisper.
    if(recordingId!==sheriActiveRecordingId){
      sheriDiagSet('Recording stale callback','IGNORED '+recordingId+'; current='+sheriActiveRecordingId);
      return;
    }
    sheriActiveRecordingId='';
    if(stopReason==='no speech — keep session open'){
      sheriDiagSet('Idle listen cycle','NO SPEECH — microphone session remains active');
      sheriDiagSet('Session state','ACTIVE / waiting for user speech');
      setSheriStatus('I’m still here and listening…');
      if(shericeriActive)setTimeout(()=>{if(shericeriActive&&!sheriIsSpeaking&&!sheriStreamActive)shericeriListenOnce();},180);
      return;
    }
    sheriRecordingStoppedAt=stoppedAt;
    sheriDiagSet('Recording ID',recordingId);
    sheriDiagSet('Recording duration',Math.round(stoppedAt-recordingStartedAt)+' ms');
    sheriDiagSet('Recording','stopped — '+(blob.size/1024).toFixed(1)+' KB');
    sheriDiagSet('Recording bytes',String(blob.size));
    try{
      const buf=await blob.arrayBuffer();
      const b=new Uint8Array(buf);
      const first=Array.from(b.slice(0,16)).map(n=>n.toString(16).padStart(2,'0').toUpperCase()).join(' ');
      sheriDiagSet('Recording first bytes',first||'(empty)');
      if((blob.type||mimeType).toLowerCase().startsWith('audio/webm')){
        sheriDiagSet('WebM signature',b.length>=4&&b[0]===0x1a&&b[1]===0x45&&b[2]===0xdf&&b[3]===0xa3?'VALID (EBML)':'INVALID');
      }
      if(window.crypto?.subtle){
        const digest=await crypto.subtle.digest('SHA-256',buf);
        sheriDiagSet('Recording SHA-256',Array.from(new Uint8Array(digest)).map(n=>n.toString(16).padStart(2,'0')).join(''));
      }
    }catch(e){ sheriDiagSet('Recording integrity','FAILED: '+(e?.message||e)); }
    sheriVadDiag('VAD speech energy detected',speechEnergyDetected?'YES':'NO');
    sheriVadDiag('VAD speech confirmed',speechConfirmed?'YES':'NO');
    sheriVadDiag('VAD silence duration',Math.round(silenceDuration)+' ms');
    sheriVadDiag('VAD stop reason',stopReason||'manual/unknown');
    sheriVadDiag('VAD final',`energy=${speechEnergyDetected?'YES':'NO'}; confirmed=${speechConfirmed?'YES':'NO'}; max avg=${maxAvg.toFixed(1)}; max peak=${maxPeak}; silence=${Math.round(silenceDuration)}ms; reason=${stopReason||'manual/unknown'}`);
    sheriDiagSet('Audio type',blob.type||mimeType);
    await shericeriTranscribeAndRespond(blob,mimeType);
  };

  setSheriStatus('Listening…');
  document.getElementById('sheriHero').classList.add('listening');
  shericeriRecorder.start(250);
  sheriDiagSet('Recording','started ('+mimeType+')');
  sheriDiagSet('Recording ID',recordingId);

  const startTime=Date.now();
  let speechEnergyDetected=false;
  let speechConfirmed=false;
  let hasSpoken=false; // legacy alias kept for compatibility with existing diagnostics
  let speechStartTime=null;
  let speechCandidateStart=null;
  let silenceStart=null;
  let silenceDuration=0;
  let maxAvg=0;
  let maxPeak=0;
  let stopReason='';
  const data=new Uint8Array(shericeriAnalyser.frequencyBinCount);
  const timeData=new Uint8Array(shericeriAnalyser.fftSize);
  const isAndroid=/Android/i.test(navigator.userAgent||'');
  const vadThreshold=isAndroid?SHERI_ANDROID_SPEECH_THRESHOLD:SHERI_SPEECH_THRESHOLD;
  // Desktop microphones often report much lower analyser averages than Android.
  // Use an adaptive time-domain RMS signal as a second speech detector instead of
  // relying on a fixed frequency-domain threshold. Android keeps its proven profile.
  let noiseRms=2.5;
  let noiseSamples=0;
  const silenceStopMs=isAndroid?Math.max(SHERI_ANDROID_SILENCE_STOP_MS,1400):1200;
  const minSpeechMs=isAndroid?SHERI_ANDROID_MIN_SPEECH_MS:180;
  // Silence before the user begins is not a reason to end the conversation.
  // Keep the mic session alive and recycle only the recorder after this idle window.
  const noSpeechTimeoutMs=15000;
  sheriVadDiag('VAD phase','LISTENING — waiting for speech');
  sheriVadDiag('VAD threshold',vadThreshold+' avg'+(isAndroid?' (Android profile)':''));
  sheriVadDiag('Latency profile','V13.0 — Android silence '+(silenceStopMs/1000).toFixed(2)+'s / min speech '+minSpeechMs+'ms / no-speech safety '+noSpeechTimeoutMs+'ms / VAD poll 75ms / auto-listen guard 100ms');
  sheriVadDiag('VAD authority','SOFT TIMING HINT — Whisper decides usable speech');
  sheriVadDiag('VAD profile',isAndroid?'ANDROID LOW-SIGNAL PROFILE':'DESKTOP ADAPTIVE MIC PROFILE');
  sheriVadDiag('VAD speech energy detected','NO');
  sheriVadDiag('VAD speech confirmed','NO');
  sheriVadDiag('VAD silence duration','0 ms');
  sheriVadDiag('VAD stop reason','—');
  sheriVadDiag('No-speech safety timeout',noSpeechTimeoutMs+' ms (Whisper still decides)');
  clearInterval(shericeriVadTimer);
  shericeriVadTimer=setInterval(()=>{
    if(!shericeriActive||!shericeriRecorder||shericeriRecorder.state==='inactive'){clearInterval(shericeriVadTimer);return}
    shericeriAnalyser.getByteFrequencyData(data);
    shericeriAnalyser.getByteTimeDomainData(timeData);
    let sum=0,peak=0;for(let i=0;i<data.length;i++){sum+=data[i];if(data[i]>peak)peak=data[i]}
    const avg=sum/data.length;
    let rmsSum=0,timePeak=0;
    for(let i=0;i<timeData.length;i++){const d=Math.abs(timeData[i]-128);rmsSum+=d*d;if(d>timePeak)timePeak=d;}
    const rms=Math.sqrt(rmsSum/timeData.length);
    if(!isAndroid && noiseSamples<10 && !speechConfirmed){ noiseRms=(noiseRms*0.7)+(rms*0.3); noiseSamples++; }
    const adaptiveDesktopSpeech=!isAndroid && rms>Math.max(4.0,noiseRms*1.8) && timePeak>7;
    const speechDetected=avg>vadThreshold || (isAndroid && peak>45 && avg>vadThreshold*0.55) || adaptiveDesktopSpeech;
    const now=Date.now();
    if(avg>maxAvg)maxAvg=avg;
    if(peak>maxPeak)maxPeak=peak;
    const elapsed=((now-startTime)/1000).toFixed(1);
    sheriVadDiag('VAD live',`${elapsed}s — avg ${avg.toFixed(1)} / peak ${peak} / RMS ${rms.toFixed(1)} / time-peak ${timePeak}`);
    sheriVadDiag('VAD max observed',`avg ${maxAvg.toFixed(1)} / peak ${maxPeak}`);
    if(!isAndroid)sheriVadDiag('Desktop adaptive speech',adaptiveDesktopSpeech?'YES':'NO — noise floor '+noiseRms.toFixed(1));
    // TTS interruption protection. Do not interpret speaker output as user speech.
    if(sheriIsSpeaking||sheriResponsePhase==='tts_starting'||sheriResponsePhase==='tts_speaking'){
      sheriVadDiag('VAD blocked','TTS speaking');
      clearInterval(shericeriVadTimer);
      sheriStopBrowserRecorder('VAD/TTS stop')
      return;
    }

    // VAD is now a soft timing hint. We still track the threshold crossings,
    // but a weak Android signal does NOT automatically discard a recording.
    if(speechDetected){
      speechEnergyDetected=true;
      sheriVadDiag('VAD speech energy detected','YES');
      if(!speechConfirmed){
        if(speechCandidateStart===null){
          speechCandidateStart=now;
          sheriVadDiag('VAD phase','SPEECH CANDIDATE');
        }
        if(now-speechCandidateStart>=minSpeechMs){
          speechStartTime=speechStartTime??speechCandidateStart;
          speechConfirmed=true;
          hasSpoken=true;
          sheriFirstSpeechAt=performance.now();
          const firstSpeechLatency=sheriMicReadyAt?Math.round(sheriFirstSpeechAt-sheriMicReadyAt):null;
          sheriDiagSet('Mic ready → first speech',firstSpeechLatency!==null?firstSpeechLatency+' ms ('+currentShericeriLang()+')':'mic ready timestamp unavailable');
          if(firstSpeechLatency!==null)sheriRecordLatency('firstSpeech',firstSpeechLatency);
          sheriVadDiag('VAD speech confirmed','YES');
          sheriVadDiag('VAD speech start',((speechStartTime-startTime)/1000).toFixed(1)+'s');
        }
      }
      silenceStart=null;
      silenceDuration=0;
      sheriVadDiag('VAD phase',speechConfirmed?'SPEECH DETECTED':'SPEECH CANDIDATE');
      sheriVadDiag('VAD silence duration','0 ms');
    }else if(speechConfirmed){
      if(silenceStart===null){
        silenceStart=now;
        silenceDuration=0;
        sheriVadDiag('VAD phase','SILENCE TIMER RUNNING');
      }else{
        silenceDuration=now-silenceStart;
        sheriVadDiag('VAD silence duration',Math.round(silenceDuration)+' ms');
        sheriVadDiag('VAD silence',((silenceDuration)/1000).toFixed(2)+'s / '+(silenceStopMs/1000).toFixed(2)+'s');
      }
      if(silenceStart!==null&&silenceDuration>=silenceStopMs){
        stopReason='silence after confirmed speech';
        sheriVadDiag('VAD stop reason',stopReason);
        clearInterval(shericeriVadTimer);
        sheriStopBrowserRecorder('VAD/TTS stop')
        return;
      }
    }else if(now-startTime>=noSpeechTimeoutMs){
      if(!speechEnergyDetected){
        stopReason='no speech — keep session open';
        sheriVadDiag('VAD stop reason','15s idle — recycle recorder, keep mic stream');
        sheriVadDiag('Session state','ACTIVE / continuous idle listening');
        clearInterval(shericeriVadTimer);
        sheriStopBrowserRecorder('idle listen cycle — keep microphone session active');
        return;
      }
      stopReason='VAD uncertain — sending captured audio to Whisper';
      sheriVadDiag('VAD stop reason',stopReason);
      sheriVadDiag('VAD phase','VAD UNCERTAIN — Whisper decides');
      clearInterval(shericeriVadTimer);
      sheriStopBrowserRecorder('VAD uncertain — send captured speech to Whisper');
      return;
    }
    if(now-startTime>=SHERI_MAX_RECORD_MS){
      stopReason='maximum recording duration';
      sheriVadDiag('VAD stop reason',stopReason);
      sheriVadDiag('VAD phase','MAX DURATION — stopping');
      clearInterval(shericeriVadTimer);
      sheriStopBrowserRecorder('VAD/TTS stop')
    }
  },75);
}
function blobToDataUrl(blob){return new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(r.result);r.onerror=reject;r.readAsDataURL(blob)})}
async function shericeriTranscribeAndRespond(blob,mimeType){
  sheriDiagClearTurn();
  sheriResetTurnDiagnostics();
  sheriDiagSet('Diagnostics turn','new pipeline turn');
  sheriDiagSet('Runtime version','V14.4 Cross-Platform Voice');
  const whisperRequestStarted=performance.now();
if(typeof sheriRecordingStoppedAt==='number' && sheriRecordingStoppedAt) sheriDiagSet('Recording stopped → Whisper request',Math.round(whisperRequestStarted-sheriRecordingStoppedAt)+' ms');
  if(blob.size<800){
    // Effectively silent clip (mic picked up nothing meaningful) — don't
    // waste a Whisper call, just prompt and keep listening.
    setSheriStatus('I didn\'t quite catch that — Whisper will decide whether there was usable speech.');
    setTimeout(()=>{if(shericeriActive)shericeriListenOnce()},400);
    return;
  }
  setSheriStatus('Shericeri is listening back…');
  let transcript='';
  const selectedLang=currentShericeriLang().slice(0,2);
  if(!navigator.onLine){
    sheriDiagSet('Voice route','OFFLINE LOCAL');
    if(selectedLang==='rw'){
      sheriDiagSet('Kinyarwanda STT bridge',window.SHERICERI_VOICE_BRIDGE?.transcribeBlob?'READY':'NOT INSTALLED');
      transcript=await sheriLocalStt(blob,'rw-RW')||'';
      if(!transcript){setSheriStatus('Kinyarwanda offline voice is not installed or could not transcribe this recording.');sheriDiagSet('Offline STT','FAILED / BRIDGE UNAVAILABLE');return;}
      sheriDiagSet('Offline STT','LOCAL NATIVE ASR');await sheriOfflineRouteText(transcript);return;
    }
    transcript=await sheriLocalStt(blob,selectedLang)||'';if(transcript){await sheriOfflineRouteText(transcript);return;}
    setSheriStatus('Offline voice input is unavailable on this device.');return;
  }
  try{
    const encodeStart=performance.now();
    const dataUrl=await blobToDataUrl(blob);
    sheriDiagSet('Encode',Math.round(performance.now()-encodeStart)+' ms');
    const lang=currentShericeriLang().slice(0,2);
    if(lang==='rw') sheriDiagSet('Kinyarwanda STT bridge',window.SHERICERI_VOICE_BRIDGE?.transcribeBlob?'READY':'NOT INSTALLED');
    const transcribeStart=performance.now();
    // Use raw fetch for transcription diagnostics so we can see the actual
    // HTTP status and JSON error body returned by the Edge Function. The
    // Supabase invoke helper collapses non-2xx responses into a generic
    // FunctionsHttpError and hides the provider response body.
    let currentSession;
    const {data:{session:existingSession}}=await sb.auth.getSession();
    currentSession=existingSession;
    if(!currentSession?.access_token){
      const {data:{session:refreshedSession},error:refreshError}=await sb.auth.refreshSession();
      if(refreshError||!refreshedSession?.access_token) throw refreshError||new Error('No valid Supabase session');
      currentSession=refreshedSession;
    }
    let res=await fetch(`${SUPABASE_URL}/functions/v1/advisor`,{
      method:'POST',
      headers:{'Content-Type':'application/json','apikey':SUPABASE_ANON_KEY,'Authorization':'Bearer '+currentSession.access_token},
      body:JSON.stringify({mode:lang==='rw'?'kinya_transcribe':'transcribe',audio:dataUrl,language:lang,diagnostic:true})
    });
    if(res.status===401){
      const {data:{session:refreshedSession},error:refreshError}=await sb.auth.refreshSession();
      if(refreshError||!refreshedSession?.access_token) throw refreshError||new Error('Session refresh failed after Whisper 401');
      currentSession=refreshedSession;
      res=await fetch(`${SUPABASE_URL}/functions/v1/advisor`,{
        method:'POST',
        headers:{'Content-Type':'application/json','apikey':SUPABASE_ANON_KEY,'Authorization':'Bearer '+currentSession.access_token},
        body:JSON.stringify({mode:lang==='rw'?'kinya_transcribe':'transcribe',audio:dataUrl,language:lang,diagnostic:true})
      });
    }
    const whisperMs=Math.round(performance.now()-transcribeStart);
    sheriWhisperFinishedAt=performance.now();
    sheriDiagSet('Whisper HTTP',res.status+(res.ok?' OK':' ERROR'));
    sheriDiagSet('Whisper round-trip',whisperMs+' ms');
    let whisperBody=null;
    const responseText=await res.text();
    try{whisperBody=responseText?JSON.parse(responseText):null}catch(_){whisperBody=null;}
    if(res.ok){
      const transcriptText=(whisperBody?.transcript||'').trim();
      if(transcriptText){
        transcript=transcriptText;
        sheriDiagSet('Transcript',transcript);
        if(whisperBody?.model)sheriDiagSet('Whisper model',whisperBody.model);
        if(whisperBody?.provider)sheriDiagSet('STT provider',whisperBody.provider);
        if(whisperBody?.primary_provider_error)sheriDiagSet('Primary Kinyarwanda STT error',String(whisperBody.primary_provider_error).slice(0,700));
        if(whisperBody?.language)sheriDiagSet('STT language constraint',String(whisperBody.language));
        if(whisperBody?.audio_bytes!=null)sheriDiagSet('Whisper audio bytes',String(whisperBody.audio_bytes));
        if(whisperBody?.audio_mime)sheriDiagSet('Whisper audio MIME',whisperBody.audio_mime);
        if(whisperBody?.webm_signature)sheriDiagSet('Whisper WebM signature',whisperBody.webm_signature);
      }else{
        sheriDiagSet('Whisper error','HTTP 200 but empty transcript');
      }
    }else{
      const providerStatus=whisperBody?.provider_status;
      const providerError=whisperBody?.provider_error||whisperBody?.error||responseText||'No error body returned';
      sheriDiagSet('Whisper provider HTTP',String(providerStatus||res.status));
      sheriDiagSet('Whisper provider error',String(providerError).slice(0,900));
      if(whisperBody?.model)sheriDiagSet('Whisper model',whisperBody.model);
      if(whisperBody?.audio_bytes!=null)sheriDiagSet('Whisper audio bytes',String(whisperBody.audio_bytes));
      if(whisperBody?.audio_mime)sheriDiagSet('Whisper audio MIME',whisperBody.audio_mime);
      if(whisperBody?.webm_signature)sheriDiagSet('Whisper WebM signature',whisperBody.webm_signature);
      console.error('Shericeri Whisper failure:',{status:res.status,body:whisperBody,raw:responseText});
    }
  }catch(err){console.error('Shericeri transcribe exception:',err);}
  if(!shericeriActive)return;
  if(transcript.length<2){
    setSheriStatus('I didn\'t quite catch that — Whisper will decide whether there was usable speech.');
    setTimeout(()=>{if(shericeriActive)shericeriListenOnce()},400);
    return;
  }
  shericeriRespond(transcript);
}
// ── Fast lane: answer common questions instantly from local data, no AI call ─
// Big latency win for the questions that don't need an LLM at all.
// Deterministic conversational lane: no Groq call for obvious acknowledgements,
// greetings, or session-ending phrases. This preserves the V11 deterministic
// routing philosophy while saving latency and LLM tokens.
function sheriNormalizePhrase(q){
  return (q||'').toLowerCase().replace(/[’‘]/g,"'").replace(/\s+/g,' ').trim();
}
function sheriIsGoodbyePhrase(q){
  const text=sheriNormalizePhrase(q);
  const lang=sheriLanguageKey();
  // Only an explicit farewell in the currently selected language ends a session.
  if(lang==='rw') return /^(murabeho(?: cyane)?|urabeho(?: neza)?|ndagusezeye|turaongera(?: kuganira)?|tuzongera kuganira|ni aho|tugire amahoro)[!.?]*$/i.test(text);
  if(lang==='fr') return /^(au revoir|à bientôt|a bientot|à demain|a demain|bonne journée|bonne journee|bonne soirée|bonne soiree|adieu|je vous laisse|on se reparle)[!.?]*$/i.test(text);
  return /^(bye|goodbye|good night|see you|see you later|see you soon|talk to you later|catch you later|bye bye|see ya|take care|have a good day|have a good evening)[!.?]*$/i.test(text);
}
function sheriLanguageKey(){
  const l=currentShericeriLang();
  return /^fr/i.test(l)?'fr':/^rw/i.test(l)?'rw':'en';
}
function sheriTapGreeting(){
  const k=sheriLanguageKey();
  return k==='fr'?'Bonjour ! Je suis Shericeri. Dites-moi, que puis-je faire pour vous ?':k==='rw'?'Muraho! Ndi Shericeri. Mbwira, uyu munsi ngufashe iki?':'Hello! I’m Shericeri. What can I help you with today?';
}
function sheriLocalizeConversationResponse(kind){
  const k=sheriLanguageKey();
  if(kind==='greeting') return k==='fr'?'Bonjour ! Sur quoi travaillons-nous aujourd’hui ?':k==='rw'?'Muraho! Ni iki twakoraho uyu munsi?':'Hello! What are we working on today?';
  if(kind==='thanks') return k==='fr'?'Avec plaisir ! Je suis là pour vous aider.':k==='rw'?'Nta kibazo rwose, ndi hano ngo ngufashe.':'Anytime! I\'m here to help.';
  if(kind==='goodbye') return k==='fr'?'Au revoir ! Prenez soin de vous.':k==='rw'?'Murabeho! Uzakomeze ugire umunsi mwiza.':'Bye! Take care and keep those sales moving.';
  return '';
}
function sheriTranslateBusinessFast(answer){
  const k=sheriLanguageKey();
  if(k==='en')return answer;
  const rev=revenue(),pr=profit(),exp=totalExpenses(),low=activeProducts().filter(p=>p.stock<=p.reorder),best=bestProducts()[0];
  const q=String(answer||'').toLowerCase();
  if(k==='fr'){
    if(q.includes("you've sold"))return `Vous avez réalisé ${money(rev)} de ventes jusqu’à présent, sur ${state.sales.filter(s=>!s.voided).length} transactions.`;
    if(q.includes('total expenses'))return `Vos dépenses totales s’élèvent à ${money(exp)}.`;
    if(q.includes('estimated profit')||q.includes('sitting at'))return pr>=0?`Votre bénéfice estimé est de ${money(pr)}.`:`Votre perte estimée est de ${money(Math.abs(pr))}.`;
    if(q.includes('stock levels'))return low.length?`Priorité de réassort : ${low.slice(0,3).map(p=>p.name).join(', ')}.`:'Les niveaux de stock sont satisfaisants.';
    if(best&&q.includes('star right now'))return `${best.name} est votre meilleur produit actuellement, avec ${money(best.rev)} de chiffre d’affaires.`;
  }
  if(k==='rw'){
    if(q.includes("you've sold"))return `Kugeza ubu, umaze kugurisha ibifite agaciro ka ${money(rev)}, mu nshuro ${state.sales.filter(s=>!s.voided).length} zo kugurisha.`;
    if(q.includes('total expenses'))return `Amafaranga wakoresheje yose ni ${money(exp)}.`;
    if(q.includes('estimated profit')||q.includes('sitting at'))return pr>=0?`Inyungu igereranijwe ni ${money(pr)}.`:`Igihombo igereranijwe ni ${money(Math.abs(pr))}.`;
    if(q.includes('stock levels'))return low.length?`Ibyihutirwa kongera mu bubiko ni: ${low.slice(0,3).map(p=>p.name).join(', ')}.`:'Ububiko bwawe bumeze neza.';
    if(best&&q.includes('star right now'))return `${best.name} ni cyo gicuruzwa kiri ku isonga, gifite amafaranga yinjijwe angana na ${money(best.rev)}.`;
  }
  return answer;
}
function sheriConversationFastLane(q){
  const text=sheriNormalizePhrase(q);
  // Deterministic Kinyarwanda hearing check: no cloud call and no stale history.
  if(/^(uranyumva|uranyumva neza|urashobora kunyumva|urashobora kunyumva neza)[!.?]*$/i.test(text)){
    const k=sheriLanguageKey();
    return k==='rw'?'Yego, ndakumva neza.':k==='fr'?'Oui, je vous entends bien.':'Yes, I can hear you clearly.';
  }
  if(/^(so|okay|ok|alright|all right|well|hmm|hm|yeah|yes)[!.?]*$/i.test(text)){ const k=sheriLanguageKey(); return k==='rw'?'Yego — ndagutega amatwi.':k==='fr'?'D’accord — je vous écoute.':'Okay — I’m listening.'; }
  if(/^(hi|hello|hey|good morning|good afternoon|good evening|bonjour|salut|muraho|bite|amakuru)[!.?]*$/i.test(text)) return sheriLocalizeConversationResponse('greeting');
  if(/^(thanks|thank you|thank you so much|thanks a lot|many thanks|merci|merci beaucoup|murakoze|murakoze cyane)[!.?]*$/i.test(text)) return sheriLocalizeConversationResponse('thanks');
  if(sheriIsGoodbyePhrase(text)) return sheriLocalizeConversationResponse('goodbye');
  return null;
}

function sheriFastLane(q){
  const text=sheriNormalizePhrase(q);
  const low=activeProducts().filter(p=>p.stock<=p.reorder);
  const best=bestProducts()[0];
  const rev=revenue(),pr=profit(),exp=totalExpenses();
  const sales=state.sales.slice().sort((a,b)=>new Date(b.created_at||0)-new Date(a.created_at||0));
  const productName=s=>{const p=product(s.product_id);return p?.name||s.product_name_snapshot||'Deleted product'};
  const fmtSale=s=>`${productName(s)}, ${s.qty} × ${money(s.price)} = ${money(s.qty*s.price)}`;

  if(/(show|list|give me|what are|tell me).*(last|latest|recent).*(transactions?|sales?)/.test(text)||/(transactions?|sales?).*(last|latest|recent)/.test(text)){
    if(!sales.length)return 'There are no sales recorded yet.';
    const n=/\b(\d+)\b/.exec(text)?.[1]?Math.min(10,Math.max(1,+(/\b(\d+)\b/.exec(text)?.[1]||3))):3;
    const rows=sales.slice(0,n); return `Your ${rows.length} most recent transactions are: ${rows.map((x,i)=>`${i+1}. ${fmtSale(x)}`).join('; ')}.`;
  }
  if(/^(show|list|give me|what are|tell me about)\s+(my\s+)?transactions?\.?$/.test(text)||/^(show|list|give me)\s+(my\s+)?sales?\.?$/.test(text)){
    if(!sales.length)return 'There are no sales recorded yet.';
    const rows=sales.slice(0,5); return `You have ${sales.length} transactions. The latest ${rows.length} are: ${rows.map((x,i)=>`${i+1}. ${fmtSale(x)}`).join('; ')}.`;
  }
  if(/(what did i sell|sales today|what have i sold today|today.*sales?)/.test(text)){
    const day=new Date(); const y=day.getFullYear(),m=day.getMonth(),d=day.getDate();
    const today=sales.filter(x=>{const t=new Date(x.created_at);return t.getFullYear()===y&&t.getMonth()===m&&t.getDate()===d});
    if(!today.length)return 'You have no sales recorded today.';
    const total=today.reduce((a,x)=>a+x.qty*x.price,0); return `Today you have ${today.length} transactions totaling ${money(total)}: ${today.slice(0,5).map(fmtSale).join('; ')}.`;
  }
  if(/(inventory list|list.*inventory|show.*inventory|what.*in stock|what.*have.*stock|stock list)/.test(text)){
    const ps=activeProducts(); if(!ps.length)return 'Your inventory is empty right now.';
    const rows=ps.slice(0,8).map(p=>`${p.name}: ${p.stock} in stock`); return `You have ${ps.length} products in inventory. Here are the first ${rows.length}: ${rows.join('; ')}.`;
  }
  if(/(low stock|what.*low|running low|need.*restock|restock|what should i stock|ongera)/.test(text)){
    if(!low.length)return 'Stock levels look healthy across the board, darling — nothing urgent to restock.';
    return `Top restock priority: ${low.slice(0,5).map(p=>`${p.name} (${p.stock} left, reorder at ${p.reorder})`).join('; ')}.`;
  }
  if(/(product.*detail|details.*product|how much.*(cost|stock).*product|stock.*of|how many.*(left|have).*(of|for))/.test(text)){
    const ps=activeProducts(); const hit=ps.find(p=>text.includes(String(p.name||'').toLowerCase()));
    if(hit)return `${hit.name} has ${hit.stock} in stock. Selling price is ${money(hit.sell)} and cost is ${money(hit.cost)}.`;
  }
  if(/(best.?sell|best product|top product|sells? best)/.test(text)){
    if(!best||!best.rev)return 'Not enough sales recorded yet to crown a winner.';
    return `${best.name} is your star right now — ${money(best.rev)} in revenue and ${money(best.profit)} estimated product profit.`;
  }
  if(/(revenue|how much.*(sell|sold)|total sales)/.test(text))return `You've sold ${money(rev)} so far, across ${state.sales.filter(s=>!s.voided).length} transactions.`;
  if(/(profit|loss|how am i doing|how is my business)/.test(text))return pr>=0?`You're sitting at ${money(pr)} in estimated profit, after ${money(cogs())} in cost of goods and ${money(exp)} in expenses.`:`You're at a loss of ${money(Math.abs(pr))} right now, after ${money(cogs())} in cost of goods and ${money(exp)} in expenses.`;
  if(/(expenses?|spending|what did i spend|how much.*spend)/.test(text))return `Your total recorded expenses are ${money(exp)}.`;
  if(/how many (transactions|sales)/.test(text))return `${state.sales.filter(s=>!s.voided).length} transactions recorded so far.`;
  if(/(best customer|top customer|who.*buys? (the )?most|biggest customer)/.test(text)){
    const top=topCustomers(1)[0]; if(!top)return "You haven't linked any sales to a specific customer yet — most of yours are anonymous right now.";
    return `${top.name} is your top customer — ${money(top.revenue)} across ${top.visits} visit${top.visits===1?'':'s'}.`;
  }
  if(/how many customers|customer count|repeat customers?/.test(text)){
    const n=activeCustomers().length,repeat=repeatCustomerCount(); if(!n)return 'No customers tracked individually yet — you can add them any time from the Customers tab.';
    return `You've got ${n} customer${n===1?'':'s'} on file, and ${repeat} of them ${repeat===1?'has':'have'} come back more than once.`;
  }
  if(/(will|when).*(run out|stock ?out)|about to run out|running out of stock/.test(text)){
    const soon=restockForecast(14); if(!soon.length)return "Nothing's projected to run out in the next couple weeks, darling — or there's not enough recent sales history yet to tell.";
    const first=soon[0]; return `${first.name} first — about ${first.daysUntilStockout<1?'today':Math.round(first.daysUntilStockout)+' days'} left at the current pace. ${soon.length>1?`${soon.length-1} more after that.`:''}`;
  }
  if(/trending|is my business (growing|doing well)|revenue trend|going up|going down/.test(text)){
    const trend=revenueTrend(); if(trend.priorRevenue===0&&trend.recentRevenue===0)return "Not enough sales yet to spot a trend, darling — record a few more and ask me again.";
    const pct=trend.changePct==null?'':`, about ${Math.abs(trend.changePct).toFixed(2)}% ${trend.direction==='up'?'up':'down'}`; return `Revenue is trending ${trend.direction}${pct} compared to last week.`;
  }
  return null;
}

// ── Conversation memory ──────────────────────────────────────────────────
// History is kept as plain role/content pairs for the backend, but every client
// turn is also tracked separately so a late/old response can never overwrite
// or masquerade as a newer user turn.
let shericeriHistory=[]; // [{role:'user'|'assistant',content}], capped, cleared each time the conversation ends
const SHERI_HISTORY_MAX=8; // last 4 exchanges
let sheriHistoryTurnId=0;

function sheriPushHistory(role,content,turnId=null){
  const text=String(content??'').trim();
  if(!text)return false;
  if(turnId!==null&&turnId!==sheriHistoryTurnId)return false;
  shericeriHistory.push({role,content:text});
  if(shericeriHistory.length>SHERI_HISTORY_MAX)shericeriHistory=shericeriHistory.slice(-SHERI_HISTORY_MAX);
  return true;
}
function sheriStartHistoryTurn(turnId,transcript){
  sheriHistoryTurnId=turnId;
  sheriPushHistory('user',transcript,turnId);
}
function sheriCommitAssistantHistory(turnId,answer){
  return sheriPushHistory('assistant',answer,turnId);
}
function sheriHistorySnapshot(){
  return shericeriHistory.map(m=>({role:m.role,content:m.content}));
}

// Full Shericeri transcript, separated by signed-in user and merchant.
// Only text is retained; microphone recordings are never saved.
let sheriTranscriptObserver=null,sheriTranscriptSaveTimer=null;
function sheriTranscriptStorageKey(){
  const merchantId=state?.merchant?.id,userId=session?.user?.id;
  return merchantId&&userId?`aibos:shericeri:transcript:${merchantId}:${userId}`:null;
}
function sheriPersistTranscript(){
  const key=sheriTranscriptStorageKey(),box=document.getElementById('shericeriMessages');
  if(!key||!box)return;
  try{
    const rows=[...box.children].filter(el=>el.classList.contains('msg')).map(el=>({role:el.classList.contains('me')?'user':'assistant',content:String(el.textContent||'').trim()})).filter(x=>x.content);
    localStorage.setItem(key,JSON.stringify(rows));
  }catch(err){console.warn('[Shericeri transcript] Local save unavailable:',err)}
}
function sheriRestoreTranscript(){
  const key=sheriTranscriptStorageKey(),box=document.getElementById('shericeriMessages');
  if(!box)return;
  // Clear the previous account's visible transcript before restoring this account's copy.
  box.replaceChildren();
  if(!key)return;
  try{
    const rows=JSON.parse(localStorage.getItem(key)||'[]');
    if(Array.isArray(rows))rows.forEach(row=>{
      if(!row||!['user','assistant'].includes(row.role)||typeof row.content!=='string'||!row.content.trim())return;
      const el=document.createElement('div');el.className='msg '+(row.role==='user'?'me':'ai');el.textContent=row.content;box.appendChild(el);
    });
    if(!box.children.length){const welcome=document.createElement('div');welcome.className='msg ai';welcome.textContent=sheriTapGreeting();box.appendChild(welcome);}
    box.scrollTop=box.scrollHeight;
  }catch(err){console.warn('[Shericeri transcript] Could not restore local transcript:',err);const welcome=document.createElement('div');welcome.className='msg ai';welcome.textContent=sheriTapGreeting();box.appendChild(welcome);}
}
function sheriObserveTranscript(){
  const box=document.getElementById('shericeriMessages');if(!box||sheriTranscriptObserver)return;
  sheriTranscriptObserver=new MutationObserver(()=>{
    if(sheriTranscriptSaveTimer)clearTimeout(sheriTranscriptSaveTimer);
    sheriTranscriptSaveTimer=setTimeout(sheriPersistTranscript,350);
  });
  sheriTranscriptObserver.observe(box,{childList:true,subtree:true,characterData:true});
  window.addEventListener('pagehide',sheriPersistTranscript);
  sheriPersistTranscript();
}


// ── Speaking queue: lets her start talking on the first finished sentence
// while the rest of a streamed reply is still arriving ──────────────────
let sheriSpeakQueue=[]; // [{text,turnId}]
let sheriLocalTtsSeq=0; // local/offline TTS sequence; never changes conversation turn IDs
let sheriIsSpeaking=false;
let sheriStreamActive=false;
let sheriTurnFailed=false;
let sheriTurnId=0;
let sheriResponsePhase='idle';
let sheriSleepAfterTtsTurnId=0;
let sheriTurnStartedAt=0;
let sheriMicReadyAt=0;
let sheriFirstSpeechAt=0;
let sheriGreetingQueuedAt=0;
let sheriTtsQueuedAt=0;
let sheriTtsStartedAt=0;
let sheriWhisperFinishedAt=0;
let sheriRecordingStoppedAt=0;
let sheriAdvisorFirstChunkAt=0;

function sheriResetSpeechState(){
  sheriSpeakQueue=[];
  sheriIsSpeaking=false;
  sheriStreamActive=false;
  sheriTurnFailed=false;
  sheriResponsePhase='idle';
  sheriAwaitingUserTurn=false;
  if(window.speechSynthesis)try{speechSynthesis.cancel()}catch(_){}
}

function sheriPrepareSpeechText(text,lang){
  let out=String(text||'').trim();
  if(/^rw/i.test(String(lang||''))){
    // Keep sentence punctuation: Kinyarwanda TTS needs natural pauses and
    // question intonation. Only remove decorative quotation marks.
    out=out.replace(/[“”„‟"‘’]/g,'').replace(/[()[\]{}]/g,' ').replace(/\s+/g,' ').trim();
  }
  return out;
}

function sheriEnqueueSpeech(text,turnId=sheriTurnId){
  const queuedLang=currentShericeriLang();
  text=sheriPrepareSpeechText(text,queuedLang);
  if(!text)return;
  // An old streamed turn may finish after a new turn has already started.
  // Never allow its audio to enter the current turn's queue.
  if(turnId!==sheriTurnId){
    if(typeof sheriDiagSet==='function')sheriDiagSet('TTS stale chunk','ignored for turn '+turnId+'; current='+sheriTurnId);
    return;
  }
  sheriResponsePhase='tts_queued';
  sheriTtsQueuedAt=performance.now();
  if(sheriAdvisorFirstChunkAt) sheriDiagSet('Advisor first chunk → TTS queue',Math.round(sheriTtsQueuedAt-sheriAdvisorFirstChunkAt)+' ms');
  if(typeof sheriDiagSet==='function'){
    sheriDiagSet('Response phase','TTS queued');
    sheriDiagSet('TTS queued text',text.slice(0,300));
    sheriDiagSet('TTS queue length',String(sheriSpeakQueue.length+1));
    sheriDiagSet('TTS turn ID',String(turnId));
  }
  if(/^rw/i.test(queuedLang) && !window.SHERICERI_VOICE_BRIDGE?.speak && !navigator.onLine){setSheriStatus('Kinyarwanda offline voice is not installed on this device.');sheriDiagSet('TTS','Kinyarwanda native bridge NOT INSTALLED');return;}
  if(!window.speechSynthesis&&!window.SHERICERI_VOICE_BRIDGE?.speak){
    setSheriStatus('(Text-to-speech not supported in this browser — reading only.)');
    if((sheriSleepAfterTtsTurnId!==0 && sheriSleepAfterTtsTurnId===turnId)){
      sheriSleepAfterTtsTurnId=0;
      sheriResetSpeechState();
      /* Keep the last four exchanges available when the next voice session starts. */
      hideSheriHero();
      setSheriStatus('Tap to start talking with Shericeri.');
      sheriDiagSet('Session state','SLEEPING — no TTS engine');
    }else if(!sheriStreamActive&&shericeriActive&&!sheriTurnFailed&&turnId===sheriTurnId){
      sheriScheduleNextListen(turnId);
    }
    return;
  }
  sheriSpeakQueue.push({text,turnId});
  sheriDrainSpeakQueue();
}

// V9.5 TTS volume: explicitly request the browser's maximum SpeechSynthesis volume.
const SHERI_TTS_VOLUME=1.0;
const SHERI_ANDROID_TTS_RATE=1.0;
const SHERI_ANDROID_TTS_PITCH=1.0;
const SHERI_ANDROID_TTS_VOICE_POLICY='best available female/quality voice matching the selected language; platform default fallback';

function sheriScheduleNextListen(turnId){
  if(turnId!==sheriTurnId)return;
  if(!shericeriActive||sheriIsSpeaking||sheriStreamActive||sheriTurnFailed)return;
  if(sheriNextListenTimer)return;
  sheriAwaitingUserTurn=false;
  sheriResponsePhase='auto_listen';
  if(typeof sheriDiagSet==='function'){
    sheriDiagSet('Response phase','Auto-listening');
    sheriDiagSet('Turn mode','CONTINUOUS / hands-free');
    sheriDiagSet('Listen guard','400 ms post-playback echo guard');
  }
  const heroBtn=document.getElementById('sheriHeroTalkBtn');
  if(heroBtn){heroBtn.textContent='🎙️ Listening…';heroBtn.disabled=true;}
  setSheriStatus('Shericeri is listening…');
  sheriNextListenTimer=setTimeout(()=>{
    sheriNextListenTimer=null;
    if(turnId!==sheriTurnId)return;
    if(!shericeriActive||sheriIsSpeaking||sheriStreamActive||sheriTurnFailed)return;
    shericeriListenOnce();
  },400);
}

let sheriKinyaAudioEl=null;
function sheriUnlockKinyaAudio(){
  try{
    if(!sheriKinyaAudioEl){
      sheriKinyaAudioEl=new Audio('data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YQAAAAA=');
      sheriKinyaAudioEl.preload='auto';
      sheriKinyaAudioEl.volume=1;
    }
    const p=sheriKinyaAudioEl.play();
    if(p?.catch)p.catch(()=>{});
    sheriKinyaAudioEl.pause();
    sheriKinyaAudioEl.currentTime=0;
    if(typeof sheriDiagSet==='function')sheriDiagSet('Kinyarwanda audio','HTML audio playback unlocked');
  }catch(e){
    if(typeof sheriDiagSet==='function')sheriDiagSet('Kinyarwanda audio unlock',String(e?.message||e).slice(0,180));
  }
}
async function sheriOnlineKinyaTts(text,lang,turnId,finish){
  const playAudioUrl=async(url,provider)=>{
    if(turnId!==sheriTurnId)return true;
    sheriKinyaAudioEl=sheriKinyaAudioEl||new Audio();
    const audio=sheriKinyaAudioEl;
    audio.preload='auto';
    audio.src=url;
    audio.load();
    await new Promise((resolve,reject)=>{
      audio.onplaying=()=>{
        const audibleAt=performance.now();
        if(sheriGreetingQueuedAt){
          const greetingLatency=sheriMicReadyAt?Math.round(audibleAt-sheriMicReadyAt):null;
          sheriDiagSet('Mic ready → greeting audible',greetingLatency!==null?greetingLatency+' ms (rw-RW)':'mic ready timestamp unavailable');
          if(greetingLatency!==null)sheriRecordLatency('greeting',greetingLatency,'rw-RW');
          sheriDiagSet('Greeting queue → audible start',Math.round(audibleAt-sheriGreetingQueuedAt)+' ms (rw-RW)');
          sheriGreetingQueuedAt=0;
        }else{
          const responseLatency=sheriMicReadyAt?Math.round(audibleAt-sheriMicReadyAt):null;
          sheriDiagSet('Mic ready → first audible response',responseLatency!==null?responseLatency+' ms (rw-RW)':'mic ready timestamp unavailable');
          if(responseLatency!==null)sheriRecordLatency('response',responseLatency,'rw-RW');
        }
      };
      audio.onended=resolve;
      audio.onerror=()=>reject(new Error('Kinyarwanda TTS audio playback failed ('+(audio.error?.code||'MEDIA_ERR_UNKNOWN')+')'));
      audio.play().catch(reject);
    });
    if(typeof sheriDiagSet==='function')sheriDiagSet('Kinyarwanda TTS provider',provider);
    finish(provider);
    return true;
  };
  const startedAt=performance.now();
  try{
    // One server route owns provider selection: Pindo public -> IjwiLab -> authenticated Pindo.
    // Do not call the older advisor TTS path afterwards; it would repeat provider requests.
    const {data:{session:existingSession}}=await sb.auth.getSession();
    let currentSession=existingSession;
    if(!currentSession?.access_token){
      const {data:{session:refreshedSession},error}=await sb.auth.refreshSession();
      if(error||!refreshedSession?.access_token)throw error||new Error('No valid Supabase session');
      currentSession=refreshedSession;
    }
    const call=()=>fetch(SUPABASE_URL+'/functions/v1/kinya-tts',{
      method:'POST',
      headers:{
        'Content-Type':'application/json',
        'apikey':SUPABASE_ANON_KEY,
        'Authorization':'Bearer '+currentSession.access_token
      },
      body:JSON.stringify({text:String(text),lang:'rw'})
    });
    let res=await call();
    if(res.status===401){
      const {data:{session:refreshedSession},error}=await sb.auth.refreshSession();
      if(error||!refreshedSession?.access_token)throw error||new Error('Session refresh failed after Kinyarwanda TTS 401');
      currentSession=refreshedSession;
      res=await call();
    }
    const raw=await res.text();
    let body=null;try{body=raw?JSON.parse(raw):null}catch(_){}
    if(!res.ok||!body?.audio_base64){
      const detail=String(body?.error||('Kinyarwanda TTS HTTP '+res.status));
      if(typeof sheriDiagSet==='function'){
        sheriDiagSet('Kinyarwanda TTS providers',detail.slice(0,220));
        if(Array.isArray(body?.attempts))sheriDiagSet('TTS provider attempts',body.attempts.join(' | ').slice(0,350));
      }
      return false;
    }
    const bin=atob(body.audio_base64);
    const bytes=new Uint8Array(bin.length);
    for(let i=0;i<bin.length;i++)bytes[i]=bin.charCodeAt(i);
    const blob=new Blob([bytes],{type:body.mime_type||'audio/wav'});
    const objectUrl=URL.createObjectURL(blob);
    if(typeof sheriDiagSet==='function'){
      sheriDiagSet('Kinyarwanda TTS first audio ready',Math.round(performance.now()-startedAt)+' ms');
      if(body.provider)sheriDiagSet('Kinyarwanda TTS provider',body.provider);
      if(body.fallback_used)sheriDiagSet('TTS fallback used',String(body.provider||'fallback'));
    }
    try{return await playAudioUrl(objectUrl,body.provider||'online-kinya-tts');}
    finally{setTimeout(()=>URL.revokeObjectURL(objectUrl),1000);}
  }catch(e){
    if(typeof sheriDiagSet==='function')sheriDiagSet('Kinyarwanda TTS route',String(e?.message||e).slice(0,220));
    return false;
  }
}
function sheriDrainSpeakQueue(){
  if(sheriIsSpeaking)return;
  // Drop any stale queued audio before selecting the next item.
  while(sheriSpeakQueue.length&&sheriSpeakQueue[0].turnId!==sheriTurnId){
    const stale=sheriSpeakQueue.shift();
    if(typeof sheriDiagSet==='function')sheriDiagSet('TTS stale queue','dropped turn '+stale.turnId);
  }
  if(!sheriSpeakQueue.length){
    if(sheriSleepAfterTtsTurnId!==0 && sheriSleepAfterTtsTurnId===sheriTurnId)return;
    if(!sheriStreamActive&&!sheriTurnFailed)sheriScheduleNextListen(sheriTurnId);
    return;
  }

  const item=sheriSpeakQueue.shift();
  const next=item.text;
  const turnId=item.turnId;

  // Never start speech from an older turn.
  if(turnId!==sheriTurnId){
    if(typeof sheriDiagSet==='function')sheriDiagSet('TTS stale start','ignored turn '+turnId);
    sheriDrainSpeakQueue();
    return;
  }

  sheriResponsePhase='tts_starting';
  if(typeof sheriDiagSet==='function'){
    sheriDiagSet('Response phase','TTS starting');
    sheriDiagSet('TTS current text',next.slice(0,300));
    sheriDiagSet('TTS queue remaining',String(sheriSpeakQueue.length));
    sheriDiagSet('TTS current turn ID',String(turnId));
  }

  sheriIsSpeaking=true;
  setSheriStatus('Shericeri is speaking…');
  sheriDiagSet('TTS','starting');
  const lang=currentShericeriLang();
  const utt=new SpeechSynthesisUtterance(next);
  utt.lang=lang;
  const isAndroid=/Android/i.test(navigator.userAgent||'');
  const voice=pickVoice(lang);
  if(voice)utt.voice=voice;
  utt.rate=isAndroid?SHERI_ANDROID_TTS_RATE:1.0;
  utt.pitch=isAndroid?SHERI_ANDROID_TTS_PITCH:1.0;
  utt.volume=SHERI_TTS_VOLUME;
  let started=false;
  let finished=false;
  let retryCount=0;
  let retryTimer=null;
  const retrySpeech=(reason)=>{
    if(finished||turnId!==sheriTurnId||retryCount>=1)return false;
    retryCount++;
    finished=true;
    try{if(retryTimer)clearTimeout(retryTimer);if(window.speechSynthesis)speechSynthesis.cancel();}catch(_){}
    sheriIsSpeaking=false;
    sheriResponsePhase='tts_retrying';
    sheriTurnFailed=false;
    sheriSpeakQueue.unshift({text:next,turnId});
    if(typeof sheriDiagSet==='function'){
      sheriDiagSet('TTS retry','1/1 — '+String(reason||'playback did not start'));
      sheriDiagSet('TTS retry voice','fresh utterance / best matching voice');
    }
    setTimeout(()=>{if(turnId===sheriTurnId&&!sheriIsSpeaking)sheriDrainSpeakQueue()},80);
    return true;
  };

  const finish=(reason='ended')=>{
    if(finished)return;
    finished=true;
    // Old turn completion must not change speaking state for a newer turn.
    if(turnId!==sheriTurnId){
      if(typeof sheriDiagSet==='function')sheriDiagSet('TTS stale finish','ignored turn '+turnId+' ('+reason+'); current='+sheriTurnId);
      return;
    }
    sheriIsSpeaking=false;
    sheriResponsePhase='tts_ended';
    if(typeof sheriDiagSet==='function'){
      sheriDiagSet('TTS',started?'ended':'ended without onstart');
      sheriDiagSet('Response phase','TTS ended');
      sheriDiagSet('TTS end reason',reason);
    }
    if((sheriSleepAfterTtsTurnId!==0 && sheriSleepAfterTtsTurnId===turnId)){
      sheriSleepAfterTtsTurnId=0;
      sheriDiagSet('Session state','SLEEPING');
      sheriResetSpeechState();
      /* Keep the last four exchanges available when the next voice session starts. */
      hideSheriHero();
      setSheriStatus('Tap to start talking with Shericeri.');
      return;
    }
    sheriDrainSpeakQueue();
  };

  utt.onstart=()=>{
    if(turnId!==sheriTurnId){
      // A stale utterance callback must never cancel the global speech queue:
      // it may now contain a newer turn's valid utterance.
      return;
    }
    started=true;
    sheriTtsStartedAt=performance.now();
    sheriIsSpeaking=true;
    sheriResponsePhase='tts_speaking';
    if(typeof sheriDiagSet==='function'){
      sheriDiagSet('TTS','STARTED');
      sheriDiagSet('Response phase','TTS speaking');
      if(sheriGreetingQueuedAt){
        const greetingLatency=sheriMicReadyAt?Math.round(performance.now()-sheriMicReadyAt):null;
        sheriDiagSet('Mic ready → greeting audible',greetingLatency!==null?greetingLatency+' ms ('+lang+')':'mic ready timestamp unavailable');
        if(greetingLatency!==null)sheriRecordLatency('greeting',greetingLatency,lang);
        sheriDiagSet('Greeting queue → audible start',Math.round(performance.now()-sheriGreetingQueuedAt)+' ms ('+lang+')');
        sheriGreetingQueuedAt=0;
      }else{
        const responseLatency=sheriMicReadyAt?Math.round(performance.now()-sheriMicReadyAt):null;
        sheriDiagSet('Mic ready → first audible response',responseLatency!==null?responseLatency+' ms ('+currentShericeriLang()+')':'mic ready timestamp unavailable');
        if(responseLatency!==null)sheriRecordLatency('response',responseLatency,currentShericeriLang());
      }
      sheriDiagSet('TTS turn ID',String(turnId));
      sheriDiagSet('Turn → first audible response',Math.round(performance.now()-sheriTurnStartedAt)+' ms');
      sheriDiagSet('TTS queue → audible start',Math.round(performance.now()-sheriTtsQueuedAt)+' ms');
      sheriDiagSet('TTS requested language',lang);
      if(/^rw/i.test(lang)) sheriDiagSet('Kinyarwanda TTS bridge',window.SHERICERI_VOICE_BRIDGE?.speak?'READY':'NOT INSTALLED');
      sheriDiagSet('TTS selected voice',voice?`${voice.name} (${voice.lang})`:(isAndroid?'Android platform/OS default voice':'none'));
      if(isAndroid){
        const availableVoices=speechSynthesis.getVoices();
        const compatibleVoices=availableVoices.filter(v=>{
          const vl=String(v.lang||'').toLowerCase().replace('_','-');
          const sl=String(lang||'').toLowerCase().replace('_','-');
          const short=sl.slice(0,2);
          return vl===sl || vl===short || vl.startsWith(short+'-');
        });
        const compatibleCandidate=compatibleVoices[0];
        sheriDiagSet('Android TTS voice policy',SHERI_ANDROID_TTS_VOICE_POLICY+'; requested language locked via utt.lang');
        sheriDiagSet('Android TTS voice candidate',compatibleCandidate?`${compatibleCandidate.name} (${compatibleCandidate.lang})`:'none for requested language');
        sheriDiagSet('Android TTS voices available',String(availableVoices.length));
        sheriDiagSet('Android TTS rate',String(SHERI_ANDROID_TTS_RATE));
        sheriDiagSet('Android TTS pitch',String(SHERI_ANDROID_TTS_PITCH));
        sheriDiagSet('Android TTS volume',String(SHERI_TTS_VOLUME));
      }
    }
  };

  utt.onend=()=>finish('onend');

  utt.onerror=e=>{
    if(turnId!==sheriTurnId){
      if(typeof sheriDiagSet==='function')sheriDiagSet('TTS stale error','ignored turn '+turnId);
      return;
    }
    if(typeof sheriDiagSet==='function')sheriDiagSet('TTS','ERROR: '+(e?.error||'unknown'));
    if(retrySpeech('engine error: '+(e?.error||'unknown')))return;
    sheriIsSpeaking=false;
    sheriTurnFailed=false;
    sheriSpeakQueue=sheriSpeakQueue.filter(x=>x.turnId!==turnId);
    sheriStreamActive=false;
    setSheriStatus('I could not play that reply, but I’m still here. Please continue speaking.');
    if((sheriSleepAfterTtsTurnId!==0 && sheriSleepAfterTtsTurnId===turnId)){ sheriSleepAfterTtsTurnId=0; /* Keep the last four exchanges available when the next voice session starts. */ hideSheriHero(); setSheriStatus('Tap to start talking with Shericeri.'); }
    if(window.speechSynthesis)try{speechSynthesis.cancel()}catch(_){}
    if(shericeriActive&&!sheriSleepAfterTtsTurnId)setTimeout(()=>sheriScheduleNextListen(turnId),250);
  };

  const speakNow=async()=>{
    if(turnId!==sheriTurnId){
      if(typeof sheriDiagSet==='function')sheriDiagSet('TTS stale speak','ignored turn '+turnId);
      return;
    }
    try{
      // Match the proven standalone speaker test: wait for Android's voice list
      // to initialize before selecting a voice or enqueueing an utterance.
      await ensureVoicesLoaded(500);
      if(turnId!==sheriTurnId)return;
      let selectedVoice=null;
      selectedVoice=pickVoice(lang);
      if(selectedVoice && utt.voice!==selectedVoice) utt.voice=selectedVoice;
      if(typeof sheriDiagSet==='function')sheriDiagSet('TTS selected voice',/^rw/i.test(lang)&&navigator.onLine?'Not used — Kinyarwanda uses generated online audio':(selectedVoice?`${selectedVoice.name} (${selectedVoice.lang})`:(isAndroid?'Android platform/OS default voice':'none for requested language')));
      if(/^rw/i.test(lang) && navigator.onLine){
        sheriDiagSet('Kinyarwanda TTS route','ONLINE Pindo VoiceAI public — provider default voice; gender not guaranteed');
        const onlineOk=await sheriOnlineKinyaTts(next,lang,turnId,finish);
        if(onlineOk)return;
        // Never silently switch to an unverified Android/browser voice.
        // Keep the written answer available and continue the conversation.
        sheriDiagSet('Kinyarwanda TTS fallback','NONE — text-only; no unverified voice substitution');
        setSheriStatus('Igisubizo kiri hano mu nyandiko. Ijwi ry’Ikinyarwanda ntiriboneka ubu.');
        finish('text-only-voice-unavailable');
        return;
      }
      if(window.SHERICERI_VOICE_BRIDGE?.hasTtsBridge){await window.SHERICERI_VOICE_BRIDGE.speak(next,lang);finish('local-bridge-complete');return;}
      if(/^rw/i.test(lang))throw new Error('Kinyarwanda TTS native bridge is not installed');
      // A new turn already cancels the previous utterance in sheriResetSpeechState().
      // Cancelling again immediately before speak() can interrupt this fresh utterance
      // on Android Chrome; resume and enqueue without a second cancel.
      speechSynthesis.resume();
      speechSynthesis.speak(utt);
      if(retryTimer)clearTimeout(retryTimer);
      // Android's speech engine can take more than 10 seconds to initialize
      // on this device. A 1.2-second watchdog cancelled valid utterances and
      // produced a misleading "interrupted" error. Give Android 20 seconds;
      // keep a shorter recovery window on other platforms.
      const startTimeoutMs=isAndroid?20000:5000;
      retryTimer=setTimeout(()=>{
        if(turnId===sheriTurnId&&!started&&!finished){
          retrySpeech('no onstart within '+startTimeoutMs+' ms');
        }
      },startTimeoutMs);
    }catch(e){
      if(turnId!==sheriTurnId)return;
      if(typeof sheriDiagSet==='function')sheriDiagSet('TTS',sheriDocumentText('Voice output is unavailable in Kinyarwanda on this device. Text responses remain available.','La sortie vocale en kinyarwanda n’est pas disponible sur cet appareil. Les réponses textuelles restent disponibles.','Ijwi risohoka mu Kinyarwanda ntiriboneka kuri iki gikoresho. Ibisubizo by’inyandiko biracyaboneka.','Matokeo ya sauti kwa Kinyarwanda hayapatikani kwenye kifaa hiki. Majibu ya maandishi bado yanapatikana.'));
      sheriIsSpeaking=false;
      sheriTurnFailed=false;
      sheriSpeakQueue=sheriSpeakQueue.filter(x=>x.turnId!==turnId);
      sheriStreamActive=false;
      setSheriStatus('I could not play that reply, but the conversation is still active. Please continue speaking.');
      if(shericeriActive)setTimeout(()=>sheriScheduleNextListen(turnId),250);
    }
  };

  // Explicit lifecycle: SPEAKING → ended → speaking=false → short guard → listen.
  // Android needs a short post-reset settle window; the standalone speaker
  // test uses 90 ms and confirms that this delay works on the user's device.
  if(isAndroid)setTimeout(()=>{if(turnId===sheriTurnId)speakNow()},90);
  else speakNow();
}

// Splits a growing text buffer into complete sentences plus a leftover tail
// that's still being written — used to feed the speak queue progressively.
function sheriSplitCompleteSentences(buffer,lang=currentShericeriLang()){
  const text=String(buffer||'');
  const matches=[...text.matchAll(/[^.!?]*[.!?]+(?=\s|$)/g)];
  if(matches.length){
    const last=matches[matches.length-1];
    const endIdx=last.index+last[0].length;
    const completeText=text.slice(0,endIdx);
    const remainder=text.slice(endIdx);
    const complete=(completeText.match(/[^.!?]*[.!?]+/g)||[]).map(s=>s.trim()).filter(Boolean);
    return{complete,remainder};
  }
  if(/^rw/i.test(String(lang||'')) && text.length>=72){
    const cutWindow=text.slice(0,96);
    const cut=cutWindow.lastIndexOf(' ');
    if(cut>=48){
      return{complete:[text.slice(0,cut).trim()],remainder:text.slice(cut+1)};
    }
  }
  return{complete:[],remainder:text};
}

// V11: explicit server-side deterministic orchestrator is exposed via response headers.
async function shericeriRespond(transcript){
  if(!shericeriActive)return;
  const preservedTurnStartedAt=sheriTurnStartedAt;
  const preservedRecordingStoppedAt=sheriRecordingStoppedAt;
  const preservedWhisperFinishedAt=sheriWhisperFinishedAt;
  sheriDiagClearTurn();
  sheriResetTurnDiagnostics();
  sheriTurnStartedAt=preservedTurnStartedAt||performance.now();
  sheriRecordingStoppedAt=preservedRecordingStoppedAt||0;
  sheriWhisperFinishedAt=preservedWhisperFinishedAt||performance.now();
  const researchIntent=/(\bresearch\b|\blook up\b|\blook it up\b|\bsearch the web\b|\bsearch online\b|\bfind online\b|\bfind the latest\b|\blatest information\b|\bcurrent information\b|\bcurrent prices\b|\brecent news\b|\bnews about\b|\bwhat is happening\b|\bwhat's happening\b|\bmarket research\b|\bdo some research\b|\bcan you research\b|\bresearch this\b|\bprice of\b|\bprices? of\b|\bhow much is\b|\bhow much are\b|\bcost of\b|\bcosts? of\b|\bmarket price\b|\bretail price\b|\bsupplier price\b|\bin kigali\b|\bin rwanda\b|\bigiciro\b|\bibiciro\b|\bigura angahe\b|\bbigura angahe\b|angahe.*kigali|angahe.*rwanda|\bmu kigali\b|\bmu rwanda\b|\bshakisha\b|\bgushakisha\b|\bamakuru agezweho\b)/i.test(String(transcript||''));
  const effectiveWebSearch=!!shericeriSearchOn || researchIntent;
  if(typeof sheriDiagSet==='function'){
    sheriDiagSet('Web research intent',researchIntent?'DETECTED':'not detected');
    sheriDiagSet('Web search mode',effectiveWebSearch?'ON — Groq Compound Mini':'OFF');
  }
  if(!navigator.onLine){
    await sheriOfflineRouteText(transcript);
    if(shericeriActive&&typeof sheriDiagSet==='function')sheriDiagSet('Response phase','Offline local response');
    return;
  }
  const thisTurnId=++sheriTurnId;
  sheriResponsePhase='transcript_received';
  sheriStartHistoryTurn(thisTurnId,transcript);
  if(typeof sheriDiagSet==='function'){
    sheriDiagSet('Turn ID',String(thisTurnId));
    sheriDiagSet('Response phase','Transcript received');
    sheriDiagSet('Exact transcript',transcript.slice(0,500));
    sheriDiagSet('Transcript length',String(transcript.length));
    sheriDiagSet('Orchestrator','V12 explicit deterministic routing');
  }
  const box=document.getElementById('shericeriMessages');
  document.getElementById('sheriHero').classList.remove('listening');
  if(box){box.innerHTML+=`<div class="msg me">${esc(transcript)}</div>`;box.scrollTop=box.scrollHeight}

  // Deterministic conversational fast lane: greetings/thanks/goodbye never
  // need a cloud model and therefore cannot be contaminated by stale history.
  const normalizedConversation=(transcript||'').toLowerCase().replace(/[’‘]/g,"'").replace(/\s+/g,' ').trim();
  const conversationalFast=sheriConversationFastLane(transcript);
  if(typeof sheriDiagSet==='function'){
    sheriDiagSet('Conversation normalized',normalizedConversation.slice(0,160));
    sheriDiagSet('Conversation fast lane',''+(conversationalFast?'MATCHED':'not matched'));
  }
  if(conversationalFast){
    if(typeof sheriDiagSet==='function'){
      sheriDiagSet('Conversation fast lane','MATCHED');
      sheriDiagSet('Response source','DETERMINISTIC LOCAL');
      sheriDiagSet('Advisor call','SKIPPED — deterministic conversation');
      sheriDiagSet('Advisor round-trip','0 ms — not called');
      sheriDiagSet('First response chunk','LOCAL: '+conversationalFast.slice(0,300));
      sheriDiagSet('Turn → first response chunk',Math.round(performance.now()-sheriTurnStartedAt)+' ms');
      sheriDiagSet('Whisper → first response',Math.round(performance.now()-sheriWhisperFinishedAt)+' ms');
    }
    if(box){box.innerHTML+=`<div class="msg ai">${esc(conversationalFast)}</div>`;box.scrollTop=box.scrollHeight}
    sheriCommitAssistantHistory(thisTurnId,conversationalFast);
    const isGoodbye=sheriIsGoodbyePhrase(transcript);
    sheriResetSpeechState();
    sheriStreamActive=false;
    if(isGoodbye){
      sheriSleepAfterGoodbye(thisTurnId);
      sheriDiagSet('Goodbye action','STOP LISTENING → play farewell → sleep → shrink image');
    }
    sheriEnqueueSpeech(conversationalFast,thisTurnId);
    return;
  }

  // Business fast lane: answer instantly from local data, skip the AI entirely.
  const fast=sheriFastLane(transcript);
  if(typeof sheriDiagSet==='function')sheriDiagSet('Business fast lane',''+(fast?'MATCHED':'not matched'));
  if(fast){
    const localizedFast=sheriTranslateBusinessFast(fast);
    if(typeof sheriDiagSet==='function'){
      sheriDiagSet('Response source','DETERMINISTIC LOCAL BUSINESS');
      sheriDiagSet('Advisor call','SKIPPED — deterministic business answer');
      sheriDiagSet('Advisor round-trip','0 ms — not called');
      sheriDiagSet('First response chunk','LOCAL: '+localizedFast.slice(0,300));
      sheriDiagSet('Turn → first response chunk',Math.round(performance.now()-sheriTurnStartedAt)+' ms');
      sheriDiagSet('Whisper → first response',Math.round(performance.now()-sheriWhisperFinishedAt)+' ms');
    }
    if(box){box.innerHTML+=`<div class="msg ai">${esc(localizedFast)}</div>`;box.scrollTop=box.scrollHeight}
    sheriCommitAssistantHistory(thisTurnId,localizedFast);
    const fastMemory=sheriDecideMemoryWrite(transcript,localizedFast,'local_business');
    if(fastMemory)sheriQueueMemory(fastMemory.category,fastMemory.content).catch(e=>console.warn('[Sheri memory] fast-lane queue failed',e));
    sheriResetSpeechState();
    sheriStreamActive=false;
    sheriEnqueueSpeech(localizedFast,thisTurnId);
    return;
  }

  setSheriStatus(effectiveWebSearch?'Shericeri is checking live information…':'Shericeri is thinking…');
  if(typeof sheriDiagSet==='function')sheriDiagSet('Response source','CLOUD ADVISOR');
  const context={
    revenue:sheriAiAccessScope().finance?revenue():null,cogs:sheriAiAccessScope().finance?cogs():null,expenses:sheriAiAccessScope().expenses?totalExpenses():null,profit:sheriAiAccessScope().finance?profit():null,
    salesCount:sheriAiAccessScope().sales?state.sales.filter(s=>!s.voided).length:null,
    merchantName:state.merchant.name,merchantCategory:state.merchant.category,merchantTin:sheriAiAccessScope().finance?state.merchant.tin||null:null,fiscalYear:sheriAiAccessScope().finance?state.merchant.fiscal_year||null:null,country:state.merchant.country||'RW',currency:state.merchant.currency||'RWF',
    lowStock:sheriAiAccessScope().inventory?activeProducts().filter(p=>p.stock<=p.reorder).map(p=>({name:p.name,stock:p.stock,reorder:p.reorder})):[],
    topProducts:sheriAiAccessScope().sales?bestProducts().slice(0,5).map(p=>({name:p.name,revenue:p.rev,profit:sheriAiAccessScope().finance?p.profit:null})):[],
    customerCount:sheriAiAccessScope().customers?activeCustomers().length:null,
    repeatCustomers:sheriAiAccessScope().customers?repeatCustomerCount():null,
    topCustomers:sheriAiAccessScope().customers?topCustomers(5).map(c=>({name:c.name,revenue:sheriAiAccessScope().finance?c.revenue:null,visits:c.visits})):[],
    revenueTrend:sheriAiAccessScope().finance?revenueTrend():[],
    profitTrend:sheriAiAccessScope().finance?dailyProfitTrend():[],
    restockForecast:sheriAiAccessScope().inventory?restockForecast().map(f=>({name:f.name,stock:f.stock,daysUntilStockout:Math.round(f.daysUntilStockout)})):[],
    systemSnapshot:sheriAiSystemSnapshot(state.calendar||[])
  };
  const sheriMemoryPayload=sheriRecentMemoryForPrompt();

  sheriResetSpeechState();
  sheriStreamActive=true;

  // Live web research can legitimately take longer than a normal business turn.
  // Give the user immediate spoken feedback instead of leaving the microphone
  // silent while Compound Mini searches. This is deliberately tiny so it does
  // not become a second conversational turn or materially delay the answer.
  if(effectiveWebSearch){
    const lang=currentShericeriLang();
    const ack=/^rw/i.test(lang)?'Reka ndebe amakuru agezweho.':/^fr/i.test(lang)?'Laissez-moi vérifier les informations récentes.':'Let me check the latest information.';
    if(typeof sheriDiagSet==='function'){
      sheriDiagSet('Web research acknowledgement','LOCAL — spoken immediately');
      sheriDiagSet('Web research timeout','5000 ms server-side');
    }
    sheriEnqueueSpeech(ack,thisTurnId);
  }

  let fullAnswer='',buffer='',gotAnyChunk=false;
  let streamingEl=null;
  let sheriTurnRoute='';

  try{
    // Get the freshest Supabase session immediately before the streaming call.
    // sb.functions.invoke() can refresh an expired access token automatically,
    // but this raw fetch cannot. That was causing intermittent 401s in Shericeri.
    let currentSession=session;
    try{
      const {data:{session:freshSession}}=await sb.auth.getSession();
      if(freshSession) currentSession=freshSession;
      if(!currentSession?.access_token){
        const {data:{session:refreshedSession},error:refreshError}=await sb.auth.refreshSession();
        if(refreshError||!refreshedSession?.access_token) throw refreshError||new Error('No valid Supabase session');
        currentSession=refreshedSession;
        session=refreshedSession;
      }
    }catch(authErr){
      console.error('[Sheri auth] Could not obtain a fresh session:',authErr);
      throw new Error('Shericeri session expired — please sign in again.');
    }
    const advisorStart=performance.now();
     sheriDiagSet('Whisper → advisor request',Math.round(advisorStart-sheriWhisperFinishedAt)+' ms');
    sheriResponsePhase='advisor_request';
    if(typeof sheriDiagSet==='function'){ sheriDiagSet('Response phase','Advisor request started'); sheriDiagSet('AI service question',transcript.slice(0,500)); }
    let res=await fetch(`${SUPABASE_URL}/functions/v1/quick-service`,{
      method:'POST',
      headers:{'Content-Type':'application/json','apikey':SUPABASE_ANON_KEY,'Authorization':'Bearer '+currentSession.access_token},
      body:JSON.stringify({mode:'shericeri',question:transcript,context,memory:sheriMemoryPayload,webSearch:effectiveWebSearch,language:currentShericeriLang(),history:sheriHistorySnapshot()})
    });
    // If the gateway rejects the token once, refresh the session and retry exactly once.
    if(res.status===401){
      console.warn('[Sheri auth] Advisor returned 401; refreshing session and retrying once.');
      const {data:{session:refreshedSession},error:refreshError}=await sb.auth.refreshSession();
      if(refreshError||!refreshedSession?.access_token) throw refreshError||new Error('Session refresh failed after 401');
      session=refreshedSession;
      res=await fetch(`${SUPABASE_URL}/functions/v1/quick-service`,{
        method:'POST',
        headers:{'Content-Type':'application/json','apikey':SUPABASE_ANON_KEY,'Authorization':'Bearer '+refreshedSession.access_token},
        body:JSON.stringify({mode:'shericeri',question:transcript,context,memory:sheriMemoryPayload,webSearch:effectiveWebSearch,language:currentShericeriLang(),history:sheriHistorySnapshot()})
      });
    }
    const advisorMs=Math.round(performance.now()-advisorStart);
    sheriResponsePhase=res.ok?'advisor_streaming':'advisor_failed';
    sheriDiagSet('AI service HTTP',res.status+(res.ok?' OK':' FAILED'));
    sheriDiagSet('Response phase',res.ok?'Advisor streaming':'Advisor failed');
    if(res.ok){
      const usedModel=res.headers.get('X-Sheri-Model');
      const usedRoute=res.headers.get('X-Sheri-Route');
      const orchIntent=res.headers.get('X-Sheri-Intent');
      const orchComplexity=res.headers.get('X-Sheri-Complexity');
      const orchTool=res.headers.get('X-Sheri-Tool');
      const orchResponse=res.headers.get('X-Sheri-Response-Mode');
      const remainingRequests=res.headers.get('X-Sheri-Rate-Remaining-Requests');
      const remainingTokens=res.headers.get('X-Sheri-Rate-Remaining-Tokens');
      const resetRequests=res.headers.get('X-Sheri-Rate-Reset-Requests');
      const searchMs=res.headers.get('X-Sheri-Search-Ms');
      if(usedModel)sheriDiagSet('Advisor model',usedModel);
      if(searchMs)sheriDiagSet('Server web-search time',searchMs+' ms');
      if(usedRoute){sheriDiagSet('Advisor route',usedRoute);sheriTurnRoute=usedRoute;}
      if(orchIntent)sheriDiagSet('Orchestrator intent',orchIntent);
      if(orchComplexity)sheriDiagSet('Orchestrator complexity',orchComplexity);
      if(orchTool)sheriDiagSet('Orchestrator tool',orchTool);
      if(orchResponse)sheriDiagSet('Orchestrator response mode',orchResponse);
      if(effectiveWebSearch){ sheriDiagSet('Web research route','Groq Compound Mini / built-in Web Search'); }
      if(remainingRequests)sheriDiagSet('Model RPD remaining',remainingRequests);
      if(remainingTokens)sheriDiagSet('Model TPM remaining',remainingTokens);
      if(resetRequests)sheriDiagSet('Model RPD reset',resetRequests);
    }
    sheriDiagSet('Advisor round-trip',advisorMs+' ms');
    console.log(`[Sheri timing] advisor HTTP ${res.status}: ${advisorMs}ms`);
    if(!res.ok||!res.body){
      let detail='';
      try{detail=(await res.text()).slice(0,800)}catch(_){}
      throw new Error(`stream request failed: ${res.status}${detail?' — '+detail:''}`);
    }
    const reader=res.body.getReader();
    const decoder=new TextDecoder();
    while(true){
      const {done,value}=await reader.read();
      if(done)break;
      const chunkText=decoder.decode(value,{stream:true});
      if(!chunkText)continue;
      gotAnyChunk=true;
      if(fullAnswer.length===0){ sheriAdvisorFirstChunkAt=performance.now(); if(typeof sheriDiagSet==='function'){ sheriDiagSet('First response chunk',chunkText.slice(0,300)); sheriDiagSet('Response phase','Advisor first chunk received'); sheriDiagSet('Turn → first response chunk',Math.round(sheriAdvisorFirstChunkAt-sheriTurnStartedAt)+' ms'); sheriDiagSet('Whisper → advisor first chunk',Math.round(sheriAdvisorFirstChunkAt-sheriWhisperFinishedAt)+' ms'); } }
      buffer+=chunkText;
      fullAnswer+=chunkText;
      if(box){
        if(!streamingEl){
          const div=document.createElement('div');
          div.className='msg ai';
          box.appendChild(div);
          streamingEl=div;
        }
        streamingEl.textContent=fullAnswer;
        box.scrollTop=box.scrollHeight;
      }
      // One audio segment per assistant turn: sentence-level synthesis caused
      // long punctuation pauses and inconsistent voice timbre between segments.
      // Text still streams in the UI; synthesize speech once after the answer completes.
      buffer=fullAnswer;
    }
  }catch(err){
    console.error('[Sheri advisor] stream failed:',err);
    // IMPORTANT: preserve gotAnyChunk. A mid-stream failure is not the same as
    // receiving no answer at all; keep and speak whatever Groq already sent.
    if(typeof sheriDiagSet==='function')sheriDiagSet('Advisor error',String(err?.message||err).slice(0,180));
    sheriTurnFailed=true;
  }

  sheriStreamActive=false;
  sheriResponsePhase='advisor_complete';
  if(typeof sheriDiagSet==='function'){ sheriDiagSet('Response phase','Advisor complete'); sheriDiagSet('Full response',fullAnswer.trim().slice(0,800)); sheriDiagSet('Full response length',String(fullAnswer.trim().length)); sheriDiagSet('Full turn elapsed',Math.round(performance.now()-sheriTurnStartedAt)+' ms'); }
  if(buffer.trim())sheriEnqueueSpeech(buffer.trim(),thisTurnId);

  if(!gotAnyChunk){
    const fallback="I'm having trouble connecting right now — please try again in a moment.";
    if(box){box.innerHTML+=`<div class="msg ai">${esc(fallback)}</div>`;box.scrollTop=box.scrollHeight}
    sheriTurnFailed=true;
    sheriSpeakQueue=[];
    // Speak the failure once, but NEVER feed it back into the microphone.
    // It remains bound to this turn and therefore cannot restart/stop a newer one.
    sheriEnqueueSpeech(fallback,thisTurnId);
  }else if(thisTurnId===sheriTurnId){
    const committed=sheriCommitAssistantHistory(thisTurnId,fullAnswer.trim());
    if(typeof sheriDiagSet==='function'){
      sheriDiagSet('History integrity',committed?'COMMITTED CURRENT TURN':'SKIPPED EMPTY/STALE ASSISTANT');
      sheriDiagSet('History turn ID',String(thisTurnId));
      sheriDiagSet('History saved user',transcript.slice(0,300));
      sheriDiagSet('History saved assistant',fullAnswer.trim().slice(0,500));
    }
    if(committed){
      const memDecision=sheriDecideMemoryWrite(transcript,fullAnswer.trim(),sheriTurnRoute);
      if(memDecision){
        sheriQueueMemory(memDecision.category,memDecision.content).catch(e=>console.warn('[Sheri memory] queue failed',e));
        if(typeof sheriDiagSet==='function')sheriDiagSet('Memory write',memDecision.category+': '+memDecision.content.slice(0,120));
      }else if(typeof sheriDiagSet==='function'){
        sheriDiagSet('Memory write','skipped (casual/general turn)');
      }
    }
  }else{
    if(typeof sheriDiagSet==='function')sheriDiagSet('History integrity','STALE RESPONSE NOT COMMITTED; current turn='+sheriTurnId);
  }
  sheriDrainSpeakQueue(); // in case nothing was ever enqueued mid-stream (e.g. no punctuation until the very end)
}

// ── Boot ─────────────────────────────────────────────────────────────────
(function sheriBootWarmup(){
  if(/Android/i.test(navigator.userAgent||'')){
    sheriPrimeAndroidTts();
    ensureVoicesLoaded(350).catch(()=>{});
  }
})();
(async function boot(){
  sheriPerfMark('boot-start');
  // Start the offline store while Supabase downloads; neither task waits for
  // the other, and repeated IndexedDB opens share one in-flight request.
  initProfileSelectors();initRecoveryForm();
  window.__SHERI_OFFLINE_READY=sheriWithTimeout(sheriOfflineInit(),5000,'Local workspace initialization timed out')
    .then(result=>{sheriPerfMark('offline-ready');return result})
    .catch(error=>{console.warn('[Shericeri boot] offline initialization delayed',error);return false});
  // If the network is already unavailable, restore only a workspace that was
  // previously authorized online on this exact device. Do not attempt remote
  // token refresh or convert an offline cache into a new authorization.
  if(sheriIsActuallyOffline()){
    try{
      await window.__SHERI_OFFLINE_READY;
      if(await sheriRestoreOfflineWorkspace()){
        // Resume server authorization in place when connectivity returns.
        window.addEventListener('online',async()=>{
          try{
            await sheriInitSupabase();
            const restored=await sheriWithTimeout(sb.auth.getSession(),8000,'Session check timed out');
            if(restored?.data?.session)await onAuthed(restored.data.session);
            else{session=null;showSignIn();setAuthStatus('Reconnect and sign in to verify this device before synchronizing.',true)}
            sb.auth.onAuthStateChange((event,sess)=>{
    sheriAuthDiagnostic('supabase-auth-event',{event:String(event||'unknown'),eventSessionPresent:!!sess?.user?.id});
              if(sess)session=sess;
              if(event==='SIGNED_IN'&&sess)onAuthed(sess);
              if(event==='SIGNED_OUT'&&navigator.onLine){session=null;showSignIn()}
            });
          }catch(error){console.warn('[Shericeri offline reconnect]',error);setAuthStatus('Connection restored. Sign in to verify this device and synchronize.',true)}
        },{once:true});
        return;
      }
    }catch(error){console.warn('[Shericeri boot] trusted offline restore unavailable',error)}
  }
  // Explicit sign-out clears the trusted auto-restore marker, but the
  // device-bound offline PIN remains a separate, previously authorized path.
  // Do not wait for the Supabase CDN while offline: expose the PIN entry point
  // and keep the sign-in surface usable without any network dependency.
  if(sheriIsActuallyOffline()){
    showSignIn();
    window.__AIBOSX_ENSURE_OFFLINE_PIN_BUTTON?.();
    setAuthStatus(sheriDocumentText('Offline sign-in is ready. Unlock this previously authorized device with your four-digit offline PIN.','La connexion hors ligne est prête. Déverrouillez cet appareil déjà autorisé avec votre PIN à quatre chiffres.','Kwinjira udafite internet biriteguye. Fungura iki gikoresho cyemejwe ukoresheje PIN y’imibare ine.','Kuingia nje ya mtandao kumetayari. Fungua kifaa hiki kilichoidhinishwa kwa PIN yako ya tarakimu nne.'),false);
    sheriPerfMark('offline-pin-signin-ready');
    return;
  }
  try{await sheriInitSupabase();sheriPerfMark('supabase-ready')}
  catch(error){setAuthStatus(sheriDocumentText('Authentication service is still loading. Please check your connection and try again.','Le service d’authentification se charge encore. Vérifiez votre connexion puis réessayez.','Serivisi yo kwinjira iracyafunguka. Reba internet wongere ugerageze.','Huduma ya uthibitishaji bado inapakia. Angalia muunganisho kisha ujaribu tena.'),true);console.error('[Shericeri auth init]',error);return}
  probeAuthProviders().catch(()=>{});
  try{
    const u=new URL(window.location.href);
    const hash=new URLSearchParams((u.hash||'').replace(/^#/,'').replace(/^\?/,'&'));
    const errCode=hash.get('error_code'),errDesc=hash.get('error_description');
    if(errCode||errDesc){
      const code=String(errCode||'').toLowerCase();
      const desc=decodeURIComponent(String(errDesc||'').replace(/\+/g,' '));
      const msg=code==='otp_expired'||desc.toLowerCase().includes('otp_expired')
        ?'That password-reset link has expired or has already been used. Request a new password-reset link.'
        :desc||'The authentication link could not be completed. Please try again.';
      switchAuthMode('forgot-password');setAuthStatus(msg,true);history.replaceState({},document.title,u.pathname+u.search);
    }else if((u.hash||'').toLowerCase().includes('type=recovery'))switchAuthMode('reset-password');
  }catch(_){}
  try{
    sheriPerfMark('session-restore-start');
    const sessionResult=await sheriWithTimeout(sb.auth.getSession(),8000,'Session check timed out');
    sheriPerfMark('session-restore-complete');
    const existing=sessionResult?.data?.session;
    if(existing)await onAuthed(existing);
  }catch(error){console.warn('[Shericeri boot] session restore delayed',error);setAuthStatus(sheriDocumentText('Sign-in is ready. Session restoration will retry when you sign in.','La connexion est prête. La restauration de session sera réessayée lors de votre connexion.','Kwinjira biriteguye. Kugarura isomo bizongera kugeragezwa winjiye.','Kuingia kumetayari. Urejeshaji wa kipindi utajaribiwa tena unapoingia.'),true)}
  sheriHideInternalAccountingUi();
  sb.auth.onAuthStateChange((event,sess)=>{
    if(sess)session=sess;
    if(event==='SIGNED_IN'&&sess)onAuthed(sess);
    if(event==='PASSWORD_RECOVERY'){switchAuthMode('reset-password');setAuthStatus('Enter your new password.')}
    if(event==='SIGNED_OUT'){
      // A failed token refresh while the device is offline is not an explicit
      // user sign-out. Keep the already-authorized in-memory identity and
      // merchant workspace available locally; explicit signOut() clears
      // session before it reaches this listener and still signs out normally.
      sheriAuthDiagnostic('signed-out-guard-evaluated',{offlineGuardPassed:sheriIsActuallyOffline()&&!!session?.user?.id&&!!state.merchant?.id&&sheriAuthBootstrapDoneUserId===session.user.id&&document.getElementById('appRoot')?.style.display!=='none',nativeNetworkOffline:sheriIsActuallyOffline()});
      if(sheriIsActuallyOffline()&&session?.user?.id&&state.merchant?.id&&sheriAuthBootstrapDoneUserId===session.user.id&&document.getElementById('appRoot')?.style.display!=='none'){
        sheriOfflineAuthRecoveryPending=true;
        const offlineUserId=session.user.id,offlineMerchantId=state.merchant.id;
        sheriSetConnectivity('offline','Using your saved business data. Reconnect to verify and synchronize.');
        Promise.resolve().then(async()=>{
          if(sheriIsActuallyOffline()&&session?.user?.id===offlineUserId&&state.merchant?.id===offlineMerchantId){
            await sheriLoadLocalSnapshot(offlineMerchantId).catch(()=>false);
            await sheriLoadAccountingSnapshot(offlineMerchantId).catch(()=>false);
            document.getElementById('authScreen').style.display='none';
            document.getElementById('onboardingScreen').style.display='none';
            document.getElementById('appRoot').style.display='';
            render();
            const notice=document.getElementById('shericeriNotice');
            if(notice)notice.textContent='Offline mode — your previously authorized workspace remains available on this device.';
          }
        }).catch(error=>console.warn('[Shericeri offline session recovery]',error));
        return;
      }
      session=null;sheriAuthBootstrapDoneUserId=null;showSignIn();
    }
  });
})();

function sheriDiagAudioIntegrity(body){try{if(!body||typeof body!=='object')return;if(body.first_bytes)sheriDiagSet('Whisper first bytes',String(body.first_bytes));if(body.webm_signature)sheriDiagSet('Whisper WebM signature',String(body.webm_signature));if(body.audio_bytes!=null)sheriDiagSet('Whisper audio bytes',String(body.audio_bytes));if(body.audio_mime)sheriDiagSet('Whisper audio MIME',String(body.audio_mime));}catch(_){}}

// ── V14 Layers 3–10: Business OS command center ─────────────────────────
function osActiveSuppliers(){return (state.suppliers||[]).filter(x=>!x.deleted)}
function osMonthKey(d=new Date()){return new Date(d).toISOString().slice(0,7)}
function osPurchasesTotal(){return (state.purchases||[]).filter(x=>x.status!=='ordered'&&!x.voided_at).reduce((s,x)=>s+Number(x.total||x.qty*x.unit_cost||0),0)}
function osCashNet(){return (state.cashEntries||[]).filter(x=>!x.voided_at).reduce((s,x)=>{const a=Number(x.amount)||0;return s+(x.kind==='income'?a:x.kind==='expense'?-a:0)},0)}
function osInventoryValue(){return activeProducts().reduce((s,p)=>s+(Number(p.stock)||0)*(Number(p.cost)||0),0)}
function osGrossProfit(){const ledger=osAccountingProfitSnapshot();return ledger?ledger.grossProfit:revenue()-cogs()}
function osSupplierSpend(id){return (state.purchases||[]).filter(x=>x.supplier_id===id&&!x.voided_at).reduce((s,x)=>s+Number(x.total||x.qty*x.unit_cost||0),0)}
function osAvgDaily(days=30, field='revenue'){
  const cutoff=Date.now()-days*86400000;
  if(field==='revenue'){const rows=state.sales.filter(x=>new Date(x.created_at).getTime()>=cutoff);return rows.reduce((s,x)=>s+x.qty*x.price,0)/days}
  const rows=state.expenses.filter(x=>!x.deleted&&new Date(x.created_at).getTime()>=cutoff);return rows.reduce((s,x)=>s+Number(x.amount||0),0)/days
}
function osForecast30(){
  const salesDays=Math.min(30,Math.max(1,(state.sales.filter(s=>!s.voided).length?30:1)));
  const dailyRevenue=osAvgDaily(salesDays,'revenue'),dailyExpense=osAvgDaily(salesDays,'expense');
  return {revenue:dailyRevenue*30,expenses:dailyExpense*30,profit:(dailyRevenue-dailyExpense)*30,inventory:osInventoryValue()}
}
function osLocalInsights(){
  const low=activeProducts().filter(p=>p.stock<=p.reorder);const top=bestProducts().filter(p=>p.rev>0).slice(0,3);const f=osForecast30();
  const lines=[];
  if(low.length)lines.push(`Restock priority: ${low.slice(0,5).map(p=>`${p.name} (${p.stock} left)`).join(', ')}.`);else lines.push('Inventory is above the current reorder thresholds.');
  if(top.length)lines.push(`Top revenue products: ${top.map(p=>`${p.name} (${money(p.rev)})`).join(', ')}.`);
  lines.push(`Recorded revenue is ${money(revenue())}; estimated gross profit is ${money(osGrossProfit())}; operating expenses are ${money(totalExpenses())}.`);
  lines.push(`Simple 30-day run-rate forecast: about ${money(f.revenue)} revenue and ${money(f.expenses)} expenses, if recent activity continues.`);
  if(osCashNet()!==0)lines.push(`Recorded cash movements net ${money(osCashNet())}; transfers are excluded from the net.`);
  return lines;
}
async function addOSSupplier(){
  if(!sheriCan('manage_suppliers'))return sheriToast('You do not have permission to add suppliers.','error');
  const name=document.getElementById('osSupplierName').value.trim();if(!name)return alert('Enter a supplier name.');
  const data={id:sheriUuid(),merchant_id:state.merchant.id,name,phone:document.getElementById('osSupplierPhone').value.trim()||null,email:document.getElementById('osSupplierEmail').value.trim()||null,payment_terms:document.getElementById('osSupplierTerms').value.trim()||null,created_at:sheriNow(),created_by:session?.user?.id||null,created_by_name:sheriCurrentActor(),deleted:false};
  state.suppliers.push(data);await sheriPut('suppliers',data.id,{merchant_id:state.merchant.id,record:{...data}});await sheriQueue({type:'supplier_upsert',record:data});if(navigator.onLine)await sheriSyncOutbox();
  ['osSupplierName','osSupplierPhone','osSupplierEmail','osSupplierTerms'].forEach(id=>document.getElementById(id).value='');render();
}
async function deleteOSSupplier(id){if(!sheriCan('manage_team')||!sheriCan('manage_suppliers'))return sheriToast('Only a Manager, Admin or Owner with supplier access can remove suppliers.','error');const x=state.suppliers.find(s=>s.id===id);if(!x)return;const reason=prompt('Reason for removing this supplier (required):');if(!reason||reason.trim().length<3)return sheriToast('A clear reason is required.','error');if(!confirm('Remove '+x.name+'? Existing purchase history will stay.\nReason: '+reason.trim()))return;x.deleted=true;await sheriPut('suppliers',id,{merchant_id:state.merchant.id,record:{...x}});await sheriQueue({type:'supplier_delete',id});await accAudit('delete','supplier',id,{reason:reason.trim(),name:x.name});if(navigator.onLine)await sheriSyncOutbox();render()}
async function addOSPurchase(){
  if(!sheriCan('manage_inventory'))return sheriToast('You do not have permission to record purchases.','error');
  const supplierId=document.getElementById('osPurchaseSupplier').value||null,productId=document.getElementById('osPurchaseProduct').value,qty=Number(document.getElementById('osPurchaseQty').value),unitCost=Number(document.getElementById('osPurchaseCost').value),status=document.getElementById('osPurchaseStatus').value;
  if(!supplierId)return alert('Select a supplier so this purchase can be tracked and settled through Accounts Payable.');const p=product(productId);if(!p||!Number.isInteger(qty)||qty<1||!Number.isFinite(unitCost)||unitCost<0)return alert('Choose a product and enter a whole-number quantity and a valid unit cost (decimals allowed).');
  const now=sheriNow(),oldStock=Number(p.stock)||0,oldCost=Number(p.cost)||0,purchaseId=sheriUuid();
  const enteredBatch=document.getElementById('osPurchaseBatchNumber')?.value.trim()||'';
  const batchNumber=(enteredBatch||('LOT-'+purchaseId.slice(0,8).toUpperCase())).slice(0,120);
  const expiryDate=document.getElementById('osPurchaseExpiry')?.value||null;
  const data={id:purchaseId,batch_id:sheriUuid(),batch_number:batchNumber,expiry_date:expiryDate,merchant_id:state.merchant.id,supplier_id:supplierId,product_id:p.id,product_name_snapshot:p.name,qty,unit_cost:Number(unitCost).toFixed(4),total:sheriExactQtyAmount(qty,unitCost,4),status,purchased_at:now,due_date:document.getElementById('osPurchaseDue').value||null,created_at:now,created_by:session?.user?.id||null,created_by_name:sheriCurrentActor()};
  let localStock=null,localCost=null;
  if(status!=='ordered'){
    localStock=oldStock+qty;
    localCost=localStock>0?Number((((oldStock*oldCost)+(qty*unitCost))/localStock).toFixed(4)):unitCost;
    p.stock=localStock;p.cost=localCost;p.updated_at=now;
  }
  if(status!=='ordered')await sheriPut('products',p.id,{merchant_id:state.merchant.id,record:{...p}});
  state.purchases.push(data);
  await sheriPut('purchases',data.id,{merchant_id:state.merchant.id,record:{...data}});
  await sheriQueue({type:'purchase_upsert',record:data,productId:p.id,expectedServerStock:status==='ordered'?null:oldStock,expectedServerCost:status==='ordered'?null:oldCost,localStock,localCost});
  if(navigator.onLine)await sheriSyncOutbox();
  if(navigator.onLine)sheriToast(sheriLocalized('Purchase recorded. Synchronization will continue automatically.','Achat enregistré. La synchronisation se poursuivra automatiquement.','Ibyaguzwe byanditswe. Kohereza amakuru bizakomeza byikora.'),'success');
  else sheriToast(sheriLocalized('Purchase saved on this device. It will synchronize when you are back online.','Achat enregistré sur cet appareil. Il sera synchronisé dès le retour de la connexion.','Ibyaguzwe byabitswe kuri iki gikoresho. Bizoherezwa kuri seriveri igihe internet izaba yongeye kuboneka.'),'warning');
  document.getElementById('osPurchaseQty').value=1;document.getElementById('osPurchaseCost').value='';document.getElementById('osPurchaseDue').value='';document.getElementById('osPurchaseBatchNumber').value='';document.getElementById('osPurchaseExpiry').value='';render();
  return data;
}
async function receiveOSPurchase(id){
  if(!sheriCan('manage_inventory'))return sheriToast('You do not have permission to receive purchases.','error');
  const purchase=state.purchases.find(x=>x.id===id);
  if(!purchase||purchase.status!=='ordered'||purchase.voided_at)return;
  const p=product(purchase.product_id);
  if(!p||p.deleted)return sheriToast('Reactivate the product before receiving this purchase.','error');
  const qty=Number(purchase.qty);
  if(!Number.isInteger(qty)||qty<1)return sheriToast('The ordered purchase quantity is invalid.','error');
  if(!confirm('Receive '+qty+' × '+(purchase.product_name_snapshot||p.name)+'? This will add stock and create its traceable batch.'))return;
  const now=sheriNow(),oldStock=Number(p.stock)||0,oldCost=Number(p.cost)||0;
  const localStock=oldStock+qty;
  const unitCost=Number(purchase.unit_cost||0);
  const localCost=localStock>0?Number((((oldStock*oldCost)+(qty*unitCost))/localStock).toFixed(4)):unitCost;
  const updated={...purchase,status:'received',stock_applied:true,purchased_at:now,updated_at:now,
    batch_id:purchase.batch_id||purchase.id,
    batch_number:purchase.batch_number||('LOT-'+String(purchase.id).slice(0,8).toUpperCase()),
    expiry_date:purchase.expiry_date||null};
  p.stock=localStock;p.cost=localCost;p.updated_at=now;
  state.purchases=state.purchases.map(x=>x.id===id?updated:x);
  await sheriPut('products',p.id,{merchant_id:state.merchant.id,record:{...p}});
  await sheriPut('purchases',updated.id,{merchant_id:state.merchant.id,record:{...updated}});
  await sheriQueue({type:'purchase_upsert',record:updated,productId:p.id,expectedServerStock:oldStock,expectedServerCost:oldCost,localStock,localCost});
  if(navigator.onLine)await sheriSyncOutbox();
  render();
  sheriToast(navigator.onLine?'Purchase received and batch recorded.':'Purchase received locally; batch will synchronize when online.',navigator.onLine?'success':'warning');
  return updated;
}
async function deleteOSPurchase(id){if(!sheriCan('manage_team')||!sheriCan('manage_inventory'))return sheriToast('Only a Manager, Admin or Owner with inventory access can cancel purchases.','error');const x=state.purchases.find(p=>p.id===id);if(!x)return;if(x.status!=='ordered')return sheriToast('Received purchases cannot be cancelled here because they affect stock and accounting. Use the audited void workflow for received purchases.','warning');const reason=prompt(sheriLocalized('Reason for cancelling this ordered purchase (required):','Motif de l’annulation de cet achat commandé (obligatoire) :','Impamvu yo guhagarika iri gurwa ryateguwe (ni ngombwa):','Sababu ya kughairi agizo hili la ununuzi (inahitajika):'));if(!reason||reason.trim().length<3)return sheriToast('A clear reason is required.','error');if(!confirm(sheriLocalized('Cancel this ordered purchase?\nReason: ','Annuler cet achat commandé ?\nMotif : ','Ushaka guhagarika iri gurwa ryateguwe?\nImpamvu: ','Unataka kughairi agizo hili la ununuzi?\nSababu: ')+reason.trim()))return;await sheriQueue({type:'purchase_delete',id,merchant_id:state.merchant.id,reason:reason.trim(),audit_id:sheriUuid()});state.purchases=state.purchases.filter(p=>p.id!==id);await sheriSaveSnapshot();if(navigator.onLine)await sheriSyncOutbox();render()}
async function voidOSPurchase(id){
  if(!sheriCan('manage_team')||!sheriCan('manage_inventory'))return sheriToast(sheriLocalized('You do not have permission to void purchases.','Vous n’avez pas l’autorisation d’annuler les achats.','Nta burenganzira ufite bwo guhagarika ibyaguzwe.'),'error');
  const p=(state.purchases||[]).find(x=>x.id===id);if(!p||p.status!=='received'||p.voided_at)return;
  if(!navigator.onLine||!sb)return sheriToast(sheriLocalized('Purchase voiding requires an online connection. No changes were made.','L’annulation d’un achat nécessite une connexion. Aucune modification effectuée.','Guhagarika ibyaguzwe bisaba internet. Nta gihindutse.'),'warning');
  const reason=prompt(sheriLocalized('Reason for voiding this received purchase (required):','Motif de l’annulation de cet achat reçu (obligatoire) :','Impamvu yo guhagarika ibi byaguzwe byakiriwe (ni ngombwa):'));
  if(!reason||reason.trim().length<3)return sheriToast(sheriLocalized('A clear reason of at least 3 characters is required.','Un motif clair de 3 caractères minimum est obligatoire.','Andika impamvu isobanutse y’inyuguti nibura 3.'),'warning');
  const confirmText=sheriLocalized('Void '+(p.product_name_snapshot||'purchase')+' for '+money(p.total||p.qty*p.unit_cost)+'? This reverses the supplier liability and accounting entries. Any received units will be returned from stock.','Annuler '+(p.product_name_snapshot||'cet achat')+' pour '+money(p.total||p.qty*p.unit_cost)+' ? Cela annulera la dette fournisseur et les écritures comptables. Les unités reçues seront retirées du stock.','Hagarika '+(p.product_name_snapshot||'ibi byaguzwe')+' bifite agaciro ka '+money(p.total||p.qty*p.unit_cost)+'? Ibi bizakuraho umwenda w’umugemura n’inyandiko z’ibaruramari. Ibicuruzwa byakiriwe bizakurwa mu bubiko.');
  if(!confirm(confirmText))return;
  try{
    const {data,error}=await sb.rpc('void_received_purchase',{p_purchase_id:id,p_reason:reason.trim()});
    if(error)throw error;
    if(data?.ok!==true)throw new Error('The server did not confirm the purchase void.');
    await loadAll(true);render();
    sheriToast(sheriLocalized('Purchase voided. Stock, supplier liability and accounting entries were reconciled.','Achat annulé. Le stock, la dette fournisseur et les écritures comptables ont été rapprochés.','Ibyaguzwe byahagaritswe. Ububiko, umwenda w’umugemura n’inyandiko z’ibaruramari byahujwe.'),'success');
  }catch(e){console.error('[Purchase void]',e);sheriToast(sheriSafeErrorMessage(e,'The purchase could not be voided. No changes were confirmed.','L’achat n’a pas pu être annulé. Aucune modification n’a été confirmée.','Ibyaguzwe ntibyashoboye guhagarikwa. Nta gihindutse cyemejwe.','Ununuzi haukuweza kubatilishwa. Hakuna mabadiliko yaliyothibitishwa.'),'error')}
}

async function addOSCashEntry(){
  if(!sheriCan('manage_finance'))return sheriToast('You do not have permission to record cash movements.','error');
  const kind=document.getElementById('osCashKind').value,amount=Number(document.getElementById('osCashAmount').value),category=document.getElementById('osCashCategory').value.trim()||'Other',description=document.getElementById('osCashDescription').value.trim();if(amount<=0||!description)return alert('Enter an amount and description.');
  const data={id:sheriUuid(),merchant_id:state.merchant.id,kind,amount,category,description,occurred_at:sheriNow(),created_at:sheriNow(),created_by:session?.user?.id||null,created_by_name:sheriCurrentActor()};state.cashEntries.push(data);await sheriPut('cashEntries',data.id,{merchant_id:state.merchant.id,record:{...data}});await sheriQueue({type:'cash_upsert',record:data});if(navigator.onLine)await sheriSyncOutbox();document.getElementById('osCashAmount').value='';document.getElementById('osCashDescription').value='';render()
}
async function deleteOSCash(id){return sheriToast(sheriLocalized('Cash voiding uses the audited reversal workflow.','L’annulation des mouvements de trésorerie utilise le processus de contrepassation audité.','Guhagarika igikorwa cy’amafaranga bikoresha uburyo bwagenzuwe bwo guhindura inyandiko.','Kubatilisha miamala ya fedha hutumia utaratibu wa ubadilishaji uliokaguliwa.'),'warning')}
async function addOSBudget(){
  if(!sheriCan('manage_finance'))return sheriToast('You do not have permission to manage budgets.','error');
  const month=document.getElementById('osBudgetMonth').value,category=document.getElementById('osBudgetCategory').value.trim(),amount=Number(document.getElementById('osBudgetAmount').value);if(!month||!category||amount<0)return alert('Complete the budget details.');
  const existing=state.budgets.find(x=>x.month===month+'-01'&&x.category.toLowerCase()===category.toLowerCase()&&!x.deleted);const data=existing||{id:sheriUuid(),merchant_id:state.merchant.id,created_at:sheriNow(),created_by:session?.user?.id||null,created_by_name:sheriCurrentActor()};Object.assign(data,{month:month+'-01',category,amount,updated_at:sheriNow(),deleted:false});if(!existing)state.budgets.push(data);await sheriPut('budgets',data.id,{merchant_id:state.merchant.id,record:{...data}});await sheriQueue({type:'budget_upsert',record:data});if(navigator.onLine)await sheriSyncOutbox();document.getElementById('osBudgetAmount').value='';render()
}
async function deleteOSBudget(id){if(!sheriCan('manage_team')||!sheriCan('manage_finance'))return sheriToast('Only a Manager, Admin or Owner with finance access can delete budgets.','error');const x=state.budgets.find(x=>x.id===id);if(!x)return;const reason=prompt(sheriLocalized('Reason for deleting this budget (required):','Motif de suppression de ce budget (obligatoire) :','Impamvu yo gusiba iyi ngengo y’imari (ni ngombwa):','Sababu ya kufuta bajeti hii (inahitajika):'));if(!reason||reason.trim().length<3)return sheriToast('A clear reason is required.','error');if(!confirm(sheriLocalized('Delete this budget?\nReason: ','Supprimer ce budget ?\nMotif : ','Ushaka gusiba iyi ngengo y’imari?\nImpamvu: ','Unataka kufuta bajeti hii?\nSababu: ')+reason.trim()))return;state.budgets=state.budgets.filter(x=>x.id!==id);await sheriSaveSnapshot();await sheriQueue({type:'budget_delete',id});await accAudit('delete','budget',id,{reason:reason.trim(),category:x.category,amount:x.amount,month:x.month});if(navigator.onLine)await sheriSyncOutbox();render()}
function renderBusinessOS(){
  if(!state.merchant||!document.getElementById('businessOS'))return;
  const f=osForecast30(), month=osMonthKey();
  document.getElementById('osMetrics').innerHTML=[['Inventory value',money(osInventoryValue()),''],['Supplier spend',money(osPurchasesTotal()),''],['Recorded cash net',money(osCashNet()),osCashNet()>=0?'good':'bad'],['30-day revenue run-rate',money(f.revenue),'']].map(x=>`<div class="card"><div class="label">${x[0]}</div><div class="metric ${x[2]||''}">${x[1]}</div></div>`).join('');
  const ss=osActiveSuppliers();const allSuppliers=(state.suppliers||[]);const supplierSearch=document.getElementById('osSupplierSearchHost');if(supplierSearch)supplierSearch.innerHTML=sheriSearchControl('suppliers','osSupplierTable','Search suppliers by name, phone, email or user',allSuppliers.flatMap(x=>[x.name,x.phone,x.email,sheriRecordActor(x)]));document.getElementById('osSupplierTable').innerHTML=allSuppliers.length?`<table class="table"><tr><th>Supplier</th><th>Phone</th><th>Spend</th><th>User</th><th>Status</th><th>Actions</th></tr>${allSuppliers.map(x=>`<tr style="${x.deleted?'opacity:.6':''}"><td>${esc(x.name)}</td><td>${esc(x.phone||'—')}</td><td>${money(osSupplierSpend(x.id))}</td><td>${esc(sheriRecordActor(x))}</td><td>${x.deleted?'Inactive':'Active'}</td><td>${sheriCan('manage_team')&&sheriCan('manage_suppliers')?`<button class="btn small secondary" onclick="editOSSupplier('${x.id}')">Edit</button><button class="btn small ${x.deleted?'':'danger'}" onclick="toggleOSSupplier('${x.id}')">${x.deleted?'Activate':'Cancel'}</button>`:''}</td></tr>`).join('')}</table>`:'<div class="empty">No suppliers yet.</div>';
  const supSel=document.getElementById('osPurchaseSupplier');const selectedSupplierId=supSel?.value||'';if(supSel){supSel.innerHTML='<option value="">— Select supplier —</option>'+ss.map(x=>`<option value="${x.id}">${esc(x.name)}</option>`).join('');if(selectedSupplierId&&ss.some(x=>x.id===selectedSupplierId))supSel.value=selectedSupplierId;}
  const prodSel=document.getElementById('osPurchaseProduct');const current=prodSel.value;prodSel.innerHTML=activeProducts().map(p=>`<option value="${p.id}">${esc(p.name)} (stock ${p.stock})</option>`).join('');if(current&&product(current))prodSel.value=current;const pp=product(prodSel.value);if(pp&&!document.getElementById('osPurchaseCost').value)document.getElementById('osPurchaseCost').value=pp.cost||'';osPurchaseSupplierChanged();
  const purchaseSearch=document.getElementById('osPurchaseSearchHost');if(purchaseSearch)purchaseSearch.innerHTML=sheriSearchControl('purchases','osPurchaseTable','Search purchases by product, supplier, date or user',state.purchases.flatMap(x=>[x.product_name_snapshot,ss.find(s=>s.id===x.supplier_id)?.name,x.purchased_at,sheriRecordActor(x)]));document.getElementById('osPurchaseTable').innerHTML=state.purchases.length?`<table class="table"><tr><th>Date</th><th>Product</th><th>Supplier</th><th>Qty</th><th>Batch / expiry</th><th>Total</th><th>Paid</th><th>Bill match</th><th>User</th><th>Status / reason</th><th>Actions</th></tr>${state.purchases.slice().sort((a,b)=>String(b.purchased_at).localeCompare(String(a.purchased_at))).slice(0,20).map(x=>{const linked=accPurchaseLinkedBill(x);return `<tr><td>${new Date(x.purchased_at||x.created_at).toLocaleDateString()}</td><td>${esc(x.product_name_snapshot||product(x.product_id)?.name||'Product')}</td><td>${esc(ss.find(s=>s.id===x.supplier_id)?.name||'—')}</td><td>${x.qty}</td><td>${esc(x.batch_number||'—')}${x.expiry_date?'<div class="sub">Exp: '+esc(x.expiry_date)+'</div>':''}</td><td>${money(x.total||x.qty*x.unit_cost)}</td><td>${money(accPurchasePaid(x))} / ${money(x.total||0)}</td><td>${esc(linked?.bill_number||'Not linked')}</td><td>${esc(sheriRecordActor(x))}</td><td>${x.voided_at?'<span class="pill">'+sheriLocalized('Voided','Annulée','Byahagaritswe')+'</span>':esc(x.status||'received')}${x.voided_at?`<div class="sub">${esc(x.void_reason||'No reason recorded')}</div>`:x.cancel_reason?`<div class="sub">${esc(x.cancel_reason)}</div>`:''}</td><td>${sheriCan('manage_team')&&sheriCan('manage_inventory')?(x.voided_at?'—':x.status==='ordered'?`<button class="btn small" onclick="receiveOSPurchase('${x.id}')">Receive</button><button class="btn small danger" onclick="deleteOSPurchase('${x.id}')">Cancel</button>`:linked?'Reverse linked bill first':`<button class="btn small danger" onclick="voidOSPurchase('${x.id}')">${sheriLocalized('Void purchase','Annuler l’achat','Hagarika ibyaguzwe')}</button>`):'—'}</td></tr>`}).join('')}</table>`:'<div class="empty">No purchases recorded.</div>';
  const cash=state.cashEntries.slice().sort((a,b)=>String(b.occurred_at).localeCompare(String(a.occurred_at))).slice(0,15);document.getElementById('osCashTable').innerHTML=cash.length?`<table class="table"><tr><th>Date</th><th>Type</th><th>Description</th><th>Amount</th><th>User</th><th>Status / action</th></tr>${cash.map(x=>`<tr style="${x.voided_at?'opacity:.65':''}"><td>${new Date(x.occurred_at).toLocaleDateString()}</td><td>${esc(x.kind)}</td><td>${esc(x.description)}${x.voided_at?`<div class="sub">${esc(x.void_reason||'Voided')}</div>`:''}</td><td>${money(x.amount)}</td><td>${esc(sheriRecordActor(x))}</td><td>${x.voided_at?`<span class="pill">${window.AIBOS_I18N?.translate?.('Voided')||'Voided'}</span>`:sheriCan('manage_team')&&sheriCan('manage_finance')?`<button class="btn small danger" onclick="deleteOSCash('${x.id}')">${window.AIBOS_I18N?.translate?.('Void')||'Void'}</button>`:'—'}</td></tr>`).join('')}</table>`:'<div class="empty">No manual cash movements recorded.</div>';
  const budgets=state.budgets.filter(x=>!x.deleted).slice().sort((a,b)=>String(b.month).localeCompare(String(a.month)));document.getElementById('osBudgetTable').innerHTML=budgets.length?`<table class="table"><tr><th>Month</th><th>Category</th><th>Budget</th><th>User</th><th></th></tr>${budgets.slice(0,12).map(x=>`<tr><td>${esc(String(x.month).slice(0,7))}</td><td>${esc(x.category)}</td><td>${money(x.amount)}</td><td>${esc(sheriRecordActor(x))}</td><td>${sheriCan('manage_team')&&sheriCan('manage_finance')?`<button class="btn small danger" onclick="deleteOSBudget('${x.id}')">Delete</button>`:''}</td></tr>`).join('')}</table>`:'<div class="empty">No budgets set.</div>';
  const thisBudget=budgets.filter(x=>String(x.month).startsWith(month)).reduce((s,x)=>s+x.amount,0);document.getElementById('osFinanceReport').innerHTML=`<div class="row"><span>Revenue</span><b>${money(revenue())}</b></div><div class="row"><span>COGS</span><b>${money(cogs())}</b></div><div class="row"><span>Gross profit</span><b>${money(osGrossProfit())}</b></div><div class="row"><span>Operating expenses</span><b>${money(totalExpenses())}</b></div><div class="row"><span>Estimated net profit</span><b>${money(profit())}</b></div><div class="row"><span>Inventory value at cost</span><b>${money(osInventoryValue())}</b></div><div class="row"><span>Recorded cash net</span><b>${money(osCashNet())}</b></div><div class="row"><span>Current-month budget</span><b>${money(thisBudget)}</b></div><div class="sub" style="margin-top:10px">Management view, not statutory accounting. Profit uses recorded sales, product costs and expenses. Cash net uses only manually recorded cash movements; transfers are excluded.</div>`;
  document.getElementById('osForecastReport').innerHTML=`<div class="row"><span>30-day revenue run-rate</span><b>${money(f.revenue)}</b></div><div class="row"><span>30-day expense run-rate</span><b>${money(f.expenses)}</b></div><div class="row"><span>30-day operating run-rate</span><b>${money(f.profit)}</b></div><div class="row"><span>Current inventory at cost</span><b>${money(f.inventory)}</b></div><div style="margin-top:12px">${osLocalInsights().slice(0,3).map(x=>`<div style="margin-top:7px">• ${esc(x)}</div>`).join('')}</div><div class="sub" style="margin-top:10px">Forecasts are simple run-rate estimates from recorded data, not guarantees.</div>`;
  const cats=categoryBreakdown();const supplierSpend=ss.map(x=>({name:x.name,spend:osSupplierSpend(x.id)})).filter(x=>x.spend>0).sort((a,b)=>b.spend-a.spend).slice(0,8);document.getElementById('osReports').innerHTML=`<div class="grid2"><div><h3>Sales by category</h3>${cats.length?`<table class="table"><tr><th>Category</th><th>Revenue</th><th>Profit</th></tr>${cats.map(x=>`<tr><td>${esc(x.cat)}</td><td>${money(x.revenue)}</td><td>${money(x.profit)}</td></tr>`).join('')}</table>`:'<div class="empty">No sales yet.</div>'}</div><div><h3>Supplier spend</h3>${supplierSpend.length?`<table class="table"><tr><th>Supplier</th><th>Spend</th></tr>${supplierSpend.map(x=>`<tr><td>${esc(x.name)}</td><td>${money(x.spend)}</td></tr>`).join('')}</table>`:'<div class="empty">No supplier purchases yet.</div>'}</div></div><div style="margin-top:16px"><h3>Customer intelligence</h3><div>${activeCustomers().length} customers • ${repeatCustomerCount()} repeat customers • ${money(osInventoryValue())} inventory at cost.</div></div>`;
}
function buildOSBusinessInsightContext(){
  const a=sheriAiAccessScope(),now=new Date(),d30=new Date(now.getTime()-30*86400000),d60=new Date(now.getTime()-60*86400000);
  const sales=state.sales.filter(x=>!x.voided),expenses=state.expenses.filter(x=>!x.deleted),cash=(state.cashEntries||[]).filter(x=>!x.voided_at);
  const products=a.inventory?activeProducts():[],suppliers=a.suppliers?osActiveSuppliers():[],purchases=a.suppliers?(state.purchases||[]).filter(x=>x.status!=='ordered'):[];
  const trackedCustomers=a.customers?activeCustomers():[],recent=sales.filter(x=>new Date(x.created_at||0)>=d30),prior=sales.filter(x=>new Date(x.created_at||0)>=d60&&new Date(x.created_at||0)<d30);
  const byExpense={};expenses.forEach(x=>{const k=String(x.category||x.description||'Uncategorised');byExpense[k]=(byExpense[k]||0)+Number(x.amount||0)});
  const cashIn=cash.filter(x=>!x.voided_at&&x.kind==='income').reduce((n,x)=>n+Number(x.amount||0),0),cashOut=cash.filter(x=>!x.voided_at&&x.kind==='expense').reduce((n,x)=>n+Number(x.amount||0),0);
  const low=products.filter(p=>Number(p.stock||0)<=Number(p.reorder||0));
  const expiry=products.filter(p=>p.expiry_date).map(p=>({name:p.name,date:p.expiry_date,daysRemaining:Math.ceil((new Date(p.expiry_date+'T00:00:00')-new Date(now.toISOString().slice(0,10)+'T00:00:00'))/86400000)})).filter(p=>p.daysRemaining<=30).sort((x,y)=>x.daysRemaining-y.daysRemaining);
  return {
    asOf:now.toISOString(),merchant:{name:state.merchant?.name||'Business',category:state.merchant?.category||null,country:merchantCountry(),currency:merchantCurrency()},
    access:{sales:a.sales,customers:a.customers,inventory:a.inventory,inventoryCosts:a.inventoryCosts,suppliers:a.suppliers,expenses:a.expenses,finance:a.finance},
    dataCoverage:{sales:a.sales?sales.length:null,customers:a.customers?trackedCustomers.length:null,products:a.inventory?products.length:null,suppliers:a.suppliers?suppliers.length:null,purchases:a.suppliers?purchases.length:null,expenses:a.expenses?expenses.length:null,cashMovements:a.finance?cash.length:null},
    sales:a.sales?{revenue:revenue(),transactionCount:sales.length,revenueLast30Days:recent.reduce((n,x)=>n+Number(x.qty||0)*Number(x.price||0),0),revenuePrevious30Days:prior.reduce((n,x)=>n+Number(x.qty||0)*Number(x.price||0),0),topProducts:bestProducts().slice(0,8).map(p=>({name:p.name,revenue:p.rev,estimatedProfit:a.finance?p.profit:null})),recentTransactions:sales.slice().sort((x,y)=>String(y.created_at||'').localeCompare(String(x.created_at||''))).slice(0,20).map(x=>({date:x.created_at,product:x.product_name_snapshot||product(x.product_id)?.name||'Product',quantity:x.qty,unitPrice:x.price,total:Number(x.qty||0)*Number(x.price||0)}))}:null,
    customers:a.customers?{activeCount:trackedCustomers.length,repeatCustomerCount:repeatCustomerCount(),topCustomers:topCustomers(5).map(x=>({name:x.name,revenue:a.finance?x.revenue:null,visits:x.visits}))}:null,
    inventory:a.inventory?{productCount:products.length,inventoryValueAtCost:a.inventoryCosts?osInventoryValue():null,lowStockCount:low.length,lowStockItems:low.slice(0,30).map(p=>({name:p.name,quantity:p.stock,reorderLevel:p.reorder})),expiryAttention:expiry.slice(0,30),products:products.slice(0,60).map(p=>({name:p.name,quantity:p.stock,reorderLevel:p.reorder,sellingPrice:p.sell,cost:a.inventoryCosts?p.cost:null,expiryDate:p.expiry_date||null}))}:null,
    suppliers:a.suppliers?{supplierCount:suppliers.length,totalPurchases:a.finance?osPurchasesTotal():null,suppliers:suppliers.map(s=>({name:s.name,spend:a.finance?osSupplierSpend(s.id):null,purchaseCount:purchases.filter(p=>p.supplier_id===s.id).length})),recentPurchases:purchases.slice().sort((x,y)=>String(y.purchased_at||'').localeCompare(String(x.purchased_at||''))).slice(0,30).map(x=>({date:x.purchased_at,supplier:suppliers.find(s=>s.id===x.supplier_id)?.name||'Unassigned',product:x.product_name_snapshot||product(x.product_id)?.name||'Product',quantity:x.qty,total:a.finance?Number(x.total||Number(x.qty||0)*Number(x.unit_cost||0)):null,status:x.status}))}:null,
    expenses:a.expenses?{total:totalExpenses(),count:expenses.length,byCategory:Object.entries(byExpense).map(([category,amount])=>({category,amount})),recent:expenses.slice().sort((x,y)=>String(y.created_at||'').localeCompare(String(x.created_at||''))).slice(0,20).map(x=>({date:x.created_at,category:x.category||x.description,amount:Number(x.amount||0)}))}:null,
    cashFlow:a.finance?{recordedCashIn:cashIn,recordedCashOut:cashOut,netRecordedCashMovement:cashIn-cashOut,movementCount:cash.length,transfersExcluded:true,limitation:'Manual cash entries only; not a complete cash-flow statement. Ledger receipts and payments may be recorded separately.',recent:cash.slice().sort((x,y)=>String(y.occurred_at||'').localeCompare(String(x.occurred_at||''))).slice(0,20).map(x=>({date:x.occurred_at,kind:x.kind,amount:Number(x.amount||0),description:x.description||''}))}:null,
    profitability:a.finance?{revenue:revenue(),costOfGoodsSold:cogs(),grossProfit:revenue()-cogs(),operatingExpenses:totalExpenses(),estimatedNetProfit:profit(),inventoryValueAtCost:a.inventoryCosts?osInventoryValue():null}:null,
    forecast30:a.finance?osForecast30():null,
    limitations:['Use only records available to this account.','Manual cash movements are not a complete IAS 7 cash-flow statement.','Operational profit is an estimate unless reconciled to the accounting ledger.']
  };
}
function osRenderInsight(title,answer){
  const box=document.getElementById('osAIInsight');if(!box)return;
  const paragraphs=String(answer||'').trim().split(/\n\s*\n/).map(x=>x.trim()).filter(Boolean);
  box.innerHTML='<h3>'+esc(title)+'</h3>'+paragraphs.map(p=>'<p style="line-height:1.75;margin:0 0 14px;white-space:pre-wrap">'+esc(p).replace(/\n/g,'<br>')+'</p>').join('');
}
function sheriBuildActionCentreItems(context){
  const c=context||{},access=c.access||{},items=[];
  const inventory=c.inventory||{},expiry=Array.isArray(inventory.expiryAttention)?inventory.expiryAttention:[];
  const expired=expiry.filter(x=>Number(x.daysRemaining)<0);
  const upcoming=expiry.filter(x=>Number(x.daysRemaining)>=0);
  const low=Array.isArray(inventory.lowStockItems)?inventory.lowStockItems:[];
  const add=(priority,title,detail,evidence,route)=>items.push({priority,title,detail,evidence,route});
  if(access.inventory&&expired.length){
    add('urgent',
      sheriLocalized('Review expired stock','Examiner les stocks périmés','Genzura ibicuruzwa byarengeje igihe','Kagua bidhaa zilizoisha muda'),
      sheriLocalized('Some recorded products have passed their expiry date. Check the affected product records and keep expired units out of sales.','Certains produits enregistrés ont dépassé leur date d’expiration. Vérifiez les fiches des produits concernés et excluez les unités périmées des ventes.','Hari ibicuruzwa byanditswe byarengeje igihe. Genzura amakuru y’ibicuruzwa birebwa kandi wirinde kugurisha ibyarangije igihe.','Baadhi ya bidhaa zilizorekodiwa zimepita tarehe ya mwisho wa matumizi. Kagua rekodi za bidhaa husika na uzuie bidhaa zilizoisha muda kuuzwa.'),
      expired.length+' '+sheriLocalized('expired product record(s)','fiche(s) de produit périmé','ibicuruzwa byarengeje igihe','rekodi za bidhaa zilizoisha muda'),
      'inventory');
  }else if(access.inventory&&upcoming.length){
    const soon=upcoming.filter(x=>Number(x.daysRemaining)<=7).length;
    add(soon?'high':'monitor',
      sheriLocalized('Review upcoming expiry','Examiner les dates d’expiration à venir','Genzura ibicuruzwa bigiye kurangiza igihe','Kagua bidhaa zinazokaribia kuisha muda'),
      sheriLocalized('Review products approaching expiry and plan their sale or replenishment carefully.','Vérifiez les produits proches de leur date d’expiration et planifiez soigneusement leur vente ou leur réapprovisionnement.','Genzura ibicuruzwa bigiye kurangiza igihe utegure uko bigurishwa cyangwa wongera ibindi.','Kagua bidhaa zinazokaribia kuisha muda na upange mauzo au ununuzi kwa uangalifu.'),
      upcoming.length+' '+sheriLocalized('product record(s) need expiry review','fiche(s) nécessitent une vérification','ibicuruzwa bigomba kugenzurwa','rekodi za bidhaa zinahitaji ukaguzi'),
      'inventory');
  }
  if(access.inventory&&Number(inventory.lowStockCount||0)>0){
    add(Number(inventory.lowStockCount)>5?'high':'monitor',
      sheriLocalized('Review low stock','Examiner les stocks faibles','Genzura ibicuruzwa bike mu bubiko','Kagua bidhaa zenye akiba ndogo'),
      sheriLocalized('Check current quantities and recent demand before placing a purchase. This is a review prompt, not an automatic reorder.','Vérifiez les quantités disponibles et la demande récente avant de passer une commande. Il ne s’agit pas d’un réapprovisionnement automatique.','Banza ugenzure umubare uriho n’uko bigurwa mbere yo gutumiza. Iyi ni integuza yo kugenzura, si itumiza ryikora.','Angalia kiasi kilichopo na mahitaji ya hivi karibuni kabla ya kuagiza. Hii ni tahadhari ya ukaguzi, si agizo la moja kwa moja.'),
      Number(inventory.lowStockCount)+' '+sheriLocalized('item(s) at or below reorder level','article(s) au seuil de réapprovisionnement ou en dessous','ibicuruzwa biri ku mubare wo kongera cyangwa munsi yawo','bidhaa ziko kwenye kiwango cha kuagiza au chini yake'),
      'inventory');
  }
  const sales=c.sales||{};
  const previous=Number(sales.revenuePrevious30Days||0),recent=Number(sales.revenueLast30Days||0);
  if(access.sales&&previous>0&&recent<previous*0.9){
    const decline=Math.round((previous-recent)/previous*100);
    add('monitor',
      sheriLocalized('Investigate falling sales','Examiner la baisse des ventes','Genzura igabanuka ry’igurisha','Chunguza kushuka kwa mauzo'),
      sheriLocalized('Compare product availability, prices and returning-customer activity before changing your sales approach.','Comparez la disponibilité des produits, les prix et l’activité des clients fidèles avant de modifier votre approche commerciale.','Gereranya ibicuruzwa bihari, ibiciro n’abakiriya bagaruka mbere yo guhindura uburyo bwo kugurisha.','Linganisha upatikanaji wa bidhaa, bei na shughuli za wateja wanaorudi kabla ya kubadilisha mkakati wa mauzo.'),
      decline+'% '+sheriLocalized('lower revenue in the last 30 days than the previous 30 days','de baisse du chiffre d’affaires sur les 30 derniers jours','ni yo mafaranga yagabanutse mu minsi 30 ishize ugereranyije n’iyabanje','ya mapato yaliyopungua katika siku 30 zilizopita ikilinganishwa na siku 30 zilizotangulia'),
      'reports');
  }
  const profitability=c.profitability||{};
  if(access.finance&&Number(profitability.estimatedNetProfit)<0){
    add('high',
      sheriLocalized('Review estimated loss','Examiner la perte estimée','Genzura igihombo kigereranijwe','Kagua hasara inayokadiriwa'),
      sheriLocalized('Review margins, cost of goods and recorded operating expenses. Confirm the figures against the accounting reports before making changes.','Examinez les marges, le coût des marchandises et les charges d’exploitation enregistrées. Vérifiez les chiffres dans les rapports comptables avant toute modification.','Genzura inyungu ku gicuruzwa, ikiguzi cy’ibicuruzwa n’amafaranga yakoreshejwe. Banza ugereranye imibare na raporo z’ibaruramari.','Kagua faida ya bidhaa, gharama ya bidhaa zilizouzwa na matumizi yaliyorekodiwa. Hakiki takwimu kwenye ripoti za uhasibu kabla ya kufanya mabadiliko.'),
      money(Math.abs(Number(profitability.estimatedNetProfit)))+' '+sheriLocalized('estimated net loss','de perte nette estimée','igihombo kigereranijwe','hasara halisi inayokadiriwa'),
      'reports');
  }
  const cash=c.cashFlow||{};
  if(access.finance&&Number(cash.netRecordedCashMovement)<0){
    add('monitor',
      sheriLocalized('Review recorded cash movement','Examiner les mouvements de trésorerie enregistrés','Genzura amafaranga yinjiye n’asohotse','Kagua mzunguko wa fedha uliorekodiwa'),
      sheriLocalized('Recorded manual cash outflows exceed inflows. Reconcile these entries with actual cash and the accounting ledger; manual entries are not a complete cash-flow statement.','Les sorties de trésorerie manuelles enregistrées dépassent les entrées. Rapprochez ces écritures avec la trésorerie réelle et le grand livre ; les écritures manuelles ne constituent pas un état complet des flux de trésorerie.','Amafaranga yasohotse yanditswe aruta ayinjiye. Gereranya aya makuru n’amafaranga ahari ndetse n’igitabo cy’ibaruramari; aya makuru yonyine si raporo yuzuye y’ukwinjira n’ugusohoka kw’amafaranga.','Matumizi ya fedha yaliyoingizwa kwa mkono yanazidi mapato. Linganisha rekodi hizi na fedha halisi pamoja na daftari la hesabu; rekodi za mkono si taarifa kamili ya mtiririko wa fedha.'),
      money(Math.abs(Number(cash.netRecordedCashMovement)))+' '+sheriLocalized('negative recorded net movement','de mouvement net négatif enregistré','amafaranga yanditswe asohotse arenze ayinjiye','salio hasi la fedha lililorekodiwa'),
      'money');
  }
  const rank={urgent:0,high:1,monitor:2};
  return items.sort((a,b)=>(rank[a.priority]??9)-(rank[b.priority]??9));
}
function renderShericeriActionCentre(){
  const launcher=document.getElementById('sheriActionCentreLauncher');
  if(launcher)launcher.innerHTML='<button type="button" class="card hub-card" style="width:100%;margin:0 0 14px;text-align:left" onclick="show(\'actionCentre\')"><h2>✦ '+esc(sheriLocalized('Action Centre','Centre d’action','Aho gukorera ibikorwa','Kituo cha hatua'))+'</h2><div class="sub">'+esc(sheriLocalized('Prioritized, evidence-based next steps from your current business records.','Prochaines étapes priorisées et fondées sur les données actuelles de votre entreprise.','Intambwe zikurikirana zishingiye ku makuru y’ubucuruzi ahari.','Hatua zinazopangwa kwa kipaumbele kulingana na rekodi za sasa za biashara yako.'))+'</div></button>';
  const host=document.getElementById('sheriActionCentreHost');if(!host||!state.merchant)return;
  const context=buildOSBusinessInsightContext(),items=sheriBuildActionCentreItems(context);
  const priorityLabel=p=>p==='urgent'?sheriLocalized('Urgent','Urgent','Byihutirwa','Dharura'):p==='high'?sheriLocalized('High priority','Priorité élevée','Ibyihutirwa','Kipaumbele cha juu'):sheriLocalized('Monitor','À surveiller','Bikurikiranwe','Fuatilia');
  const cards=items.map(item=>'<article class="card section" style="border-left:4px solid var(--accent);padding:14px"><div class="row" style="justify-content:space-between;align-items:center"><b>'+esc(priorityLabel(item.priority))+'</b><span class="sub">'+esc(item.evidence)+'</span></div><h2 style="margin:10px 0 6px">'+esc(item.title)+'</h2><p class="sub" style="line-height:1.6">'+esc(item.detail)+'</p><button type="button" class="btn secondary" onclick="show(\''+item.route+'\')">'+esc(sheriLocalized('Review','Examiner','Genzura','Kagua'))+'</button></article>').join('');
  const empty='<div class="card section"><h2>'+esc(sheriLocalized('No priority actions identified','Aucune action prioritaire identifiée','Nta gikorwa cyihutirwa cyagaragaye','Hakuna hatua za kipaumbele zilizotambuliwa'))+'</h2><p class="sub">'+esc(sheriLocalized('There is not enough current evidence to recommend a specific action. Continue recording sales, stock and business expenses.','Les données actuelles ne suffisent pas à recommander une action précise. Continuez à enregistrer les ventes, les stocks et les dépenses.','Nta makuru ahagije ahari yo gutanga igikorwa cyihariye. Komeza wandike ibyagurishijwe, ububiko n’amafaranga yakoreshejwe.','Hakuna ushahidi wa kutosha kupendekeza hatua maalum. Endelea kurekodi mauzo, bidhaa na matumizi ya biashara.'))+'</p></div>';
  host.innerHTML='<div class="top"><div><h1>'+esc(sheriLocalized('Shericeri Action Centre','Centre d’action Shericeri','Aho Shericeri igaragaza ibikorwa','Kituo cha hatua cha Shericeri'))+'</h1><div class="sub">'+esc(sheriLocalized('Local-first business actions','Actions métier locales','Ibikorwa bishingiye ku makuru ari kuri telefoni','Hatua za biashara za ndani'))+'</div></div><button class="btn secondary" type="button" onclick="renderShericeriActionCentre()">'+esc(sheriLocalized('Refresh actions','Actualiser les actions','Ongera urebe ibikorwa','Onyesha hatua upya'))+'</button></div><div class="notice" role="status">'+esc(!navigator.onLine?sheriLocalized('Offline-ready: recommendations use records currently stored on this device.','Prêt hors ligne : les recommandations utilisent les données stockées sur cet appareil.','Irahari no kuri interineti itariho: ibyifuzo bishingiye ku makuru abitse muri iki gikoresho.','Tayari nje ya mtandao: mapendekezo yanatumia rekodi zilizohifadhiwa kwenye kifaa hiki.'):sheriLocalized('Recommendations use records currently available to this account.','Les recommandations utilisent les données actuellement accessibles à ce compte.','Ibyifuzo bishingiye ku makuru iyi konti ishobora kubona ubu.','Mapendekezo yanatumia rekodi zinazopatikana kwa akaunti hii.'))+'</div><div class="grid2 section">'+(cards||empty)+'</div><p class="sub" style="line-height:1.6">'+esc(sheriLocalized('Review the evidence before acting. This screen is advisory only: it does not create sales, purchases, payments, stock movements or journal entries.','Vérifiez les éléments avant d’agir. Cet écran est uniquement consultatif : il ne crée aucune vente, aucun achat, paiement, mouvement de stock ou écriture comptable.','Banza ugenzure ibimenyetso mbere yo gufata icyemezo. Iyi paji itanga inama gusa: ntikora igurisha, igura, ubwishyu, ihinduka ry’ububiko cyangwa inyandiko z’ibaruramari.','Kagua ushahidi kabla ya kuchukua hatua. Skrini hii ni ya ushauri pekee: haiundi mauzo, manunuzi, malipo, mabadiliko ya bidhaa au maingizo ya daftari la hesabu.'))+'</p><div class="sub">'+esc(sheriLocalized('Updated','Mis à jour','Byavuguruwe','Imesasishwa'))+': '+esc(sheriDocumentDateTime(new Date()))+'</div>';
}

function osLocalBusinessReview(c,lang){
  const fmt=n=>n==null?(lang==='rw'?'ntiboneka':lang==='fr'?'indisponible':'not available'):money(Number(n||0)),s=c.sales||{},u=c.customers||{},i=c.inventory||{},v=c.suppliers||{},e=c.expenses||{},f=c.cashFlow||{},p=c.profitability||{};
  const unavailable=lang==='rw'?'ntiboneka':lang==='fr'?'indisponible':'not available',low=c.inventory?((i.lowStockItems||[]).map(x=>x.name+' ('+x.quantity+')').join(', ')||'none identified'):unavailable,top=c.sales?((s.topProducts||[]).slice(0,3).map(x=>x.name).join(', ')||'not enough product-level sales data'):unavailable,best=(v.suppliers||[]).slice().sort((x,y)=>(y.spend||0)-(x.spend||0))[0],supplier=!c.suppliers?unavailable:best?best.name+' ('+fmt(best.spend)+')':'no supplier spend attributed';
  const pct=s.revenuePrevious30Days?((s.revenueLast30Days-s.revenuePrevious30Days)/s.revenuePrevious30Days*100):null,trend=pct==null?'not enough comparable history':(pct>=0?'up ':'down ')+Math.abs(pct).toFixed(1)+'%';
  const data=lang==='rw'?[
    'Iri suzuma ry’ubucuruzi bwa '+c.merchant.name+' rishingiye ku makuru yanditswe kugeza ku wa '+new Date(c.asOf).toLocaleDateString('rw-RW')+'. Ni incamake y’ibiri mu bubiko bw’amakuru; aho amakuru atuzuye cyangwa uburenganzira bwo kuyabona butariho, turabigaragaza aho gukeka.',
    'Ibyagurishijwe: amafaranga y’igurisha yanditswe ni '+fmt(s.revenue)+', mu nshuro '+(s.transactionCount??'ntiziboneka')+'. Mu minsi 30 ishize hinjiye '+fmt(s.revenueLast30Days)+', ugereranyije n’iminsi 30 yabanje igurisha riri '+trend+'. Ibicuruzwa byinjije menshi ni '+top+'. Ibi bigaragaza ibicuruzwa bikwiye gukurikiranwa, ariko reba n’umubare wagurishijwe n’ibiciro kugira ngo umenye impamvu y’ihinduka.',
    'Abakiriya: abakiriya banditswe ku giti cyabo ni '+(u.activeCount??'ntiboneka')+', muri bo abagaruka kugura ni '+(u.repeatCustomerCount??'ntiboneka')+'. Ibi bifasha kureba uko abakiriya bagaruka, ariko igurisha ritandikwaho umukiriya rigabanya ubushobozi bwo gupima inshuro bagura n’agaciro kabo mu gihe kirekire.',
    'Ububiko: hari ibicuruzwa '+(i.productCount??'ntiboneka')+' bikora, agaciro kabyo hashingiwe ku giciro cyabiguze ni '+fmt(i.inventoryValueAtCost)+'. Ibicuruzwa '+(i.lowStockCount??'ntiboneka')+' biri ku mubare wo kongera cyangwa munsi yawo: '+low+'. Reba n’ibyegereje kurangiza igihe. Banza ugenzure ububiko nyabwo mbere yo gutumiza byinshi kugira ngo wirinde kubura ibicuruzwa cyangwa kugura ibirenze ibikenewe.',
    'Abaranguza n’ibyaguzwe: abaranguza bakora ni '+(v.supplierCount??'ntiboneka')+', ibyaguzwe byose hamwe ni '+fmt(v.totalPurchases)+'. Uwaranguje ibyaguzwe bifite agaciro kanini ni '+supplier+'. Gereranya ibiciro, igihe cyo kukugezaho ibicuruzwa, ubwiza n’amasezerano yo kwishyura kugira ngo ugabanye kwishingikiriza ku muntu umwe.',
    'Amafaranga yakoreshejwe: amafaranga yanditswe ni '+fmt(e.total)+' mu nyandiko '+(e.count??'ntiziboneka')+'. Suzuma ibyiciro by’amafaranga n’ayisubiramo buri gihe kugira ngo utandukanye ay’ingenzi n’ashobora kugabanywa. Amafaranga atanditswe cyangwa yanditswe mu cyiciro kitari cyo ntashobora kugaragara muri iri suzuma.',
    'Uko amafaranga yinjira n’asohoka: inyandiko z’amafaranga yinjijwe ni '+fmt(f.recordedCashIn)+', ayasohotse ni '+fmt(f.recordedCashOut)+', hasigayeho impinduka ya '+fmt(f.netRecordedCashMovement)+'. Ihererekanya ntiribariwemo. Iyi ni incamake y’amafaranga yanditswe mu ntoki gusa, si raporo yuzuye y’imigendekere y’amafaranga; gereranya na banki, ubwishyu n’amadeni y’abakiriya.',
    'Inyungu: amafaranga y’igurisha ni '+fmt(p.revenue)+', ikiguzi cy’ibicuruzwa byagurishijwe ni '+fmt(p.costOfGoodsSold)+', inyungu mbere y’andi mafaranga ni '+fmt(p.grossProfit)+', amafaranga yakoreshejwe ni '+fmt(p.operatingExpenses)+', naho inyungu isigara igereranijwe ni '+fmt(p.estimatedNetProfit)+'. Iyi mibare igereranijwe igomba kugereranywa n’igitabo cy’ibaruramari mbere yo gufata icyemezo gikomeye.',
    'Ibyago n’amahirwe: ibyihutirwa ni kongera ibicuruzwa biri hafi gushira, kugenzura ibyarangiza igihe, gukurikirana abakiriya bagaruka, kugenzura ibiciro by’abaranguza no guhuza amafaranga yanditswe na banki. Amahirwe arimo kugenera abakiriya bagaruka poromosiyo, kongera inyungu ku bicuruzwa bikunzwe no kugabanya kugura byihutirwa. Amakuru ahari ntahagije ngo yemeze uko isoko rizitwara mu gihe kizaza.'
  ]:lang==='fr'?[
    'Cette revue de '+c.merchant.name+' repose sur les données enregistrées jusqu’au '+new Date(c.asOf).toLocaleDateString('fr-FR')+'. Elle décrit les informations accessibles dans le compte. Les données manquantes ou non autorisées sont signalées plutôt que supposées.',
    'Ventes : le chiffre d’affaires enregistré est de '+fmt(s.revenue)+' sur '+(s.transactionCount??'un nombre indisponible')+' transactions. Le chiffre d’affaires des 30 derniers jours est de '+fmt(s.revenueLast30Days)+' et la comparaison avec les 30 jours précédents indique '+trend+'. Les principaux produits sont '+top+'. Examinez les quantités et les prix avant de conclure à une tendance durable.',
    'Clients : '+(u.activeCount??'nombre indisponible')+' clients sont suivis individuellement, dont '+(u.repeatCustomerCount??'nombre indisponible')+' clients récurrents. Les ventes anonymes ou non associées à un client limitent toutefois l’analyse de la fréquence d’achat et de la valeur vie client.',
    'Stocks : '+(i.productCount??'nombre indisponible')+' produits actifs sont suivis et leur valeur au coût est de '+fmt(i.inventoryValueAtCost)+'. '+(i.lowStockCount??'nombre indisponible')+' produits sont au seuil ou sous le seuil de réapprovisionnement : '+low+'. Vérifiez également les dates d’expiration et les quantités physiques avant toute commande importante.',
    'Fournisseurs et achats : '+(v.supplierCount??'nombre indisponible')+' fournisseurs actifs sont enregistrés et les achats totalisent '+fmt(v.totalPurchases)+'. Le fournisseur auquel le plus de dépenses sont attribuées est '+supplier+'. Comparez les prix, les délais, la qualité et les conditions de paiement afin de limiter la dépendance et les ruptures.',
    'Dépenses : les dépenses enregistrées totalisent '+fmt(e.total)+' sur '+(e.count??'un nombre indisponible')+' écritures. Examinez les catégories et les coûts récurrents pour distinguer les charges essentielles des dépenses évitables. Les opérations non enregistrées ne peuvent pas être évaluées.',
    'Trésorerie : les mouvements saisis manuellement montrent des entrées de '+fmt(f.recordedCashIn)+', des sorties de '+fmt(f.recordedCashOut)+' et un mouvement net de '+fmt(f.netRecordedCashMovement)+'. Les transferts sont exclus. Ce résumé ne constitue pas un état complet des flux de trésorerie ; rapprochez-le des comptes bancaires, des paiements et des créances.',
    'Rentabilité : le chiffre d’affaires est de '+fmt(p.revenue)+', le coût des marchandises vendues de '+fmt(p.costOfGoodsSold)+', la marge brute de '+fmt(p.grossProfit)+', les dépenses opérationnelles de '+fmt(p.operatingExpenses)+' et le bénéfice opérationnel estimé de '+fmt(p.estimatedNetProfit)+'. Ce résultat doit être rapproché du grand livre avant toute décision financière importante.',
    'Risques et possibilités : les priorités sont de réapprovisionner les produits à faible stock, contrôler les dates d’expiration, suivre les clients récurrents, surveiller les coûts fournisseurs et rapprocher la trésorerie. Les possibilités incluent des offres ciblées, l’amélioration des marges des produits performants et la réduction des achats urgents. Les données ne suffisent pas à confirmer la demande future.'
  ]:[
    'This review of '+c.merchant.name+' is based on records available as of '+new Date(c.asOf).toLocaleDateString('en-GB')+'. It describes the information accessible in this account and identifies gaps rather than guessing where records are missing.',
    'Sales: recorded revenue is '+fmt(s.revenue)+' across '+(s.transactionCount??'an unavailable number of')+' active transactions. Revenue over the last 30 days is '+fmt(s.revenueLast30Days)+', compared with the previous 30 days '+trend+'. Leading recorded products include '+top+'. Review both sales quantities and prices before treating this as a lasting trend.',
    'Customers: '+(u.activeCount??'an unavailable number of')+' customers are individually tracked, including '+(u.repeatCustomerCount??'an unavailable number of')+' repeat customers. Anonymous or unlinked sales limit the ability to measure purchase frequency, retention and customer lifetime value accurately.',
    'Inventory: '+(i.productCount??'an unavailable number of')+' active products are recorded, with inventory value at cost of '+fmt(i.inventoryValueAtCost)+'. '+(i.lowStockCount??'an unavailable number of')+' products are at or below reorder levels: '+low+'. Review approaching expiry dates and verify physical quantities before placing large replenishment orders.',
    'Suppliers and purchasing: '+(v.supplierCount??'an unavailable number of')+' active suppliers are recorded, and recorded purchases total '+fmt(v.totalPurchases)+'. The supplier with the highest attributed spend is '+supplier+'. Compare prices, delivery reliability, product quality and payment terms to reduce dependency and supply disruption risk.',
    'Expenses: active recorded expenses total '+fmt(e.total)+' across '+(e.count??'an unavailable number of')+' entries. Review categories and recurring costs to separate essential operating expenses from avoidable spending. Unrecorded transactions cannot be evaluated.',
    'Cash flow: manually recorded cash movements show inflows of '+fmt(f.recordedCashIn)+', outflows of '+fmt(f.recordedCashOut)+' and net movement of '+fmt(f.netRecordedCashMovement)+'. Transfers are excluded. This is not a complete cash-flow statement; reconcile it with bank accounts, payments and receivables.',
    'Profitability: recorded revenue is '+fmt(p.revenue)+', cost of goods sold is '+fmt(p.costOfGoodsSold)+', gross profit is '+fmt(p.grossProfit)+', operating expenses are '+fmt(p.operatingExpenses)+', and estimated operating net profit is '+fmt(p.estimatedNetProfit)+'. Reconcile this estimate to the accounting ledger before significant financial decisions.',
    'Risks and opportunities: immediate priorities are to replenish low-stock products, review expiry dates, follow repeat customers, monitor supplier costs and reconcile cash movements. Opportunities include targeted offers to returning customers, improving margins on strong-selling products and reducing emergency purchases. Current records are not sufficient to prove future demand.'
  ];
  return data.join('\n\n');
}
async function generateOSInsight(){
  const box=document.getElementById('osAIInsight');if(!box)return;
  box.style.display='block';box.innerHTML='<b>Analyzing your complete business review…</b>';
  const language=window.AIBOS_I18N?.getLanguage?.()||'en',context=buildOSBusinessInsightContext();
  const title=language==='rw'?'Isuzuma rusange ry’ubucuruzi':language==='fr'?'Revue générale de l’entreprise':'General business review';
  if(!navigator.onLine||advisorAvailable===false){osRenderInsight(title,osLocalBusinessReview(context,language));return}
  try{
    const {data,error}=await sb.functions.invoke('quick-service',{body:{mode:'business_insight',question:'Prepare a complete current business review covering sales, customers, inventory, suppliers and purchasing, expenses, cash flow, profitability, risks and opportunities. Write connected, substantial full paragraphs with transitions, not bullet points or a short summary. Use all available records accurately, explain implications, distinguish facts from estimates, identify gaps, and conclude with prioritized practical actions. Never invent data.',context,language}});
    if(error||!data?.answer)throw error||new Error('The business review service returned no report.');
    osRenderInsight(title,data.answer);
    if(data.complete===false){const note=language==='rw'?'Iri suzuma rishobora kuba rituzuye. Ongera ugerageze.':language==='fr'?'Cette analyse peut être incomplète. Relancez la génération.':'This review may be incomplete. Please regenerate it.';box.insertAdjacentHTML('beforeend','<p class="sub" role="status">'+esc(note)+'</p>')}
    await sheriQueueMemory('insight',data.answer.slice(0,1800));
  }catch(err){
    console.error('[AI Business Insight]',err);osRenderInsight(title,osLocalBusinessReview(context,language));
    const note=language==='rw'?'Isesengura rya AI ryo kuri internet ntiryabonetse. Ibyavuzwe bishingiye ku makuru abitswe.':language==='fr'?'L’analyse IA en ligne est indisponible. Le rapport repose sur les données enregistrées.':'The online AI review is unavailable. This review uses recorded business data only.';
    box.insertAdjacentHTML('beforeend','<p class="sub" role="status">'+esc(note)+'</p>');
  }
}


// ── V14.1 Accounting engine: simple QuickBooks-style double entry ─────────
const ACC_DEFAULT_ACCOUNTS=[
  ['1000','Cash on hand','asset','debit'],['1010','Bank accounts','asset','debit'],['1020','Mobile money','asset','debit'],['1100','Accounts receivable','asset','debit'],['1200','Inventory','asset','debit'],
  ['2000','Accounts payable','liability','credit'],['2050','Accrued expenses payable','liability','credit'],['2100','Tax payable','liability','credit'],['2110','Input tax receivable','asset','debit'],['2200','Other liabilities','liability','credit'],
  ['3000','Owner equity','equity','credit'],['3100','Owner drawings','equity','debit'],['4000','Sales revenue','income','credit'],['4050','Sales returns & discounts','income','debit'],['4100','Other income','income','credit'],
  ['5000','Cost of goods sold','cogs','debit'],['6000','Operating expenses','expense','debit'],['6100','Tax expense','expense','debit'],['6200','Service & professional fees','expense','debit']
];
function accToday(){return new Date().toISOString().slice(0,10)}
function accAccount(id){return (state.accounts||[]).find(a=>a.id===id)}
function accAccountCode(code){return (state.accounts||[]).find(a=>a.code===code)}
function accLinesForEntry(id){return (state.journalLines||[]).filter(x=>x.journal_entry_id===id)}
function accBalance(accountId){
  let n=0;
  const entries=new Map((state.journalEntries||[]).map(e=>[e.id,e]));
  const activeReversals=new Set((state.journalEntries||[])
    .filter(e=>!e.voided&&['sale_void','sale_cogs_void','accounting_correction','expense_delete','cash_entry_delete','purchase_void'].includes(e.source_type))
    .map(e=>e.source_id));
  for(const line of state.journalLines||[]){
    if(line.account_id!==accountId)continue;
    const entry=entries.get(line.journal_entry_id);
    if(!entry)continue;
    const hasReversal=activeReversals.has(entry.id)||
      (['sale','sale_cogs','purchase'].includes(entry.source_type)&&activeReversals.has(entry.source_id));
    if(entry.voided&&!hasReversal)continue;
    n+=Number(line.debit||0)-Number(line.credit||0);
  }
  return n;
}
function accBalanceAsOf(accountId,throughDate){
  if(!accountId||!/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(String(throughDate||'')))throw new Error('A valid account and reconciliation date are required.');
  const entries=new Map((state.journalEntries||[]).map(e=>[e.id,e]));
  const dateOf=e=>String(e.entry_date||e.created_at||'').slice(0,10);
  const reversals=new Set((state.journalEntries||[]).filter(e=>!e.voided&&dateOf(e)<=throughDate&&['sale_void','sale_cogs_void','accounting_correction','purchase_void','expense_delete','payment_void','cash_entry_delete'].includes(e.source_type)).map(e=>e.source_id));
  let balance=0;
  for(const line of state.journalLines||[]){
    if(line.account_id!==accountId)continue;
    const entry=entries.get(line.journal_entry_id);if(!entry||dateOf(entry)>throughDate)continue;
    const reversed=reversals.has(entry.id)||(['sale','sale_cogs','purchase'].includes(entry.source_type)&&reversals.has(entry.source_id));
    if(entry.voided&&!reversed)continue;
    balance+=Number(line.debit||0)-Number(line.credit||0);
  }
  return balance;
}

function accNormalAmount(a){const b=accBalance(a.id),defaultSide=['liability','equity','income'].includes(a.type)?'credit':'debit',normalSide=String(a.normal_balance||defaultSide).toLowerCase();return normalSide==='credit'?-b:b}
function accPeriodLocked(date){const lock=state.accountingSettings?.locked_through;return !!(lock&&date&&date<=lock)}
async function accUpsert(table,record){
  const clean={...record,merchant_id:state.merchant.id,created_by:record.created_by||session?.user?.id||null,created_by_name:record.created_by_name||sheriCurrentActor()};
  await sheriPut(table,clean.id||clean.merchant_id,{merchant_id:state.merchant.id,record:clean});
  state[({chart_of_accounts:'accounts',journal_entries:'journalEntries',journal_lines:'journalLines',invoices:'invoices',bills:'bills',payments:'payments',bank_accounts:'bankAccounts',tax_rates:'taxRates',recurring_transactions:'recurringTransactions'}[table]||table)]?.push(clean);
  await sheriQueue({type:'accounting_upsert',table,record:clean});
}
async function accUpdate(table,record,collection){
  await sheriPut(table,record.id,{merchant_id:state.merchant.id,record:{...record}}); await sheriQueue({type:'accounting_upsert',table,record:{...record}});
}
async function accEnsureBase(){
  if(!state.merchant)return;
  if(!Array.isArray(state.accounts))state.accounts=[];
  const canUseServerSetup=['create_sale','manage_expenses','manage_inventory','manage_finance','view_financial_reports'].some(sheriCan);
  if(navigator.onLine&&canUseServerSetup){
    // Always refresh authoritative account IDs before creating journal lines.
    // A stale/partial IndexedDB snapshot must never cause the client to invent
    // a UUID for an account that already exists under the merchant's chart.
    const {data,error}=await sb.rpc('shericeri_ensure_operational_accounts',{p_merchant_id:state.merchant.id});
    if(error)throw error;
    const serverAccounts=Array.isArray(data?.accounts)?data.accounts:[];
    const missing=ACC_DEFAULT_ACCOUNTS.filter(([code])=>!serverAccounts.some(a=>a.code===code&&a.active));
    if(missing.length)throw new Error('The server chart of accounts is incomplete ('+missing.map(x=>x[0]).join(', ')+'). No journal entry was created.');
    state.accounts=serverAccounts;
    await sheriSaveAccountingSnapshot();
  }else{
    // Offline-first provisioning: an owner may create the standard chart locally
    // when a new business has never connected. Server sync resolves accounts by
    // the stable merchant + account-code key and remaps locally generated IDs.
    // Staff without finance-management permission must use the owner's cached chart.
    const duplicates=ACC_DEFAULT_ACCOUNTS.filter(([code])=>state.accounts.filter(a=>String(a.code)===code).length>1);
    if(duplicates.length)throw new Error('Duplicate local chart accounts need review: '+duplicates.map(x=>x[0]).join(', ')+'. No accounting entry was created.');
    const missing=ACC_DEFAULT_ACCOUNTS.filter(([code])=>!state.accounts.some(a=>String(a.code)===code));
    if(missing.length&&!sheriCan('manage_finance'))throw new Error('The standard chart of accounts is not cached. Ask the business owner to open accounting online once or restore the business backup.');
    for(const [code,name,type,normal_balance] of missing){
      const account={id:sheriUuid(),merchant_id:state.merchant.id,code,name,type,normal_balance,active:true,created_at:sheriNow(),created_by:session?.user?.id||null,created_by_name:sheriCurrentActor()};
      await accUpsert('chart_of_accounts',account);
    }
    const inactive=ACC_DEFAULT_ACCOUNTS.filter(([code])=>state.accounts.some(a=>String(a.code)===code&&a.active===false));
    if(inactive.length)throw new Error('Required accounting accounts are inactive and need owner review: '+inactive.map(x=>x[0]).join(', ')+'. No accounting entry was created.');
    const stillMissing=ACC_DEFAULT_ACCOUNTS.filter(([code])=>!state.accounts.some(a=>String(a.code)===code&&a.active!==false));
    if(stillMissing.length)throw new Error('The local chart of accounts could not be completed: '+stillMissing.map(x=>x[0]).join(', ')+'.');
  }
  if(sheriCan('manage_team')&&sheriCan('manage_finance')){
    const now=sheriNow();
    if(!state.accountingSettings){state.accountingSettings={id:sheriUuid(),merchant_id:state.merchant.id,locked_through:null,created_at:now,updated_at:now};await sheriPut('accountingSettings','settings',{merchant_id:state.merchant.id,record:{...state.accountingSettings}});await sheriQueue({type:'accounting_settings_upsert',record:state.accountingSettings})}
  }
  await sheriSaveAccountingSnapshot();
}
async function accEnsureOperationalLedger({approved=false}={}){
  // Historical journal repair is opt-in. It requires an authoritative server
  // snapshot and explicit owner/finance-manager confirmation from the UI.
  if(!approved||!state.merchant||!navigator.onLine||!accServerSnapshotAuthoritative||
     !sheriCan('manage_finance')||!sheriCan('view_financial_reports'))return {repairedLines:0,blocked:0};
  await accEnsureBase();
  let repairedLines=0,blocked=0;
  const safePost=async payload=>{
    const before=state.journalLines.length;
    try{await accPostEntry(payload);repairedLines+=Math.max(0,state.journalLines.length-before)}
    catch(e){blocked++;console.warn('[Shericeri ledger repair] entry left unchanged for review',payload.sourceType,payload.sourceId,e)}
  };
  // Voided sales are retained for history but must never be re-posted as revenue/COGS.
  for(const s of (state.sales||[]).filter(x=>!x.voided)){
    const cash=accAccountCode('1000'),sales=accAccountCode('4000'),inv=accAccountCode('1200'),cogs=accAccountCode('5000');
    const total=Number(s.qty||0)*Number(s.price||0), cost=Number(s.qty||0)*Number(s.cost||0), date=String(s.created_at||s.sold_at||s.date||sheriNow()).slice(0,10);
    if(total>0&&cash&&sales)await safePost({date,description:'Sale '+(s.product_name_snapshot||''),sourceType:'sale',sourceId:s.id,lines:[{accountId:cash.id,debit:total},{accountId:sales.id,credit:total}]});
    if(s.stock_applied&&cost>0&&inv&&cogs)await safePost({date,description:'COGS '+(s.product_name_snapshot||''),sourceType:'sale_cogs',sourceId:s.id,lines:[{accountId:cogs.id,debit:cost},{accountId:inv.id,credit:cost}]});
  }
  for(const e of (state.expenses||[]).filter(x=>!x.deleted)){
    const ex=accAccountCode('6000'),payable=accAccountCode('2050'),cash=accAccountCode('1000'),amount=Number(e.amount||0),date=String(e.created_at||e.date||sheriNow()).slice(0,10);
    const hasLinkedPayments=(state.payments||[]).some(p=>p.source_type==='expense'&&p.source_id===e.id&&p.direction==='payment');
    const credit=String(e.payment_status||'paid')==='paid'&&!hasLinkedPayments?cash:payable;
    if(amount>0&&ex&&credit)await safePost({date,description:'Expense '+(e.description||''),sourceType:'expense',sourceId:e.id,lines:[{accountId:ex.id,debit:amount},{accountId:credit.id,credit:amount}]});
  }
  for(const p of (state.payments||[]).filter(x=>x.source_type==='expense'&&x.direction==='payment')){
    const payable=accAccountCode('2050'),amount=Number(p.amount||0),date=String(p.payment_date||p.created_at||sheriNow()).slice(0,10);
    if(amount>0&&payable&&p.account_id)await safePost({date,description:'Expense payment',sourceType:'payment',sourceId:p.id,lines:[{accountId:payable.id,debit:amount},{accountId:p.account_id,credit:amount}]});
  }
  for(const p of (state.purchases||[]).filter(x=>x.status!=='ordered'&&!x.voided_at)){
    const inv=accAccountCode('1200'),ap=accAccountCode('2000'),total=Number(p.total||Number(p.qty||0)*Number(p.unit_cost||p.cost||0)),date=String(p.purchased_at||p.created_at||sheriNow()).slice(0,10);
    if(total>0&&inv&&ap)await safePost({date,description:'Purchase '+(p.product_name_snapshot||''),sourceType:'purchase',sourceId:p.id,lines:[{accountId:inv.id,debit:total},{accountId:ap.id,credit:total}]});
  }
  await sheriSaveAccountingSnapshot();
  return {repairedLines,blocked};
}
function accShowRepairConfirmation(message){
  return new Promise(resolve=>{
    document.getElementById('accRepairDialog')?.remove();
    if(!document.getElementById('accRepairDialogStyle')){
      const style=document.createElement('style');style.id='accRepairDialogStyle';
      style.textContent=`
        #accRepairDialog{position:fixed;inset:0;z-index:1000000;display:grid;place-items:center;box-sizing:border-box;padding:18px;background:rgba(8,12,28,.68);overscroll-behavior:contain}
        #accRepairDialog *{box-sizing:border-box}
        #accRepairDialog .acc-repair-panel{width:min(760px,100%);max-height:min(86dvh,820px);display:flex;flex-direction:column;gap:12px;overflow:hidden;background:#fff;color:#172033;border:2px solid #F7EB5B;border-radius:16px;box-shadow:0 22px 70px rgba(0,0,0,.38);padding:clamp(14px,3vw,24px)}
        #accRepairDialog .acc-repair-heading{display:flex;align-items:flex-start;justify-content:space-between;gap:12px}
        #accRepairDialog .acc-repair-heading h2{margin:0;font-size:1.2rem;line-height:1.3}
        #accRepairDialog .acc-repair-summary{margin:0;color:#475569;font-size:.92rem;line-height:1.45}
        #accRepairDialog .acc-repair-details{display:block;width:100%;min-height:150px;max-height:48dvh;overflow:auto;resize:vertical;margin:0;padding:12px;border:1px solid #cbd5e1;border-radius:10px;background:#f8fafc;color:#0f172a;font:12px/1.5 ui-monospace,SFMono-Regular,Consolas,monospace;white-space:pre-wrap;overflow-wrap:anywhere;user-select:text;-webkit-user-select:text}
        #accRepairDialog .acc-repair-status{min-height:18px;margin:0;color:#475569;font-size:.82rem}
        #accRepairDialog .acc-repair-actions{display:flex;justify-content:flex-end;flex-wrap:wrap;gap:9px}
        #accRepairDialog .acc-repair-actions button{min-height:42px;padding:9px 15px;border:1px solid #cbd5e1;border-radius:9px;font:600 14px/1.2 system-ui,sans-serif;cursor:pointer}
        #accRepairDialog .acc-repair-copy{margin-right:auto;background:#010080;color:#F7EB5B;border-color:#010080!important}
        #accRepairDialog .acc-repair-cancel{background:#fff;color:#172033}
        #accRepairDialog .acc-repair-confirm{background:#F7EB5B;color:#010080;border-color:#010080!important}
        #accRepairDialog button:focus-visible,#accRepairDialog .acc-repair-details:focus-visible{outline:3px solid #2563eb;outline-offset:2px}
        @media(max-width:520px){#accRepairDialog{padding:10px}#accRepairDialog .acc-repair-panel{max-height:92dvh;border-radius:12px}#accRepairDialog .acc-repair-actions{display:grid;grid-template-columns:1fr 1fr}#accRepairDialog .acc-repair-copy{grid-column:1/-1;margin:0}#accRepairDialog .acc-repair-details{max-height:48dvh}}
      `;
      document.head.appendChild(style);
    }
    const t={
      title:sheriLocalized('Review ledger repair','Vérifier la correction du grand livre','Genzura ikosorwa ry’ibaruramari'),
      summary:sheriLocalized('Copy the complete diagnostic below and paste it into ChatGPT if you want me to inspect it before approving. No changes are made until you confirm.','Copiez le diagnostic complet ci-dessous et collez-le dans ChatGPT pour vérification avant approbation. Aucune modification ne sera effectuée avant votre confirmation.','Koporora amakuru yose ari hepfo uyashyire muri ChatGPT kugira ngo nyasuzume mbere yo kwemeza. Nta gihinduka mbere yo kwemeza.'),
      copy:sheriLocalized('Copy diagnostic','Copier le diagnostic','Koporora amakuru'),
      cancel:sheriLocalized('Cancel','Annuler','Hagarika'),
      confirm:sheriLocalized('Confirm repair','Confirmer la correction','Emeza ikosora'),
      copied:sheriLocalized('Diagnostic copied. Paste it into the chat.','Diagnostic copié. Collez-le dans la conversation.','Amakuru yakoporowe. Yashyire mu kiganiro.'),
      failed:sheriLocalized('Copy was unavailable. Select the text above and copy it.','Copie indisponible. Sélectionnez le texte ci-dessus et copiez-le.','Koporora ntibyashobotse. Hitamo inyandiko iri hejuru uyikoporore.')
    };
    const overlay=document.createElement('div');overlay.id='accRepairDialog';
    const panel=document.createElement('section');panel.className='acc-repair-panel';panel.setAttribute('role','dialog');panel.setAttribute('aria-modal','true');panel.setAttribute('aria-labelledby','accRepairDialogTitle');
    panel.innerHTML='<div class="acc-repair-heading"><h2 id="accRepairDialogTitle"></h2></div><p class="acc-repair-summary"></p><pre class="acc-repair-details" tabindex="0"></pre><p class="acc-repair-status" aria-live="polite"></p><div class="acc-repair-actions"><button type="button" class="acc-repair-copy"></button><button type="button" class="acc-repair-cancel"></button><button type="button" class="acc-repair-confirm"></button></div>';
    panel.querySelector('h2').textContent=t.title;panel.querySelector('.acc-repair-summary').textContent=t.summary;panel.querySelector('.acc-repair-details').textContent=message;
    panel.querySelector('.acc-repair-copy').textContent=t.copy;panel.querySelector('.acc-repair-cancel').textContent=t.cancel;panel.querySelector('.acc-repair-confirm').textContent=t.confirm;
    overlay.appendChild(panel);document.body.appendChild(overlay);
    let settled=false;const finish=value=>{if(settled)return;settled=true;document.removeEventListener('keydown',onKey);overlay.remove();resolve(value)};
    const onKey=e=>{if(e.key==='Escape'){e.preventDefault();finish(false)}};
    document.addEventListener('keydown',onKey);
    overlay.addEventListener('click',e=>{if(e.target===overlay)finish(false)});
    panel.querySelector('.acc-repair-cancel').addEventListener('click',()=>finish(false));
    panel.querySelector('.acc-repair-confirm').addEventListener('click',()=>finish(true));
    panel.querySelector('.acc-repair-copy').addEventListener('click',async()=>{
      const status=panel.querySelector('.acc-repair-status');
      try{
        if(navigator.clipboard?.writeText)await navigator.clipboard.writeText(message);
        else{const area=document.createElement('textarea');area.value=message;area.style.position='fixed';area.style.opacity='0';document.body.appendChild(area);area.select();const ok=document.execCommand('copy');area.remove();if(!ok)throw new Error('Clipboard unavailable');}
        status.textContent=t.copied;
      }catch(_){status.textContent=t.failed;const details=panel.querySelector('.acc-repair-details');details.focus();const range=document.createRange();range.selectNodeContents(details);const selection=window.getSelection();selection?.removeAllRanges();selection?.addRange(range);}
    });
    panel.querySelector('.acc-repair-details').focus();
  });
}
async function accReconcileOperationalLedger(){
  if(!sheriCan('manage_finance')||!sheriCan('view_financial_reports'))return sheriToast('Only an authorized finance manager or owner can repair the ledger.','error');
  if(!accServerSnapshotAuthoritative)return sheriToast('Refresh the server data before repairing the ledger.','warning');
  const integrity=accLedgerIntegrity();
  if(!integrity.invalidCount)return sheriToast('The ledger is already balanced.');
  const accountNames=new Map((state.accounts||[]).map(a=>[a.id,(a.code||'?')+' '+(a.name||'')]));
  const diagnostic=[
    'AIBOS LEDGER REPAIR REVIEW',
    'Generated: '+new Date().toISOString(),
    'Business: '+(state.merchant?.name||'Unknown'),
    'Flagged entries: '+integrity.invalidCount,
    'Repair policy: add only missing lines matching active source records; conflicting or locked entries remain unchanged.',
    '',
    ...integrity.invalid.map((x,i)=>{
      const lines=accLinesForEntry(x.entry.id);
      return [
        (i+1)+'. '+(x.entry.description||x.entry.source_type||'Journal entry'),
        '   Entry ID: '+(x.entry.id||'not created'),
        '   Source: '+(x.entry.source_type||'unknown')+' / '+(x.entry.source_id||'unknown'),
        '   Date: '+(x.entry.entry_date||'unknown'),
        '   Finding: '+(x.reason||'Review required'),
        '   Existing lines: '+(x.count||0)+' | Debits: '+money(x.debit||0)+' | Credits: '+money(x.credit||0)+' | Difference: '+money(x.difference||0),
        '   Line detail: '+(lines.length?lines.map(l=>(accountNames.get(l.account_id)||l.account_id)+' [Dr '+money(l.debit||0)+' / Cr '+money(l.credit||0)+']').join('; '):'No journal lines found')
      ].join('\n');
    }),
    '',
    'No repair has been applied. Review and approve explicitly.'
  ].join('\n');
  const promptText='The ledger audit found '+integrity.invalidCount+' item(s) requiring review. Inspect or copy the full diagnostic before approving. The repair will add only missing lines matching active source records; conflicting or locked entries will remain unchanged.\n\n'+diagnostic;
  if(!await accShowRepairConfirmation(promptText))return;
  const button=document.getElementById('accReconcileButton');if(button){button.disabled=true;button.textContent=sheriPendingText('Repairing ledger…');}
  try{
    const result=await sheriWithSyncBatch(()=>accEnsureOperationalLedger({approved:true}));
    await sheriSyncOutbox();
    await loadAll(true);render();
    const pending=await sheriQueueCount();
    if(result?.blocked)sheriToast(result.repairedLines+' ledger line(s) queued; '+result.blocked+' conflicting/locked entry(s) need manual review.','warning');
    else if(pending)sheriToast(result?.repairedLines+' ledger line(s) queued; synchronization is still pending.','warning');
    else sheriToast(result?.repairedLines+' missing ledger line(s) repaired and synchronized.');
  }catch(e){sheriToast(sheriLocalizedErrorMessage(e,'Ledger repair could not be completed. No further changes were made.','La réparation du grand livre n’a pas pu être effectuée. Aucune autre modification n’a été faite.','Gusana ibitabo by’ibaruramari ntibyashobotse. Nta zindi mpinduka zakozwe.','Urekebishaji wa leja haukuweza kukamilika. Hakuna mabadiliko mengine yaliyofanywa.'),'error');}
  finally{if(button){button.disabled=false;button.textContent=sheriPendingText('Review and repair ledger');}}
}
async function accPostEntry({date,description,sourceType,sourceId,lines}){
  if(!state.merchant)throw new Error('Business not loaded');
  if(accPeriodLocked(date))throw new Error('This date is inside a locked accounting period. Unlock the period before editing it.');
  if(!Array.isArray(lines)||lines.length<2)throw new Error('Accounting entry needs at least two ledger lines.');
  for(const x of lines){const d=Number(x.debit||0),c=Number(x.credit||0);if(!x.accountId||!Number.isFinite(d)||!Number.isFinite(c)||d<0||c<0||((d===0)===(c===0))||(!d&&!c))throw new Error('Invalid debit/credit line. No ledger entry was saved.');if(!accAccount(x.accountId))throw new Error('Ledger account is missing. No ledger entry was saved.');}
  const debit=lines.reduce((s,x)=>s+Number(x.debit||0),0),credit=lines.reduce((s,x)=>s+Number(x.credit||0),0);
  if(!Number.isFinite(debit)||!Number.isFinite(credit)||Math.abs(debit-credit)>0.005||debit<=0)throw new Error('Accounting entry is not balanced. No ledger entry was saved.');
  const existingEntry=sourceType&&sourceId?(state.journalEntries||[]).find(x=>x.source_type===sourceType&&x.source_id===sourceId&&!x.voided):null;
  const now=sheriNow(),entry=existingEntry||{id:sheriUuid(),merchant_id:state.merchant.id,entry_date:date||accToday(),description,source_type:sourceType||null,source_id:sourceId||null,created_at:now,created_by:session?.user?.id||null,created_by_name:sheriCurrentActor(),voided:false};
  const existingLines=existingEntry?(state.journalLines||[]).filter(x=>x.journal_entry_id===entry.id):[];
  const used=new Set(),syncLines=[],missing=[];
  for(const x of lines){
    const match=existingLines.find(l=>!used.has(l.id)&&l.account_id===x.accountId&&
      Math.abs(Number(l.debit||0)-Number(x.debit||0))<=0.005&&
      Math.abs(Number(l.credit||0)-Number(x.credit||0))<=0.005);
    if(match){used.add(match.id);syncLines.push(match);continue;}
    const line={id:sheriUuid(),merchant_id:state.merchant.id,journal_entry_id:entry.id,account_id:x.accountId,
      debit:Number(x.debit||0),credit:Number(x.credit||0),memo:x.memo||null,created_at:now,created_by:session?.user?.id||null,created_by_name:sheriCurrentActor()};
    missing.push(line);syncLines.push(line);
  }
  const unexpected=existingLines.filter(l=>!used.has(l.id));
  if(unexpected.length)throw new Error('Existing journal lines conflict with the source transaction. No automatic change was made; review this entry manually.');
  if(existingEntry&&!missing.length){
    const existingDebit=existingLines.reduce((s,x)=>s+Number(x.debit||0),0);
    const existingCredit=existingLines.reduce((s,x)=>s+Number(x.credit||0),0);
    if(existingLines.length>=2&&Math.abs(existingDebit-existingCredit)<=0.005)return existingEntry;
    throw new Error('Existing journal entry is incomplete. No safe repair could be identified.');
  }
  if(!existingEntry){state.journalEntries.push(entry);await sheriPut('journalEntries',entry.id,{merchant_id:state.merchant.id,record:{...entry}});}
  for(const line of missing){state.journalLines.push(line);await sheriPut('journalLines',line.id,{merchant_id:state.merchant.id,record:{...line}});}
  // Send the full expected line set. The server RPC skips existing line IDs
  // and inserts only missing ones, so a one-sided historical entry is repaired
  // without duplicating its already-posted side.
  await sheriQueue({type:'accounting_journal_batch',entry,lines:syncLines});
  await sheriSaveAccountingSnapshot();
  return entry;
}
async function accAudit(action,entityType,entityId,details){
  const actorName=sheriCurrentActor();const row={id:sheriUuid(),merchant_id:state.merchant.id,actor_user_id:session?.user?.id||null,action,entity_type:entityType,entity_id:entityId||null,reason:details?.reason||null,details:{actor_name:actorName,...(details||{})},created_at:sheriNow()};state.auditLog.unshift(row);
  await sheriPut('auditLog',row.id,{merchant_id:state.merchant.id,record:{...row}});await sheriQueue({type:'accounting_upsert',table:'audit_log',record:row});
}
function accInvoiceTotal(i){return Number(i.total||0)}
function accBillTotal(b){return Number(b.total||0)}
function accInvoicePaid(i){return (state.payments||[]).filter(p=>p.source_type==='invoice'&&p.source_id===i.id&&p.direction==='receipt').reduce((s,p)=>s+Number(p.amount||0),0)}
function accBillPaid(b){const billPayments=(state.payments||[]).filter(p=>p.source_type==='bill'&&p.source_id===b.id&&p.direction==='payment').reduce((sum,p)=>sum+Number(p.amount||0),0),purchase=b.purchase_id?(state.purchases||[]).find(p=>p.id===b.purchase_id):null,purchasePayments=purchase?(state.payments||[]).filter(p=>p.source_type==='purchase'&&p.source_id===purchase.id&&p.direction==='payment').reduce((sum,p)=>sum+Number(p.amount||0),0):0;return billPayments+purchasePayments}
function accPurchaseLinkedBill(p){return (state.bills||[]).find(b=>b.purchase_id===p.id)||null}
function accPurchasePaid(p){const bill=accPurchaseLinkedBill(p);return bill?accBillPaid(bill):(state.payments||[]).filter(x=>x.source_type==='purchase'&&x.source_id===p.id&&x.direction==='payment').reduce((sum,x)=>sum+Number(x.amount||0),0)}
function accPurchaseOutstanding(p){return p.voided_at?0:Math.max(0,Number(p.total||0)-accPurchasePaid(p))}
function accPurchaseStatus(p){const paid=accPurchasePaid(p),total=Number(p.total||0);return paid<=0.005?'unpaid':paid+0.005>=total?'paid':'part-paid'}
function accExpensePaid(e){
  const paid=(state.payments||[]).filter(p=>p.source_type==='expense'&&p.source_id===e.id&&p.direction==='payment').reduce((s,p)=>s+Number(p.amount||0),0);
  if(paid>0)return Math.min(Number(e.amount||0),paid);
  if(e.payment_status==='paid')return Number(e.amount||0);
  const entry=(state.journalEntries||[]).find(x=>x.source_type==='expense'&&x.source_id===e.id&&!x.voided);
  if(entry){
    const cashIds=new Set((state.accounts||[]).filter(a=>['1000','1010','1020'].includes(String(a.code))).map(a=>a.id));
    if(accLinesForEntry(entry.id).some(line=>cashIds.has(line.account_id)&&Number(line.credit||0)>0))return Number(e.amount||0);
  }
  return 0;
}
function accExpenseOutstanding(e){return Math.max(0,Number(e.amount||0)-accExpensePaid(e))}
function accExpenseStatus(e){const paid=accExpensePaid(e),amount=Number(e.amount||0);return paid<=0.005?'unpaid':paid+0.005>=amount?'paid':'part-paid'}
function accInvoiceStatus(i){const p=accInvoicePaid(i);return p<=0?'open':p+0.005>=i.total?'paid':'partial'}
function accBillStatus(b){const p=accBillPaid(b);return p<=0?'open':p+0.005>=b.total?'paid':'partial'}
function accTax(tid){return (state.taxRates||[]).find(t=>t.id===tid)||{rate:0}}
function accCustomer(id){return state.customers.find(c=>c.id===id)}
function accSupplier(id){return state.suppliers.find(c=>c.id===id)}
async function accCreateInvoice(){
  await accEnsureBase();const customerId=document.getElementById('accInvoiceCustomer').value||null,date=document.getElementById('accInvoiceDate').value||accToday(),due=document.getElementById('accInvoiceDue').value||date,desc=document.getElementById('accInvoiceDesc').value.trim(),qty=Number(document.getElementById('accInvoiceQty').value),price=Number(document.getElementById('accInvoicePrice').value),tax=accTax(document.getElementById('accInvoiceTax').value);if(!desc||qty<=0||price<=0)return alert('Complete the invoice line with a positive price.');if(due<date)return alert('Due date cannot be before the invoice date.');if(accPeriodLocked(date))return alert('This invoice date is inside a locked accounting period.');const gross=qty*price,discount=Math.min(Math.max(0,Number(document.getElementById('accInvoiceDiscount').value)||0),gross),subtotal=gross-discount,taxAmount=subtotal*(Number(tax.rate||0)/100),total=subtotal+taxAmount,id=sheriUuid(),now=sheriNow();if(customerId){const c=accCustomer(customerId),limit=Number(c?.credit_limit||0),outstanding=(state.invoices||[]).filter(x=>x.customer_id===customerId&&accInvoiceStatus(x)!=='paid').reduce((sum,x)=>sum+(x.total-accInvoicePaid(x)),0);if(limit>0&&outstanding+total>limit&&!confirm('This invoice will exceed the customer credit limit of '+money(limit)+'. Continue?'))return;}const inv={id,merchant_id:state.merchant.id,created_by:session?.user?.id||null,created_by_name:sheriCurrentActor(),invoice_number:'INV-'+new Date().getFullYear()+'-'+String((state.invoices||[]).length+1).padStart(4,'0'),customer_id:customerId,issue_date:date,due_date:due,subtotal,tax_amount:taxAmount,total,status:'open',notes:document.getElementById('accInvoiceNotes').value.trim()||null,items:[{description,qty,unit_price:price,tax_rate:Number(tax.rate||0),discount}],created_at:now};state.invoices.push(inv);await sheriPut('invoices',id,{merchant_id:state.merchant.id,record:{...inv}});await sheriQueue({type:'accounting_upsert',table:'invoices',record:inv});const ar=accAccountCode('1100'),sales=accAccountCode('4000'),taxPay=accAccountCode('2100');await accPostEntry({date,description:'Invoice '+inv.invoice_number,sourceType:'invoice',sourceId:id,lines:[{accountId:ar.id,debit:total,memo:inv.invoice_number},{accountId:sales.id,credit:gross,memo:desc},...(discount?[{accountId:accAccountCode('4050').id,debit:discount,memo:'Sales discount'}]:[]),...(taxAmount?[{accountId:taxPay.id,credit:taxAmount,memo:'Output tax'}]:[])]});await accAudit('create','invoice',id,{total});document.getElementById('accInvoiceDesc').value='';document.getElementById('accInvoicePrice').value='';render();alert('Invoice created.');
}
function accBillPurchaseOptions(){
  const wrap=document.getElementById('accBillPurchaseWrap'),select=document.getElementById('accBillPurchase');if(!wrap||!select)return;
  const inventory=(document.getElementById('accBillType')?.value||'inventory')==='inventory';wrap.hidden=!inventory;if(!inventory){select.value='';return;}
  const supplierId=document.getElementById('accBillSupplier')?.value||'';
  const eligible=(state.purchases||[]).filter(p=>p.status==='received'&&!p.voided_at&&p.supplier_id&&p.supplier_id===supplierId&&!(state.bills||[]).some(b=>b.purchase_id===p.id));
  const current=select.value;select.innerHTML='<option value="">— No existing purchase / standalone bill —</option>'+eligible.map(p=>'<option value="'+p.id+'">'+esc(p.product_name_snapshot||'Purchase')+' · '+Number(p.qty||0)+' × '+money(p.unit_cost)+' · '+money(p.total)+'</option>').join('');
  if(eligible.some(p=>p.id===current))select.value=current;else if(current)select.value='';
}
function accBillPurchaseChanged(){
  const id=document.getElementById('accBillPurchase')?.value||'',p=(state.purchases||[]).find(x=>x.id===id);if(!p)return;
  const desc=document.getElementById('accBillDesc'),qty=document.getElementById('accBillQty'),cost=document.getElementById('accBillCost'),discount=document.getElementById('accBillDiscount');
  if(desc)desc.value=p.product_name_snapshot||'';if(qty)qty.value=Number(p.qty||1);if(cost)cost.value=Number(p.unit_cost||0);if(discount)discount.value='0';
  const tax=document.getElementById('accBillTax');if(tax)tax.value='';
}
function accBillTypeChanged(){
  const type=document.getElementById('accBillType')?.value||'inventory',wrap=document.getElementById('accBillOtherAccountWrap'),select=document.getElementById('accBillOtherAccount');
  if(wrap&&select){wrap.hidden=type!=='other_purchase';const eligible=(state.accounts||[]).filter(a=>a.active&&['asset','expense','cogs'].includes(a.type)&&a.code!=='2110').sort((a,b)=>String(a.code).localeCompare(String(b.code)));const current=select.value;select.innerHTML='<option value="">— Select debit account —</option>'+eligible.map(a=>'<option value="'+a.id+'">'+esc(a.code)+' — '+esc(a.name)+'</option>').join('');if(eligible.some(a=>a.id===current))select.value=current;}
  accBillPurchaseOptions();
}
async function accCreateBill(){
  let stage='starting',billAddedToState=false,billSavedLocally=false,billQueuedForSync=false;
  try{
    stage='refreshing chart of accounts';await accEnsureBase();
    stage='reading and validating bill form';
    const supplierId=document.getElementById('accBillSupplier').value||null,date=document.getElementById('accBillDate').value||accToday(),due=document.getElementById('accBillDue').value||date,desc=document.getElementById('accBillDesc').value.trim(),qty=Number(document.getElementById('accBillQty').value),cost=Number(document.getElementById('accBillCost').value),tax=accTax(document.getElementById('accBillTax').value),billType=document.getElementById('accBillType')?.value||'inventory',purchaseId=billType==='inventory'?(document.getElementById('accBillPurchase')?.value||null):null;
    if(!supplierId)return alert('Select the supplier for this bill.');
    if(!desc||!Number.isFinite(qty)||qty<=0||!Number.isFinite(cost)||cost<=0)return alert('Complete the bill line with a positive quantity and cost.');
    if(due<date)return alert('Due date cannot be before the bill date.');
    if(accPeriodLocked(date))return alert('This bill date is inside a locked accounting period.');
    const mappedAccountCode={inventory:'1200',operating_expense:'6000',service:'6200'}[billType];
    const debitAccount=billType==='other_purchase'?accAccount(document.getElementById('accBillOtherAccount')?.value):accAccountCode(mappedAccountCode);
    if(!debitAccount||!debitAccount.active||!['asset','expense','cogs'].includes(debitAccount.type)||debitAccount.code==='2110')return alert('Choose a valid active asset or expense account for this bill.');
    const ap=accAccountCode('2000'),taxInput=accAccountCode('2110');if(!ap||!taxInput)return alert('The accounts payable or input tax account is missing. Refresh the chart of accounts.');
    const gross=qty*cost,discount=Math.min(Math.max(0,Number(document.getElementById('accBillDiscount').value)||0),gross),subtotal=gross-discount,taxAmount=subtotal*(Number(tax.rate||0)/100),total=subtotal+taxAmount;
    if(!Number.isFinite(total)||total<=0)return alert('The bill total must be positive.');
    let linkedPurchase=null;
    if(purchaseId){linkedPurchase=(state.purchases||[]).find(p=>p.id===purchaseId&&p.status==='received');if(!linkedPurchase||linkedPurchase.status!=='received'||linkedPurchase.voided_at||linkedPurchase.supplier_id!==supplierId)return alert('The selected purchase does not belong to this supplier, is voided, or is not received.');if((state.bills||[]).some(b=>b.purchase_id===purchaseId))return alert('This purchase is already linked to another supplier bill.');const linkedQty=Number(linkedPurchase.qty||0),linkedCost=Number(linkedPurchase.unit_cost||0),linkedTotal=Number(linkedPurchase.total||linkedQty*linkedCost);if(discount>0.005||taxAmount>0.005||Math.abs(linkedQty-qty)>0.000001||Math.abs(linkedCost-cost)>0.000001||Math.abs(linkedTotal-total)>0.005)return alert('A linked bill must match the received purchase quantity, unit cost and total exactly. Tax or discount changes require a separate bill review.');}
    const id=sheriUuid(),now=sheriNow(),bill={id,merchant_id:state.merchant.id,created_by:session?.user?.id||null,created_by_name:sheriCurrentActor(),bill_number:'BILL-'+new Date().getFullYear()+'-'+String((state.bills||[]).length+1).padStart(4,'0'),supplier_id:supplierId,issue_date:date,due_date:due,subtotal,tax_amount:taxAmount,total,status:'open',bill_type:billType,debit_account_id:debitAccount.id,purchase_id:purchaseId,notes:document.getElementById('accBillNotes').value.trim()||null,items:[{description:desc,qty,unit_cost:cost,tax_rate:Number(tax.rate||0),discount}],created_at:now};
    stage='adding bill to in-memory state';state.bills.push(bill);billAddedToState=true;
    stage='saving bill to local storage';await sheriPut('bills',id,{merchant_id:state.merchant.id,record:{...bill}});billSavedLocally=true;
    stage='adding bill to sync queue';await sheriQueue({type:'accounting_upsert',table:'bills',record:bill});billQueuedForSync=true;
    if(!linkedPurchase){stage='posting the balanced accounting journal';await accPostEntry({date,description:'Bill '+bill.bill_number,sourceType:'bill',sourceId:id,lines:[{accountId:debitAccount.id,debit:subtotal,memo:desc},...(taxAmount?[{accountId:taxInput.id,debit:taxAmount,memo:'Input tax'}]:[]),{accountId:ap.id,credit:total,memo:bill.bill_number}]});}
    stage='writing the audit record';await accAudit('create','bill',id,{total,bill_type:billType,debit_account_id:debitAccount.id,purchase_id:purchaseId,linked_to_existing_purchase:!!linkedPurchase});
    stage='refreshing the bill register';document.getElementById('accBillDesc').value='';document.getElementById('accBillCost').value='';document.getElementById('accBillDiscount').value='0';if(document.getElementById('accBillPurchase'))document.getElementById('accBillPurchase').value='';render();alert(linkedPurchase?'Bill created and matched to the existing purchase. No duplicate inventory/payable journal was posted.':'Bill created.');
  }catch(error){const detail='[Create Bill stage: '+stage+'; added to app state: '+(billAddedToState?'yes':'no')+'; saved locally: '+(billSavedLocally?'yes':'no')+'; queued for sync: '+(billQueuedForSync?'yes':'no')+']';try{error.message=(error?.message||String(error))+' '+detail;}catch(_){}console.error('Create Bill diagnostic:',{stage,billAddedToState,billSavedLocally,billQueuedForSync,error});throw error;}
}
function accPaymentSourceOptions(){
  const type=document.getElementById('accPaymentType')?.value,sel=document.getElementById('accPaymentSource');if(!sel)return;
  const current=sel.value;let rows=[];
  if(type==='supplier_payment'){
    const bills=(state.bills||[]).filter(x=>accBillStatus(x)!=='paid').map(x=>({kind:'bill',id:x.id,name:x.bill_number,outstanding:Math.max(0,Number(x.total||0)-accBillPaid(x))}));
    const purchases=(state.purchases||[]).filter(x=>x.status==='received'&&!x.voided_at&&x.supplier_id&&!accPurchaseLinkedBill(x)&&accPurchaseOutstanding(x)>0.005).map(x=>({kind:'purchase',id:x.id,name:(x.product_name_snapshot||'Purchase')+' · '+String(x.purchased_at||x.created_at||'').slice(0,10),outstanding:accPurchaseOutstanding(x)}));
    rows=[...bills,...purchases];
  }else if(type==='customer_receipt')rows=(state.invoices||[]).filter(x=>accInvoiceStatus(x)!=='paid').map(x=>({kind:'invoice',id:x.id,name:x.invoice_number,outstanding:Math.max(0,Number(x.total||0)-accInvoicePaid(x))}));
  else if(type==='expense_payment')rows=(state.expenses||[]).filter(x=>!x.deleted&&accExpenseOutstanding(x)>0.005).map(x=>({kind:'expense',id:x.id,name:x.description,outstanding:accExpenseOutstanding(x)}));
  const label=type==='expense_payment'?'— Select an unpaid expense —':type==='supplier_payment'?'— Select a supplier bill or received purchase —':'— No linked document —';
  sel.innerHTML='<option value="">'+label+'</option>'+rows.map(x=>{const value=type==='supplier_payment'?x.kind+':'+x.id:x.id;return `<option value="${value}">${esc(x.name||'Document')} — outstanding ${money(x.outstanding)}</option>`;}).join('');
  if(rows.some(x=>(type==='supplier_payment'?x.kind+':'+x.id:x.id)===current))sel.value=current;
}
async function accRecordExpensePayment(expense,amount,accountId,date,reference=null){
  const payable=accAccountCode('2050'),cash=accAccount(accountId);
  if(!payable||!cash||cash.type!=='asset')throw new Error('A valid accrued-expense payable and cash/bank account are required.');
  if(amount<=0||amount>accExpenseOutstanding(expense)+0.005)throw new Error('Expense payment exceeds its outstanding balance.');
  const row={id:sheriUuid(),merchant_id:state.merchant.id,created_by:session?.user?.id||null,created_by_name:sheriCurrentActor(),direction:'payment',source_type:'expense',source_id:expense.id,account_id:accountId,amount,payment_date:date,reference:reference||null,created_at:sheriNow()};
  await accPostEntry({date,description:'Expense payment — '+(expense.description||''),sourceType:'payment',sourceId:row.id,lines:[{accountId:payable.id,debit:amount},{accountId:accountId,credit:amount}]});
  state.payments.push(row);await sheriPut('payments',row.id,{merchant_id:state.merchant.id,record:{...row}});await sheriQueue({type:'accounting_upsert',table:'payments',record:row});
  const paidAfter=accExpensePaid(expense);expense.payment_status=paidAfter+0.005>=Number(expense.amount||0)?'paid':'partial';
  await sheriPut('expenses',expense.id,{merchant_id:state.merchant.id,record:{...expense}});await sheriQueue({type:'expense_upsert',record:expense});
  return row;
}
async function accCreatePayment(){
  await accEnsureBase();
  const type=document.getElementById('accPaymentType').value,rawSource=document.getElementById('accPaymentSource').value||null,amount=Number(document.getElementById('accPaymentAmount').value),accountId=document.getElementById('accPaymentAccount').value,date=document.getElementById('accPaymentDate').value||accToday(),reference=document.getElementById('accPaymentRef').value.trim()||null;
  let sourceId=rawSource,sourceKind=null;if(type==='supplier_payment'&&rawSource){const parts=rawSource.split(':');sourceKind=parts.length>1?parts[0]:'bill';sourceId=parts.length>1?parts.slice(1).join(':'):rawSource;}
  if(amount<=0||!accountId)return alert('Enter an amount and choose a cash/bank account.');
  if(accPeriodLocked(date))return alert('This payment date is inside a locked accounting period.');
  if(type==='expense_payment'){
    if(!sourceId)return alert('Select the expense this payment is settling.');
    const expense=state.expenses.find(x=>x.id===sourceId&&!x.deleted);if(!expense)return alert('The selected expense could not be found.');
    const outstanding=accExpenseOutstanding(expense);if(amount>outstanding+0.005)return alert('Payment exceeds the outstanding expense balance of '+money(outstanding)+'.');
    const row=await accRecordExpensePayment(expense,amount,accountId,date,reference);await accAudit('create','payment',row.id,{amount,type,expense_id:expense.id});
    document.getElementById('accPaymentAmount').value='';document.getElementById('accPaymentRef').value='';render();alert('Expense payment recorded.');return;
  }
  let debitId,creditId,sourceType=null,description='';
  if(type==='supplier_payment'&&sourceId){
    const doc=sourceKind==='purchase'?(state.purchases||[]).find(x=>x.id===sourceId):(state.bills||[]).find(x=>x.id===sourceId);if(!doc)return alert('The selected supplier document could not be found.');
    const outstanding=sourceKind==='purchase'?accPurchaseOutstanding(doc):Math.max(0,Number(doc.total||0)-accBillPaid(doc));if(amount>outstanding+0.005)return alert('Payment exceeds the outstanding supplier balance of '+money(outstanding)+'.');sourceType=sourceKind||'bill';
  }else if(type==='customer_receipt'&&sourceId){
    const doc=(state.invoices||[]).find(x=>x.id===sourceId);if(doc&&amount>Math.max(0,Number(doc.total||0)-accInvoicePaid(doc))+0.005)return alert('Payment exceeds the outstanding balance of '+money(Math.max(0,Number(doc.total||0)-accInvoicePaid(doc)))+'.');sourceType='invoice';
  }
  if(type==='customer_receipt'){debitId=accountId;creditId=accAccountCode('1100')?.id;description='Customer receipt';}
  else if(type==='supplier_payment'){debitId=accAccountCode('2000')?.id;creditId=accountId;description='Supplier payment';}
  else if(type==='other_income'){debitId=accountId;creditId=accAccountCode('4100')?.id;description='Other income';}
  else{debitId=accAccountCode('6000')?.id;creditId=accountId;description='Other expense';}
  if(!debitId||!creditId)return alert('The required accounting account is missing. Refresh the chart of accounts.');
  const row={id:sheriUuid(),merchant_id:state.merchant.id,created_by:session?.user?.id||null,created_by_name:sheriCurrentActor(),direction:type==='customer_receipt'||type==='other_income'?'receipt':'payment',source_type:sourceType,source_id:sourceId,account_id:accountId,amount,payment_date:date,reference,created_at:sheriNow()};
  state.payments.push(row);await sheriPut('payments',row.id,{merchant_id:state.merchant.id,record:{...row}});await sheriQueue({type:'accounting_upsert',table:'payments',record:row});
  await accPostEntry({date,description,sourceType:'payment',sourceId:row.id,lines:[{accountId:debitId,debit:amount},{accountId:creditId,credit:amount}]});
  await accAudit('create','payment',row.id,{amount,type,source_type:sourceType,source_id:sourceId});document.getElementById('accPaymentAmount').value='';document.getElementById('accPaymentRef').value='';render();alert('Payment recorded.');
}
async function accCreateBankAccount(){await accEnsureBase();const name=document.getElementById('accBankName').value.trim(),type=document.getElementById('accBankType').value,opening=Number(document.getElementById('accBankOpening').value)||0;if(!name)return alert('Enter an account name.');const baseCode={cash:'1000',bank:'1010',mobile_money:'1020'}[type];let acct=accAccountCode(baseCode);if(acct&&state.bankAccounts.some(x=>x.account_id===acct.id)){let n=2;while(accAccountCode(baseCode+'-'+n))n++;acct={id:sheriUuid(),merchant_id:state.merchant.id,code:baseCode+'-'+n,name:name,type:'asset',normal_balance:'debit',balance_sheet_class:'current',active:true,created_at:sheriNow()};await accUpsert('chart_of_accounts',acct)}if(!acct)return alert('Could not create the ledger account for this cash/bank account.');const row={id:sheriUuid(),merchant_id:state.merchant.id,created_by:session?.user?.id||null,created_by_name:sheriCurrentActor(),name,type,opening_balance:opening,account_id:acct.id,current_balance:opening,last_reconciled_at:null,reconciled_balance:null,reconciled_difference:null,created_at:sheriNow()};state.bankAccounts.push(row);await sheriPut('bankAccounts',row.id,{merchant_id:state.merchant.id,record:{...row}});await sheriQueue({type:'accounting_upsert',table:'bank_accounts',record:row});if(opening>0){const eq=accAccountCode('3000');await accPostEntry({date:accToday(),description:'Opening balance — '+name,sourceType:'bank_opening',sourceId:row.id,lines:[{accountId:acct.id,debit:opening},{accountId:eq.id,credit:opening}]})}document.getElementById('accBankName').value='';document.getElementById('accBankOpening').value='0';render();}
async function accReconcileBank(id){
  const bank=state.bankAccounts.find(x=>x.id===id);if(!bank)return;
  const date=prompt('Reconciled through date (YYYY-MM-DD):',accToday());
  const parsedDate=date?new Date(date+'T00:00:00Z'):null;
  if(!date||!/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(date)||!parsedDate||Number.isNaN(parsedDate.getTime())||parsedDate.toISOString().slice(0,10)!==date)return alert('Use a valid date in YYYY-MM-DD format.');
  const account=accAccount(bank.account_id);if(!account||account.type!=='asset')return alert('This bank account is not linked to a valid asset ledger account.');
  let ledger;try{const raw=accBalanceAsOf(account.id,date),normalSide=String(account.normal_balance||(['liability','equity','income'].includes(account.type)?'credit':'debit')).toLowerCase();ledger=normalSide==='credit'?-raw:raw;}catch(error){return alert(error.message||'Could not calculate the ledger balance for that date.');}
  const entered=prompt('Statement closing balance as of '+date+':',String(ledger));
  if(entered===null||String(entered).trim()==='')return;
  const statement=Number(entered);if(!Number.isFinite(statement))return alert('Enter a valid numeric statement balance.');
  const difference=statement-ledger;
  bank.last_reconciled_at=date;bank.reconciled_balance=statement;bank.reconciled_ledger_balance=ledger;bank.reconciled_difference=difference;bank.reconciliation_status=Math.abs(difference)<=0.005?'reconciled':'difference';
  await accUpdate('bank_accounts',bank);
  await accAudit('reconcile','bank_account',bank.id,{statement,ledger,difference,through_date:date,status:bank.reconciliation_status});
  render();
  if(Math.abs(difference)>0.005)alert('Reconciliation saved with an outstanding difference of '+money(difference)+'. Review uncleared transactions; no ledger adjustment was posted.');
  else sheriToast('Bank reconciliation matched the ledger balance as of '+date+'.','success');
}
async function accCreateTaxRate(){const name=document.getElementById('accTaxName').value.trim(),rate=Number(document.getElementById('accTaxRate').value),type=document.getElementById('accTaxType').value;if(!name||!Number.isFinite(rate)||rate<0)return alert('Enter a valid tax name and non-negative rate.');const duplicate=(state.taxRates||[]).find(x=>x.active&&x.type===type&&String(x.name||'').trim().toLowerCase()===name.toLowerCase()&&Math.abs(Number(x.rate||0)-rate)<0.000001);if(duplicate)return alert('An active tax rate with this name, rate and type already exists.');const row={id:sheriUuid(),merchant_id:state.merchant.id,name,rate,type,active:true,created_at:sheriNow(),created_by:session?.user?.id||null,created_by_name:sheriCurrentActor()};state.taxRates.push(row);await sheriPut('taxRates',row.id,{merchant_id:state.merchant.id,record:{...row}});await sheriQueue({type:'accounting_upsert',table:'tax_rates',record:row});document.getElementById('accTaxName').value='';document.getElementById('accTaxRate').value='';render();}
async function accCreateRecurring(){const description=document.getElementById('accRecDesc').value.trim(),amount=Number(document.getElementById('accRecAmount').value),frequency=document.getElementById('accRecFreq').value,next_run=document.getElementById('accRecNext').value||accToday();if(!description||amount<=0)return alert('Enter recurring transaction details.');const row={id:sheriUuid(),merchant_id:state.merchant.id,description,amount,frequency,next_run,active:true,created_at:sheriNow(),created_by:session?.user?.id||null,created_by_name:sheriCurrentActor()};state.recurringTransactions.push(row);await sheriPut('recurringTransactions',row.id,{merchant_id:state.merchant.id,record:{...row}});await sheriQueue({type:'accounting_upsert',table:'recurring_transactions',record:row});render();}
function accNextDate(date,freq){const d=new Date(date+'T12:00:00');if(freq==='daily')d.setDate(d.getDate()+1);else if(freq==='weekly')d.setDate(d.getDate()+7);else d.setMonth(d.getMonth()+1);return sheriLocalDateKey(d)}
async function accRunDueRecurring(){const expense=accAccountCode('6000'),cash=accAccountCode('1000');for(const r of state.recurringTransactions.filter(x=>x.active&&x.next_run<=accToday())){await accPostEntry({date:r.next_run,description:r.description,sourceType:'recurring',sourceId:r.id+'-'+r.next_run,lines:[{accountId:expense.id,debit:r.amount},{accountId:cash.id,credit:r.amount}]});r.next_run=accNextDate(r.next_run,r.frequency);await accUpdate('recurring_transactions',r)}render();}
async function accPostOpeningBalance(){const accountId=document.getElementById('accOpeningAccount').value,amount=Number(document.getElementById('accOpeningAmount').value),side=document.getElementById('accOpeningSide').value,date=document.getElementById('accOpeningDate').value||accToday();if(!accountId||amount<=0)return alert('Enter an opening balance.');const equity=accAccountCode('3000');await accPostEntry({date,description:'Opening balance',sourceType:'opening_balance',sourceId:sheriUuid(),lines:[{accountId,debit:side==='debit'?amount:0,credit:side==='credit'?amount:0},{accountId:equity.id,debit:side==='credit'?amount:0,credit:side==='debit'?amount:0}]});document.getElementById('accOpeningAmount').value='';render();}
async function accSaveLockDate(){const date=document.getElementById('accLockDate').value||null;state.accountingSettings=state.accountingSettings||{id:sheriUuid(),merchant_id:state.merchant.id};state.accountingSettings.locked_through=date;state.accountingSettings.updated_at=sheriNow();await sheriPut('accountingSettings','settings',{merchant_id:state.merchant.id,record:{...state.accountingSettings}});await sheriQueue({type:'accounting_settings_upsert',record:{...state.accountingSettings}});render();}
async function accRebuildFromOperations(){if(!sheriCan('manage_finance'))return sheriToast('You do not have permission to rebuild accounting entries.','error');if(!confirm('Rebuild missing accounting entries from existing sales, purchases and expenses? Existing entries will be preserved; duplicates are skipped.'))return;await accEnsureBase();for(const s of (state.sales||[]).filter(x=>!x.voided)){const cash=accAccountCode('1000'),sales=accAccountCode('4000'),inv=accAccountCode('1200'),cogs=accAccountCode('5000'),total=s.qty*s.price,c=s.qty*(s.cost||0);await accPostEntry({date:String(s.created_at).slice(0,10),description:'Sale '+(s.product_name_snapshot||''),sourceType:'sale',sourceId:s.id,lines:[{accountId:cash.id,debit:total},{accountId:sales.id,credit:total}]});if(c>0)await accPostEntry({date:String(s.created_at).slice(0,10),description:'COGS '+(s.product_name_snapshot||''),sourceType:'sale_cogs',sourceId:s.id,lines:[{accountId:cogs.id,debit:c},{accountId:inv.id,credit:c}]})}for(const p of state.purchases.filter(x=>x.status!=='ordered'&&!x.voided_at)){const inv=accAccountCode('1200'),ap=accAccountCode('2000'),total=Number(p.total||p.qty*p.unit_cost);await accPostEntry({date:String(p.purchased_at||p.created_at).slice(0,10),description:'Purchase '+(p.product_name_snapshot||''),sourceType:'purchase',sourceId:p.id,lines:[{accountId:inv.id,debit:total},{accountId:ap.id,credit:total}]})}for(const e of state.expenses.filter(x=>!x.deleted)){const ex=accAccountCode('6000'),payable=accAccountCode('2050'),cash=accAccountCode('1000'),hasLinkedPayments=(state.payments||[]).some(p=>p.source_type==='expense'&&p.source_id===e.id&&p.direction==='payment'),credit=String(e.payment_status||'paid')==='paid'&&!hasLinkedPayments?cash:payable;await accPostEntry({date:String(e.created_at).slice(0,10),description:'Expense '+(e.description||''),sourceType:'expense',sourceId:e.id,lines:[{accountId:ex.id,debit:Number(e.amount||0)},{accountId:credit.id,credit:Number(e.amount||0)}]})}for(const p of (state.payments||[]).filter(x=>x.source_type==='expense'&&x.direction==='payment')){const payable=accAccountCode('2050');await accPostEntry({date:String(p.payment_date||p.created_at).slice(0,10),description:'Expense payment',sourceType:'payment',sourceId:p.id,lines:[{accountId:payable.id,debit:Number(p.amount||0)},{accountId:p.account_id,credit:Number(p.amount||0)}]})}alert('Accounting rebuild completed for records that did not already have ledger entries.');render();}

async function accValidateLedger(){let bad=0;for(const e of state.journalEntries.filter(x=>!x.voided)){const ls=accLinesForEntry(e.id),d=ls.reduce((s,x)=>s+Number(x.debit||0),0),c=ls.reduce((s,x)=>s+Number(x.credit||0),0);if(!ls.length||Math.abs(d-c)>0.005)bad++}const orphan=(state.journalLines||[]).filter(l=>!state.journalEntries.some(e=>e.id===l.journal_entry_id)).length;const msg=bad||orphan?`Ledger check found ${bad} unbalanced entries and ${orphan} orphan lines.`:'Ledger integrity check passed: every active journal entry is balanced and every journal line has a parent entry.';document.getElementById('accAccountingStatus').textContent=msg;alert(msg);return !bad&&!orphan;}

function accAdjustTypeChanged(){
  const stock=['stock_writeoff','stock_gain'].includes(document.getElementById('accAdjType')?.value),amount=document.getElementById('accAdjAmount'),account=document.getElementById('accAdjAccount');
  if(amount){amount.disabled=stock;amount.placeholder=stock?'Calculated from unit cost × quantity':'';const label=amount.parentElement?.querySelector('label');if(label)label.textContent=stock?'Value (calculated)':'Amount';}
  if(account){account.disabled=stock;const label=account.parentElement?.querySelector('label');if(label)label.textContent=stock?'Offset account (automatic)':'Cash / bank account';}
}
async function accCreateAdjustment(){
  await accEnsureBase();
  const type=document.getElementById('accAdjType').value,accountId=document.getElementById('accAdjAccount').value,date=document.getElementById('accAdjDate').value||accToday(),desc=document.getElementById('accAdjDesc').value.trim()||type,qty=Number(document.getElementById('accAdjQty').value)||0,productId=document.getElementById('accAdjProduct').value||null;
  if(accPeriodLocked(date))return alert('This adjustment date is inside a locked accounting period.');
  const salesRet=accAccountCode('4050'),inv=accAccountCode('1200'),cogs=accAccountCode('5000');let amount=Number(document.getElementById('accAdjAmount').value),lines=[],p=null,stockDelta=0,movementType=null,stockBefore=null;
  if(type==='stock_writeoff'||type==='stock_gain'){
    p=product(productId);if(!p||qty<=0||!Number.isInteger(qty))return alert('Choose a product and enter a whole-number quantity for a stock adjustment.');
    stockBefore=Number(p.stock||0);if(type==='stock_writeoff'&&qty>stockBefore)return alert('The write-off quantity cannot exceed the current stock.');
    amount=qty*Number(p.cost||0);if(!Number.isFinite(amount)||amount<=0)return alert('The product must have a positive unit cost before its stock value can be adjusted.');
    if(type==='stock_writeoff'){lines=[{accountId:accAccountCode('6000').id,debit:amount},{accountId:inv.id,credit:amount}];stockDelta=-qty;movementType='writeoff';}
    else{lines=[{accountId:inv.id,debit:amount},{accountId:accAccountCode('3000').id,credit:amount}];stockDelta=qty;movementType='adjustment';}
  }else{
    if(!Number.isFinite(amount)||amount<=0||!accountId)return alert('Enter a positive amount and choose a cash/bank account.');
    if(type==='sales_return'){
      lines=[{accountId:salesRet.id,debit:amount},{accountId:accountId,credit:amount}];
      if(qty>0&&productId){p=product(productId);if(!p)return alert('The selected return product could not be found.');stockBefore=Number(p.stock||0);const cost=Number(p.cost||0)*qty;if(cost>0)lines.push({accountId:inv.id,debit:cost},{accountId:cogs.id,credit:cost});stockDelta=qty;movementType='customer_return';}
    }else if(type==='sales_discount'){lines=[{accountId:salesRet.id,debit:amount},{accountId:accountId,credit:amount}];}
    else{
      lines=[{accountId:accAccountCode('2000').id,debit:amount},{accountId:inv.id,credit:amount}];
      if(qty>0&&productId){p=product(productId);if(!p)return alert('The selected purchase-return product could not be found.');stockBefore=Number(p.stock||0);if(qty>stockBefore)return alert('The return quantity cannot exceed the current stock.');stockDelta=-qty;movementType='supplier_return';}
    }
  }
  const adjustmentId=sheriUuid();
  const confirmText='Record '+type.replace(/_/g,' ')+'?\n'+desc+'\nQuantity: '+(qty||'—')+'\nValue: '+money(amount);if(!confirm(confirmText))return;
  if(p&&stockDelta){p.stock=stockBefore+stockDelta;p.updated_at=sheriNow();await sheriPut('products',p.id,{merchant_id:state.merchant.id,record:{...p}});await sheriQueue({type:'product_upsert',record:{...p,stock:stockBefore}});await sheriQueue({type:'inventory_adjustment',merchant_id:state.merchant.id,product_id:p.id,expected_stock:stockBefore,quantity_delta:stockDelta,reason:desc,movement_type:movementType,source_id:adjustmentId});}
  await accPostEntry({date,description:desc,sourceType:type,sourceId:adjustmentId,lines});
  await accAudit('create','adjustment',null,{type,amount,quantity:qty,product_id:productId});
  document.getElementById('accAdjAmount').value='';document.getElementById('accAdjDesc').value='';document.getElementById('accAdjQty').value='0';render();sheriToast('Adjustment recorded.');
}
function accInvoicePdfClick(id){accInvoicePdf(id).catch(error=>{console.error('Invoice PDF failed:',error);alert(sheriLocalizedErrorMessage(error,'Could not create the invoice PDF. Please try again.','Impossible de créer le PDF de la facture. Veuillez réessayer.','Ntibyashobotse gukora PDF y’inyemezabuguzi. Ongera ugerageze.','Haikuwezekana kuunda PDF ya ankara. Tafadhali jaribu tena.'));});}
function accBillPdfClick(id){accBillPdf(id).catch(error=>{console.error('Bill PDF failed:',error);alert(sheriLocalizedErrorMessage(error,'Could not create the supplier bill PDF. Please try again.','Impossible de créer le PDF de la facture fournisseur. Veuillez réessayer.','Ntibyashobotse gukora PDF ya fagitire y’utanga ibicuruzwa. Ongera ugerageze.','Haikuwezekana kuunda PDF ya bili ya msambazaji. Tafadhali jaribu tena.'));});}
function accReceiptPdfClick(id){accReceiptPdf(id).catch(error=>{console.error('Receipt PDF failed:',error);alert(sheriLocalizedErrorMessage(error,'Could not create the payment receipt PDF. Please try again.','Impossible de créer le PDF du reçu de paiement. Veuillez réessayer.','Ntibyashobotse gukora PDF y’inyemezabwishyu. Ongera ugerageze.','Haikuwezekana kuunda PDF ya risiti ya malipo. Tafadhali jaribu tena.'));});}
async function accInvoicePdf(id){
  const i=(state.invoices||[]).find(x=>x.id===id);
  if(!i){alert(sheriDocumentText('This invoice could not be found. Refresh and try again.','Cette facture est introuvable. Actualisez et réessayez.','Iyi fagitire ntibonetse. Ongera uvugurure ugerageze nanone.','Ankara hii haikupatikana. Onyesha upya kisha ujaribu tena.'));return false;}
  try{await sheriEnsurePdf()}catch(error){
    const tr=(en,fr,rw,sw)=>sheriDocumentText(en,fr,rw,sw),rows=(i.items||[]).map(x=>'<tr><td>'+esc(x.description||'')+'</td><td>'+esc(x.qty)+'</td><td>'+esc(sheriDocumentMoney(x.unit_price))+'</td><td>'+esc(sheriDocumentMoney(Number(x.qty||0)*Number(x.unit_price||0)))+'</td></tr>').join('');
    const body='<p>'+esc(tr('Invoice','Facture','Inyemezabuguzi','Ankara'))+': '+esc(i.invoice_number||'')+'</p><p>'+esc(tr('Customer','Client','Umukiriya','Mteja'))+': '+esc(accCustomer(i.customer_id)?.name||'—')+'</p><table><tr><th>Description</th><th>Qty</th><th>Unit price</th><th>Total</th></tr>'+rows+'</table><p>Subtotal: '+esc(sheriDocumentMoney(i.subtotal))+' · Tax: '+esc(sheriDocumentMoney(i.tax_amount))+' · Total: '+esc(sheriDocumentMoney(i.total))+'</p>';
    return sheriPdfOfflineFallback(tr('Customer invoice','Facture client','Inyemezabuguzi y’umukiriya','Ankara ya mteja'),body,String(i.invoice_number||'invoice')+'.pdf');
  }
  const {jsPDF}=window.jspdf||{};
  if(typeof jsPDF!=='function')throw new Error(sheriDocumentText('The PDF library did not initialize correctly.','La bibliothèque PDF ne s’est pas initialisée correctement.','Porogaramu ikora PDF ntiyatangije neza.','Maktaba ya PDF haikuanza ipasavyo.'));
  const locale=sheriDocumentLocale(),tr=(en,fr,rw,sw)=>sheriDocumentPdfText(sheriDocumentText(en,fr,rw,sw)),d=new jsPDF();
  if(typeof d.setLanguage==='function')d.setLanguage(locale);
  d.setProperties({title:tr('Customer invoice','Facture client','Inyemezabuguzi y’umukiriya','Ankara ya mteja')+' '+String(i.invoice_number||'')});
  d.text(tr('Business','Entreprise','Ubucuruzi','Biashara')+': '+String(state.merchant.name||''),20,20);
  d.text(String(i.invoice_number||''),150,20);
  d.text(tr('Customer','Client','Umukiriya','Mteja')+': '+String(accCustomer(i.customer_id)?.name||tr('Walk-in','Client de passage','Umukiriya utanditswe','Mteja wa moja kwa moja')),20,32);
  d.text(tr('Issue date','Date d’émission','Itariki byatangiweho','Tarehe ya kutolewa')+': '+sheriDocumentDate(i.issue_date),20,40);
  d.text(tr('Due date','Date d’échéance','Itariki ntarengwa','Tarehe ya mwisho')+': '+sheriDocumentDate(i.due_date),110,40);
  d.autoTable({startY:50,head:[[tr('Description','Description','Ibisobanuro','Maelezo'),tr('Qty','Qté','Umubare','Idadi'),tr('Unit price','Prix unitaire','Igiciro kuri kimwe','Bei ya kipande'),tr('Total','Total','Igiteranyo','Jumla')]],body:(i.items||[]).map(x=>[x.description,x.qty,sheriDocumentMoney(x.unit_price),sheriDocumentMoney(x.qty*x.unit_price)]).concat([['','',tr('Subtotal','Sous-total','Igiteranyo mbere y’imisoro','Jumla ndogo'),sheriDocumentMoney(i.subtotal)],['','',tr('Tax','Taxe','Umusoro','Kodi'),sheriDocumentMoney(i.tax_amount)],['','',tr('Total','Total','Igiteranyo','Jumla'),sheriDocumentMoney(i.total)]])});
  downloadBlob(d.output('blob'),i.invoice_number+'.pdf');return true;
}
async function accReceiptPdf(id){
  const p=(state.payments||[]).find(x=>x.id===id);
  if(!p){alert(sheriDocumentText('This payment could not be found. Refresh and try again.','Ce paiement est introuvable. Actualisez et réessayez.','Ubu bwishyu ntibubonetse. Ongera uvugurure ugerageze nanone.','Malipo haya hayakupatikana. Onyesha upya kisha ujaribu tena.'));return false;}
  try{await sheriEnsurePdf()}catch(error){
    const tr=(en,fr,rw,sw)=>sheriDocumentText(en,fr,rw,sw);
    const body='<p>'+esc(tr('Date','Date','Itariki','Tarehe'))+': '+esc(sheriDocumentDate(p.payment_date))+'</p><p>'+esc(tr('Amount','Montant','Amafaranga','Kiasi'))+': '+esc(sheriDocumentMoney(p.amount))+'</p><p>'+esc(tr('Type','Type','Ubwoko','Aina'))+': '+esc(sheriDocumentAutoText(p.direction))+'</p><p>'+esc(tr('Reference','Référence','Nomero iranga ubwishyu','Rejea'))+': '+esc(p.reference||'—')+'</p>';
    return sheriPdfOfflineFallback(tr('Payment receipt','Reçu de paiement','Inyemezabwishyu','Risiti ya malipo'),body,'receipt-'+p.id+'.pdf');
  }
  const {jsPDF}=window.jspdf||{};
  if(typeof jsPDF!=='function')throw new Error(sheriDocumentText('The PDF library did not initialize correctly.','La bibliothèque PDF ne s’est pas initialisée correctement.','Porogaramu ikora PDF ntiyatangije neza.','Maktaba ya PDF haikuanza ipasavyo.'));
  const tr=(en,fr,rw,sw)=>sheriDocumentPdfText(sheriDocumentText(en,fr,rw,sw)),d=new jsPDF(),locale=sheriDocumentLocale();
  if(typeof d.setLanguage==='function')d.setLanguage(locale);
  d.setProperties({title:tr('Payment receipt','Reçu de paiement','Inyemezabuguzi y’ubwishyu','Risiti ya malipo')});
  d.text(String(state.merchant.name||tr('Business','Entreprise','Ubucuruzi','Biashara')),20,20);
  d.text(tr('PAYMENT RECEIPT','REÇU DE PAIEMENT','INYEMEZABUGUZI Y’UBWISHYU','RISITI YA MALIPO'),20,32);
  d.text(tr('Date','Date','Itariki','Tarehe')+': '+sheriDocumentDate(p.payment_date),20,42);
  d.text(tr('Amount','Montant','Amafaranga','Kiasi')+': '+sheriDocumentMoney(p.amount),20,52);
  d.text(tr('Type','Type','Ubwoko','Aina')+': '+sheriDocumentAutoText(p.direction),20,62);
  d.text(tr('Reference','Référence','Nomero iranga ubwishyu','Rejea')+': '+String(p.reference||'—'),20,72);
  downloadBlob(d.output('blob'),'receipt-'+p.id+'.pdf');return true;
}
async function accBillPdf(id){
  const b=(state.bills||[]).find(x=>x.id===id);
  if(!b){alert(sheriLocalized('This bill could not be found. Refresh the bills list and try again.','Cette facture fournisseur est introuvable. Actualisez la liste et réessayez.','Iyi fagitire y’utanga ibicuruzwa ntibonetse. Ongera uvugurure urutonde ugerageze nanone.'));return false;}
  try{await sheriEnsurePdf()}catch(error){
    const tr=(en,fr,rw,sw)=>sheriDocumentText(en,fr,rw,sw),items=Array.isArray(b.items)?b.items:[];
    const rows=items.map(x=>'<tr><td>'+esc(x.description||'—')+'</td><td>'+esc(x.qty||0)+'</td><td>'+esc(sheriDocumentMoney(x.unit_cost))+'</td><td>'+esc(sheriDocumentMoney(Math.max(0,Number(x.qty||0)*Number(x.unit_cost||0)-Number(x.discount||0))))+'</td></tr>').join('');
    const body='<p>Bill: '+esc(b.bill_number||'')+' · Supplier: '+esc(accSupplier(b.supplier_id)?.name||'—')+'</p><table><tr><th>Description</th><th>Qty</th><th>Unit cost</th><th>Total</th></tr>'+rows+'</table><p>Subtotal: '+esc(sheriDocumentMoney(b.subtotal))+' · Tax: '+esc(sheriDocumentMoney(b.tax_amount))+' · Total: '+esc(sheriDocumentMoney(b.total))+'</p><p>Paid: '+esc(sheriDocumentMoney(accBillPaid(b)))+' · Outstanding: '+esc(sheriDocumentMoney(Math.max(0,Number(b.total||0)-Number(accBillPaid(b)||0))))+'</p>';
    return sheriPdfOfflineFallback(tr('Supplier bill','Facture fournisseur','Inyemezabuguzi y’utanga ibicuruzwa','Bili ya msambazaji'),body,String(b.bill_number||'supplier-bill')+'.pdf');
  }
  const {jsPDF}=window.jspdf||{};
  if(typeof jsPDF!=='function')throw new Error(sheriLocalized('The PDF library did not initialize correctly. Please try again.','La bibliothèque PDF ne s’est pas initialisée correctement. Veuillez réessayer.','Porogaramu ikora PDF ntiyatangije neza. Ongera ugerageze.'));
  const d=new jsPDF({unit:'mm',format:'a4'}),tr=(en,fr,rw,sw)=>sheriDocumentPdfText(sheriDocumentText(en,fr,rw,sw));
  const supplier=accSupplier(b.supplier_id)?.name||tr('Supplier','Fournisseur','Utanga ibicuruzwa');
  const items=Array.isArray(b.items)?b.items:[];
  const paid=Number(accBillPaid(b)||0),outstanding=Math.max(0,Number(b.total||0)-paid);
  const typeLabel=({inventory:tr('Inventory / stock','Stock / marchandises','Ibicuruzwa byo mu bubiko'),operating_expense:tr('Operating expense','Charge d’exploitation','Ikiguzi cy’imikorere'),service:tr('Service / professional fees','Services / honoraires','Serivisi / amafaranga y’abanyamwuga'),other_purchase:tr('Other purchase','Autre achat','Ikindi cyaguzwe')})[b.bill_type]||tr('Supplier bill','Facture fournisseur','Inyemezabuguzi y’utanga ibicuruzwa');
  if(typeof d.setLanguage==='function')d.setLanguage(sheriDocumentLocale());
  d.setProperties({title:tr('SUPPLIER BILL','FACTURE FOURNISSEUR','INYEMEZABUGUZI Y’UTANGA IBICURUZWA','BILI YA MSAMBAZAJI')+' '+String(b.bill_number||'')});
  d.setFont('helvetica','bold');d.setFontSize(16);d.text(String(state.merchant?.name||tr('Business','Entreprise','Ubucuruzi')),14,18);
  d.setFontSize(13);d.text(tr('SUPPLIER BILL','FACTURE FOURNISSEUR','INYEMEZABUGUZI Y’UTANGA IBICURUZWA'),14,29);
  d.setFontSize(10);d.setFont('helvetica','normal');
  d.text(tr('Bill number','Numéro de facture','Nimero ya fagitire')+': '+String(b.bill_number||''),14,39);
  d.text(tr('Supplier','Fournisseur','Utanga ibicuruzwa')+': '+String(supplier),14,46);
  d.text(tr('Bill type','Type de facture','Ubwoko bwa fagitire')+': '+typeLabel,14,53);
  d.text(tr('Issue date','Date de facture','Itariki ya fagitire')+': '+sheriDocumentDate(b.issue_date),14,60);
  d.text(tr('Due date','Date d’échéance','Itariki ntarengwa')+': '+sheriDocumentDate(b.due_date),110,60);
  const body=items.map(x=>[String(x.description||'—'),String(Number(x.qty||0)),sheriDocumentMoney(x.unit_cost),sheriDocumentMoney(x.discount||0),sheriDocumentMoney(Math.max(0,Number(x.qty||0)*Number(x.unit_cost||0)-Number(x.discount||0)))]);
  body.push(['','','',tr('Subtotal','Sous-total','Igiteranyo mbere y’imisoro'),sheriDocumentMoney(b.subtotal)]);
  body.push(['','','',tr('Tax','Taxe','Umusoro'),sheriDocumentMoney(b.tax_amount)]);
  body.push(['','','',tr('Total','Total','Igiteranyo'),sheriDocumentMoney(b.total)]);
  d.autoTable({startY:68,head:[[tr('Description','Description','Ibisobanuro'),tr('Qty','Qté','Umubare'),tr('Unit cost','Coût unitaire','Igiciro kuri kimwe'),tr('Discount','Remise','Igabanyirizwa'),tr('Line total','Total ligne','Igiteranyo cy’umurongo')]],body,theme:'grid',styles:{font:'helvetica',fontSize:8,cellPadding:2.5,overflow:'linebreak'},headStyles:{fontStyle:'bold'},columnStyles:{0:{cellWidth:65},1:{cellWidth:15},2:{cellWidth:27},3:{cellWidth:25},4:{cellWidth:35}},margin:{left:14,right:14}});
  let y=(d.lastAutoTable?.finalY||100)+9;
  if(y>260){d.addPage();y=20;}
  d.setFont('helvetica','bold');d.text(tr('Payment summary','Résumé du paiement','Incamake y’ubwishyu'),14,y);
  d.setFont('helvetica','normal');
  d.text(tr('Status','Statut','Imiterere')+': '+String(accBillStatus(b)),14,y+7);
  d.text(tr('Paid','Payé','Yishyuwe')+': '+sheriDocumentMoney(paid),14,y+14);
  d.text(tr('Outstanding','Solde dû','Asigaye kwishyurwa')+': '+sheriDocumentMoney(outstanding),14,y+21);
  if(b.notes){const noteY=y+30;if(noteY>270){d.addPage();d.text(tr('Notes','Notes','Icyitonderwa')+': '+String(b.notes),14,20,{maxWidth:180});}else d.text(tr('Notes','Notes','Icyitonderwa')+': '+String(b.notes),14,noteY,{maxWidth:180});}
  const pages=d.internal.getNumberOfPages();
  for(let page=1;page<=pages;page++){d.setPage(page);d.setFontSize(8);d.setTextColor(110);d.text(tr('Generated by AI Business OS','Généré par AI Business OS','Byakozwe na AI Business OS'),14,287);d.text(page+'/'+pages,196,287,{align:'right'});}
  const safeName=String(b.bill_number||'supplier-bill').replace(/[^a-z0-9._-]+/gi,'-');
  downloadBlob(d.output('blob'),safeName+'.pdf');return true;
}
function accUniqueTaxRates(rows=state.taxRates||[]){const seen=new Set();return rows.filter(x=>{const key=[String(x.name||'').trim().toLowerCase(),Number(x.rate||0).toFixed(4),String(x.type||'').toLowerCase(),x.active!==false?'active':'inactive'].join('|');if(seen.has(key))return false;seen.add(key);return true})}
function accCashAccountOptions(){
  const registered=(state.bankAccounts||[]).filter(x=>x.account_id&&accAccount(x.account_id)).map(x=>`<option value="${x.account_id}">${esc(x.name)} — ${money(accBalance(x.account_id))}</option>`).join('');
  if(registered)return registered;
  const cash=accAccountCode('1000');
  return cash?`<option value="${cash.id}">Cash on hand — ${money(accBalance(cash.id))}</option>`:'<option value="">Connect and refresh the chart of accounts first</option>';
}
function accPopulateSelects(){
  const ip=document.getElementById('accInvoiceProduct');if(ip){const keep=ip.value;ip.innerHTML='<option value="">— Select product or enter service —</option>'+activeProducts().map(x=>`<option value="${x.id}">${esc(x.name)} — ${money(x.sell)}</option>`).join('');if(keep&&product(keep))ip.value=keep;}const c=document.getElementById('accInvoiceCustomer');if(c)c.innerHTML='<option value="">— Walk-in / no customer —</option>'+activeCustomers().map(x=>`<option value="${x.id}">${esc(x.name)}</option>`).join('');
  const s=document.getElementById('accBillSupplier');if(s){const keep=s.value;s.innerHTML='<option value="">— Supplier —</option>'+osActiveSuppliers().map(x=>`<option value="${x.id}">${esc(x.name)}</option>`).join('');if(keep&&osActiveSuppliers().some(x=>x.id===keep))s.value=keep;accBillSupplierChanged();}
  const taxOptions=(kind)=>'<option value="">No tax</option>'+accUniqueTaxRates().filter(x=>x.active&&x.type===kind).map(x=>`<option value="${x.id}">${esc(x.name)} (${x.rate}%)</option>`).join('');
  const it=document.getElementById('accInvoiceTax');if(it)it.innerHTML=taxOptions('output');
  const bt=document.getElementById('accBillTax');if(bt)bt.innerHTML=taxOptions('input');accBillTypeChanged();
  const cash=accCashAccountOptions();const pa=document.getElementById('accPaymentAccount');if(pa)pa.innerHTML=cash||'<option value="">Add a cash/bank account first</option>';
  const aa=document.getElementById('accAdjAccount');if(aa)aa.innerHTML=cash||'<option value="">Add a cash/bank account first</option>';const apd=document.getElementById('accAdjProduct');if(apd)apd.innerHTML='<option value="">— Product optional —</option>'+activeProducts().map(x=>`<option value="${x.id}">${esc(x.name)}</option>`).join('');const oa=document.getElementById('accOpeningAccount');if(oa)oa.innerHTML=(state.accounts||[]).filter(x=>x.active).map(x=>`<option value="${x.id}">${esc(x.code)} — ${esc(x.name)}</option>`).join('');
  accPaymentSourceOptions();
}
function renderMoney(){if(!state.merchant)return;accPopulateSelects();accAdjustTypeChanged();const ih=document.getElementById('accInvoiceSearchHost'),bh=document.getElementById('accBillSearchHost'),ph=document.getElementById('accPaymentSearchHost');if(ih)ih.innerHTML=sheriSearchControl('invoices','accInvoiceTable','Search invoices by number or customer',(state.invoices||[]).flatMap(x=>[x.invoice_number,accCustomer(x.customer_id)?.name]));if(bh)bh.innerHTML=sheriSearchControl('bills','accBillTable','Search bills by number or supplier',(state.bills||[]).flatMap(x=>[x.bill_number,accSupplier(x.supplier_id)?.name]));if(ph)ph.innerHTML=sheriSearchControl('payments','accPaymentTable','Search payments by date, type or reference',(state.payments||[]).map(x=>x.reference));const ar=accAccountCode('1100'),ap=accAccountCode('2000'),cash=accAccountCode('1000');const accrued=accAccountCode('2050'),unpaidExpenses=(state.expenses||[]).filter(x=>!x.deleted).reduce((sum,x)=>sum+accExpenseOutstanding(x),0),receivable=(ar?accNormalAmount(ar):0),payable=(ap?accNormalAmount(ap):0),bankTotal=(state.bankAccounts||[]).reduce((s,x)=>s+(accAccount(x.account_id)?accNormalAmount(accAccount(x.account_id)):0),0),cashTotal=(cash?accNormalAmount(cash):0)+bankTotal;document.getElementById('accMetrics').innerHTML=[['Receivables',money(receivable),''],['Supplier payables',money(payable),''],['Unpaid expenses',money(unpaidExpenses),''],['Cash & bank',money(cashTotal),cashTotal>=0?'good':'bad'],['Unpaid invoices',(state.invoices||[]).filter(x=>accInvoiceStatus(x)!=='paid').length,'']].map(x=>`<div class="card"><div class="label">${x[0]}</div><div class="metric ${x[2]||''}">${x[1]}</div></div>`).join('');
  document.getElementById('accInvoiceTable').innerHTML=state.invoices.length?`<table class="table"><tr><th>Invoice</th><th>Customer</th><th>Total</th><th>Paid</th><th>User</th><th>Status</th></tr>${state.invoices.slice().sort((a,b)=>String(b.issue_date||b.created_at).localeCompare(String(a.issue_date||a.created_at))).slice(0,20).map(x=>`<tr><td>${esc(x.invoice_number)}</td><td>${esc(accCustomer(x.customer_id)?.name||'Walk-in')}</td><td>${money(x.total)}</td><td>${money(accInvoicePaid(x))}</td><td>${esc(sheriRecordActor(x))}</td><td>${accInvoiceStatus(x)} <button class="btn small secondary" onclick="accInvoicePdfClick('${x.id}')">PDF</button></td></tr>`).join('')}</table>`:'<div class="empty">No invoices yet.</div>';
  const billTypeLabels={inventory:'Inventory',operating_expense:'Operating expense',service:'Service',other_purchase:'Other purchase'};
  document.getElementById('accBillTable').innerHTML=state.bills.length
    ? `<table class="table"><tr><th>Bill</th><th>Supplier</th><th>Description</th><th>Type</th><th>Matched purchase</th><th>Total</th><th>Paid</th><th>User</th><th>Status</th></tr>${state.bills.slice().sort((a,b)=>String(b.issue_date||b.created_at).localeCompare(String(a.issue_date||a.created_at))).slice(0,20).map(x=>{const matched=(state.purchases||[]).find(p=>p.id===x.purchase_id);return `<tr><td>${esc(x.bill_number)}</td><td>${esc(accSupplier(x.supplier_id)?.name||'Supplier')}</td><td>${esc((x.items||[]).map(item=>item.description).filter(Boolean).join(', ')||x.notes||'—')}</td><td>${esc(billTypeLabels[x.bill_type]||'Inventory')}</td><td>${esc(matched?.product_name_snapshot||'—')}</td><td>${money(x.total)}</td><td>${money(accBillPaid(x))}</td><td>${esc(sheriRecordActor(x))}</td><td>${accBillStatus(x)} <button class="btn small secondary" onclick="accBillPdfClick('${x.id}')">PDF</button></td></tr>`}).join('')}</table>`
    : '<div class="empty">No bills yet.</div>';
  document.getElementById('accPaymentTable').innerHTML=state.payments.length?`<table class="table"><tr><th>Date</th><th>Type</th><th>Amount</th><th>Reference</th><th>User</th></tr>${state.payments.slice().sort((a,b)=>String(b.payment_date||b.created_at).localeCompare(String(a.payment_date||a.created_at))).slice(0,15).map(x=>`<tr><td>${esc(x.payment_date)}</td><td>${esc(x.direction)}</td><td>${money(x.amount)}</td><td>${esc(x.reference||'—')} <button class="btn small secondary" onclick="accReceiptPdfClick('${x.id}')">Receipt</button></td><td>${esc(sheriRecordActor(x))}</td></tr>`).join('')}</table>`:'<div class="empty">No payments yet.</div>';
  document.getElementById('accBankTable').innerHTML=state.bankAccounts.length?`<table class="table"><tr><th>Account</th><th>Type</th><th>Balance</th><th>Reconciled</th><th>Difference</th><th>User</th><th></th></tr>${state.bankAccounts.map(x=>`<tr><td>${esc(x.name)}</td><td>${esc(x.type)}</td><td>${money(accNormalAmount(accAccount(x.account_id)))}</td><td>${esc(x.last_reconciled_at||'Never')}</td><td>${x.reconciled_difference==null?'—':money(x.reconciled_difference)}</td><td>${esc(sheriRecordActor(x))}</td><td><button class="btn small secondary" onclick="accReconcileBank('${x.id}')">Reconcile</button></td></tr>`).join('')}</table>`:'<div class="empty">No cash/bank accounts yet.</div>';
  document.getElementById('accTaxTable').innerHTML=accUniqueTaxRates().map(x=>`<div class="row"><span>${esc(x.name)} (${x.rate}%)</span><span>${esc(x.type)} · ${esc(sheriRecordActor(x))}</span></div>`).join('')||'<div class="empty">No tax rates.</div>';
  const ad=document.getElementById('accAdjTable');if(ad)ad.innerHTML='<div class="sub">Adjustments are posted directly to the double-entry ledger and inventory quantity is changed only when a product and return quantity are supplied.</div>';document.getElementById('accRecurringTable').innerHTML=(state.recurringTransactions||[]).map(x=>`<div class="row"><span>${esc(x.description)} — ${money(x.amount)}</span><span>Next: ${esc(x.next_run)} · ${esc(sheriRecordActor(x))}</span></div>`).join('')||'<div class="empty">No recurring transactions.</div>';
  document.getElementById('accLockDate').value=state.accountingSettings?.locked_through||'';['accInvoiceDate','accBillDate','accPaymentDate','accAdjDate','accOpeningDate'].forEach(id=>{const e=document.getElementById(id);if(e&&!e.value)e.value=accToday()});
  renderMobileMoneyReconciliation();
}
let mobileMoneyStatementImports=null,mobileMoneyStatementLines=[],mobileMoneyCandidates={},mobileMoneyPendingImport=null,mobileMoneyCurrentImportId=null,mobileMoneyLoadedForMerchant=null,mobileMoneyLoadInFlight=false,mobileMoneyStatus='';
function sheriParseMobileMoneyCsv(text,defaultCurrency){
  const source=String(text||'').replace(/^\uFEFF/,'');
  const first=source.split(/\r?\n/)[0]||'';
  const delimiter=(first.match(/;/g)||[]).length>(first.match(/,/g)||[]).length?';':',';
  const rows=[];let row=[],field='',quoted=false;
  for(let i=0;i<source.length;i++){
    const ch=source[i];
    if(quoted){if(ch==='"'&&source[i+1]==='"'){field+='"';i++;}else if(ch==='"')quoted=false;else field+=ch;continue;}
    if(ch==='"'){quoted=true;continue;}
    if(ch===delimiter){row.push(field);field='';continue;}
    if(ch==='\n'){row.push(field);if(row.some(x=>String(x).trim()!==''))rows.push(row);row=[];field='';continue;}
    if(ch!=='\r')field+=ch;
  }
  if(field!==''||row.length){row.push(field);if(row.some(x=>String(x).trim()!==''))rows.push(row);}
  if(rows.length<2)throw new Error('The CSV must contain a header and at least one transaction row.');
  const headers=rows.shift().map(x=>String(x||'').trim().toLowerCase().replace(/[^a-z0-9]+/g,'_').replace(/^_|_$/g,''));
  const idx=names=>headers.findIndex(h=>names.includes(h));
  const dateIdx=idx(['transaction_date','date','transaction_time','time','timestamp','value_date','created_at']);
  const refIdx=idx(['transaction_id','transaction_reference','reference','external_reference','txn_id','receipt_number','payment_reference','financial_transaction_id']);
  const directionIdx=idx(['direction','transaction_type','type','flow','credit_debit','transaction_direction']);
  const amountIdx=idx(['amount','transaction_amount','value','total_amount','paid_amount','received_amount']);
  const creditIdx=idx(['credit','credit_amount','paid_in','received']);
  const debitIdx=idx(['debit','debit_amount','paid_out','sent']);
  const feeIdx=idx(['fee','fee_amount','charge','charges','transaction_fee','commission']);
  const netIdx=idx(['net_amount','net','amount_received','amount_paid','net_value']);
  const postedIdx=idx(['posted_at','settlement_date','posting_date']);
  const phoneIdx=idx(['counterparty_phone','phone','phone_number','msisdn','mobile_number','payer_phone','payee_phone','sender_phone','receiver_phone','sender_msisdn','receiver_msisdn']);
  const nameIdx=idx(['counterparty_name','name','payer','payee','sender','receiver','sender_name','receiver_name','customer_name','merchant_name']);
  const descIdx=idx(['description','details','narration','remarks','message','transaction_description']);
  const statusIdx=idx(['status','transaction_status','state']);
  const currencyIdx=idx(['currency','currency_code']);
  if(dateIdx<0)throw new Error('A transaction date column is required. Use the normalized CSV template if your provider uses different headings.');
  if(amountIdx<0&&creditIdx<0&&debitIdx<0)throw new Error('An amount, credit or debit column is required.');
  const parseAmount=value=>{
    let raw=String(value??'').trim();if(!raw)return 0;
    const negative=/^\(.*\)$/.test(raw)||raw.startsWith('-');
    raw=raw.replace(/[()\-]/g,'').replace(/[^\d,.]/g,'');
    if(!raw)return NaN;
    if(raw.includes(',')&&raw.includes('.')){if(raw.lastIndexOf(',')>raw.lastIndexOf('.'))raw=raw.replace(/\./g,'').replace(',','.');else raw=raw.replace(/,/g,'');}
    else if(raw.includes(',')){const parts=raw.split(',');raw=parts[parts.length-1].length===2?parts.slice(0,-1).join('')+'.'+parts[parts.length-1]:raw.replace(/,/g,'');}
    const n=Number(raw);return Number.isFinite(n)?(negative?-n:n):NaN;
  };
  const parseDate=value=>{
    const raw=String(value??'').trim();if(!raw)return null;
    const dmy=raw.match(/^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{4})(?:[ T](\d{1,2}):(\d{2})(?::(\d{2}))?)?$/);
    let d;
    if(dmy)d=new Date(Date.UTC(Number(dmy[3]),Number(dmy[2])-1,Number(dmy[1]),Number(dmy[4]||0),Number(dmy[5]||0),Number(dmy[6]||0)));
    else d=new Date(raw);
    return Number.isNaN(d.getTime())?null:d.toISOString();
  };
  const fingerprint=value=>{let h=2166136261;for(let i=0;i<value.length;i++){h^=value.charCodeAt(i);h=Math.imul(h,16777619);}return ('00000000'+(h>>>0).toString(16)).slice(-8);};
  const expectedCurrency=String(defaultCurrency||'RWF').toUpperCase(),lines=[];
  rows.forEach((cells,i)=>{
    const value=n=>n>=0?String(cells[n]??'').trim():'';
    const parsedDate=parseDate(value(dateIdx));
    if(!parsedDate)throw new Error('Row '+(i+2)+': transaction date is missing or invalid.');
    const credit=creditIdx>=0?parseAmount(value(creditIdx)):0,debit=debitIdx>=0?parseAmount(value(debitIdx)):0;
    let amount=amountIdx>=0?parseAmount(value(amountIdx)):0,direction='';
    if(credit>0){amount=credit;direction='in';}
    else if(debit>0){amount=debit;direction='out';}
    else{
      const rawDirection=value(directionIdx).toLowerCase();
      if(/\b(in|credit|received|receive|deposit|incoming|inbound|cash[\s_-]*in)\b/.test(rawDirection))direction='in';
      else if(/\b(out|debit|sent|send|withdraw|payment|outgoing|outbound|cash[\s_-]*out)\b/.test(rawDirection))direction='out';
      else if(amount<0)direction='out';
    }
    if(!direction)throw new Error('Row '+(i+2)+': direction is unclear. Add a direction column with in/out or credit/debit.');
    if(!Number.isFinite(amount)||amount===0)throw new Error('Row '+(i+2)+': transaction amount is missing or invalid.');
    direction=direction||'in';amount=Math.abs(amount);
    const feeCell=value(feeIdx),feeRaw=feeIdx>=0?parseAmount(feeCell):0;
    if(feeCell&&!Number.isFinite(feeRaw))throw new Error('Row '+(i+2)+': fee amount is invalid.');
    const fee=Number.isFinite(feeRaw)?Math.abs(feeRaw):0;
    const netCell=value(netIdx),netRaw=netIdx>=0&&netCell?parseAmount(netCell):NaN;
    if(netCell&&!Number.isFinite(netRaw))throw new Error('Row '+(i+2)+': net amount is invalid.');
    const net=netIdx>=0&&netCell!==''?Math.abs(netRaw):(direction==='in'?amount-fee:amount+fee);
    if(fee<0||net<0)throw new Error('Row '+(i+2)+': fee or net amount is invalid.');
    const rowCurrency=(value(currencyIdx)||expectedCurrency).toUpperCase();
    if(rowCurrency!==expectedCurrency)throw new Error('Row '+(i+2)+': statement currency '+rowCurrency+' does not match merchant currency '+expectedCurrency+'.');
    const rawObject={};headers.forEach((h,j)=>{rawObject[h]=cells[j]??'';});
    const phone=value(phoneIdx),name=value(nameIdx),description=value(descIdx);
    const external=value(refIdx)||('AUTO-'+fingerprint([parsedDate,direction,amount,fee,phone,name,description].join('|')));
    lines.push({external_reference:external,transaction_at:parsedDate,posted_at:parseDate(value(postedIdx)),direction,amount,fee_amount:fee,net_amount:net,currency:expectedCurrency,counterparty_name:name||null,counterparty_phone:phone||null,description:description||null,provider_status:value(statusIdx)||null,raw_payload:rawObject});
  });
  if(!lines.length||lines.length>5000)throw new Error('The statement must contain between 1 and 5,000 transactions.');
  const dates=lines.map(x=>x.transaction_at.slice(0,10)).sort();
  return {lines,periodStart:dates[0],periodEnd:dates[dates.length-1],currency:expectedCurrency};
}
async function sheriMobileMoneyFileSha256(file){
  if(!window.crypto?.subtle)throw new Error('Secure file hashing is unavailable in this browser. Open the app over HTTPS and try again.');
  const digest=await window.crypto.subtle.digest('SHA-256',await file.arrayBuffer());
  return Array.from(new Uint8Array(digest)).map(x=>x.toString(16).padStart(2,'0')).join('');
}
async function sheriLoadMobileMoneyImports(force){
  if(!state.merchant||!sb||!navigator.onLine||mobileMoneyLoadInFlight)return;
  if(!force&&mobileMoneyLoadedForMerchant===state.merchant.id)return;
  mobileMoneyLoadInFlight=true;
  try{
    const {data,error}=await sb.rpc('shericeri_list_payment_statement_imports',{p_merchant_id:state.merchant.id});
    if(error)throw error;
    mobileMoneyStatementImports=Array.isArray(data)?data:[];
    mobileMoneyLoadedForMerchant=state.merchant.id;
    mobileMoneyStatus='';
  }catch(error){mobileMoneyLoadedForMerchant=state.merchant.id;mobileMoneyStatus=sheriSafeErrorMessage(error,'Could not load mobile money statements.','Impossible de charger les relevés mobile money.','Ntibyashobotse gufungura inyandiko za mobile money.','Imeshindwa kupakia taarifa za mobile money.');}
  finally{mobileMoneyLoadInFlight=false;renderMobileMoneyReconciliation();}
}
function renderMobileMoneyReconciliation(){
  const host=document.getElementById('mobileMoneyReconciliationHost');if(!host||!state.merchant)return;
  const canView=sheriCan('view_finance')||sheriCan('manage_finance'),canManage=sheriCan('manage_finance');
  if(!canView){host.innerHTML='<div class="card"><h2>'+esc(sheriLocalized('Mobile money reconciliation','Rapprochement mobile money','Guhuza amafaranga ya telefoni','Upatanisho wa mobile money'))+'</h2><div class="sub">'+esc(sheriLocalized('Your role does not allow access to financial reconciliation.','Votre rôle ne permet pas l’accès au rapprochement financier.','Uruhare rwawe ntirwemerera kugenzura ihuzwa ry’amafaranga.','Jukumu lako haliruhusu kufikia upatanisho wa fedha.'))+'</div></div>';return;}
  if(navigator.onLine&&mobileMoneyLoadedForMerchant!==state.merchant.id&&!mobileMoneyLoadInFlight)sheriLoadMobileMoneyImports(false);
  const providerLabel=p=>p==='airtel_money'?'Airtel Money':'MTN MoMo';
  const imports=(mobileMoneyStatementImports||[]).map(x=>'<button type="button" class="row card" style="width:100%;text-align:left;margin:6px 0" onclick="sheriViewMobileMoneyImport(\''+esc(x.id)+'\')"><span><b>'+esc(providerLabel(x.provider))+'</b><span class="sub">'+esc(x.period_start||'—')+' → '+esc(x.period_end||'—')+' · '+esc(x.status)+'</span></span><span>'+esc(String(x.matched_count||0)+' / '+String(x.imported_line_count||0)+' '+sheriLocalized('matched','rapprochées','byahujwe','yameunganishwa'))+'<span class="sub">'+esc(String(x.duplicate_line_count||0)+' '+sheriLocalized('duplicates','doublons','ibisubiwemo','marudio'))+'</span></span></button>').join('')||'<div class="sub">'+esc(sheriLocalized('No statements imported yet.','Aucun relevé importé.','Nta nyandiko zirinjizwa.','Hakuna taarifa zilizoingizwa bado.'))+'</div>';
  const currentImport=(mobileMoneyStatementImports||[]).find(x=>x.id===mobileMoneyCurrentImportId);
  const lines=(mobileMoneyStatementLines||[]).map(line=>{
    const isMatched=line.match_status==='matched',candidates=mobileMoneyCandidates[line.id]||[];
    const candidateHtml=candidates.map(candidate=>'<div class="row" style="gap:8px;padding:8px;border-top:1px solid var(--line)"><span><b>'+esc(candidate.label||candidate.target_type)+'</b><span class="sub">'+esc(candidate.match_quality||'candidate')+' · '+money(candidate.amount)+' · Δ '+money(candidate.amount_difference||0)+'</span></span><button type="button" class="btn small" onclick="sheriMatchMobileMoneyLine(\''+esc(line.id)+'\',\''+esc(candidate.target_type)+'\',\''+esc(candidate.target_id)+'\','+Number(candidate.amount||0)+')">'+esc(sheriLocalized('Match','Rapprocher','Huza','Unganisha'))+'</button></div>').join('');
    return '<div class="card section"><div class="row" style="justify-content:space-between"><b>'+esc(line.direction==='in'?sheriLocalized('Money in','Entrée','Amafaranga yinjiye','Fedha zilizoingia'):sheriLocalized('Money out','Sortie','Amafaranga yasohotse','Fedha zilizotoka'))+' · '+money(line.amount)+'</b><span class="sub">'+esc(line.match_status||'unmatched')+'</span></div><div class="sub">'+esc(line.transaction_at?new Date(line.transaction_at).toLocaleString(sheriDocumentLocale()):'—')+' · '+esc(line.external_reference||'—')+'</div><div>'+esc(line.counterparty_name||line.counterparty_phone||line.description||'—')+'</div>'+(isMatched?'<div class="sub">'+esc(line.target_type||'')+' · '+money(line.matched_amount||0)+' · '+esc(line.match_reason||'')+'</div>'+(canManage&&currentImport?.status!=='completed'?'<button type="button" class="btn small secondary" onclick="sheriUnmatchMobileMoneyLine(\''+esc(line.id)+'\')">'+esc(sheriLocalized('Unmatch','Annuler le rapprochement','Kuraho ihuzwa','Ondoa ulinganisho'))+'</button>':''):'')+(!isMatched&&canManage&&currentImport?.status!=='completed'?'<button type="button" class="btn small secondary" onclick="sheriFindMobileMoneyCandidates(\''+esc(line.id)+'\')">'+esc(sheriLocalized('Find matches','Rechercher des correspondances','Shaka ibihura na byo','Tafuta zinazolingana'))+'</button>'+candidateHtml:'')+'</div>';
  }).join('');
  const preview=mobileMoneyPendingImport?'<div class="card section"><h3>'+esc(sheriLocalized('Import preview','Aperçu de l’importation','Irebere ry’ibizinjizwa','Muhtasari wa uingizaji'))+'</h3><div class="sub">'+esc(mobileMoneyPendingImport.file.name)+' · '+mobileMoneyPendingImport.lines.length+' '+esc(sheriLocalized('transactions detected','transactions détectées','ibyagurishijwe byabonetse','miamala imegunduliwa'))+' · '+esc(mobileMoneyPendingImport.periodStart)+' → '+esc(mobileMoneyPendingImport.periodEnd)+'</div><div class="table-wrap"><table class="table"><tr><th>Date</th><th>Reference</th><th>Direction</th><th>Amount</th><th>Counterparty</th></tr>'+mobileMoneyPendingImport.lines.slice(0,5).map(x=>'<tr><td>'+esc(x.transaction_at.slice(0,10))+'</td><td>'+esc(x.external_reference)+'</td><td>'+esc(x.direction)+'</td><td>'+money(x.amount)+'</td><td>'+esc(x.counterparty_name||x.counterparty_phone||'—')+'</td></tr>').join('')+'</table></div>'+(canManage?'<button type="button" class="btn" onclick="sheriImportMobileMoneyStatement()" '+(!navigator.onLine?'disabled':'')+'>'+esc(sheriLocalized('Import statement','Importer le relevé','Injiza inyandiko','Ingiza taarifa'))+'</button> <button type="button" class="btn secondary" onclick="sheriCancelMobileMoneyImport()">'+esc(sheriLocalized('Cancel','Annuler','Hagarika','Ghairi'))+'</button>':'')+'</div>':'';
  const importForm=canManage?'<div class="formgrid"><div><label>'+esc(sheriLocalized('Provider','Fournisseur','Umuyoboro','Mtoa huduma'))+'</label><select id="mmProvider"><option value="mtn_momo">MTN MoMo</option><option value="airtel_money">Airtel Money</option></select></div><div><label>'+esc(sheriLocalized('Account label','Libellé du compte','Izina rya konti','Jina la akaunti'))+'</label><input id="mmAccountLabel" placeholder="e.g. Main till"></div><div><label>'+esc(sheriLocalized('Opening balance (optional)','Solde d’ouverture (facultatif)','Amafaranga yatangiranye (si ngombwa)','Salio la mwanzo (si lazima)'))+'</label><input id="mmOpeningBalance" type="number" min="0" step="0.01"></div><div><label>'+esc(sheriLocalized('Closing balance (optional)','Solde de clôture (facultatif)','Amafaranga yasigaye (si ngombwa)','Salio la mwisho (si lazima)'))+'</label><input id="mmClosingBalance" type="number" min="0" step="0.01"></div><div><label>'+esc(sheriLocalized('Currency','Devise','Ifaranga','Sarafu'))+'</label><input id="mmCurrency" value="'+esc(merchantCurrency())+'" readonly></div><div><label>'+esc(sheriLocalized('Statement CSV file','Fichier CSV du relevé','Dosiye ya CSV y’inyandiko','Faili ya CSV ya taarifa'))+'</label><input id="mmFile" type="file" accept=".csv,text/csv" onchange="sheriHandleMobileMoneyFile(this)"></div></div><div class="actions" style="margin-top:10px"><a href="./mobile-money-statement-template.csv" download>'+esc(sheriLocalized('Download normalized CSV template','Télécharger le modèle CSV normalisé','Manura inyandikorugero ya CSV','Pakua kiolezo cha CSV'))+'</a><button type="button" class="btn secondary" onclick="sheriLoadMobileMoneyImports(true)">'+esc(sheriLocalized('Refresh statements','Actualiser les relevés','Ongera urebe inyandiko','Onyesha taarifa upya'))+'</button></div>':'';
  const currentLines=currentImport?'<div class="card section"><div class="row" style="justify-content:space-between"><h3>'+esc(sheriLocalized('Statement lines','Lignes du relevé','Imirongo y’inyandiko','Mistari ya taarifa'))+'</h3><span class="sub">'+esc(String(currentImport.matched_count||0)+' / '+String(currentImport.imported_line_count||0)+' '+sheriLocalized('matched','rapprochées','byahujwe','yameunganishwa'))+'</span></div>'+ (lines||'<div class="sub">No statement lines.</div>')+(canManage&&currentImport.status!=='completed'?'<button type="button" class="btn" onclick="sheriCompleteMobileMoneyImport(\''+esc(currentImport.id)+'\')" '+(Number(currentImport.unmatched_count||0)>0||Number(currentImport.duplicate_line_count||0)>0?'disabled':'')+'>'+esc(sheriLocalized('Complete reconciliation','Terminer le rapprochement','Soza ihuzwa ry’amafaranga','Kamilisha upatanisho'))+'</button>':'')+'</div>':'<div class="sub">'+esc(sheriLocalized('Select a statement to review its lines.','Sélectionnez un relevé pour examiner ses lignes.','Hitamo inyandiko urebe imirongo yayo.','Chagua taarifa ili kukagua mistari yake.'))+'</div>';
  host.innerHTML='<div class="card section"><div class="top"><div><h2>'+esc(sheriLocalized('MTN MoMo & Airtel Money reconciliation','Rapprochement MTN MoMo et Airtel Money','Guhuza MTN MoMo na Airtel Money','Upatanisho wa MTN MoMo na Airtel Money'))+'</h2><div class="sub">'+esc(sheriLocalized('Import CSV statements, review candidate matches and complete an auditable reconciliation.','Importez des relevés CSV, examinez les correspondances proposées et terminez un rapprochement auditable.','Injiza inyandiko za CSV, genzura ibihura na zo kandi usoze ihuzwa rifite amateka y’igenzura.','Ingiza taarifa za CSV, kagua mapendekezo ya ulinganisho na ukamilishe upatanisho unaokaguliwa.'))+'</div></div></div><div class="notice">'+esc(sheriLocalized('CSV preview works offline; importing, matching and completing require a connection. Reconciliation does not post journal entries.','L’aperçu CSV fonctionne hors ligne ; l’importation, le rapprochement et la clôture nécessitent une connexion. Le rapprochement ne génère aucune écriture comptable.','Kureba CSV bikora interineti itariho; kuyinjiza, guhuza no kurangiza bisaba interineti. Ihuzwa ntishyira inyandiko mu bitabo by’ibaruramari.','Muhtasari wa CSV hufanya kazi nje ya mtandao; kuingiza, kulinganisha na kukamilisha kunahitaji muunganisho. Upatanisho hauposti maingizo ya daftari la hesabu.'))+'</div>'+ (mobileMoneyStatus?'<div class="notice">'+esc(mobileMoneyStatus)+'</div>':'')+importForm+preview+'<h3>'+esc(sheriLocalized('Imported statements','Relevés importés','Inyandiko zinjijwe','Taarifa zilizoingizwa'))+'</h3>'+imports+currentLines+'<p class="sub">'+esc(sheriLocalized('Review each match. A completed statement is read-only; corrections require an audited unmatch before completion.','Vérifiez chaque correspondance. Un relevé terminé est en lecture seule ; les corrections nécessitent une annulation auditée avant clôture.','Genzura buri huza. Inyandiko yarangiye iba iyo gusoma gusa; gukosora bisaba gukuraho ihuzwa byanditswe mu igenzura mbere yo kuyirangiza.','Kagua kila ulinganisho. Taarifa iliyokamilika husomwa tu; marekebisho yanahitaji kuondoa ulinganisho kwa ukaguzi kabla ya kukamilisha.'))+'</p></div>';
}
async function sheriHandleMobileMoneyFile(input){
  const file=input?.files?.[0];if(!file)return;
  try{const parsed=sheriParseMobileMoneyCsv(await file.text(),merchantCurrency());mobileMoneyPendingImport={file,lines:parsed.lines,periodStart:parsed.periodStart,periodEnd:parsed.periodEnd};mobileMoneyStatus='';}
  catch(error){mobileMoneyPendingImport=null;mobileMoneyStatus=String(error.message||'The CSV could not be parsed.');}
  renderMobileMoneyReconciliation();
}
function sheriCancelMobileMoneyImport(){mobileMoneyPendingImport=null;mobileMoneyStatus='';renderMobileMoneyReconciliation();}
async function sheriImportMobileMoneyStatement(){
  if(!sheriCan('manage_finance')){sheriToast(sheriLocalized('You do not have permission to import statements.','Vous n’avez pas l’autorisation d’importer des relevés.','Ntiwemerewe kwinjiza inyandiko.','Huna ruhusa ya kuingiza taarifa.'),'error');return;}
  if(!navigator.onLine){mobileMoneyStatus=sheriLocalized('Connect to the internet to import this statement.','Connectez-vous pour importer ce relevé.','Huza interineti kugira ngo winjize iyi nyandiko.','Unganisha intaneti ili kuingiza taarifa hii.');renderMobileMoneyReconciliation();return;}
  if(!mobileMoneyPendingImport||!sb||!state.merchant)return;
  try{
    const file=mobileMoneyPendingImport.file,provider=document.getElementById('mmProvider')?.value||'mtn_momo';
    const openingRaw=document.getElementById('mmOpeningBalance')?.value||'',closingRaw=document.getElementById('mmClosingBalance')?.value||'';
    if(Boolean(openingRaw)!==Boolean(closingRaw))throw new Error('Enter both opening and closing balances, or leave both blank.');
    const hash=await sheriMobileMoneyFileSha256(file);
    const p_import={merchant_id:state.merchant.id,provider,account_label:document.getElementById('mmAccountLabel')?.value||null,period_start:mobileMoneyPendingImport.periodStart,period_end:mobileMoneyPendingImport.periodEnd,source_file_name:file.name,source_file_sha256:hash,currency:merchantCurrency(),opening_balance:openingRaw===''?null:Number(openingRaw),closing_balance:closingRaw===''?null:Number(closingRaw),notes:null};
    const {data,error}=await sb.rpc('shericeri_import_payment_statement',{p_import,p_lines:mobileMoneyPendingImport.lines});
    if(error)throw error;
    mobileMoneyStatus=data?.already_imported?sheriLocalized('This exact file was already imported.','Ce fichier exact a déjà été importé.','Iyi dosiye yari yarinjijwe mbere.','Faili hii hii ilikuwa tayari imeingizwa.'):sheriLocalized('Statement imported: ','Relevé importé : ','Inyandiko yinjiye: ','Taarifa imeingizwa: ')+(data?.imported_count||0)+' '+sheriLocalized('new lines, ','nouvelles lignes, ','imirongo mishya, ','mistari mipya, ')+(data?.duplicate_count||0)+' '+sheriLocalized('duplicates.','doublons.','ibisubiwemo.','marudio.');
    mobileMoneyPendingImport=null;mobileMoneyCurrentImportId=data?.import_id||mobileMoneyCurrentImportId;mobileMoneyLoadedForMerchant=null;
    await sheriLoadMobileMoneyImports(true);
    if(mobileMoneyCurrentImportId)await sheriViewMobileMoneyImport(mobileMoneyCurrentImportId);
  }catch(error){mobileMoneyStatus=sheriSafeErrorMessage(error,'Statement import failed. Check the file and currency.','Échec de l’importation. Vérifiez le fichier et la devise.','Kwinjiza byanze. Genzura dosiye n’ifaranga.','Uingizaji umeshindwa. Kagua faili na sarafu.');renderMobileMoneyReconciliation();}
}
async function sheriViewMobileMoneyImport(importId){
  if(!state.merchant||!sb)return;
  mobileMoneyCurrentImportId=importId;mobileMoneyStatementLines=[];mobileMoneyCandidates={};renderMobileMoneyReconciliation();
  try{const {data,error}=await sb.rpc('shericeri_list_payment_statement_lines',{p_merchant_id:state.merchant.id,p_import_id:importId});if(error)throw error;mobileMoneyStatementLines=Array.isArray(data)?data:[];}
  catch(error){mobileMoneyStatus=sheriSafeErrorMessage(error,'Could not load statement lines.','Impossible de charger les lignes du relevé.','Ntibyashobotse gufungura imirongo y’inyandiko.','Imeshindwa kupakia mistari ya taarifa.');}
  renderMobileMoneyReconciliation();
}
async function sheriFindMobileMoneyCandidates(lineId){
  if(!state.merchant||!sb||!navigator.onLine)return;
  try{const {data,error}=await sb.rpc('shericeri_get_payment_statement_match_candidates',{p_merchant_id:state.merchant.id,p_line_id:lineId});if(error)throw error;mobileMoneyCandidates[lineId]=Array.isArray(data)?data:[];}
  catch(error){mobileMoneyStatus=sheriSafeErrorMessage(error,'Could not find match candidates.','Impossible de trouver des correspondances.','Ntibyashobotse kubona ibihura na byo.','Imeshindwa kupata vinavyolingana.');}
  renderMobileMoneyReconciliation();
}
async function sheriMatchMobileMoneyLine(lineId,targetType,targetId,targetAmount){
  if(!sheriCan('manage_finance')||!state.merchant||!sb)return;
  const rawAmount=prompt(sheriLocalized('Amount to reconcile','Montant à rapprocher','Amafaranga yo guhuza','Kiasi cha kulinganisha'),String(Math.min(Number(targetAmount||0),Number((mobileMoneyStatementLines.find(x=>x.id===lineId)||{}).amount||0))));
  if(rawAmount===null)return;
  const amount=Number(rawAmount);if(!Number.isFinite(amount)||amount<=0){sheriToast(sheriLocalized('Enter a valid positive amount.','Saisissez un montant positif valide.','Andika amafaranga arenze zeru kandi yemewe.','Weka kiasi chanya halali.'),'error');return;}
  const reason=prompt(sheriLocalized('Why is this statement line a correct match? (required for audit)','Pourquoi cette ligne correspond-elle ? (motif requis pour audit)','Sobanura impamvu iyi mirongo ihuye (bisabwa mu igenzura)','Kwa nini mstari huu unalingana? (sababu inahitajika kwa ukaguzi)'),'');
  if(reason===null)return;if(reason.trim().length<3){sheriToast(sheriLocalized('Enter a reason of at least three characters.','Saisissez un motif d’au moins trois caractères.','Andika impamvu irengeje inyuguti eshatu.','Weka sababu yenye angalau herufi tatu.'),'error');return;}
  try{const {data,error}=await sb.rpc('shericeri_match_payment_statement_line',{p_merchant_id:state.merchant.id,p_line_id:lineId,p_target_type:targetType,p_target_id:targetId,p_matched_amount:amount,p_reason:reason.trim()||null});if(error)throw error;mobileMoneyStatus=sheriLocalized('Match recorded in the reconciliation audit trail.','Correspondance enregistrée dans la piste d’audit.','Ihuza ryanditswe mu mateka y’igenzura.','Ulinganisho umehifadhiwa kwenye rekodi ya ukaguzi.');await sheriViewMobileMoneyImport(mobileMoneyCurrentImportId);await sheriLoadMobileMoneyImports(true);}
  catch(error){mobileMoneyStatus=sheriSafeErrorMessage(error,'Match failed. Check the amount and reason.','Échec du rapprochement. Vérifiez le montant et le motif.','Guhuza byanze. Genzura amafaranga n’impamvu.','Ulinganisho umeshindwa. Kagua kiasi na sababu.');renderMobileMoneyReconciliation();}
}
async function sheriUnmatchMobileMoneyLine(lineId){
  if(!sheriCan('manage_finance')||!state.merchant||!sb)return;
  const reason=prompt(sheriLocalized('Reason for reversing this match (required)','Motif de l’annulation du rapprochement (obligatoire)','Impamvu yo gukuraho ihuzwa (ni ngombwa)','Sababu ya kuondoa ulinganisho (inahitajika)'),'');
  if(reason===null||reason.trim().length<3){sheriToast(sheriLocalized('Enter a reason of at least three characters.','Saisissez un motif d’au moins trois caractères.','Andika impamvu irengeje inyuguti eshatu.','Weka sababu yenye angalau herufi tatu.'),'error');return;}
  try{const {error}=await sb.rpc('shericeri_unmatch_payment_statement_line',{p_merchant_id:state.merchant.id,p_line_id:lineId,p_reason:reason.trim()});if(error)throw error;mobileMoneyStatus=sheriLocalized('Match reversed and audit reason recorded.','Rapprochement annulé et motif audité.','Ihuza ryakuweho kandi impamvu yanditswe.','Ulinganisho umeondolewa na sababu kurekodiwa.');await sheriViewMobileMoneyImport(mobileMoneyCurrentImportId);await sheriLoadMobileMoneyImports(true);}
  catch(error){mobileMoneyStatus=sheriSafeErrorMessage(error,'Could not reverse this match.','Impossible d’annuler ce rapprochement.','Ntibyashobotse gukuraho ihuzwa.','Imeshindwa kuondoa ulinganisho.');renderMobileMoneyReconciliation();}
}
async function sheriCompleteMobileMoneyImport(importId){
  if(!sheriCan('manage_finance')||!state.merchant||!sb)return;
  if(!confirm(sheriLocalized('Complete this reconciliation? Completed statements become read-only.','Terminer ce rapprochement ? Les relevés terminés deviennent accessibles en lecture seule.','Ushaka kurangiza ihuzwa? Inyandiko zirangiye ntizongera guhindurwa.','Kamilisha upatanisho huu? Taarifa zilizokamilika zitakuwa za kusoma tu.')))return;
  const notes=prompt(sheriLocalized('Completion note (optional)','Note de clôture (facultative)','Icyitonderwa cyo kurangiza (si ngombwa)','Dokezo la kukamilisha (si lazima)'),'');
  if(notes===null)return;
  try{const {data,error}=await sb.rpc('shericeri_complete_payment_statement_import',{p_merchant_id:state.merchant.id,p_import_id:importId,p_notes:notes});if(error)throw error;if(data?.ok===false)throw new Error(data.message||'The statement is not ready to complete.');mobileMoneyStatus=sheriLocalized('Reconciliation completed. The statement is now read-only.','Rapprochement terminé. Le relevé est maintenant en lecture seule.','Ihuza rirangiye. Inyandiko ntizongera guhindurwa.','Upatanisho umekamilika. Taarifa sasa inasomwa tu.');await sheriLoadMobileMoneyImports(true);await sheriViewMobileMoneyImport(importId);}
  catch(error){mobileMoneyStatus=sheriSafeErrorMessage(error,'Reconciliation could not be completed. Check duplicates, unmatched lines and balances.','Le rapprochement n’a pas pu être terminé. Vérifiez les doublons, les lignes non rapprochées et les soldes.','Ihuza ntirishoboye kurangira. Genzura ibisubiwemo, imirongo itarahuzwa n’amafaranga.','Upatanisho haujakamilika. Kagua marudio, mistari isiyolinganishwa na salio.');renderMobileMoneyReconciliation();}
}

let sheriReportStart=null,sheriReportEnd=sheriLocalDateKey(new Date());
function sheriLocalDateKey(date){const d=date instanceof Date?date:new Date(date);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');}
function sheriDateInReportRange(value){const key=String(value||'').slice(0,10);if(!key)return true;if(sheriReportStart&&key<sheriReportStart)return false;if(sheriReportEnd&&key>sheriReportEnd)return false;return true;}
function sheriApplyDateRange(mode,fromId,toId){
  const today=new Date();let start=null,end=sheriLocalDateKey(today);
  if(mode==='daily')start=end;else if(mode==='weekly'){const d=new Date(today);d.setDate(d.getDate()-6);start=sheriLocalDateKey(d);}else if(mode==='monthly')start=sheriLocalDateKey(new Date(today.getFullYear(),today.getMonth(),1));else if(mode==='yearly')start=sheriLocalDateKey(new Date(today.getFullYear(),0,1));
  else if(mode==='custom'){start=document.getElementById(fromId)?.value||null;end=document.getElementById(toId)?.value||end;if(start&&end&&start>end){sheriToast('The start date must be on or before the end date.','error');return;}}
  sheriReportStart=start;sheriReportEnd=end;for(const id of ['reportPeriod','salesPeriod','expensePeriod']){const select=document.getElementById(id);if(select)select.value=mode;}
  for(const [a,b] of [['reportStartDate','reportEndDate'],['salesStartDate','salesEndDate'],['expenseStartDate','expenseEndDate']]){const x=document.getElementById(a),y=document.getElementById(b);if(x)x.value=start||'';if(y)y.value=end||'';}
  const label=document.getElementById('reportRangeLabel');if(label)label.textContent=start?('Showing '+start+' through '+end):('All recorded activity through '+end);
  render();
}
function sheriApplyReportRange(){sheriApplyDateRange(document.getElementById('reportPeriod')?.value||'all','reportStartDate','reportEndDate');}
function sheriApplySalesRange(){sheriApplyDateRange(document.getElementById('salesPeriod')?.value||'all','salesStartDate','salesEndDate');}
function sheriApplyExpenseRange(){sheriApplyDateRange(document.getElementById('expensePeriod')?.value||'all','expenseStartDate','expenseEndDate');}
function accLedgerIntegrity(endDate=null){
  const entries=(state.journalEntries||[]).filter(entry=>entry._serverConfirmed!==false),lines=state.journalLines||[],sales=state.sales||[];
  const totals=new Map(),linesByEntry=new Map(),entryById=new Map(entries.map(e=>[e.id,e]));
  const saleById=new Map(sales.map(s=>[s.id,s]));
  const accountCodeById=new Map((state.accounts||[]).map(a=>[a.id,String(a.code)]));
  const activeSources=new Map(),reversalsBySource=new Map();
  for(const e of entries){
    const entryDate=String(e.entry_date||e.created_at||'').slice(0,10);if(!e.voided&&e.source_type&&e.source_id&&(!endDate||entryDate<=endDate)){const key=e.source_type+'|'+e.source_id;activeSources.set(key,(activeSources.get(key)||0)+1);}
    if(!e.voided&&(!endDate||entryDate<=endDate)&&['sale_void','sale_cogs_void','accounting_correction','expense_delete','cash_entry_delete','purchase_void'].includes(e.source_type)&&e.source_id){
      if(!reversalsBySource.has(e.source_id))reversalsBySource.set(e.source_id,[]);
      reversalsBySource.get(e.source_id).push(e);
    }
  }
  for(const line of lines){
    const key=line.journal_entry_id,v=totals.get(key)||{count:0,debit:0,credit:0};
    v.count++;v.debit+=Number(line.debit||0);v.credit+=Number(line.credit||0);totals.set(key,v);
    if(!linesByEntry.has(key))linesByEntry.set(key,[]);
    linesByEntry.get(key).push(line);
  }
  const exactInverse=(original,reversal)=>{
    if(original.length<2||reversal.length!==original.length)return false;
    const counts=new Map();
    const sig=(account,debit,credit)=>String(account)+'|'+Math.round(Number(debit||0)*100)+'|'+Math.round(Number(credit||0)*100);
    for(const line of original){const k=sig(line.account_id,line.credit,line.debit);counts.set(k,(counts.get(k)||0)+1);}
    for(const line of reversal){const k=sig(line.account_id,line.debit,line.credit),n=counts.get(k)||0;if(!n)return false;if(n===1)counts.delete(k);else counts.set(k,n-1);}
    return counts.size===0;
  };
  const hasExactReversal=entry=>{
    const original=linesByEntry.get(entry.id)||[];
    const candidates=[...(reversalsBySource.get(entry.id)||[]),...(reversalsBySource.get(entry.source_id)||[])];
    for(const r of candidates){if(exactInverse(original,linesByEntry.get(r.id)||[]))return true;}
    return false;
  };
  const invalid=[];
  const addInvalid=(entry,reason,count=0,debit=0,credit=0)=>invalid.push({entry,count,debit,credit,difference:debit-credit,reason});
  const matchesExpected=(entry,expected)=>{
    const rows=linesByEntry.get(entry.id)||[];if(rows.length!==expected.length)return false;const used=new Set();
    return expected.every(want=>{const i=rows.findIndex((line,index)=>!used.has(index)&&
      (want.accountId?line.account_id===want.accountId:accountCodeById.get(line.account_id)===want.code)&&
      Math.abs(Number(line.debit||0)-Number(want.debit||0))<=0.005&&
      Math.abs(Number(line.credit||0)-Number(want.credit||0))<=0.005);
      if(i<0)return false;used.add(i);return true;});
  };
  const reportedDuplicates=new Set();
  for(const entry of entries){
    if(entry.voided||!entry.source_type||!entry.source_id)continue;
    const key=entry.source_type+'|'+entry.source_id;
    if((activeSources.get(key)||0)>1&&!reportedDuplicates.has(key)){
      reportedDuplicates.add(key);const v=totals.get(entry.id)||{count:0,debit:0,credit:0};
      addInvalid(entry,'Duplicate active journal postings exist for the same source',v.count,v.debit,v.credit);
    }
  }
  for(const entry of entries){
    const date=String(entry.entry_date||entry.created_at||'').slice(0,10);
    if(endDate&&date>endDate)continue;
    const v=totals.get(entry.id)||{count:0,debit:0,credit:0};
    const linesForEntry=linesByEntry.get(entry.id)||[];
    const hasReversal=hasExactReversal(entry);
    if(entry.voided&&!hasReversal){
      if(['sale','sale_cogs'].includes(entry.source_type))addInvalid(entry,'Voided POS journal has no matching active reversal',v.count,v.debit,v.credit);
      continue;
    }
    let reason=null;
    if(v.count<2||v.debit<=0||Math.abs(v.debit-v.credit)>0.005)reason='Journal entry is missing lines or is not balanced';
    if(!reason&&['sale','sale_cogs'].includes(entry.source_type)){
      const sale=saleById.get(entry.source_id);
      if(!sale&&!hasReversal)reason='POS journal has no matching source sale record or reversal';
      else if(sale){
        const expectedAmount=entry.source_type==='sale'?Number(sale.qty||0)*Number(sale.price||0):Number(sale.qty||0)*Number(sale.cost||0);
        const expected=entry.source_type==='sale'
          ?[{code:'1000',debit:expectedAmount,credit:0},{code:'4000',debit:0,credit:expectedAmount}]
          :[{code:'5000',debit:expectedAmount,credit:0},{code:'1200',debit:0,credit:expectedAmount}];
        const exact=expectedAmount>0&&linesForEntry.length===2&&expected.every(want=>linesForEntry.some(line=>
          accountCodeById.get(line.account_id)===want.code&&
          Math.abs(Number(line.debit||0)-want.debit)<=0.005&&
          Math.abs(Number(line.credit||0)-want.credit)<=0.005
        ));
        if(!reason&&sale.voided&&!hasReversal)reason='Voided POS sale has no matching active reversal';
        if(!reason&&!sale.voided&&(entry.voided||hasReversal))reason='Active POS sale has a voided or reversed journal';
        if(!reason&&!exact)reason='POS journal lines do not match the sale quantity, price or cost';
      }
    }
    if(reason)addInvalid(entry,reason,v.count,v.debit,v.credit);
  }
  // A balanced ledger can still omit an entire source posting. Check operational
  // source records independently so missing journals cannot disappear from the audit.
  for(const sale of sales){
    const date=String(sale.created_at||'').slice(0,10);
    if(sale.voided||(endDate&&date>endDate))continue;
    if(Number(sale.qty||0)*Number(sale.price||0)>0&&!activeSources.has('sale|'+sale.id))
      addInvalid({id:'missing-sale-'+sale.id,description:'Sale '+(sale.product_name_snapshot||''),source_type:'sale',source_id:sale.id,entry_date:date},'Source sale has no active revenue journal');
    if(sale.stock_applied&&Number(sale.qty||0)*Number(sale.cost||0)>0&&!activeSources.has('sale_cogs|'+sale.id))
      addInvalid({id:'missing-cogs-'+sale.id,description:'COGS '+(sale.product_name_snapshot||''),source_type:'sale_cogs',source_id:sale.id,entry_date:date},'Stock-applied sale has no active COGS journal');
  }
  for(const expense of state.expenses||[]){
    const date=String(expense.created_at||'').slice(0,10);if((endDate&&date>endDate)||Number(expense.amount||0)<=0)continue;
    const originals=entries.filter(e=>e.source_type==='expense'&&e.source_id===expense.id&&!e.voided&&(!endDate||String(e.entry_date||e.created_at||'').slice(0,10)<=endDate)),original=originals[0];
    const deletedAsOf=!!expense.deleted&&(!endDate||String(expense.deleted_at||'').slice(0,10)<=endDate);
    if(deletedAsOf){
      if(original&&!hasExactReversal(original)){const v=totals.get(original.id)||{count:0,debit:0,credit:0};addInvalid(original,'Deleted expense has no exact accounting reversal',v.count,v.debit,v.credit);}
      continue;
    }
    if(!activeSources.has('expense|'+expense.id)){
      addInvalid({id:'missing-expense-'+expense.id,description:'Expense '+(expense.description||''),source_type:'expense',source_id:expense.id,entry_date:date},'Active expense has no active expense journal');continue;
    }
    const linkedPaid=(state.payments||[]).filter(p=>p.source_type==='expense'&&p.source_id===expense.id&&p.direction==='payment').reduce((sum,p)=>sum+Number(p.amount||0),0);
    const usePayable=linkedPaid>0||['unpaid','partial'].includes(String(expense.payment_status||'').toLowerCase());
    const expected=usePayable
      ?[{code:'6000',debit:Number(expense.amount),credit:0},{code:'2050',debit:0,credit:Number(expense.amount)}]
      :[{code:'6000',debit:Number(expense.amount),credit:0},{code:'1000',debit:0,credit:Number(expense.amount)}];
    if(original&&(!matchesExpected(original,expected)||hasExactReversal(original))){
      const v=totals.get(original.id)||{count:0,debit:0,credit:0};addInvalid(original,'Expense journal does not match its amount or payment-liability treatment, or has already been reversed',v.count,v.debit,v.credit);
    }
  }
  for(const purchase of state.purchases||[]){
    const date=String(purchase.purchased_at||purchase.created_at||'').slice(0,10);
    if(purchase.voided_at||purchase.status!=='received'||(endDate&&date>endDate)||Number(purchase.total||0)<=0)continue;
    if(!activeSources.has('purchase|'+purchase.id))
      addInvalid({id:'missing-purchase-'+purchase.id,description:'Purchase '+(purchase.product_name_snapshot||''),source_type:'purchase',source_id:purchase.id,entry_date:date},'Received purchase has no active purchase journal');
  }
  for(const invoice of state.invoices||[]){
    const date=String(invoice.issue_date||invoice.created_at||'').slice(0,10);if((endDate&&date>endDate)||Number(invoice.total||0)<=0)continue;
    const entry=entries.find(e=>e.source_type==='invoice'&&e.source_id===invoice.id&&!e.voided);
    if(!activeSources.has('invoice|'+invoice.id)){addInvalid({id:'missing-invoice-'+invoice.id,description:'Invoice '+(invoice.invoice_number||''),source_type:'invoice',source_id:invoice.id,entry_date:date},'Invoice source has no active invoice journal');continue;}
    const items=Array.isArray(invoice.items)?invoice.items:[],discount=items.reduce((sum,item)=>sum+Number(item.discount||0),0);
    const gross=items.length?items.reduce((sum,item)=>sum+Number(item.qty||0)*Number(item.unit_price||0),0):Number(invoice.subtotal||0)+discount;
    const expected=[{code:'1100',debit:Number(invoice.total),credit:0},{code:'4000',debit:0,credit:gross},...(discount?[{code:'4050',debit:discount,credit:0}]:[]),...(Number(invoice.tax_amount||0)?[{code:'2100',debit:0,credit:Number(invoice.tax_amount)}]:[])];
    if(entry&&!matchesExpected(entry,expected)){const v=totals.get(entry.id)||{count:0,debit:0,credit:0};addInvalid(entry,'Invoice journal does not match its subtotal, discount, tax or accounts',v.count,v.debit,v.credit);}
  }
  for(const purchase of state.purchases||[]){
    const date=String(purchase.purchased_at||purchase.created_at||'').slice(0,10);if((endDate&&date>endDate)||purchase.status==='ordered'||Number(purchase.total||0)<=0)continue;
    const entry=entries.find(e=>e.source_type==='purchase'&&e.source_id===purchase.id&&!e.voided);
    if(!activeSources.has('purchase|'+purchase.id)){addInvalid({id:'missing-purchase-'+purchase.id,description:'Purchase '+(purchase.product_name_snapshot||''),source_type:'purchase',source_id:purchase.id,entry_date:date},'Received purchase has no active inventory/payable journal');continue;}
    if(entry&&!matchesExpected(entry,[{code:'1200',debit:Number(purchase.total),credit:0},{code:'2000',debit:0,credit:Number(purchase.total)}])){const v=totals.get(entry.id)||{count:0,debit:0,credit:0};addInvalid(entry,'Purchase journal does not match inventory and supplier payable',v.count,v.debit,v.credit);}
  }
  for(const bill of state.bills||[]){
    const date=String(bill.issue_date||bill.created_at||'').slice(0,10);if((endDate&&date>endDate)||Number(bill.total||0)<=0)continue;
    const entry=entries.find(e=>e.source_type==='bill'&&e.source_id===bill.id&&!e.voided);
    if(bill.purchase_id){
      const purchase=(state.purchases||[]).find(p=>p.id===bill.purchase_id);
      if(!purchase||purchase.status!=='received'||purchase.supplier_id!==bill.supplier_id||Math.abs(Number(purchase.total||0)-Number(bill.total||0))>0.005)addInvalid({id:'invalid-bill-purchase-'+bill.id,description:'Bill '+(bill.bill_number||''),source_type:'bill',source_id:bill.id,entry_date:date},'Bill does not match its linked received purchase');
      else if(entry){const v=totals.get(entry.id)||{count:0,debit:0,credit:0};addInvalid(entry,'Matched bill must not create a second inventory/payable journal',v.count,v.debit,v.credit);}
      continue;
    }
    if(!activeSources.has('bill|'+bill.id)){addInvalid({id:'missing-bill-'+bill.id,description:'Bill '+(bill.bill_number||''),source_type:'bill',source_id:bill.id,entry_date:date},'Bill source has no active bill journal');continue;}
    const billDebitAccountId=bill.debit_account_id||accAccountCode('1200')?.id;
    const expected=[{accountId:billDebitAccountId,debit:Number(bill.subtotal||0),credit:0},...(Number(bill.tax_amount||0)?[{code:'2110',debit:Number(bill.tax_amount),credit:0}]:[]),{code:'2000',debit:0,credit:Number(bill.total)}];
    if(entry&&!matchesExpected(entry,expected)){const v=totals.get(entry.id)||{count:0,debit:0,credit:0};addInvalid(entry,'Bill journal does not match its subtotal, input tax or payable accounts',v.count,v.debit,v.credit);}
  }
  for(const payment of state.payments||[]){
    const date=String(payment.payment_date||payment.created_at||'').slice(0,10);if((endDate&&date>endDate)||Number(payment.amount||0)<=0)continue;
    // Customer credit receipts are posted as sale_receipt journals keyed by payment.id.
    // Treat that canonical source as the payment's journal; otherwise the audit
    // creates a false missing-payment finding and can suggest a duplicate repair.
    const paymentJournals=entries.filter(e=>['payment','sale_receipt'].includes(e.source_type)&&e.source_id===payment.id&&!e.voided);
    const entry=paymentJournals[0]||null;
    if(paymentJournals.length>1){const v=paymentJournals.reduce((sum,e)=>{const t=totals.get(e.id)||{count:0,debit:0,credit:0};sum.count+=t.count;sum.debit+=t.debit;sum.credit+=t.credit;return sum;},{count:0,debit:0,credit:0});addInvalid({id:'duplicate-payment-journals-'+payment.id,description:'Payment '+(payment.reference||''),source_type:'payment',source_id:payment.id,entry_date:date},'Payment has multiple active payment/receipt journals',v.count,v.debit,v.credit);continue;}
    if(!entry){addInvalid({id:'missing-payment-'+payment.id,description:'Payment '+(payment.reference||''),source_type:'payment',source_id:payment.id,entry_date:date},'Payment source has no active payment journal');continue;}
    const amount=Number(payment.amount),expected=entry.source_type==='sale_receipt'
      ?[{accountId:payment.account_id,debit:amount,credit:0},{code:'1100',debit:0,credit:amount}]
      :payment.source_type==='expense'&&payment.direction==='payment'
      ?[{code:'2050',debit:amount,credit:0},{accountId:payment.account_id,debit:0,credit:amount}]
      :payment.source_type==='invoice'
        ?[{accountId:payment.account_id,debit:amount,credit:0},{code:'1100',debit:0,credit:amount}]
        :['bill','purchase'].includes(payment.source_type)
          ?[{code:'2000',debit:amount,credit:0},{accountId:payment.account_id,debit:0,credit:amount}]
          :payment.direction==='receipt'
            ?[{accountId:payment.account_id,debit:amount,credit:0},{code:'4100',debit:0,credit:amount}]
            :[{code:'6000',debit:amount,credit:0},{accountId:payment.account_id,debit:0,credit:amount}];
    if(entry&&!matchesExpected(entry,expected)){const v=totals.get(entry.id)||{count:0,debit:0,credit:0};addInvalid(entry,'Payment journal does not match its direction, amount or cash/bank account',v.count,v.debit,v.credit);}
  }
  for(const cash of (state.cashEntries||[]).filter(x=>!x.voided_at)){
    const date=String(cash.occurred_at||cash.created_at||'').slice(0,10);if((endDate&&date>endDate)||cash.kind==='transfer'||Number(cash.amount||0)<=0)continue;
    const entry=entries.find(e=>e.source_type==='cash_entry'&&e.source_id===cash.id&&!e.voided);
    if(!activeSources.has('cash_entry|'+cash.id)){addInvalid({id:'missing-cash-'+cash.id,description:'Cash movement '+(cash.description||''),source_type:'cash_entry',source_id:cash.id,entry_date:date},'Cash movement source has no active cash journal');continue;}
    const amount=Number(cash.amount),expected=cash.kind==='income'
      ?[{code:'1000',debit:amount,credit:0},{code:'4100',debit:0,credit:amount}]
      :[{code:'6000',debit:amount,credit:0},{code:'1000',debit:0,credit:amount}];
    if(entry&&(!matchesExpected(entry,expected)||hasExactReversal(entry))){const v=totals.get(entry.id)||{count:0,debit:0,credit:0};addInvalid(entry,'Cash movement journal does not match its kind, amount or accounts, or has been reversed',v.count,v.debit,v.credit);}
  }
  const deletedCashIds=new Set((state.auditLog||[]).filter(a=>a.entity_type==='cash_entry'&&a.action==='delete'&&(!endDate||String(a.created_at||'').slice(0,10)<=endDate)).map(a=>a.entity_id));
  for(const entry of entries.filter(e=>e.source_type==='cash_entry'&&deletedCashIds.has(e.source_id)&&(!endDate||String(e.entry_date||e.created_at||'').slice(0,10)<=endDate))){
    if(!hasExactReversal(entry)){const v=totals.get(entry.id)||{count:0,debit:0,credit:0};addInvalid(entry,'Deleted cash movement has no exact accounting reversal',v.count,v.debit,v.credit);}
  }
  const voidedCashIds=new Set((state.cashEntries||[]).filter(x=>x.voided_at).map(x=>x.id));
  for(const entry of entries.filter(e=>e.source_type==='cash_entry'&&voidedCashIds.has(e.source_id)&&(!endDate||String(e.entry_date||e.created_at||'').slice(0,10)<=endDate))){
    if(!hasExactReversal(entry)){const v=totals.get(entry.id)||{count:0,debit:0,credit:0};addInvalid(entry,'Voided cash movement has no exact accounting reversal',v.count,v.debit,v.credit);}
  }
  return {invalidCount:invalid.length,invalid};
}
function accReportTotals(startDate=null,endDate=null){
  const by={};for(const a of state.accounts||[])by[a.code]=0;
  const entries=new Map((state.journalEntries||[]).map(e=>[e.id,e]));
  const accounts=new Map((state.accounts||[]).map(a=>[a.id,a]));
  const reversedEntries=new Set((state.journalEntries||[])
    .filter(e=>!e.voided&&['sale_void','sale_cogs_void','accounting_correction','purchase_void'].includes(e.source_type))
    .map(e=>e.source_id));
  for(const line of state.journalLines||[]){
    const entry=entries.get(line.journal_entry_id);
    if(!entry||(entry.voided&&!reversedEntries.has(entry.id)&&!reversedEntries.has(entry.source_id)))continue;
    const date=String(entry.entry_date||entry.created_at||'').slice(0,10);
    if(endDate&&date>endDate)continue;
    if(startDate&&date<startDate)continue;
    const account=accounts.get(line.account_id);if(!account)continue;
    const raw=Number(line.debit||0)-Number(line.credit||0);
    const defaultSide=['liability','equity','income'].includes(account.type)?'credit':'debit';
    const normalSide=String(account.normal_balance||defaultSide).toLowerCase();
    by[account.code]+=normalSide==='credit'?-raw:raw;
  }
  return by;
}
function accStatementTotal(type,balances,naturalSide){
  return (state.accounts||[]).filter(a=>a.type===type).reduce((sum,a)=>{
    const defaultSide=['liability','equity','income'].includes(a.type)?'credit':'debit';
    const normalSide=String(a.normal_balance||defaultSide).toLowerCase();
    const value=Number(balances?.[a.code]||0);
    return sum+(normalSide===naturalSide?value:-value);
  },0);
}

const _v14_1_deleteExpense=deleteExpense;deleteExpense=async function(id){const e=state.expenses.find(x=>x.id===id);if(!e)return;const entryDate=String(e.created_at||'').slice(0,10)||accToday();if(accPeriodLocked(entryDate)||accPeriodLocked(accToday()))return alert('This expense cannot be deleted while its accounting period is locked.');await _v14_1_deleteExpense(id);if(!state.expenses.find(x=>x.id===id)?.deleted)return;try{await accEnsureBase();const amount=Number(e.amount||0);if(amount>0){const ex=accAccountCode('6000'),cash=accAccountCode('1000');await accPostEntry({date:entryDate,description:'Reverse deleted expense '+(e.description||''),sourceType:'expense_delete',sourceId:e.id,lines:[{accountId:cash.id,debit:amount},{accountId:ex.id,credit:amount}]});await accAudit('delete','expense',e.id,{amount})}}catch(err){console.warn('[Sheri accounting] expense reversal failed',err);alert(sheriLocalizedErrorMessage(err,'The expense was deleted, but its accounting reversal could not be posted. Review the ledger before retrying.','La dépense a été supprimée, mais sa contrepassation comptable n’a pas pu être effectuée. Vérifiez le grand livre avant de réessayer.','Amafaranga yakoreshejwe yasibwe, ariko inyandiko yo kubihindura mu ibaruramari ntiyakozwe. Banza urebe ibitabo mbere yo kongera kugerageza.','Gharama imefutwa, lakini ubatilishaji wake wa uhasibu haukuweza kuchapishwa. Kagua leja kabla ya kujaribu tena.'))}render()};
// Sale void accounting is handled atomically by sh ericeri_void_sale; no second reversal wrapper.

const _v14_1_addOSCashEntry=addOSCashEntry;addOSCashEntry=async function(){const before=state.cashEntries.length;await _v14_1_addOSCashEntry();if(state.cashEntries.length>before){const x=state.cashEntries[state.cashEntries.length-1];try{await accEnsureBase();const cash=accAccountCode('1000'),amount=Number(x.amount||0);if(amount>0&&x.kind==='income')await accPostEntry({date:String(x.occurred_at||sheriNow()).slice(0,10),description:x.description||'Cash income',sourceType:'cash_entry',sourceId:x.id,lines:[{accountId:cash.id,debit:amount},{accountId:accAccountCode('4100').id,credit:amount}]});else if(amount>0&&x.kind==='expense')await accPostEntry({date:String(x.occurred_at||sheriNow()).slice(0,10),description:x.description||'Cash expense',sourceType:'cash_entry',sourceId:x.id,lines:[{accountId:accAccountCode('6000').id,debit:amount},{accountId:cash.id,credit:amount}]});if(x.kind!=='transfer')await accAudit('create','cash_entry',x.id,{amount,kind:x.kind})}catch(err){console.warn('[Sheri accounting] cash entry failed',err);alert(sheriLocalizedErrorMessage(err,'The cash movement was saved, but its accounting entry could not be posted. Review the ledger before retrying.','Le mouvement de trésorerie a été enregistré, mais son écriture comptable n’a pas pu être effectuée. Vérifiez le grand livre avant de réessayer.','Igikorwa cy’amafaranga cyaranditswe, ariko inyandiko yacyo mu ibaruramari ntiyakozwe. Banza urebe ibitabo mbere yo kongera kugerageza.','Muamala wa fedha umehifadhiwa, lakini ingizo lake la uhasibu halikuweza kuchapishwa. Kagua leja kabla ya kujaribu tena.'))}}render()};
// Accounting-safe deletion overrides: reverse posted entries before removing source records.
deleteExpense=async function(id){
  if(!sheriCan('manage_team')||!sheriCan('manage_expenses'))return sheriToast('Only a Manager, Admin or Owner with expense access can delete expenses.','error');
  const expense=state.expenses.find(x=>x.id===id);if(!expense||expense.deleted)return;
  const reason=prompt(sheriLocalized('Reason for deleting this expense (required):','Motif de suppression de cette dépense (obligatoire) :','Impamvu yo gusiba aya mafaranga yakoreshejwe (ni ngombwa):','Sababu ya kufuta gharama hii (inahitajika):'));if(!reason||!reason.trim())return sheriToast('A reason is required to delete this expense.','error');
  if(!confirm(sheriLocalized('Delete this expense?\nReason: ','Supprimer cette dépense ?\nMotif : ','Ushaka gusiba aya mafaranga yakoreshejwe?\nImpamvu: ','Unataka kufuta gharama hii?\nSababu: ')+reason.trim()))return;
  const reversalDate=accToday();if(accPeriodLocked(reversalDate))return sheriToast('The current accounting period is locked. No deletion was made.','error');
  try{
    await accEnsureBase();const originals=(state.journalEntries||[]).filter(e=>e.source_type==='expense'&&e.source_id===expense.id&&!e.voided);
    if(originals.length!==1)throw new Error('A single active source expense journal was not found. The expense was not deleted; review the ledger first.');
    const original=originals[0],lines=(state.journalLines||[]).filter(l=>l.journal_entry_id===original.id);
    if(lines.length<2)throw new Error('The original expense journal is incomplete. The expense was not deleted.');
    await accPostEntry({date:reversalDate,description:'Reverse deleted expense '+(expense.description||''),sourceType:'expense_delete',sourceId:expense.id,lines:lines.map(l=>({accountId:l.account_id,debit:Number(l.credit||0),credit:Number(l.debit||0),memo:'Reversal: '+(l.memo||expense.description||'expense')}))});
    expense.deleted=true;expense.deleted_at=sheriNow();expense.deleted_by=session?.user?.id||null;expense.delete_reason=reason.trim();
    await sheriPut('expenses',id,{merchant_id:state.merchant.id,record:{...expense}});await sheriSaveSnapshot();
    await sheriQueue({type:'expense_delete',id,merchant_id:state.merchant.id,reason:reason.trim(),deleted_at:expense.deleted_at,deleted_by:expense.deleted_by});
    await accAudit('delete','expense',id,{reason:reason.trim(),description:expense.description,amount:expense.amount,reversal_date:reversalDate});
    if(navigator.onLine)await sheriSyncOutbox();render();
  }catch(err){console.warn('[AIBOS accounting] expense deletion blocked',err);sheriToast(sheriLocalizedErrorMessage(err,'Expense deletion failed; no source record was removed.','La suppression de la dépense a échoué; aucune donnée source n’a été supprimée.','Gusiba amafaranga yakoreshejwe byanze; nta makuru y’inkomoko yasibwe.','Kufuta gharama kumeshindwa; hakuna rekodi ya chanzo iliyofutwa.'),'error');}
};
deleteOSCash=async function(id){
  if(!sheriCan('manage_team')||!sheriCan('manage_finance'))return sheriToast('Only a Manager, Admin or Owner with finance access can void cash movements.','error');
  const cash=state.cashEntries.find(x=>x.id===id);if(!cash||cash.voided_at)return;
  const reason=prompt(sheriLocalized('Reason for voiding this cash movement (required):','Motif de l’annulation de ce mouvement de trésorerie (obligatoire) :','Impamvu yo guhagarika iki gikorwa cy’amafaranga (ni ngombwa):','Sababu ya kubatilisha muamala huu wa fedha (inahitajika):'));if(!reason||reason.trim().length<3)return sheriToast(sheriLocalized('A clear reason is required.','Un motif clair est obligatoire.','Harakenewe impamvu isobanutse.','Sababu iliyo wazi inahitajika.'),'error');
  if(!confirm(sheriLocalized('Void this cash movement? The original record will be retained.\nReason: ','Annuler ce mouvement de trésorerie ? L’enregistrement original sera conservé.\nMotif : ','Guhagarika iki gikorwa cy’amafaranga? Inyandiko y’umwimerere izagumana.\nImpamvu: ','Unataka kubatilisha muamala huu wa fedha? Rekodi ya awali itahifadhiwa.\nSababu: ')+reason.trim()))return;
  const reversalDate=accToday();if(accPeriodLocked(reversalDate))return sheriToast(sheriLocalized('The current accounting period is locked. No void was made.','La période comptable actuelle est verrouillée. Aucune annulation n’a été effectuée.','Igihe cy’ibaruramari kirafunze. Nta gikorwa cyahagaritswe.','Kipindi cha sasa cha uhasibu kimefungwa. Hakuna muamala uliobatilishwa.'),'error');
  try{
    await accEnsureBase();const originals=(state.journalEntries||[]).filter(e=>e.source_type==='cash_entry'&&e.source_id===cash.id&&!e.voided);
    if(cash.kind!=='transfer'&&originals.length!==1)throw new Error('A single active cash-movement journal was not found. The cash record was not voided; review the ledger first.');
    if(originals.length>1)throw new Error('Duplicate active cash journals exist. The cash record was not voided.');
    if(originals.length===1){
      const original=originals[0],lines=(state.journalLines||[]).filter(l=>l.journal_entry_id===original.id);
      if(lines.length<2)throw new Error('The original cash journal is incomplete. The cash record was not voided.');
      await accPostEntry({date:reversalDate,description:'Reverse voided cash movement '+(cash.description||''),sourceType:'cash_entry_delete',sourceId:cash.id,lines:lines.map(l=>({accountId:l.account_id,debit:Number(l.credit||0),credit:Number(l.debit||0),memo:'Reversal: '+(l.memo||cash.description||'cash movement')}))});
    }
    cash.voided_at=sheriNow();cash.voided_by=session?.user?.id||null;cash.voided_by_name=sheriCurrentActor();cash.void_reason=reason.trim();
    await sheriPut('cashEntries',cash.id,{merchant_id:state.merchant.id,record:{...cash}});await sheriSaveSnapshot();
    await sheriQueue({type:'cash_void',id:cash.id,merchant_id:state.merchant.id,voided_at:cash.voided_at,voided_by:cash.voided_by,voided_by_name:cash.voided_by_name,void_reason:cash.void_reason});
    await accAudit('void','cash_entry',id,{reason:reason.trim(),amount:cash.amount,kind:cash.kind,reversal_date:reversalDate});
    if(navigator.onLine)await sheriSyncOutbox();render();
    sheriToast(sheriLocalized('Cash movement voided. The original record and reversal have been retained.','Mouvement de trésorerie annulé. L’enregistrement original et la contrepassation ont été conservés.','Igikorwa cy’amafaranga cyahagaritswe. Inyandiko y’umwimerere n’iyikosora byagumishijwe.','Muamala wa fedha umebatilishwa. Rekodi ya awali na ubadilishaji vimehifadhiwa.'),'success');
  }catch(err){console.warn('[AIBOS accounting] cash void blocked',err);sheriToast(sheriLocalizedErrorMessage(err,'Cash movement could not be voided; no source record was removed.','Le mouvement de trésorerie n’a pas pu être annulé ; aucune donnée source n’a été supprimée.','Igikorwa cy’amafaranga nticyashoboye guhagarikwa; nta makuru y’inkomoko yasibwe.','Muamala wa fedha haukuweza kubatilishwa; hakuna rekodi ya chanzo iliyofutwa.'),'error');}
};
function sheriHideInternalAccountingUi(){
  const hideSelectors=['#money .top .btn[onclick="accRebuildFromOperations()"]','#accAccountingStatus','#reports .top .btn[onclick="accValidateLedger()"]'];
  hideSelectors.forEach(sel=>document.querySelectorAll(sel).forEach(el=>el.style.display='none'));
  document.querySelectorAll('#money > .card.section').forEach(card=>{
    if(card.querySelector('#accOpeningAccount'))card.style.display='none';
  });
  // General Ledger is now a first-class report tile; keep it available to the report launcher.
}
function sheriOpenStatement(id,title){
 const root=document.getElementById('reports'),target=document.getElementById(id),grid=target?.closest('.statement-grid'),card=target?.closest('.statement-card');
 if(!root||!target||!grid||!card)return;
 root.classList.add('statement-open');
 const detailBar=document.getElementById('statementDetailBar'),sharedTools=document.getElementById('statementSharedTools');
 document.getElementById('statementDetailTitle').textContent=sheriDocumentAutoText(title);
 card.prepend(sharedTools);
 card.prepend(detailBar);
 detailBar.style.display='flex';
 sharedTools.style.display='block';
 document.querySelectorAll('#reports .statement-grid').forEach(g=>g.classList.toggle('statement-single',g===grid));
 document.querySelectorAll('#reports .statement-card').forEach(c=>c.classList.toggle('statement-active',c===card));
 grid.style.display='block';
 card.style.display='block';
 detailBar.scrollIntoView({behavior:'auto',block:'start'});
}
function sheriCloseStatement(){
 const root=document.getElementById('reports');if(!root)return;
 const detailBar=document.getElementById('statementDetailBar'),sharedTools=document.getElementById('statementSharedTools');
 document.getElementById('statementDetailBarHome').append(detailBar);
 document.getElementById('statementSharedToolsHome').append(sharedTools);
 root.classList.remove('statement-open');
 detailBar.style.display='none';
 sharedTools.style.display='';
 document.querySelectorAll('#reports .statement-grid').forEach(g=>{g.classList.remove('statement-single');g.style.display='';});
 document.querySelectorAll('#reports .statement-card').forEach(c=>{c.classList.remove('statement-active');c.style.display='';});
}
function toggleExportMenu(btn){document.querySelectorAll('.export-wrap.open').forEach(x=>x.classList.remove('open'));btn.parentElement.classList.toggle('open')}
document.addEventListener('click',e=>{if(!e.target.closest('.export-wrap'))document.querySelectorAll('.export-wrap.open').forEach(x=>x.classList.remove('open'))});
async function exportStatement(id,title,kind){
  const el=document.getElementById(id);if(!el)return;
  const locale=sheriDocumentLocale(),docTitle=sheriDocumentAutoText(title||'Report');
  const filename=(docTitle||'report').replace(/[^a-z0-9]+/gi,'-').toLowerCase()+'-'+new Date().toISOString().slice(0,10);
  const rows=[
    [sheriDocumentAutoText('Business'),state.merchant?.name||sheriDocumentAutoText('Business')],
    [sheriDocumentAutoText('Statement'),docTitle],
    [sheriDocumentAutoText('Reporting period'),(sheriReportStart||sheriDocumentAutoText('Beginning'))+' – '+(sheriReportEnd||sheriDocumentDate(new Date()))],
    [sheriDocumentAutoText('Currency'),state.merchant?.currency||''],
    ...Array.from(el.querySelectorAll('.row')).map(r=>Array.from(r.children).map(c=>c.textContent.trim()))
  ];
  try{
    if(kind==='xlsx'){
      await sheriEnsureXlsx();
      const ws=XLSX.utils.aoa_to_sheet(rows),wb=XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb,ws,docTitle.slice(0,31));
      const bytes=XLSX.write(wb,{bookType:'xlsx',type:'array'});
      const preview=sheriDocumentShell(XLSX.utils.sheet_to_html(ws));
      downloadBlob(new Blob([bytes],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}),filename+'.xlsx',preview);return;
    }
    if(kind==='doc'){
      const html='<html lang="'+esc(locale)+'"><head><meta charset="utf-8"><title>'+esc(docTitle)+'</title></head><body><h2>'+esc(state.merchant?.name||sheriDocumentAutoText('Business'))+' — '+esc(docTitle)+'</h2>'+el.innerHTML+'</body></html>';
      downloadBlob(new Blob(['\\ufeff',html],{type:'application/msword'}),filename+'.doc');return;
    }
    if(kind==='pdf'){
      await sheriEnsurePdf();
      const d=new window.jspdf.jsPDF();if(typeof d.setLanguage==='function')d.setLanguage(locale);d.setProperties({title:docTitle});
      d.text(String(state.merchant?.name||sheriDocumentAutoText('Business'))+' — '+docTitle,14,15);
      const body=rows.slice(1);
      d.autoTable({startY:22,head:[[sheriDocumentAutoText('Item'),sheriDocumentAutoText('Amount')]],body:body.length?body:[['',sheriDocumentAutoText('No data')]],styles:{fontSize:9}});
      downloadBlob(d.output('blob'),filename+'.pdf');return;
    }
  }catch(error){
    console.warn('[AIBOS export] Statement export using local fallback',error);
    if(kind==='pdf'){
      const table='<table><thead><tr>'+rows[0].map(x=>'<th>'+esc(x)+'</th>').join('')+'</tr></thead><tbody>'+rows.slice(1).map(row=>'<tr>'+row.map(x=>'<td>'+esc(x)+'</td>').join('')+'</tr>').join('')+'</tbody></table>';
      return sheriPdfOfflineFallback(docTitle,table,filename+'.pdf');
    }
    if(kind==='xlsx'){
      const csv=rows.map(row=>row.map(value=>{const cell=String(value??'');return /[",\\n]/.test(cell)?'"'+cell.replace(/"/g,'""')+'"':cell}).join(',')).join('\\n');
      const table='<table><tbody>'+rows.map(row=>'<tr>'+row.map(value=>'<td>'+esc(value)+'</td>').join('')+'</tr>').join('')+'</tbody></table>';
      downloadBlob(new Blob([csv],{type:'text/csv;charset=utf-8'}),filename+'.csv',sheriDocumentShell(table));
      sheriToast(sheriDocumentText('Spreadsheet library unavailable. A CSV copy was prepared offline.','Bibliothèque tableur indisponible. Une copie CSV a été préparée hors ligne.','Porogaramu ya Excel ntiboneka. Kopi ya CSV yateguwe udafite internet.','Maktaba ya lahajedwali haipatikani. Nakala ya CSV imetayarishwa nje ya mtandao.'),'warning');
      return;
    }
    alert(sheriLocalizedErrorMessage(error,'Could not export this statement. Please try again.','Impossible d’exporter cet état. Veuillez réessayer.','Ntibyashobotse kohereza iyi raporo. Ongera ugerageze.','Imeshindwa kuhamisha taarifa hii. Tafadhali jaribu tena.'));
  }
}
function accCashFlowForPeriod(startDate,endDate){
  const cashIds=new Set((state.accounts||[]).filter(a=>['1000','1010','1020'].includes(String(a.code))||(state.bankAccounts||[]).some(b=>b.account_id===a.id)).map(a=>a.id));
  const accounts=new Map((state.accounts||[]).map(a=>[a.id,a]));
  const reversedEntries=new Set((state.journalEntries||[]).filter(e=>!e.voided&&['sale_void','sale_cogs_void','accounting_correction','purchase_void'].includes(e.source_type)).map(e=>e.source_id));
  const linesByEntry=new Map();
  for(const line of state.journalLines||[]){
    if(!linesByEntry.has(line.journal_entry_id))linesByEntry.set(line.journal_entry_id,[]);
    linesByEntry.get(line.journal_entry_id).push(line);
  }
  const flows={
    operating:{inflows:0,outflows:0,net:0},
    investing:{inflows:0,outflows:0,net:0},
    financing:{inflows:0,outflows:0,net:0},
    unclassified:{inflows:0,outflows:0,net:0}
  };
  let opening=0,closing=0;
  const classifyAccount=account=>{
    if(!account)return 'unclassified';
    const type=String(account.type||'').toLowerCase();
    const balanceClass=String(account.balance_sheet_class||'').toLowerCase();
    if(['income','other_income','cogs','expense'].includes(type))return 'operating';
    if(type==='equity')return 'financing';
    if(type==='asset'||type==='liability'){
      if(balanceClass==='current')return 'operating';
      if(balanceClass==='non_current')return type==='asset'?'investing':'financing';
    }
    return 'unclassified';
  };
  const addFlow=(classification,amount)=>{
    const bucket=flows[classification]||flows.unclassified;
    if(amount>0.005)bucket.inflows+=amount;
    else if(amount< -0.005)bucket.outflows+=Math.abs(amount);
  };
  for(const entry of state.journalEntries||[]){
    if(entry.voided&&!reversedEntries.has(entry.id)&&!reversedEntries.has(entry.source_id))continue;
    const date=String(entry.entry_date||entry.created_at||'').slice(0,10);
    const lines=linesByEntry.get(entry.id)||[];
    const cashLines=lines.filter(line=>cashIds.has(line.account_id));
    if(!cashLines.length)continue;
    const cashDebit=cashLines.reduce((sum,line)=>sum+Number(line.debit||0),0);
    const cashCredit=cashLines.reduce((sum,line)=>sum+Number(line.credit||0),0);
    const cashChange=cashDebit-cashCredit;
    if(startDate&&date<startDate)opening+=cashChange;
    if(!endDate||date<=endDate)closing+=cashChange;
    const inRange=(!startDate||date>=startDate)&&(!endDate||date<=endDate);
    if(!inRange)continue;
    // Classify each non-cash counterpart independently. This handles compound
    // entries and keeps transfers between cash-equivalent accounts out of cash flow.
    const counterpartLines=lines.filter(line=>!cashIds.has(line.account_id));
    let allocatedCashChange=0;
    for(const line of counterpartLines){
      const counterpartCashChange=Number(line.credit||0)-Number(line.debit||0);
      if(Math.abs(counterpartCashChange)<=0.005)continue;
      addFlow(classifyAccount(accounts.get(line.account_id)),counterpartCashChange);
      allocatedCashChange+=counterpartCashChange;
    }
    // Any unmatched cash movement remains visible as unclassified; never silently drop it.
    const unallocated=cashChange-allocatedCashChange;
    if(Math.abs(unallocated)>0.005)addFlow('unclassified',unallocated);
  }
  for(const bucket of Object.values(flows))bucket.net=bucket.inflows-bucket.outflows;
  const inflows=Object.values(flows).reduce((sum,bucket)=>sum+bucket.inflows,0);
  const outflows=Object.values(flows).reduce((sum,bucket)=>sum+bucket.outflows,0);
  const net=inflows-outflows;
  return{...flows,inflows,outflows,net,opening,closing,reconciliationDifference:opening+net-closing};
}
function renderReports(){sheriHideInternalAccountingUi();if(!state.merchant||!document.getElementById('reports'))return;const reportStart=sheriReportStart,reportEnd=sheriReportEnd||sheriLocalDateKey(new Date());
  // If the accounting migration is not installed yet, never present zeroes when
  // operational records already contain real business activity. Use the same
  // source-of-truth calculations as Dashboard until ledger data exists.
  const hasOperationalActivity=(state.sales||[]).length+(state.expenses||[]).length+(state.purchases||[]).length+(state.payments||[]).length+(state.cashEntries||[]).length>0;
  const ledgerReady=Array.isArray(state.accounts)&&state.accounts.some(a=>a.active!==false)&&Array.isArray(state.journalEntries)&&Array.isArray(state.journalLines)&&(state.journalLines.length>0||(!hasOperationalActivity&&state.journalEntries.length===0));
  if(!ledgerReady){
    const salesInRange=(state.sales||[]).filter(x=>!x.voided&&sheriDateInReportRange(x.created_at)),expensesInRange=(state.expenses||[]).filter(x=>!x.deleted&&sheriDateInReportRange(x.created_at)),cashEntriesInRange=(state.cashEntries||[]).filter(x=>sheriDateInReportRange(x.occurred_at||x.created_at)),cashNetInRange=cashEntriesInRange.reduce((sum,x)=>sum+(x.kind==='income'?Number(x.amount||0):x.kind==='expense'?-Number(x.amount||0):0),0),paymentsInRange=(state.payments||[]).filter(x=>sheriDateInReportRange(x.payment_date||x.created_at)),inc=salesInRange.reduce((s,x)=>s+x.qty*x.price,0),cg=salesInRange.reduce((s,x)=>s+x.qty*(x.cost??0),0),ex=expensesInRange.reduce((s,x)=>s+s.amount,0),net=inc-cg-ex,inv=osInventoryValue();
    document.getElementById('reportMetrics').innerHTML=[['Revenue',money(inc),''],[sheriLocalized('Net profit','Bénéfice net','Inyungu nyakuri','Faida halisi'),money(net),net>=0?'good':'bad'],['Inventory',money(inv),''],['Transactions',String(salesInRange.length),'']].map(x=>`<div class="card"><div class="label">${x[0]}</div><div class="metric ${x[2]||''}">${x[1]}</div></div>`).join('');
    document.getElementById('accPL').innerHTML=`<div class="row"><span>Revenue</span><b>${money(inc)}</b></div><div class="row"><span>COGS</span><b>${money(cg)}</b></div><div class="row"><span>Gross profit</span><b>${money(inc-cg)}</b></div><div class="row"><span>Operating expenses</span><b>${money(ex)}</b></div><div class="row"><span>Net profit</span><b>${money(net)}</b></div><div class="sub" style="margin-top:10px">Showing operational business totals. The locally cached accounting ledger is incomplete. Operational totals are shown; trial balance, general ledger and audit details are withheld until the complete ledger snapshot is available.</div>`;
    document.getElementById('accBS').innerHTML=`<div class="row"><span>Inventory at cost</span><b>${money(inv)}</b></div><div class="row"><span>Cash movement in selected period</span><b>${money(cashNetInRange)}</b></div><div class="sub" style="margin-top:10px">Balance-sheet accounts are not yet available. No missing value is being invented.</div>`;
    document.getElementById('accCF').innerHTML=`<div class="row"><span>Cash movements net</span><b>${money(cashNetInRange)}</b></div><div class="row"><span>Customer receipts recorded</span><b>${money(paymentsInRange.filter(x=>x.direction==='receipt').reduce((s,x)=>s+Number(x.amount||0),0))}</b></div><div class="row"><span>Supplier / expense payments recorded</span><b>${money(paymentsInRange.filter(x=>x.direction==='payment').reduce((s,x)=>s+Number(x.amount||0),0))}</b></div>`;
    document.getElementById('accTB').innerHTML='<div class="empty">Local ledger snapshot is incomplete; this report is withheld rather than displaying invented figures.</div>';document.getElementById('accGL').innerHTML='<div class="empty">Accounting ledger not installed yet.</div>';document.getElementById('accAudit').innerHTML='<div class="empty">Audit trail will appear after accounting setup.</div>';
    // The incomplete-ledger fallback must not hide the only safe repair path.
    // Offer it only when an authoritative online snapshot and finance approval
    // are present, and only for source types the repair routine can rebuild.
    const fallbackRepairButton=document.getElementById('accReconcileButton');
    if(fallbackRepairButton){
      const canReviewFallback=navigator.onLine&&accServerSnapshotAuthoritative&&
        sheriCan('manage_finance')&&sheriCan('view_financial_reports');
      const fallbackAudit=canReviewFallback?accLedgerIntegrity(reportEnd):null;
      const repairableFallback=!!fallbackAudit?.invalid?.some(item=>
        ['sale','sale_cogs','expense','payment','purchase'].includes(item.entry?.source_type));
      fallbackRepairButton.style.display=repairableFallback?'inline-flex':'none';
      fallbackRepairButton.textContent=sheriLocalized('Review and repair missing ledger entries','Examiner et réparer les écritures manquantes','Genzura kandi ukosore inyandiko z’ibaruramari zabuze','Kagua na urekebishe rekodi za leja zinazokosekana');
    }
    return;
  }
  const integrity=accLedgerIntegrity(reportEnd);
  const pendingLedgerEntries=(state.journalEntries||[]).filter(entry=>entry._serverConfirmed===false&&!entry.voided&&sheriDateInReportRange(entry.entry_date||entry.created_at));
  const reconcileButton=document.getElementById('accReconcileButton');
  if(reconcileButton){reconcileButton.style.display=integrity.invalidCount&&accServerSnapshotAuthoritative&&sheriCan('manage_finance')&&sheriCan('view_financial_reports')?'inline-flex':'none';reconcileButton.textContent=sheriPendingText('Review and repair ledger');}
  const integrityNotice=integrity.invalidCount?'<div class="sub" style="margin:8px 0;padding:9px;border:1px solid #dc2626;border-radius:8px;color:#991b1b;background:#fef2f2">Financial statements are NOT reconciled: '+integrity.invalidCount+' server-confirmed journal entr'+(integrity.invalidCount===1?'y has':'ies have')+' missing, duplicated, mismatched or unbalanced postings. Review the General Ledger before relying on these totals.</div>':'';
  const pendingLedgerNotice=pendingLedgerEntries.length?'<div class="sub" style="margin:8px 0;padding:9px;border:1px solid #d97706;border-radius:8px;color:#92400e;background:#fffbeb">'+pendingLedgerEntries.length+' journal entr'+(pendingLedgerEntries.length===1?'y is':'ies are')+' saved on this device but not yet confirmed by the server. They are excluded from the server-ledger integrity count and the statements remain unverified until synchronization completes.</div>':'';
  const b=accReportTotals(reportStart,reportEnd),bs=accReportTotals(null,reportEnd);
  const income=accStatementTotal('income',b,'credit');const salesRevenue=Number(b['4000']||0)-Number(b['4050']||0);const otherIncome=income-salesRevenue;
  const cogs=accStatementTotal('cogs',b,'debit');
  const totalExpenses=accStatementTotal('expense',b,'debit');
  const taxExpenseAccount=(state.accounts||[]).find(a=>String(a.code)==='6100'&&a.type==='expense');
  const taxExpense=taxExpenseAccount?Number(b[taxExpenseAccount.code]||0)*(String(taxExpenseAccount.normal_balance||'debit').toLowerCase()==='debit'?1:-1):0;
  const exp=totalExpenses-taxExpense;
  const profitBeforeTax=salesRevenue-cogs+otherIncome-exp;
  const net=profitBeforeTax-taxExpense;
  const assets=accStatementTotal('asset',bs,'debit');
  // Reconcile the inventory control account to every product's stock × saved unit-cost subledger, including inactive products that still carry stock.
  const inventoryLedgerBalance=Number(bs['1200']||0);
  const inventorySubledgerValue=(state.products||[]).reduce((sum,p)=>sum+(Number(p.stock)||0)*(Number(p.cost)||0),0);
  const inventoryDifference=inventorySubledgerValue-inventoryLedgerBalance;
  const inventoryReconciliationApplicable=reportEnd===sheriLocalDateKey(new Date());
  const liab=accStatementTotal('liability',bs,'credit');
  const cumulativeNet=accStatementTotal('income',bs,'credit')-accStatementTotal('cogs',bs,'debit')-accStatementTotal('expense',bs,'debit');
  const equity=accStatementTotal('equity',bs,'credit')+cumulativeNet;
  const balanceDifference=assets-(liab+equity);
  const inventoryReconciliationNotice=!inventoryReconciliationApplicable?'<div class="sub" style="margin:8px 0;padding:9px;border:1px solid #d97706;border-radius:8px;color:#92400e;background:#fffbeb">'+sheriLocalized('Historical inventory valuation is not available for this report end date. Current product stock cannot be compared with a historical ledger balance, so these statements are NOT fully verified.','La valorisation historique du stock n’est pas disponible pour cette date de rapport. Le stock actuel ne peut pas être comparé à un solde comptable historique ; ces états ne sont donc PAS entièrement vérifiés.','Agaciro k’ububiko ko ku itariki yashize ntikaboneka. Ububiko bw’ubu ntibushobora kugereranywa na konti yo mu gihe cyashize; izi raporo NTIZIRAGENZURWA neza.')+'</div>':(accServerSnapshotRefreshing&&accServerSnapshotAuthoritative===true)?'<div class="sub" style="margin:8px 0;padding:9px;border:1px solid #94a3b8;border-radius:8px;color:#475569;background:#f8fafc">'+sheriLocalized('A new financial transaction was detected. Updating the ledger and statements…','Une nouvelle opération financière a été détectée. Actualisation du grand livre et des états…','Hamenyekanye igikorwa gishya cy’imari. Turimo kuvugurura igitabo n’inyandiko z’imari…')+'</div>':accServerSnapshotAuthoritative!==true?'<div class="sub" style="margin:8px 0;padding:9px;border:1px solid #d97706;border-radius:8px;color:#92400e;background:#fffbeb">'+sheriLocalized('Inventory valuation has not yet been verified against a complete server ledger snapshot. Cached figures are provisional; refresh is still in progress or incomplete.','La valorisation du stock n’a pas encore été vérifiée à partir d’un instantané comptable complet du serveur. Les chiffres en cache sont provisoires ; actualisation en cours ou incomplète.','Agaciro k’ububiko ntikaragenzurwa hakoreshejwe amakuru yuzuye yo kuri seriveri. Imibare ibitswe muri cache ni iy’agateganyo; kuvugurura biracyakomeje cyangwa ntibyuzuye.')+'</div>':Math.abs(inventoryDifference)>0.005?'<div class="sub" style="margin:8px 0;padding:9px;border:1px solid #dc2626;border-radius:8px;color:#991b1b;background:#fef2f2">'+sheriLocalized('Inventory valuation does not reconcile: product stock × saved unit cost is '+money(inventorySubledgerValue)+'; inventory control account 1200 is '+money(inventoryLedgerBalance)+'; difference is '+money(inventoryDifference)+'. Do not rely on these statements until reconciled.','La valorisation du stock ne concorde pas : quantité en stock × coût unitaire enregistré = '+money(inventorySubledgerValue)+' ; compte de stock 1200 = '+money(inventoryLedgerBalance)+' ; écart = '+money(inventoryDifference)+'. Ne vous fiez pas à ces états avant rapprochement.','Agaciro k’ububiko ntikaringaniye: ingano iri mu bubiko × igiciro cy’igura cyanditse = '+money(inventorySubledgerValue)+'; konti y’ububiko 1200 = '+money(inventoryLedgerBalance)+'; itandukaniro = '+money(inventoryDifference)+'. Ntukishingikirize kuri izi raporo mbere yo kubihuza.')+'</div>':'';
  const trialBalanceDifference=(state.accounts||[]).reduce((sum,a)=>{const normalSide=String(a.normal_balance||(['liability','equity','income'].includes(a.type)?'credit':'debit')).toLowerCase(),balance=Number(bs[a.code]||0);return sum+(normalSide==='debit'?balance:-balance)},0);
  const trialBalanceNotice=Math.abs(trialBalanceDifference)>0.005?'<div class="sub" style="margin:8px 0;padding:9px;border:1px solid #dc2626;border-radius:8px;color:#991b1b;background:#fef2f2">'+sheriLocalized('Trial Balance is out of balance by '+money(trialBalanceDifference)+'.','La balance générale présente un écart de '+money(trialBalanceDifference)+'.','Igereranya ry’amadeni n’inguzanyo ntiringaniye; ikinyuranyo ni '+money(trialBalanceDifference)+'.')+'</div>':'';
  const refreshNotice=sheriAccountingRefreshError?'<div class="sub" style="margin:8px 0;padding:9px;border:1px solid #d97706;border-radius:8px;color:#92400e;background:#fffbeb">The latest server ledger refresh was incomplete. These figures may be cached and are NOT verified. '+esc(sheriAccountingRefreshError)+'</div>':'';
  const serverSnapshotNotice=''; // Included in the single inventory/server-snapshot notice above; avoid duplicate flashing banners.
  const balanceNotice=Math.abs(balanceDifference)>0.005?'<div class="sub" style="margin:8px 0;padding:9px;border:1px solid #dc2626;border-radius:8px;color:#991b1b;background:#fef2f2">Balance Sheet does not balance. Assets minus liabilities and equity = '+money(balanceDifference)+'. Do not rely on this statement until the journal is corrected.</div>':'';
  const syncPending=Number(sheriSyncQueued||0)>0||!navigator.onLine;
  const syncNotice=syncPending?'<div class="sub" style="margin:8px 0;padding:9px;border:1px solid #d97706;border-radius:8px;color:#92400e;background:#fffbeb">Some transactions are still waiting to synchronize. These figures include only data currently available on this device and are NOT yet server-verified.</div>':'';
  const cashFlow=accCashFlowForPeriod(reportStart,reportEnd);
  const cashFlowNotice=Math.abs(cashFlow.reconciliationDifference)>0.005?'<div class="sub" style="margin:8px 0;padding:9px;border:1px solid #dc2626;border-radius:8px;color:#991b1b;background:#fef2f2">'+sheriLocalized('Cash and cash equivalents do not reconcile. Difference: '+money(cashFlow.reconciliationDifference)+'. Review cash and bank journal lines before relying on these statements.','La trésorerie et les équivalents de trésorerie ne concordent pas. Écart : '+money(cashFlow.reconciliationDifference)+'. Vérifiez les écritures de caisse et de banque avant de vous fier à ces états.','Amafaranga ari mu bubiko na banki ntahura. Itandukaniro: '+money(cashFlow.reconciliationDifference)+'. Banza ugenzure inyandiko za cash na banki.')+'</div>':'';
  const statementNotice=integrityNotice+pendingLedgerNotice+inventoryReconciliationNotice+trialBalanceNotice+balanceNotice+cashFlowNotice+refreshNotice+syncNotice+serverSnapshotNotice;
  const cashFlowClassificationNotice=(cashFlow.unclassified.inflows+cashFlow.unclassified.outflows)>0.005?'<div class="sub" style="margin:8px 0;padding:9px;border:1px solid #d97706;border-radius:8px;color:#92400e;background:#fffbeb">'+sheriLocalized('Some cash movements are linked to accounts without a cash-flow classification. Review those account classifications before relying on category totals.','Certains mouvements de trésorerie sont liés à des comptes sans classification des flux. Vérifiez la classification de ces comptes avant de vous fier aux totaux par catégorie.','Hari amafaranga yagiye cyangwa yinjiye anyuze kuri konti zitarashyirwa mu byiciro by’imigendekere y’amafaranga. Banza uzishyire mu byiciro mbere yo kwishingikiriza ku mibare rusange.')+'</div>':'';
  // Financial statement presentation: four-language labels; calculations and journal logic remain unchanged.
const statementsVerified=integrity.invalidCount===0&&inventoryReconciliationApplicable&&Math.abs(inventoryDifference)<=0.005&&Math.abs(trialBalanceDifference)<=0.005&&Math.abs(balanceDifference)<=0.005&&(cashFlow.unclassified.inflows+cashFlow.unclassified.outflows)<=0.005&&Math.abs(cashFlow.reconciliationDifference)<=0.005&&!sheriAccountingRefreshError&&!syncPending&&!accServerSnapshotRefreshing&&accServerSnapshotAuthoritative===true;document.getElementById('reportMetrics').innerHTML=(statementNotice?'<div style="grid-column:1/-1">'+statementNotice+'</div>':'')+[[sheriLocalized('Net sales revenue','Chiffre d’affaires net','Amafaranga yinjijwe mu igurisha'),money(salesRevenue),''],['Net profit',money(net),net>=0?'good':'bad'],[sheriLocalized('Assets','Actifs','Umutungo','Mali'),money(assets),''],[sheriLocalized('Liabilities','Passifs','Imyenda','Madeni'),money(liab),'']].map(x=>`<div class="card"><div class="label">${x[0]}</div><div class="metric ${x[2]||''}">${x[1]}</div></div>`).join('');document.getElementById('accPL').innerHTML=statementNotice+`<div class="row"><span>${sheriLocalized('Net sales revenue','Chiffre d’affaires net','Amafaranga yinjijwe mu igurisha')}</span><b>${money(salesRevenue)}</b></div><div class="row"><span>${sheriLocalized('Cost of goods sold (COGS)','Coût des marchandises vendues (CMV)','Ikiguzi cy’ibicuruzwa byagurishijwe (COGS)','Gharama ya bidhaa zilizouzwa (COGS)')}</span><b>${money(cogs)}</b></div><div class="row"><span>${sheriLocalized('Gross profit','Marge brute','Inyungu mbumbe','Faida ghafi')}</span><b>${money(salesRevenue-cogs)}</b></div><div class="row"><span>${sheriLocalized('Other income','Autres produits','Ayandi mafaranga yinjijwe')}</span><b>${money(otherIncome)}</b></div><div class="row"><span>${sheriLocalized('Operating expenses','Charges d’exploitation','Amafaranga akoreshwa mu bikorwa')}</span><b>${money(exp)}</b></div><div class="row"><span>${sheriLocalized('Profit before tax','Bénéfice avant impôt','Inyungu mbere y’imisoro')}</span><b>${money(profitBeforeTax)}</b></div><div class="row"><span>${sheriLocalized('Income tax expense','Charge d’impôt sur le revenu','Ikiguzi cy’umusoro ku nyungu')}</span><b>${money(taxExpense)}</b></div><div class="row"><span>${sheriLocalized('Net profit','Bénéfice net','Inyungu nyakuri')}</span><b>${money(net)}</b></div><div class="sub" style="margin-top:10px">${sheriLocalized('Overdue receivables: ','Créances échues : ','Amadeni y’abakiriya yarengeje igihe cyo kwishyura: ','Madeni ya wateja yaliyochelewa: ')}${money((state.invoices||[]).filter(x=>x.due_date<accToday()&&accInvoiceStatus(x)!=='paid').reduce((s,x)=>s+x.total-accInvoicePaid(x),0))} • ${sheriLocalized('Overdue payables: ','Dettes fournisseurs échues : ','Imyenda y’abaranguza yarengeje igihe cyo kwishyura: ','Madeni ya wasambazaji yaliyochelewa: ')}${money((state.bills||[]).filter(x=>x.due_date<accToday()&&accBillStatus(x)!=='paid').reduce((s,x)=>s+x.total-accBillPaid(x),0))}</div>`;document.getElementById('accBS').innerHTML=statementNotice+`<div class="row"><span>${sheriLocalized('Total assets','Total des actifs','Umutungo wose','Jumla ya mali')}</span><b>${money(assets)}</b></div><div class="row"><span>${sheriLocalized('Inventory per product records','Stock selon les fiches produits','Ububiko nk’uko bwanditswe mu bicuruzwa')}</span><b>${inventoryReconciliationApplicable?money(inventorySubledgerValue):sheriLocalized('Not available for historical date','Non disponible à cette date historique','Ntibiboneka ku itariki yashize')}</b></div><div class="row"><span>${sheriLocalized('Inventory control account (1200)','Compte de stock (1200)','Konti y’ububiko (1200)')}</span><b>${money(inventoryLedgerBalance)}</b></div><div class="row"><span>${sheriLocalized('Inventory valuation difference','Écart de valorisation du stock','Itandukaniro ry’agaciro k’ububiko')}</span><b>${inventoryReconciliationApplicable?money(inventoryDifference):'—'}</b></div><div class="row"><span>${sheriLocalized('Total liabilities','Total des passifs','Imyenda yose','Jumla ya madeni')}</span><b>${money(liab)}</b></div><div class="row"><span>${sheriLocalized('Tax payable (included in liabilities)','Impôts à payer (inclus dans les passifs)','Umusoro ugomba kwishyurwa (uri mu myenda)','Kodi inayopaswa kulipwa (imejumuishwa kwenye madeni)')}</span><b>${money(bs['2100']||0)}</b></div><div class="row"><span>${sheriLocalized('Input tax receivable (included in assets)','Crédit de TVA récupérable (inclus dans les actifs)','Umusoro watanzwe ushobora kugaruzwa (uri mu mutungo)','Kodi ya pembejeo inayoweza kurejeshwa (imejumuishwa kwenye mali)')}</span><b>${money(bs['2110']||0)}</b></div><div class="row"><span>${sheriLocalized('Equity including current-period profit','Capitaux propres, résultat de la période inclus','Imari shingiro harimo n’inyungu y’iki gihe','Mtaji pamoja na faida ya kipindi cha sasa')}</span><b>${money(equity)}</b></div><div class="sub" style="margin-top:8px">${statementsVerified?sheriLocalized('✓ Financial statements are verified.','✓ Les états financiers sont vérifiés.','✓ Raporo z’imari zigenzuwe neza.'):accServerSnapshotRefreshing&&accServerSnapshotAuthoritative===true?sheriLocalized('↻ A new transaction was detected. Updating statements…','↻ Une nouvelle opération a été détectée. Actualisation des états…','↻ Hamenyekanye igikorwa gishya. Turimo kuvugurura raporo…'):'⚠ '+sheriLocalized('Financial statements are NOT verified. Check journal integrity, inventory reconciliation, Trial Balance and server refresh before relying on these figures.','Les états financiers ne sont PAS vérifiés. Vérifiez le journal, le rapprochement des stocks, la balance générale et l’actualisation du serveur avant de vous fier à ces chiffres.','Raporo z’imari NTIZIRAGENZURWA. Banza ugenzure inyandiko z’ibaruramari, ihuzwa ry’ububiko, igereranya ry’amadeni n’inguzanyo, n’ivugururwa rya seriveri.')}</div>`;document.getElementById('accCF').innerHTML=statementNotice+cashFlowClassificationNotice+`<div class="sub">${sheriLocalized("Cash flows are classified using the account on the other side of each journal entry. Current assets and liabilities, income, cost of sales and expenses are operating; non-current assets are investing; equity and non-current liabilities are financing. Transfers between cash-equivalent accounts are excluded.","Les flux de trésorerie sont classés selon le compte en contrepartie de chaque écriture. Les actifs et passifs courants, les produits, le coût des ventes et les charges relèvent des activités opérationnelles ; les actifs non courants relèvent de l’investissement ; les capitaux propres et les passifs non courants relèvent du financement. Les transferts entre équivalents de trésorerie sont exclus.","Imigendekere y’amafaranga ishyirwa mu byiciro hakurikijwe konti ihanganye n’iya cash muri buri nyandiko y’ibaruramari. Umutungo n’imyenda by’igihe gito, amafaranga yinjiye, ikiguzi cy’ibyagurishijwe n’amafaranga akoreshwa biri mu bikorwa bisanzwe; umutungo w’igihe kirekire uri mu ishoramari; imari shingiro n’imyenda y’igihe kirekire biri mu bikorwa byo gushaka igishoro. Ihererekanya hagati ya konti z’amafaranga ntiribarwa.")}</div><div class="row"><b>${sheriLocalized('Operating activities','Activités opérationnelles','Ibikorwa bisanzwe by’ubucuruzi')}</b></div><div class="row"><span>${sheriLocalized('Operating cash inflows','Entrées de trésorerie opérationnelles','Amafaranga yinjiye mu bikorwa bisanzwe by’ubucuruzi')}</span><b>${money(cashFlow.operating.inflows)}</b></div><div class="row"><span>${sheriLocalized('Operating cash outflows','Sorties de trésorerie opérationnelles','Amafaranga yasohotse mu bikorwa bisanzwe by’ubucuruzi')}</span><b>${money(cashFlow.operating.outflows)}</b></div><div class="row"><span>${sheriLocalized('Net cash from operating activities','Flux net des activités opérationnelles','Amafaranga asigaye mu bikorwa bisanzwe by’ubucuruzi')}</span><b>${money(cashFlow.operating.net)}</b></div><div class="row"><b>${sheriLocalized('Investing activities','Activités d’investissement','Ibikorwa by’ishoramari')}</b></div><div class="row"><span>${sheriLocalized('Investing cash inflows','Entrées de trésorerie d’investissement','Amafaranga yinjiye mu bikorwa by’ishoramari')}</span><b>${money(cashFlow.investing.inflows)}</b></div><div class="row"><span>${sheriLocalized('Investing cash outflows','Sorties de trésorerie d’investissement','Amafaranga yasohotse mu bikorwa by’ishoramari')}</span><b>${money(cashFlow.investing.outflows)}</b></div><div class="row"><span>${sheriLocalized('Net cash from investing activities','Flux net des activités d’investissement','Amafaranga asigaye mu bikorwa by’ishoramari')}</span><b>${money(cashFlow.investing.net)}</b></div><div class="row"><b>${sheriLocalized('Financing activities','Activités de financement','Ibikorwa byo kubona no kwishyura inkunga n’imyenda')}</b></div><div class="row"><span>${sheriLocalized('Financing cash inflows','Entrées de trésorerie de financement','Amafaranga yinjiye avuye mu nkunga n’imyenda')}</span><b>${money(cashFlow.financing.inflows)}</b></div><div class="row"><span>${sheriLocalized('Financing cash outflows','Sorties de trésorerie de financement','Amafaranga yasohotse mu kwishyura inkunga n’imyenda')}</span><b>${money(cashFlow.financing.outflows)}</b></div><div class="row"><span>${sheriLocalized('Net cash from financing activities','Flux net des activités de financement','Amafaranga asigaye mu bikorwa byo kubona no kwishyura inkunga n’imyenda')}</span><b>${money(cashFlow.financing.net)}</b></div><div class="row"><b>${sheriLocalized('Unclassified cash flows','Flux de trésorerie non classés','Amafaranga atarashyirwa mu byiciro')}</b></div><div class="row"><span>${sheriLocalized('Unclassified cash inflows','Entrées de trésorerie non classées','Amafaranga yinjiye atarashyirwa mu byiciro')}</span><b>${money(cashFlow.unclassified.inflows)}</b></div><div class="row"><span>${sheriLocalized('Unclassified cash outflows','Sorties de trésorerie non classées','Amafaranga yasohotse atarashyirwa mu byiciro')}</span><b>${money(cashFlow.unclassified.outflows)}</b></div><div class="row"><span>${sheriLocalized('Opening cash and cash equivalents','Trésorerie et équivalents à l’ouverture','Amafaranga n’ibihwanye na yo byari bihari igihe hatangira')}</span><b>${money(cashFlow.opening)}</b></div><div class="row"><span>${sheriLocalized('Total cash inflows','Total des entrées de trésorerie','Amafaranga yose yinjiye')}</span><b>${money(cashFlow.inflows)}</b></div><div class="row"><span>${sheriLocalized('Total cash outflows','Total des sorties de trésorerie','Amafaranga yose yasohotse')}</span><b>${money(cashFlow.outflows)}</b></div><div class="row"><span>${sheriLocalized('Net change in cash and cash equivalents','Variation nette de la trésorerie et des équivalents','Impinduka rusange mu mafaranga n’ibihwanye na yo')}</span><b>${money(cashFlow.net)}</b></div><div class="row"><span>${sheriLocalized('Closing cash and cash equivalents','Trésorerie et équivalents à la clôture','Amafaranga n’ibihwanye na yo bisigaye igihe kirangiye')}</span><b>${money(cashFlow.closing)}</b></div><div class="sub" style="margin-top:8px">${Math.abs(cashFlow.reconciliationDifference)<=0.005?sheriLocalized('✓ Cash movement reconciles.','✓ Les mouvements de trésorerie sont rapprochés.','✓ Amafaranga yinjiye n’asohotse arahura.'):'⚠ '+sheriLocalized('Cash movement does not reconcile. Difference:','Les mouvements de trésorerie ne concordent pas. Écart :','Imigendekere y’amafaranga ntihuye. Itandukaniro:')+' '+money(cashFlow.reconciliationDifference)}</div>`;const tbRows=[];let tbDebits=0,tbCredits=0;for(const a of (state.accounts||[])){const normalSide=String(a.normal_balance||(['liability','equity','income'].includes(a.type)?'credit':'debit')).toLowerCase(),balance=Number(bs[a.code]||0);if(Math.abs(balance)<=0.005)continue;const debit=normalSide==='debit'?Math.max(0,balance):Math.max(0,-balance),credit=normalSide==='credit'?Math.max(0,balance):Math.max(0,-balance);tbDebits+=debit;tbCredits+=credit;tbRows.push('<tr><td>'+esc(a.code)+'</td><td>'+esc(a.name)+'</td><td>'+money(debit)+'</td><td>'+money(credit)+'</td></tr>')}const tbDifference=tbDebits-tbCredits;document.getElementById('accTB').innerHTML=tbRows.length?`<table class="table"><thead><tr><th>${sheriLocalized('Code','Code','Kode','Msimbo')}</th><th>${sheriLocalized('Account','Compte','Konti','Akaunti')}</th><th>${sheriLocalized('Debit','Débit','Ideni','Deni')}</th><th>${sheriLocalized('Credit','Crédit','Inguzanyo','Mkopo')}</th></tr></thead><tbody>${tbRows.join('')}</tbody><tfoot><tr><th colspan="2">${sheriLocalized('Total','Total','Igiteranyo','Jumla')}</th><th>${money(tbDebits)}</th><th>${money(tbCredits)}</th></tr></tfoot></table><div class="sub" style="margin-top:8px">${Math.abs(tbDifference)<=0.005?sheriLocalized('✓ Debits and credits balance.','✓ Les débits et les crédits sont équilibrés.','✓ Impande z’ideni n’inguzanyo zirangana.','✓ Deni na mikopo vinalingana.'):'⚠ '+sheriLocalized('Trial Balance difference:','Écart de la balance générale :','Itandukaniro mu igereranya ry’amadeni n’inguzanyo:','Tofauti ya mizania ya majaribio:')+' '+money(tbDifference)+'. '+sheriLocalized('Review the General Ledger before relying on these figures.','Vérifiez le grand livre avant de vous fier à ces chiffres.','Banza ugenzure igitabo rusange cy’ibaruramari mbere yo kwishingikiriza kuri iyi mibare.','Kagua kitabu kikuu cha hesabu kabla ya kutegemea takwimu hizi.')}</div>`:`<div class="empty">${sheriLocalized('No posted account balances exist for this reporting date yet.','Aucun solde de compte comptabilisé n’existe encore à cette date.','Nta mibare ya konti yamaze kwandikwa iriho kuri iyi tariki ya raporo.','Hakuna salio la akaunti lililowekwa kwa tarehe hii ya ripoti bado.')}</div>`;const gl=(state.journalEntries||[]).filter(e=>sheriDateInReportRange(e.entry_date||e.created_at)).slice().sort((a,b)=>String(b.created_at||b.entry_date).localeCompare(String(a.created_at||a.entry_date))).slice(0,30);document.getElementById('accGL').innerHTML=gl.length?`<table class="table"><tr><th>${sheriLocalized('Date','Date','Itariki','Tarehe')}</th><th>${sheriLocalized('Description','Description','Ibisobanuro','Maelezo')}</th><th>${sheriLocalized('Debit','Débit','Ideni','Deni')}</th><th>${sheriLocalized('Credit','Crédit','Inguzanyo','Mkopo')}</th></tr>${gl.map(e=>{const ls=accLinesForEntry(e.id);return ls.map(l=>`<tr><td>${esc(e.entry_date)}</td><td>${esc(e.description)} — ${esc(accAccount(l.account_id)?.name||'')}</td><td>${l.debit?money(l.debit):''}</td><td>${l.credit?money(l.credit):''}</td></tr>`).join('')}).join('')}</table>`:`<div class="empty">${sheriLocalized('No journal entries yet.','Aucune écriture comptable pour le moment.','Nta nyandiko z’ibaruramari ziraboneka.','Hakuna maingizo ya jarida bado.')}</div>`;document.getElementById('accAudit').innerHTML=state.auditLog.length?`<table class="table"><tr><th>${sheriLocalized('Time','Heure','Igihe','Muda')}</th><th>${sheriLocalized('User','Utilisateur','Umukoresha','Mtumiaji')}</th><th>${sheriLocalized('Action','Action','Igikorwa','Kitendo')}</th><th>${sheriLocalized('Entity','Entité','Ikintu','Kipengee')}</th><th>${sheriLocalized('Reason','Motif','Impamvu','Sababu')}</th><th>${sheriLocalized('Details','Détails','Ibisobanuro','Maelezo')}</th></tr>${state.auditLog.filter(x=>sheriDateInReportRange(x.created_at)).slice().sort((a,b)=>String(b.created_at).localeCompare(String(a.created_at))).slice(0,20).map(x=>`<tr><td>${sheriDocumentDateTime(x.created_at)}</td><td>${esc(x.details?.actor_name||x.actor_user_id||'Owner')}</td><td>${esc(sheriDocumentAutoText(x.action))}</td><td>${esc(sheriDocumentAutoText(x.entity_type))}</td><td>${esc(x.reason||x.details?.reason||'—')}</td><td>${esc(JSON.stringify(x.details||{}))}</td></tr>`).join('')}</table>`:`<div class="empty">${sheriLocalized('No audit events yet.','Aucun événement d’audit pour le moment.','Nta bikorwa byo kugenzura amateka biraboneka.','Hakuna matukio ya ukaguzi bado.')}</div>`;}
// POS sale revenue and COGS are posted atomically by the database sales trigger.
// Do not create a second client-side journal batch for the same sale.
const _v14_1_recordSale=recordSale;recordSale=async function(){const before=state.sales.length;await _v14_1_recordSale();const created=state.sales.slice(before);for(const s of created){const total=Number(s.qty||0)*Number(s.price||0),cogs=Number(s.qty||0)*Number(s.cost||0);try{await accAudit('create','sale',s.id,{total,cogs,invoice_number:s.invoice_number||null,transaction_id:s.transaction_id||null})}catch(e){console.warn('[Sheri audit] sale audit event could not be queued',e)}}render()};
const _v14_1_addOSPurchase=addOSPurchase;
addOSPurchase=async function(){
  const requestedStatus=document.getElementById('osPurchaseStatus')?.value||'received';
  let inv=null,ap=null;
  if(requestedStatus!=='ordered'){
    try{
      await accEnsureBase();
      inv=accAccountCode('1200');ap=accAccountCode('2000');
      if(!inv||!ap)throw new Error('Inventory (1200) and Accounts Payable (2000) accounts must be active.');
    }catch(e){
      sheriToast(sheriLocalizedErrorMessage(e,'Purchase was not recorded because its accounting setup is unavailable. No purchase was saved.','L’achat n’a pas été enregistré car la configuration comptable est indisponible. Aucun achat n’a été sauvegardé.','Igurwa ntiryanditswe kuko igenamiterere ry’ibaruramari ritabonetse. Nta gurwa ryabitswe.','Ununuzi haukurekodiwa kwa sababu usanidi wa uhasibu haupatikani. Hakuna ununuzi uliohifadhiwa.'),'error');
      return null;
    }
  }
  const p=await _v14_1_addOSPurchase();
  if(p&&p.status!=='ordered'){
    try{
      const total=Number(p.total||Number(p.qty||0)*Number(p.unit_cost||0));
      const date=String(p.purchased_at||p.created_at||sheriNow()).slice(0,10);
      await accPostEntry({date,description:'Purchase '+(p.product_name_snapshot||''),sourceType:'purchase',sourceId:p.id,lines:[{accountId:inv.id,debit:total},{accountId:ap.id,credit:total}]});
      await accAudit('create','purchase',p.id,{total});
      if(navigator.onLine)await sheriSyncOutbox();
      let serverConfirmed=false;
      if(navigator.onLine){
        const {data:entry,error:entryError}=await sb.from('journal_entries').select('id')
          .eq('merchant_id',p.merchant_id).eq('source_type','purchase').eq('source_id',p.id).eq('voided',false).maybeSingle();
        if(entryError)throw entryError;
        if(entry){
          const {data:lines,error:lineError}=await sb.from('journal_lines').select('account_id,debit,credit')
            .eq('merchant_id',p.merchant_id).eq('journal_entry_id',entry.id);
          if(lineError)throw lineError;
          const invLine=(lines||[]).find(line=>state.accounts.find(a=>a.id===line.account_id)?.code==='1200');
          const apLine=(lines||[]).find(line=>state.accounts.find(a=>a.id===line.account_id)?.code==='2000');
          serverConfirmed=(lines||[]).length===2&&!!invLine&&!!apLine&&
            Math.abs(Number(invLine.debit||0)-total)<=0.005&&Number(invLine.credit||0)===0&&
            Math.abs(Number(apLine.credit||0)-total)<=0.005&&Number(apLine.debit||0)===0;
        }
      }
      if(serverConfirmed)sheriToast('Purchase saved; inventory and Accounts Payable journal confirmed on the server.','success');
      else sheriToast('Purchase saved and stock updated. Its accounting journal is queued or awaiting server confirmation; do not rely on the statements yet.','warning');
    }catch(e){
      console.warn('[Sheri accounting] purchase ledger failed',e);
      sheriToast(sheriLocalizedErrorMessage(e,'The purchase was saved and stock updated, but its accounting journal needs attention. Review the ledger before retrying.','L’achat a été enregistré et le stock mis à jour, mais son écriture comptable nécessite une vérification. Contrôlez le grand livre avant de réessayer.','Igurwa ryaranditswe kandi ububiko buravugururwa, ariko inyandiko yaryo mu ibaruramari igomba kugenzurwa. Banza urebe ibitabo mbere yo kongera kugerageza.','Ununuzi umehifadhiwa na bidhaa kusasishwa, lakini ingizo lake la uhasibu linahitaji kuangaliwa. Kagua leja kabla ya kujaribu tena.'),'error');
    }
  }
  render();
  return p;
};
// Expense accounting is handled once inside addExpense; no second wrapper posts another journal entry.

