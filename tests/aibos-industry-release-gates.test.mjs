import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const app = readFileSync(new URL('../preview-live/index.html', import.meta.url), 'utf8');
const serviceWorker = readFileSync(new URL('../preview-live/shericeri_v14_4_aibos_sync_sw.js', import.meta.url), 'utf8');
const roadmap = readFileSync(new URL('../docs/AIBOSX_MASTER_PRODUCT_ROADMAP.md', import.meta.url), 'utf8');
const gates = readFileSync(new URL('../docs/AIBOSX_INDUSTRY_RELEASE_GATES.md', import.meta.url), 'utf8');

test('industry release gates explicitly distinguish engineering alignment from certification', () => {
  for (const standard of ['ISO/IEC 25010:2023', 'WCAG 2.2 AA', 'OWASP ASVS 5.0', 'OWASP MASVS', 'IFRS-based accounting integrity']) {
    assert.ok(gates.includes(standard), `Missing release baseline: ${standard}`);
  }
  assert.match(gates, /No ISO, WCAG, OWASP, IFRS, RRA, payment-provider or privacy certification is claimed/);
});

test('release gates keep unverified live controls blocked rather than treating simulations as proof', () => {
  for (const phrase of ['live DB concurrency/failure injection remains open', 'real browser/device recovery remains open', 'live RLS/Auth negative tests required', 'no measured device/provider benchmark', 'logical client simulations only']) {
    assert.ok(gates.includes(phrase), `Missing explicit evidence limitation: ${phrase}`);
  }
  assert.match(gates, /Any unresolved P0 issue blocks production release/);
});

test('all four locale bundles remain selectable in every environment and use safe fallback text', () => {
  assert.match(app, /supported=\['en',\.\.\.AIBOS_LOCALE_CODES\]/);
  assert.match(app, /option\.disabled=false/);
  assert.match(app, /reviewAvailable:true/);
  assert.match(app, /built-in translations and English fallbacks remain active/i);
  assert.match(app, /manifest\.previewReview\.scope==='all-environments'/);
  assert.match(app, /if\(!applyLanguage\(saved\)\)/);
  assert.match(gates, /machine-generated translation is not proof of support/);
});

test('locale activation remains atomic and accepts any of the four selectable languages', () => {
  const start = app.indexOf('function applyLanguage(lang)');
  assert.notEqual(start, -1);
  const end = app.indexOf('function init()', start);
  assert.ok(end > start);
  const activation = app.slice(start, end);
  assert.match(activation, /if\(!supported\.includes\(requested\)\)/);
  assert.match(activation, /picker\.value=current/);
  assert.match(activation, /return false/);
  assert.match(activation, /current=requested/);
  assert.match(activation, /return true/);
  assert.match(app, /if\(!applyLanguage\(saved\)\)/);
});

test('translation lookup safely falls back when a selected locale pack is incomplete', () => {
  const start = app.indexOf('function translateString(original,lang)');
  assert.notEqual(start, -1);
  const end = app.indexOf('function translateNode(node)', start);
  assert.ok(end > start);
  const translator = app.slice(start, end);
  assert.match(translator, /localeBundleStatus/);
  assert.match(translator, /return original;/);
  assert.match(translator, /Required translation key is missing/);
});

test('roadmap continues to prohibit false claims of implemented or certified capabilities', () => {
  assert.match(roadmap, /not a claim that every listed capability is already implemented, certified, integrated or production-ready/);
  assert.match(roadmap, /Do not deploy, merge, migrate production/);
});


test('Kinyarwanda online TTS always releases temporary audio resources, including rejected playback', () => {
  assert.ok(serviceWorker.includes("try{await new Promise((resolve,reject)=>{audio.onended=resolve"));
  assert.ok(serviceWorker.includes("finally{audio.onended=null;audio.onerror=null;audio.pause();audio.removeAttribute('src');audio.load();URL.revokeObjectURL(objectUrl);}"));
  assert.ok(serviceWorker.includes("V14.4.108"));
  assert.ok(serviceWorker.includes("aibos-sync-v108"));
});


test('localization QA exposes aggregate exact-fallback coverage without retaining merchant text', () => {
  assert.ok(app.includes("const coverageSeen={rw:new Set(),fr:new Set(),sw:new Set()}"));
  assert.ok(app.includes("const tracked=coverageSeen[lang]&&key;"));
  assert.ok(app.includes("if(tracked)coverageSeen[lang].add(key);"));
  assert.ok(app.includes("coverageMissing[lang].add(key)"));
  assert.ok(app.includes("getCoverageReport:"));
  assert.ok(app.includes("exactEnglishFallbacks:coverageMissing[lang].size"));
  assert.ok(app.includes("exactCoveragePercent:"));
  assert.ok(app.includes("resetCoverageReport:"));
});
