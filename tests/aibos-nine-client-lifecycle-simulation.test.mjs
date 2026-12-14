import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const app = readFileSync(new URL('../preview-live/index.html', import.meta.url), 'utf8');
const localeManifest = JSON.parse(readFileSync(new URL('../locales/manifest.v14.5.0-rc.6.json', import.meta.url), 'utf8'));

const clients = [
  ...['owner','cashier','manager'].map(role => ({ id:'android-'+role, os:'Android', browser:'Chrome/PWA', role })),
  ...['owner','cashier','accountant'].map(role => ({ id:'windows-'+role, os:'Windows', browser:'Chrome/Edge', role })),
  ...['owner','cashier','reviewer'].map(role => ({ id:'ios-'+role, os:'iOS', browser:'Safari/PWA', role }))
];

const locales = ['en','rw','fr','sw'];
const copy = {
  en: { sale:'Sale', purchase:'Purchase', expense:'Expense', received:'Payment received' },
  rw: { sale:'Igurisha', purchase:'Ibyaguzwe', expense:'Amafaranga yakoreshejwe', received:'Ubwishyu bwakiriwe' },
  fr: { sale:'Vente', purchase:'Achat', expense:'Dépense', received:'Paiement reçu' },
  sw: { sale:'Mauzo', purchase:'Ununuzi', expense:'Gharama', received:'Malipo yaliyopokelewa' }
};

class MerchantWorld {
  constructor() {
    this.stock = 10; this.cash = 0; this.credit = 0; this.supplierPayable = 0;
    this.sales = []; this.purchases = []; this.expenses = []; this.receipts = [];
    this.audit = []; this.queue = []; this.journal = [];
  }
  record(kind, amount, actor, online=true) {
    const item = { id:kind+'-'+(this.sales.length+this.purchases.length+this.expenses.length+this.receipts.length+this.queue.length+1), kind, amount, actor };
    if (!online) { this.queue.push(item); return item; }
    this.apply(item); return item;
  }
  apply(x) {
    if (x.kind==='sale-cash' || x.kind==='sale-momo') { this.stock--; this.cash+=x.amount; this.sales.push(x); }
    if (x.kind==='sale-credit') { this.stock--; this.credit+=x.amount; this.sales.push(x); }
    if (x.kind==='purchase') { this.stock+=2; this.supplierPayable+=x.amount; this.purchases.push(x); }
    if (x.kind==='expense') { this.cash-=x.amount; this.expenses.push(x); }
    if (x.kind==='receipt') { this.credit-=x.amount; this.cash+=x.amount; this.receipts.push(x); }
    this.audit.push({actor:x.actor, action:x.kind, source:x.id});
    this.journal.push({source:x.id,debit:x.amount,credit:x.amount});
  }
  sync() { const pending=[...this.queue]; this.queue=[]; pending.forEach(x=>this.apply(x)); }
}

test('nine logical clients cover three Android, three Windows and three iOS roles', () => {
  assert.equal(clients.length,9);
  for (const os of ['Android','Windows','iOS']) assert.equal(clients.filter(x=>x.os===os).length,3);
  assert.equal(new Set(clients.map(x=>x.id)).size,9);
  assert.ok(clients.some(x=>x.os==='Android'&&x.role==='cashier'));
  assert.ok(clients.some(x=>x.os==='Windows'&&x.role==='accountant'));
  assert.ok(clients.some(x=>x.os==='iOS'&&x.role==='reviewer'));
});

test('four locale dictionaries cover core merchant lifecycle terms in the simulator fixture', () => {
  assert.deepEqual(Object.keys(copy).sort(), ['en','fr','rw','sw']);
  for (const locale of locales) for (const key of ['sale','purchase','expense','received'])
    assert.ok(copy[locale][key], 'Missing '+locale+': '+key);
});

test('merchant lifecycle simulation preserves stock, cash, credit and supplier balances across roles', () => {
  const w=new MerchantWorld();
  w.record('purchase',100,'windows-manager');
  w.record('sale-cash',50,'android-cashier');
  w.record('sale-momo',60,'android-cashier');
  w.record('sale-credit',70,'ios-owner');
  w.record('expense',20,'windows-accountant');
  w.record('receipt',30,'android-owner');
  assert.equal(w.stock,9);
  assert.equal(w.cash,120);
  assert.equal(w.credit,40);
  assert.equal(w.supplierPayable,100);
  assert.equal(w.sales.length,3);
  assert.equal(w.purchases.length,1);
  assert.equal(w.expenses.length,1);
  assert.equal(w.receipts.length,1);
  assert.equal(w.audit.length,6);
  assert.ok(w.journal.every(x=>x.debit===x.credit));
});

test('offline queue is not applied until reconnect, then each queued event is applied once', () => {
  const w=new MerchantWorld();
  const queued=w.record('sale-cash',25,'android-cashier',false);
  assert.equal(w.stock,10);
  assert.equal(w.cash,0);
  assert.equal(w.queue.length,1);
  w.sync();
  assert.equal(w.stock,9);
  assert.equal(w.cash,25);
  assert.equal(w.queue.length,0);
  assert.equal(w.sales.filter(x=>x.id===queued.id).length,1);
  w.sync();
  assert.equal(w.sales.filter(x=>x.id===queued.id).length,1);
});

test('preview localization audit exposes draft-only four-language review without claiming production readiness', () => {
  const localeBlock=app.slice(app.indexOf('/* AIBOS_I18N_V2'),app.indexOf('</script>',app.indexOf('/* AIBOS_I18N_V2')));
  assert.match(localeBlock,/const localeBundleStatus=\{en:\{complete:true/);
  assert.match(localeBlock,/rw:\{complete:false/);
  assert.match(localeBlock,/fr:\{complete:false/);
  assert.match(localeBlock,/sw:\{complete:false/);
  assert.match(localeBlock,new RegExp('const AIBOS_LOCALE_REQUIRED_KEY_COUNT='+localeManifest.requiredKeyCount+';'));
  assert.match(localeBlock,/function isIsolatedLocaleReviewPreview\(\)/);
  assert.match(localeBlock,/const allowDraftReview=isIsolatedLocaleReviewPreview\(\)&&manifest\.previewReview\?\.enabled===true/);
  assert.match(localeBlock,/manifest\.previewReview\.productionEnablement===false/);
  assert.match(localeBlock,/supported=Object\.keys\(localeBundleStatus\)\.filter\(code=>localeBundleStatus\[code\]\.complete\|\|localeBundleStatus\[code\]\.reviewAvailable\)/);
  assert.match(localeBlock,/if\(!localeBundleStatus\[lang\]\?\.complete&&!localeBundleStatus\[lang\]\?\.reviewAvailable\)throw new Error/);
  assert.match(localeBlock,/throw new Error\('Required translation key is missing for/);
  assert.match(app,/Array\.from\(picker\.options\)\.forEach\(option=>\{option\.disabled=option\.value!=='en'&&!supported\.includes\(option\.value\);\}\)/);
});

test('the real app retains the existing offline durable-write guard and cross-tab sync lock', () => {
  assert.match(app,/Saving is paused because durable local storage is unavailable/);
  assert.match(app,/navigator\.locks\.request\(lockName,\{mode:'exclusive',ifAvailable:true\}/);
  assert.match(app,/sheriSyncSaleCartOperation/);
});
