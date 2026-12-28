import test from 'node:test';
import assert from 'node:assert/strict';
import { createQuality, LEVELS } from '../engine/quality.js';

// Runs a fake phone for some seconds. frameMs(level) says how long this phone needs per frame.
function play(frameMs, seconds = 20, { saved = null, covered = () => false } = {}) {
  let save = null, changes = 0;
  const q = createQuality((_, s) => { save = s; changes++; }, saved);
  for (let now = 1000; now < 1000 + seconds * 1000; now += frameMs(q.level, now)) q.sample(now, covered(now));
  return { index: LEVELS.indexOf(q.level), save, changes };
}

test('a fast phone keeps the sharpest picture', () => {
  assert.deepEqual(play(() => 16.7), { index: 0, save: null, changes: 0 });
});

test('a slow phone gets a lighter picture and stops at the first one that is smooth', () => {
  const r = play((l) => (l.resolution === 2 ? 34 : 17));
  assert.equal(r.index, 1);
  assert.deepEqual(r.save, { mode: 'auto', index: 1, done: false });
});

test('a very slow phone ends at the lightest level', () => {
  assert.deepEqual(play((l) => 40 * l.resolution).save, { mode: 'auto', index: LEVELS.length - 1, done: true });
});

test('a phone locked at 30 fps, such as in battery saver, gets its sharp picture back', () => {
  assert.deepEqual(play(() => 33.3).save, { mode: 'auto', index: 0, done: true });
});

test('one long stop and frames under an open page are ignored', () => {
  assert.equal(play((_, now) => (Math.floor(now / 1000) % 3 === 0 && now % 1000 < 17 ? 900 : 16.7)).changes, 0);
  assert.equal(play(() => 50, 20, { covered: () => true }).changes, 0);
});

test('a saved level is used from the first frame', () => {
  assert.equal(play(() => 17, 5, { saved: { index: 2, done: false } }).index, 2);
  assert.equal(play(() => 17, 5, { saved: { index: 'x' } }).index, 0);
});

test('a mode the player picked never changes by itself, now or on the next visit', () => {
  const slow = (l) => 40 * l.resolution;
  assert.equal(play(slow, 20, { saved: { mode: 'sharp', index: 3 } }).index, 0);
  assert.equal(play(slow, 20, { saved: { mode: 'smooth', index: 0 } }).index, 2);
  assert.equal(play(() => 16.7, 5, { saved: { mode: 'constructor' } }).index, 0);
});

test('switching modes applies at once, and auto measures again', () => {
  let save = null;
  const q = createQuality((_, s) => { save = s; });
  q.setMode('smooth', 0);
  assert.deepEqual(save, { mode: 'smooth', index: 2, done: true });
  q.setMode('auto', 0);
  assert.deepEqual(save, { mode: 'auto', index: 0, done: false });
  for (let now = 0; now < 5000; now += 34) q.sample(now, false);
  assert.ok(LEVELS.indexOf(q.level) > 0);
});
