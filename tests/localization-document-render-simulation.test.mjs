import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const app = readFileSync(new URL('../preview-live/index.html', import.meta.url), 'utf8');
const locales = {
  en: { receipt: 'SALES RECEIPT', movement: 'Movement details' },
  fr: { receipt: 'REÇU DE VENTE', movement: 'Détails des mouvements' },
  rw: { receipt: 'INYEMEZABUGUZI Y’IGURISHA', movement: 'Ibisobanuro by’ihinduka ry’ububiko' },
  sw: { receipt: 'RISITI YA MAUZO', movement: 'Maelezo ya mabadiliko ya bidhaa' }
};
const select = (locale, en, fr, rw, sw) => ({en,fr,rw,sw})[locale] || en;
const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

async function renderReceipt(locale, paperWidth, method = 'cash') {
  const start = app.indexOf('printLastReceipt=function(){');
  const end = app.indexOf('printSaleTransaction=function(', start);
  assert.ok(start >= 0 && end > start, 'active receipt renderer must exist');
  const source = app.slice(start, end);
  let html = '';
  let documentBlob = null;
  const openViewer = blob => { documentBlob = blob; };
  const window = {
    __lastReceipt: {
      business: 'AIBOSX Demo Shop', shopPhone: '+250780000000', paperWidth,
      cashier: 'Test cashier', invoice: 'INV-REVIEW-001',
      createdAt: '2026-12-13T08:30:00Z', total: 1250, method: method === 'momo' ? 'MoMo' : 'Cash',
      paymentProvider: method === 'momo' ? 'airtel_money' : null,
      paymentReference: method === 'momo' ? 'AIRTEL-RECEIPT-TEST-001' : null,
      customerName: 'Test customer', customerPhone: '+250780000001',
      dueDate: '2026-12-20', note: 'Review fixture only',
      items: [{name:'Rice',qty:2,price:625}]
    }
  };
  const factory = new Function(
    'window','sheriToast','sheriOpenDocumentViewer','sheriDocumentLocale','sheriDocumentText',
    'sheriDocumentPdfText','sheriDocumentMoney','sheriDocumentReceiptDateTime',
    'sheriDocumentAutoText','esc',
    'let printLastReceipt;\n'+source+'\nreturn printLastReceipt;'
  );
  const print = factory(
    window, () => {}, openViewer, () => ({en:'en-US',fr:'fr-FR',rw:'rw-RW',sw:'sw-TZ'}[locale]),
    (en,fr,rw,sw) => select(locale,en,fr,rw,sw),
    value => String(value), value => 'RWF '+Number(value).toFixed(2),
    () => '13 Dec 2026, 10:30', value => value, esc
  );
  print();
  assert.ok(documentBlob, 'receipt must open through the in-app document viewer');
  html = await documentBlob.text();
  return html;
}

function renderInventoryReport(locale) {
  const start = app.indexOf('function renderInventoryMovementReport(report){');
  const end = app.indexOf('function renderInventory(){', start);
  assert.ok(start >= 0 && end > start, 'inventory movement renderer must exist');
  const source = app.slice(start, end);
  const nodes = {
    inventoryMovementSummary: {innerHTML:''},
    inventoryMovementDetails: {innerHTML:''},
    inventoryMovementFilterProduct: {value:''},
    inventoryMovementFilterDirection: {value:'all'}
  };
  const document = {getElementById:id => nodes[id] || null};
  const factory = new Function(
    'document','sheriDocumentText','sheriDocumentMoney','sheriDocumentDateTime',
    'sheriDocumentAutoText','sheriActorNameForId','esc',
    '\n'+source+'\nreturn renderInventoryMovementReport;'
  );
  const render = factory(
    document,
    (en,fr,rw,sw) => select(locale,en,fr,rw,sw),
    value => 'RWF '+Number(value).toFixed(2),
    () => '13 Dec 2026',
    value => value,
    () => 'Review operator',
    esc
  );
  render({
    can_view_costs:true,
    items:[{
      product_id:'p1',product_name:'Umuceri',opening_quantity:10,stock_in:5,stock_out:2,
      closing_quantity:13,receipts:5,sales:2,returns:0,void_reversals:0,
      adjustments:0,writeoffs:0,unit_cost:500,stock_value:6500,cogs:1000,
      movements:[{created_at:'2026-12-13T08:00:00Z',movement_type:'receipt',
        quantity_delta:5,quantity_before:10,quantity_after:15,source_type:'purchase',
        reason:'Test receipt',actor_name:'Review operator',unit_cost:500}]
    }]
  });
  return nodes;
}

test('active POS receipt renders four-language labels and preserves configured paper width', async () => {
  for (const locale of ['en','fr','rw','sw']) {
    for (const width of ['58mm','80mm']) {
      for (const method of ['cash','momo']) {
        const html = await renderReceipt(locale, width, method);
        assert.ok(html.includes(locales[locale].receipt), locale+' receipt title missing');
        assert.ok(html.includes(width), locale+' configured paper width missing');
        assert.ok(html.includes('AIBOSX Demo Shop'));
        assert.ok(html.includes('Rice'));
        assert.ok(html.includes('RWF 1250.00'));
        assert.ok(html.includes('lang="'+({en:'en-US',fr:'fr-FR',rw:'rw-RW',sw:'sw-TZ'}[locale])+'"'));
        if (method === 'momo') {
          assert.ok(html.includes('Airtel Money'), locale+' receipt provider missing');
          assert.ok(html.includes('AIRTEL-RECEIPT-TEST-001'), locale+' receipt reference missing');
        }
      }
    }
  }
});

test('inventory movement report renders localized headings while preserving merchant values', () => {
  for (const locale of ['en','fr','rw','sw']) {
    const nodes = renderInventoryReport(locale);
    assert.ok(nodes.inventoryMovementDetails.innerHTML.includes(locales[locale].movement), locale+' movement heading missing');
    assert.ok(nodes.inventoryMovementSummary.innerHTML.includes('Umuceri'), 'merchant product name must remain unchanged');
    assert.ok(nodes.inventoryMovementSummary.innerHTML.includes('RWF 500.00'));
    assert.ok(nodes.inventoryMovementDetails.innerHTML.includes('Test receipt'));
    assert.ok(nodes.inventoryMovementDetails.innerHTML.includes('Review operator'));
  }
});

test('document rendering fixtures do not invoke transaction, payment or journal operations', () => {
  const receiptStart = app.indexOf('printLastReceipt=function(){');
  const receiptEnd = app.indexOf('printSaleTransaction=function(', receiptStart);
  const inventoryStart = app.indexOf('function renderInventoryMovementReport(report){');
  const inventoryEnd = app.indexOf('function renderInventory(){', inventoryStart);
  const renderers = app.slice(receiptStart,receiptEnd)+app.slice(inventoryStart,inventoryEnd);
  assert.doesNotMatch(renderers,/\.rpc\(|sheriQueue\(|accPostEntry\(|recordSale\(/);
});
