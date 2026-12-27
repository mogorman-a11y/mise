'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { assertIsolatedTarget } = require('./support/workspace-test-target.cjs');
const approvedRef = 'abcdefghijklmnopqrst';
const good = { url: 'https://' + approvedRef + '.supabase.co', expectedRef: approvedRef, approvedRef };
test('explicit matching independent test target is accepted', () => assert.equal(assertIsolatedTarget(good), good.url));
test('missing or different approval and production target are refused', () => {
  assert.throws(() => assertIsolatedTarget({ ...good, approvedRef: undefined }));
  assert.throws(() => assertIsolatedTarget({ ...good, approvedRef: 'zyxwvutsrqponmlkjihg' }));
  const production = 'yixrwyfodipfcbhjcszp';
  assert.throws(() => assertIsolatedTarget({ url: 'https://' + production + '.supabase.co', expectedRef: production, approvedRef: production }));
});
test('alternate host, credentials, HTTP, port and URL paths are refused', () => {
  for (const url of [
    'https://evil.example', good.url + '.evil.example', 'http://' + approvedRef + '.supabase.co',
    'https://user:pass@' + approvedRef + '.supabase.co', good.url + ':444',
    good.url + '/rest/v1', good.url + '?x=1', good.url + '#fragment'
  ]) assert.throws(() => assertIsolatedTarget({ ...good, url }));
});
