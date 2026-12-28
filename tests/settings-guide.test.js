import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  PREF_REDUCE_MOTION_KEY,
  GUIDE_DONE_KEY,
  GUIDE_HINTS_KEY,
  loadReduceMotionPref,
  saveReduceMotionPref,
  loadTimeSpeedPref,
  saveTimeSpeedPref,
  nextTimeSpeed,
  normalizeGuideSteps,
  shouldAutoStartGuide,
  markGuideDone,
  createGuideState,
  currentGuideStep,
  advanceGuide,
  skipGuide,
  restartGuide,
  onGuideEvent,
  performFullSaveReset,
  hasSeenHint,
  markHintSeen,
  getContextHint,
} from '../src/logic/settings-guide.js';
import { createStorage } from '../engine/storage.js';

const guideJson = JSON.parse(readFileSync(new URL('../data/guide_th.json', import.meta.url), 'utf8'));

function makeMemStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
    _map: map,
  };
}

test('guide_th.json defines 7 valid hands-on spotlight steps with selectors and triggers', () => {
  const steps = normalizeGuideSteps(guideJson);
  assert.equal(steps.length, 7);
  assert.deepEqual(
    steps.map((s) => s.id),
    ['open_counter', 'checkin_guest', 'close_counter', 'open_ghost', 'interact_ghost', 'close_ghost', 'open_ledger'],
  );
  for (const s of steps) {
    assert.ok(s.selector.startsWith('#'));
    assert.ok(s.waitFor.includes(':'));
    assert.ok(s.title.length > 0);
    assert.ok(s.body.length > 0);
  }
});

test('reduce-motion preference falls back to OS setting and persists explicit user choice', () => {
  const mem = makeMemStorage();
  assert.equal(loadReduceMotionPref(mem, false), false);
  assert.equal(loadReduceMotionPref(mem, true), true);

  saveReduceMotionPref(mem, true);
  assert.equal(mem.getItem(PREF_REDUCE_MOTION_KEY), '1');
  assert.equal(loadReduceMotionPref(mem, false), true);

  saveReduceMotionPref(mem, false);
  assert.equal(mem.getItem(PREF_REDUCE_MOTION_KEY), '0');
  assert.equal(loadReduceMotionPref(mem, true), false);
});

test('hands-on tutorial advances only on matching events and skips empty-queue check-in safely', () => {
  const mem = makeMemStorage();
  assert.equal(shouldAutoStartGuide({ night: 0, meta: { cycle: 0 } }, mem), true);
  assert.equal(shouldAutoStartGuide({ night: 1, meta: { cycle: 0 } }, mem), false);
  assert.equal(shouldAutoStartGuide({ night: 0, meta: { cycle: 1 } }, mem), false);

  const steps = normalizeGuideSteps(guideJson);
  let g = createGuideState(steps, true);
  assert.equal(currentGuideStep(g)?.id, 'open_counter');

  // Unrelated event does not advance.
  g = onGuideEvent(g, 'overlay:none');
  assert.equal(currentGuideStep(g)?.id, 'open_counter');

  // Full 7-step hands-on flow with guests in queue.
  g = onGuideEvent(g, 'overlay:counter', { queueLength: 2 });
  assert.equal(currentGuideStep(g)?.id, 'checkin_guest');
  g = onGuideEvent(g, 'action:counter_choice', { queueLength: 1 });
  assert.equal(currentGuideStep(g)?.id, 'close_counter');
  g = onGuideEvent(g, 'overlay:none');
  assert.equal(currentGuideStep(g)?.id, 'open_ghost');
  g = onGuideEvent(g, 'overlay:ghost');
  assert.equal(currentGuideStep(g)?.id, 'interact_ghost');
  g = onGuideEvent(g, 'action:ghost_choice');
  assert.equal(currentGuideStep(g)?.id, 'close_ghost');
  g = onGuideEvent(g, 'overlay:none');
  assert.equal(currentGuideStep(g)?.id, 'open_ledger');
  g = onGuideEvent(g, 'overlay:ledger');
  assert.equal(g.active, false);
  assert.equal(g.completed, true);
  assert.equal(currentGuideStep(g), null);

  // Replaying when counterQueue is empty skips checkin_guest cleanly to close_counter.
  let gEmpty = restartGuide(g);
  gEmpty = onGuideEvent(gEmpty, 'overlay:counter', { queueLength: 0 });
  assert.equal(currentGuideStep(gEmpty)?.id, 'close_counter');

  // Skip works cleanly at any point.
  gEmpty = skipGuide(gEmpty);
  assert.equal(gEmpty.active, false);
  assert.equal(gEmpty.completed, true);

  markGuideDone(mem);
  assert.equal(shouldAutoStartGuide({ night: 0, meta: { cycle: 0 } }, mem), false);
});

test('performFullSaveReset clears main save and guide flag while preserving audio/motion prefs', () => {
  const mem = makeMemStorage();
  const storage = createStorage({
    backend: mem,
    gameId: 'oops-haunted-hotel',
    version: 6,
    sanitize: (d) => d,
  });
  storage.save({ night: 12, wallet: { money: 5000, fear: 3000 } });
  markGuideDone(mem);
  markHintSeen(mem, 'first_office_open');
  saveReduceMotionPref(mem, true);
  mem.setItem('oopsHotel.sfx.volume', '0.6');

  performFullSaveReset({ storage, backend: mem });
  assert.equal(storage.load(), null);
  assert.equal(mem.getItem(GUIDE_DONE_KEY), null);
  assert.equal(mem.getItem(GUIDE_HINTS_KEY), null);
  assert.equal(hasSeenHint(mem, 'first_office_open'), false);
  assert.equal(loadReduceMotionPref(mem, false), true);
  assert.equal(mem.getItem('oopsHotel.sfx.volume'), '0.6');
});

test('one-time contextual hints fire once per id and support JSON overrides', () => {
  const mem = makeMemStorage();
  assert.equal(hasSeenHint(mem, 'first_office_open'), false);
  assert.equal(markHintSeen(mem, 'first_office_open'), true);
  assert.equal(hasSeenHint(mem, 'first_office_open'), true);
  assert.equal(markHintSeen(mem, 'first_office_open'), false);

  assert.ok(getContextHint(guideJson, 'first_office_open').length > 0);
  assert.ok(getContextHint(guideJson, 'first_late_bounty').length > 0);
  assert.equal(
    getContextHint({ contextHints: { first_office_open: 'ข้อความใหม่จาก JSON' } }, 'first_office_open'),
    'ข้อความใหม่จาก JSON',
  );
});

test('time speed cycles x1 -> x2 -> x4 -> x1, persists, and ignores values that are not on the list', () => {
  const speeds = JSON.parse(readFileSync(new URL('../data/balance.json', import.meta.url), 'utf8')).timeSpeeds;
  assert.deepEqual(speeds, [1, 2, 4]);
  assert.equal(nextTimeSpeed(speeds, 1), 2);
  assert.equal(nextTimeSpeed(speeds, 2), 4);
  assert.equal(nextTimeSpeed(speeds, 4), 1);

  const mem = makeMemStorage();
  assert.equal(loadTimeSpeedPref(mem, speeds), 1);
  saveTimeSpeedPref(mem, 4);
  assert.equal(loadTimeSpeedPref(mem, speeds), 4);
  for (const bad of ['99', 'abc', '-2', '']) {
    mem.setItem('oopsHotel.pref.timeSpeed', bad);
    assert.equal(loadTimeSpeedPref(mem, speeds), 1);
  }
  assert.equal(loadTimeSpeedPref(null, undefined), 1);
});
