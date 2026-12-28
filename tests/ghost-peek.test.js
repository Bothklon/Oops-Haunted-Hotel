import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createPeekDirector, canUseSpot, peekPose, PEEK_DEFAULTS } from '../src/logic/ghost-peek.js';

const cfg = JSON.parse(readFileSync(new URL('../data/balance.json', import.meta.url)));
const seeded = (n = 7) => () => ((n = (n * 16807) % 2147483647) / 2147483647);
const spots = [
  ...['dormer', 'chimney', 'dormer', 'chimney'].map((kind, i) => ({ id: `roof${i}`, kind, x: 0, y: 0 })),
  { id: 'counter', kind: 'counter', x: 0, y: 0 }, { id: 'sofa', kind: 'sofa', x: 0, y: 0 },
  ...[0, 1, 2, 3, 4, 5].map((i) => ({ id: `room${i}`, kind: 'ceiling', floor: i >> 2, x: 0, y: 0 })),
  { id: 'dark9', kind: 'eyes', x: 0, y: 0 }, { id: 'dark10', kind: 'eyes', x: 0, y: 0 },
];
const ghost = (uid, floor = -1, resting = false, key = '0') => ({ uid, floor, resting, key });
const make = (ghosts, options) => { const d = createPeekDirector(options, seeded()); d.sync(ghosts, spots); return d; };
const run = (d, seconds, each, view) => { for (let i = 0; i < seconds * 20; i++) { d.step(0.05, view); each?.(d.list()); } };

test('peek settings in balance.json use only known names', () => {
  assert.deepEqual(Object.keys(cfg.ghostPeek).sort(), Object.keys(PEEK_DEFAULTS).sort());
});

test('18 ghosts: never more than the cap, one per spot, right spots, and everyone gets a turn', () => {
  const ghosts = Array.from({ length: 18 }, (_, i) => ghost(`g${i}`, i < 4 ? i % 2 : -1, i === 17));
  const d = make(ghosts, cfg.ghostPeek), seen = new Set(), used = new Set();
  run(d, 180, (list) => {
    const g = list.filter((a) => a.uid);
    assert.ok(g.length <= 3);
    assert.ok(g.filter((a) => a.spot.id.startsWith('roof')).length <= 2);
    assert.equal(new Set(list.map((a) => a.spot.id)).size, list.length);
    assert.equal(new Set(g.map((a) => a.uid)).size, g.length);
    for (const a of g) { assert.ok(canUseSpot(ghosts.find((x) => x.uid === a.uid), a.spot)); seen.add(a.uid); }
    for (const a of list) used.add(a.spot.kind);
  });
  assert.equal(seen.size, 18);
  assert.deepEqual([...used].sort(), ['ceiling', 'chimney', 'counter', 'dormer', 'eyes', 'sofa']);
});

test('a ghost does not come back at the same place twice in a row when it has a choice', () => {
  const d = make([ghost('a')]); let last = null, active = false;
  run(d, 120, (list) => {
    const a = list.find((x) => x.uid);
    if (a && !active) { assert.notEqual(a.spot.id, last); last = a.spot.id; }
    active = Boolean(a);
  });
  assert.ok(last);
});

test('nothing starts off screen', () => {
  const d = make([ghost('a'), ghost('b', 0)]);
  run(d, 60, (list) => assert.equal(list.length, 0), () => false);
});

test('a scare moves the ghost at once and clears the room for it', () => {
  const d = make([ghost('a'), ghost('b', 0)]);
  run(d, 3);
  assert.ok(d.scare('a', 'room1'));
  assert.deepEqual(d.list().filter((x) => x.uid === 'a').map((x) => x.spot.id), ['room1']);
  assert.ok(d.scare('b', 'room1'));
  assert.deepEqual(d.list().filter((x) => x.spot.id === 'room1').map((x) => x.uid), ['b']);
  assert.equal(d.scare('ghost-that-left', 'room1'), false);
  assert.equal(d.scare('a', 'room99'), false);
  run(d, 1.3);
  assert.ok(!d.list().some((x) => x.scare));
});

test('a rebuild keeps valid peeks and drops the rest', () => {
  const d = make([ghost('a')]);
  while (!d.list().some((x) => x.uid === 'a')) d.step(0.05);
  const age = d.list().find((x) => x.uid === 'a').age;
  d.sync([ghost('a')], spots);
  assert.equal(d.list().find((x) => x.uid === 'a').age, age);
  d.sync([ghost('a', 1)], spots); // sent to a floor
  assert.ok(!d.list().some((x) => x.uid === 'a'));
  d.sync([], []);
  assert.equal(d.list().length, 0);
});

test('a ghost with new clothes is first in line', () => {
  const all = Array.from({ length: 10 }, (_, i) => ghost(`g${i}`));
  const d = make(all);
  run(d, 60);
  while (d.list().some((x) => x.uid === 'g7' || !x.uid) || d.list().length >= 3) d.step(0.05);
  d.sync(all.map((g) => (g.uid === 'g7' ? { ...g, key: 'hat' } : g)), spots);
  run(d, 2);
  assert.ok(d.list().some((x) => x.uid === 'g7'));
});

test('a held ghost stays long enough to finish the tap', () => {
  const d = make([ghost('a')]);
  while (!d.list().some((x) => x.uid === 'a')) d.step(0.05);
  const a = d.list().find((x) => x.uid === 'a');
  while (a.age < a.show - 0.1) d.step(0.05);
  d.hold('a');
  run(d, 1.4);
  assert.ok(d.list().includes(a));
});

test('pose starts and ends hidden, and stays finite', () => {
  for (const o of [{}, { scare: true }]) {
    assert.ok(peekPose(0, 4, o).up < 0.01);
    assert.ok(peekPose(4, 4, o).up < 0.01);
    assert.ok(Math.abs(peekPose(2, 4, o).up - 1) < 1e-9);
  }
  assert.equal(peekPose(0, 4, { reduced: true }).alpha, 0);
  assert.equal(peekPose(2, 4, { reduced: true }).alpha, 1);
});
