import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { newGame, nightResult, runNight, buyOrEquipRoomTheme, startNewGamePlus, claimEnding } from '../src/logic/economy.js';
import {
  sanitizeDealState, getDealModifiers, themeCostWithDiscount,
  canAffordDealChoice, applyDealChoice, pickNightReview, recordNightReview,
  pickNightDeal, summarizeActiveBuffs,
} from '../src/logic/deals-reviews.js';
import { sanitizeState } from '../src/game/save.js';

const cfg = JSON.parse(readFileSync(new URL('../data/balance.json', import.meta.url), 'utf8'));
cfg.roomFurniture = JSON.parse(readFileSync(new URL('../data/room_furniture.json', import.meta.url), 'utf8'));
cfg.managerRoom = JSON.parse(readFileSync(new URL('../data/manager_room.json', import.meta.url), 'utf8'));
cfg.ghostGear = JSON.parse(readFileSync(new URL('../data/ghost_gear.json', import.meta.url), 'utf8'));
const dealsCfg = JSON.parse(readFileSync(new URL('../data/phase1_deals_th.json', import.meta.url), 'utf8'));

test('phase1_deals_th.json has at least 10 valid deals and at least 8 valid reviews', () => {
  assert.ok(dealsCfg.deals.length >= 10, `expected >= 10 deals, got ${dealsCfg.deals.length}`);
  assert.ok(dealsCfg.reviews.length >= 8, `expected >= 8 reviews, got ${dealsCfg.reviews.length}`);
  for (const d of dealsCfg.deals) {
    assert.ok(d.id && d.title && d.text);
    assert.ok(Array.isArray(d.choices) && d.choices.length >= 2);
  }
  for (const r of dealsCfg.reviews) {
    assert.ok(cfg.guests[r.guestId], `unknown guestId ${r.guestId}`);
    assert.ok(r.stars >= 1 && r.stars <= 5);
    assert.ok(r.text.length > 0);
  }
});

test('timed fearMult deal boosts night fear and expires after its duration', () => {
  const s0 = { ...newGame(cfg), night: 2, wallet: { money: 1000, fear: 0 } };
  const baseRes = nightResult(cfg, s0);
  const deal = dealsCfg.deals.find((d) => d.id === 'deal_midnight_rush');
  const { state: s1, applied } = applyDealChoice(cfg, s0, deal, 0); // -600 money, fearMult 1.4 for 2 nights
  assert.equal(applied, true);
  assert.equal(s1.wallet.money, 400);
  const boostedRes = nightResult(cfg, s1);
  assert.ok(boostedRes.fear > baseRes.fear, 'fearMult should increase fear');
  assert.ok(summarizeActiveBuffs(s1).length >= 1);

  const s2 = runNight(cfg, s1);
  assert.equal(s2.dealState.activeBuffs.length, 1);
  assert.equal(s2.dealState.activeBuffs[0].nightsLeft, 1);
  const s3 = runNight(cfg, s2);
  assert.equal(s3.dealState.activeBuffs.length, 0);
});

test('instantMoney and restoreAllStamina deals apply immediately', () => {
  const s0 = newGame(cfg);
  s0.wallet.fear = 2000;
  s0.ghostRoster[0].stamina = 15;
  s0.ghostRoster[0].resting = true;

  const coffeeDeal = dealsCfg.deals.find((d) => d.id === 'deal_ghost_energy');
  const r1 = applyDealChoice(cfg, s0, coffeeDeal, 0);
  assert.equal(r1.applied, true);
  assert.equal(r1.state.wallet.fear, 1500);
  assert.equal(r1.state.ghostRoster[0].stamina, 100);
  assert.equal(r1.state.ghostRoster[0].resting, false);

  const cashDeal = dealsCfg.deals.find((d) => d.id === 'deal_quick_cash');
  const r2 = applyDealChoice(cfg, r1.state, cashDeal, 0);
  assert.equal(r2.applied, true);
  assert.equal(r2.state.wallet.fear, 700);
  assert.equal(r2.state.wallet.money, 1200);
  assert.equal(r2.state.lifetime.money, 1200);
});

test('betAllRoomsScared pays out when every room is scared and not when rooms are missed', () => {
  const betDeal = dealsCfg.deals.find((d) => d.id === 'deal_devil_audit');
  // 2 rooms, 2 active ghosts -> every room scared -> wins +9000
  const sWin = newGame(cfg);
  sWin.wallet.money = 5000;
  sWin.ghostRoster.push({ ...sWin.ghostRoster[0], uid: 'g2' });
  const { state: sBet } = applyDealChoice(cfg, sWin, betDeal, 0);
  assert.equal(sBet.wallet.money, 1000);
  const resWin = nightResult(cfg, sBet);
  assert.equal(resWin.scares.length, 2);
  const afterWin = runNight(cfg, sBet);
  assert.equal(afterWin.wallet.money, 1000 + resWin.money + 9000);
  assert.equal(afterWin.dealState.activeBuffs.length, 0);

  // 2 rooms, all ghosts resting -> 0 rooms scared -> loses bet (payout 0)
  const sLose = newGame(cfg);
  sLose.wallet.money = 5000;
  sLose.ghostRoster[0].resting = true;
  const { state: sBet2 } = applyDealChoice(cfg, sLose, betDeal, 0);
  const resLose = nightResult(cfg, sBet2);
  assert.equal(resLose.scares.length, 0);
  const afterLose = runNight(cfg, sBet2);
  assert.equal(afterLose.wallet.money, 1000 + resLose.money);
});

test('nextThemeDiscount discounts next theme purchase and is consumed once', () => {
  const discDeal = dealsCfg.deals.find((d) => d.id === 'deal_theme_discount');
  const s0 = newGame(cfg);
  s0.wallet.fear = 5000;
  s0.wallet.money = 1000;
  const { state: s1 } = applyDealChoice(cfg, s0, discDeal, 0);
  const baseCandleCost = cfg.themes.candle.cost; // 900
  const discounted = themeCostWithDiscount(baseCandleCost, s1);
  assert.equal(discounted, Math.round(baseCandleCost * 0.65));

  const s2 = buyOrEquipRoomTheme(cfg, s1, 0, 'candle');
  assert.equal(s2.wallet.money, 1000 - discounted);
  assert.equal(s2.dealState.nextThemeDiscount, 0);
  assert.equal(themeCostWithDiscount(baseCandleCost, s2), baseCandleCost);
});

test('unaffordable choice is blocked; decline choice works and records deal cooldown', () => {
  const s0 = { ...newGame(cfg), night: 2, wallet: { money: 100, fear: 0 } };
  const deal = dealsCfg.deals.find((d) => d.id === 'deal_midnight_rush');
  assert.equal(canAffordDealChoice(s0, deal.choices[0]), false);
  const blocked = applyDealChoice(cfg, s0, deal, 0);
  assert.equal(blocked.applied, false);
  assert.equal(blocked.state.wallet.money, 100);

  const declined = applyDealChoice(cfg, s0, deal, 2);
  assert.equal(declined.applied, true);
  assert.equal(declined.state.dealState.lastDealNight, 2);
  assert.equal(declined.state.dealState.lastDealId, deal.id);
  // Cooldown prevents immediate deal on night 3, allows again on night 4
  assert.equal(pickNightDeal(dealsCfg, { ...declined.state, night: 3 }), null);
  const nextDeal = pickNightDeal(dealsCfg, { ...declined.state, night: 4 });
  assert.ok(nextDeal && nextDeal.id !== deal.id);
});

test('pickNightReview matches present guests and avoids immediate repeats', () => {
  let s = { ...newGame(cfg), night: 1 };
  const r1 = pickNightReview(dealsCfg, s, ['guest_normal']);
  assert.ok(r1 && r1.guestId === 'guest_normal');
  s = recordNightReview(s, r1);
  const r2 = pickNightReview(dealsCfg, { ...s, night: 2 }, ['guest_normal']);
  assert.ok(r2 && r2.guestId === 'guest_normal' && r2.id !== r1.id);
});

test('save sanitizer handles missing or hostile dealState and NG+ resets run buffs', () => {
  const legacy = newGame(cfg);
  delete legacy.dealState;
  const cleanLegacy = sanitizeState(cfg, legacy);
  assert.deepEqual(cleanLegacy.dealState.activeBuffs, []);
  assert.equal(cleanLegacy.dealState.nextThemeDiscount, 0);

  const hostile = sanitizeDealState({
    activeBuffs: [
      { id: 'x', nightsLeft: NaN, fearMult: 999 },
      { id: 'ok', nightsLeft: 3, fearMult: 99, traitBoost: 'dark', mult: 50 },
    ],
    nextThemeDiscount: 5,
    lastDealNight: -10,
  });
  assert.equal(hostile.activeBuffs.length, 1);
  assert.equal(hostile.activeBuffs[0].fearMult, 3);
  assert.equal(hostile.activeBuffs[0].mult, 3);
  assert.equal(hostile.nextThemeDiscount, 0.8);
  assert.equal(hostile.lastDealNight, 0);

  // Modifiers stay finite
  const mods = getDealModifiers({ dealState: hostile });
  assert.ok(Number.isFinite(mods.fearMult) && mods.fearMult <= 3);

  // NG+ resets active deal buffs
  let fin = { ...newGame(cfg), seals: 5, lifetime: { money: 5e6, fear: 5e6 }, dealState: hostile };
  fin = claimEnding(cfg, fin, 'partners');
  const ng = startNewGamePlus(cfg, fin);
  assert.deepEqual(ng.dealState.activeBuffs, []);
  assert.equal(ng.dealState.nextThemeDiscount, 0);
});
