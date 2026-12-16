import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const html = readFileSync(new URL('../preview-live/index.html', import.meta.url), 'utf8');
const java = readFileSync(new URL('../android/app/src/main/java/rw/jadookay/aibos/MainActivity.java', import.meta.url), 'utf8');

test('offline PIN controller is in the main app document, not the receipt template', () => {
  const marker = '<script id="aibosx-offline-pin-v1">';
  assert.equal(html.split(marker).length - 1, 1, 'there must be exactly one offline PIN controller');
  const pinAt = html.indexOf(marker);
  const saleAt = html.lastIndexOf('async function recordSale()');
  const bodyEnd = html.lastIndexOf('</body>');
  assert.ok(saleAt >= 0 && pinAt > saleAt && pinAt < bodyEnd,
    'offline PIN controller must appear after app business scripts and before the main closing body tag');
  const receiptTemplateStart = html.indexOf("const html='<!doctype html><html lang=");
  assert.ok(receiptTemplateStart >= 0 && receiptTemplateStart < saleAt,
    'receipt document template should remain in its original section');
  assert.ok(!html.slice(receiptTemplateStart, saleAt).includes(marker),
    'offline PIN controller must not be embedded in the receipt HTML string');
  const scriptEnd = html.indexOf('</script>', pinAt);
  assert.ok(scriptEnd > pinAt, 'offline PIN controller must have a closing script tag');
  assert.doesNotThrow(() => new vm.Script(html.slice(pinAt + marker.length, scriptEnd), { filename: 'aibosx-offline-pin-v1.js' }));
});

test('Android native bridge exposes the secure offline PIN and session methods', () => {
  for (const method of ['setOfflinePin', 'getOfflinePinProfile', 'verifyOfflinePin', 'storeOfflineSession', 'getOfflineSession']) {
    assert.match(java, new RegExp('public\\s+(?:boolean|String)\\s+' + method + '\\s*\\('),
      'missing Android bridge method: ' + method);
  }
  assert.match(java, /AndroidKeyStore/, 'offline PIN/session storage must use Android Keystore');
  assert.ok(java.includes('AES/GCM/NoPadding'), 'saved session tokens must use authenticated encryption');
});
