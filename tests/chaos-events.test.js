import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { newGame, nightResult, runNight, startNewGamePlus } from '../src/logic/economy.js';
import {
  normalizeChaosCatalog, pickDayChaosEvent, pickNightChaosEvent,
  canAffordChaosChoice, applyChaosChoice, sanitizeChaosState,
} from '../src/logic/chaos-events.js';
import { sanitizeState } from '../src/game/save.js';

const load = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url), 'utf8'));
const cfg = load('../data/balance.json');
const chaosCfg = load('../data/chaos_events_th.json');

test('chaos_events_th.json normalizes valid day and night events', () => {
  const { day, night } = normalizeChaosCatalog(chaosCfg);
  assert.ok(day.length >= 3, 'has day events');
  assert.ok(night.length >= 3, 'has night events');
  for (const ev of [...day, ...night]) {
    assert.ok(ev.id && ev.title && ev.text && Array.isArray(ev.choices) && ev.choices.length >= 2);
  }
  // Also supports { day: [...], night: [...] } format
  const alt = normalizeChaosCatalog({ day: [{ id: 'd1' }], night: [{ id: 'n1' }] });
  assert.equal(alt.day.length, 1);
  assert.equal(alt.night.length, 1);
});

test('day chaos event skips when devil deal is pending and respects cooldown', () => {
  const s = newGame(cfg);
  s.night = 2;
  assert.equal(pickDayChaosEvent(chaosCfg, s, { hasDealPending: true }), null);

  const picked = pickDayChaosEvent(chaosCfg, s, { hasDealPending: false });
  assert.ok(picked && picked.timeOfDay === 'day');

  // Apply free choice -> records cooldown so night 3 skips, night 4 eligible again
  const freeIdx = picked.choices.findIndex((c) => !(c.cost?.money > 0 || c.cost?.fear > 0));
  const res = applyChaosChoice(cfg, s, picked, freeIdx >= 0 ? freeIdx : 0);
  assert.equal(res.applied, true);
  assert.equal(pickDayChaosEvent(chaosCfg, { ...res.state, night: 3 }), null);
  const nextPicked = pickDayChaosEvent(chaosCfg, { ...res.state, night: 4 });
  assert.ok(nextPicked);
  assert.notEqual(nextPicked.id, picked.id, 'avoids immediate repeat');
});

test('night chaos event applies timed buffs, additive stamina restore, and review bonus', () => {
  const s = newGame(cfg);
  s.night = 2;
  s.wallet.money = 1000;
  s.ghostRoster[0].stamina = 30;

  const baseRes = nightResult(cfg, s);
  const nightEv = pickNightChaosEvent(chaosCfg, s);
  assert.ok(nightEv && nightEv.timeOfDay === 'night');

  // Test additive restoreAllStamina + fearMult via synthetic Narrative-style event
  const strikeEv = {
    id: 'evt_test_strike',
    timeOfDay: 'day',
    title: 'ทดสอบประท้วง',
    choices: [
      {
        label: 'เลี้ยงกาแฟ',
        cost: { money: 400 },
        effect: { restoreAllStamina: 50, fearMult: 1.2, nights: 1 },
      },
      {
        label: 'ขอติดไว้ก่อน',
        cost: {},
        effect: { staminaCostMult: 1.25, reviewBonusPct: 0.08, nights: 1 },
      },
    ],
  };

  assert.equal(canAffordChaosChoice(s, strikeEv.choices[0]), true);
  const r1 = applyChaosChoice(cfg, s, strikeEv, 0);
  assert.equal(r1.applied, true);
  assert.equal(r1.state.wallet.money, 600);
  assert.equal(r1.state.ghostRoster[0].stamina, 80, 'additive stamina restore +50');
  assert.ok(nightResult(cfg, r1.state).fear > baseRes.fear, 'fearMult buff boosts night fear');

  const r2 = applyChaosChoice(cfg, s, strikeEv, 1);
  assert.equal(r2.state.dealState.nextNightReviewBonus, 0.08, 'reviewBonusPct applied');
  assert.ok(nightResult(cfg, r2.state).money > baseRes.money, 'reviewBonusPct boosts next night money');

  // Unaffordable choice is blocked
  const broke = { ...s, wallet: { money: 10, fear: 0 } };
  assert.equal(canAffordChaosChoice(broke, strikeEv.choices[0]), false);
  assert.equal(applyChaosChoice(cfg, broke, strikeEv, 0).applied, false);
});

test('save sanitizer cleans hostile chaosState and NG+ resets cooldowns cleanly', () => {
  const s = newGame(cfg);
  s.lifetime = { money: 6e6, fear: 6e6 };
  s.seals = 5;
  s.chaosState = { lastDayNight: NaN, lastNightEventNight: -999, lastDayId: 123, lastNightId: 'ok_id' };

  const clean = sanitizeState(cfg, s);
  assert.deepEqual(clean.chaosState, {
    lastDayNight: 0,
    lastNightEventNight: -1,
    lastDayId: null,
    lastNightId: 'ok_id',
  });
  assert.deepEqual(sanitizeChaosState(null), {
    lastDayNight: 0,
    lastNightEventNight: -1,
    lastDayId: null,
    lastNightId: null,
  });

  const ngp = startNewGamePlus(cfg, clean);
  assert.equal(ngp.chaosState.lastNightId, null);

  // Buffs from chaos events expire cleanly after runNight
  const withBuff = applyChaosChoice(cfg, clean, normalizeChaosCatalog(chaosCfg).night[0], 0).state;
  const afterNight = runNight(cfg, withBuff);
  assert.ok(Array.isArray(afterNight.dealState.activeBuffs));
});
