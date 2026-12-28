import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createStorage } from '../engine/storage.js';
import { flipDirection, flipTierFor } from '../engine/pageflip.js';
import { SAVE_VERSION, migrateV1ToV2, migrateV2ToV3, migrateV3ToV4, migrateV4ToV5, migrateV5ToV6, sanitizeState } from '../src/game/save.js';
import { devilTrigger } from '../src/game/devil.js';
import {
  newGame, buyFurniture, applyCounterChoice, runNight, nightResult, roomGuestLook,
  isGuestUnlocked, isGhostUnlocked, newlyUnlockedCharacters, buy, shop,
  setPlayerAvatar, sanitizePlayerAvatar, canStartNewGamePlus, startNewGamePlus,
} from '../src/logic/economy.js';

const cfg = JSON.parse(readFileSync(new URL('../data/balance.json', import.meta.url)));
const eventsCfg = JSON.parse(readFileSync(new URL('../data/events.json', import.meta.url)));
const memory = () => {
  const m = new Map();
  return {
    getItem: (k) => m.get(k) ?? null,
    setItem: (k, v) => m.set(k, v),
    removeItem: (k) => m.delete(k),
    _map: m,
  };
};
const make = (backend) => createStorage({
  backend,
  gameId: 'oops',
  version: SAVE_VERSION,
  migrations: {
    1: (d) => migrateV1ToV2(cfg, d),
    2: (d) => migrateV2ToV3(cfg, d),
    3: (d) => migrateV3ToV4(cfg, d),
    4: (d) => migrateV4ToV5(cfg, d),
    5: (d) => migrateV5ToV6(cfg, d),
  },
  sanitize: (d) => sanitizeState(cfg, d),
});

test('save round trip (v2)', () => {
  const store = make(memory());
  const s = {
    ...newGame(cfg),
    night: 4,
    wallet: { money: 50, fear: 60 },
    decorLevel: 3,
    ownedThemes: ['classic', 'candle'],
    roomThemes: ['candle', 'classic'],
  };
  assert.equal(store.save(s), true);
  assert.deepEqual(store.load(), s);
});

test('v1 save migrates cleanly to v2 and keeps a backup', () => {
  const backend = memory();
  const v1Payload = JSON.stringify({
    v: 1,
    game: 'oops',
    data: {
      night: 12,
      wallet: { money: 1500, fear: 900 },
      lifetime: { money: 12000, fear: 11000 },
      seals: 1,
      rooms: 5,
      luxury: 2,
      ghosts: { ghost_basic: [3, 2], ghost_mid: [1] },
      endings: [],
    },
  });
  backend.setItem('papercut:oops', v1Payload);
  const loaded = make(backend).load();
  assert.ok(loaded, 'migrated save loaded');
  assert.equal(loaded.night, 12);
  assert.equal(loaded.seals, 1);
  assert.equal(loaded.rooms, 5);
  assert.equal(loaded.roomThemes.length, 5);
  assert.equal(loaded.ghostRoster.length, 3);
  assert.equal(loaded.ghostRoster[0].type, 'ghost_basic');
  assert.equal(loaded.ghostRoster[0].level, 3);
  assert.equal(loaded.ghostRoster[2].type, 'ghost_mid');
  assert.equal(backend.getItem('papercut:oops:backup-v1'), v1Payload, 'raw v1 save backed up before migration');
});

test('broken or hostile saves do not leak NaN', () => {
  const backend = memory();
  backend.setItem('papercut:oops', '{oops');
  assert.equal(make(backend).load(), null);
  const s = sanitizeState(cfg, {
    wallet: { money: 'x', fear: -5 },
    rooms: 999,
    luxury: 99,
    decorLevel: 999,
    roomThemes: ['hacked_theme', 'candle'],
    ghostRoster: [
      { uid: 'g1', type: 'ghost_basic', level: NaN, trait: 'bad', stamina: -10, resting: 1, floor: 99 },
      { uid: 'g2', type: 'ghost_basic', level: 500, trait: 'sound', stamina: 999, resting: false, floor: 2 },
    ],
  });
  assert.deepEqual(s.wallet, { money: 0, fear: 0 });
  assert.equal(s.rooms, 4);
  assert.equal(s.luxury, cfg.luxury.costs.length);
  assert.equal(s.decorLevel, cfg.decor.max);
  assert.deepEqual(s.roomThemes, ['classic', 'candle', 'classic', 'classic']);
  assert.equal(s.ghostRoster[0].level, 1);
  assert.equal(s.ghostRoster[0].stamina, 0);
  assert.equal(s.ghostRoster[1].level, cfg.ghostLevel.max);
  assert.equal(s.ghostRoster[1].stamina, cfg.stamina.max);
});

test('devil nags the neglected side', () => {
  const s = newGame(cfg);
  assert.equal(devilTrigger(cfg, { ...s, lifetime: { money: 9000, fear: 100 } }), 'money_ahead');
  assert.equal(devilTrigger(cfg, { ...s, lifetime: { money: 100, fear: 9000 } }), 'fear_ahead');
});

test('v2 save migrates cleanly to v3 with 4-part furniture and backup', () => {
  const backend = memory();
  const v2Payload = JSON.stringify({
    v: 2,
    game: 'oops',
    data: {
      night: 15,
      wallet: { money: 4000, fear: 2500 },
      lifetime: { money: 25000, fear: 22000 },
      seals: 1,
      rooms: 6,
      luxury: 3,
      roomThemes: ['candle', 'musicbox', 'classic', 'classic', 'classic', 'classic'],
      decorLevel: 2,
      ghostRoster: [{ uid: 'g1', type: 'ghost_basic', level: 3, trait: 'dark', stamina: 80, resting: false, floor: 0 }],
      nextGhostUid: 2,
      endings: [],
    },
  });
  backend.setItem('papercut:oops', v2Payload);
  const loaded = make(backend).load();
  assert.ok(loaded, 'v2 migrated to v3');
  assert.deepEqual(loaded.furniture, { bed: 3, lamp: 3, comfort: 3, decor: 3 });
  assert.equal(loaded.roomStays.length, 6);
  assert.equal(backend.getItem('papercut:oops:backup-v2'), v2Payload, 'v2 backup preserved');
});

test('buying 4-category furniture raises night output without NaN', () => {
  let s = { ...newGame(cfg), wallet: { money: 50000, fear: 0 } };
  const before = nightResult(cfg, s);
  s = buyFurniture(cfg, s, 'bed');
  s = buyFurniture(cfg, s, 'lamp');
  assert.equal(s.furniture.bed, 1);
  assert.equal(s.furniture.lamp, 1);
  const after = nightResult(cfg, s);
  assert.ok(after.money > before.money, 'bed increases night income');
  assert.ok(after.fear >= before.fear, 'lamp supports fear output');
});

test('counter queue stays <= 4 per night and holiday event activates and expires', () => {
  let s = { ...newGame(cfg), rooms: 12, seals: 3 };
  s = sanitizeState(cfg, s);
  let sawHoliday = false;
  for (let i = 0; i < 12; i++) {
    s = runNight(cfg, s, eventsCfg);
    assert.ok(s.counterQueue.length <= (cfg.counter?.maxQueuePerNight ?? 4), `queue capped at night ${s.night}`);
    if (s.activeEvent?.id === 'long_weekend') sawHoliday = true;
    while (s.counterQueue.length) {
      s = applyCounterChoice(cfg, s, 0, { effect: { rateMult: 1.2, fearMult: 0.9, stayNights: 3, fillRooms: 2 } });
    }
  }
  assert.equal(sawHoliday, true, 'holiday event triggered during 12 nights');
  assert.equal(Number.isFinite(s.wallet.money) && Number.isFinite(s.wallet.fear), true);
});

test('counter check-in preserves exact guestTier and variant into roomStays and legacy v3 saves sanitize cleanly', () => {
  let s = newGame(cfg);
  s.counterQueue[0] = { roomIndex: 1, kind: 'regular', guestTier: 'guest_vip', variant: 3 };
  s = applyCounterChoice(cfg, s, 0, { effect: { rateMult: 1.15, fearMult: 1.0, stayNights: 3 } });
  const look = roomGuestLook(cfg, s, 1);
  assert.deepEqual(look, { guestTier: 'guest_vip', variant: 3 });

  // Legacy v3 save without guestTier/variant fields in roomStays/counterQueue
  const legacyV3 = sanitizeState(cfg, {
    night: 5,
    rooms: 3,
    luxury: 1,
    roomStays: [
      { stayLeft: 2, rateMult: 1.1, fearMult: 0.9 },
      { stayLeft: 3, rateMult: 1, fearMult: 1 },
      { stayLeft: 1, rateMult: 1, fearMult: 1 },
    ],
    counterQueue: [{ roomIndex: 2, kind: 'regular' }],
  });
  assert.equal(legacyV3.roomStays.length, 3);
  for (const st of legacyV3.roomStays) {
    assert.ok(cfg.guests[st.guestTier], 'sanitized stay has valid guestTier');
    assert.ok(Number.isInteger(st.variant) && st.variant >= 0 && st.variant <= 3, 'sanitized stay has variant 0..3');
  }
  assert.equal(legacyV3.counterQueue[0].guestTier, legacyV3.roomStays[2].guestTier);
  assert.equal(legacyV3.counterQueue[0].variant, legacyV3.roomStays[2].variant);
});

test('Phase A: furniture/theme/seal unlockBy rules unlock new guests & ghosts and track collection', () => {
  let s = { ...newGame(cfg), wallet: { money: 500000, fear: 500000 } };
  assert.equal(isGuestUnlocked(cfg, s, 'guest_reviewer'), false);
  assert.equal(isGuestUnlocked(cfg, s, 'guest_occult'), false);
  assert.equal(isGhostUnlocked(cfg, s, 'ghost_musicbox'), false);
  assert.equal(isGhostUnlocked(cfg, s, 'ghost_doll'), false);

  // Upgrade bed to Lv.2 -> unlocks guest_reviewer
  const beforeBed = s;
  s = buyFurniture(cfg, s, 'bed');
  s = buyFurniture(cfg, s, 'bed');
  assert.equal(isGuestUnlocked(cfg, s, 'guest_reviewer'), true);
  assert.ok(newlyUnlockedCharacters(cfg, beforeBed, s).guests.includes('guest_reviewer'));

  // Buy candle theme -> unlocks guest_occult
  const candleItem = shop(cfg, s).find((i) => i.type === 'theme' && i.id === 'candle');
  s = buy(cfg, s, candleItem);
  assert.equal(isGuestUnlocked(cfg, s, 'guest_occult'), true);

  // Seal 1 + musicbox theme -> unlocks ghost_musicbox in shop & hiring records collection
  s = { ...s, seals: 1 };
  const mbItem = shop(cfg, s).find((i) => i.type === 'theme' && i.id === 'musicbox');
  s = buy(cfg, s, mbItem);
  assert.equal(isGhostUnlocked(cfg, s, 'ghost_musicbox'), true);
  const hireMb = shop(cfg, s).find((i) => i.type === 'hire' && i.id === 'ghost_musicbox');
  assert.ok(hireMb, 'ghost_musicbox appears in shop after musicbox theme');
  s = buy(cfg, s, hireMb);
  assert.ok(s.collection.ghosts.includes('ghost_musicbox'), 'hired ghost added to collection');

  // Legacy v3 save without collection still sanitizes and seeds discovered characters
  const loaded = sanitizeState(cfg, { ...s, collection: undefined });
  assert.ok(loaded.collection.ghosts.includes('ghost_musicbox'));
  assert.ok(loaded.collection.guests.length >= 1);
});

test('Phase B: playerAvatar sanitizes hostile input, migrates numeric indices, stays compact, and preserves legacy v3 saves', () => {
  const store = make(memory());
  let s = newGame(cfg);
  assert.equal(s.playerAvatar.created, false);

  s = setPlayerAvatar(s, {
    name: '  คุณเจ้านายโรงแรมผีสิงสุดหล่อเท่เกิน16ตัว  ',
    gender: 'm',
    skin: 'honey',
    hair: 'spiky',
    hairColor: 'burgundy',
    outfit: 'bellhop',
    outfitColor: 'emerald',
    accessory: 'monocle',
  });
  assert.equal(s.playerAvatar.created, true);
  assert.equal(s.playerAvatar.gender, 'm');
  assert.equal(s.playerAvatar.outfit, 'bellhop');
  assert.equal(s.playerAvatar.outfitColor, 'emerald');
  assert.ok(s.playerAvatar.name.length <= 16);
  assert.ok(JSON.stringify(s.playerAvatar).length < 180, 'playerAvatar stays compact in save');

  assert.equal(store.save(s), true);
  assert.deepEqual(store.load().playerAvatar, s.playerAvatar);

  // Backward compatibility: legacy numeric indices map cleanly to string IDs
  const fromIdx = sanitizePlayerAvatar({ name: 'ต้น', gender: 'm', skin: 2, hair: 1, hairColor: 3, outfit: 2, outfitColor: 1, accessory: 4, created: true });
  assert.equal(fromIdx.skin, 'honey');
  assert.equal(fromIdx.hair, 'spiky');
  assert.equal(fromIdx.outfit, 'cardigan');
  assert.equal(fromIdx.outfitColor, 'navy');
  assert.equal(fromIdx.accessory, 'bellpin');

  // Hostile/NaN avatar values sanitize safely
  const bad = sanitizePlayerAvatar({ name: '   ', gender: 'alien', skin: NaN, hair: 99, outfit: -5, outfitColor: 'neon', accessory: 'x' }, true);
  assert.equal(bad.name, 'ผู้จัดการ');
  assert.equal(bad.gender, 'f');
  assert.equal(bad.skin, 'warm');
  assert.equal(bad.hair, 'curly');
  assert.equal(bad.outfit, 'suit');
  assert.equal(bad.outfitColor, 'plum');
  assert.equal(bad.accessory, 'bellpin');

  // Legacy v3 save without playerAvatar defaults to created: true
  const legacy = sanitizeState(cfg, { night: 3, rooms: 2 });
  assert.equal(legacy.playerAvatar.created, true);
});

test('Phase C: Meta-Save v4 migrates v3 cleanly and NG+ carries over only codex/avatar/perks (not money or rooms)', () => {
  const backend = memory();
  const v3Payload = JSON.stringify({
    v: 3,
    game: 'oops',
    data: {
      night: 42,
      wallet: { money: 250000, fear: 180000 },
      lifetime: { money: 5200000, fear: 5100000 },
      seals: 5,
      rooms: 8,
      luxury: 3,
      furniture: { bed: 3, lamp: 3, comfort: 2, decor: 2 },
      collection: { guests: ['guest_normal', 'guest_reviewer', 'guest_heir'], ghosts: ['ghost_basic', 'ghost_mirror'] },
      playerAvatar: { name: 'มุก', gender: 'f', skin: 'honey', hair: 'wavy', hairColor: 'burgundy', outfit: 'bellhop', outfitColor: 'emerald', accessory: 'beret', created: true },
      endings: ['partners'],
    },
  });
  backend.setItem('papercut:oops', v3Payload);
  const store = make(backend);
  const loaded = store.load();
  assert.equal(loaded.meta.cycle, 0);
  assert.equal(loaded.meta.perks.warp, false);
  assert.equal(backend.getItem('papercut:oops:backup-v3'), v3Payload, 'v3 -> v4 migration keeps backup');

  // New game cannot start NG+ yet
  const fresh = newGame(cfg);
  assert.equal(canStartNewGamePlus(cfg, fresh), false);
  assert.equal(startNewGamePlus(cfg, fresh), fresh);

  // Completed run can start NG+
  assert.equal(canStartNewGamePlus(cfg, loaded), true);
  const ng1 = startNewGamePlus(cfg, loaded);
  assert.equal(ng1.meta.cycle, 1);
  assert.equal(ng1.meta.perks.warp, true);
  assert.equal(ng1.meta.perks.moneyBonus, 0.08);
  assert.equal(ng1.meta.perks.fearBonus, 0.08);

  // Carried over: codex, avatar, endings
  assert.ok(ng1.collection.guests.includes('guest_heir'));
  assert.ok(ng1.collection.ghosts.includes('ghost_mirror'));
  assert.equal(ng1.playerAvatar.name, 'มุก');
  assert.equal(ng1.playerAvatar.outfit, 'bellhop');
  assert.equal(ng1.playerAvatar.created, true);
  assert.ok(ng1.endings.includes('partners'));

  // NOT carried over: money, fear, rooms, furniture, seals, night
  assert.equal(ng1.night, 0);
  assert.equal(ng1.seals, 0);
  assert.equal(ng1.wallet.money, 0);
  assert.equal(ng1.wallet.fear, 0);
  assert.equal(ng1.lifetime.money, 0);
  assert.equal(ng1.lifetime.fear, 0);
  assert.equal(ng1.rooms, cfg.start.rooms);
  assert.equal(ng1.furniture.bed, 0);

  // NG+ perk increases night output cleanly with no NaN
  const r0 = nightResult(cfg, fresh);
  const r1 = nightResult(cfg, ng1);
  assert.ok(r1.money > r0.money && Number.isFinite(r1.money));
  assert.ok(r1.fear > r0.fear && Number.isFinite(r1.fear));

  // Perk bonus caps cleanly at +24% (3 cycles)
  const ng4 = startNewGamePlus(cfg, { ...ng1, seals: 5, meta: { cycle: 3, perks: { warp: true } } });
  assert.equal(ng4.meta.cycle, 4);
  assert.equal(ng4.meta.perks.moneyBonus, 0.24);
  assert.equal(ng4.meta.perks.fearBonus, 0.24);
});

test('PageFlip engine: resolves direction by dock order and 3 speed tiers cleanly', () => {
  assert.equal(flipDirection('building', 'counter'), 'forward');
  assert.equal(flipDirection('counter', 'ledger'), 'forward');
  assert.equal(flipDirection('ledger', 'showroom'), 'back');
  assert.equal(flipDirection('counter', 'building'), 'back');
  assert.equal(flipTierFor('ledger'), 'full');
  assert.equal(flipTierFor('creator'), 'full');
  assert.equal(flipTierFor('counter'), 'card');
  assert.equal(flipTierFor('showroom'), 'card');
  assert.equal(flipTierFor('tab'), 'tab');
});
