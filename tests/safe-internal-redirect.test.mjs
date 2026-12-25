import {test} from 'node:test';
import assert from 'node:assert/strict';
import {safeInternalRedirectPath} from '../app/lib/safe-internal-redirect.ts';

const origin = 'https://weriseabove.life';

test('blocks external redirect forms, including single-slash scheme bypasses', () => {
  for (const value of [
    '//evil.example/path',
    'https://evil.example/path',
    'https:/evil.example/path',
    '\\\\evil.example/path',
    'javascript:alert(1)',
  ]) {
    assert.equal(safeInternalRedirectPath(value, origin), '/');
  }
});

test('preserves same-origin path, query, and hash', () => {
  assert.equal(
    safeInternalRedirectPath('/products?sort_by=best#top', origin),
    '/products?sort_by=best#top',
  );
});

test('resolves relative paths against the site origin', () => {
  assert.equal(safeInternalRedirectPath('collections/all', origin), '/collections/all');
});
