import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { newGame } from '../src/logic/economy.js';
import { sanitizeState } from '../src/game/save.js';
import {
  isDealEligibleForState, isHighStakesDeal, pickNightDeal,
} from '../src/logic/deals-reviews.js';
import {
  sanitizeBanterState, findEligibleBanters, pickGhostBanter, recordBanterSeen,
  getGuestArcStep, advanceGuestArcStep,
  normalizeEpilogueConfig, endingKeyFor, createEpilogueState,
  currentEpilogueSlide, isLastEpilogueSlide, nextEpilogueSlide, prevEpilogueSlide, closeEpilogueState,
} from '../src/logic/narrative-extras.js';

const loadJson = (p) => JSON.parse(fs.readFileSync(new URL(`../${p}`, import.meta.url), 'utf8'));
const cfg = loadJson('data/balance.json');
cfg.roomFurniture = loadJson('data/room_furniture.json');
cfg.ghostGear = loadJson('data/ghost_gear.json');
cfg.guestQuirks = loadJson('data/guest_quirks.json');
cfg.managerRoom = loadJson('data/manager_room.json');
cfg.managerSkills = loadJson('data/manager_skills.json');

const dealsCfg = loadJson('data/phase1_deals_th.json');
const banterCfg = loadJson('data/ghost_banter_th.json');
const arcsCfg = loadJson('data/guest_arcs_th.json');
const epilogueRaw = loadJson('data/ending_epilogue_th.json');

// ===== 1. PERIOD 3-5 DEVIL DEALS =====
test('Period 3-5 deals respect minSeal/maxSeal and isHighStakesDeal flags chapter >= 4', () => {
  const sEarly = { ...newGame(cfg), night: 4, seals: 0 };
  const sMid = { ...newGame(cfg), night: 10, seals: 2 };
  const sLate = { ...newGame(cfg), night: 20, seals: 4 };

  const p3Deal = dealsCfg.deals.find((d) => d.id === 'deal_mirror_gala');
  const p4Deal = dealsCfg.deals.find((d) => d.id === 'deal_basement_quake');
  const p5Deal = dealsCfg.deals.find((d) => d.id === 'deal_hell_overdrive');
  const p1Deal = dealsCfg.deals.find((d) => d.id === 'deal_midnight_rush');

  assert.equal(isDealEligibleForState(p1Deal, sEarly), true);
  assert.equal(isDealEligibleForState(p3Deal, sEarly), false);
  assert.equal(isDealEligibleForState(p3Deal, sMid), true);
  assert.equal(isDealEligibleForState(p4Deal, sMid), false);
  assert.equal(isDealEligibleForState(p5Deal, sLate), true);

  // maxSeal guard
  const cappedDeal = { id: 'test_capped', chapter: 1, minSeal: 0, maxSeal: 1 };
  assert.equal(isDealEligibleForState(cappedDeal, sEarly), true);
  assert.equal(isDealEligibleForState(cappedDeal, sMid), false);

  assert.equal(isHighStakesDeal(p1Deal), false);
  assert.equal(isHighStakesDeal(p3Deal), false);
  assert.equal(isHighStakesDeal(p4Deal), true);
  assert.equal(isHighStakesDeal(p5Deal), true);
});

test('pickNightDeal prioritizes Period 3-5 deals during late periods', () => {
  let lateCount = 0;
  for (let night = 20; night < 40; night += 2) {
    const s = { ...newGame(cfg), night, seals: 4, rooms: 12, dealState: { lastDealNight: night - 2, lastDealId: null } };
    const d = pickNightDeal(dealsCfg, s);
    assert.ok(d, `expected deal on night ${night}`);
    if ((d.chapter ?? 1) >= 3) lateCount++;
  }
  assert.ok(lateCount >= 6, `expected >= 6 late-period deals out of 10 picks, got ${lateCount}`);
});

// ===== 2. GHOST-TO-GHOST BANTER =====
test('Ghost Banter matches same_floor & lobby_rest, respects requiresHiredDevil and cooldownNights', () => {
  const s = newGame(cfg);
  s.night = 6;
  s.ghostRoster = [
    { uid: 'g1', type: 'ghost_maid', level: 1, trait: 'dark', stamina: 90, resting: false, floor: 1 },
    { uid: 'g2', type: 'ghost_cat', level: 1, trait: 'sound', stamina: 90, resting: false, floor: 1 },
    { uid: 'g3', type: 'ghost_basic', level: 1, trait: 'dark', stamina: 40, resting: true, floor: -1 },
  ];

  // Maid + Cat are active on floor 1 -> banter_maid_cat_1 is eligible
  const eligible1 = findEligibleBanters(banterCfg, s);
  assert.ok(eligible1.some((e) => e.banter.id === 'banter_maid_cat_1'));
  // Devil banter must NOT appear without hired ghost_devil
  assert.equal(eligible1.some((e) => e.banter.requiresHiredDevil), false);

  const picked = pickGhostBanter(banterCfg, s);
  assert.equal(picked?.banter?.id, 'banter_maid_cat_1');

  // Record seen on night 6 -> cooldown (2 nights) blocks night 7, allows night 8
  const afterSeen = recordBanterSeen(s, picked.banter.id, 6);
  assert.equal(pickGhostBanter(banterCfg, { ...afterSeen, night: 7 }), null);
  assert.ok(pickGhostBanter(banterCfg, { ...afterSeen, night: 8 }));

  // Hire ghost_devil and rest together with ghost_basic in lobby -> requiresHiredDevil banter unlocks
  const sDevil = {
    ...s,
    night: 10,
    ghostRoster: [
      { uid: 'g3', type: 'ghost_basic', level: 1, trait: 'dark', stamina: 40, resting: true, floor: -1 },
      { uid: 'g4', type: 'ghost_devil', level: 1, trait: 'mirror', stamina: 50, resting: true, floor: -1 },
    ],
  };
  const devilHits = findEligibleBanters(banterCfg, sDevil);
  assert.ok(devilHits.some((e) => e.banter.id === 'banter_devil_basic_1'));
});

test('sanitizeState safely handles legacy saves without banterState or storyStep', () => {
  const legacy = newGame(cfg);
  delete legacy.banterState;
  legacy.regularGuests = [
    { guestTier: 'guest_exorcist', variant: 1, visits: 3, lastNight: 12 },
  ];
  const clean = sanitizeState(cfg, legacy);
  assert.deepEqual(clean.banterState, { lastNight: 0, seenIds: [] });
  assert.equal(clean.regularGuests[0].storyStep, 0);

  // Corrupted banterState & storyStep values get clamped cleanly
  const bad = sanitizeBanterState({ lastNight: -5, seenIds: [123, '', 'b1', 'b1'] });
  assert.equal(bad.lastNight, 0);
  assert.deepEqual(bad.seenIds, ['b1']);
});

// ===== 3. 3-PART RETURNING REGULAR GUEST ARCS =====
test('Guest Arcs progress step 1 -> 2 -> 3 (finale) and fall back after completion', () => {
  let s = newGame(cfg);
  s.regularGuests = [
    { guestTier: 'guest_exorcist', variant: 0, visits: 2, lastNight: 5, storyStep: 0 },
  ];
  const entry = { roomIndex: 0, kind: 'regular', guestTier: 'guest_exorcist', variant: 0, isRegular: true, visits: 2 };

  // Non-regular guest does not trigger arc
  assert.equal(getGuestArcStep(arcsCfg, s, { ...entry, isRegular: false }), null);

  // Step 1/3
  const step1 = getGuestArcStep(arcsCfg, s, entry);
  assert.equal(step1?.stepNumber, 1);
  assert.equal(step1?.isFinale, false);
  assert.equal(step1?.stepDef?.id, 'arc_exorcist_1');

  s = advanceGuestArcStep(cfg, s, 'guest_exorcist', 0);
  const step2 = getGuestArcStep(arcsCfg, s, entry);
  assert.equal(step2?.stepNumber, 2);
  assert.equal(step2?.isFinale, false);
  assert.equal(step2?.stepDef?.id, 'arc_exorcist_2');

  s = advanceGuestArcStep(cfg, s, 'guest_exorcist', 0);
  const step3 = getGuestArcStep(arcsCfg, s, entry);
  assert.equal(step3?.stepNumber, 3);
  assert.equal(step3?.isFinale, true);
  assert.equal(step3?.stepDef?.id, 'arc_exorcist_3');

  // After Step 3, arc is complete -> returns null so normal dialogue takes over
  s = advanceGuestArcStep(cfg, s, 'guest_exorcist', 0);
  assert.equal(s.regularGuests[0].storyStep, 3);
  assert.equal(getGuestArcStep(arcsCfg, s, entry), null);
});

// ===== 4. 3-ENDING EPILOGUE STORYBOOK =====
test('Epilogue Storybook state machine walks 2 slides for all 3 endings with ngPlusTease', () => {
  const norm = normalizeEpilogueConfig(epilogueRaw);
  assert.equal(endingKeyFor('partners'), 'ending_partners');
  assert.equal(endingKeyFor('ending_tycoon'), 'ending_tycoon');

  for (const endId of ['partners', 'tycoon', 'hell_manager']) {
    let ep = createEpilogueState(norm, endId);
    assert.equal(ep.active, true);
    assert.equal(ep.slides.length, 2);
    assert.ok(ep.ngPlusTease.length > 0);
    assert.equal(isLastEpilogueSlide(ep), false);
    assert.ok(currentEpilogueSlide(ep)?.sceneKey?.startsWith('epilogue_'));

    ep = nextEpilogueSlide(ep);
    assert.equal(ep.active, true);
    assert.equal(ep.index, 1);
    assert.equal(isLastEpilogueSlide(ep), true);

    ep = prevEpilogueSlide(ep);
    assert.equal(ep.index, 0);

    ep = nextEpilogueSlide(ep);
    ep = nextEpilogueSlide(ep);
    assert.equal(ep.active, false);
    assert.equal(ep.completed, true);

    const closed = closeEpilogueState(createEpilogueState(norm, endId));
    assert.equal(closed.active, false);
  }
});
