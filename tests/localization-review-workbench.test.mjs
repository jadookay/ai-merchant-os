import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const root = new URL('../', import.meta.url);
const page = readFileSync(new URL('../preview-live/language-review.html', import.meta.url), 'utf8');
const inventory = JSON.parse(readFileSync(new URL('../locales/source-inventory.v14.5.0-rc.6.json', import.meta.url), 'utf8'));
const packs = Object.fromEntries(['fr','rw','sw'].map(locale => [locale,
  JSON.parse(readFileSync(new URL('../locales/' + locale + '.v14.5.0-rc.6.json', import.meta.url), 'utf8'))
]));

test('native review workbench is a separate read-only review surface, not locale activation', () => {
  assert.match(page, /AIBOSX Native Language Review/);
  assert.match(page, /Review-only mode/);
  assert.match(page, /does not activate a language/);
  assert.match(page, /localStorage/);
  assert.match(page, /Export review CSV/);
  assert.match(page, /Export review JSON/);
  assert.doesNotMatch(page, /AIBOS_I18N\.setLanguage|activateLocaleBundle|supabase\.from|createClient/);
});

test('review workbench loads the exact versioned 1,375-key inventory and three draft packs', () => {
  assert.equal(inventory.releaseLine, 'V14.5.0-rc.6');
  assert.equal(inventory.counts.requiredKeys, 1376);
  assert.equal(inventory.keys.length, inventory.counts.requiredKeys);
  assert.match(page, /inventory\.counts\?\.requiredKeys/);
  assert.doesNotMatch(page, /keys\.length!==1344/);
  assert.match(page, /translationKeys\.some\(key=>!sourceKeys\.has\(key\)\)/);
  for (const locale of ['fr','rw','sw']) {
    const pack = packs[locale];
    assert.equal(pack.locale, locale);
    assert.equal(pack.version, '14.5.0-rc.6');
    assert.equal(pack.inventoryVersion, 'V14.5.0-rc.6');
    assert.equal(pack.status, 'draft');
    assert.equal(pack.complete, false);
    assert.equal(Object.keys(pack.translations).length, 1376);
    assert.deepEqual(Object.keys(pack.translations).sort(), inventory.keys.map(k => k.key).sort());
    assert.ok(Object.values(pack.translations).every(value => typeof value === 'string' && value.length > 0));
  }
});

test('review feedback is keyed by source string and can be exported without changing locale packs', () => {
  assert.match(page, /STORE='aibosx-native-language-review-v1'/);
  assert.match(page, /setReview\(key,locale,value\)/);
  assert.match(page, /setNote\(key,value\)/);
  assert.match(page, /reviewRows:exportRows\(\)/);
  assert.match(page, /download\('AIBOSX-native-language-review-/);
  assert.match(page, /PAGE_SIZE=50/);
});
