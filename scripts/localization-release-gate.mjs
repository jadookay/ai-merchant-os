import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const inventoryPath = resolve(root, 'locales/source-inventory.v14.5.0-rc.6.json');
const appPath = resolve(root, 'preview-live/index.html');
const locales = ['rw', 'fr', 'sw'];

export function normalizeKey(value) {
  return String(value ?? '').replace(/\s+/g, ' ').trim().normalize('NFKC').toLowerCase();
}

function decodeHtml(value) {
  return value.replace(/&amp;/g, '&').replace(/&nbsp;/g, ' ')
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"').replace(/&#39;/g, "'");
}

export function extractStaticKeys(html) {
  const source = html.replace(/<script\b[\s\S]*?<\/script\s*>/gi, ' ')
    .replace(/<style\b[\s\S]*?<\/style\s*>/gi, ' ');
  const values = [
    ...[...source.matchAll(/>([^<>]+)</g)].map(match => match[1]),
    ...[...source.matchAll(/\b(?:placeholder|title|aria-label)\s*=\s*(["'])(.*?)\1/gi)].map(match => match[2])
  ];
  return [...new Set(values.map(value => normalizeKey(decodeHtml(value)))
    .filter(value => value && /[a-z]/i.test(value) && value.length < 240))].sort();
}

export function auditLocale(pack, inventory) {
  const required = inventory.keys.map(entry => entry.key);
  const translations = pack?.translations && typeof pack.translations === 'object' ? pack.translations : {};
  const missing = required.filter(key => typeof translations[key] !== 'string' || !translations[key].trim());
  const requiredSet = new Set(required);
  // Inventory keys are already normalized. Preserve exact source punctuation
  // (notably the single-character ellipsis) when checking pack extras.
  const extra = Object.keys(translations).filter(key => !requiredSet.has(key));
  const placeholderPattern = /\{([a-zA-Z][a-zA-Z0-9_]*)\}/g;
  const placeholderMismatches = [];
  for (const key of required) {
    if (missing.includes(key)) continue;
    const sourcePlaceholders = [...key.matchAll(placeholderPattern)].map(match => match[1]).sort().join('|');
    const targetPlaceholders = [...String(translations[key]).matchAll(placeholderPattern)].map(match => match[1]).sort().join('|');
    if (sourcePlaceholders !== targetPlaceholders) placeholderMismatches.push(key);
  }
  const namespaceCounts = Object.fromEntries(inventory.requiredNamespaces.map(namespace => [
    namespace, inventory.keys.filter(entry => entry.namespace === namespace).length
  ]));
  const emptyNamespaces = Object.entries(namespaceCounts).filter(([, count]) => count === 0).map(([name]) => name);
  const humanApproved = pack?.humanReview?.status === 'approved' && Boolean(pack?.humanReview?.reviewer) && Boolean(pack?.humanReview?.reviewedAt);
  const voiceApproved = pack?.voiceReview?.status === 'approved' && Boolean(pack?.voiceReview?.reviewer) && Boolean(pack?.voiceReview?.reviewedAt);
  const versionMatches = pack?.inventoryVersion === inventory.releaseLine;
  const coveredKeys = required.length - missing.length;
  const complete = pack?.complete === true && pack?.status === 'approved' && versionMatches &&
    missing.length === 0 && extra.length === 0 && placeholderMismatches.length === 0 && emptyNamespaces.length === 0 &&
    humanApproved && voiceApproved;
  return {
    locale: pack?.locale ?? 'unknown',
    versionMatches,
    requiredKeys: required.length,
    translatedKeys: Object.keys(translations).length,
    coveredKeys,
    missingCount: missing.length,
    missing: missing.slice(0, 250),
    extraCount: extra.length,
    invalidTranslationCount: required.filter(key => Object.hasOwn(translations, key) && typeof translations[key] !== 'string').length,
    placeholderMismatchCount: placeholderMismatches.length,
    placeholderMismatches: placeholderMismatches.slice(0, 100),
    emptyNamespaces,
    humanApproved,
    voiceApproved,
    complete
  };
}

export function runAudit() {
  const inventory = JSON.parse(readFileSync(inventoryPath, 'utf8'));
  const html = readFileSync(appPath, 'utf8');
  const staticKeys = extractStaticKeys(html);
  const inventoryKeys = new Set(inventory.keys.map(entry => entry.key));
  const missingStatic = staticKeys.filter(key => !inventoryKeys.has(key));
  const reports = {};
  for (const locale of locales) {
    const packPath = resolve(root, 'locales/' + locale + '.v14.5.0-rc.6.json');
    reports[locale] = auditLocale(JSON.parse(readFileSync(packPath, 'utf8')), inventory);
  }
  return {
    inventoryVersion: inventory.releaseLine,
    staticKeyCount: staticKeys.length,
    inventoryKeyCount: inventory.keys.length,
    missingStaticCount: missingStatic.length,
    missingStatic: missingStatic.slice(0, 100),
    locales: reports,
    releaseReady: missingStatic.length === 0 && locales.every(locale => reports[locale].complete)
  };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const report = runAudit();
  console.log(JSON.stringify(report, null, 2));
  if (process.argv.includes('--check') && !report.releaseReady) process.exitCode = 1;
}
