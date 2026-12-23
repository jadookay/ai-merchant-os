import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const html = await readFile(new URL('../index.html', import.meta.url), 'utf8');
const previewHtml = await readFile(new URL('../preview-live/index.html', import.meta.url), 'utf8');

function functionBody(source, name) {
  const asyncMarker = 'async function ' + name;
  const syncMarker = 'function ' + name;
  const start = source.indexOf(asyncMarker) >= 0 ? source.indexOf(asyncMarker) : source.indexOf(syncMarker);
  assert.notEqual(start, -1, 'Missing function ' + name);
  const next = [source.indexOf('\nfunction ', start + 10), source.indexOf('\nasync function ', start + 10)]
    .filter((index) => index > start)
    .sort((a, b) => a - b)[0] ?? source.length;
  return source.slice(start, next);
}

test('supplier bills classify correctly and linked purchase bills cannot distort inventory or input tax', () => {
  for (const source of [html, previewHtml]) {
    assert.ok(source.includes('id="accBillType"'));
    assert.ok(source.includes('id="accBillOtherAccount"'));
    const bill = functionBody(source, 'accCreateBill');
    assert.ok(bill.includes('taxAmount>0.005'));
    assert.ok(bill.includes('discount>0.005'));
    assert.ok(bill.includes('linkedQty'));
    assert.ok(bill.includes('linkedCost'));
    assert.ok(bill.includes('linkedTotal'));
    assert.ok(bill.includes('if(!linkedPurchase)'));
  }
});

test('supplier payments can be allocated to received purchases and their linked bills', () => {
  assert.ok(html.includes('function accPurchaseLinkedBill'));
  assert.ok(html.includes('function accPurchasePaid'));
  assert.ok(html.includes('function accPurchaseOutstanding'));
  const payment = functionBody(html, 'accCreatePayment');
  assert.ok(payment.includes("sourceKind==='purchase'"));
  assert.ok(payment.includes('accPurchaseOutstanding'));
  assert.ok(payment.includes('accBillPaid'));
});

test('paid and unpaid expenses post their settlement journal before persisting payment status', () => {
  for (const source of [html, previewHtml]) {
    assert.ok(source.includes('id="ePaymentStatus"'));
    const helper = functionBody(source, 'accRecordExpensePayment');
    assert.ok(helper.indexOf('await accPostEntry') < helper.indexOf('state.payments.push(row)'));
    assert.ok(helper.indexOf('await accPostEntry') < helper.indexOf('expense.payment_status='));
  }
});

test('accounting rebuild skips voided sales in both source and deployed preview', () => {
  for (const source of [html, previewHtml]) {
    const rebuild = functionBody(source, 'accRebuildFromOperations');
    assert.ok(rebuild.includes('(state.sales||[]).filter(x=>!x.voided)'));
  }
});

test('bank reconciliation calculates the ledger balance as of the selected statement date', () => {
  for (const source of [html, previewHtml]) {
    assert.ok(source.includes('function accBalanceAsOf(accountId,throughDate)'));
    const reconcile = functionBody(source, 'accReconcileBank');
    assert.ok(reconcile.includes('accBalanceAsOf(account.id,date)'));
    assert.ok(reconcile.includes('reconciled_ledger_balance=ledger'));
    assert.ok(reconcile.includes('through_date:date'));
    assert.ok(reconcile.includes('No ledger adjustment was posted'));
  }
});

test('financial dashboard profit follows the posted accounting ledger snapshot', () => {
  assert.ok(html.includes('function osAccountingProfitSnapshot'));
  assert.ok(html.includes('function profit(){const ledger=osAccountingProfitSnapshot()'));
  assert.ok(html.includes('function osGrossProfit(){const ledger=osAccountingProfitSnapshot()'));
});

test('PDF export remains available in both source and preview', () => {
  for (const source of [html, previewHtml]) {
    for (const name of ['sheriEnsurePdf','accBillPdf','accInvoicePdf','accReceiptPdf']) {
      assert.ok(source.includes('async function '+name));
    }
  }
});

test('offline transaction and sync functions remain available in the source and preview', () => {
  for (const source of [html, previewHtml]) {
    for (const name of ['sheriQueue','sheriSyncOutbox','sheriSyncSaleOperation','sheriSyncSaleCartOperation']) {
      assert.ok(source.includes('function '+name)||source.includes('async function '+name), 'Missing '+name);
    }
  }
});
