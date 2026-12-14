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

function renderReceipt(locale, paperWidth) {
  const start = app.indexOf('printLastReceipt=function(){');
  const end = app.indexOf('printSaleTransaction=function(', start);
  assert.ok(start >= 0 && end > start, 'active receipt renderer must exist');
  const source = app.slice(start, end);
  let html = '';
  const receiptWindow = {
    closed: false,
    document: { write(value) { html = value; }, close() {} },
    focus() {}, print() {}
  };
  const window = {
    __lastReceipt: {
      business: 'AIBOSX Demo Shop', shopPhone: '+250780000000', paperWidth,
      cashier: 'Test cashier', invoice: 'INV-REVIEW-001',
      createdAt: '2026-12-13T08:30:00Z', total: 1250, method: 'Cash',
      customerName: 'Test customer', customerPhone: '+250780000001',
      dueDate: '2026-12-20', note: 'Review fixture only',
      items: [{name:'Rice',qty:2,price:625}]
    },
    open() { return receiptWindow; }
  };
  const factory = new Function(
    'window','sheriToast','sheriDocumentLocale','sheriDocumentText',
    'sheriDocumentPdfText','sheriDocumentMoney','sheriDocumentReceiptDateTime',
    'sheriDocumentAutoText','esc',
    'let printLastReceipt;\n'+source+'\nreturn printLastReceipt;'
  );
  const print = factory(
    window, () => {}, () => ({en:'en-US',fr:'fr-FR',rw:'rw-RW',sw:'sw-TZ'}[locale]),
    (en,fr,rw,sw) => select(locale,en,fr,rw,sw),
    value => String(value), value => 'RWF '+Number(value).toFixed(2),
    () => '13 Dec 2026, 10:30', value => value, esc
  );
  print();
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

test('active POS receipt renders four-language labels and preserves configured paper width', () => {
  for (const locale of ['en','fr','rw','sw']) {
    for (const width of ['58mm','80mm']) {
      const html = renderReceipt(locale, width);
      assert.ok(html.includes(locales[locale].receipt), locale+' receipt title missing');
      assert.ok(html.includes(width), locale+' configured paper width missing');
      assert.ok(html.includes('AIBOSX Demo Shop'));
      assert.ok(html.includes('Rice'));
      assert.ok(html.includes('RWF 1250.00'));
      assert.ok(html.includes('lang="'+({en:'en-US',fr:'fr-FR',rw:'rw-RW',sw:'sw-TZ'}[locale])+'"'));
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


function createPdfHarness() {
  const output = { text: [], tables: [], properties: [], language: null, filename: null };
  class FakePdf {
    constructor() { this.internal = { getNumberOfPages: () => 1 }; this.lastAutoTable = { finalY: 100 }; }
    setLanguage(value) { output.language = value; }
    setProperties(value) { output.properties.push(value); }
    setFont() {}
    setFontSize() {}
    setTextColor() {}
    text(value) { output.text.push(String(value)); }
    autoTable(value) { output.tables.push(value); }
    save(value) { output.filename = value; }
    addPage() {}
    setPage() {}
  }
  return { output, window: { jspdf: { jsPDF: FakePdf } } };
}

async function renderInvoicePdf(locale) {
  const start = app.indexOf('async function accInvoicePdf(id){');
  const end = app.indexOf('async function accReceiptPdf(id){', start);
  assert.ok(start >= 0 && end > start, 'customer invoice PDF renderer must exist');
  const source = app.slice(start, end);
  const harness = createPdfHarness();
  const state = {
    merchant: { name: 'AIBOSX Demo Shop' },
    invoices: [{ id: 'inv-1', invoice_number: 'INV-REVIEW-001', customer_id: 'c1',
      issue_date: '2026-12-13', due_date: '2026-12-20', subtotal: 1000, tax_amount: 250,
      total: 1250, items: [{ description: 'Rice', qty: 2, unit_price: 500 }] }]
  };
  const render = new Function(
    'state','window','sheriEnsurePdf','sheriDocumentLocale','sheriDocumentText',
    'sheriDocumentPdfText','sheriDocumentMoney','sheriDocumentDate','accCustomer',
    source+'; return accInvoicePdf;'
  )(state,harness.window,async()=>{},()=>({en:'en-US',fr:'fr-FR',rw:'rw-RW'}[locale]),
    (en,fr,rw,sw)=>select(locale,en,fr,rw,sw),value=>String(value),
    value=>value,value=>'RWF '+Number(value).toFixed(2),()=> '13 Dec 2026',
    ()=>({name:'Test customer'}));
  assert.equal(await render('inv-1'),true);
  return harness.output;
}

async function renderPaymentReceiptPdf(locale) {
  const start = app.indexOf('async function accReceiptPdf(id){');
  const end = app.indexOf('async function accBillPdf(id){', start);
  assert.ok(start >= 0 && end > start, 'payment receipt PDF renderer must exist');
  const source = app.slice(start, end);
  const harness = createPdfHarness();
  const state = { merchant:{name:'AIBOSX Demo Shop'},
    payments:[{id:'pay-1',payment_date:'2026-12-13',amount:1250,direction:'customer_payment',reference:'MOMO-REVIEW-001'}] };
  const render = new Function(
    'state','window','sheriEnsurePdf','sheriDocumentLocale','sheriDocumentText',
    'sheriDocumentPdfText','sheriDocumentMoney','sheriDocumentDate','sheriDocumentAutoText',
    source+'; return accReceiptPdf;'
  )(state,harness.window,async()=>{},()=>({en:'en-US',fr:'fr-FR',rw:'rw-RW'}[locale]),
    (en,fr,rw,sw)=>select(locale,en,fr,rw,sw),value=>value,
    value=>'RWF '+Number(value).toFixed(2),()=> '13 Dec 2026',value=>value);
  assert.equal(await render('pay-1'),true);
  return harness.output;
}

async function renderSupplierBillPdf(locale) {
  const start = app.indexOf('async function accBillPdf(id){');
  const end = app.indexOf('function accUniqueTaxRates', start);
  assert.ok(start >= 0 && end > start, 'supplier bill PDF renderer must exist');
  const source = app.slice(start, end);
  const harness = createPdfHarness();
  const state = {
    merchant: { name: 'AIBOSX Demo Shop' },
    bills: [{ id:'bill-1', bill_number:'BILL-REVIEW-001', supplier_id:'s1',
      bill_type:'inventory', issue_date:'2026-12-13', due_date:'2026-12-20',
      subtotal:1000, tax_amount:250, total:1250, notes:'Review fixture only',
      items:[{description:'Rice',qty:2,unit_cost:500,discount:0}] }]
  };
  const render = new Function(
    'state','window','sheriEnsurePdf','sheriDocumentLocale','sheriDocumentText',
    'sheriDocumentPdfText','sheriDocumentMoney','sheriDocumentDate','sheriDocumentAutoText',
    'accSupplier','accBillPaid','accBillStatus',
    source+'; return accBillPdf;'
  )(state,harness.window,async()=>{},()=>({en:'en-US',fr:'fr-FR',rw:'rw-RW'}[locale]),
    (en,fr,rw,sw)=>select(locale,en,fr,rw,sw),value=>value,
    value=>'RWF '+Number(value).toFixed(2),()=> '13 Dec 2026',value=>value,
    ()=>({name:'Test supplier'}),()=>500,()=> 'partial');
  assert.equal(await render('bill-1'),true);
  return harness.output;
}

test('invoice and supplier bill PDF renderers produce localized document content without posting records', async () => {
  const expected = {
    en: { invoice:'Customer invoice', payment:'Payment receipt', bill:'SUPPLIER BILL', customer:'Customer', supplier:'Supplier' },
    fr: { invoice:'Facture client', payment:'Reçu de paiement', bill:'FACTURE FOURNISSEUR', customer:'Client', supplier:'Fournisseur' },
    rw: { invoice:'Inyemezabuguzi y’umukiriya', payment:'Inyemezabuguzi y’ubwishyu', bill:'INYEMEZABUGUZI Y’UTANGA IBICURUZWA', customer:'Umukiriya', supplier:'Utanga ibicuruzwa' }
  };
  for (const locale of ['en','fr','rw']) {
    const invoice = await renderInvoicePdf(locale);
    assert.ok(invoice.properties.some(x=>String(x.title).includes(expected[locale].invoice)), locale+' invoice title missing');
    assert.ok(invoice.text.some(x=>x.includes(expected[locale].customer)), locale+' invoice customer label missing');
    assert.ok(invoice.tables[0].head[0].some(x=>String(x).length>0), locale+' invoice table headings missing');
    assert.equal(invoice.filename,'INV-REVIEW-001.pdf');
    const payment = await renderPaymentReceiptPdf(locale);
    assert.ok(payment.properties.some(x=>String(x.title).includes(expected[locale].payment)), locale+' payment receipt title missing');
    assert.ok(payment.text.some(x=>x.includes('RWF 1250.00')), locale+' payment receipt amount missing');
    assert.equal(payment.filename,'receipt-pay-1.pdf');
    const bill = await renderSupplierBillPdf(locale);
    assert.ok(bill.properties.some(x=>String(x.title).includes(expected[locale].bill)), locale+' supplier bill title missing');
    assert.ok(bill.text.some(x=>x.includes(expected[locale].supplier)), locale+' supplier label missing');
    assert.ok(bill.tables[0].head[0].some(x=>String(x).length>0), locale+' supplier bill table headings missing');
    assert.equal(bill.filename,'BILL-REVIEW-001.pdf');
  }
});
