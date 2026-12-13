import test from 'node:test';
import assert from 'node:assert/strict';

// Deterministic in-memory simulation of the contract observed in
// public.shericeri_sync_sale_cart. This is NOT a PostgreSQL integration test.
class PreviewSaleSimulator {
  constructor(stock) {
    this.stock = new Map(Object.entries(stock));
    this.sales = new Map();
    this.locks = new Map();
  }

  async withProductLocks(productIds, fn) {
    const ids = [...new Set(productIds)].sort();
    const releases = [];
    for (const id of ids) {
      const prior = this.locks.get(id) || Promise.resolve();
      let release;
      const next = new Promise(resolve => { release = resolve; });
      const queued = prior.then(() => next);
      this.locks.set(id, queued);
      await prior;
      releases.push(() => {
        release();
        if (this.locks.get(id) === queued) this.locks.delete(id);
      });
    }
    try { return await fn(); }
    finally { for (const release of releases.reverse()) release(); }
  }

  async syncCart({ transactionId, lines, expectedStock }) {
    const lineIds = lines.map(line => line.id);
    if (!transactionId || !lines.length || new Set(lineIds).size !== lineIds.length) {
      return { ok: false, reason: 'invalid_cart' };
    }
    const existing = this.sales.get(transactionId);
    if (existing) {
      const same = existing.length === lineIds.length &&
        existing.every(id => lineIds.includes(id));
      return same ? { ok: true, alreadyRecorded: true } :
        { ok: false, reason: 'partial_or_mismatched_replay' };
    }

    return this.withProductLocks(lines.map(x => x.productId), async () => {
      const products = [...new Set(lines.map(x => x.productId))];
      for (const productId of products) {
        const actual = this.stock.get(productId);
        const expected = expectedStock[productId];
        if (actual === undefined || expected === undefined || actual !== expected) {
          return { ok: false, reason: 'stock_conflict', productId, actual, expected };
        }
      }
      const totals = new Map();
      for (const line of lines) totals.set(line.productId,
        (totals.get(line.productId) || 0) + line.quantity);
      for (const [productId, quantity] of totals) {
        if (!Number.isInteger(quantity) || quantity <= 0 || this.stock.get(productId) < quantity) {
          return { ok: false, reason: 'insufficient_stock', productId };
        }
      }
      for (const [productId, quantity] of totals) {
        this.stock.set(productId, this.stock.get(productId) - quantity);
      }
      this.sales.set(transactionId, lineIds);
      return { ok: true, alreadyRecorded: false };
    });
  }
}

test('simulated two-device last-unit race: one sale commits and the other conflicts', async () => {
  const db = new PreviewSaleSimulator({ P1: 1 });
  const payload = device => ({
    transactionId: device, lines: [{ id: device + '-L1', productId: 'P1', quantity: 1 }],
    expectedStock: { P1: 1 }
  });
  const results = await Promise.all([db.syncCart(payload('A')), db.syncCart(payload('B'))]);
  assert.equal(results.filter(x => x.ok && !x.alreadyRecorded).length, 1);
  assert.equal(results.filter(x => !x.ok && x.reason === 'stock_conflict').length, 1);
  assert.equal(db.stock.get('P1'), 0);
  assert.equal(db.sales.size, 1);
});

test('simulated two-device multi-unit race prevents overselling', async () => {
  const db = new PreviewSaleSimulator({ P1: 3 });
  const payload = device => ({
    transactionId: device, lines: [{ id: device + '-L1', productId: 'P1', quantity: 2 }],
    expectedStock: { P1: 3 }
  });
  const results = await Promise.all([db.syncCart(payload('A')), db.syncCart(payload('B'))]);
  assert.equal(results.filter(x => x.ok).length, 1);
  assert.equal(results.filter(x => !x.ok && x.reason === 'stock_conflict').length, 1);
  assert.equal(db.stock.get('P1'), 1);
});

test('simulated reverse-order overlapping carts serialize without lock-order inversion', async () => {
  const db = new PreviewSaleSimulator({ P1: 2, P2: 2 });
  const a = { transactionId: 'A', lines: [
    { id: 'A1', productId: 'P1', quantity: 1 }, { id: 'A2', productId: 'P2', quantity: 1 }],
    expectedStock: { P1: 2, P2: 2 } };
  const b = { transactionId: 'B', lines: [
    { id: 'B1', productId: 'P2', quantity: 1 }, { id: 'B2', productId: 'P1', quantity: 1 }],
    expectedStock: { P1: 2, P2: 2 } };
  const results = await Promise.all([db.syncCart(a), db.syncCart(b)]);
  assert.equal(results.filter(x => x.ok).length, 1);
  assert.equal(results.filter(x => !x.ok && x.reason === 'stock_conflict').length, 1);
  assert.equal(db.stock.get('P1'), 1);
  assert.equal(db.stock.get('P2'), 1);
});

test('simulated lost response retry with same transaction and line IDs does not deduct stock twice', async () => {
  const db = new PreviewSaleSimulator({ P1: 5 });
  const payload = { transactionId: 'stable-tx', lines: [
    { id: 'stable-line', productId: 'P1', quantity: 2 }], expectedStock: { P1: 5 } };
  const first = await db.syncCart(payload);
  const retry = await db.syncCart(payload);
  assert.equal(first.ok, true);
  assert.deepEqual(retry, { ok: true, alreadyRecorded: true });
  assert.equal(db.stock.get('P1'), 3);
  assert.equal(db.sales.size, 1);
});

test('simulated partial/mismatched replay is rejected without changing stock', async () => {
  const db = new PreviewSaleSimulator({ P1: 5 });
  await db.syncCart({ transactionId: 'tx', lines: [
    { id: 'L1', productId: 'P1', quantity: 1 }], expectedStock: { P1: 5 } });
  const retry = await db.syncCart({ transactionId: 'tx', lines: [
    { id: 'L1', productId: 'P1', quantity: 1 }, { id: 'L2', productId: 'P1', quantity: 1 }],
    expectedStock: { P1: 4 } });
  assert.equal(retry.ok, false);
  assert.equal(retry.reason, 'partial_or_mismatched_replay');
  assert.equal(db.stock.get('P1'), 4);
});
