import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  newGame, nightResult, runNight, startNewGamePlus, isConditionMet,
  MANAGER_ROOM_SLOTS, MANAGER_ROOM_BUFF_CAPS,
  isManagerRoomItemUnlocked, getManagerRoomBuffs, buyManagerRoomItem, equipManagerRoomItem,
} from '../src/logic/economy.js';
import { sanitizeState } from '../src/game/save.js';
import { flipTierFor, PAGE_ORDER, FLIP_DURATIONS, CURTAIN_TIMING, createPageFlip } from '../engine/pageflip.js';

const cfg = JSON.parse(fs.readFileSync(new URL('../data/balance.json', import.meta.url), 'utf8'));
const roomCfg = JSON.parse(fs.readFileSync(new URL('../data/manager_room.json', import.meta.url), 'utf8'));
cfg.managerRoom = roomCfg;

test('manager_room.json covers all 5 slots with 1 free starter each and valid caps', () => {
  assert.deepEqual(roomCfg.slots, [...MANAGER_ROOM_SLOTS]);
  for (const slot of MANAGER_ROOM_SLOTS) {
    const items = roomCfg.items.filter((i) => i.slot === slot);
    assert.ok(items.length >= 3, `slot ${slot} has >= 3 items`);
    assert.equal(items.filter((i) => i.starter).length, 1, `slot ${slot} has 1 starter`);
  }
  assert.equal(PAGE_ORDER.includes('office'), true);
  assert.equal(flipTierFor('office'), 'full');
});

test('manager room unlocks, buys, equips, and applies additive capped buffs in nightResult/runNight', () => {
  let s = newGame(cfg);
  assert.deepEqual(getManagerRoomBuffs(roomCfg, s), { moneyPct: 0, fearPct: 0, viralTipPct: 0, staminaRegen: 0 });

  // Locked item cannot be bought before meeting unlockBy
  const lockedItem = roomCfg.items.find((i) => i.id === 'wall_library');
  assert.equal(isManagerRoomItemUnlocked(cfg, s, lockedItem, isConditionMet), false);
  s.wallet.money = 100000;
  s.wallet.fear = 100000;
  assert.equal(buyManagerRoomItem(cfg, roomCfg, s, 'wall_library', isConditionMet), s);

  // Unlocked item buys & equips cleanly
  const baseNight = nightResult(cfg, s);
  s = buyManagerRoomItem(cfg, roomCfg, s, 'wall_wine', isConditionMet);
  assert.ok(s.managerRoom.owned.includes('wall_wine'));
  assert.equal(s.managerRoom.equipped.wall, 'wall_wine');
  assert.equal(getManagerRoomBuffs(roomCfg, s).moneyPct, 0.02);

  // Fear currency item
  s = buyManagerRoomItem(cfg, roomCfg, s, 'lamp_linen', isConditionMet);
  assert.equal(s.managerRoom.equipped.lamp, 'lamp_linen');
  assert.equal(getManagerRoomBuffs(roomCfg, s).fearPct, 0.02);

  // Night result reflects additive buff without NaN
  const buffedNight = nightResult(cfg, s);
  assert.ok(Number.isFinite(buffedNight.money) && buffedNight.money >= baseNight.money);
  assert.ok(Number.isFinite(buffedNight.fear) && buffedNight.fear >= baseNight.fear);

  // Stamina regen buff applies in runNight
  s = buyManagerRoomItem(cfg, roomCfg, s, 'corner_teapot', isConditionMet);
  s.ghostRoster[0] = { ...s.ghostRoster[0], resting: true, stamina: 10 };
  const afterRest = runNight(cfg, s);
  assert.equal(afterRest.ghostRoster[0].stamina, 10 + cfg.stamina.restRecover + 4);

  // Equip starter back works
  const swapped = equipManagerRoomItem(roomCfg, s, 'wall_wood');
  assert.equal(swapped.managerRoom.equipped.wall, 'wall_wood');
});

test('manager room buffs stay strictly within hard caps, survive v4 sanitize, and carry over into NG+', () => {
  const s = newGame(cfg);
  s.seals = 5;
  s.rooms = 12;
  s.roomThemes = Array.from({ length: 12 }, () => 'candle');
  s.furniture.lamp = 6;
  s.collection.ghosts = ['ghost_basic', 'ghost_mid', 'ghost_boss', 'ghost_musicbox', 'ghost_doll'];
  s.endings = ['partners'];
  s.wallet = { money: 999999, fear: 999999 };

  let full = s;
  for (const id of ['wall_mulberry', 'desk_executive', 'lamp_chandelier', 'corner_blackcat', 'shelf_ng_trophy']) {
    full = buyManagerRoomItem(cfg, roomCfg, full, id, isConditionMet);
  }
  const buffs = getManagerRoomBuffs(roomCfg, full);
  assert.ok(buffs.moneyPct <= MANAGER_ROOM_BUFF_CAPS.moneyPct);
  assert.ok(buffs.fearPct <= MANAGER_ROOM_BUFF_CAPS.fearPct);
  assert.ok(buffs.viralTipPct <= MANAGER_ROOM_BUFF_CAPS.viralTipPct);
  assert.ok(buffs.staminaRegen <= MANAGER_ROOM_BUFF_CAPS.staminaRegen);

  // Legacy v4 save without managerRoom sanitizes cleanly with starters
  const legacyV4 = { ...newGame(cfg) };
  delete legacyV4.managerRoom;
  const cleaned = sanitizeState(cfg, legacyV4);
  assert.equal(cleaned.managerRoom.equipped.wall, 'wall_wood');
  assert.equal(cleaned.managerRoom.owned.length, 5);

  // Corrupted managerRoom IDs are stripped safely
  const bad = sanitizeState(cfg, { ...legacyV4, managerRoom: { owned: ['hack_item', null, 123], equipped: { wall: 'hack_item' } } });
  assert.equal(bad.managerRoom.equipped.wall, 'wall_wood');
  assert.equal(bad.managerRoom.owned.includes('hack_item'), false);

  // NG+ carries over managerRoom owned + equipped
  const ng = startNewGamePlus(cfg, full);
  assert.equal(ng.managerRoom.equipped.wall, 'wall_mulberry');
  assert.equal(ng.managerRoom.equipped.shelf, 'shelf_ng_trophy');
  assert.ok(ng.managerRoom.owned.includes('corner_blackcat'));
});

test('pageflip stealth batch and 2-phase curtain support slow full turn, reduced-motion, and cancel-on-interrupt', async () => {
  assert.equal(FLIP_DURATIONS.full, 460);
  assert.equal(FLIP_DURATIONS.card, 320);
  assert.equal(FLIP_DURATIONS.tab, 220);
  assert.equal(CURTAIN_TIMING.cover, 220);

  // Reduced-motion still executes onMidFlip & onDone immediately so rebuild never skips
  const pfReduced = createPageFlip({ reducedMotion: () => true });
  let midCalled = 0;
  let doneCalled = 0;
  pfReduced.sweepCurtain({}, {}, { onMidFlip: () => { midCalled++; }, onDone: () => { doneCalled++; } });
  assert.equal(midCalled, 1);
  assert.equal(doneCalled, 1);

  // Stealth batch runs tasks incrementally and aborts cleanly on cancelAll()
  const pf = createPageFlip({ reducedMotion: () => false });
  const ran = [];
  let batchDone = 0;
  pf.runStealthBatch(
    [() => ran.push(1), () => ran.push(2), () => ran.push(3), () => ran.push(4)],
    { perFrame: 2, onDone: () => { batchDone++; } },
  );
  pf.cancelAll();
  await new Promise((r) => setTimeout(r, 25));
  assert.equal(ran.length, 0);
  assert.equal(batchDone, 0);

  // Uninterrupted stealth batch completes all tasks and fires onDone once
  pf.runStealthBatch(
    [() => ran.push(1), () => ran.push(2), () => ran.push(3)],
    { perFrame: 2, onDone: () => { batchDone++; } },
  );
  await new Promise((r) => setTimeout(r, 35));
  assert.deepEqual(ran, [1, 2, 3]);
  assert.equal(batchDone, 1);
});
