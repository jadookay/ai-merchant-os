import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const app = readFileSync(new URL('../preview-live/index.html', import.meta.url), 'utf8');

function callArguments(source, method) {
  const calls = [];
  const pattern = new RegExp(method + String.raw`\\?\\.\\?\\(`, 'g');
  for (const match of source.matchAll(pattern)) {
    const start = match.index + match[0].length;
    let depth = 1;
    let end = start;
    for (; end < source.length && depth > 0; end++) {
      if (source[end] === '(') depth++;
      else if (source[end] === ')') depth--;
    }
    calls.push(source.slice(start, end - 1));
  }
  return calls;
}

test('all native offline session writes branch to the exact native and browser bridge signatures', () => {
  const calls = callArguments(app, 'storeOfflineSession');
  assert.equal(calls.length, 5, 'review every session-storage callsite, including token refresh');
  for (const args of calls) {
    assert.match(args, /^\\s*\\.\\.\\.\\(/, 'session writes must select arguments by bridge type');
    assert.match(args, /isBrowserVault\\s*\\?\\s*\\[/, 'browser vault must receive its device identity');
    assert.match(args, /:\\s*\\[/, 'native Android must use the shorter argument list');
  }
  assert.doesNotMatch(app, /storeOfflineSession\\?\\.\\(authSession\\.access_token[^;]*sheriDeviceIdentity\\(\\)\\.id/, 'no direct five-argument native call may remain');
});

test('offline PIN set and verify calls preserve browser-vault and native argument signatures', () => {
  for (const method of ['setOfflinePin', 'verifyOfflinePin']) {
    const calls = callArguments(app, method);
    assert.ok(calls.length >= 2, method + ' should cover setup/change and unlock paths');
    for (const args of calls) {
      assert.match(args, /isBrowserVault\\s*\\?\\s*\\[/, method + ' must branch for browser vault');
      assert.match(args, /:\\s*\\[/, method + ' must retain native three-argument form');
    }
  }
});
