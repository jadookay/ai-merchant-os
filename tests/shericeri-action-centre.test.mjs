import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const app = readFileSync(new URL('../preview-live/index.html', import.meta.url), 'utf8');
const helperStart = app.indexOf('function sheriBuildActionCentreItems(context){');
const rendererStart = app.indexOf('function renderShericeriActionCentre(){', helperStart);
const rendererEnd = app.indexOf('\nfunction osLocalBusinessReview', rendererStart);
assert.ok(helperStart >= 0 && rendererStart > helperStart && rendererEnd > rendererStart, 'Action Centre functions must exist in the unified preview');

const helperSource = app.slice(helperStart, rendererStart);
const renderSource = app.slice(rendererStart, rendererEnd);
const run = (context) => new Function('context', 'sheriLocalized', 'money', helperSource + '; return sheriBuildActionCentreItems(context);')(
  context,
  (en) => en,
  (n) => 'RWF ' + Number(n || 0)
);

test('Action Centre prioritizes expired stock and surfaces evidence-backed local actions', () => {
  const items = run({
    access: { inventory: true, sales: true, finance: true },
    inventory: {
      lowStockCount: 2,
      lowStockItems: [{ name: 'Tea', quantity: 1 }],
      expiryAttention: [{ name: 'Milk', daysRemaining: -2 }, { name: 'Yogurt', daysRemaining: 4 }]
    },
    sales: { revenuePrevious30Days: 1000, revenueLast30Days: 700 },
    profitability: { estimatedNetProfit: -100 },
    cashFlow: { netRecordedCashMovement: -50 }
  });
  assert.equal(items[0].priority, 'urgent');
  assert.match(items[0].title, /expired stock/i);
  assert.ok(items.some(x => /low stock/i.test(x.title)));
  assert.ok(items.some(x => /falling sales/i.test(x.title)));
  assert.ok(items.some(x => /recorded loss/i.test(x.title)));
  assert.ok(items.some(x => /cash movement/i.test(x.title)));
  assert.deepEqual(items.map(x => ({ priority: x.priority, route: x.route })), [
    { priority: 'urgent', route: 'inventory' },
    { priority: 'high', route: 'inventory' },
    { priority: 'high', route: 'reports' },
    { priority: 'monitor', route: 'reports' },
    { priority: 'monitor', route: 'money' }
  ]);
});

test('Action Centre respects access scope and never invents actions from inaccessible records', () => {
  const items = run({
    access: { inventory: false, sales: false, finance: false },
    inventory: { lowStockCount: 12, lowStockItems: [{ name: 'Hidden', quantity: 0 }], expiryAttention: [{ daysRemaining: -1 }] },
    sales: { revenuePrevious30Days: 1000, revenueLast30Days: 1 },
    profitability: { estimatedNetProfit: -500 },
    cashFlow: { netRecordedCashMovement: -200 }
  });
  assert.deepEqual(items, []);
});

test('Action Centre is advisory-only and its buttons navigate without writing business records', () => {
  assert.match(app, /<section id="actionCentre" class="view">/);
  assert.match(app, /'actionCentre','payroll'/);
  assert.match(app, /onclick="show\('actionCentre'\)"/);
  assert.doesNotMatch(renderSource, /\.rpc\s*\(|sheriQueue\s*\(|sheriSyncOutbox\s*\(|accPostEntry\s*\(|\.insert\s*\(|\.update\s*\(|\.delete\s*\(/);
  assert.match(renderSource, /show\('inventory'\)|show\('reports'\)|show\('money'\)/);
  assert.match(renderSource, /does not create sales, purchases, payments, stock movements or journal entries/i);
});

test('Action Centre uses four-language inline labels and remains local-first', () => {
  assert.match(renderSource, /sheriLocalized\('Shericeri Action Centre','Centre d’action','Aho Shericeri igaragaza ibikorwa','Kituo cha hatua cha Shericeri'\)/);
  assert.match(renderSource, /Offline-ready:/);
  assert.match(renderSource, /buildOSBusinessInsightContext\(\)/);
  assert.doesNotMatch(helperSource, /fetch\s*\(|XMLHttpRequest|WebSocket|\.rpc\s*\(/);
});
