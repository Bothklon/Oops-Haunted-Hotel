import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createGuestRoutine, guestHabits, ROUTINE_DEFAULTS, SEAT_X, BED_X, RUN_X } from '../src/logic/guest-routine.js';

const cfg = JSON.parse(readFileSync(new URL('../data/balance.json', import.meta.url)));
const o = cfg.guestRoutine, NIGHT = cfg.nightSeconds, DT = 1 / 30;
const run = (g, from, to, each) => { for (let s = from; s < to; s += DT) { g.step(DT, s / NIGHT); each?.(g, s); } return g; };

test('guest settings in balance.json use only known names', () => {
  assert.deepEqual(Object.keys(o).sort(), Object.keys(ROUTINE_DEFAULTS).sort());
});

test('a quiet night: every guest stands, sleeps, and is up again by morning', () => {
  for (let seed = 0; seed < 20; seed++) {
    const g = createGuestRoutine(seed, o), seen = new Set();
    run(g, 0, NIGHT, (s) => {
      seen.add(s.state);
      assert.ok(s.x >= BED_X - 1e-6 && s.x <= RUN_X[1] + 1e-6 && s.lying >= 0 && s.lying <= 1);
      if (s.state === 'asleep') assert.equal(s.lying, 1);
    });
    assert.deepEqual([...seen], ['awake', 'tobed', 'asleep', 'getup', 'awake'].filter((x, i, a) => a.indexOf(x) === i));
    assert.equal(g.state, 'awake'); assert.equal(g.lying, 0); assert.ok(Math.abs(g.x - SEAT_X) < 0.02);
  }
});

test('neighbours do not go to bed together and one in five stays up late', () => {
  const beds = Array.from({ length: 20 }, (_, i) => guestHabits(i, o).bedtime);
  assert.equal(beds.filter((b) => b === o.nightOwlBedtime).length, 4);
  assert.ok(new Set(beds.map((b) => b.toFixed(2))).size > 8);
});

test('scared asleep: out of bed at once, leaps, runs, pants, then sleeps again', () => {
  const g = createGuestRoutine(1, o);
  run(g, 0, 30); assert.equal(g.state, 'asleep');
  g.scare();
  assert.equal(g.lying, 0); assert.equal(g.x, BED_X);
  const order = ['scare'];
  run(g, 30, 45, (s) => { if (s.state !== order.at(-1)) order.push(s.state); });
  assert.deepEqual(order, ['scare', 'run', 'pant', 'awake', 'tobed', 'asleep']);
});

test('scares on top of each other, in any state, always end calm', () => {
  for (let k = 0; k < 60; k++) {
    const g = createGuestRoutine(k, o);
    run(g, 0, 50, (s, sec) => { if (Math.floor(sec * 7 + k) % 23 === 0) g.scare(); assert.ok(Number.isFinite(s.x)); });
    run(g, 50, 72);
    assert.equal(g.state, 'awake');
  }
});

test('a guest who checks in again starts awake and standing', () => {
  const g = createGuestRoutine(1, o);
  run(g, 0, 30); g.leave();
  assert.deepEqual([g.state, g.lying, g.x], ['awake', 0, SEAT_X]);
});
