import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const rootApp = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const previewApp = readFileSync(new URL('../preview-live/index.html', import.meta.url), 'utf8');

for (const [name, html] of [['root', rootApp], ['preview', previewApp]]) {
  test(name + ' backup restore remains fail-closed until atomic server restore exists', () => {
    const start = html.indexOf('function importData(input){');
    assert.notEqual(start, -1, name + ' importer entry point must remain present');
    const tail = html.slice(start, start + 1800);
    assert.match(tail, /P0 safety hold/);
    assert.match(tail, /legacy importer can replace source records/);
    assert.match(tail, /Backup import is temporarily paused/);
    assert.match(tail, /Your existing data has not been changed/);
    assert.match(tail, /if\(input\)input\.value='';/);
    assert.doesNotMatch(tail, /\.from\(['"](?:sales|expenses|products|journal_entries|journal_lines|inventory_movements|payments)['"]\)\.(?:delete|insert|upsert)/);
    assert.doesNotMatch(tail, /localStorage\.setItem\(['"]aibos_backup/);
  });

  test(name + ' backup export remains available while restore is paused', () => {
    assert.match(html, /function exportData\(/);
    assert.match(html, /onclick="exportData\(\)"/);
    assert.match(html, /Import backup/);
  });
}
