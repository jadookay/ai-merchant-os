import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';

const root = new URL('../', import.meta.url);
const appPath = new URL('../preview-live/index.html', import.meta.url);
const source = readFileSync(appPath, 'utf8').replace(/\r\n/g, '\n');
const sourceBlobSha = createHash('sha1')
  .update(Buffer.concat([Buffer.from('blob ' + Buffer.byteLength(source) + '\0'), Buffer.from(source)]))
  .digest('hex');
const sourceLineCount = source.split('\n').length;
const sourceRef = process.env.GITHUB_HEAD_REF || process.env.GITHUB_REF_NAME || 'work/v15-mainline-continuation-2026-12-26';

const files = [
  'locales/manifest.v14.5.0-rc.6.json',
  'locales/dynamic-surface-translation-draft.v14.5.0-rc.6.json',
  'locales/existing-translation-callsite-verification.v14.5.0-rc.6.json',
  'locales/exception-path-trace.v14.5.0-rc.6.json',
  'locales/rw.v14.5.0-rc.6.json',
  'locales/fr.v14.5.0-rc.6.json',
  'locales/sw.v14.5.0-rc.6.json',
  'locales/document-output-implementation-audit.v14.5.0-rc.6.json',
  'locales/dynamic-surface-reconciliation.v14.5.0-rc.6.json'
];

let stale = [];
for (const file of files) {
  const path = new URL('../' + file, import.meta.url);
  const original = readFileSync(path, 'utf8');
  const data = JSON.parse(original);
  if (data.sourceBlobSha) data.sourceBlobSha = sourceBlobSha;
  if (data.sourceSnapshot?.path === 'preview-live/index.html') {
    data.sourceSnapshot.blobSha = sourceBlobSha;
    data.sourceSnapshot.lineCount = sourceLineCount;
    data.sourceSnapshot.ref = sourceRef;
  }
  if (data.sourceAudit?.sourcePath === 'preview-live/index.html') {
    data.sourceAudit.sourceBlobSha = sourceBlobSha;
    data.sourceAudit.sourceLineCount = sourceLineCount;
    data.sourceAudit.sourceRef = sourceRef;
  }
  if (data.draftCoverage?.sourceBlobSha) data.draftCoverage.sourceBlobSha = sourceBlobSha;
  const next = JSON.stringify(data, null, 2) + '\n';
  if (next !== original) {
    stale.push(file);
    if (!process.argv.includes('--check')) writeFileSync(path, next);
  }
}
if (process.argv.includes('--check') && stale.length) {
  console.error('Release audit source snapshots are stale: ' + stale.join(', '));
  process.exitCode = 1;
} else {
  console.log(JSON.stringify({ sourceBlobSha, sourceLineCount, sourceRef, refreshed: process.argv.includes('--check') ? [] : stale, checked: files.length }, null, 2));
}
