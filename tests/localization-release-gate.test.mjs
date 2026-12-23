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
const edgeFunctionAudit = JSON.parse(readFileSync(new URL('../locales/edge-function-localization-audit.v14.5.0-rc.2.json', import.meta.url), 'utf8'));
const documentOutputAudit = JSON.parse(readFileSync(new URL('../locales/document-output-audit.v14.5.0-rc.2.json', import.meta.url), 'utf8'));
const databaseMessageAudit = JSON.parse(readFileSync(new URL('../locales/database-message-audit.v14.5.0-rc.2.json', import.meta.url), 'utf8'));
const surfaceExpansion = JSON.parse(readFileSync(new URL('../locales/surface-expansion-register.v14.5.0-rc.3.json', import.meta.url), 'utf8'));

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
  for (const locale of ['rw', 'fr', 'sw']) {
    assert.equal(report.locales[locale].translatedKeys, 1376);
    assert.equal(report.locales[locale].coveredKeys, 1376);
    assert.equal(report.locales[locale].extraCount, 0);
  }
  assert.equal(report.locales.sw.missingCount, 0);
  assert.ok(app.includes('rw:{complete:false'));
  assert.ok(app.includes('fr:{complete:false'));
  assert.ok(app.includes('sw:{complete:false'));
});

test('all four language choices remain enabled in every environment, including offline fallback', () => {
  assert.match(app, /supported=\['en',\.\.\.AIBOS_LOCALE_CODES\]/);
  assert.match(app, /option\.disabled=false/);
  assert.match(app, /reviewAvailable:true/);
  assert.match(app, /built-in translations and English fallbacks remain active/i);
  assert.match(app, /manifest\.previewReview\.scope==='all-environments'/);
  assert.doesNotMatch(app, /non-English languages remain disabled/);
  const manifest = JSON.parse(readFileSync(new URL('../locales/manifest.v14.5.0-rc.6.json', import.meta.url), 'utf8'));
  assert.equal(manifest.previewReview.scope, 'all-environments');
  assert.equal(manifest.previewReview.allowDraftPacks, true);
  assert.equal(manifest.previewReview.productionEnablement, true);
});

test('exact punctuation keys are not misclassified as locale extras by normalization', () => {
  const pack = { locale: 'rw', inventoryVersion: 'test-v1', translations: { 'loading…': 'Birimo gutegurwa…' } };
  const inventory = { releaseLine: 'test-v1', requiredNamespaces: ['core'], keys: [{ key: 'loading…', namespace: 'core' }] };
  const result = auditLocale(pack, inventory);
  assert.equal(result.missingCount, 0);
  assert.equal(result.extraCount, 0);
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

test('preview Edge Function localization gaps remain inventoried and blocked', () => {
  assert.equal(edgeFunctionAudit.scope.functionsInspected, 4);
  assert.equal(edgeFunctionAudit.functions.length, 4);
  assert.equal(edgeFunctionAudit.status, 'review-required');
  assert.equal(edgeFunctionAudit.humanReview, 'not-started');
  assert.equal(edgeFunctionAudit.propagationReview, 'not-verified');
  assert.equal(edgeFunctionAudit.translationsCreated, false);
  assert.equal(edgeFunctionAudit.runtimeChanged, false);
  const advisor = edgeFunctionAudit.functions.find(fn => fn.slug === 'advisor');
  const quick = edgeFunctionAudit.functions.find(fn => fn.slug === 'quick-service');
  const tts = edgeFunctionAudit.functions.find(fn => fn.slug === 'kinya-tts');
  const team = edgeFunctionAudit.functions.find(fn => fn.slug === 'team-access');
  assert.deepEqual(advisor.language.supportedExplicitly, ['rw', 'fr']);
  assert.deepEqual(quick.language.supportedExplicitly, ['rw', 'fr']);
  assert.deepEqual(tts.language.supportedExplicitly, ['rw']);
  assert.equal(team.language.fallback, 'English response payloads');
  assert.ok(edgeFunctionAudit.functions.every(fn => fn.messageCandidateLines.length === fn.merchantResponseOrThrowCandidateLineCount));
  assert.ok(edgeFunctionAudit.functions.every(fn => fn.candidateEvidence.length === fn.messageCandidateLines.length));
  assert.ok(edgeFunctionAudit.functions.every(fn => fn.candidateEvidence.every(e => e.line > 0 && e.excerpt.length > 0)));
  assert.ok(edgeFunctionAudit.clientPropagationAudit.routes.some(route => route.function === 'quick-service' && route.classification === 'confirmed-merchant-visible-generated-content'));
  assert.ok(edgeFunctionAudit.clientPropagationAudit.routes.some(route => route.function === 'team-access' && route.classification === 'confirmed-merchant-visible-server-error'));
  assert.ok(edgeFunctionAudit.clientPropagationAudit.routes.some(route => route.function === 'kinya-tts' && route.classification === 'diagnostic-only-in-inspected-path'));
  assert.equal(edgeFunctionAudit.clientPropagationAudit.translationsAdded, false);
});

test('print and generated document localization gaps remain inventoried', () => {
  assert.equal(documentOutputAudit.status, 'review-required');
  assert.equal(documentOutputAudit.surfaces.length, 7);
  const receipt = documentOutputAudit.surfaces.find(surface => surface.surface === 'POS thermal receipt');
  const invoice = documentOutputAudit.surfaces.find(surface => surface.surface === 'Invoice PDF');
  const paymentReceipt = documentOutputAudit.surfaces.find(surface => surface.surface === 'Payment receipt PDF');
  const bill = documentOutputAudit.surfaces.find(surface => surface.surface === 'Supplier bill PDF');
  assert.equal(receipt.activeImplementation, true);
  assert.ok(receipt.requiredLabels.includes('SALES RECEIPT'));
  assert.ok(invoice.requiredLabels.includes('Subtotal'));
  assert.ok(paymentReceipt.requiredLabels.includes('PAYMENT RECEIPT'));
  assert.match(bill.languageHandling, /no Kiswahili/i);
  assert.equal(documentOutputAudit.review.renderedOutputValidation, 'not-run');
});

test('preview database exception and client propagation audit remains guarded', () => {
  assert.equal(databaseMessageAudit.status, 'review-required');
  assert.equal(databaseMessageAudit.databaseCatalog.functionsWithRaiseException.total, 59);
  assert.equal(databaseMessageAudit.databaseCatalog.raiseExceptionOccurrences.total, 304);
  assert.equal(databaseMessageAudit.clientRpcCallsites.uniqueRpcFunctions, 16);
  assert.ok(databaseMessageAudit.errorExposure.outboxStatus.behavior.includes('connectivity/degraded status'));
  assert.ok(databaseMessageAudit.errorExposure.immediateUserSurfaces.some(surface => surface.functionName === 'void_received_purchase'));
  assert.equal(databaseMessageAudit.translationsAdded, false);
  assert.equal(databaseMessageAudit.runtimeChanged, false);
});


test('expanded document and error candidates remain gated pending human review', () => {
  assert.equal(surfaceExpansion.status, 'candidate-register-review-required');
  assert.equal(surfaceExpansion.sourceBaseline.canonicalKeyCount, 1088);
  assert.equal(surfaceExpansion.documentCandidates.length, 6);
  assert.ok(surfaceExpansion.documentCandidates.every(item => item.active === true && item.labels.length > 0));
  assert.ok(surfaceExpansion.documentCandidates.some(item => item.surface === 'POS thermal receipt' && item.labels.includes('SALES RECEIPT')));
  assert.ok(surfaceExpansion.documentCandidates.some(item => item.surface === 'Financial statement export'));
  assert.ok(surfaceExpansion.documentCandidates.some(item => item.surface === 'Inventory movement report'));
  assert.equal(surfaceExpansion.errorSurfaces.length, 6);
  assert.ok(surfaceExpansion.errorSurfaces.some(item => item.rpc === 'void_received_purchase'));
  assert.ok(surfaceExpansion.errorSurfaces.some(item => item.surface === 'Durable outbox failure status'));
  assert.equal(surfaceExpansion.review.canonicalInventoryPromotion, 'not-approved');
  assert.equal(surfaceExpansion.review.runtimeChanges, true);
  assert.equal(surfaceExpansion.review.languageEnablement, false);
});


test('database error call/catch propagation review records merchant exposure and safe display implementation', () => {
  assert.equal(surfaceExpansion.propagationReview.length, 6);
  assert.ok(surfaceExpansion.propagationReview.every(item => item.flow && item.risk && item.next));
  assert.ok(surfaceExpansion.propagationReview.some(item => item.rpc === 'outbox RPC family' && item.flow.includes('connectivity/degraded status')));
  assert.ok(surfaceExpansion.propagationReview.some(item => item.rpc === 'pending outbox activity panel' && item.sourceLines.includes(949)));
  assert.ok(surfaceExpansion.propagationReview.some(item => item.rpc === 'shericeri_record_customer_receipt' && item.next.includes('payment_id')));
  assert.match(surfaceExpansion.review.callCatchPropagation, /source-line trace completed/);
  assert.equal(surfaceExpansion.review.runtimeChanges, true);
  assert.match(surfaceExpansion.review.runtimeChangeScope, /No database, RPC payload, SQLSTATE, retry, outbox transition, idempotency, accounting or transaction behavior changed/);
});


test('merchant-facing database errors use stable safe localized messages', () => {
  const match = app.match(/function sheriSafeErrorMessage\([\s\S]*?\n}\n/);
  assert.ok(match, 'safe error mapper must exist');
  const makeMapper = new Function('sheriUiLangCode', match[0] + '\nreturn sheriSafeErrorMessage;');
  const cases = [
    ['en', 'You do not have permission'],
    ['fr', 'Vous n’avez pas l’autorisation'],
    ['rw', 'Nta burenganzira'],
    ['sw', 'Huna ruhusa']
  ];
  for (const [lang, expected] of cases) {
    const mapper = makeMapper(() => lang);
    assert.ok(mapper({ code: '42501' }, 'fallback').startsWith(expected));
  }
  const mapper = makeMapper(() => 'en');
  assert.match(mapper({ code: '23514' }, 'fallback'), /could not safely complete/i);
  assert.match(mapper({ code: '40001' }, 'fallback'), /conflicts with another operation/i);
  assert.equal(mapper({ message: 'secret SQL detail' }, 'Safe fallback'), 'Safe fallback');
  assert.equal(app.includes('String(correctionError.message||correctionError)'), false);
  assert.equal(app.includes('First issue: ${firstFailure.info.message}'), false);
  assert.equal(app.includes('Sync service unavailable — local changes remain safe: ${msg}'), false);
  assert.equal(app.includes('const reason=item.last_error||'), false);
  assert.ok(app.includes('const reason=item.last_error?sheriLocalized('));
  assert.ok(app.includes("console.warn('[Device session revocation]',e)"));
  assert.ok(app.includes("console.error('[Purchase void]',e)"));
  assert.ok(app.includes("Payment saved; synchronization is pending."));
});


const releaseCompletenessAudit = JSON.parse(readFileSync(new URL('../locales/release-completeness-audit.v14.5.0-rc.4.json', import.meta.url), 'utf8'));
const documentTranslationDraft = JSON.parse(readFileSync(new URL('../locales/document-output-translation-draft.v14.5.0-rc.4.json', import.meta.url), 'utf8'));
const documentImplementationAudit = JSON.parse(readFileSync(new URL('../locales/document-output-implementation-audit.v14.5.0-rc.6.json', import.meta.url), 'utf8'));

test('expanded completeness audit records the full localization backlog without enabling languages', () => {
  assert.equal(releaseCompletenessAudit.canonicalInventory.requiredKeys, 1088);
  assert.equal(releaseCompletenessAudit.dynamicSurfaceAudit.candidateCount, 357);
  assert.equal(releaseCompletenessAudit.dynamicSurfaceAudit.userFacingReviewRequired, 251);
  assert.equal(releaseCompletenessAudit.dynamicSurfaceAudit.errorPropagationReviewRequired, 106);
  assert.equal(releaseCompletenessAudit.dynamicSurfaceAudit.unpromotedUserFacingCandidates.length, 251);
  assert.equal(releaseCompletenessAudit.dynamicSurfaceAudit.exceptionPropagationCandidates.length, 106);
  assert.equal(releaseCompletenessAudit.documentOutputs.activeMerchantVisibleSurfaces, 6);
  assert.equal(releaseCompletenessAudit.edgeFunctions.functions.length, 4);
  assert.equal(releaseCompletenessAudit.localePackStatus.length, 3);
  assert.ok(releaseCompletenessAudit.localePackStatus.every(locale => locale.canonicalMissing === 0 && locale.unpromotedDynamicCandidateCoverage === 102 && locale.unpromotedDynamicCandidateMissing === 149));
  assert.equal(releaseCompletenessAudit.runtimeLanguageGate.releaseDecision.includes('Keep rw/fr/sw disabled'), true);
  assert.equal(releaseCompletenessAudit.sourceSnapshot.sourceBlobSha.length, 40);
});

test('document/report translation draft covers every active audited output label but remains unapproved', () => {
  assert.equal(documentTranslationDraft.status, 'draft-not-runtime-enabled');
  assert.equal(documentTranslationDraft.surfaceCount, 6);
  assert.equal(documentTranslationDraft.entryCount, 78);
  assert.equal(documentTranslationDraft.uniqueSourceStrings, 70);
  assert.equal(documentTranslationDraft.missingTranslationKeys.length, 0);
  assert.equal(documentTranslationDraft.runtimeChanged, false);
  assert.equal(documentTranslationDraft.localeEnabled, false);
  for (const surface of documentTranslationDraft.surfaces) {
    assert.ok(surface.entries.length > 0);
    for (const entry of surface.entries) {
      assert.ok(entry.fr && entry.rw && entry.sw, surface.surface + ': ' + entry.source);
      assert.equal(entry.status, 'draft-machine-assisted-native-review-required');
    }
  }
});

test('all six active document outputs use locale-aware labels and formatting while render review remains blocked', () => {
  assert.equal(documentImplementationAudit.status, 'source-localized-and-render-simulated-native-review-pending');
  assert.equal(documentImplementationAudit.sourceSnapshot.blobSha, gitBlobSha(app));
  assert.equal(documentImplementationAudit.documentCoverage.activeSurfaces, 6);
  assert.equal(documentImplementationAudit.documentCoverage.labelOccurrences, 78);
  assert.equal(documentImplementationAudit.documentCoverage.uniqueNormalizedKeys, 69);
  assert.equal(documentImplementationAudit.documentCoverage.additionalCanonicalKeys, 32);
  assert.equal(documentImplementationAudit.documentCoverage.allThreeDraftLocalesCovered, true);
  assert.ok(documentImplementationAudit.surfaces.every(surface => surface.active && surface.status === 'source-localized'));
  const documentEntries=documentTranslationDraft.surfaces.flatMap(surface=>surface.entries);
  const normalizeDocumentKey=value=>String(value).replace(/\s+/g,' ').trim().normalize('NFKC').toLowerCase();
  for (const entry of documentEntries) {
    const key=normalizeDocumentKey(entry.source);
    for (const locale of ['rw','fr','sw']) assert.ok(rc6Packs[locale].translations[key], locale+': '+entry.source);
  }
  assert.equal(documentImplementationAudit.validation.renderedPdfValidation, 'invoice-payment-receipt-supplier-bill-and-financial-statement-PDF-browser-generation-passed');
  assert.equal(documentImplementationAudit.validation.thermalPrinterValidation, '58mm-and-80mm-print-PDF-simulation-passed; physical-printer-not-tested');
  assert.equal(documentImplementationAudit.validation.wordExcelCsvRoundTrip, 'Word-compatible-HTML-DOC-Excel-CSV-export-simulation-passed');
  assert.equal(documentImplementationAudit.validation.desktopAndroidVisualValidation, 'pending');
  assert.equal(documentImplementationAudit.validation.nativeTerminologyReview, 'pending');
  assert.equal(documentImplementationAudit.releaseGate.documentOutputGate, 'render-simulation-passed; native terminology and physical-device review pending');
  assert.equal(documentImplementationAudit.releaseGate.languageEnablement, false);
  assert.equal(documentImplementationAudit.releaseGate.productionMerge, false);
  assert.equal(documentImplementationAudit.safety.transactionRecordingChanged, false);
  assert.equal(documentImplementationAudit.safety.journalPostingChanged, false);
});

test('runtime language gate stays English-only until all language bundles pass', () => {
  assert.match(app, /rw:\{complete:false/);
  assert.match(app, /fr:\{complete:false/);
  assert.match(app, /sw:\{complete:false/);
  assert.doesNotMatch(app, /Object\.assign\(dictionaries\.sw/);
});


const dynamicTranslationDraft = JSON.parse(readFileSync(new URL('../locales/dynamic-surface-translation-draft.v14.5.0-rc.5.json', import.meta.url), 'utf8'));

test('missing dynamic user-facing candidates are tracked and translated in bounded reviewable batches', () => {
  assert.equal(dynamicTranslationDraft.candidateCount, 149);
  assert.equal(dynamicTranslationDraft.records.length, 149);
  assert.equal(dynamicTranslationDraft.translatedDraftCount, 149);
  assert.equal(dynamicTranslationDraft.pendingContextualTranslationCount, 0);
  assert.equal(dynamicTranslationDraft.records.filter(record => record.status === 'draft-machine-assisted-native-review-required').length, 149);
  assert.equal(dynamicTranslationDraft.records.filter(record => record.status === 'awaiting-contextual-translation').length, 0);
  assert.ok(dynamicTranslationDraft.records.every(record => record.key && record.namespace && Array.isArray(record.sourceLocations)));
  assert.equal(dynamicTranslationDraft.records.filter(record => record.sourceLocations.length === 0).length, 4);
  assert.ok(dynamicTranslationDraft.records.filter(record => record.status.startsWith('draft')).every(record => record.fr && record.rw && record.sw));
  assert.equal(dynamicTranslationDraft.status, 'draft-not-runtime-enabled');
});


import crypto from 'node:crypto';
const rc6Manifest = JSON.parse(readFileSync(new URL('../locales/manifest.v14.5.0-rc.6.json', import.meta.url), 'utf8'));
const rc6Packs = Object.fromEntries(['rw','fr','sw'].map(locale => [locale,
  JSON.parse(readFileSync(new URL('../locales/' + locale + '.v14.5.0-rc.6.json', import.meta.url), 'utf8'))
]));
const rc6Dynamic = JSON.parse(readFileSync(new URL('../locales/dynamic-surface-translation-draft.v14.5.0-rc.6.json', import.meta.url), 'utf8'));
const editorialQa = JSON.parse(readFileSync(new URL('../locales/editorial-qa-log.v14.5.0-rc.6.json', import.meta.url), 'utf8'));
const existingCallsites = JSON.parse(readFileSync(new URL('../locales/existing-translation-callsite-verification.v14.5.0-rc.6.json', import.meta.url), 'utf8'));
const exceptionTrace = JSON.parse(readFileSync(new URL('../locales/exception-path-trace.v14.5.0-rc.6.json', import.meta.url), 'utf8'));
const reconciliation = JSON.parse(readFileSync(new URL('../locales/dynamic-surface-reconciliation.v14.5.0-rc.6.json', import.meta.url), 'utf8'));
const documentImplementation = JSON.parse(readFileSync(new URL('../locales/document-output-implementation-audit.v14.5.0-rc.6.json', import.meta.url), 'utf8'));
const gitBlobSha = value => {
  const normalized = String(value).replace(/\r\n/g, '\n');
  return crypto.createHash('sha1')
    .update(Buffer.concat([Buffer.from('blob ' + Buffer.byteLength(normalized) + '\0'), Buffer.from(normalized)]))
    .digest('hex');
};

test('rc.6 locale packs have one identical 1376-key inventory and remain draft-only', () => {
  const keys = Object.keys(rc6Packs.rw.translations).sort();
  assert.equal(keys.length, 1376);
  for (const locale of ['rw','fr','sw']) {
    const pack = rc6Packs[locale];
    assert.equal(pack.locale, locale);
    assert.equal(pack.version, rc6Manifest.version);
    assert.equal(pack.inventoryVersion, rc6Manifest.inventoryVersion);
    assert.equal(pack.status, 'draft');
    assert.equal(pack.complete, false);
    assert.deepEqual(Object.keys(pack.translations).sort(), keys);
    assert.ok(Object.values(pack.translations).every(value => typeof value === 'string' && value.trim()));
  }
  assert.equal(rc6Manifest.status, 'draft');
  assert.equal(rc6Manifest.complete, false);
  assert.equal(rc6Manifest.requiredKeyCount, 1376);
});


test('rc.6 editorial cleanup is applied without representing native approval', () => {
  assert.equal(editorialQa.status, 'editorial-cleanup-applied-native-review-pending');
  assert.equal(editorialQa.summary.total, 87);
  assert.equal(editorialQa.changes.length, 87);
  assert.equal(rc6Packs.rw.editorialQa.changesInThisPass, 69);
  assert.equal(rc6Packs.sw.editorialQa.changesInThisPass, 7);
  assert.deepEqual(editorialQa.summary, { rw: 69, fr: 11, sw: 7, total: 87 });
  assert.equal(rc6Packs.rw.translations['+250... or you@example.com'], '+250... cyangwa you@example.com');
  assert.equal(rc6Packs.fr.translations['+250... or you@example.com'], '+250... ou you@example.com');
  assert.equal(rc6Packs.sw.translations['vat 18%'], 'Kodi ya Ongezeko la Thamani (VAT) 18%');
  assert.equal(rc6Packs.rw.translations['français — pack in progress'], 'Igifaransa — kiracyategurwa');
  assert.equal(rc6Packs.fr.translations['kinyarwanda — pack in progress'], 'Kinyarwanda — en cours de préparation');
  assert.equal(rc6Packs.rw.translations['supplier'], 'Umuranguza');
  assert.equal(rc6Packs.rw.translations['suppliers'], 'Abaranguza');
  assert.equal(rc6Packs.rw.translations['view suppliers'], 'Reba abaranguza');
  assert.equal(rc6Packs.rw.translations['restock'], 'Rangura');
  assert.equal(rc6Packs.rw.translations['record purchase / restock'], 'Andika ibyo uguze / Rangura');
  assert.equal(rc6Packs.rw.translations['▦ stock'], '▦ Ibicuruzwa / Stock');
  assert.equal(rc6Packs.rw.translations['low stock items'], 'Ibicuruzwa bike mu bubiko');
  assert.equal(rc6Packs.rw.translations['no suppliers yet.'], 'Nta muranguza uraboneka.');
  assert.equal(rc6Packs.rw.translations['debit'], 'Debiti');
  assert.equal(rc6Packs.rw.translations['✓ debits and credits balance.'], '✓ Debiti na Krediti birangana.');
  assert.equal(rc6Packs.sw.translations['debit'], 'Debiti');
  assert.equal(rc6Packs.sw.translations['✓ debits and credits balance.'], '✓ Debiti na Krediti vinalingana.');
  assert.equal(rc6Packs.sw.translations['cashier'], 'Mhudumu wa fedha');
  assert.equal(rc6Packs.rw.translations['credit'], 'Inguzanyo');
  assert.equal(rc6Packs.sw.translations['credit'], 'Mkopo');
  for (const locale of ['rw','fr','sw']) {
    assert.equal(rc6Packs[locale].status, 'draft');
    assert.equal(rc6Packs[locale].complete, false);
    assert.equal(rc6Packs[locale].humanReview.status, 'not-started');
    assert.equal(rc6Packs[locale].voiceReview.status, 'not-started');
    assert.equal(rc6Packs[locale].draftCoverage.releaseEnabled, false);
    assert.equal(rc6Packs[locale].editorialQa.nativeApprovalGranted, false);
  }
});

test('173 newly drafted dynamic strings have all three translations and verified callsites', () => {
  assert.equal(rc6Dynamic.records.length, 173);
  assert.equal(rc6Dynamic.translatedDraftCount, 173);
  assert.equal(rc6Dynamic.pendingContextualTranslationCount, 0);
  assert.ok(rc6Dynamic.records.every(record => record.fr && record.rw && record.sw));
  for (const locale of ['rw','fr','sw']) {
    assert.ok(rc6Dynamic.records.every(record => rc6Packs[locale].translations[record.key] === record[locale]));
  }
  assert.ok(rc6Dynamic.records.every(record => record.sourceLocations.length > 0));
  assert.ok(rc6Dynamic.records.every(record => record.sourceCallsiteLines.length > 0));
  assert.ok(rc6Dynamic.excludedCandidates.some(item => item.key === 'product qty unit price total'));
});

test('102 pre-existing translations are checked against their original source callsites', () => {
  assert.equal(existingCallsites.candidateCount, 102);
  assert.equal(existingCallsites.sourceCallsiteFound, 101);
  assert.equal(existingCallsites.contextualOnly, 1);
  assert.deepEqual(existingCallsites.placeholderMismatches, []);
  assert.equal(existingCallsites.candidates.filter(item => !item.sourceCallsiteLines.length).length, 1);
});

test('107 exception candidates are traced and unhandled async rejections receive a safe localized fallback', () => {
  assert.equal(exceptionTrace.candidateCount, 107);
  assert.equal(exceptionTrace.candidates.length, 107);
  assert.equal(Object.values(exceptionTrace.traceCounts).reduce((sum,count)=>sum+count,0),107);
  assert.equal(exceptionTrace.rawMessageExposureCount,0);
  assert.ok(exceptionTrace.candidates.every(item => !String(item.traceStatus).includes('require-review')));
  assert.match(app, /window\.addEventListener\('unhandledrejection'/);
  assert.match(app, /function sheriLocalizedErrorMessage/);
  assert.match(app, /sheriLocalizedErrorMessage\(reason/);
  const safeErrorStart=app.indexOf('function sheriLocalizedErrorMessage');
  const safeErrorHelper=app.slice(safeErrorStart,safeErrorStart+1200);
  assert.match(safeErrorHelper,/sheriSafeErrorMessage\(error/);
  assert.doesNotMatch(safeErrorHelper,/sheriUiLangCode\(\)==='en'\)return raw/);
  assert.match(app,/warning=' '\+sheriLocalizedErrorMessage\(err/);
  assert.doesNotMatch(app,/alert\(error\?\.message\|\|'Could not create the invoice PDF/);
});

test('unknown exception details are replaced by safe localized operation fallbacks', () => {
  const match=app.match(/function sheriLocalizedErrorMessage\([\s\S]*?\n}/);
  assert.ok(match,'localized error helper must exist');
  const makeHelper=new Function('sheriUiLangCode','sheriSafeErrorMessage','window',match[0]+'\nreturn sheriLocalizedErrorMessage;');
  const english=makeHelper(()=> 'en',(error,en)=>en,{});
  assert.equal(english(new Error('secret database or storage detail'),'Safe operation fallback'),'Safe operation fallback');
  const french=makeHelper(()=> 'fr',(error,en,fr)=>fr,{AIBOS_I18N:{translate:value=>value}});
  assert.equal(french(new Error('secret database or storage detail'),'English fallback','Résumé sécurisé'),'Résumé sécurisé');
});

test('locale packs are fetched and cached atomically, and language changes preflight before mutation', () => {
  assert.match(app, /db\.transaction\(\['packs','meta'\],'readwrite'\)/);
  assert.match(app, /for\(const locale of AIBOS_LOCALE_CODES\)store\.put\(packs\[locale\]/);
  assert.match(app, /meta\.put\(manifest,'active-manifest'\)/);
  assert.match(app, /meta\.put\(priorRequest\.result,'previous-manifest'\)/);
  assert.match(app, /async function rollbackLocaleBundleAtomic\(\)/);
  assert.match(app, /catch\(activationError\)\{await rollbackLocaleBundleAtomic\(\)/);
  const applyStart = app.indexOf('function applyLanguage(lang){');
  const preflight = app.indexOf('preflightLanguage(document.body,requested)', applyStart);
  const mutation = app.indexOf('current=requested;document.documentElement.lang=current;walk(document.body)', applyStart);
  assert.ok(applyStart >= 0 && preflight > applyStart && mutation > preflight);
  assert.match(app, /restoreLanguageSnapshot\(snapshot\);current=previous/);
});

test('UI locale, Shericeri speech locale and generated document locale are independently handled', () => {
  assert.match(app, /function sheriUiLangCode\(\)/);
  assert.match(app, /function sheriDocumentLocale\(\)/);
  assert.match(app, /function sheriDocumentDate\(/);
  assert.match(app, /function sheriDocumentMoney\(/);
  assert.match(app, /App display language is independent from Shericeri speech language/);
  const syncStart = app.indexOf('function sheriSyncLangSelectors');
  const syncEnd = app.indexOf('\nfunction ', syncStart + 10);
  assert.ok(syncStart >= 0 && syncEnd > syncStart);
  assert.doesNotMatch(app.slice(syncStart, syncEnd), /AIBOS_I18N.*setLanguage/);
});

test('receipt, invoice, supplier bill, statement and inventory output use localized labels and formatting', () => {
  for (const marker of [
    'printLastReceipt=function(){','async function accInvoicePdf(id){','async function accReceiptPdf(id){',
    'async function accBillPdf(id){','function exportCSV(){','async function exportExcel(){',
    'function exportWord(){','async function exportPDF(){','async function exportStatement(id,title,kind){'
  ]) assert.ok(app.includes(marker), 'missing document output: ' + marker);
  assert.match(app, /new Intl\.DateTimeFormat\(sheriDocumentLocale\(\)/);
  assert.match(app, /maximumFractionDigits:20/);
  assert.match(app, /d\.setLanguage\(sheriDocumentLocale\(\)\)/);
  assert.match(app, /<html lang=/);
  assert.match(app, /function renderInventoryMovementReport\(report\)/);
  assert.match(app, /Movement details','Détails des mouvements','Ibisobanuro by’ihinduka ry’ububiko','Maelezo ya mabadiliko ya bidhaa/);
  assert.match(app, /No movements match the selected direction in this period\./);
  assert.match(app, /sheriDocumentDateTime\(m\.created_at\)/);
});


test('all dynamic merchant-facing candidates reconcile to draft packs without unresolved text', () => {
  assert.equal(reconciliation.userFacingReconciliation.candidateCount, 276);
  assert.equal(reconciliation.userFacingReconciliation.newDynamicDrafts, 173);
  assert.equal(reconciliation.userFacingReconciliation.preExistingTranslations, 102);
  assert.equal(reconciliation.userFacingReconciliation.uniqueCovered, 275);
  assert.equal(reconciliation.userFacingReconciliation.excludedCompositeCandidates, 1);
  assert.equal(reconciliation.userFacingReconciliation.unresolvedUserFacingCandidates, 0);
  assert.equal(reconciliation.userFacingReconciliation.packKeyParity, true);
  assert.equal(reconciliation.userFacingReconciliation.placeholderMismatches, 0);
  assert.equal(reconciliation.existingTranslationCallsites.sourceCallsiteFound, 101);
  assert.equal(reconciliation.existingTranslationCallsites.contextualOnly, 1);
  assert.equal(reconciliation.existingTranslationCallsites.localeValueMatchesPacks, true);
});

test('sale, purchase, budget, cash and expense confirmation prompts have explicit four-language translations', () => {
  const callsites = [
    "sheriLocalized('Confirm sale?','Confirmer la vente ?','Wemeza iri gurisha?','Thibitisha mauzo?')",
    "sheriLocalized('Reason for cancelling this ordered purchase (required):'",
    "sheriLocalized('Cancel this ordered purchase?\\nReason: '",
    "sheriLocalized('Reason for deleting this budget (required):'",
    "sheriLocalized('Delete this budget?\\nReason: '",
    "sheriLocalized('Reason for voiding this cash movement (required):'",
    "sheriLocalized('Void this cash movement? The original record will be retained.",
    "sheriLocalized('Reason for deleting this expense (required):'",
    "sheriLocalized('Delete this expense?\\nReason: '"
  ];
  for (const callsite of callsites) assert.ok(app.includes(callsite), 'missing localized prompt: ' + callsite);
  for (const locale of ['rw','fr','sw']) {
    assert.ok(rc6Packs[locale].translations['confirm sale?']);
    assert.ok(rc6Packs[locale].translations['cancel this ordered purchase? reason:']);
    assert.ok(rc6Packs[locale].translations['delete this budget? reason:']);
    assert.ok(rc6Packs[locale].translations['delete this cash movement? reason:']);
    assert.ok(rc6Packs[locale].translations['delete this expense? reason:']);
  }
});

test('document output render simulation passed but native and device review remain release blockers', () => {
  assert.equal(documentImplementation.status, 'source-localized-and-render-simulated-native-review-pending');
  assert.equal(documentImplementation.documentCoverage.activeSurfaces, 6);
  assert.equal(documentImplementation.documentCoverage.allThreeDraftLocalesCovered, true);
  assert.equal(documentImplementation.validation.renderedPdfValidation, 'invoice-payment-receipt-supplier-bill-and-financial-statement-PDF-browser-generation-passed');
  assert.equal(documentImplementation.validation.thermalPrinterValidation, '58mm-and-80mm-print-PDF-simulation-passed; physical-printer-not-tested');
  assert.equal(documentImplementation.releaseGate.languageEnablement, false);
});

test('all release audit artifacts refer to the exact current preview source blob', () => {
  const sha = gitBlobSha(app);
  assert.equal(rc6Manifest.sourceBlobSha, sha);
  assert.equal(rc6Dynamic.sourceAudit.sourceBlobSha, sha);
  assert.equal(existingCallsites.sourceSnapshot.blobSha, sha);
  assert.equal(exceptionTrace.sourceSnapshot.blobSha, sha);
  for (const locale of ['rw','fr','sw']) assert.equal(rc6Packs[locale].draftCoverage.sourceBlobSha, sha);
});


test('post-integration POS, inventory and receipt strings are present in every draft locale', () => {
  const inventory = JSON.parse(readFileSync(new URL('../locales/source-inventory.v14.5.0-rc.6.json', import.meta.url), 'utf8'));
  const required = [
  "batch details are not available for this product. reconnect and refresh inventory before selling; no stock was changed.",
  "mobile money provider",
  "provider transaction reference (optional)",
  "receipt note (optional)",
  "customer name",
  "customer phone",
  "payment due date",
  "shop phone number (printed on receipts)",
  "pos receipt paper width",
  "customer credit reminders",
  "58 mm thermal paper",
  "80 mm thermal paper",
  "momo",
  "on credit",
  "— select provider —",
  "mtn momo",
  "airtel money",
  "choose mtn momo or airtel money as the payment provider.",
  "the mobile money reference cannot exceed 160 characters.",
  "provider",
  "transaction reference",
  "thank you for doing business with us! please come back!",
  "mobile money provider: mtn or airtel",
  "choose mtn or airtel as the provider.",
  "a previous receipt attempt is still awaiting confirmation. retry it using the same provider and reference before recording another receipt.",
  "confirm momo sale?",
  "confirm sale on credit?",
  "confirm cash sale?",
  "the payment could not be confirmed. retry using the same pending payment details."
];
  const inventoryKeys = new Set(inventory.keys.map(entry => entry.key));
  for (const key of required) assert.ok(inventoryKeys.has(key), 'Missing canonical source key: ' + key);
  for (const locale of ['rw','fr','sw']) {
    const pack = JSON.parse(readFileSync(new URL('../locales/' + locale + '.v14.5.0-rc.6.json', import.meta.url), 'utf8'));
    for (const key of required) assert.ok(typeof pack.translations[key] === 'string' && pack.translations[key].trim(), locale + ' missing draft translation: ' + key);
    assert.equal(pack.complete, false, locale + ' must remain draft-only');
  }
});
