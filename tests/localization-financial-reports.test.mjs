import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const app = readFileSync(new URL('../preview-live/index.html', import.meta.url), 'utf8');
const inventory = JSON.parse(readFileSync(new URL('../locales/source-inventory.v14.5.0-rc.6.json', import.meta.url), 'utf8'));
const packs = Object.fromEntries(['fr','rw','sw'].map(locale => [locale,
  JSON.parse(readFileSync(new URL('../locales/' + locale + '.v14.5.0-rc.6.json', import.meta.url), 'utf8'))
]));
const normalize = value => String(value).normalize('NFKC').replace(/\s+/g, ' ').trim().toLocaleLowerCase();
const requiredReportLabels = [
  'Reports',
  'Choose a report to open it in a dedicated view.',
  'Report period', 'View by', 'From', 'To', 'Apply dates', 'All recorded dates',
  'All time', 'Daily', 'Weekly', 'Monthly', 'Yearly', 'Selected dates',
  'Check ledger integrity', 'Review and repair ledger',
  'Profit & Loss', 'Income, costs and net profit',
  'Balance Sheet', 'Assets, liabilities and equity',
  'Cash Flow', 'Operating, investing and financing',
  'Trial Balance', 'Debit and credit balances',
  'General Ledger', 'Account activity and balances',
  'Audit Trail & Recent Activity', 'Recent activity and change history',
  'Financial statement', 'All financial statements',
  'Download Profit & Loss', 'Download Balance Sheet', 'Download Cash Flow', 'Download Trial Balance',
  'Download', 'PDF', 'MS Word', 'Excel',
  "All financial statements",
  "Inventory at cost",
  "Cash movement in selected period",
  "Customer receipts recorded",
  "Supplier / expense payments recorded",
  "Non-current assets",
  "Unclassified assets",
  "Non-current liabilities",
  "Unclassified liabilities",
  "Total non-current assets",
  "Total unclassified assets",
  "Total non-current liabilities",
  "Total unclassified liabilities",
  "Total other income",
  "Inventory write-offs / stock losses",
  "Inventory control account (1200)",
  "Inventory valuation difference",
  "Tax payable (included in liabilities)",
];

test('all financial report controls and headings are represented in the canonical inventory and all draft packs', () => {
  const byKey = new Map(inventory.keys.map(row => [normalize(row.source || row.key), row]));
  for (const source of requiredReportLabels) {
    const row = byKey.get(normalize(source));
    assert.ok(row, 'financial report source label missing from inventory: ' + source);
    for (const locale of ['fr','rw','sw']) {
      const translated = packs[locale].translations[row.key];
      assert.equal(typeof translated, 'string', locale + ' missing translation: ' + source);
      assert.ok(translated.trim().length > 0, locale + ' empty translation: ' + source);
    }
  }
});

test('financial report launcher exposes all six statement and audit destinations', () => {
  const start = app.indexOf('<div id="statementLauncher"');
  const end = app.indexOf('</div>', start);
  assert.ok(start >= 0 && end > start, 'financial statement launcher must exist');
  const launcher = app.slice(start, app.indexOf('<div id="statementDetailBarHome"', start));
  for (const label of ['Profit &amp; Loss','Balance Sheet','Cash Flow','Trial Balance','General Ledger','Audit Trail']) {
    assert.ok(launcher.includes(label), 'statement launcher missing ' + label);
  }
  assert.equal((launcher.match(/class="statement-tile"/g) || []).length, 6);
});

test('financial statement export controls retain all supported formats for the four primary statements', () => {
  const start = app.indexOf('<div class="grid2 section statement-grid">');
  const end = app.indexOf('<div class="card section statement-grid">', start);
  assert.ok(start >= 0 && end > start, 'primary financial statement cards must exist');
  const cards = app.slice(start, end);
  for (const statement of ['accPL','accBS','accCF','accTB']) {
    assert.ok(cards.includes("exportStatement('" + statement + "'"), statement + ' export action missing');
  }
  for (const format of ["'pdf'","'doc'","'xlsx'"]) {
    assert.ok(cards.includes(format), 'financial export format missing: ' + format);
  }
});

test('rendered financial statements localize every dynamic line item, table heading, status and empty state', () => {
  const start = app.indexOf('const statementsVerified=');
  const end = app.indexOf('// POS sale revenue', start);
  assert.ok(start >= 0 && end > start, 'financial statement renderer must exist');
  const renderer = app.slice(start, end);
  const required = [
    'Overdue receivables:', 'Overdue payables:', 'Cost of goods sold (COGS)', 'Gross profit',
    'Total assets', 'Total liabilities', 'Tax payable (included in liabilities)',
    'Input tax receivable (included in assets)', 'Equity including current-period profit',
    'Code', 'Account', 'Debit', 'Credit', 'Total', 'Debits and credits balance.',
    'Trial Balance difference:', 'No posted account balances exist for this reporting date yet.',
    'Date', 'Description', 'No journal entries yet.', 'Time', 'User', 'Action',
    'Entity', 'Reason', 'Details', 'No audit events yet.'
  ];
  for (const label of required) assert.ok(renderer.includes(label), 'report renderer missing source label: ' + label);
  for (const label of [
    'sheriLocalized(\'Overdue receivables:', 'sheriLocalized(\'Overdue payables:',
    'sheriLocalized(\'Cost of goods sold (COGS)', 'sheriLocalized(\'Gross profit',
    'sheriLocalized(\'Total assets', 'sheriLocalized(\'Total liabilities',
    'sheriLocalized(\'Tax payable (included in liabilities)',
    'sheriLocalized(\'Input tax receivable (included in assets)',
    'sheriLocalized(\'Equity including current-period profit',
    'sheriLocalized(\'Code', 'sheriLocalized(\'Account', 'sheriLocalized(\'Debit',
    'sheriLocalized(\'Credit', 'sheriLocalized(\'Total', 'sheriLocalized(\'Date',
    'sheriLocalized(\'Description', 'sheriLocalized(\'Time', 'sheriLocalized(\'User',
    'sheriLocalized(\'Action', 'sheriLocalized(\'Entity', 'sheriLocalized(\'Reason',
    'sheriLocalized(\'Details'
  ]) assert.ok(renderer.includes(label), 'report label lacks four-language runtime localization: ' + label);
  for (const label of ['No journal entries yet.','No audit events yet.','No posted account balances exist for this reporting date yet.']) {
    assert.ok(renderer.includes('sheriLocalized(\'' + label), 'empty state lacks four-language localization: ' + label);
  }
  assert.match(renderer, /sheriDocumentDateTime\(x\.created_at\)/, 'audit timestamps must use selected document locale');
});

test('trial balance and ledger/audit empty states are runtime templates, not literal interpolation text', () => {
  const start = app.indexOf('const tbRows=[];');
  const end = app.indexOf('// POS sale revenue', start);
  assert.ok(start >= 0 && end > start);
  const renderer = app.slice(start, end);
  assert.match(renderer, /innerHTML=tbRows\.length\?\`<table/);
  assert.match(renderer, /innerHTML=gl\.length\?\`<table/);
  assert.match(renderer, /innerHTML=state\.auditLog\.length\?\`<table/);
  assert.match(renderer, /sheriDocumentDateTime\(x\.created_at\)/);
  assert.doesNotMatch(renderer, /<th>(?:Date|Description|Debit|Credit|Time|User|Action|Entity|Reason|Details)<\/th>/, 'ledger and audit table headings must use localized runtime labels');
});

test('every rendered financial statement source string has French, Kinyarwanda and Kiswahili draft translations', () => {
  const start = app.indexOf('const statementsVerified=');
  const end = app.indexOf('// POS sale revenue', start);
  const renderer = app.slice(start, end);
  const sources = [...renderer.matchAll(/sheriLocalized\(\s*(['"])(.*?)\1/g)].map(match => match[2]);
  const unique = [...new Set(sources.map(normalize))];
  assert.ok(unique.length >= 50, 'expected complete financial statement label set');
  for (const key of unique) {
    for (const locale of ['fr','rw','sw']) {
      const value = packs[locale].translations[key];
      assert.equal(typeof value, 'string', locale + ' missing report translation: ' + key);
      assert.ok(value.trim(), locale + ' empty report translation: ' + key);
    }
    assert.ok(inventory.keys.some(row => normalize(row.key) === key), 'report source missing from canonical inventory: ' + key);
  }
});

test('opened report title and PDF, Word and Excel exports use the selected document locale', () => {
  const openStart = app.indexOf('function sheriOpenStatement(');
  const openEnd = app.indexOf('\nfunction sheriCloseStatement', openStart);
  assert.ok(openStart >= 0 && openEnd > openStart);
  assert.match(app.slice(openStart, openEnd), /statementDetailTitle'\)\.textContent=sheriDocumentAutoText\(title\)/);
  const exportStart = app.indexOf('async function exportStatement(');
  const exportEnd = app.indexOf('\nfunction accCashFlowForPeriod', exportStart);
  assert.ok(exportStart >= 0 && exportEnd > exportStart);
  const exporter = app.slice(exportStart, exportEnd);
  for (const token of ['sheriDocumentLocale()','sheriDocumentAutoText(title||\'Report\')','<html lang=','sheriDocumentAutoText(\'Item\')','sheriDocumentAutoText(\'Amount\')','sheriEnsurePdf()','sheriEnsureXlsx()']) {
    assert.ok(exporter.includes(token), 'localized document export missing ' + token);
  }
});
