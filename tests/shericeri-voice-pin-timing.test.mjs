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


test('Shericeri chooses interjections from conversational context and natural turn-taking, not as a quota', async () => {
  const server = await readFile(new URL('../supabase/functions/quick-service/index.ts', import.meta.url), 'utf8');
  const start = server.indexOf('CONVERSATIONAL CONNECTION — NATURAL INTERJECTIONS IN EVERY SUPPORTED LANGUAGE:');
  const end = server.indexOf('INTELLIGENCE, CREATIVITY AND INNOVATION:', start);
  assert.ok(start >= 0 && end > start);
  const guidance = server.slice(start, end);
  for (const phrase of [
    'what has happened in earlier turns',
    'what a considerate person would naturally say next',
    'If it adds no warmth, clarity or connection, leave it out',
    'Place it where a fluent speaker naturally would',
    'Carry the thread forward',
    'Do not repeat an expression used in the immediately preceding turns',
    'let expressions evolve with the conversation',
    'An interjection must never obscure a business fact',
    'zero or one interjection per reply is enough',
    'Never force an expression into every response',
    'Do not celebrate bad news',
    'Vary phrasing creatively and naturally'
  ]) assert.ok(guidance.includes(phrase), 'missing conversational-flow rule: '+phrase);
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

test('Shericeri retains the Kinyarwanda expression bank and applies cross-language safeguards', async () => {
  const server = await readFile(new URL('../supabase/functions/quick-service/index.ts', import.meta.url), 'utf8');
  const start = server.indexOf('- KINYARWANDA EXPRESSION BANK:');
  const end = server.indexOf('- FRENCH EXPRESSION BANK:', start);
  assert.ok(start >= 0 && end > start);
  const bank = server.slice(start, end);
  for (const phrase of ['Egooo', 'Koko rero', 'Yoo disi', 'Ihangane', 'Byiza cyane', 'Mana yanjye', 'Nta kibazo', 'Orororo', 'Biteye isoni']) {
    assert.ok(bank.includes(phrase), `missing Kinyarwanda expression: ${phrase}`);
  }
  const guidanceStart = server.indexOf('CONVERSATIONAL CONNECTION — NATURAL INTERJECTIONS IN EVERY SUPPORTED LANGUAGE:');
  const guidanceEnd = server.indexOf('INTELLIGENCE, CREATIVITY AND INNOVATION:', guidanceStart);
  const guidance = server.slice(guidanceStart, guidanceEnd);
  assert.ok(guidance.includes('not a script or checklist'));
  assert.ok(guidance.includes('not generic forms of address'));
  assert.ok(guidance.includes("never assume the user's beliefs"));
  assert.ok(guidance.includes('Use only when meaning and tone are clear'));
});


test('Shericeri recognises international currency codes and speaks full currency names naturally', async () => {
  const server = await readFile(new URL('../supabase/functions/quick-service/index.ts', import.meta.url), 'utf8');
  const start = server.indexOf('CURRENCY RECOGNITION AND SPOKEN MONEY — ALL LANGUAGES:');
  const end = server.indexOf('NAME AND PRONUNCIATION — MANDATORY, EVERY TURN:', start);
  assert.ok(start >= 0 && end > start);
  const rules = server.slice(start, end);
  for (const phrase of [
    'RWF = Rwandan franc(s)',
    'KES and KSh = Kenyan shilling(s)',
    'USD and US$ = US dollar(s)',
    'EUR and € = euro(s)',
    'TZS = Tanzanian shilling(s)',
    'UGX = Ugandan shilling(s)',
    'BIF = Burundian franc(s)',
    'CDF = Congolese franc(s)',
    'GBP and £ = British pound(s)',
    'ZAR = South African rand(s)',
    'NGN = Nigerian naira',
    'GHS = Ghanaian cedi(s)',
    'do not read a currency code letter by letter',
    'preserve the exact numeric value and precision',
    'Never infer a currency solely from the user\'s location',
    'Never pronounce “RWF” as “R-W-F” or “KSh” as “K-S-H”'
  ]) assert.ok(rules.includes(phrase), 'missing currency speech rule: '+phrase);
  assert.ok(rules.includes('francs rwandais'));
  assert.ok(rules.includes('faranga za Rwanda'));
  assert.ok(rules.includes('shilingi za Kenya'));
  assert.ok(rules.includes('These rules apply consistently in English, Kinyarwanda, French and Kiswahili'));
});


test('Shericeri removes Markdown and decorative formatting from speech without changing spoken meaning', () => {
  const start = html.indexOf('function sheriPrepareSpeechText(text,lang){');
  const end = html.indexOf('\n}\n\nfunction sheriEnqueueSpeech', start);
  assert.ok(start >= 0 && end > start, 'speech preparation function is present');
  const fn = html.slice(start, end);
  for (const phrase of [
    'One shared human-readable speech rendering',
    'https?:',
    'www\\.',
    'trim();'
  ]) assert.ok(fn.includes(phrase), 'missing speech cleanup: '+phrase);
  assert.ok(html.includes('sheriPrepareSpeechText(text,queuedLang)'));
});

test('shared speech cleanup removes Markdown and decorative punctuation while preserving natural sentence pauses', () => {
  const start = html.indexOf('function sheriPrepareSpeechText(text,lang){');
  const end = html.indexOf('\n}\n\nfunction sheriEnqueueSpeech', start);
  assert.ok(start >= 0 && end > start);
  const fn = html.slice(start, end);
  for (const phrase of [
    'One shared human-readable speech rendering',
    '.replace(/[;:]+/g',
    '.replace(/[—–]+/g',
    '.replace(/&/g',
    '.replace(/[%]/g',
    'https?:',
    'www\\.'
  ]) assert.ok(fn.includes(phrase), 'missing spoken-text normalization: '+phrase);
  assert.ok(html.includes('text=sheriPrepareSpeechText(text,lang);'));
  assert.ok(html.includes('text=sheriPrepareSpeechText(text,queuedLang);'));
});

test('Shericeri balances natural conversational brevity with complete business explanations', async () => {
  const server = await readFile(new URL('../supabase/functions/quick-service/index.ts', import.meta.url), 'utf8');
  const start = server.indexOf('CONVERSATIONAL DELIVERY AND ANSWER SHAPING:');
  const end = server.indexOf('VOICE AND RESPONSE STYLE:', start);
  assert.ok(start >= 0 && end > start);
  const guidance = server.slice(start, end);
  for (const phrase of [
    'Treat each turn as a real conversation',
    'Do not enforce a rigid word limit',
    'financial, inventory, tax, compliance, operational or troubleshooting questions',
    'Respect the selected language as the default',
    'never switch languages randomly',
    'Never sacrifice factual completeness, financial precision, safety or user control'
  ]) assert.ok(guidance.includes(phrase), 'missing conversational delivery rule: '+phrase);
});

test('the server persona explicitly forbids speaking punctuation and Markdown marker names', async () => {
  const server = await readFile(new URL('../supabase/functions/quick-service/index.ts', import.meta.url), 'utf8');
  assert.ok(server.includes('Spoken delivery must never announce or pronounce formatting marks'));
  assert.ok(server.includes('asterisk'));
  assert.ok(server.includes('open bracket'));
  assert.ok(server.includes('Use punctuation only to shape natural pauses and intonation'));
  assert.ok(server.includes('Preserve exact numbers, decimals, currency units, names and factual meaning'));
});


test('Shericeri Realtime session issuer requires an authenticated user and keeps the provider key server-side', async () => {
  const edge = await readFile(new URL('../supabase/functions/shericeri-realtime-session/index.ts', import.meta.url), 'utf8');
  assert.ok(edge.includes('Authorization'));
  assert.ok(edge.includes('/auth/v1/user'));
  assert.ok(edge.includes('Deno.env.get("OPENAI_API_KEY")'));
  assert.ok(edge.includes('https://api.openai.com/v1/realtime/client_secrets'));
  assert.ok(edge.includes('OpenAI-Safety-Identifier'));
  assert.ok(edge.includes('REALTIME_NOT_CONFIGURED'));
  assert.ok(!html.includes('OPENAI_API_KEY'));
});

test('Shericeri Realtime sessions preserve the four language options and spoken name rule', async () => {
  const edge = await readFile(new URL('../supabase/functions/shericeri-realtime-session/index.ts', import.meta.url), 'utf8');
  for (const phrase of ['"en-US": "English"', '"fr-FR": "French"', '"rw-RW": "Kinyarwanda"', '"sw-KE": "Kiswahili"', 'Sherry Cherry', 'Respond in ${LANGUAGE_NAMES[language]}']) {
    assert.ok(edge.includes(phrase), 'missing Realtime language/persona rule: '+phrase);
  }
});

test('Shericeri Realtime enables server VAD and interruption while keeping business actions disabled', async () => {
  const edge = await readFile(new URL('../supabase/functions/shericeri-realtime-session/index.ts', import.meta.url), 'utf8');
  assert.ok(edge.includes('type: "server_vad"'));
  assert.ok(edge.includes('interrupt_response: true'));
  assert.ok(edge.includes('silence_duration_ms: 500'));
  assert.ok(edge.includes('You may use only an explicitly labeled AUTHORIZED BUSINESS CONTEXT snapshot'));
  assert.ok(edge.includes('Never initiate, approve, post, edit or delete a business transaction'));
  assert.ok(!edge.includes('tools: ['));
});

test('Shericeri Realtime client is opt-in, uses WebRTC with echo cancellation, and leaves the standard pipeline available', () => {
  assert.ok(html.includes('⚡ Real-time voice (beta)'));
  assert.ok(html.includes('async function startShericeriRealtime()'));
  assert.ok(html.includes('new RTCPeerConnection()'));
  assert.ok(html.includes('echoCancellation:true,noiseSuppression:true,autoGainControl:true'));
  assert.ok(html.includes('https://api.openai.com/v1/realtime/calls'));
  assert.ok(html.includes('tokenData.value'));
  assert.ok(html.includes('function stopShericeriRealtime(message)'));
  assert.ok(html.includes('Your existing offline Shericeri remains available'));
  assert.ok(html.includes('function shericeriTranscribeAndRespond(blob,mimeType)'));
});

test('Shericeri Realtime transcript events are displayed separately from spoken audio', () => {
  assert.ok(html.includes('response.output_audio_transcript.delta'));
  assert.ok(html.includes('response.output_audio_transcript.done'));
  assert.ok(html.includes('sheriRealtimeAddMessage'));
  assert.ok(html.includes('item.textContent=value'));
});

test('Shericeri Realtime session endpoint is protected by the Supabase JWT gateway', async () => {
  const config = await readFile(new URL('../supabase/config.toml', import.meta.url), 'utf8');
  assert.ok(config.includes('[functions.shericeri-realtime-session]'));
  assert.ok(config.includes('[functions.shericeri-realtime-session]' + String.fromCharCode(10) + 'verify_jwt = true'));
});


test('Shericeri Realtime retains contextual emotional connection across all four languages', async () => {
  const edge = await readFile(new URL('../supabase/functions/shericeri-realtime-session/index.ts', import.meta.url), 'utf8');
  for (const phrase of ['Match the user\'s emotional temperature', 'English ("Ah, I see"', 'Kinyarwanda ("Ego"', 'French ("Ah d\'accord"', 'Kiswahili ("Aah"', 'Usually use zero or one such expression', 'Do not assume the user\'s beliefs']) {
    assert.ok(edge.includes(phrase), 'missing Realtime emotional connection rule: '+phrase);
  }
});

test('the existing full-screen Talk control cannot start the standard pipeline over a Realtime session', () => {
  const start = html.indexOf('function heroShericeriTalk(){');
  const end = html.indexOf('\n}', start);
  assert.ok(start >= 0 && end > start);
  const handler = html.slice(start, end);
  assert.ok(handler.includes('sheriRealtimeState.active||sheriRealtimeState.starting'));
  assert.ok(handler.includes('stopShericeriRealtime();return;'));
});


test('English, French, Kinyarwanda and Kiswahili remain selectable in every app and Shericeri language selector', () => {
  for (const [id, options] of [
    ['shericeriLang', ['en-US', 'fr-FR', 'rw-RW', 'sw-KE']],
    ['sheriHeroLang', ['en-US', 'fr-FR', 'rw-RW', 'sw-KE']],
    ['aibosLanguageSelect', ['en', 'rw', 'fr', 'sw']]
  ]) {
    const start = html.indexOf('id="' + id + '"');
    assert.ok(start >= 0, 'missing language selector: ' + id);
    const end = html.indexOf('</select>', start);
    assert.ok(end > start, 'selector is not properly closed: ' + id);
    const select = html.slice(start, end);
    for (const value of options) {
      assert.ok(select.includes('value="' + value + '"'), id + ' is missing ' + value);
    }
  }
});

test('Kiswahili is retained by app localization and maps to the Shericeri sw-KE voice locale', () => {
  assert.ok(html.includes("const supported=['en','rw','fr','sw'];"));
  assert.ok(html.includes("current==='sw'?'sw-KE':'en-US'"));
});


test('Realtime startup asks for microphone permission before minting a provider credential', () => {
  const start = html.indexOf('async function startShericeriRealtime(){');
  const end = html.indexOf('\nfunction stopShericeriRealtime(', start);
  const block = html.slice(start, end);
  assert.ok(block.indexOf('getUserMedia(') < block.indexOf('/functions/v1/shericeri-realtime-session'));
  assert.ok(block.includes('attempt!==sheriRealtimeAttempt'));
});

test('Realtime startup cancellation cannot overwrite a newer session state', () => {
  const start = html.indexOf('async function startShericeriRealtime(){');
  const end = html.indexOf('\nfunction stopShericeriRealtime(', start);
  const block = html.slice(start, end);
  assert.ok(block.includes('if(attempt===sheriRealtimeAttempt){'));
  assert.ok(block.includes('sheriRealtimeCleanupResources({pc,stream,audio,channel})'));
});

test('Realtime cleanup releases media, data channel, peer connection and disconnect timer', () => {
  const start = html.indexOf('function sheriRealtimeCleanupResources(current){');
  const end = html.indexOf('\nfunction sheriRealtimeHandleEvent(', start);
  const block = html.slice(start, end);
  for (const phrase of ['clearTimeout(current.disconnectTimer)', 'current.channel?.close()', 'current.pc?.close()', 'current.stream?.getTracks().forEach(track=>track.stop())', 'current.audio.srcObject=null', 'current.audio.remove()']) {
    assert.ok(block.includes(phrase), 'missing cleanup step: '+phrase);
  }
});

test('Realtime recovers transient disconnection and falls back after sustained loss or offline transition', () => {
  assert.ok(html.includes("pc.connectionState==='disconnected'"));
  assert.ok(html.includes('},7000)'));
  assert.ok(html.includes("pc.connectionState==='failed'||pc.connectionState==='closed'"));
  assert.ok(html.includes("window.addEventListener('offline'"));
  assert.ok(html.includes('Your existing offline Shericeri remains available'));
});

test('Realtime session issuer uses the lower-cost mini model and bounds input and network waits', async () => {
  const edge = await readFile(new URL('../supabase/functions/shericeri-realtime-session/index.ts', import.meta.url), 'utf8');
  assert.ok(edge.includes('const REALTIME_MODEL = "gpt-realtime-2.1-mini"'));
  assert.ok(edge.includes('contentLength > 1024'));
  assert.ok(edge.includes('byteLength > 1024'));
  assert.ok(edge.includes('AbortSignal.timeout(8000)'));
  assert.ok(edge.includes('AbortSignal.timeout(12000)'));
  assert.ok(edge.includes('model: REALTIME_MODEL'));
  assert.ok(!edge.includes('model: "gpt-realtime-2.1"'));
});
