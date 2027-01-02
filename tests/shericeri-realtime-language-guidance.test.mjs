import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const edge = await readFile(new URL('../supabase/functions/shericeri-realtime-session/index.ts', import.meta.url), 'utf8');

test('Realtime SheriCeri has distinct spoken-language guidance for all four supported languages', () => {
  for (const [locale, label] of [
    ['en-US', 'ENGLISH VOICE DELIVERY:'],
    ['fr-FR', 'FRENCH VOICE DELIVERY:'],
    ['rw-RW', 'KINYARWANDA VOICE DELIVERY:'],
    ['sw-KE', 'KISWAHILI VOICE DELIVERY:'],
    ['sw-TZ', 'KISWAHILI VOICE DELIVERY:']
  ]) {
    assert.ok(edge.includes(`"${locale}": "${label}`), `missing language-specific voice guidance for ${locale}`);
  }
  assert.ok(edge.includes('${LANGUAGE_STYLE_GUIDANCE[language]}'));
});

test('Kinyarwanda voice guidance prioritizes idiomatic Rwanda speech rather than literal translation', () => {
  const mapStart = edge.indexOf('const LANGUAGE_STYLE_GUIDANCE:');
  const start = edge.indexOf('"rw-RW":', mapStart);
  const end = edge.indexOf('\n  "sw-KE":', start);
  const guidance = edge.slice(start, end);
  for (const phrase of [
    'natural, everyday Rwanda Kinyarwanda',
    'Do not compose in English and translate sentence by sentence',
    'natural Kinyarwanda word order',
    'unnecessary English',
    'exact figures unchanged',
    'do not silently switch the whole reply to English'
  ]) assert.ok(guidance.includes(phrase), `missing Kinyarwanda quality rule: ${phrase}`);
});

test('Kiswahili voice guidance avoids forced regional slang and literal English translation', () => {
  const mapStart = edge.indexOf('const LANGUAGE_STYLE_GUIDANCE:');
  const start = edge.indexOf('"sw-KE":', mapStart);
  const end = edge.indexOf('\n};', start);
  const guidance = edge.slice(start, end);
  assert.ok(guidance.includes('broadly understood across East Africa'));
  assert.ok(guidance.includes('Do not translate English sentence by sentence'));
  assert.ok(guidance.includes('avoid forced slang'));
  assert.ok(guidance.includes('Preserve product names, technical identifiers, dates and exact figures'));
});

test('Realtime language guidance preserves exact names, amounts and business facts', () => {
  assert.ok(edge.includes('Preserve names, amounts and factual meaning.'));
  assert.ok(edge.includes('Never trade accuracy for fluency.'));
  assert.ok(edge.includes('Your spoken name is pronounced in English exactly "Sherry Cherry"'));
  assert.ok(edge.includes('Do not invent business figures'));
  assert.ok(edge.includes('You may use only an explicitly labeled AUTHORIZED BUSINESS CONTEXT snapshot'));
});

test('Realtime remains opt-in and does not add paid calls to the offline voice path', async () => {
  const html = await readFile(new URL('../preview-live/index.html', import.meta.url), 'utf8');
  assert.ok(html.includes('⚡ Real-time voice (beta)'));
  assert.ok(html.includes('Your existing offline Shericeri remains available'));
  assert.ok(html.includes('async function startShericeriRealtime()'));
  assert.ok(!html.includes('OPENAI_API_KEY'));
});
