import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const app = fs.readFileSync(new URL('../preview-live/index.html', import.meta.url), 'utf8');
const native = fs.readFileSync(new URL('../android/app/src/main/java/rw/jadookay/aibos/MainActivity.java', import.meta.url), 'utf8');

test('all inline APK8 application JavaScript parses before Android packaging', () => {
  const blocks = [...app.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)];
  let parsed = 0;
  for (const [, attributes, source] of blocks) {
    if (/\bsrc\s*=/.test(attributes)) continue;
    new vm.Script(source, { filename: 'preview-live-inline-' + parsed + '.js' });
    parsed++;
  }
  assert.ok(parsed >= 10, 'expected to parse the inline application scripts');
});

test('startup warms IndexedDB alongside Supabase and shares one open request', () => {
  assert.match(app, /window\.__SHERI_OFFLINE_READY=sheriWithTimeout\(sheriOfflineInit\(\)/);
  assert.match(app, /window\.__SHERI_OFFLINE_READY[\s\S]*?try\{await sheriInitSupabase\(\)/);
  assert.match(app, /let sheriOfflineDbOpening=null/);
  assert.match(app, /if\(sheriOfflineDbOpening\)return sheriOfflineDbOpening/);
  assert.match(app, /await Promise\.any\(attempts\)/);
});

test('cached merchant refresh no longer holds the login path', () => {
  const start = app.indexOf('async function ensureMerchant()');
  const end = app.indexOf('async function completeOnboarding()', start);
  const body = app.slice(start, end);
  assert.match(body, /A valid cached profile is enough to start the verified workspace/);
  assert.match(body, /sheriWithTimeout\(sb\.from\('merchants'\)/);
  assert.match(body, /\.then\(async result=>/);
  assert.match(body, /return true;/);
});

test('authorization is checked before local workspace data is displayed', () => {
  const start = app.indexOf('async function sheriRunAuthBootstrap(');
  const end = app.indexOf('\n}\nfunction showSignIn()', start);
  const body = app.slice(start, end);
  assert.match(body, /await sheriVerifyActiveStaffMembership\(state\.merchant\?\.id\)/);
  assert.match(body, /const localLoaded=await sheriLoadLocalSnapshot\(state\.merchant\.id\)/);
  assert.match(body, /loadAll\(true,true,localLoaded\)/);
  assert.ok(body.indexOf('const localLoaded=await sheriLoadLocalSnapshot') < body.indexOf("document.getElementById('appRoot').style.display=''"));
});

test('sign-out returns to sign-in without a full WebView reload', () => {
  const start = app.indexOf('async function signOut()');
  const end = app.indexOf('\n}\n', start);
  const body = app.slice(start, end);
  assert.match(body, /showSignIn\(\)/);
  assert.match(body, /await sb\?\.auth\?\.signOut\(\{scope:'local'\}\)/);
  assert.ok(body.indexOf('showSignIn()') < body.indexOf('await sb?.auth?.signOut'));
  assert.doesNotMatch(app, /location\.reload\(\)/);
});

test('receipts and generated documents stay in the in-app viewer', () => {
  assert.match(app, /function sheriOpenDocumentViewer\(/);
  assert.match(app, /data-doc-action="print"/);
  assert.match(app, /data-doc-action="save"/);
  assert.match(app, /data-doc-action="cancel"/);
  assert.match(app, /data-doc-action="close"/);
  assert.match(app, /frame\.setAttribute\('sandbox','allow-modals'\)/);
  assert.match(app, /function downloadBlob\(blob,filename,previewHtml\)\{\s*return sheriOpenDocumentViewer/);
  assert.match(app, /api\.save=function\(filename\)/);
  assert.match(app, /downloadBlob\(blob,\x60ai-merchant-os-backup-/);
  assert.doesNotMatch(app, /window\.open\s*\(/);
  assert.doesNotMatch(app, /XLSX\.writeFile\s*\(/);
});

test('every generated PDF uses the same in-app document viewer instead of direct downloads', () => {
  for (const fragment of [
    "downloadBlob(doc.output('blob'),",
    "downloadBlob(d.output('blob'),i.invoice_number",
    "downloadBlob(d.output('blob'),'receipt-'",
    "downloadBlob(d.output('blob'),safeName",
    "downloadBlob(d.output('blob'),filename"
  ]) assert.ok(app.includes(fragment), 'missing in-app PDF route: ' + fragment);
  assert.ok(!app.includes('.save('), 'a PDF export still bypasses the in-app document viewer');
});
test('Android Save and Print actions use native in-app system services', () => {
  assert.match(native, /addJavascriptInterface\(new AIBOSXNativeBridge\(\), "AIBOSX_NATIVE"\)/);
  assert.match(native, /@JavascriptInterface\s+public void saveFile\(/);
  assert.match(native, /Intent\.ACTION_CREATE_DOCUMENT/);
  assert.match(native, /@JavascriptInterface\s+public void printHtml\(/);
  assert.match(native, /PrintManager manager/);
  assert.match(native, /createPrintDocumentAdapter\(jobName\)/);
  assert.match(native, /trustedAppOrigin/);
  assert.match(native, /SAVE_FILE/);
});

test('Android reveals the real sign-in surface at first content paint', () => {
  assert.match(native, /onPageCommitVisible\(WebView view, String url\)/);
  assert.match(native, /DOM_ENTRY_SURFACE_VISIBLE_EARLY/);
  assert.match(native, /hideRecovery\(\)/);
});

test('PDF and spreadsheet imports load readers only when requested', () => {
  assert.match(app, /const pdfjs=await window\.ensurePdfJs\(\)/);
  assert.match(app, /await sheriEnsureXlsx\(\)/);
  assert.match(app, /showImportPreview\(items,status\)/);
});

test('performance marks cover auth, security, refresh, sync, voice and documents', () => {
  assert.match(app, /window\.__AIBOSX_PERF_EVENTS/);
  assert.match(app, /PerformanceObserver/);
  for (const mark of [
    'workspace-first-paint',
    'security-verification-start',
    'remote-refresh-complete',
    'sync-requested',
    'voice-recording-active',
    'document-print-start',
    'document-save-start'
  ]) assert.ok(app.includes(mark), 'missing performance mark: ' + mark);
  assert.match(app, /touch-action:manipulation/);
});

test('PDF export loads the exact pre-cached CDN URLs before fallback CDNs', () => {
  const start=app.indexOf('async function sheriEnsurePdf()');
  const end=app.indexOf('async function sheriRenderPdfPreviewHtml(',start);
  const body=app.slice(start,end);
  assert.ok(start>=0&&end>start);
  assert.ok(body.indexOf('https://cdn.jsdelivr.net/npm/jspdf@2.5.1/dist/jspdf.umd.min.js')<body.indexOf('https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js'));
  assert.ok(body.indexOf('https://cdn.jsdelivr.net/npm/jspdf-autotable@3.8.2/dist/jspdf.plugin.autotable.min.js')<body.indexOf('https://cdnjs.cloudflare.com/ajax/libs/jspdf-autotable/3.8.2/jspdf.plugin.autotable.min.js'));
});
