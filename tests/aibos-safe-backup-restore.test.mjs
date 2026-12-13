import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const rootApp = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const previewApp = readFileSync(new URL('../preview-live/index.html', import.meta.url), 'utf8');
const migrationPath = '../supabase/migrations/20261213002429_enforce_append_only_sales_and_journals.sql';

function getImporter(app, label) {
  const start = app.indexOf('function importData(input){');
  const end = app.indexOf('\nlet attachedImage', start);
  assert.ok(start >= 0 && end > start, `${label}: backup import handler must exist`);
  return app.slice(start, end);
}

for (const [label, app] of [['root', rootApp], ['preview', previewApp]]) {
  const importer = getImporter(app, label);

  test(`${label} backup import remains fail-closed until atomic restore exists`, () => {
    for (const unsafe of [
      ".from('sales').delete(",
      ".from('sales').insert(",
      ".from('expenses').delete(",
      ".from('expenses').insert(",
      ".from('products').delete(",
      ".from('products').insert(",
      ".from('journal_entries').delete(",
      ".from('journal_lines').insert("
    ]) assert.ok(!importer.includes(unsafe), `${label}: unsafe restore write remains: ${unsafe}`);
    assert.match(importer, /temporarily paused/);
    assert.match(importer, /Your existing data has not been changed/);
    assert.match(importer, /server-side atomic restore workflow/);
  });

  test(`${label} backup import pause includes all four language notices and clears file input`, () => {
    for (const key of ["en:", "rw:", "fr:", "sw:"]) assert.ok(importer.includes(key), `${label}: missing locale notice: ${key}`);
    assert.match(importer, /if\(input\)input\.value=''/);
  });
}

test('append-only journal and sales migration removes direct authenticated DML policies', () => {
  const migration = readFileSync(new URL(migrationPath, import.meta.url), 'utf8');
  for (const policy of [
    'DROP POLICY IF EXISTS "own sales" ON public.sales',
    'DROP POLICY IF EXISTS "shericeri own rows insert" ON public.journal_entries',
    'DROP POLICY IF EXISTS "shericeri own rows update" ON public.journal_entries',
    'DROP POLICY IF EXISTS "shericeri own rows delete" ON public.journal_entries',
    'DROP POLICY IF EXISTS "shericeri own rows insert" ON public.journal_lines'
  ]) assert.ok(migration.includes(policy), `Missing append-only policy removal: ${policy}`);
});
