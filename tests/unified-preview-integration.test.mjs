import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const html = await readFile(new URL('../preview-live/index.html', import.meta.url), 'utf8');
const androidWrapper = await readFile(new URL('../android/app/src/main/java/rw/jadookay/aibos/MainActivity.java', import.meta.url), 'utf8');
const androidBuild = await readFile(new URL('../android/app/build.gradle', import.meta.url), 'utf8');

test('unified preview contains the atomic locale loader and isolated draft-review gate', () => {
  assert.match(html, /function isIsolatedLocaleReviewPreview\(\)/);
  assert.match(html, /function validateLocalePackSet\(/);
  assert.match(html, /async function loadLocalePacks\(/);
  assert.match(html, /writeLocaleBundleAtomic/);
  assert.match(html, /rollbackLocaleBundleAtomic/);
  assert.match(html, /productionEnablement===false/);
  assert.match(html, /aibos_locale_review/);
  assert.match(html, /supported=\['en'\]/);
});


test('Android preview APK loads the isolated language-review route and preserves restart recovery', () => {
  assert.ok(androidWrapper.includes('ai-merchant-os-locale-preview/preview-live/?aibos_locale_review=1'));
  assert.ok(androidWrapper.includes('onRenderProcessGone'));
  assert.ok(androidWrapper.includes('webView == null || webView.getUrl() == null || !pageLoadStarted || pageLoadFailed'));
  assert.ok(androidWrapper.includes('createWebView();'));
  assert.ok(androidWrapper.includes('loadAppUrl();'));
  assert.ok(androidBuild.includes('versionCode 8'));
  assert.ok(androidBuild.includes("versionName '14.5.0-rc.6-preview.3'"));
});

test('APK review mode enables only English, French and Kinyarwanda; Kiswahili stays disabled', () => {
  assert.ok(html.includes("const AIBOS_LOCALE_CODES=['rw','fr'];"));
  assert.ok(html.includes("sw:{complete:false"));
  assert.ok(html.includes('supported=Object.keys(localeBundleStatus).filter(code=>localeBundleStatus[code].complete||localeBundleStatus[code].reviewAvailable)'));
  assert.ok(html.includes('Native phone-provider sign-in is disabled here'));
});

test('latest financial statement implementation remains in the unified app', () => {
  for (const term of [
    'financial-statement-six-tile-refinement',
    'accCashFlowForPeriod',
    'accServerSnapshotAuthoritative',
    'Profit & Loss',
    'Balance Sheet',
    'Cash Flow',
    'Trial Balance',
    'General Ledger'
  ]) assert.ok(html.includes(term), 'Missing financial reporting feature: ' + term);
});

test('cash movements retain audited void and reversal semantics, never hard-delete', () => {
  const start = html.indexOf('deleteOSCash=async function(id){');
  const end = html.indexOf('\n};', start) + 3;
  assert.ok(start >= 0 && end > start, 'cash void handler must exist');
  const handler = html.slice(start, end);
  assert.match(handler, /cash\.voided_at=sheriNow\(\)/);
  assert.match(handler, /sourceType:'cash_entry_delete'/);
  assert.match(handler, /type:'cash_void'/);
  assert.match(handler, /accAudit\('void','cash_entry'/);
  assert.doesNotMatch(handler, /state\.cashEntries\s*=\s*state\.cashEntries\.filter/);
});

test('staff PIN sign-in accepts phone or email while preserving the server identifier contract', () => {
  assert.match(html, /Phone number or email<\/label><input id="staffIdentifier" type="text" inputmode="text" autocomplete="username"/);
  const start = html.indexOf('async function signInWithTeamPin(){');
  const end = html.indexOf('\n', start);
  const handler = html.slice(start, end);
  assert.match(handler, /rawIdentifier/);
  assert.match(handler, /sheriNormalizeAuthPhone\(rawIdentifier\)/);
  assert.match(handler, /rawIdentifier\.toLowerCase\(\)/);
  assert.match(handler, /identifier,pin/);
});

test('all four locales are present in the review-enabled app selector', () => {
  for (const option of [
    '<option value="en">English</option>',
    '<option value="rw">Ikinyarwanda</option>',
    '<option value="fr">Français</option>',
    '<option value="sw">Kiswahili</option>'
  ]) assert.ok(html.includes(option), 'Missing language option: ' + option);
});
