import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  newGame, nightResult, runNight, applyCounterChoice,
  isGuestUnlocked, baseGuestTier, startNewGamePlus, activeEventDef,
} from '../src/logic/economy.js';
import {
  getQuirkDef, rollGuestQuirk, evaluateSpecialRequest,
  updateRegularGuests, formatRequestLabel,
} from '../src/logic/guest-quirks.js';
import {
  pickNightReview, recordNightReview, reviewStarBonusPct,
} from '../src/logic/deals-reviews.js';
import { sanitizeState } from '../src/game/save.js';

const load = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url), 'utf8'));
const cfg = load('../data/balance.json');
cfg.roomFurniture = load('../data/room_furniture.json');
cfg.guestQuirks = load('../data/guest_quirks.json');
const eventsCfg = load('../data/events.json');
const dealsCfg = load('../data/phase1_deals_th.json');

test('guest_quirks.json has 5 quirks and events.json has 5 night events', () => {
  assert.equal(cfg.guestQuirks.quirks.length, 5);
  assert.equal(cfg.guestQuirks.requests.length, 4);
  assert.equal(eventsCfg.events.length, 5);
  for (const q of cfg.guestQuirks.quirks) {
    assert.ok(q.id && q.label && q.shortHint);
  }
  for (const ev of eventsCfg.events) {
    assert.ok(ev.id && ev.label && ev.warnText && ev.startNight >= 1 && ev.intervalNights >= 1);
  }
});

test('Guest Quirks modify rent, fear, tips, and stay duration cleanly', () => {
  const base = newGame(cfg);
  base.roomStays[0] = { stayLeft: 3, rateMult: 1, fearMult: 1, guestTier: 'guest_normal', variant: 0 };
  base.roomStays[1] = { stayLeft: 3, rateMult: 1, fearMult: 1, guestTier: 'guest_normal', variant: 1 };
  const plainRes = nightResult(cfg, base);

  const deepSleeper = structuredClone(base);
  deepSleeper.roomStays[0].quirk = 'deep_sleeper';
  const dsRes = nightResult(cfg, deepSleeper);
  assert.ok(dsRes.money > plainRes.money, 'deep_sleeper pays higher rent');

  const bigTipper = structuredClone(base);
  bigTipper.roomStays[0].quirk = 'big_tipper';
  const btRes = nightResult(cfg, bigTipper);
  assert.ok(btRes.money > plainRes.money, 'big_tipper boosts viral tips on phobia match');

  const jumpy = structuredClone(base);
  jumpy.roomStays[0].quirk = 'jumpy';
  const jRes = nightResult(cfg, jumpy);
  assert.ok(jRes.fear > plainRes.fear, 'jumpy guest yields higher fear');

  // Check-in preserves quirk and adjusts stayNights by stayDelta
  const qState = structuredClone(base);
  qState.counterQueue = [{ roomIndex: 0, kind: 'regular', guestTier: 'guest_normal', variant: 0, quirk: 'jumpy' }];
  const afterJumpy = applyCounterChoice(cfg, qState, 0, { effect: { rateMult: 1, fearMult: 1, stayNights: 3 } });
  assert.equal(afterJumpy.roomStays[0].quirk, 'jumpy');
  assert.equal(afterJumpy.roomStays[0].stayLeft, 2, 'jumpy shortens stay by 1 night');

  assert.ok(getQuirkDef(cfg.guestQuirks, 'night_owl'));
  const rolled = rollGuestQuirk(cfg.guestQuirks, 0, 5, 'guest_normal');
  assert.ok(rolled === null || Boolean(getQuirkDef(cfg.guestQuirks, rolled)));
});

test('Night Events (thunderstorm, power_outage, full_moon, ghost_tour) apply effects and schedule cleanly', () => {
  const s = newGame(cfg);
  s.roomStays[0] = { stayLeft: 3, rateMult: 1, fearMult: 1, guestTier: 'guest_normal', variant: 0 };
  s.roomStays[1] = { stayLeft: 3, rateMult: 1, fearMult: 1, guestTier: 'guest_timid', variant: 1 };
  s.ghostRoster[0].trait = 'dark';

  const normalRes = nightResult(cfg, s, null);
  const blackout = eventsCfg.events.find((e) => e.id === 'power_outage');
  const blackoutRes = nightResult(cfg, s, blackout);
  assert.ok(blackoutRes.fear > normalRes.fear, 'power_outage boosts dark-phobia fear');

  const fullMoon = eventsCfg.events.find((e) => e.id === 'full_moon');
  const moonRes = nightResult(cfg, s, fullMoon);
  assert.ok(moonRes.money > normalRes.money, 'full_moon boosts room revenue');

  const ghostTour = eventsCfg.events.find((e) => e.id === 'ghost_tour');
  const tourRes = nightResult(cfg, s, ghostTour);
  assert.ok(tourRes.money > normalRes.money, 'ghost_tour boosts viral tip revenue');

  // Running through nights activates thunderstorm on night 3 without forcing holiday group check-in
  let cur = newGame(cfg);
  for (let n = 0; n < 3; n++) cur = runNight(cfg, cur, eventsCfg);
  const ev = activeEventDef(eventsCfg, cur);
  assert.equal(ev?.id, 'thunderstorm');
  assert.ok(cur.counterQueue.every((q) => q.kind !== 'holiday'), 'thunderstorm does not fake holiday group check-in');
});

test('Returning Regular Guests track visits and reward fulfilled Special Requests', () => {
  const s = newGame(cfg);
  s.rooms = 5;
  s.roomThemes = ['candle', 'classic', 'classic', 'classic', 'classic'];
  s.roomDecor = Array.from({ length: 5 }, () => ({
    wall: 'rwall_wood', bed: 'rbed_futon', lamp: 'rlamp_bulb', window: 'rwin_blinds', side: 'rside_stool', decor: 'rdecor_frame',
  }));
  s.roomDecor[1].bed = 'rbed_wood';
  s.roomDecor[1].lamp = 'rlamp_fabric';
  s.roomStays = [
    { stayLeft: 3, rateMult: 1, fearMult: 1, guestTier: 'guest_normal', variant: 0, isRegular: true, visits: 2, request: { kind: 'theme', target: 'candle' } },
    { stayLeft: 3, rateMult: 1, fearMult: 1, guestTier: 'guest_normal', variant: 1, isRegular: true, visits: 2, request: { kind: 'decorated_room' } },
    { stayLeft: 3, rateMult: 1, fearMult: 1, guestTier: 'guest_normal', variant: 2 },
    { stayLeft: 3, rateMult: 1, fearMult: 1, guestTier: 'guest_normal', variant: 3 },
    { stayLeft: 3, rateMult: 1, fearMult: 1, guestTier: 'guest_normal', variant: 0, isRegular: true, visits: 3, request: { kind: 'upper_floor' } },
  ];

  assert.equal(evaluateSpecialRequest(cfg, s, 0, s.roomStays[0]), true);
  assert.equal(evaluateSpecialRequest(cfg, s, 1, s.roomStays[1]), true);
  assert.equal(evaluateSpecialRequest(cfg, s, 4, s.roomStays[4]), true);
  assert.ok(formatRequestLabel(s.roomStays[0].request).includes('เทียน'));

  const withReq = nightResult(cfg, s);
  assert.equal(withReq.fulfilledRequests, 3);

  const withoutReq = structuredClone(s);
  for (const st of withoutReq.roomStays) delete st.request;
  const plain = nightResult(cfg, withoutReq);
  assert.ok(withReq.money > plain.money, 'fulfilled requests boost money');
  assert.ok(withReq.fear >= plain.fear, 'fulfilled requests boost fear');

  // updateRegularGuests records scared guests
  const updated = updateRegularGuests(cfg, [], s.roomStays, [{ room: 0, fear: 50, matched: true }], 4);
  assert.equal(updated.length, 1);
  assert.equal(updated[0].guestTier, 'guest_normal');
});

test('Paired fixes: Showroom furniture unlocks reviewer/exorcist, guest RNG rotates by night, and review star bonus works', () => {
  const s = newGame(cfg);
  assert.equal(isGuestUnlocked(cfg, s, 'guest_reviewer'), false);
  // Buying Tier 2 bed in new Showroom unlocks guest_reviewer without legacy s.furniture.bed
  const withBed2 = { ...s, ownedFurniture: [...s.ownedFurniture, 'rbed_iron'] };
  assert.equal(isGuestUnlocked(cfg, withBed2, 'guest_reviewer'), true);

  // Buying Tier 3 decor + seal 2 unlocks guest_exorcist
  const withDecor3 = { ...s, seals: 2, ownedFurniture: [...s.ownedFurniture, 'rdecor_clock'] };
  assert.equal(isGuestUnlocked(cfg, withDecor3, 'guest_exorcist'), true);

  // Guest RNG rotates across nights for the same roomIndex
  const highLux = { ...s, luxury: 4, seals: 2, ownedFurniture: [...s.ownedFurniture, 'rbed_iron'], roomThemes: ['candle', 'classic'] };
  const seenAcrossNights = new Set();
  for (let n = 0; n < 12; n++) {
    seenAcrossNights.add(baseGuestTier(cfg, { ...highLux, night: n }, 0));
  }
  assert.ok(seenAcrossNights.size >= 3, `expected >=3 distinct guest tiers across nights, got ${seenAcrossNights.size}`);

  // real_reviewer quirk boosts review star & grants next-night money bonus
  const revState = newGame(cfg);
  revState.roomStays[0] = { stayLeft: 2, rateMult: 1, fearMult: 1, guestTier: 'guest_normal', variant: 2, quirk: 'real_reviewer' };
  const rev = pickNightReview(dealsCfg, revState, ['guest_normal'], { roomStays: revState.roomStays, quirksCfg: cfg.guestQuirks });
  assert.ok(rev);
  assert.equal(rev.variant, 2);
  assert.equal(rev.fromReviewerQuirk, true);
  assert.ok(rev.bonusPct >= reviewStarBonusPct(4));

  const beforeBonus = nightResult(cfg, revState).money;
  const withBonus = recordNightReview(revState, { ...rev, stars: 5 });
  const afterBonus = nightResult(cfg, withBonus).money;
  assert.ok(afterBonus > beforeBonus, '5-star review grants next-night money bonus');

  // Expires cleanly after 1 night
  const nextDay = runNight(cfg, withBonus, eventsCfg);
  assert.equal(nextDay.dealState.nextNightReviewBonus, 0);
});

test('Save sanitizer cleans hostile quirks/requests/regularGuests and NG+ resets regularGuests', () => {
  const s = newGame(cfg);
  s.lifetime = { money: 6e6, fear: 6e6 };
  s.seals = 5;
  s.roomStays[0] = {
    stayLeft: 2,
    rateMult: 1,
    fearMult: 1,
    guestTier: 'guest_normal',
    variant: 1,
    quirk: 'bogus_quirk',
    isRegular: true,
    visits: 999,
    request: { kind: 'theme', target: 'nonexistent_theme' },
  };
  s.regularGuests = [
    { guestTier: 'guest_normal', variant: 1, visits: 3, lastNight: 5 },
    { guestTier: 'not_a_guest', variant: 99, visits: -5, lastNight: NaN },
  ];

  const clean = sanitizeState(cfg, s);
  assert.equal(clean.roomStays[0].quirk, undefined, 'invalid quirk dropped');
  assert.equal(clean.roomStays[0].visits, 99, 'visits clamped');
  assert.equal(clean.roomStays[0].request?.target, 'candle', 'invalid theme request falls back safely');
  assert.equal(clean.regularGuests.length, 1);

  const ngp = startNewGamePlus(cfg, clean);
  assert.deepEqual(ngp.regularGuests, []);
});
