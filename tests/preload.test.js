import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');

test('index.html preloads exactly the data files that main.js loads', () => {
  const used = [...read('src/game/main.js').matchAll(/json\('(data\/[^']+)'/g)].map((m) => m[1]).sort();
  const preloaded = [...read('index.html').matchAll(/rel="preload" as="fetch" crossorigin href="([^"]+)"/g)].map((m) => m[1]).sort();
  assert.ok(used.length > 20);
  assert.deepEqual(preloaded, used);
});
