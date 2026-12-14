import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Script } from 'node:vm';

const app = readFileSync(new URL('../preview-live/index.html', import.meta.url), 'utf8');
const receipt = readFileSync(new URL('../preview-live/receipt-workflow.js', import.meta.url), 'utf8');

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

test('completed POS sale opens the receipt workflow without a second blocking confirm prompt', () => {
  assert.match(app, /printLastReceipt\(\);\s*const stockChecks=/);
  assert.doesNotMatch(app, /if\(confirm\('Print this POS receipt now\?'\)\)printLastReceipt\(\)/);
});
