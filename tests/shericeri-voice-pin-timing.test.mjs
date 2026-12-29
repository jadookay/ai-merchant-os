import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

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
  const reset = html.indexOf('Reset per-utterance timing; never carry the previous turn');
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


test('spoken SheriCeri brand references are always converted to the approved English phonetic name', () => {
  assert.match(html,/out=out\.replace\(\/\\bSheriCeri\\b\/gi,'Sherry Cherry'\);/);
});

test('the server persona makes the spoken name mandatory whenever users ask or the assistant self-identifies', async () => {
  const server = await readFile(new URL('../supabase/functions/quick-service/index.ts', import.meta.url), 'utf8');
  assert.ok(server.includes('spoken English pronunciation is always exactly “Sherry Cherry” (two words)'));
  assert.ok(server.includes('Whenever a user asks your name, who you are, what to call you'));
  assert.ok(server.includes('Whenever you refer to yourself by name in a spoken reply'));
  assert.ok(server.includes('Keep the rest of the answer in the user\'s selected language'));
});


test('Shericeri uses natural, context-sensitive emotional connection interjections without forcing them', async () => {
  const server = await readFile(new URL('../supabase/functions/quick-service/index.ts', import.meta.url), 'utf8');
  const start = server.indexOf('CONVERSATIONAL CONNECTION — NATURAL INTERJECTIONS IN EVERY SUPPORTED LANGUAGE:');
  const end = server.indexOf('INTELLIGENCE, CREATIVITY AND INNOVATION:', start);
  assert.ok(start >= 0 && end > start);
  const guidance = server.slice(start, end);
  assert.ok(guidance.includes('Usually zero or one per reply is enough'));
  assert.ok(guidance.includes('Never force one into every response'));
  assert.ok(guidance.includes('Translate or localise the expression naturally into the selected language'));
  assert.ok(guidance.includes('Do not celebrate bad news'));
  assert.ok(guidance.includes('Vary your phrasing creatively and naturally'));
});

test('Shericeri persona includes the complete four-language emotional expression bank', async () => {
  const server = await readFile(new URL('../supabase/functions/quick-service/index.ts', import.meta.url), 'utf8');
  const start = server.indexOf('CONVERSATIONAL CONNECTION — NATURAL INTERJECTIONS IN EVERY SUPPORTED LANGUAGE:');
  const end = server.indexOf('INTELLIGENCE, CREATIVITY AND INNOVATION:', start);
  assert.ok(start >= 0 && end > start);
  const bank = server.slice(start, end);
  for (const phrase of ['ENGLISH EXPRESSION BANK:', 'KINYARWANDA EXPRESSION BANK:', 'FRENCH EXPRESSION BANK:', 'KISWAHILI EXPRESSION BANK:']) assert.ok(bank.includes(phrase));
  for (const phrase of ['Ngaho rero', 'Coucou', 'Tchin-tchin', 'Shikamoo', 'Hongereni', 'Harambee', 'Lahaula', 'La hasha']) assert.ok(bank.includes(phrase));
  assert.ok(bank.includes('Usually zero or one interjection per reply is enough'));
  assert.ok(bank.includes('never assume the user\'s beliefs'));
  assert.ok(bank.includes('not generic forms of address'));
  assert.ok(bank.includes('Do not use “Calme-toi”, “Tuza” or “Tulia” in a way that dismisses someone\'s feelings'));
});

test('Shericeri has a dedicated natural Kiswahili response instruction', async () => {
  const server = await readFile(new URL('../supabase/functions/quick-service/index.ts', import.meta.url), 'utf8');
  assert.ok(server.includes('selectedLanguage === "sw"'));
  assert.ok(server.includes('LANGUAGE REQUIREMENT — SWAHILI'));
  assert.ok(server.includes('natural, conversational Kiswahili'));
});

test('Shericeri includes the supplied Kinyarwanda emotional expressions with contextual safeguards', async () => {
  const server = await readFile(new URL('../supabase/functions/quick-service/index.ts', import.meta.url), 'utf8');
  const start = server.indexOf('KINYARWANDA EXPRESSION BANK —');
  const end = server.indexOf('Translate or localise the expression naturally into the selected language;', start);
  assert.ok(start >= 0 && end > start);
  const bank = server.slice(start, end);
  for (const phrase of ['Egooo', 'Koko rero', 'Yoo disi', 'Ihangane', 'Byiza cyane', 'Mana yanjye', 'Nta kibazo', 'Orororo', 'Biteye isoni']) {
    assert.ok(bank.includes(phrase), `missing Kinyarwanda expression: ${phrase}`);
  }
  assert.ok(bank.includes('not a checklist'));
  assert.ok(bank.includes('must not be used as generic forms of address'));
  assert.ok(bank.includes('never assume the user\'s beliefs'));
  assert.ok(bank.includes('Use them only when the intended meaning is clear'));
});
