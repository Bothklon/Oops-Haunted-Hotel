import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  newGame, nightResult, isConditionMet,
  ROOM_DECOR_SLOTS, buyRoomFurniture, equipRoomFurniture,
  applyRoomDecorToAll, buyOrEquipRoomTheme, getRoomDecorBonuses,
} from '../src/logic/economy.js';
import { getRoomSetCombos, getRoomFurnUnlockProgress } from '../src/logic/room-decor.js';
import { SAVE_VERSION, migrateV4ToV5, sanitizeState } from '../src/game/save.js';

const cfg = JSON.parse(fs.readFileSync(new URL('../data/balance.json', import.meta.url), 'utf8'));
cfg.roomFurniture = JSON.parse(fs.readFileSync(new URL('../data/room_furniture.json', import.meta.url), 'utf8'));
const th = JSON.parse(fs.readFileSync(new URL('../data/room_furniture_th.json', import.meta.url), 'utf8'));

test('room_furniture.json has 6 slots x 6 items (36 total) with 1 free starter per slot and Thai labels', () => {
  assert.deepEqual(cfg.roomFurniture.slots, [...ROOM_DECOR_SLOTS]);
  assert.equal(cfg.roomFurniture.items.length, 36);
  for (const slot of ROOM_DECOR_SLOTS) {
    const list = cfg.roomFurniture.items.filter((it) => it.slot === slot);
    assert.equal(list.length, 6, `slot ${slot} should have 6 items`);
    assert.equal(list.filter((it) => it.starter && it.cost === 0).length, 1, `slot ${slot} needs 1 free starter`);
    assert.ok(th.slots?.[slot], `missing Thai label for slot ${slot}`);
  }
  for (const it of cfg.roomFurniture.items) {
    assert.ok(th.items?.[it.id]?.label, `missing Thai label for ${it.id}`);
  }
});

test('Model 2 room decor: buy once into catalog, equip freely per room, and boost per-room night output', () => {
  let s = newGame(cfg);
  const baseNight = nightResult(cfg, s);

  // Give money to buy rbed_wood (520) and rlamp_candelabra (2100)
  s = { ...s, wallet: { ...s.wallet, money: 5000 } };
  s = buyRoomFurniture(cfg, cfg.roomFurniture, s, 'rbed_wood', 0, isConditionMet);
  assert.equal(s.wallet.money, 5000 - 520);
  assert.ok(s.ownedFurniture.includes('rbed_wood'));
  assert.equal(s.roomDecor[0].bed, 'rbed_wood');
  assert.equal(s.roomDecor[1].bed, 'rbed_futon'); // Room 2 remains independent!

  // Equipping the already-owned rbed_wood on Room 2 costs 0!
  const beforeFree = s.wallet.money;
  s = equipRoomFurniture(cfg.roomFurniture, s, 1, 'rbed_wood');
  assert.equal(s.wallet.money, beforeFree);
  assert.equal(s.roomDecor[1].bed, 'rbed_wood');

  // Locked seal-1 item cannot be bought before seal 1
  const lockedTry = buyRoomFurniture(cfg, cfg.roomFurniture, { ...s, wallet: { ...s.wallet, money: 100000 } }, 'rbed_canopy', 0, isConditionMet);
  assert.ok(!lockedTry.ownedFurniture.includes('rbed_canopy'));

  // Room bonuses raise night output cleanly with no NaN
  s = buyRoomFurniture(cfg, cfg.roomFurniture, s, 'rlamp_candelabra', 0, isConditionMet);
  const b0 = getRoomDecorBonuses(cfg.roomFurniture, s, 0);
  const b1 = getRoomDecorBonuses(cfg.roomFurniture, s, 1);
  assert.ok(b0.fearPct > b1.fearPct);
  const boosted = nightResult(cfg, s);
  assert.ok(boosted.money > baseNight.money && Number.isFinite(boosted.money));
  assert.ok(boosted.fear >= baseNight.fear && Number.isFinite(boosted.fear));

  // Model 2 theme: buy once into ownedThemes, switch freely on any room & copy-all
  s = buyOrEquipRoomTheme(cfg, s, 0, 'candle');
  assert.ok(s.ownedThemes.includes('candle'));
  const afterThemeBuy = s.wallet.money;
  s = buyOrEquipRoomTheme(cfg, s, 1, 'candle');
  assert.equal(s.wallet.money, afterThemeBuy); // free on room 2!
  s = buyOrEquipRoomTheme(cfg, s, 0, 'classic'); // free switch back!
  assert.equal(s.roomThemes[0], 'classic');

  s = applyRoomDecorToAll(cfg.roomFurniture, s, 0);
  assert.equal(s.roomDecor[1].lamp, 'rlamp_candelabra');
  assert.equal(s.roomThemes[1], 'classic');
});

test('Save v4 -> v5 migrates legacy furniture levels into Model 2 roomDecor and sanitizes hostile blobs', () => {
  assert.equal(SAVE_VERSION, 6);
  const v4 = {
    ...newGame(cfg),
    rooms: 3,
    furniture: { bed: 2, lamp: 2, comfort: 2, decor: 2 },
    roomThemes: ['candle', 'classic', 'classic'],
  };
  delete v4.ownedFurniture;
  delete v4.roomDecor;
  delete v4.ownedThemes;

  const v5 = sanitizeState(cfg, migrateV4ToV5(cfg, v4));
  assert.equal(v5.roomDecor.length, 3);
  assert.ok(v5.ownedFurniture.includes('rbed_iron'));
  assert.equal(v5.roomDecor[0].bed, 'rbed_iron');
  assert.ok(v5.ownedThemes.includes('candle'));

  // Hostile/unowned items get stripped safely
  const hostile = sanitizeState(cfg, {
    ...v5,
    ownedFurniture: ['rbed_wood', 'fake_hack_item', null, 123],
    roomDecor: [{ bed: 'rbed_coffin', wall: 'invalid' }, null],
  });
  assert.ok(!hostile.ownedFurniture.includes('fake_hack_item'));
  assert.equal(hostile.roomDecor[0].bed, 'rbed_futon'); // unowned rbed_coffin rejected!
  assert.equal(hostile.roomDecor[0].wall, 'rwall_wood');
});

test('Set combos (3-pc and 5-pc) activate per room and mission unlock rules enforce progress', () => {
  assert.equal(cfg.roomFurniture.sets.length, 4);
  for (const setDef of cfg.roomFurniture.sets) {
    assert.ok(th.sets?.[setDef.id]?.label, `missing Thai label for set ${setDef.id}`);
  }

  let s = { ...newGame(cfg), wallet: { money: 200000, fear: 50000 } };
  // Equip 2 pieces of vintage_cozy -> no active combo yet, count = 2
  s = buyRoomFurniture(cfg, cfg.roomFurniture, s, 'rwall_stripe', 0, isConditionMet);
  s = buyRoomFurniture(cfg, cfg.roomFurniture, s, 'rbed_wood', 0, isConditionMet);
  let combos = getRoomSetCombos(cfg.roomFurniture, s, 0);
  assert.equal(combos[0].id, 'vintage_cozy');
  assert.equal(combos[0].count, 2);
  assert.equal(combos[0].activeTier, null);

  // Add 3rd piece -> 3-pc combo (+8% ratePct) activates on Room 0 only!
  s = buyRoomFurniture(cfg, cfg.roomFurniture, s, 'rlamp_fabric', 0, isConditionMet);
  let b0 = getRoomDecorBonuses(cfg.roomFurniture, s, 0);
  assert.equal(b0.comboRatePct, 0.08);
  assert.equal(b0.activeSets.length, 1);
  assert.equal(getRoomDecorBonuses(cfg.roomFurniture, s, 1).comboRatePct, 0);

  // Add 4th & 5th piece -> 5-pc combo (+18% ratePct) activates!
  s = buyRoomFurniture(cfg, cfg.roomFurniture, s, 'rwin_arch', 0, isConditionMet);
  s = buyRoomFurniture(cfg, cfg.roomFurniture, s, 'rside_bookshelf', 0, isConditionMet);
  b0 = getRoomDecorBonuses(cfg.roomFurniture, s, 0);
  assert.equal(b0.comboRatePct, 0.18);

  // Mission lock test: rbed_coffin requires seals >= 2, collectionGhosts >= 4, anyTheme = true
  const coffin = cfg.roomFurniture.items.find((it) => it.id === 'rbed_coffin');
  const progLocked = getRoomFurnUnlockProgress(cfg, s, coffin, isConditionMet);
  assert.equal(progLocked.unlocked, false);
  assert.ok(progLocked.missing.some((m) => m.key === 'collectionGhosts'));
  assert.ok(progLocked.missing.some((m) => m.key === 'anyTheme'));
  const blockedBuy = buyRoomFurniture(cfg, cfg.roomFurniture, s, 'rbed_coffin', 0, isConditionMet);
  assert.ok(!blockedBuy.ownedFurniture.includes('rbed_coffin'));

  // Satisfy all 3 mission conditions -> unlocks and buys cleanly!
  const readyState = {
    ...s,
    seals: 2,
    collection: { ...s.collection, ghosts: ['ghost_basic', 'ghost_mid', 'ghost_boss', 'ghost_musicbox'] },
    ownedThemes: ['classic', 'candle'],
  };
  const progOpen = getRoomFurnUnlockProgress(cfg, readyState, coffin, isConditionMet);
  assert.equal(progOpen.unlocked, true);
  const bought = buyRoomFurniture(cfg, cfg.roomFurniture, readyState, 'rbed_coffin', 0, isConditionMet);
  assert.ok(bought.ownedFurniture.includes('rbed_coffin'));
});
