import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  newGame, runNight, nightResult, startNewGamePlus, canStartNewGamePlus, buy, shop,
} from '../src/logic/economy.js';
import {
  GEAR_UNLOCK_KEYS, GHOST_GEAR_SLOTS, gearConditions, isGearUnlocked, syncGearUnlocks, newlyUnlockedGear,
  buyGear, equipGear, unequipGear, gearWearer, ghostEffects, ghostLook, setGhostLook, pickGearQuip,
} from '../src/logic/ghost-gear.js';
import { sanitizeState, migrateV5ToV6 } from '../src/game/save.js';
import { GHOST_GEAR_ART } from '../src/art/ghost-gear.js';

const load = (p) => JSON.parse(readFileSync(new URL(`../data/${p}`, import.meta.url)));
const cfg = { ...load('balance.json'), ghostGear: load('ghost_gear.json') };
const txt = load('ghost_gear_th.json');
const ghost = (uid, type = 'ghost_basic', extra = {}) => ({ uid, type, level: 0, trait: 'dark', stamina: 100, resting: false, floor: -1, ...extra });
const rich = (over = {}) => ({ ...newGame(cfg), wallet: { money: 1e9, fear: 1e9 }, ghostRoster: [ghost('g1'), ghost('g2', 'ghost_cat')], nextGhostUid: 3, ...over });

test('catalogue: 8 head + 8 charm, art, text, numbers and only known mission keys', () => {
  for (const slot of GHOST_GEAR_SLOTS) assert.equal(cfg.ghostGear.items.filter((it) => it.slot === slot).length, 8);
  assert.equal(new Set(cfg.ghostGear.items.map((it) => it.id)).size, 16);
  assert.equal(cfg.ghostGear.items.filter((it) => it.cost === 0).length, 1);
  for (const it of cfg.ghostGear.items) {
    assert.equal(GHOST_GEAR_ART[it.id]?.slot, it.slot, it.id);
    assert.ok(txt.items[it.id]?.label, it.id);
    assert.ok(['money', 'fear'].includes(it.currency));
    for (const [k, v] of Object.entries(it.effect)) { assert.ok(txt.effects[k], k); assert.ok(Number.isFinite(v)); }
    const keys = Object.keys(it.unlockBy);
    assert.ok(keys.length);
    for (const k of keys) { assert.ok(GEAR_UNLOCK_KEYS.includes(k), `${it.id}: ${k}`); assert.ok(txt.conditions[k], k); }
  }
});

test('a misspelt mission key stays locked', () => {
  assert.equal(gearConditions(newGame(cfg), { unlockBy: { seals: 1 } })[0].done, false);
});

test('free coffee unlocks after night 3, and a finished mission never locks again', () => {
  let s = newGame(cfg);
  assert.equal(isGearUnlocked(cfg, s, 'charm_coffee'), false);
  for (let i = 0; i < 2; i++) s = runNight(cfg, s);
  assert.ok(!s.ghostGear.unlocked.includes('charm_coffee'));
  const before = s;
  s = runNight(cfg, s);
  assert.deepEqual(newlyUnlockedGear(before, s).filter((id) => id === 'charm_coffee'), ['charm_coffee']);
  const got = buyGear(cfg, { ...s, wallet: { money: 0, fear: 0 } }, 'charm_coffee', 'g1');
  assert.equal(gearWearer(got, 'charm_coffee').uid, 'g1');
  const themed = syncGearUnlocks(cfg, rich({ roomThemes: ['candle'] }));
  assert.ok(isGearUnlocked(cfg, { ...themed, roomThemes: ['classic'] }, 'head_candlecrown'));
});

test('buying: locked or too expensive does nothing, paid once, worn at once', () => {
  assert.equal(isGearUnlocked(cfg, rich(), 'head_guard'), false);
  const locked = rich();
  assert.equal(buyGear(cfg, locked, 'head_guard', 'g1'), locked);
  const poor = rich({ seals: 1, wallet: { money: 0, fear: 10 } });
  assert.equal(buyGear(cfg, poor, 'head_guard', 'g1'), poor);
  const s = buyGear(cfg, rich({ seals: 1 }), 'head_guard', 'g1');
  assert.equal(s.wallet.fear, 1e9 - cfg.ghostGear.items.find((i) => i.id === 'head_guard').cost);
  assert.equal(s.ghostRoster[0].gear.head, 'head_guard');
  assert.equal(buyGear(cfg, s, 'head_guard', 'g2'), s);
});

test('one piece has one wearer; moving is free', () => {
  let s = buyGear(cfg, rich({ seals: 1 }), 'head_guard', 'g1');
  const wallet = s.wallet;
  s = equipGear(cfg, s, 'g2', 'head_guard');
  assert.equal(s.ghostRoster[0].gear.head, undefined);
  assert.equal(s.ghostRoster[1].gear.head, 'head_guard');
  assert.deepEqual(s.wallet, wallet);
  s = unequipGear(s, 'g2', 'head');
  assert.equal(gearWearer(s, 'head_guard'), null);
  assert.equal(equipGear(cfg, s, 'g1', 'head_horns'), s); // not owned
});

test('skills and gear add up, and still count when the guest is already at the fear cap', () => {
  const strong = (gear) => ({ ...newGame(cfg), ghostRoster: [ghost('g1', 'ghost_basic', { level: 30, gear })] });
  const base = nightResult(cfg, strong({}));
  const lit = nightResult(cfg, strong({ charm: 'charm_lantern' }));
  assert.ok(lit.fear >= base.fear * 1.09, `${base.fear} -> ${lit.fear}`);
  assert.ok(lit.money >= base.money);
  const fx = ghostEffects(cfg, ghost('g1', 'ghost_cat', { gear: { head: 'head_butler', charm: 'charm_bell' } }));
  assert.ok(Math.abs(fx.tipBonusPct - (cfg.ghosts.ghost_cat.passive.tipBonusPct + 0.18)) < 1e-9);
  assert.equal(ghostEffects(cfg, ghost('g1', 'ghost_basic', { gear: { head: 'charm_bell' } })).tipBonusPct, undefined);
});

test('no gear piece ever lowers income', () => {
  const team = (gear) => ({ ...newGame(cfg), rooms: 8, seals: 3, roomThemes: Array(8).fill('dollhouse'), ghostRoster: [ghost('g1', 'ghost_basic', { level: 6, trait: 'doll', floor: 0, gear }), ghost('g2', 'ghost_mid', { level: 6 }), ghost('g3', 'ghost_cat', { level: 6 })] });
  const base = nightResult(cfg, team({}));
  for (const it of cfg.ghostGear.items) {
    const r = nightResult(cfg, team({ [it.slot]: it.id }));
    assert.ok(r.money >= base.money - 1e-6 && r.fear >= base.fear - 1e-6, it.id);
  }
});

test('Mrs Dusty scares one more room', () => {
  const s = { ...newGame(cfg), rooms: 17, seals: 5, ghostRoster: [ghost('g1', 'ghost_maid', { level: 10 })] };
  s.roomThemes = Array(17).fill('classic');
  assert.equal(nightResult(cfg, s).scares.length, cfg.ghosts.ghost_maid.targets + 1);
});

test('looks: old ghosts keep their colour, a chosen one stays', () => {
  assert.equal(ghostLook({ uid: 'g5' }), 1);
  const s = setGhostLook(rich(), 'g1', 2);
  assert.equal(ghostLook(s.ghostRoster[0]), 2);
  assert.equal(setGhostLook(s, 'g1', 7), s);
});

test('old save: loads, keeps money and ghosts, unlocks finished missions', () => {
  const { ghostGear, ...v5 } = rich({ rooms: 6, roomThemes: Array(6).fill('classic'), seals: 1, night: 40, lifetime: { money: 20000, fear: 20000 }, wallet: { money: 123, fear: 456 } });
  const s = sanitizeState(cfg, migrateV5ToV6(cfg, JSON.parse(JSON.stringify(v5))));
  assert.deepEqual(s.wallet, { money: 123, fear: 456 });
  assert.equal(s.ghostRoster.length, 2);
  for (const id of ['charm_coffee', 'head_butler', 'charm_bell', 'head_guard', 'head_detective']) assert.ok(s.ghostGear.unlocked.includes(id), id);
  assert.deepEqual(s.ghostGear.owned, []);
});

test('save cleaning: bad ids, wrong slot, not owned and double wearers are dropped', () => {
  const raw = rich({ ghostGear: { owned: ['charm_bell', 'nope', null, 'charm_bell'], unlocked: 'x' }, ghostRoster: [
    ghost('g1', 'ghost_basic', { gear: { charm: 'charm_bell', head: 'charm_bell' }, look: 2 }),
    ghost('g2', 'ghost_cat', { gear: { charm: 'charm_bell', head: 'head_horns' }, look: 99 })] });
  const s = sanitizeState(cfg, raw);
  assert.deepEqual(s.ghostGear.owned, ['charm_bell']);
  assert.ok(s.ghostGear.unlocked.includes('charm_bell'));
  assert.deepEqual(s.ghostRoster[0].gear, { charm: 'charm_bell' });
  assert.equal(s.ghostRoster[0].look, 2);
  assert.equal(s.ghostRoster[1].gear, undefined);
  assert.equal(s.ghostRoster[1].look, undefined);
  // The catalogue file failed to load: keep what the player owns.
  const offline = sanitizeState({ ...cfg, ghostGear: { items: [] } }, s);
  assert.deepEqual(offline.ghostGear.owned, ['charm_bell']);
  assert.deepEqual(offline.ghostRoster[0].gear, { charm: 'charm_bell' });
});

test('New Game+ keeps owned and unlocked gear, nobody wears it at the start', () => {
  const s = buyGear(cfg, syncGearUnlocks(cfg, rich({ seals: 5, endings: ['partners'] })), 'charm_lantern', 'g1');
  assert.ok(canStartNewGamePlus(cfg, s));
  const n = startNewGamePlus(cfg, s);
  assert.deepEqual(n.ghostGear, s.ghostGear);
  assert.equal(gearWearer(n, 'charm_lantern'), null);
});

test('dressing quips pick special item line, slot line, and remove line cleanly', () => {
  assert.equal(pickGearQuip(txt, 'ghost_basic', 'buy', 'head_veil', 'head'), txt.quips.ghost_basic.special.head_veil);
  assert.equal(pickGearQuip(txt, 'ghost_basic', 'wear', 'head_nightcap', 'head'), txt.quips.ghost_basic.head);
  assert.equal(pickGearQuip(txt, 'ghost_cat', 'wear', 'charm_coffee', 'charm'), txt.quips.ghost_cat.charm);
  assert.equal(pickGearQuip(txt, 'ghost_devil', 'remove', 'head_horns', 'head'), txt.quips.ghost_devil.remove);
  assert.equal(pickGearQuip(txt, 'unknown_ghost', 'wear', 'head_nightcap', 'head'), '');
});

test('buying a new room updates collection.guests immediately without waiting for reload', () => {
  let s = rich({ seals: 2, luxury: 3 });
  const roomItem = shop(cfg, s).find((i) => i.type === 'room');
  assert.ok(roomItem);
  s = buy(cfg, s, roomItem);
  const newTier = s.roomStays[s.roomStays.length - 1].guestTier;
  assert.ok(s.collection.guests.includes(newTier), `expected ${newTier} in collection.guests immediately`);
});

test('floorFearPct gear (head_guard / charm_keys) boosts roaming ghosts at 50% and floor-assigned ghosts at 100%', () => {
  const mk = (floor, gear) => ({
    ...newGame(cfg),
    rooms: 4,
    roomThemes: Array(4).fill('classic'),
    ghostRoster: [ghost('g1', 'ghost_basic', { level: 5, floor, gear })],
  });
  const baseRoam = nightResult(cfg, mk(-1, {}));
  const guardRoam = nightResult(cfg, mk(-1, { head: 'head_guard' }));
  const guardFloor = nightResult(cfg, mk(0, { head: 'head_guard' }));
  assert.ok(guardRoam.fear > baseRoam.fear, `roaming guard ${guardRoam.fear} should exceed base ${baseRoam.fear}`);
  assert.ok(guardFloor.fear > guardRoam.fear, `floor-assigned guard ${guardFloor.fear} should exceed roaming ${guardRoam.fear}`);
});
