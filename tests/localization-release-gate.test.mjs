import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runAudit, extractStaticKeys, auditLocale } from '../scripts/localization-release-gate.mjs';

const report = runAudit();
const app = readFileSync(new URL('../preview-live/index.html', import.meta.url), 'utf8');

test('canonical inventory contains every statically visible interface string', () => {
  assert.equal(report.missingStaticCount, 0, report.missingStatic.join('\\n'));
  assert.ok(report.staticKeyCount >= 500);
  assert.ok(report.inventoryKeyCount >= report.staticKeyCount);
});

test('locale packs are versioned and remain blocked until complete', () => {
  for (const locale of ['rw', 'fr', 'sw']) {
    assert.equal(report.locales[locale].versionMatches, true);
    assert.equal(report.locales[locale].complete, false);
    assert.equal(report.locales[locale].humanApproved, false);
    assert.equal(report.locales[locale].voiceApproved, false);
  }
  assert.equal(report.locales.rw.missingCount, 0);
  assert.equal(report.locales.fr.missingCount, 0);
  assert.ok(report.locales.sw.missingCount > 0);
  assert.ok(app.includes('rw:{complete:false'));
  assert.ok(app.includes('fr:{complete:false'));
  assert.ok(app.includes('sw:{complete:false'));
});

test('locale release gate requires zero missing keys, placeholder parity and human/voice approval', () => {
  const inventory = {
    releaseLine: 'test-v1',
    requiredNamespaces: ['core'],
    keys: [{ key: 'hello {name}', namespace: 'core' }]
  };
  const approved = {
    locale: 'fr', version: 'test-v1', inventoryVersion: 'test-v1',
    status: 'approved', complete: true,
    humanReview: { status: 'approved', reviewer: 'reviewer', reviewedAt: '2026-12-12' },
    voiceReview: { status: 'approved', reviewer: 'reviewer', reviewedAt: '2026-12-12' },
    translations: { 'hello {name}': 'Bonjour {name}' }
  };
  assert.equal(auditLocale(approved, inventory).complete, true);
  approved.translations['hello {name}'] = 'Bonjour';
  assert.equal(auditLocale(approved, inventory).placeholderMismatchCount, 1);
  assert.equal(auditLocale(approved, inventory).complete, false);
});

test('static extractor normalizes HTML entities and ignores script/style source', () => {
  const keys = extractStaticKeys('<p>Suppliers &amp; purchases</p><script>const x="hidden"</script><style>.x{}</style>');
  assert.deepEqual(keys, ['suppliers & purchases']);
});
