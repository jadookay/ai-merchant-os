import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const app = readFileSync(new URL('../preview-live/index.html', import.meta.url), 'utf8');
const start = app.indexOf('function sheriParseMobileMoneyCsv(');
assert.ok(start >= 0, 'the unified app must expose its CSV normalization function');
const nextFunction = app.slice(start).search(/\n(?:async )?function /);
const end = nextFunction < 0 ? app.length : start + nextFunction;
const parserSource = app.slice(start, end);
const parse = new Function('text', 'defaultCurrency',
  parserSource + '\nreturn sheriParseMobileMoneyCsv(text, defaultCurrency);');

test('MTN-style comma CSV normalizes received transactions, fees, net amount and quoted commas', () => {
  const csv = [
    'Transaction ID,Transaction Date,Transaction Type,Amount,Fee,Net Amount,Currency,Sender Name,Sender Phone,Status,Description',
    'MTN-001,2026-12-13T10:00:00Z,Received,"1,250.00",15,1235,RWF,"Jane Doe",0788000001,SUCCESS,"POS collection, shop one"'
  ].join('\n');
  const result = parse(csv, 'RWF');
  assert.equal(result.lines.length, 1);
  assert.equal(result.lines[0].external_reference, 'MTN-001');
  assert.equal(result.lines[0].direction, 'in');
  assert.equal(result.lines[0].amount, 1250);
  assert.equal(result.lines[0].fee_amount, 15);
  assert.equal(result.lines[0].net_amount, 1235);
  assert.equal(result.lines[0].counterparty_name, 'Jane Doe');
  assert.equal(result.lines[0].counterparty_phone, '0788000001');
  assert.equal(result.lines[0].description, 'POS collection, shop one');
  assert.equal(result.lines[0].provider_status, 'SUCCESS');
  assert.equal(result.currency, 'RWF');
});

test('Airtel-style semicolon CSV normalizes decimal-comma values and day-first dates', () => {
  const csv = [
    'Reference;Value Date;Credit;Debit;Charge;Net;Phone Number;Name;Remarks;Status;Currency',
    'AIR-001;13/12/2026 10:30;1.250,00;;15,00;1.235,00;0788000002;"Doe, Jane";"Merchant, shop";SUCCESS;RWF'
  ].join('\n');
  const result = parse(csv, 'RWF');
  assert.equal(result.lines[0].external_reference, 'AIR-001');
  assert.equal(result.lines[0].transaction_at, '2026-12-13T10:30:00.000Z');
  assert.equal(result.lines[0].direction, 'in');
  assert.equal(result.lines[0].amount, 1250);
  assert.equal(result.lines[0].fee_amount, 15);
  assert.equal(result.lines[0].net_amount, 1235);
  assert.equal(result.lines[0].counterparty_name, 'Doe, Jane');
  assert.equal(result.lines[0].description, 'Merchant, shop');
  assert.equal(result.periodStart, '2026-12-13');
  assert.equal(result.periodEnd, '2026-12-13');
});

test('debit-only statement rows become outgoing payments and include provider fees in gross net flow', () => {
  const csv = [
    'Reference,Date,Debit,Fee,Currency',
    'OUT-001,2026-12-13,500,5,RWF'
  ].join('\n');
  const result = parse(csv, 'RWF');
  assert.equal(result.lines[0].direction, 'out');
  assert.equal(result.lines[0].amount, 500);
  assert.equal(result.lines[0].fee_amount, 5);
  assert.equal(result.lines[0].net_amount, 505);
});

test('CSV parser rejects a statement whose currency differs from the merchant currency', () => {
  const csv = 'Reference,Date,Amount,Direction,Currency\nFX-001,2026-12-13,10,in,USD';
  assert.throws(() => parse(csv, 'RWF'), /does not match merchant currency RWF/i);
});

test('CSV parser rejects unclear directions and invalid transaction dates instead of guessing', () => {
  assert.throws(
    () => parse('Reference,Date,Amount\nBAD-001,2026-12-13,10', 'RWF'),
    /direction is unclear/i
  );
  assert.throws(
    () => parse('Reference,Date,Amount,Direction\nBAD-002,not-a-date,10,in', 'RWF'),
    /transaction date is missing or invalid/i
  );
});

test('CSV parser rejects malformed fee and net values instead of silently replacing them with estimates', () => {
  const badFee = 'Reference,Date,Amount,Direction,Fee,Currency\nBAD-FEE,2026-12-13,10,in,N/A,RWF';
  const badNet = 'Reference,Date,Amount,Direction,Fee,Net,Currency\nBAD-NET,2026-12-13,10,in,1,N/A,RWF';
  assert.throws(() => parse(badFee, 'RWF'), /fee amount is invalid/i);
  assert.throws(() => parse(badNet, 'RWF'), /net amount is invalid/i);
});

test('missing provider references receive deterministic retry-safe fingerprints', () => {
  const csv = 'Date,Amount,Direction,Phone,Name\n2026-12-13T10:00:00Z,10,in,0788000003,Customer';
  const first = parse(csv, 'RWF');
  const retry = parse(csv, 'RWF');
  assert.match(first.lines[0].external_reference, /^AUTO-[0-9a-f]{8}$/);
  assert.equal(first.lines[0].external_reference, retry.lines[0].external_reference);
});
