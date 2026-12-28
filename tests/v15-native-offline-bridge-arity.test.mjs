import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const app = readFileSync(new URL('../preview-live/index.html', import.meta.url), 'utf8');
const native = readFileSync(new URL('../android/app/src/main/java/rw/jadookay/aibos/MainActivity.java', import.meta.url), 'utf8');

function callsUntilStatementEnd(source, method) {
  const pattern = new RegExp(method + "(?:\\?\\.)?\\s*\\(", 'g');
  return [...source.matchAll(pattern)].map(match => {
    const end = source.indexOf(';', match.index);
    return source.slice(match.index, end < 0 ? source.length : end + 1);
  });
}

test('native bridge method signatures remain three PIN args and four session args', () => {
  assert.match(native, /public boolean setOfflinePin\(String pin, String userId, String merchantId\)/);
  assert.match(native, /public boolean verifyOfflinePin\(String pin, String userId, String merchantId\)/);
  assert.match(native, /public boolean storeOfflineSession\(String accessToken, String refreshToken, String userId, String merchantId\)/);
});

test('every session-storage callsite selects native four-arg or browser five-arg signature', () => {
  const calls = callsUntilStatementEnd(app, 'storeOfflineSession');
  assert.equal(calls.length, 5, 'all five session writes, including TOKEN_REFRESHED, must be covered');
  for (const call of calls) {
    assert.match(call, /\.\.\.\(/, 'call must spread a bridge-specific argument list');
    assert.match(call, /isBrowserVault\s*\?\s*\[/, 'browser vault receives device identity');
    assert.match(call, /:\s*\[/, 'native Android receives its shorter argument list');
  }
  assert.doesNotMatch(app, /storeOfflineSession\?\.\(authSession\.access_token[^;]*sheriDeviceIdentity\(\)\.id/);
});

test('all PIN set and verify callsites select native three-arg or browser four-arg signature', () => {
  for (const method of ['setOfflinePin', 'verifyOfflinePin']) {
    const calls = callsUntilStatementEnd(app, method);
    assert.ok(calls.length >= 2, method + ' should cover all setup/change/unlock paths');
    for (const call of calls) {
      if (method === 'verifyOfflinePin' && call.includes('verifyOfflinePin(passphrase')) {
        assert.ok(app.includes('window.__AIBOSX_BROWSER_UNLOCK_VAULT=async function'), 'the passphrase helper is browser-vault-only');
        assert.match(call, /sheriDeviceIdentity\(\)\.id/, 'browser-only unlock includes its device identity');
        continue;
      }
      assert.match(call, /isBrowserVault\s*\?\s*\[/, method + ' must branch for browser vault');
      assert.match(call, /:\s*\[/, method + ' must retain native three-argument form');
    }
  }
});
