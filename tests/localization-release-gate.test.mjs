import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runAudit, extractStaticKeys, auditLocale } from '../scripts/localization-release-gate.mjs';

const report = runAudit();
const app = readFileSync(new URL('../preview-live/index.html', import.meta.url), 'utf8');
const dynamicAudit = JSON.parse(readFileSync(new URL('../locales/dynamic-surface-audit.v14.5.0-rc.2.json', import.meta.url), 'utf8'));
const dynamicTriage = JSON.parse(readFileSync(new URL('../locales/dynamic-surface-triage.v14.5.0-rc.2.json', import.meta.url), 'utf8'));
const dynamicCallsiteAudit = JSON.parse(readFileSync(new URL('../locales/dynamic-callsite-audit.v14.5.0-rc.2.json', import.meta.url), 'utf8'));
const exceptionPropagationAudit = JSON.parse(readFileSync(new URL('../locales/dynamic-exception-propagation-audit.v14.5.0-rc.2.json', import.meta.url), 'utf8'));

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
  assert.equal(report.locales.sw.translatedKeys, 611);
  assert.equal(report.locales.sw.coveredKeys, 608);
  assert.equal(report.locales.sw.extraCount, 3);
  assert.equal(report.locales.sw.missingCount, 480);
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
  approved.translations['untracked key'] = 'Extra';
  assert.equal(auditLocale(approved, inventory).extraCount, 1);
  assert.equal(auditLocale(approved, inventory).complete, false);
  delete approved.translations['untracked key'];
  approved.translations['hello {name}'] = 'Bonjour';
  assert.equal(auditLocale(approved, inventory).placeholderMismatchCount, 1);
  assert.equal(auditLocale(approved, inventory).complete, false);
  approved.translations['hello {name}'] = { text: 'Bonjour {name}' };
  assert.equal(auditLocale(approved, inventory).invalidTranslationCount, 1);
  assert.equal(auditLocale(approved, inventory).missingCount, 1);
  assert.equal(auditLocale(approved, inventory).complete, false);
});

test('static extractor normalizes HTML entities and ignores script/style source', () => {
  const keys = extractStaticKeys('<p>Suppliers &amp; purchases</p><script>const x="hidden"</script><style>.x{}</style>');
  assert.deepEqual(keys, ['suppliers & purchases']);
});

test('dynamic UI sink audit captures user-facing candidates for manual inventory review', () => {
  assert.ok(dynamicAudit.counts.candidateStrings >= 300);
  assert.ok(dynamicAudit.candidates.every(candidate => candidate.reviewRequired === true));
  assert.ok(dynamicAudit.candidates.some(candidate => candidate.surfaces.includes('dialog')));
  assert.ok(dynamicAudit.candidates.some(candidate => candidate.surfaces.includes('toast-status')));
  assert.ok(dynamicAudit.candidates.some(candidate => candidate.surfaces.includes('exception-message')));
  assert.equal(dynamicTriage.candidates.length, dynamicAudit.candidates.length);
  assert.equal(dynamicTriage.counts.candidateStrings, dynamicAudit.candidates.length);
  assert.ok(dynamicTriage.candidates.every(candidate => candidate.reviewRequired === true));
  assert.ok(dynamicTriage.candidates.every(candidate => candidate.namespaceAssignment === 'provisional-keyword-and-source-context'));
  assert.ok(dynamicTriage.candidates.every(candidate => candidate.namespace !== 'unassigned'));
  assert.ok(dynamicTriage.candidates.every(candidate => candidate.translationStatus === 'not-started'));
  assert.equal(dynamicCallsiteAudit.heuristicCandidateCount, 357);
  assert.equal(dynamicCallsiteAudit.sourceLineMatched, 351);
  assert.equal(dynamicCallsiteAudit.manualTraceRequired, 0);
  assert.equal(dynamicCallsiteAudit.contextTracedLiteralUnresolved, 6);
  assert.equal(dynamicCallsiteAudit.fullyHumanReviewed, 0);
  assert.ok(dynamicCallsiteAudit.candidates.every(candidate => candidate.namespace && candidate.namespace !== 'unassigned'));
  assert.ok(dynamicCallsiteAudit.candidates.every(candidate => candidate.sourceLocations.every(line => line > 0 && line <= dynamicCallsiteAudit.sourceLineCount)));
  assert.ok(dynamicCallsiteAudit.candidates.every(candidate => ['source-line-match-found', 'context-traced-but-literal-match-unresolved'].includes(candidate.callsiteReview)));
  assert.equal(exceptionPropagationAudit.exceptionCandidateCount, 106);
  assert.equal(exceptionPropagationAudit.matchedSourceLineCount, 106);
  assert.equal(exceptionPropagationAudit.propagationStatus, 'not-verified');
  assert.ok(exceptionPropagationAudit.candidates.every(candidate => candidate.propagationStatus === 'unverified'));
});
