import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';

const html = await readFile(new URL('../index.html', import.meta.url), 'utf8');

test('Shericeri pins only the exact approved English voice before fallback ranking', () => {
  assert.ok(html.includes("const preferredEnglishVoiceName='Microsoft Ava Multilingual Online (Natural) - English (United States)'"));
  assert.match(html, /normalized==='en-us'[\s\S]{0,500}preferredEnglishVoiceName[\s\S]{0,500}if\(pinned\)return pinned/);
  assert.match(html, /String\(v\.lang\|\|'\'\)\.toLowerCase\(\)\.replace\('_','-'\)==='en-us'/);
  assert.ok(html.includes('if(!candidates.length)return null;'));
  assert.ok(html.includes('const qualityRank=v=>'));
});

test('a new recording clears stale speech and response timestamps', () => {
  assert.match(html, /Reset per-utterance timing; never carry the previous turn's clock forward\.[\s\S]{0,180}sheriFirstSpeechAt=0;[\s\S]{0,100}sheriTurnStartedAt=0;[\s\S]{0,120}shericeriRecorder\.start\(250\)/);
});

test('the current turn clock is anchored to confirmed speech, not microphone session startup', () => {
  assert.match(html, /speechConfirmed=true;[\s\S]{0,220}sheriFirstSpeechAt=performance\.now\(\);[\s\S]{0,220}sheriTurnStartedAt=sheriFirstSpeechAt/);
  assert.match(html, /const responseLatency=sheriTurnStartedAt\?Math\.round\(audibleAt-sheriTurnStartedAt\):null/);
  assert.match(html, /const responseLatency=sheriTurnStartedAt\?Math\.round\(performance\.now\(\)-sheriTurnStartedAt\):null/);
});

test('the diagnostics call the metric first audible reply rather than reply audio duration', () => {
  assert.ok(html.includes('first audible reply'));
  assert.ok(!html.includes('reply audio'));
  assert.ok(html.includes("sheriDiagSet('Turn → first audible response'"));
});

test('English progressive speech waits for a complete sentence and queues the remainder separately', () => {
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
