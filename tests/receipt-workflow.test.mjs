import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { Script } from 'node:vm';

const app = readFileSync(new URL('../preview-live/index.html', import.meta.url), 'utf8');
const receipt = readFileSync(new URL('../preview-live/receipt-workflow.js', import.meta.url), 'utf8');
const android = readFileSync(new URL('../android/app/src/main/java/rw/jadookay/aibos/MainActivity.java', import.meta.url), 'utf8');
const gradle = readFileSync(new URL('../android/app/build.gradle', import.meta.url), 'utf8');

test('receipt workflow parses as executable JavaScript', () => {
  assert.doesNotThrow(() => new Script(receipt));
});

test('POS receipt is presented inside the app, never by replacing the WebView window', () => {
  assert.match(app, /<script src="receipt-workflow\.js\?v=1"><\/script>/);
  assert.match(receipt, /window\.printLastReceipt=function\(\)\{openReceipt\(window\.__lastReceipt\);\}/);
  assert.doesNotMatch(receipt, /window\.open\s*\(/);
  assert.match(receipt, /modal\.id='aibosReceiptModal'/);
  assert.match(receipt, /id="aibosReceiptPaper"/);
});

test('receipt gives the merchant print, save-PDF, cancel and dashboard actions', () => {
  for (const id of [
    'aibosReceiptPrint', 'aibosReceiptSave',
    'aibosReceiptCancel', 'aibosReceiptDashboard'
  ]) assert.ok(receipt.includes(id), `Missing receipt action: ${id}`);
  assert.match(receipt, /window\.print\(\)/);
  assert.match(receipt, /window\.show\('dashboard'\)/);
  assert.match(receipt, /@media print/);
});

test('receipt actions do not create, post or enqueue another sale', () => {
  for (const forbidden of ['recordSale(', 'sheriQueue(', 'sale_cart_upsert', 'state.sales.push', 'sb.rpc(']) {
    assert.ok(!receipt.includes(forbidden), `Receipt UI must not mutate sales: ${forbidden}`);
  }
  assert.match(receipt, /Printing or closing this receipt will not create another sale/);
});

test('completed POS sale opens the receipt workflow after the local persistence attempt', () => {
  const saleBlock=app.lastIndexOf('const stockChecks=[...new Map(checked.map');
  const receiptCall=app.indexOf('printLastReceipt();',saleBlock);
  assert.ok(saleBlock>=0 && receiptCall>saleBlock,'Receipt must open after the local snapshot/outbox write attempt.');
  assert.doesNotMatch(app, /if\(confirm\('Print this POS receipt now\?'\)\)printLastReceipt\(\)/);
});

test('receipt modal renders sample data and its actions never mutate the completed sale', () => {
  const elements = new Map();
  const makeElement = id => ({
    id, style: { setProperty() {}, overflow: '' }, classList: {
      values: new Set(),
      add(value) { this.values.add(value); },
      remove(value) { this.values.delete(value); },
      contains(value) { return this.values.has(value); }
    },
    listeners: {}, setAttribute() {}, focus() {},
    addEventListener(name, callback) { this.listeners[name] = callback; },
    appendChild(child) { if (child.id) elements.set(child.id, child); }
  });
  const document = {
    getElementById(id) { return elements.get(id) || null; },
    createElement() {
      const element=makeElement('');
      let markup='';
      Object.defineProperty(element,'innerHTML',{
        get(){return markup;},
        set(value){
          markup=String(value);
          for(const match of markup.matchAll(/id="([^"]+)"/g)){
            if(!elements.has(match[1]))elements.set(match[1],makeElement(match[1]));
          }
        }
      });
      return element;
    },
    head: { appendChild(element) { if (element.id) elements.set(element.id, element); } },
    addEventListener() {},
    body: { style: {}, appendChild(element) { if (element.id) elements.set(element.id, element); } }
  };
  let printCalls = 0;
  let dashboard = '';
  const sale = {
    invoice: 'TEST-001', business: 'Demo Shop', createdAt: '2026-12-14T10:00:00Z',
    total: 1250, method: 'Cash', paperWidth: '58mm', cashier: 'Demo Cashier',
    items: [{ name: 'Soap', qty: 2, price: 625 }]
  };
  const window = {
    __lastReceipt: sale,
    sheriDocumentText: en => en,
    sheriDocumentPdfText: value => value,
    sheriDocumentMoney: value => 'RWF ' + value,
    sheriDocumentReceiptDateTime: value => value,
    sheriDocumentDate: value => value,
    sheriDocumentAutoText: value => value,
    addEventListener() {},
    focus() {},
    print() { printCalls++; },
    show(view) { dashboard = view; }
  };
  runInNewContext(receipt, { window, document, JSON, Array, String, Number });
  window.printLastReceipt();
  assert.ok(elements.get('aibosReceiptModal').classList.contains('open'));
  assert.match(elements.get('aibosReceiptPaper').innerHTML, /TEST-001/);
  assert.match(elements.get('aibosReceiptPaper').innerHTML, /Soap/);
  elements.get('aibosReceiptPrint').listeners.click();
  elements.get('aibosReceiptSave').listeners.click();
  assert.equal(printCalls, 2);
  assert.ok(elements.get('aibosReceiptModal').classList.contains('open'));
  elements.get('aibosReceiptCancel').listeners.click();
  assert.equal(elements.get('aibosReceiptModal').classList.contains('open'), false);
  window.printLastReceipt();
  elements.get('aibosReceiptDashboard').listeners.click();
  assert.equal(dashboard, 'dashboard');
  assert.deepEqual(window.__lastReceipt, sale);
});

test('Android receipt actions use the native print dialog and stay origin-restricted', () => {
  assert.match(receipt, /window\.AIBOSXNativePrint\.printReceipt\(mode,activeReceipt\.paperWidth/);
  assert.match(android, /@JavascriptInterface/);
  assert.match(android, /PrintManager/);
  assert.match(android, /createPrintDocumentAdapter\(jobName\)/);
  assert.match(android, /jadookay\.github\.io/);
  assert.match(android, /ai-merchant-os-locale-preview\/preview-live/);
  assert.match(android, /PRINT_BLOCKED_UNTRUSTED_ORIGIN/);
  assert.match(gradle, /versionCode 10/);
  assert.match(gradle, /14\.5\.0-rc\.6-preview\.5/);
});
