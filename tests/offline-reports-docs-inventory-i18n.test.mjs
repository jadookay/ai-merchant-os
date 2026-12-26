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
