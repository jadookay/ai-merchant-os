import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const preview = readFileSync(new URL('../preview-live/index.html', import.meta.url), 'utf8');
const quickService = readFileSync(new URL('../supabase/functions/quick-service/index.ts', import.meta.url), 'utf8');

test('SheriCeri spoken name is normalized without changing written branding', () => {
  assert.match(preview, /out=out\.replace\(\/\\bSheriCeri\\b\/gi,'Sherry Cherry'\)/);
  assert.match(quickService, /pronounced in English exactly “Sherry Cherry” \(two words\)/);
  assert.match(quickService, /NAME AND PRONUNCIATION — MANDATORY, EVERY TURN/);
});

test('spoken output removes formatting while preserving sentence punctuation', () => {
  for (const token of [
    'Speak the content, not Markdown',
    'https?:\\\\/\\\\/',
    'percent',
    'Sherry Cherry'
  ]) assert.ok(preview.includes(token), 'Missing speech-cleanup behavior: ' + token);
  assert.match(preview, /replace\(\/\\.{3,}\/g,'\.'\)/);
  assert.match(preview, /replace\(\/\[;:\]\+\/g,','\)/);
});

test('English voice selection pins the approved voice but retains fallback ranking', () => {
  assert.ok(preview.includes('Microsoft Ava Multilingual Online (Natural) - English (United States)'.toLowerCase()));
  assert.match(preview, /const qualityRank=v=>/);
});

test('SheriCeri backend guidance covers all four selected languages', () => {
  for (const language of ['KINYARWANDA', 'FRENCH', 'KISWAHILI', 'ENGLISH']) {
    assert.ok(quickService.includes('LANGUAGE REQUIREMENT — ' + language));
  }
  assert.ok(quickService.includes('CONVERSATIONAL CONNECTION — NATURAL, CONTEXTUAL INTERJECTIONS'));
});

test('emotional interjections are contextual and never forced', () => {
  assert.match(quickService, /Use zero or one in most replies/);
  assert.match(quickService, /Never celebrate bad news, losses, mistakes, distress/);
  assert.match(quickService, /Never use interjections to pretend to have human experiences or feelings/);
});
