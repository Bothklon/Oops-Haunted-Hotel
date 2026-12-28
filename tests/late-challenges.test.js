import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { newGame, startNewGamePlus } from '../src/logic/economy.js';
import { sanitizeState } from '../src/game/save.js';
import { createSfx } from '../src/audio/sfx.js';
import {
  normalizeLateChallengesConfig,
  pickNextLateChallenge,
  evaluateChallengeCondition,
  computeChallengeReward,
  processNightLateChallenges,
  sanitizeLateChallengeState,
} from '../src/logic/late-challenges.js';

const ROOT = path.resolve(import.meta.dirname, '..');
const cfg = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/balance.json'), 'utf8'));
const rawLateJson = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/late_challenges_th.json'), 'utf8'));

test('data/late_challenges_th.json normalizes all 6 bounties, warnings, and valid sfx/tier refs', () => {
  const lateCfg = normalizeLateChallengesConfig(rawLateJson);
  const sfxCues = new Set(createSfx().listCues());

  assert.equal(lateCfg.challenges.length, 6);
  assert.equal(lateCfg.bountyMinSeal, 2);
  assert.equal(lateCfg.cooldownNights, 5);
  assert.ok(lateCfg.warnings.fearTrailing.shortLabel.includes('ความกลัว'));
  assert.ok(lateCfg.warnings.moneyTrailing.shortLabel.includes('เงิน'));

  for (const ch of lateCfg.challenges) {
    if (ch.juice?.sfx) assert.ok(sfxCues.has(ch.juice.sfx), `unknown sfx: ${ch.juice.sfx}`);
    if (Array.isArray(ch.condition?.tiers)) {
      for (const tier of ch.condition.tiers) {
        assert.ok(Object.hasOwn(cfg.guests, tier), `unknown guest tier: ${tier}`);
      }
    }
  }
});

test('late challenges activate only from Period 3 (seals >= 2) and respect cooldown', () => {
  const lateCfg = normalizeLateChallengesConfig(null);
  const sEarly = { ...newGame(cfg), seals: 1, night: 10 };
  assert.equal(pickNextLateChallenge(lateCfg, sEarly), null);

  const sP3 = { ...newGame(cfg), seals: 2, night: 12 };
  const picked = pickNextLateChallenge(lateCfg, sP3);
  assert.ok(picked && picked.id, 'expected a Period 3 challenge');

  const sOnCooldown = {
    ...sP3,
    lateChallengeState: { ...sP3.lateChallengeState, cooldownUntilNight: 18 },
  };
  assert.equal(pickNextLateChallenge(lateCfg, sOnCooldown), null);
});

test('evaluateChallengeCondition accurately checks all 5 late-game condition types', () => {
  const prevState = {
    rooms: 8,
    roomStays: [
      { guestTier: 'guest_vip' },
      { guestTier: 'guest_heir' },
      { guestTier: 'guest_exorcist' },
    ],
  };
  const nightRes = {
    money: 20000,
    fear: 18000,
    scares: [
      { room: 0, ghostType: 'ghost_basic', matched: true, skillTriggered: true },
      { room: 1, ghostType: 'ghost_cat', matched: true, skillTriggered: false },
      { room: 2, ghostType: 'ghost_mirror', matched: true, skillTriggered: true },
      { room: 3, ghostType: 'ghost_devil', matched: false, skillTriggered: true },
    ],
  };

  assert.equal(
    evaluateChallengeCondition({ type: 'scare_tiers_in_night', tiers: ['guest_vip', 'guest_heir'], count: 2 }, prevState, nightRes).completed,
    true,
  );
  assert.equal(
    evaluateChallengeCondition({ type: 'scare_tiers_in_night', tiers: ['guest_exorcist'], count: 1, requireMatch: true }, prevState, nightRes).completed,
    true,
  );
  assert.equal(
    evaluateChallengeCondition({ type: 'phobia_matches_in_night', count: 3 }, prevState, nightRes).completed,
    true,
  );
  assert.equal(
    evaluateChallengeCondition({ type: 'skill_procs_in_night', count: 3 }, prevState, nightRes).completed,
    true,
  );
  assert.equal(
    evaluateChallengeCondition({ type: 'combo_ghost_types', count: 3 }, prevState, nightRes).completed,
    true,
  );
  assert.equal(
    evaluateChallengeCondition({ type: 'scare_all_rooms', minRooms: 8 }, prevState, nightRes).completed,
    false,
  );
});

test('challenge completion caps rewards, restores stamina safely, and starts cooldown', () => {
  const lateCfg = normalizeLateChallengesConfig(rawLateJson);
  const reward = computeChallengeReward(
    { reward: { trailingNightMult: 9.9, restoreAllStamina: 120 } },
    { money: 10000, fear: 8000 },
    'fear',
  );
  assert.equal(reward.moneyBonus, 0);
  assert.equal(reward.fearBonus, 16000); // capped at 2.0x trailing fear
  assert.equal(reward.staminaGain, 50);  // capped at +50 stamina

  const base = newGame(cfg);
  const prevState = {
    ...base,
    seals: 3,
    night: 20,
    lifetime: { money: 200000, fear: 50000 },
    ghostRoster: base.ghostRoster.map((g) => ({ ...g, stamina: 50 })),
    lateChallengeState: { ...base.lateChallengeState, activeId: 'bounty_p3_combo_trio', assignedNight: 19 },
  };
  const nextState = { ...prevState, night: 21 };
  const prevNightRes = {
    money: 20000,
    fear: 16000,
    scares: [
      { room: 0, ghostType: 'ghost_basic', matched: true, skillTriggered: false },
      { room: 1, ghostType: 'ghost_cat', matched: true, skillTriggered: false },
      { room: 2, ghostType: 'ghost_mirror', matched: false, skillTriggered: false },
    ],
  };

  const out = processNightLateChallenges(cfg, lateCfg, prevState, nextState, prevNightRes);
  assert.ok(out.completedChallenge, 'expected challenge completion');
  assert.equal(out.completedChallenge.challenge.id, 'bounty_p3_combo_trio');
  assert.equal(out.state.lateChallengeState.activeId, null);
  assert.equal(out.state.lateChallengeState.cooldownUntilNight, 26); // 21 + 5
  assert.ok(out.state.lateChallengeState.completedIds.includes('bounty_p3_combo_trio'));
  assert.equal(out.state.ghostRoster[0].stamina, 80); // 50 + 30
  assert.ok(out.state.wallet.fear > nextState.wallet.fear);
});

test('imbalance warning triggers after 3 nights >= 25% gap, respects 5-night cooldown, and clears < 15%', () => {
  const lateCfg = normalizeLateChallengesConfig(null);
  const goal = cfg.seals[1];
  let s = {
    ...newGame(cfg),
    seals: 1,
    night: 5,
    lifetime: { money: Math.round(goal.money * 0.8), fear: Math.round(goal.fear * 0.2) },
  };
  const emptyRes = { money: 1000, fear: 500, scares: [] };

  // Night 1 & 2 of imbalance: streak builds, warning not active yet
  let r1 = processNightLateChallenges(cfg, lateCfg, s, { ...s, night: 6 }, emptyRes);
  assert.equal(r1.imbalance.active, false);
  let r2 = processNightLateChallenges(cfg, lateCfg, r1.state, { ...r1.state, night: 7 }, emptyRes);
  assert.equal(r2.imbalance.active, false);

  // Night 3 of imbalance: triggers warning
  let r3 = processNightLateChallenges(cfg, lateCfg, r2.state, { ...r2.state, night: 8 }, emptyRes);
  assert.equal(r3.imbalance.active, true);
  assert.equal(r3.imbalance.justTriggered, true);
  assert.equal(r3.imbalance.trailing, 'fear');

  // Night 4 still imbalanced: stays active but does NOT re-trigger toast during 5-night cooldown
  let r4 = processNightLateChallenges(cfg, lateCfg, r3.state, { ...r3.state, night: 9 }, emptyRes);
  assert.equal(r4.imbalance.active, true);
  assert.equal(r4.imbalance.justTriggered, false);

  // Balanced (< 15% gap): clears automatically
  const balancedNext = {
    ...r4.state,
    night: 10,
    lifetime: { money: Math.round(goal.money * 0.8), fear: Math.round(goal.fear * 0.72) },
  };
  let r5 = processNightLateChallenges(cfg, lateCfg, r4.state, balancedNext, emptyRes);
  assert.equal(r5.imbalance.active, false);
  assert.equal(r5.state.lateChallengeState.imbalanceStreak, 0);
});

test('save sanitizer cleans hostile lateChallengeState and NG+ resets it cleanly', () => {
  const dirty = sanitizeLateChallengeState({
    activeId: 123,
    cooldownUntilNight: NaN,
    completedIds: ['ok_id', null, 42, 'ok_id'],
    imbalanceStreak: 999,
    imbalanceSide: 'invalid',
    warnActive: true,
  });
  assert.equal(dirty.activeId, null);
  assert.equal(dirty.cooldownUntilNight, 0);
  assert.deepEqual(dirty.completedIds, ['ok_id']);
  assert.equal(dirty.imbalanceStreak, 99);
  assert.equal(dirty.imbalanceSide, null);
  assert.equal(dirty.warnActive, false);

  const legacy = newGame(cfg);
  delete legacy.lateChallengeState;
  const cleaned = sanitizeState(cfg, legacy);
  assert.equal(cleaned.lateChallengeState.activeId, null);

  const finalGoal = cfg.seals[cfg.seals.length - 1];
  const finished = {
    ...cleaned,
    seals: cfg.seals.length,
    lifetime: { money: finalGoal.money, fear: finalGoal.fear },
    lateChallengeState: {
      ...cleaned.lateChallengeState,
      activeId: 'bounty_p5_full_house',
      completedIds: ['bounty_p3_vip_shock'],
      imbalanceStreak: 4,
      imbalanceSide: 'fear',
      warnActive: true,
    },
  };
  const ng = startNewGamePlus(cfg, finished);
  assert.equal(ng.lateChallengeState.activeId, null);
  assert.deepEqual(ng.lateChallengeState.completedIds, []);
  assert.equal(ng.lateChallengeState.warnActive, false);
});
