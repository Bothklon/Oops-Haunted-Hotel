import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  newGame, runNight, shop, apply, buy, nightResult, checkSeals, availableEnding,
  toggleGhostRest, maxGhostCount, ghostPassive, isGhostUnlocked,
} from '../src/logic/economy.js';

const cfg = JSON.parse(readFileSync(new URL('../data/balance.json', import.meta.url)));
const rich = (s) => ({ ...s, wallet: { money: 1e9, fear: 1e9 } });

test('a new game always earns both currencies (no soft lock)', () => {
  const r = nightResult(cfg, newGame(cfg));
  assert.ok(r.money > 0 && r.fear > 0);
});

test('spending lowers the wallet but never seal progress', () => {
  const s = rich(newGame(cfg));
  const after = buy(cfg, s, { type: 'room' });
  assert.ok(after.wallet.money < s.wallet.money);
  assert.deepEqual(after.lifetime, s.lifetime);
  assert.equal(s.rooms, cfg.start.rooms, 'input is not mutated');
  assert.equal(after.roomThemes.length, after.rooms);
});

test('cannot buy without enough, or before unlock', () => {
  const s = newGame(cfg);
  assert.equal(buy(cfg, s, { type: 'room' }), s);
  const blocked = buy(cfg, rich(s), { type: 'hire', id: 'ghost_boss' });
  assert.equal(blocked.ghostRoster.filter((g) => g.type === 'ghost_boss').length, 0);
});

test('cross-loop: a nicer hotel raises fear, a stronger ghost raises money', () => {
  const s = newGame(cfg);
  const strongRoster = [{ ...s.ghostRoster[0], level: 12 }];
  const nicer = (x) => nightResult(cfg, apply(cfg, x, { type: 'luxury' })).fear - nightResult(cfg, x).fear;
  assert.ok(nicer({ ...s, ghostRoster: strongRoster }) > 0, 'strong ghost: nicer hotel pays off');
  assert.ok(nicer(s) < 0, 'weak ghost: braver guests stall fear, as designed');
  const stronger = apply(cfg, s, { type: 'level', id: 'ghost_basic', uid: s.ghostRoster[0].uid });
  assert.ok(nightResult(cfg, stronger).money > nightResult(cfg, s).money);
});

test('phobia match and room theme increase fear output', () => {
  const s = newGame(cfg); // guest_normal has phobia "dark", starter ghost has trait "dark"
  const matched = nightResult(cfg, s);
  const mismatched = nightResult(cfg, { ...s, ghostRoster: [{ ...s.ghostRoster[0], trait: 'mirror' }] });
  assert.ok(matched.fear > mismatched.fear, 'matching ghost trait yields more fear');
  assert.ok(matched.scares.every((sc) => sc.matched), 'scares report matched=true');

  const themed = apply(cfg, s, { type: 'theme', id: 'candle', roomIndex: 0 });
  const rThemed = nightResult(cfg, themed);
  assert.ok(rThemed.fear > matched.fear && rThemed.money > matched.money, 'room theme boosts both money and fear');
});

test('decor sink scales cleanly and increases night income', () => {
  const s = rich(newGame(cfg));
  const after = buy(cfg, s, { type: 'decor' });
  assert.equal(after.decorLevel, 1);
  assert.ok(nightResult(cfg, after).money > nightResult(cfg, s).money);
});

test('ghost stamina drains when working and recovers when resting (auto-wakes at 100)', () => {
  let s = newGame(cfg);
  s = runNight(cfg, s);
  assert.ok(s.ghostRoster[0].stamina < cfg.stamina.max, 'active ghost spends stamina');
  const low = { ...s, ghostRoster: [{ ...s.ghostRoster[0], stamina: 20 }] };
  const resting = toggleGhostRest(low, low.ghostRoster[0].uid);
  assert.equal(resting.ghostRoster[0].resting, true);
  assert.equal(nightResult(cfg, resting).fear, 0, 'resting ghost does not scare');
  const after1 = runNight(cfg, resting);
  assert.equal(after1.ghostRoster[0].stamina, 20 + cfg.stamina.restRecover);
  assert.equal(after1.ghostRoster[0].resting, true);
  const after2 = runNight(cfg, after1);
  assert.equal(after2.ghostRoster[0].stamina, cfg.stamina.max);
  assert.equal(after2.ghostRoster[0].resting, false, 'auto-wakes at full stamina');
});

test('a seal needs both currencies', () => {
  const s = newGame(cfg);
  assert.equal(checkSeals(cfg, { ...s, lifetime: { money: 1e7, fear: 0 } }).seals, 0);
  assert.equal(checkSeals(cfg, { ...s, lifetime: { money: 1e4, fear: 1e4 } }).seals, 1);
});

test('endings', () => {
  const at = (money, fear) => availableEnding(cfg, { ...newGame(cfg), lifetime: { money, fear } });
  assert.equal(at(5e6, 5e6), 'partners');
  assert.equal(at(5e6, 1e6), 'tycoon');
  assert.equal(at(1e6, 5e6), 'hell_manager');
  assert.equal(at(5e6, 4e6), null);
});

test('numbers stay finite over a long idle run', () => {
  let s = newGame(cfg);
  for (let i = 0; i < 1000; i++) s = runNight(cfg, s);
  assert.ok(Number.isFinite(s.lifetime.money) && Number.isFinite(s.lifetime.fear));
});

test('Step 1 Ghost Expansion: 10 ghost lines with passives, early dark ghost_cat, and global ghost cap', () => {
  const ghostIds = Object.keys(cfg.ghosts);
  assert.equal(ghostIds.length, 10, 'expected 9 ghost lines + the creditor devil');
  for (const id of ghostIds) {
    const p = ghostPassive(cfg, id);
    assert.ok(p && p.name && p.desc, `${id} should have a passive skill`);
  }

  // ghost_cat unlocks at 3 rooms (Seal 0) with defaultTrait dark and boosts viral tips
  let s = rich(newGame(cfg));
  assert.equal(isGhostUnlocked(cfg, s, 'ghost_cat'), false, 'locked at 2 rooms');
  s = buy(cfg, s, { type: 'room' });
  assert.equal(s.rooms, 3);
  assert.equal(isGhostUnlocked(cfg, s, 'ghost_cat'), true, 'unlocks at 3 rooms in Seal 0');
  s = buy(cfg, s, { type: 'hire', id: 'ghost_cat' });
  const cat = s.ghostRoster.find((g) => g.type === 'ghost_cat');
  assert.ok(cat && cat.trait === 'dark', 'ghost_cat defaults to dark trait');

  // Tip bonus passive produces more money than an identical ghost without tipBonusPct
  const baseWithCat = nightResult(cfg, { ...s, ghostRoster: [cat] });
  const cfgNoTip = { ...cfg, ghosts: { ...cfg.ghosts, ghost_cat: { ...cfg.ghosts.ghost_cat, passive: {} } } };
  const baseNoTip = nightResult(cfgNoTip, { ...s, ghostRoster: [cat] });
  assert.ok(baseWithCat.money > baseNoTip.money, 'ghost_cat passive raises viral tip money');

  // Global Ghost Cap: starts at 4 on Floor 1, blocks hiring beyond cap
  assert.equal(maxGhostCount(cfg, s), 4);
  while (s.ghostRoster.length < 4) {
    s = buy(cfg, s, { type: 'hire', id: 'ghost_basic' });
  }
  assert.equal(s.ghostRoster.length, 4);
  assert.equal(shop(cfg, s).filter((i) => i.type === 'hire').length, 0, 'shop blocks hire at global cap');

  // Opening more floors raises the cap up to max 18
  const fullSeals = { ...s, seals: 4 };
  assert.equal(maxGhostCount(cfg, fullSeals), 16);
});
