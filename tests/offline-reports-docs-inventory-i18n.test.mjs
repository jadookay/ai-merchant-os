import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const root = await readFile(new URL('../index.html', import.meta.url), 'utf8');
const preview = await readFile(new URL('../preview-live/index.html', import.meta.url), 'utf8');
const locales = {
  rw: JSON.parse(await readFile(new URL('../locales/rw.v14.5.0-rc.6.json', import.meta.url), 'utf8')),
  fr: JSON.parse(await readFile(new URL('../locales/fr.v14.5.0-rc.6.json', import.meta.url), 'utf8')),
  sw: JSON.parse(await readFile(new URL('../locales/sw.v14.5.0-rc.6.json', import.meta.url), 'utf8'))
};

test('opening financial reports renders immediately from the local workspace in both app surfaces', () => {
  for (const source of [root, preview]) {
    assert.match(source,/function show\(v,fromBack=false\)\{[\s\S]*?reports[\s\S]*?renderReports\(/);
    assert.ok(source.includes('function renderReports()'));
    assert.ok(source.includes('function accReportTotals('));
    assert.ok(source.includes('const hasOperationalActivity='));
    assert.ok(source.includes('Array.isArray(state.journalLines)'));
    assert.ok(source.includes('Local ledger snapshot is incomplete'));
    assert.ok(source.includes('async function sheriLoadAccountingSnapshot('));
    assert.ok(source.includes('await sheriLoadAccountingSnapshot(merchantId)'));
    assert.ok(source.includes('(state.sales||[]).filter('));
    assert.ok(source.includes('(state.expenses||[]).filter('));
  }
});

test('offline financial reports wait for the full local accounting snapshot before rendering', () => {
  const start = preview.indexOf("if(v==='reports'){");
  const end = preview.indexOf("if(v==='shericeri')", start);
  assert.ok(start >= 0 && end > start, 'preview report navigation branch must exist');
  const branch = preview.slice(start, end);
  assert.match(branch, /sheriLoadLocalSnapshot\(merchantId\)\.then\(loaded=>/);
  assert.match(branch, /if\(!loaded\)throw new Error/);
  assert.match(branch, /!Array\.isArray\(state\.accounts\).*!Array\.isArray\(state\.journalEntries\).*!Array\.isArray\(state\.journalLines\)/);
  const reload = branch.indexOf('sheriLoadLocalSnapshot(merchantId)');
  const draw = branch.indexOf('drawLocalReports()', reload);
  assert.ok(reload >= 0 && draw > reload, 'reports must render only after local operational and accounting data reloads');
  assert.doesNotMatch(branch, /;drawLocalReports\(\);if\(sheriIsActuallyOffline/);
});

test('offline PIN snapshot restores the complete local ledger and calculates balanced statements', async () => {
  const snapshotStart = preview.indexOf('async function sheriLoadAccountingSnapshot(');
  const snapshotEnd = preview.indexOf('\nfunction sherriSyncKick()', snapshotStart);
  assert.ok(snapshotStart >= 0 && snapshotEnd > snapshotStart, 'local snapshot loaders must exist');
  const snapshotCode = preview.slice(snapshotStart, snapshotEnd);
  const merchantId = 'merchant-offline-fixture';
  const accounts = [
    {id:'cash',code:'1000',type:'asset',normal_balance:'debit',active:true},
    {id:'inventory',code:'1200',type:'asset',normal_balance:'debit',active:true},
    {id:'equity',code:'3000',type:'equity',normal_balance:'credit',active:true},
    {id:'revenue',code:'4000',type:'income',normal_balance:'credit',active:true},
    {id:'cogs',code:'5000',type:'cogs',normal_balance:'debit',active:true},
    {id:'expense',code:'6000',type:'expense',normal_balance:'debit',active:true}
  ];
  const entries = [
    {id:'e1',entry_date:'2026-12-01',source_type:'opening_balance',source_id:'cash'},
    {id:'e2',entry_date:'2026-12-01',source_type:'opening_balance',source_id:'inventory'},
    {id:'e3',entry_date:'2026-12-02',source_type:'sale',source_id:'sale-1'},
    {id:'e4',entry_date:'2026-12-02',source_type:'sale_cogs',source_id:'sale-1'},
    {id:'e5',entry_date:'2026-12-03',source_type:'expense',source_id:'expense-1'}
  ];
  const lines = [
    ['e1','cash',200,0],['e1','equity',0,200],
    ['e2','inventory',100,0],['e2','equity',0,100],
    ['e3','cash',100,0],['e3','revenue',0,100],
    ['e4','cogs',40,0],['e4','inventory',0,40],
    ['e5','expense',10,0],['e5','cash',0,10]
  ].map((x,i)=>({id:'l'+i,journal_entry_id:x[0],account_id:x[1],debit:x[2],credit:x[3]}));
  const wrap = rows => rows.map(record=>({merchant_id:merchantId,record}));
  const stores = {
    products:wrap([{id:'p1',stock:6,cost:10}]),
    sales:wrap([{id:'sale-1',qty:2,price:50,cost:20,created_at:'2026-12-02'}]),
    expenses:wrap([{id:'expense-1',amount:10,created_at:'2026-12-03'}]),
    memory:[],customers:[],suppliers:[],purchases:[],batches:[],
    cashEntries:[],budgets:[],accounts:wrap(accounts),journalEntries:wrap(entries),
    journalLines:wrap(lines),invoices:[],bills:[],payments:[],bankAccounts:[],
    taxRates:[],recurringTransactions:[],accountingSettings:[],
    auditLog:[{merchant_id:'another-merchant',record:{id:'foreign-audit'}}]
  };
  const state = {};
  const get = async (store,key) => store==='merchants'&&key===merchantId
    ? {merchant_id:merchantId,record:{id:merchantId,user_id:'user-1',name:'Offline Demo'}}
    : null;
  const getAll = async store => stores[store] || [];
  const loaders = new Function('state','sheriOpenLocalDb','sheriGet','sheriGetAll',
    snapshotCode+';return {sheriLoadLocalSnapshot,sheriLoadAccountingSnapshot};'
  )(state,async()=>true,get,getAll);
  assert.equal(await loaders.sheriLoadLocalSnapshot(merchantId),true);
  assert.equal(state.merchant.id,merchantId);
  assert.equal(state.accounts.length,6);
  assert.equal(state.journalEntries.length,5);
  assert.equal(state.journalLines.length,10);
  assert.equal(state.auditLog.length,0,'records belonging to another merchant must not leak into this snapshot');

  const totalsStart = preview.indexOf('function accReportTotals(');
  const totalsEnd = preview.indexOf('const _v14_1_deleteExpense', totalsStart);
  assert.ok(totalsStart >= 0 && totalsEnd > totalsStart, 'statement calculation functions must exist');
  const calculations = new Function('state',
    preview.slice(totalsStart,totalsEnd)+';return {accReportTotals,accStatementTotal};'
  )(state);
  const period = calculations.accReportTotals('2026-12-01','2026-12-31');
  const balances = calculations.accReportTotals(null,'2026-12-31');
  const revenue = calculations.accStatementTotal('income',period,'credit');
  const cogs = calculations.accStatementTotal('cogs',period,'debit');
  const expenses = calculations.accStatementTotal('expense',period,'debit');
  const assets = calculations.accStatementTotal('asset',balances,'debit');
  const equity = calculations.accStatementTotal('equity',balances,'credit');
  const trialBalanceDifference = state.accounts.reduce((sum,account)=>{
    const normalSide=String(account.normal_balance||'debit').toLowerCase();
    return sum+(normalSide==='debit'?Number(balances[account.code]||0):-Number(balances[account.code]||0));
  },0);
  assert.equal(revenue,100);
  assert.equal(cogs,40);
  assert.equal(expenses,10);
  assert.equal(assets,350);
  assert.equal(equity,300);
  assert.equal(assets-(equity+(revenue-cogs-expenses)),0);
  assert.equal(trialBalanceDifference,0);
});

test('PDF and spreadsheet export library readiness is shared and retryable', () => {
  for (const source of [root, preview]) {
    assert.ok(source.includes('window.__AIBOSX_PDF_READY'));
    assert.ok(source.includes('window.__AIBOSX_XLSX_READY'));
    assert.ok(source.includes('if(window.__AIBOSX_PDF_READY)return window.__AIBOSX_PDF_READY'));
    assert.ok(source.includes('if(window.__AIBOSX_XLSX_READY)return window.__AIBOSX_XLSX_READY'));
    assert.ok(source.includes("navigator.onLine===false"));
    assert.ok(source.includes('4500'));
    assert.ok(source.includes('Promise.any(urls.map(url=>sheriLoadExportScript(url,ready)))'));
    assert.ok(source.includes('function sheriPdfOfflineFallback('));
    if (source === preview) {
      assert.ok(source.includes('async function sheriRenderPdfPreviewHtml(blob,allPages=false)'));
      assert.ok(source.includes('if(!pdfPrintHtml)pdfPrintHtml=await sheriRenderPdfPreviewHtml(blob,true)'));
    }
  }
});

test('financial report PDF and spreadsheet exports have offline fallbacks', () => {
  for (const source of [root, preview]) {
    const start=source.indexOf('async function exportStatement(id,title,kind){');
    const end=source.indexOf('\nfunction accCashFlowForPeriod(',start);
    const body=source.slice(start,end);
    assert.ok(body.includes("return sheriPdfOfflineFallback("));
    assert.ok(body.includes("type:'text/csv;charset=utf-8'"));
    assert.ok(body.includes("filename+'.csv'"));
  }
});

test('inventory terminology is present in Kinyarwanda, French and Kiswahili packs', () => {
  const required = [
    'inventory', 'inventory adjustment', 'inventory movements',
    'stock', 'stock balance', 'stock in', 'stock out', 'stock movement',
    'stock movement report', 'restock', 'restock / reorder',
    'reorder level', 'product', 'product name', 'product batches',
    'expiry date', 'unit cost', 'unit price', 'barcode', 'quantity',
    'write-off', 'write-offs', 'record purchase / restock',
    'record return, write-off or adjustment'
  ];
  for (const [locale, pack] of Object.entries(locales)) {
    assert.equal(pack.locale, locale);
    for (const key of required) {
      assert.ok(typeof pack.translations[key] === 'string' && pack.translations[key].trim(), locale + ' missing ' + key);
      if (!(locale === 'fr' && key === 'stock')) assert.notEqual(pack.translations[key].trim().toLowerCase(), key.toLowerCase(), locale + ' untranslated ' + key);
    }
    if (locale === 'rw') {
      assert.equal(pack.translations['stock'], 'Ububiko');
      assert.equal(pack.translations['unit cost'], 'Ikiguzi cya kimwe');
      assert.doesNotMatch(pack.translations['batch / lot number'], /batch/i);
    }
    if (locale === 'fr') assert.doesNotMatch(pack.translations['batch / lot number'], /batch/i);
    if (locale === 'sw') assert.doesNotMatch(pack.translations['batch / lot number'], /lot/i);
  }
});
