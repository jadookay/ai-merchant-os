import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const html = readFileSync(new URL('../preview-live/index.html', import.meta.url), 'utf8');
const scriptStart = html.indexOf('<script id="aibos-credit-pos-v1">');
const scriptEnd = html.indexOf('</script>', scriptStart);
assert.ok(scriptStart >= 0 && scriptEnd > scriptStart, 'credit POS module must be present in the APK WebView entrypoint');
const creditScript = html.slice(scriptStart + '<script id="aibos-credit-pos-v1">'.length, scriptEnd);

test('customer credit reminder module parses and remains attached to the APK WebView entrypoint', () => {
  assert.doesNotThrow(() => new vm.Script(creditScript, { filename: 'aibos-credit-pos-v1.js' }));
  assert.match(html, /aibosCreditReminderList/);
  assert.match(html, /tel:/);
  assert.match(creditScript, /function creditRows\(/);
  assert.match(creditScript, /g\.balance=Math\.max\(0,g\.total-g\.paid\)/);
  assert.match(creditScript, /\.filter\(g=>g\.balance>0\.005\)/);
});

test('customer receipts save locally and post balanced cash or MoMo against receivables before sync', () => {
  const start = creditScript.indexOf('window.aibosCollectCredit=async function(id)');
  const end = creditScript.indexOf("document.addEventListener('input'", start);
  assert.ok(start >= 0 && end > start);
  const handler = creditScript.slice(start, end);
  assert.doesNotMatch(handler, /if\(!navigator\.onLine\)/, 'offline must not block recording a receipt');
  assert.match(handler, /await accEnsureBase\(\)/);
  assert.match(handler, /accAccountCode\(method==='momo'\?'1020':'1000'\)/);
  assert.match(handler, /accAccountCode\('1100'\)/);
  assert.match(handler, /direction:'receipt',source_type:'sale_invoice'/);
  assert.match(handler, /state\.payments\.push\(payment\)/);
  assert.match(handler, /state\.journalEntries\.push\(entry\)/);
  assert.match(handler, /state\.journalLines\.push\(line\)/);
  assert.match(handler, /debit:pending\.amount,credit:0/);
  assert.match(handler, /debit:0,credit:pending\.amount/);
  assert.match(handler, /type:'customer_credit_receipt'/);
  assert.match(handler, /payment_id:pending\.payment_id/);
  assert.match(handler, /pending_key:pendingKey/);
  assert.match(handler, /[Cc]ustomer credit repayment/);
  assert.match(handler, /local_saved=true/);
});

test('queued receipt replay is idempotent, provider-aware and waits for its offline sale to sync', () => {
  assert.match(html, /hasEarlier\('sale_cart_upsert',x=>\(x\.records\|\|\[\]\)\.some\(r=>r\.transaction_id===op\.transaction_id\)\)/);
  const handlers = [...html.matchAll(/op\.type==='customer_credit_receipt'\)\{await sheriSyncCustomerCreditReceipt\(op\)\}/g)];
  assert.equal(handlers.length, 2, 'main sync and 401 retry paths must both use the same receipt verifier');
  assert.match(html, /p_payment_id:op\.payment_id/);
  assert.match(html, /p_provider:op\.p_provider\|\|null/);
  assert.match(html, /await sheriDelete\('meta',op\.pending_key\)/);
  assert.match(html, /journal\.source_type/);
  assert.match(html, /source_type:'sale_receipt'/);
  assert.match(html, /async function sheriSyncCustomerCreditReceipt\(op\)[\s\S]*?sb\.rpc\('shericeri_record_customer_receipt'/);
});

test('ledger audit recognizes customer credit sale_receipt journals and validates receivables', () => {
  assert.match(html, /const paymentJournals=entries\.filter\(e=>\['payment','sale_receipt'\]\.includes\(e\.source_type\)&&e\.source_id===payment\.id&&!e\.voided\)/);
  assert.match(html, /\{accountId:payment\.account_id,debit:amount,credit:0\},\{code:'1100',debit:0,credit:amount\}/);
  assert.match(html, /Payment has multiple active payment\/receipt journals/);
});

test('receipt sync acknowledgement requires matching payment and balanced cash-to-receivables journal', () => {
  assert.match(html, /async function sheriSyncCustomerCreditReceipt\(op\)/);
  assert.match(html, /Customer repayment server record did not match the queued transaction/);
  assert.match(html, /Customer repayment journal is missing, duplicated or does not balance/);
  assert.match(html, /if\(op\.pending_key\)await sheriDelete\('meta',op\.pending_key\)/);
});

function handlerText() {
  const i = html.indexOf("else if(op.type==='customer_credit_receipt')");
  return html.slice(i, i + 900);
}

test('Android Call links launch the native dialler without requesting call permission', () => {
  const java = readFileSync(new URL('../android/app/src/main/java/rw/jadookay/aibos/MainActivity.java', import.meta.url), 'utf8');
  assert.match(java, /handleTelephoneLink/);
  assert.match(java, /"tel"\.equalsIgnoreCase\(uri\.getScheme\(\)\)/);
  assert.match(java, /new Intent\(Intent\.ACTION_DIAL, uri\)/);
  assert.match(java, /CUSTOMER_CALL_DIALER_FAILED/);
});
