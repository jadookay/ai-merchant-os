import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const app = readFileSync(new URL('../preview-live/index.html', import.meta.url), 'utf8');
const inventory = JSON.parse(readFileSync(new URL('../locales/source-inventory.v14.5.0-rc.6.json', import.meta.url), 'utf8'));
const packs = Object.fromEntries(['fr','rw','sw'].map(locale => [locale,
  JSON.parse(readFileSync(new URL('../locales/' + locale + '.v14.5.0-rc.6.json', import.meta.url), 'utf8'))
]));
const normalize = value => String(value).normalize('NFKC').replace(/\s+/g, ' ').trim().toLowerCase();

const templates = [
  {
    source: 'Showing latest 1,000 of {count} movements; summary totals include all movements.',
    fr: 'Affichage des 1 000 mouvements les plus récents sur {count} ; les totaux du résumé couvrent tous les mouvements.',
    rw: 'Hagaragazwa ihinduka 1,000 riheruka muri {count}; imibare y’incamake ikubiyemo ihinduka ryose.',
    sw: 'Inaonyesha mabadiliko 1,000 ya hivi karibuni kati ya {count}; jumla za muhtasari zinajumuisha mabadiliko yote.'
  },
  {
    source: 'Historical stock balances are unavailable for {count} products in this date range; dashes mean unavailable, not zero.',
    fr: 'Les soldes historiques de stock ne sont pas disponibles pour {count} produits sur cette période ; les tirets signifient indisponible, pas zéro.',
    rw: 'Imibare y’amateka y’ububiko ntiboneka ku bicuruzwa {count} muri iki gihe; uturongo dushushanyije dusobanura ko itaboneka, si zeru.',
    sw: 'Salio la kihistoria la bidhaa halipatikani kwa bidhaa {count} katika kipindi hiki; alama za mstari zinaonyesha kutopatikana, si sifuri.'
  }
];

test('inventory movement status templates are source-inventoried and translated with placeholder parity', () => {
  const byKey = new Map(inventory.keys.map(row => [normalize(row.source || row.key), row]));
  for (const template of templates) {
    const key = normalize(template.source);
    const row = byKey.get(key);
    assert.ok(row, 'inventory report template missing from canonical inventory: ' + template.source);
    assert.equal(row.namespace, 'inventory');
    assert.ok(app.includes("sheriLocalized('" + template.source + "'"), 'runtime callsite missing: ' + template.source);
    for (const locale of ['fr','rw','sw']) {
      const expected = template[locale];
      assert.equal(packs[locale].translations[row.key], expected, locale + ' translation mismatch: ' + template.source);
      assert.equal((expected.match(/\{count\}/g) || []).length, 1, locale + ' placeholder mismatch: ' + template.source);
    }
  }
  assert.ok(app.includes(".replace('{count}',Number(data.movement_count||0))"));
  assert.ok(app.includes(".replace('{count}',Number(data.history_incomplete_count))"));
  assert.ok(app.includes('dashes mean unavailable, not zero.'));
});

test('inventory movement report retains date-filtered detail and truthful unavailable-history status', () => {
  const start = app.indexOf('function loadInventoryMovementReport(');
  const end = app.indexOf('function renderInventoryMovementReport(', start);
  assert.ok(start >= 0 && end > start, 'inventory movement loader must exist');
  const loader = app.slice(start, end);
  assert.ok(loader.includes('movement_detail_truncated'));
  assert.ok(loader.includes('history_incomplete_count'));
  assert.ok(loader.includes('inventoryMovementReportCache'));
  assert.ok(loader.includes('summary totals include all movements.'));
});
