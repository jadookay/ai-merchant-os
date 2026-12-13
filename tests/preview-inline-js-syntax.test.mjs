import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';

const html = await readFile(new URL('../preview-live/index.html', import.meta.url), 'utf8');

test('all inline JavaScript blocks in the deployed preview parse', () => {
  const scripts = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)];
  let parsed = 0;
  scripts.forEach((match, index) => {
    const attrs = match[1] || '';
    const code = match[2] || '';
    if (!code.trim() || /\bsrc\s*=/.test(attrs) || /application\/ld\+json/i.test(attrs)) return;
    if (/\btype\s*=\s*["']module["']/i.test(attrs)) return;
    assert.doesNotThrow(
      () => new vm.Script(code, { filename: 'preview-inline-' + index + '.js' }),
      'Preview inline script ' + index + ' must parse'
    );
    parsed++;
  });
  assert.ok(parsed > 0, 'Expected inline application scripts to be parsed');
});
