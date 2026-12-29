import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';

const html = await readFile(new URL('../index.html', import.meta.url), 'utf8');

test('Shericeri pins the exact approved English voice before fallback ranking', () => {
  assert.ok(html.includes("const preferredEnglishVoiceName='Microsoft Ava Multilingual Online (Natural) - English (United States)'"));
  assert.ok(html.includes("normalized==='en-us'"));
  assert.ok(html.includes("String(v.name||'').trim().toLowerCase()===preferredEnglishVoiceName.toLowerCase()"));
  assert.ok(html.includes("String(v.lang||'').toLowerCase().replace('_','-')==='en-us'"));
  assert.ok(html.includes('if(pinned)return pinned;'));
  assert.ok(html.includes('const qualityRank=v=>'));
});

test('a new recording clears stale speech and response timestamps', () => {
  const reset = html.indexOf('// Reset per-utterance timing; never carry the previous turn\\'s clock forward.');
  const recorder = html.indexOf('shericeriRecorder.start(250)', reset);
  assert.ok(reset >= 0 && recorder > reset);
  const block = html.slice(reset, recorder);
  assert.ok(block.includes('sheriFirstSpeechAt=0;'));
  assert.ok(block.includes('sheriTurnStartedAt=0;'));
});

test('the current turn clock is anchored to confirmed speech', () => {
  assert.ok(html.includes('speechConfirmed=true;'));
  assert.ok(html.includes('sheriFirstSpeechAt=performance.now();'));
  assert.ok(html.includes('sheriTurnStartedAt=sheriFirstSpeechAt;'));
  assert.ok(html.includes('Math.round(audibleAt-sheriTurnStartedAt)'));
  assert.ok(html.includes('Math.round(performance.now()-sheriTurnStartedAt)'));
});

test('the diagnostics label the metric as first audible reply', () => {
  assert.ok(html.includes('first audible reply'));
  assert.ok(!html.includes('reply audio'));
  assert.ok(html.includes("sheriDiagSet('Turn → first audible response'"));
});

test('English progressive speech queues a complete first sentence and then the remainder', () => {
  assert.ok(html.includes('const progressiveEnglishSpeech=/^en/i.test(currentShericeriLang())&&!effectiveWebSearch;'));
  assert.ok(html.includes('first complete sentence queued during AI generation'));
  assert.ok(html.includes('remaining answer queued after first sentence'));
});

test('all inline JavaScript blocks parse without syntax errors', () => {
  const scripts = [...html.matchAll(/<script\\b([^>]*)>([\\s\\S]*?)<\\/script>/gi)];
  let parsed = 0;
  scripts.forEach((match, index) => {
    const attrs = match[1] || '';
    const code = match[2] || '';
    if (!code.trim() || /\\bsrc\\s*=/.test(attrs) || /application\\/ld\\+json/i.test(attrs)) return;
    if (/\\btype\\s*=\\s*["']module["']/i.test(attrs)) return;
    assert.doesNotThrow(() => new vm.Script(code, { filename: 'shericeri-inline-' + index + '.js' }));
    parsed++;
  });
  assert.ok(parsed > 0);
});
