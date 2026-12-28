// Pure logic: no Pixi, no DOM. All numbers come from data/balance.json.
// wallet = spendable. lifetime = seal progress, never goes down.
import {
  MANAGER_ROOM_SLOTS, MANAGER_ROOM_BUFF_CAPS,
  defaultManagerRoom, sanitizeManagerRoom, isManagerRoomItemUnlocked,
  getManagerRoomBuffs, buyManagerRoomItem, equipManagerRoomItem, carryOverManagerRoom,
} from './manager-room.js';
import {
  MANAGER_SKILL_IDS, MANAGER_SKILL_MAX_LEVEL, MANAGER_SKILL_CAPS,
  defaultManagerSkills, sanitizeManagerSkills, isWarpUnlocked, isWarpActive,
  skillForRoomSlot, managerSkillLevel, skillRepresentativeItemId, unlockedManagerSkills,
  syncManagerSkillAfterRoomBuy, equipManagerSkill, toggleManagerWarp,
  getManagerSkillBuffs, carryOverManagerSkills,
} from './manager-skills.js';
import {
  ROOM_DECOR_SLOTS, DEFAULT_ROOM_EQUIPPED, DEFAULT_OWNED_FURNITURE,
  defaultRoomSlotMap, defaultOwnedFurniture, defaultRoomDecorArray,
  sanitizeOwnedFurniture, sanitizeRoomDecor, sanitizeOwnedThemes,
  isRoomFurnUnlocked, getRoomDecor, getRoomDecorBonuses, roomDecorLuxuryLevel,
  buyRoomFurniture, equipRoomFurniture, applyRoomDecorToAll,
  buyOrEquipRoomTheme, migrateLegacyFurnitureToRoomDecor,
} from './room-decor.js';
import { defaultGhostGear, ghostEffects, syncGearUnlocks } from './ghost-gear.js';
import {
  defaultDealState, sanitizeDealState, getDealModifiers, tickDealBuffs,
} from './deals-reviews.js';
import { defaultChaosState } from './chaos-events.js';
import { defaultBanterState } from './narrative-extras.js';
import { defaultLateChallengeState } from './late-challenges.js';
import {
  getQuirkDef, rollGuestQuirk, sanitizeRegularGuests, updateRegularGuests,
  rollRegularArrival, evaluateSpecialRequest,
} from './guest-quirks.js';

export {
  MANAGER_ROOM_SLOTS, MANAGER_ROOM_BUFF_CAPS,
  defaultManagerRoom, sanitizeManagerRoom, isManagerRoomItemUnlocked,
  getManagerRoomBuffs, buyManagerRoomItem, equipManagerRoomItem, carryOverManagerRoom,
  MANAGER_SKILL_IDS, MANAGER_SKILL_MAX_LEVEL, MANAGER_SKILL_CAPS,
  defaultManagerSkills, sanitizeManagerSkills, isWarpUnlocked, isWarpActive,
  skillForRoomSlot, managerSkillLevel, skillRepresentativeItemId, unlockedManagerSkills,
  syncManagerSkillAfterRoomBuy, equipManagerSkill, toggleManagerWarp,
  getManagerSkillBuffs, carryOverManagerSkills,
  ROOM_DECOR_SLOTS, DEFAULT_ROOM_EQUIPPED, DEFAULT_OWNED_FURNITURE,
  defaultRoomSlotMap, defaultOwnedFurniture, defaultRoomDecorArray,
  sanitizeOwnedFurniture, sanitizeRoomDecor, sanitizeOwnedThemes,
  isRoomFurnUnlocked, getRoomDecor, getRoomDecorBonuses, roomDecorLuxuryLevel,
  buyRoomFurniture, equipRoomFurniture, applyRoomDecorToAll,
  buyOrEquipRoomTheme, migrateLegacyFurnitureToRoomDecor,
};

export const GUEST_VARIANT_COUNT = 4;

export const PLAYER_AVATAR_OPTIONS = Object.freeze({
  gender: ['m', 'f'],
  skin: ['ivory', 'warm', 'honey', 'caramel', 'cocoa'],
  hair: ['side', 'spiky', 'bob', 'wavy', 'bun', 'curly'],
  hairColor: ['ink', 'chestnut', 'amber', 'burgundy', 'silver', 'pine'],
  outfit: ['suit', 'vest', 'cardigan', 'bellhop'],
  outfitColor: ['plum', 'navy', 'emerald', 'walnut', 'violet'],
  accessory: ['none', 'glasses', 'monocle', 'beret', 'bellpin'],
});

export const PLAYER_AVATAR_LIMITS = Object.freeze({
  skin: PLAYER_AVATAR_OPTIONS.skin.length,
  hair: PLAYER_AVATAR_OPTIONS.hair.length,
  hairColor: PLAYER_AVATAR_OPTIONS.hairColor.length,
  outfit: PLAYER_AVATAR_OPTIONS.outfit.length,
  outfitColor: PLAYER_AVATAR_OPTIONS.outfitColor.length,
  accessory: PLAYER_AVATAR_OPTIONS.accessory.length,
  maxNameLen: 16,
});

export const DEFAULT_PLAYER_AVATAR = Object.freeze({
  name: 'ผู้จัดการ',
  gender: 'f',
  skin: 'warm',
  hair: 'bob',
  hairColor: 'ink',
  outfit: 'suit',
  outfitColor: 'plum',
  accessory: 'bellpin',
  created: false,
});

export function sanitizePlayerAvatar(raw, fallbackCreated = false) {
  const src = raw && typeof raw === 'object' ? raw : null;
  const pickOption = (list, val, fallback) => {
    if (typeof val === 'string' && list.includes(val)) return val;
    if (typeof val === 'number' && Number.isFinite(val)) {
      return list[Math.min(list.length - 1, Math.max(0, Math.floor(val)))];
    }
    return fallback;
  };
  const rawName = typeof src?.name === 'string' ? src.name.replace(/[\r\n\t]+/g, ' ').trim() : '';
  const name = rawName ? rawName.slice(0, PLAYER_AVATAR_LIMITS.maxNameLen) : DEFAULT_PLAYER_AVATAR.name;
  const gender = src?.gender === 'm' ? 'm' : 'f';
  const defaultHair = gender === 'm' ? 'side' : DEFAULT_PLAYER_AVATAR.hair;
  return {
    name,
    gender,
    skin: pickOption(PLAYER_AVATAR_OPTIONS.skin, src?.skin, DEFAULT_PLAYER_AVATAR.skin),
    hair: pickOption(PLAYER_AVATAR_OPTIONS.hair, src?.hair, defaultHair),
    hairColor: pickOption(PLAYER_AVATAR_OPTIONS.hairColor, src?.hairColor, DEFAULT_PLAYER_AVATAR.hairColor),
    outfit: pickOption(PLAYER_AVATAR_OPTIONS.outfit, src?.outfit, DEFAULT_PLAYER_AVATAR.outfit),
    outfitColor: pickOption(PLAYER_AVATAR_OPTIONS.outfitColor, src?.outfitColor, DEFAULT_PLAYER_AVATAR.outfitColor),
    accessory: pickOption(PLAYER_AVATAR_OPTIONS.accessory, src?.accessory, DEFAULT_PLAYER_AVATAR.accessory),
    created: src ? Boolean(src.created) : Boolean(fallbackCreated),
  };
}

// cycle = rounds started after the first one. finished = rounds completed: always cycle, or cycle + 1 once this round is done.
export const DEFAULT_META = Object.freeze({
  cycle: 0,
  finished: 0,
  perks: Object.freeze({ warp: false, moneyBonus: 0, fearBonus: 0 }),
});

export function sanitizeMeta(raw) {
  const src = raw && typeof raw === 'object' ? raw : null;
  const cycle = Number.isFinite(src?.cycle) ? Math.min(99, Math.max(0, Math.floor(src.cycle))) : 0;
  const finished = Number.isFinite(src?.finished) && src.finished > cycle ? cycle + 1 : cycle;
  const warp = Boolean(src?.perks?.warp || cycle >= 1);
  const capped = Math.min(3, cycle);
  const bonus = Math.round(capped * 8) / 100; // +8% per NG+ cycle, capped at +24%
  return {
    cycle,
    finished,
    perks: {
      warp,
      moneyBonus: bonus,
      fearBonus: bonus,
    },
  };
}

export function setPlayerAvatar(s, patch) {
  const merged = { ...(s?.playerAvatar ?? DEFAULT_PLAYER_AVATAR), ...(patch ?? {}), created: true };
  return { ...s, playerAvatar: sanitizePlayerAvatar(merged, true) };
}

export function normGuestVariant(v) {
  return Number.isFinite(v) ? (((Math.floor(v) % GUEST_VARIANT_COUNT) + GUEST_VARIANT_COUNT) % GUEST_VARIANT_COUNT) : 0;
}

export function guestVariantFor(roomIndex, night = 0) {
  return normGuestVariant((roomIndex | 0) * 3 + (night | 0));
}

export function newGame(cfg) {
  const traits = cfg.traits ?? ['dark', 'sound', 'doll', 'mirror'];
  const ghostRoster = [];
  let uid = 1;
  for (const [type, n] of Object.entries(cfg.start.ghosts)) {
    for (let i = 0; i < n; i++) {
      ghostRoster.push({
        uid: `g${uid}`,
        type,
        level: 1,
        trait: traits[(uid - 1) % traits.length],
        stamina: cfg.stamina.max,
        resting: false,
        floor: -1,
      });
      uid++;
    }
  }
  const startLux = cfg.start.luxury ?? 0;
  const base = {
    night: 0,
    seals: 0,
    rooms: cfg.start.rooms,
    luxury: startLux,
    furniture: { bed: startLux, lamp: startLux, comfort: startLux, decor: startLux },
  };
  const roomStays = Array.from({ length: cfg.start.rooms }, (_, i) => {
    const guestTier = baseGuestTier(cfg, base, i);
    const quirk = rollGuestQuirk(cfg?.guestQuirks, i, 0, guestTier);
    const qDef = getQuirkDef(cfg?.guestQuirks, quirk);
    const stayLeft = Math.max(1, Math.min(5, (2 + (i % 3)) + (qDef?.stayDelta ?? 0)));
    return {
      stayLeft,
      rateMult: 1,
      fearMult: 1,
      guestTier,
      variant: guestVariantFor(i, 0),
      ...(quirk ? { quirk } : {}),
    };
  });
  return {
    night: 0,
    wallet: { money: 0, fear: 0 },
    lifetime: { money: 0, fear: 0 },
    seals: 0,
    rooms: cfg.start.rooms,
    luxury: startLux,
    furniture: { bed: startLux, lamp: startLux, comfort: startLux, decor: startLux },
    ownedFurniture: defaultOwnedFurniture(cfg?.roomFurniture ?? null),
    roomDecor: defaultRoomDecorArray(cfg.start.rooms, cfg?.roomFurniture ?? null),
    ownedThemes: ['classic'],
    roomThemes: Array.from({ length: cfg.start.rooms }, () => 'classic'),
    roomStays,
    counterQueue: Array.from({ length: Math.min(cfg.start.rooms, cfg.counter?.maxQueuePerNight ?? 4) }, (_, i) => ({
      roomIndex: i,
      kind: 'regular',
      guestTier: roomStays[i].guestTier,
      variant: roomStays[i].variant,
      ...(roomStays[i].quirk ? { quirk: roomStays[i].quirk } : {}),
    })),
    regularGuests: [],
    activeEvent: { id: null, nightsLeft: 0 },
    ghostBoosts: {},
    decorLevel: cfg.start.decorLevel ?? 0,
    ghostRoster,
    nextGhostUid: uid,
    collection: {
      guests: [...new Set(roomStays.map((r) => r.guestTier))],
      ghosts: [...new Set(ghostRoster.map((g) => g.type))],
    },
    playerAvatar: { ...DEFAULT_PLAYER_AVATAR },
    managerRoom: defaultManagerRoom(cfg?.managerRoom ?? null),
    managerSkills: defaultManagerSkills(),
    ghostGear: defaultGhostGear(),
    dealState: defaultDealState(),
    chaosState: defaultChaosState(),
    banterState: defaultBanterState(),
    lateChallengeState: defaultLateChallengeState(),
    meta: sanitizeMeta(null),
    endings: [],
  };
}

export function isConditionMet(cfg, s, entry) {
  if (!entry) return false;
  const open = unlocked(cfg, s);
  if (entry.requires && !open.has(entry.requires)) return false;
  const cond = entry.unlockBy;
  if (!cond) return true;
  if (Number.isFinite(cond.seal) && (s.seals ?? 0) < cond.seal) return false;
  if (Number.isFinite(cond.rooms) && (s.rooms ?? 0) < cond.rooms) return false;
  if (cond.theme && !(Array.isArray(s.roomThemes) && s.roomThemes.includes(cond.theme))) return false;
  if (cond.furniture && typeof cond.furniture === 'object') {
    const fl = furnitureLevels(s);
    const ownedSet = new Set(Array.isArray(s?.ownedFurniture) ? s.ownedFurniture : []);
    const catalog = Array.isArray(cfg?.roomFurniture?.items) ? cfg.roomFurniture.items : [];
    const slotMap = { bed: ['bed'], lamp: ['lamp'], comfort: ['side', 'window'], decor: ['decor', 'wall'] };
    for (const [part, minLv] of Object.entries(cond.furniture)) {
      let bestLv = fl[part] ?? 0;
      if (ownedSet.size && catalog.length) {
        const slots = slotMap[part] ?? [part];
        for (const it of catalog) {
          if (ownedSet.has(it.id) && slots.includes(it.slot) && Number.isFinite(it.tier)) {
            if (it.tier > bestLv) bestLv = it.tier;
          }
        }
      }
      if (bestLv < minLv) return false;
    }
  }
  if (Number.isFinite(cond.collectionGhosts) && (s?.collection?.ghosts?.length ?? 0) < cond.collectionGhosts) return false;
  if (Number.isFinite(cond.collectionGuests) && (s?.collection?.guests?.length ?? 0) < cond.collectionGuests) return false;
  if (Number.isFinite(cond.endings) && (s?.endings?.length ?? 0) < cond.endings) return false;
  if (Number.isFinite(cond.ngPlusCycle) && (s?.meta?.cycle ?? 0) < cond.ngPlusCycle) return false;
  if (Number.isFinite(cond.finishedRounds) && roundsFinished(s) < cond.finishedRounds) return false;
  return true;
}

export function isGuestUnlocked(cfg, s, guestId) {
  const g = cfg?.guests?.[guestId];
  if (!g) return false;
  if (guestId === 'guest_timid' && effectiveLuxury(cfg, s) < 1 && !s?.collection?.guests?.includes('guest_timid')) {
    return false;
  }
  return isConditionMet(cfg, s, g);
}

export function isGhostUnlocked(cfg, s, ghostId) {
  const g = cfg?.ghosts?.[ghostId];
  if (!g) return false;
  return isConditionMet(cfg, s, g);
}

/** Hidden ghosts do not show in the book until the player has finished enough rounds. */
export const isGhostHinted = (cfg, s, ghostId) => roundsFinished(s) >= (cfg?.ghosts?.[ghostId]?.hintAfterRounds ?? 0);

/** How many of one ghost type the hotel may employ. */
export const maxOfGhostType = (cfg, ghostId) => cfg?.ghosts?.[ghostId]?.maxOwned ?? cfg.maxPerGhostType;

export function mergeCollection(s, guestIds = [], ghostIds = []) {
  const curG = Array.isArray(s?.collection?.guests) ? s.collection.guests : [];
  const curH = Array.isArray(s?.collection?.ghosts) ? s.collection.ghosts : [];
  const nextG = [...new Set([...curG, ...guestIds.filter(Boolean)])];
  const nextH = [...new Set([...curH, ...ghostIds.filter(Boolean)])];
  return { guests: nextG, ghosts: nextH };
}

export function newlyUnlockedCharacters(cfg, prev, next) {
  const guests = Object.keys(cfg?.guests ?? {}).filter((id) => !isGuestUnlocked(cfg, prev, id) && isGuestUnlocked(cfg, next, id));
  const ghosts = Object.keys(cfg?.ghosts ?? {}).filter((id) => !isGhostUnlocked(cfg, prev, id) && isGhostUnlocked(cfg, next, id));
  return { guests, ghosts };
}

export const FURNITURE_PARTS = ['bed', 'lamp', 'comfort', 'decor'];

export function furnitureLevels(s) {
  const f = s?.furniture;
  const fallback = s?.luxury ?? 0;
  if (!f || typeof f !== 'object') {
    return { bed: fallback, lamp: fallback, comfort: fallback, decor: fallback };
  }
  return {
    bed: Number.isFinite(f.bed) ? f.bed : fallback,
    lamp: Number.isFinite(f.lamp) ? f.lamp : fallback,
    comfort: Number.isFinite(f.comfort) ? f.comfort : fallback,
    decor: Number.isFinite(f.decor) ? f.decor : fallback,
  };
}

export function effectiveLuxury(cfg, s) {
  const maxLux = (cfg?.luxury?.mix?.length ?? 7) - 1;
  const fl = furnitureLevels(s);
  const avg = Math.floor((fl.bed + fl.lamp + fl.comfort + fl.decor) / 4);
  return Math.max(0, Math.min(maxLux, Math.max(s?.luxury ?? 0, avg)));
}

export function lobbyTierForState(cfg, s) {
  const lux = effectiveLuxury(cfg, s);
  if (lux >= 4) return 2;
  if (lux >= 2) return 1;
  return 0;
}

export function unlocked(cfg, s) {
  return new Set(cfg.seals.slice(0, s.seals).flatMap((x) => x.unlocks));
}

export function maxRooms(cfg, s) {
  const open = unlocked(cfg, s);
  return cfg.rooms.startMax + cfg.rooms.floorUnlocks.filter((f) => open.has(f)).length * cfg.rooms.perFloor;
}

export function maxGhostCount(cfg, s) {
  const cap = cfg?.ghostCap;
  const skillBonus = getManagerSkillBuffs(cfg, s).ghostCapBonus ?? 0;
  if (!cap) return 18 + skillBonus;
  const open = unlocked(cfg, s);
  const extraFloors = cfg.rooms.floorUnlocks.filter((f) => open.has(f)).length;
  const computed = (cap.base ?? 4) + extraFloors * (cap.perFloor ?? 3);
  return Math.min(cap.max ?? 18, Math.max(1, computed)) + skillBonus;
}

export function ghostPassive(cfg, type) {
  const p = cfg?.ghosts?.[type]?.passive;
  return p && typeof p === 'object' ? p : null;
}

/**
 * Deterministic check of whether a ghost's signature passive skill fired on this scare.
 * Zero Math.random(), zero balance inflation — drives diegetic VFX/animations on the building.
 */
export function evalGhostScareSkill(cfg, ghostType, ctx = {}) {
  const def = cfg?.ghosts?.[ghostType];
  const p = def?.passive;
  const anim = def?.scareAnim ?? {};
  const style = anim.style ?? 'peek_puff';
  const skillTag = anim.skillTag ?? p?.name ?? '';
  if (!p) return { skillTriggered: false, skillTag: '', scareStyle: style };

  const {
    matched = false,
    themeMatched = false,
    floorMatch = false,
    combo = false,
    ratio = 0,
    hitIndex = 0,
    baseTargets = def?.targets ?? 3,
    nerve = 0,
  } = ctx;

  let skillTriggered = false;
  if (p.phobiaBonusPct > 0) skillTriggered = Boolean(matched);
  else if (p.floorFearPct > 0) skillTriggered = Boolean(floorMatch);
  else if (p.themeBonusPct > 0) skillTriggered = Boolean(themeMatched);
  else if (p.comboBonusPct > 0) skillTriggered = Boolean(combo);
  else if (p.tipBonusPct > 0) skillTriggered = ratio >= 0.55;
  else if (p.nervePiercePct > 0) skillTriggered = nerve >= 200 || ratio >= 0.5;
  else if (p.extraTargets > 0) skillTriggered = hitIndex >= baseTargets;
  else if (p.collectMoneyPct > 0 || p.collectFearPct > 0) skillTriggered = true;
  else if (p.staminaCostDelta < 0 || p.restRecoverBonus > 0) skillTriggered = hitIndex === 0;

  return { skillTriggered, skillTag: skillTriggered ? skillTag : '', scareStyle: style };
}

export function baseGuestTier(cfg, s, roomIndex) {
  const lux = effectiveLuxury(cfg, s);
  const baseMix = Object.entries(cfg.luxury.mix[lux]);
  const skillSpecialMult = 1 + (getManagerSkillBuffs(cfg, s).specialGuestWeightPct ?? 0);
  const extras = Object.entries(cfg.guests)
    .filter(([id, g]) => g.unlockBy && isConditionMet(cfg, s, g))
    .map(([id]) => [id, 0.38 * skillSpecialMult]);
  const pool = [...baseMix, ...extras];
  const totalW = pool.reduce((sum, [, w]) => sum + w, 0);
  const nightShift = (s?.night ?? 0) * 0.3819660113;
  let at = ((((roomIndex + 0.5 + nightShift) * 0.6180339887) % 1) * totalW);
  let picked = pool.at(-1)[0];
  for (const [id, w] of pool) {
    at -= w;
    if (at <= 0) { picked = id; break; }
  }
  const g = cfg.guests[picked];
  return isConditionMet(cfg, s, g) ? picked : 'guest_timid';
}

export function roomGuestTier(cfg, s, roomIndex) {
  const stayTier = s?.roomStays?.[roomIndex]?.guestTier;
  if (stayTier && cfg?.guests?.[stayTier]) return stayTier;
  return baseGuestTier(cfg, s, roomIndex);
}

export function roomGuestLook(cfg, s, roomIndex) {
  const st = s?.roomStays?.[roomIndex];
  const guestTier = st?.guestTier && cfg?.guests?.[st.guestTier]
    ? st.guestTier
    : baseGuestTier(cfg, s, roomIndex);
  const variant = Number.isInteger(st?.variant)
    ? normGuestVariant(st.variant)
    : guestVariantFor(roomIndex, 0);
  return { guestTier, variant };
}

export function guestTiersForState(cfg, s) {
  return Array.from({ length: s.rooms }, (_, i) => roomGuestTier(cfg, s, i));
}

export function staminaMultiplier(cfg, stamina) {
  if (stamina <= 0) return cfg.stamina.exhaustedMult;
  if (stamina < cfg.stamina.tiredAt) return cfg.stamina.tiredMult;
  return 1;
}

export function ghostPower(cfg, g) {
  const base = cfg.ghosts[g.type].power;
  const lvMult = 1 + cfg.ghostLevel.powerPerLevel * (g.level - 1);
  return base * lvMult * staminaMultiplier(cfg, g.stamina);
}

export function scareValue(power, guest) {
  return Math.min(guest.fearCap, power * Math.min(1, power / guest.nerve));
}

export function nightResult(cfg, s, eventDef = null) {
  const open = unlocked(cfg, s);
  const lux = effectiveLuxury(cfg, s);
  const luxMult = cfg.luxury.rateMult[lux];
  const fl = furnitureLevels(s);
  const furnCfg = cfg.furniture ?? {};
  let furnRateMult = 1;
  let furnFearMult = 1;
  for (const part of FURNITURE_PARTS) {
    const fc = furnCfg[part];
    if (!fc) continue;
    furnRateMult += (fl[part] ?? 0) * (fc.ratePerLevel ?? 0);
    furnFearMult += (fl[part] ?? 0) * (fc.fearPerLevel ?? 0);
  }
  const decorRateMult = 1 + (s.decorLevel ?? 0) * cfg.decor.ratePerLevel;
  const decorFearMult = 1 + (s.decorLevel ?? 0) * cfg.decor.fearPerLevel;
  const evRateMult = eventDef?.rateMult ?? 1;
  const evFearMult = eventDef?.fearMult ?? 1;
  const evNerveMult = eventDef?.nerveMult ?? 1;
  const evViralTipMult = eventDef?.viralTipMult ?? 1;
  const evTraitBoosts = eventDef?.traitBoosts && typeof eventDef.traitBoosts === 'object' ? eventDef.traitBoosts : {};
  const boosts = s.ghostBoosts ?? {};
  const dealMod = getDealModifiers(s);
  const side = laggingSide(cfg, s);

  const activeGhosts = s.ghostRoster
    .filter((g) => !g.resting)
    .map((g) => {
      const fx = ghostEffects(cfg, g); // own skill + worn gear
      // Debt collector: helps whichever side of this instalment is behind.
      const collect = side === 'fear' ? (fx.collectFearPct ?? 0) : 0;
      if (collect) fx.fearCapPct = (fx.fearCapPct ?? 0) + collect;
      if (side === 'money') fx.tipBonusPct = (fx.tipBonusPct ?? 0) + (fx.collectMoneyPct ?? 0);
      return {
        ...g,
        fx,
        power: ghostPower(cfg, g) * (1 + collect) * (boosts[g.uid]?.fearMult ?? 1),
        left: cfg.ghosts[g.type].targets + (fx.extraTargets ?? 0) + dealMod.bonusTargets,
      };
    })
    .sort((a, b) => b.power - a.power);

  const activeTypes = new Set(activeGhosts.map((g) => g.type));
  const combo = open.has(cfg.combo.requires) && activeTypes.size >= cfg.combo.minTypes;
  const comboMult = combo ? cfg.combo.fearMult : 1;

  const roomList = Array.from({ length: s.rooms }, (_, i) => {
    const guestId = roomGuestTier(cfg, s, i);
    const baseGuest = cfg.guests[guestId];
    const stay = s.roomStays?.[i];
    const quirk = getQuirkDef(cfg?.guestQuirks, stay?.quirk);
    const nerveMultTotal = evNerveMult * (quirk?.nerveMult ?? 1);
    const guest = nerveMultTotal !== 1 ? { ...baseGuest, nerve: baseGuest.nerve * nerveMultTotal } : baseGuest;
    const themeId = s.roomThemes?.[i] ?? 'classic';
    const theme = cfg.themes[themeId] ?? cfg.themes.classic;
    const stayRate = (Number.isFinite(stay?.rateMult) ? stay.rateMult : 1) * (quirk?.rateMult ?? 1);
    const stayFear = (Number.isFinite(stay?.fearMult) ? stay.fearMult : 1) * (quirk?.fearMult ?? 1);
    const floor = Math.floor(i / cfg.rooms.perFloor);
    const themeMatches = Boolean(theme.trait && theme.trait === guest.phobia);
    const rDecor = getRoomDecorBonuses(cfg?.roomFurniture, s, i);
    const rent = guest.rate * luxMult * theme.rateMult * decorRateMult * furnRateMult * (1 + rDecor.ratePct) * stayRate * evRateMult;
    const fearScale = theme.fearMult * (themeMatches ? cfg.themeMatchMult : 1) * decorFearMult * furnFearMult * (1 + rDecor.fearPct) * stayFear * evFearMult;
    return { index: i, floor, guestId, guest, stay, quirk, themeId, theme, themeMatches, rent, fearScale, scared: false };
  });

  let money = 0;
  let fear = 0;
  const scares = [];

  for (const r of roomList) money += r.rent;

  const roomBuffs = getManagerRoomBuffs(cfg?.managerRoom, s);
  const skillBuffs = getManagerSkillBuffs(cfg, s);

  // Assign each active ghost to its best available rooms (preferred floor > phobia match > highest fearCap).
  for (const g of activeGhosts) {
    const p = g.fx;
    const ghostComboMult = combo ? (comboMult + (p?.comboBonusPct ?? 0)) : 1;
    const nerveMult = Math.max(0.45, 1 - (p?.nervePiercePct ?? 0) - skillBuffs.nervePiercePct);
    // Skills also raise the ceiling of what a guest can feel. Without this, a strong ghost already sits
    // at the guest's fearCap and every skill or gear bonus is worth 0.
    const capMultFor = (phobiaMatch, floorScale) => 1
      + (p.fearCapPct ?? 0)
      + (phobiaMatch ? ((p.phobiaBonusPct ?? 0) + skillBuffs.phobiaBonusPct) : 0)
      + (p.floorFearPct ?? 0) * floorScale
      + (combo ? (p.comboBonusPct ?? 0) : 0)
      + ((p.nervePiercePct ?? 0) + skillBuffs.nervePiercePct) * 0.6;
    const baseTargets = cfg?.ghosts?.[g.type]?.targets ?? 3;
    let hitIndex = 0;
    while (g.left > 0) {
      let best = null;
      let bestScore = -1;
      for (const r of roomList) {
        if (r.scared) continue;
        const floorMatch = g.floor >= 0 && r.floor === g.floor ? 1 : 0;
        const floorScale = floorMatch ? 1 : (g.floor < 0 ? 0.5 : 0);
        const phobiaMatch = g.trait === r.guest.phobia ? 1 : 0;
        const pMult = (phobiaMatch ? (cfg.phobiaMatchMult + (p?.phobiaBonusPct ?? 0) + skillBuffs.phobiaBonusPct) : 1)
          * (1 + (p?.floorFearPct ?? 0) * floorScale);
        const effPower = g.power * pMult;
        const fearCap = r.guest.fearCap * capMultFor(phobiaMatch, floorScale);
        const adjGuest = { ...r.guest, nerve: r.guest.nerve * nerveMult, fearCap };
        const traitEvMult = (phobiaMatch || r.themeMatches)
          ? (dealMod.traitBoosts[r.guest.phobia] ?? 1) * (evTraitBoosts[r.guest.phobia] ?? 1)
          : 1;
        const quirkTraitMult = (r.quirk?.traitBonus?.includes(g.trait) ? (r.quirk.traitMult ?? 1) : 1);
        const tScale = r.fearScale * (r.themeMatches ? (1 + (p?.themeBonusPct ?? 0)) : 1) * traitEvMult * quirkTraitMult;
        const estFear = Math.min(fearCap * tScale, scareValue(effPower, adjGuest) * tScale * ghostComboMult);
        const score = (floorMatch ? 1e9 : 0) + estFear * (phobiaMatch ? 1.1 : 1);
        if (score > bestScore) { bestScore = score; best = r; }
      }
      if (!best) break;
      best.scared = true;
      g.left--;
      const floorMatch = g.floor >= 0 && best.floor === g.floor;
      const floorScale = floorMatch ? 1 : (g.floor < 0 ? 0.5 : 0);
      const matched = g.trait === best.guest.phobia;
      const pMult = (matched ? (cfg.phobiaMatchMult + (p?.phobiaBonusPct ?? 0) + skillBuffs.phobiaBonusPct) : 1)
        * (1 + (p?.floorFearPct ?? 0) * floorScale);
      const effPower = g.power * pMult;
      const fearCap = best.guest.fearCap * capMultFor(matched, floorScale);
      const adjGuest = { ...best.guest, nerve: best.guest.nerve * nerveMult, fearCap };
      const traitEvMult = (matched || best.themeMatches)
        ? (dealMod.traitBoosts[best.guest.phobia] ?? 1) * (evTraitBoosts[best.guest.phobia] ?? 1)
        : 1;
      const quirkTraitMult = (best.quirk?.traitBonus?.includes(g.trait) ? (best.quirk.traitMult ?? 1) : 1);
      const tScale = best.fearScale * (best.themeMatches ? (1 + (p?.themeBonusPct ?? 0)) : 1) * traitEvMult * quirkTraitMult;
      const maxFear = best.guest.fearCap * tScale;
      const got = Math.min(fearCap * tScale, scareValue(effPower, adjGuest) * tScale * ghostComboMult);
      fear += got;
      // Cross-loop (ghosts -> money): well scared guests post viral clips and tip.
      const ratio = maxFear > 0 ? Math.min(1, got / maxFear) : 0;
      const quirkTip = matched ? (best.quirk?.tipBonusPct ?? 0) : 0;
      money += best.rent * ((cfg.viralTipRate ?? 0.6) + roomBuffs.viralTipPct + skillBuffs.viralTipPct + (p?.tipBonusPct ?? 0) + quirkTip) * dealMod.viralTipMult * evViralTipMult * ratio;
      const sig = evalGhostScareSkill(cfg, g.type, {
        matched,
        themeMatched: best.themeMatches,
        floorMatch,
        combo,
        ratio,
        hitIndex,
        baseTargets,
        nerve: best.guest.nerve ?? 0,
      });
      hitIndex++;
      scares.push({
        room: best.index,
        ghostUid: g.uid,
        ghostType: g.type,
        fear: Math.round(got),
        matched,
        themeMatched: best.themeMatches,
        skillTriggered: sig.skillTriggered,
        skillTag: sig.skillTag,
        scareStyle: sig.scareStyle,
      });
    }
  }

  // Evaluate Special Requests from returning Regular Guests
  const reqRatePct = cfg?.guestQuirks?.requestBonus?.ratePct ?? 0.25;
  const reqFearPct = cfg?.guestQuirks?.requestBonus?.fearPct ?? 0.15;
  let fulfilledRequests = 0;
  for (const r of roomList) {
    if (!r.stay?.request) continue;
    const sc = scares.find((x) => x.room === r.index) ?? null;
    if (evaluateSpecialRequest(cfg, s, r.index, r.stay, sc)) {
      fulfilledRequests++;
      money += r.rent * reqRatePct;
      if (sc?.fear > 0) fear += sc.fear * reqFearPct;
    }
  }

  const ngMoneyMult = (1 + (s.meta?.perks?.moneyBonus ?? 0) + roomBuffs.moneyPct + skillBuffs.moneyPct + skillBuffs.reviewMoneyBonusPct + (dealMod.reviewMoneyBonusPct ?? 0)) * dealMod.moneyMult;
  const ngFearMult = (1 + (s.meta?.perks?.fearBonus ?? 0) + roomBuffs.fearPct) * dealMod.fearMult;
  return { money: Math.round(money * ngMoneyMult), fear: Math.round(fear * ngFearMult), scares, fulfilledRequests };
}

/** Which half of the current instalment is further from its goal: 'money' or 'fear' (a tie counts as money). */
export function laggingSide(cfg, s) {
  const goal = cfg.seals[Math.min(s.seals ?? 0, cfg.seals.length - 1)];
  return s.lifetime.fear / goal.fear < s.lifetime.money / goal.money ? 'fear' : 'money';
}

export function checkSeals(cfg, s) {
  let seals = s.seals;
  while (seals < cfg.seals.length &&
         s.lifetime.money >= cfg.seals[seals].money &&
         s.lifetime.fear >= cfg.seals[seals].fear) seals++;
  const next = { ...s, seals };
  return seals >= cfg.seals.length ? finishRound(next) : next;
}

export const roundsFinished = (s) => s?.meta?.finished ?? s?.meta?.cycle ?? 0;
export const isRoundFinished = (s) => roundsFinished(s) > (s?.meta?.cycle ?? 0);
function finishRound(s) {
  return isRoundFinished(s) ? s : { ...s, meta: sanitizeMeta({ ...s.meta, finished: (s.meta?.cycle ?? 0) + 1 }) };
}

/** Closes the contract with the ending that is on offer now. Endings from earlier rounds do not finish this one. */
export function claimEnding(cfg, s, ending) {
  if (!ending || ending !== availableEnding(cfg, s)) return s;
  const endings = s.endings ?? [];
  return finishRound(endings.includes(ending) ? s : { ...s, endings: [...endings, ending] });
}

export function activeEventDef(eventsCfg, s) {
  if (!eventsCfg?.events?.length || !s?.activeEvent?.id || (s.activeEvent.nightsLeft ?? 0) <= 0) return null;
  return eventsCfg.events.find((e) => e.id === s.activeEvent.id) ?? null;
}

export function upcomingEventDef(eventsCfg, night) {
  if (!eventsCfg?.events?.length) return null;
  const nextNight = night + 1;
  for (const ev of eventsCfg.events) {
    if (nextNight >= ev.startNight && (nextNight - ev.startNight) % ev.intervalNights === 0) return ev;
  }
  return null;
}

export function runNight(cfg, s, eventsCfg = null) {
  const evDef = activeEventDef(eventsCfg, s);
  const r = nightResult(cfg, s, evDef);
  const scaredBy = new Set(r.scares.map((sc) => sc.ghostUid));
  const dealMod = getDealModifiers(s);
  const staminaMult = (evDef?.staminaCostMult ?? 1) * dealMod.staminaCostMult;
  const dealTick = tickDealBuffs(s, { allRoomsScared: r.scares.length >= s.rooms });
  const roomBuffs = getManagerRoomBuffs(cfg?.managerRoom, s);
  const skillBuffs = getManagerSkillBuffs(cfg, s);
  const restRecover = cfg.stamina.restRecover + roomBuffs.staminaRegen + skillBuffs.staminaRegen;
  const nextRoster = s.ghostRoster.map((g) => {
    const p = ghostEffects(cfg, g);
    const recover = restRecover + (p?.restRecoverBonus ?? 0);
    if (g.resting) {
      const stamina = Math.min(cfg.stamina.max, g.stamina + recover);
      return { ...g, stamina, resting: stamina < cfg.stamina.max };
    }
    if (scaredBy.has(g.uid)) {
      const baseDrain = Math.max(4, cfg.stamina.costPerNight + (p?.staminaCostDelta ?? 0) + skillBuffs.staminaCostDelta);
      const drain = Math.round(baseDrain * staminaMult);
      return { ...g, stamina: Math.max(0, g.stamina - drain) };
    }
    return { ...g, stamina: Math.min(cfg.stamina.max, g.stamina + Math.round(recover * 0.4)) };
  });

  const nextNight = s.night + 1;
  // Advance holiday / seasonal event calendar
  let nextEvent = { id: null, nightsLeft: 0 };
  if (s.activeEvent?.id && (s.activeEvent.nightsLeft ?? 0) > 1) {
    nextEvent = { id: s.activeEvent.id, nightsLeft: s.activeEvent.nightsLeft - 1 };
  } else if (eventsCfg?.events?.length) {
    for (const ev of eventsCfg.events) {
      if (nextNight >= ev.startNight && (nextNight - ev.startNight) % ev.intervalNights === 0) {
        nextEvent = { id: ev.id, nightsLeft: ev.durationNights };
        break;
      }
    }
  }

  // Decrement staggered multi-night stays & cap counter queue at <= maxQueuePerNight (4)
  const maxQ = cfg.counter?.maxQueuePerNight ?? 4;
  const defaultStay = cfg.counter?.defaultStayNights ?? 3;
  const prevStays = Array.isArray(s.roomStays) ? s.roomStays : [];
  const nextRegulars = updateRegularGuests(cfg, s.regularGuests, prevStays, r.scares, nextNight);
  const nextStateForRoll = { ...s, night: nextNight, regularGuests: nextRegulars };
  const nextStays = [];
  const dueRooms = [];
  for (let i = 0; i < s.rooms; i++) {
    const prev = prevStays[i] ?? {
      stayLeft: 2 + (i % 3),
      rateMult: 1,
      fearMult: 1,
      guestTier: baseGuestTier(cfg, s, i),
      variant: guestVariantFor(i, s.night ?? 0),
    };
    const left = (prev.stayLeft ?? defaultStay) - 1;
    if (left <= 0) {
      dueRooms.push(i);
      const regArrival = rollRegularArrival(cfg, cfg?.guestQuirks, nextStateForRoll, i, nextNight);
      const guestTier = regArrival ? regArrival.guestTier : baseGuestTier(cfg, nextStateForRoll, i);
      const variant = regArrival ? regArrival.variant : guestVariantFor(i, nextNight);
      const quirk = rollGuestQuirk(cfg?.guestQuirks, i, nextNight, guestTier);
      const qDef = getQuirkDef(cfg?.guestQuirks, quirk);
      const stayLeft = Math.max(1, Math.min(5, (2 + ((i + nextNight) % 3)) + (qDef?.stayDelta ?? 0)));
      nextStays.push({
        stayLeft,
        rateMult: 1,
        fearMult: 1,
        guestTier,
        variant,
        ...(quirk ? { quirk } : {}),
        ...(regArrival ? { isRegular: true, visits: regArrival.visits, request: regArrival.request } : {}),
      });
    } else {
      nextStays.push({
        ...prev,
        stayLeft: left,
        guestTier: prev.guestTier && cfg.guests[prev.guestTier] ? prev.guestTier : baseGuestTier(cfg, s, i),
        variant: Number.isInteger(prev.variant) ? normGuestVariant(prev.variant) : guestVariantFor(i, 0),
      });
    }
  }

  const nextQueue = [];
  const nextEvDef = nextEvent.id && eventsCfg?.events?.length
    ? eventsCfg.events.find((e) => e.id === nextEvent.id) ?? null
    : null;
  if (nextEvent.id && Boolean(nextEvDef?.groupCheckIn)) {
    const holRoom = dueRooms[0] ?? 0;
    const holStay = nextStays[holRoom];
    nextQueue.push({
      roomIndex: holRoom,
      kind: 'holiday',
      eventId: nextEvent.id,
      guestTier: holStay?.guestTier ?? baseGuestTier(cfg, nextStateForRoll, holRoom),
      variant: Number.isInteger(holStay?.variant) ? normGuestVariant(holStay.variant) : guestVariantFor(holRoom, nextNight),
      ...(holStay?.quirk ? { quirk: holStay.quirk } : {}),
      ...(holStay?.isRegular ? { isRegular: true, visits: holStay.visits, request: holStay.request } : {}),
    });
  }
  for (const rIdx of dueRooms) {
    if (nextQueue.length >= maxQ) break;
    if (nextQueue.some((q) => q.roomIndex === rIdx)) continue;
    const st = nextStays[rIdx];
    nextQueue.push({
      roomIndex: rIdx,
      kind: 'regular',
      guestTier: st?.guestTier ?? baseGuestTier(cfg, nextStateForRoll, rIdx),
      variant: Number.isInteger(st?.variant) ? normGuestVariant(st.variant) : guestVariantFor(rIdx, nextNight),
      ...(st?.quirk ? { quirk: st.quirk } : {}),
      ...(st?.isRegular ? { isRegular: true, visits: st.visits, request: st.request } : {}),
    });
  }

  return syncGearUnlocks(cfg, checkSeals(cfg, {
    ...s,
    night: nextNight,
    wallet: { money: s.wallet.money + r.money + dealTick.betPayout, fear: s.wallet.fear + r.fear },
    lifetime: { money: s.lifetime.money + r.money + dealTick.betPayout, fear: s.lifetime.fear + r.fear },
    ghostRoster: nextRoster,
    roomStays: nextStays,
    counterQueue: nextQueue,
    regularGuests: nextRegulars,
    activeEvent: nextEvent,
    ghostBoosts: {},
    dealState: dealTick.dealState,
    collection: mergeCollection(s, nextStays.map((st) => st.guestTier), nextRoster.map((g) => g.type)),
  }));
}

export function furnitureUpgradeCost(cfg, s, part) {
  const fc = cfg?.furniture?.[part];
  if (!fc) return null;
  const lv = furnitureLevels(s)[part] ?? 0;
  if (lv >= fc.costs.length) return null;
  const discount = getManagerSkillBuffs(cfg, s).buildDiscountPct ?? 0;
  return Math.max(1, Math.round(fc.costs[lv] * (1 - discount)));
}

export function buyFurniture(cfg, s, part) {
  const cost = furnitureUpgradeCost(cfg, s, part);
  if (cost === null || s.wallet.money < cost) return s;
  const fl = furnitureLevels(s);
  const nextFurn = { ...fl, [part]: fl[part] + 1 };
  const nextAvg = Math.floor((nextFurn.bed + nextFurn.lamp + nextFurn.comfort + nextFurn.decor) / 4);
  return {
    ...s,
    furniture: nextFurn,
    luxury: Math.max(s.luxury ?? 0, Math.min(cfg.luxury.costs.length, nextAvg)),
    wallet: { ...s.wallet, money: s.wallet.money - cost },
  };
}

export function applyCounterChoice(cfg, s, queueIndex, choice) {
  const q = Array.isArray(s.counterQueue) ? s.counterQueue : [];
  const entry = q[queueIndex];
  if (!entry) return s;
  const eff = choice?.effect ?? {};
  const clamp = (v, lo, hi, fb) => (Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : fb);
  const rateMult = clamp(eff.rateMult, 0.75, 1.45, 1);
  const fearMult = clamp(eff.fearMult, 0.75, 1.45, 1);
  const stayNights = Math.round(clamp(eff.stayNights, 2, 4, cfg.counter?.defaultStayNights ?? 3));
  const fillCount = Math.round(clamp(eff.fillRooms, 1, 4, 1));

  const leadTier = entry.guestTier && cfg?.guests?.[entry.guestTier]
    ? entry.guestTier
    : baseGuestTier(cfg, s, entry.roomIndex);
  const leadVariant = Number.isInteger(entry.variant)
    ? normGuestVariant(entry.variant)
    : guestVariantFor(entry.roomIndex, s.night ?? 0);

  const nextStays = Array.from({ length: s.rooms }, (_, i) => {
    const cur = s.roomStays?.[i];
    return {
      stayLeft: cur?.stayLeft ?? 2,
      rateMult: cur?.rateMult ?? 1,
      fearMult: cur?.fearMult ?? 1,
      guestTier: cur?.guestTier && cfg?.guests?.[cur.guestTier] ? cur.guestTier : baseGuestTier(cfg, s, i),
      variant: Number.isInteger(cur?.variant) ? normGuestVariant(cur.variant) : guestVariantFor(i, 0),
      ...(cur?.checkedIn ? { checkedIn: true } : {}),
      ...(cur?.quirk ? { quirk: cur.quirk } : {}),
      ...(cur?.isRegular ? { isRegular: true, visits: cur.visits ?? 2, ...(cur.request ? { request: cur.request } : {}) } : {}),
    };
  });
  const qDef = getQuirkDef(cfg?.guestQuirks, entry.quirk);
  const adjStayNights = Math.max(1, Math.min(5, stayNights + (qDef?.stayDelta ?? 0)));
  for (let k = 0; k < fillCount; k++) {
    const targetRoom = (entry.roomIndex + k) % Math.max(1, s.rooms);
    nextStays[targetRoom] = {
      stayLeft: adjStayNights,
      rateMult,
      fearMult,
      guestTier: leadTier,
      variant: k === 0 ? leadVariant : normGuestVariant(leadVariant + k),
      checkedIn: true,
      ...(k === 0 && entry.quirk ? { quirk: entry.quirk } : {}),
      ...(k === 0 && entry.isRegular ? { isRegular: true, visits: entry.visits ?? 2, ...(entry.request ? { request: entry.request } : {}) } : {}),
    };
  }

  let instantMoney = 0;
  if (Number.isFinite(eff.instantMoneyMult) && eff.instantMoneyMult > 0) {
    const baseRate = cfg.guests[leadTier]?.rate ?? 120;
    const luxMult = cfg.luxury.rateMult[effectiveLuxury(cfg, s)];
    instantMoney = Math.round(baseRate * luxMult * clamp(eff.instantMoneyMult, 0, 1.2, 0));
  }

  const nextQueue = q.filter((_, idx) => idx !== queueIndex);
  return checkSeals(cfg, {
    ...s,
    roomStays: nextStays,
    counterQueue: nextQueue,
    wallet: { ...s.wallet, money: s.wallet.money + instantMoney },
    lifetime: { ...s.lifetime, money: s.lifetime.money + instantMoney },
    collection: mergeCollection(s, [leadTier]),
  });
}

export function applyGhostChatChoice(cfg, s, uid, choice) {
  const eff = choice?.effect ?? {};
  const action = eff.action;
  if (action === 'rest') {
    return { ...s, ghostRoster: s.ghostRoster.map((g) => (g.uid === uid ? { ...g, resting: true } : g)) };
  }
  if (action === 'wake') {
    return { ...s, ghostRoster: s.ghostRoster.map((g) => (g.uid === uid ? { ...g, resting: false } : g)) };
  }
  if (action === 'cycle_floor') {
    const target = s.ghostRoster.find((g) => g.uid === uid);
    if (!target) return s;
    const openFloors = [0, 1, 2, 3, 4].filter((fl) => fl === 0 || unlocked(cfg, s).has(cfg.rooms.floorUnlocks[fl - 1]));
    const order = [-1, ...openFloors];
    const nextFloor = order[(order.indexOf(target.floor) + 1) % order.length];
    return setGhostFloor(s, uid, nextFloor);
  }
  if (action === 'train') {
    return buy(cfg, s, { type: 'level', id: s.ghostRoster.find((g) => g.uid === uid)?.type, uid });
  }
  if (action === 'boost') {
    const fm = Number.isFinite(eff.fearMult) ? Math.min(1.4, Math.max(1, eff.fearMult)) : 1.25;
    const delta = Number.isFinite(eff.staminaDelta) ? Math.max(-25, Math.min(25, eff.staminaDelta)) : -10;
    return {
      ...s,
      ghostBoosts: { ...(s.ghostBoosts ?? {}), [uid]: { fearMult: fm } },
      ghostRoster: s.ghostRoster.map((g) => (g.uid === uid
        ? { ...g, resting: false, stamina: Math.max(0, Math.min(cfg.stamina.max, g.stamina + delta)) }
        : g)),
    };
  }
  return s;
}

export function toggleGhostRest(s, uid) {
  return {
    ...s,
    ghostRoster: s.ghostRoster.map((g) => (g.uid === uid ? { ...g, resting: !g.resting } : g)),
  };
}

export function setGhostFloor(s, uid, floor) {
  const clamped = Number.isInteger(floor) && floor >= -1 && floor <= 4 ? floor : -1;
  return {
    ...s,
    ghostRoster: s.ghostRoster.map((g) => (g.uid === uid ? { ...g, floor: clamped } : g)),
  };
}

export function shop(cfg, s) {
  const open = unlocked(cfg, s);
  const items = [];
  const buildDiscount = getManagerSkillBuffs(cfg, s).buildDiscountPct ?? 0;
  const disc = (cost) => Math.max(1, Math.round(cost * (1 - buildDiscount)));

  if (s.rooms < maxRooms(cfg, s)) {
    items.push({
      type: 'room',
      currency: 'money',
      cost: disc(cfg.rooms.baseCost * cfg.rooms.growth ** (s.rooms - cfg.start.rooms)),
    });
  }

  if (s.luxury < cfg.luxury.costs.length) {
    items.push({
      type: 'luxury',
      currency: 'money',
      cost: disc(cfg.luxury.costs[s.luxury]),
    });
  }

  // Room theme upgrades: offer each unlocked theme for the first room that doesn't have an equal/better theme.
  const themeOrder = Object.keys(cfg.themes);
  for (const [themeId, t] of Object.entries(cfg.themes)) {
    if (themeId === 'classic') continue;
    if (t.requires && !open.has(t.requires)) continue;
    const targetRank = themeOrder.indexOf(themeId);
    const roomIndex = s.roomThemes.findIndex((cur) => themeOrder.indexOf(cur) < targetRank);
    if (roomIndex !== -1) {
      items.push({
        type: 'theme',
        id: themeId,
        roomIndex,
        currency: 'money',
        cost: t.cost,
      });
    }
  }

  // Repeatable decor sink.
  if ((s.decorLevel ?? 0) < cfg.decor.max) {
    items.push({
      type: 'decor',
      currency: 'money',
      cost: disc(cfg.decor.baseCost * cfg.decor.growth ** (s.decorLevel ?? 0)),
    });
  }

  // Ghosts: hire new individual ghosts (respecting Global Ghost Cap) + train each owned ghost.
  const canHireMore = s.ghostRoster.length < maxGhostCount(cfg, s);
  for (const [id, g] of Object.entries(cfg.ghosts)) {
    if (!isGhostUnlocked(cfg, s, id)) continue;
    const owned = s.ghostRoster.filter((x) => x.type === id);
    if (canHireMore && owned.length < maxOfGhostType(cfg, id)) {
      items.push({
        type: 'hire',
        id,
        currency: 'fear',
        cost: Math.round(g.hireCost * cfg.hireGrowth ** owned.length),
      });
    }
    for (const member of owned) {
      if (member.level < cfg.ghostLevel.max) {
        items.push({
          type: 'level',
          id,
          uid: member.uid,
          currency: 'fear',
          cost: Math.round(g.levelCost * cfg.ghostLevel.costGrowth ** (member.level - 1)),
        });
      }
    }
  }

  return items;
}

export function apply(cfg, s, item) {
  // Support legacy 2-arg call apply(s, item) just in case.
  if (!item && s && typeof s === 'object' && 'type' in s) {
    item = s;
    s = cfg;
    cfg = null;
  }
  const next = {
    ...s,
    roomThemes: [...(s.roomThemes ?? Array.from({ length: s.rooms }, () => 'classic'))],
    ghostRoster: s.ghostRoster.map((g) => ({ ...g })),
  };
  if (item.type === 'room') {
    next.rooms++;
    next.roomThemes.push('classic');
    const curDecor = Array.isArray(s.roomDecor) ? s.roomDecor.map((r) => ({ ...r })) : defaultRoomDecorArray(s.rooms, cfg?.roomFurniture ?? null);
    curDecor.push(defaultRoomSlotMap(cfg?.roomFurniture ?? null));
    next.roomDecor = curDecor;
    const newRoomIdx = next.rooms - 1;
    const guestTier = cfg ? baseGuestTier(cfg, next, newRoomIdx) : 'guest_normal';
    const variant = guestVariantFor(newRoomIdx, next.night ?? 0);
    next.roomStays = [...(s.roomStays ?? []), { stayLeft: 2, rateMult: 1, fearMult: 1, guestTier, variant }];
    const maxQ = cfg?.counter?.maxQueuePerNight ?? 4;
    const curQ = Array.isArray(s.counterQueue) ? [...s.counterQueue] : [];
    if (curQ.length < maxQ) curQ.push({ roomIndex: newRoomIdx, kind: 'regular', guestTier, variant });
    next.counterQueue = curQ;
    next.collection = mergeCollection(s, [guestTier]);
  } else if (item.type === 'luxury') {
    next.luxury++;
    const fl = furnitureLevels(s);
    next.furniture = {
      bed: Math.max(fl.bed, next.luxury),
      lamp: Math.max(fl.lamp, next.luxury),
      comfort: Math.max(fl.comfort, next.luxury),
      decor: Math.max(fl.decor, next.luxury),
    };
    if (cfg && Array.isArray(s.roomStays)) {
      next.roomStays = s.roomStays.map((st, idx) => (st?.checkedIn
        ? { ...st }
        : { ...st, guestTier: baseGuestTier(cfg, next, idx) }));
      next.collection = mergeCollection(s, next.roomStays.map((st) => st.guestTier));
    }
    if (cfg && Array.isArray(s.counterQueue)) {
      next.counterQueue = s.counterQueue.map((q) => ({
        ...q,
        guestTier: baseGuestTier(cfg, next, q.roomIndex),
      }));
    }
  } else if (item.type === 'theme') {
    const idx = item.roomIndex ?? 0;
    if (idx >= 0 && idx < next.roomThemes.length) next.roomThemes[idx] = item.id;
    next.ownedThemes = sanitizeOwnedThemes([...(s.ownedThemes ?? []), item.id], next.roomThemes, cfg);
  } else if (item.type === 'decor') {
    next.decorLevel = (next.decorLevel ?? 0) + 1;
  } else if (item.type === 'hire') {
    const traits = cfg?.traits ?? ['dark', 'sound', 'doll', 'mirror'];
    const uid = next.nextGhostUid ?? next.ghostRoster.length + 1;
    const ghostDef = cfg?.ghosts?.[item.id];
    next.ghostRoster.push({
      uid: `g${uid}`,
      type: item.id,
      level: 1,
      trait: ghostDef?.defaultTrait && traits.includes(ghostDef.defaultTrait)
        ? ghostDef.defaultTrait
        : traits[(uid - 1) % traits.length],
      stamina: cfg?.stamina?.max ?? 100,
      resting: false,
      floor: -1,
    });
    next.nextGhostUid = uid + 1;
    next.collection = mergeCollection(next, [], [item.id]);
  } else if (item.type === 'level') {
    const target = item.uid
      ? next.ghostRoster.find((g) => g.uid === item.uid)
      : next.ghostRoster.find((g) => g.type === item.id);
    if (target) target.level++;
  }
  return next;
}

// Returns the same state object when the purchase is not possible.
export function buy(cfg, s, wanted) {
  const item = shop(cfg, s).find((i) =>
    i.type === wanted.type &&
    i.id === wanted.id &&
    (wanted.uid === undefined || i.uid === wanted.uid) &&
    (wanted.roomIndex === undefined || i.roomIndex === wanted.roomIndex));
  if (!item || s.wallet[item.currency] < item.cost) return s;
  const next = apply(cfg, s, item);
  next.wallet = { ...s.wallet, [item.currency]: s.wallet[item.currency] - item.cost };
  return next;
}

// Which endings can be offered now. The player may refuse and keep playing.
export function availableEnding(cfg, s) {
  const goal = cfg.seals.at(-1);
  const m = s.lifetime.money / goal.money;
  const f = s.lifetime.fear / goal.fear;
  if (m >= 1 && f >= 1) return 'partners';
  if (m >= 1 && f < cfg.endings.lopsidedRatio) return 'tycoon';
  if (f >= 1 && m < cfg.endings.lopsidedRatio) return 'hell_manager';
  return null;
}

export function canStartNewGamePlus(cfg, s) {
  if (!s) return false;
  return (s.seals ?? 0) >= (cfg?.seals?.length ?? 5) || isRoundFinished(s) || availableEnding(cfg, s) !== null;
}

// Phase C: New Game+ carries over ONLY Codex (collection), Manager Avatar, Manager Room, Ghost Gear, Endings & Meta Perks (Warp + capped bonus).
// Money, fear, rooms, furniture, themes, ghosts, seals, and night always reset cleanly.
export function startNewGamePlus(cfg, s) {
  if (!canStartNewGamePlus(cfg, s)) return s;
  const fresh = newGame(cfg);
  const nextCycle = Math.min(99, (s.meta?.cycle ?? 0) + 1);
  const endNow = availableEnding(cfg, s);
  const carriedEndings = [...new Set([...(s.endings ?? []), ...(endNow ? [endNow] : [])])];
  const carriedGuests = [...new Set([...(s.collection?.guests ?? []), ...fresh.collection.guests])];
  const carriedGhosts = [...new Set([...(s.collection?.ghosts ?? []), ...fresh.collection.ghosts])];
  return {
    ...fresh,
    collection: { guests: carriedGuests, ghosts: carriedGhosts },
    playerAvatar: sanitizePlayerAvatar({ ...(s.playerAvatar ?? DEFAULT_PLAYER_AVATAR), created: true }, true),
    managerRoom: carryOverManagerRoom(cfg?.managerRoom ?? null, s.managerRoom),
    managerSkills: carryOverManagerSkills(cfg, s.managerSkills, carryOverManagerRoom(cfg?.managerRoom ?? null, s.managerRoom)),
    ghostGear: { unlocked: [...(s.ghostGear?.unlocked ?? [])], owned: [...(s.ghostGear?.owned ?? [])] },
    endings: carriedEndings,
    meta: sanitizeMeta({ cycle: nextCycle, finished: nextCycle, perks: { warp: true } }),
  };
}
