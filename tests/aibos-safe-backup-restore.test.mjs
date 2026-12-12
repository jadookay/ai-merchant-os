import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const app = readFileSync(new URL('../preview-live/index.html', import.meta.url), 'utf8');
const start = app.indexOf('function importData(input){');
const end = app.indexOf('\nlet attachedImage', start);
assert.ok(start >= 0 && end > start, 'backup import handler must exist');
const importer = app.slice(start, end);

test('legacy backup import is fail-closed until an atomic restore workflow exists', () => {
  for (const unsafe of [
    ".from('sales').delete(",
    ".from('sales').insert(",
    ".from('expenses').delete(",
    ".from('expenses').insert(",
    ".from('products').delete(",
    ".from('products').insert(",
    ".from('journal_entries').delete(",
    ".from('journal_lines').insert("
  ]) assert.ok(!importer.includes(unsafe), `Unsafe restore write remains: ${unsafe}`);
  assert.match(importer, /temporarily paused/);
  assert.match(importer, /Your existing data has not been changed/);
  assert.match(importer, /server-side atomic restore workflow/);
});

test('backup import pause provides all four product-language notices and clears file input', () => {
  for (const key of ["en:", "rw:", "fr:", "sw:"]) assert.ok(importer.includes(key), `Missing locale notice: ${key}`);
  assert.match(importer, /if\(input\)input\.value=''/);
});
