// Pure: migration v1 -> v2 -> v3 -> v4 -> v5 (Per-Room Modular Decor) -> v6 (Ghost Gear) and sanitizer turning any loaded blob into a safe v6 game state.
import {
  newGame, checkSeals, maxRooms, baseGuestTier, guestVariantFor, normGuestVariant,
  sanitizePlayerAvatar, sanitizeManagerRoom, sanitizeMeta, maxOfGhostType, FURNITURE_PARTS,
  sanitizeOwnedFurniture, sanitizeRoomDecor, sanitizeOwnedThemes,
  migrateLegacyFurnitureToRoomDecor,
} from '../logic/economy.js';
import {
  GHOST_LOOK_COUNT, defaultGhostGear, sanitizeGhostGear, sanitizeWornGear, syncGearUnlocks,
} from '../logic/ghost-gear.js';
import { sanitizeDealState } from '../logic/deals-reviews.js';
import { sanitizeChaosState } from '../logic/chaos-events.js';
import { sanitizeBanterState } from '../logic/narrative-extras.js';
import { sanitizeLateChallengeState } from '../logic/late-challenges.js';
import { sanitizeGuestRequest, sanitizeRegularGuests } from '../logic/guest-quirks.js';
import { sanitizeManagerSkills } from '../logic/manager-skills.js';

export const SAVE_VERSION = 6;

export function migrateV1ToV2(cfg, v1) {
  if (!v1 || typeof v1 !== 'object') return null;
  const traits = cfg.traits ?? ['dark', 'sound', 'doll', 'mirror'];
  const ghostRoster = [];
  let uid = 1;
  if (v1.ghosts && typeof v1.ghosts === 'object') {
    for (const [type, levels] of Object.entries(v1.ghosts)) {
      if (!cfg.ghosts[type] || !Array.isArray(levels)) continue;
      for (const lv of levels.slice(0, cfg.maxPerGhostType)) {
        ghostRoster.push({
          uid: `g${uid}`,
          type,
          level: lv,
          trait: traits[(uid - 1) % traits.length],
          stamina: cfg.stamina.max,
          resting: false,
          floor: -1,
        });
        uid++;
      }
    }
  }
  const rooms = Number.isFinite(v1.rooms) ? Math.max(cfg.start.rooms, Math.floor(v1.rooms)) : cfg.start.rooms;
  return {
    night: v1.night ?? 0,
    wallet: v1.wallet ?? { money: 0, fear: 0 },
    lifetime: v1.lifetime ?? { money: 0, fear: 0 },
    seals: v1.seals ?? 0,
    rooms,
    luxury: v1.luxury ?? 0,
    roomThemes: Array.from({ length: rooms }, () => 'classic'),
    decorLevel: 0,
    ghostRoster,
    nextGhostUid: uid,
    endings: Array.isArray(v1.endings) ? v1.endings : [],
  };
}

export function migrateV2ToV3(cfg, v2) {
  if (!v2 || typeof v2 !== 'object') return null;
  const lux = Number.isFinite(v2.luxury) ? Math.max(0, Math.floor(v2.luxury)) : 0;
  const rooms = Number.isFinite(v2.rooms) ? Math.max(cfg.start.rooms, Math.floor(v2.rooms)) : cfg.start.rooms;
  const night = Number.isFinite(v2.night) ? Math.max(0, Math.floor(v2.night)) : 0;
  const draft = { ...v2, luxury: lux, rooms, furniture: { bed: lux, lamp: lux, comfort: lux, decor: lux } };
  return {
    ...v2,
    furniture: { bed: lux, lamp: lux, comfort: lux, decor: lux },
    roomStays: Array.from({ length: rooms }, (_, i) => ({
      stayLeft: 2 + (i % 3),
      rateMult: 1,
      fearMult: 1,
      guestTier: baseGuestTier(cfg, draft, i),
      variant: guestVariantFor(i, night),
    })),
    counterQueue: [],
    activeEvent: { id: null, nightsLeft: 0 },
    ghostBoosts: {},
  };
}

export function migrateV3ToV4(cfg, v3) {
  if (!v3 || typeof v3 !== 'object') return null;
  return {
    ...v3,
    meta: sanitizeMeta(v3.meta),
  };
}

export function migrateV4ToV5(cfg, v4) {
  if (!v4 || typeof v4 !== 'object') return null;
  const migrated = migrateLegacyFurnitureToRoomDecor(cfg?.roomFurniture ?? null, v4);
  return {
    ...v4,
    ownedFurniture: migrated.ownedFurniture,
    roomDecor: migrated.roomDecor,
    ownedThemes: sanitizeOwnedThemes(v4.ownedThemes, v4.roomThemes, cfg),
  };
}

// Nobody wears anything yet. sanitizeState then unlocks every piece whose mission is already complete.
export function migrateV5ToV6(cfg, v5) {
  if (!v5 || typeof v5 !== 'object') return null;
  return { ...v5, ghostGear: defaultGhostGear() };
}

const wornGearField = (cfg, raw, owned, taken) => {
  const gear = sanitizeWornGear(cfg, raw, owned, taken);
  return Object.keys(gear).length ? { gear } : {};
};

export function sanitizeState(cfg, raw) {
  if (!raw || typeof raw !== 'object') return null;
  const int = (v, lo, hi) => (Number.isFinite(v) ? Math.min(hi, Math.max(lo, Math.floor(v))) : lo);
  const num = (v, lo, hi, fb) => (Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : fb);
  const bag = (b) => ({ money: int(b?.money, 0, 1e12), fear: int(b?.fear, 0, 1e12) });
  const traits = cfg.traits ?? ['dark', 'sound', 'doll', 'mirror'];
  const validThemes = new Set(Object.keys(cfg.themes));

  const s = newGame(cfg);
  s.night = int(raw.night, 0, 1e7);
  s.wallet = bag(raw.wallet);
  s.lifetime = bag(raw.lifetime);
  const checked = checkSeals(cfg, s);
  const maxLux = cfg.luxury.costs.length;
  checked.luxury = int(raw.luxury, 0, maxLux);
  checked.rooms = int(raw.rooms, cfg.start.rooms, maxRooms(cfg, checked));
  checked.decorLevel = int(raw.decorLevel, 0, cfg.decor.max);

  // Furniture (4 categories, falls back to luxury for v2 blobs)
  const rawFurn = raw.furniture && typeof raw.furniture === 'object' ? raw.furniture : {};
  checked.furniture = {};
  for (const part of FURNITURE_PARTS) {
    const hi = cfg.furniture?.[part]?.costs?.length ?? maxLux;
    checked.furniture[part] = int(rawFurn[part] ?? checked.luxury, 0, hi);
  }

  const rawThemes = Array.isArray(raw.roomThemes) ? raw.roomThemes : [];
  checked.roomThemes = Array.from({ length: checked.rooms }, (_, i) =>
    validThemes.has(rawThemes[i]) ? rawThemes[i] : 'classic');
  checked.ownedThemes = sanitizeOwnedThemes(raw.ownedThemes, checked.roomThemes, cfg);

  const decorCfg = cfg?.roomFurniture ?? null;
  checked.ownedFurniture = sanitizeOwnedFurniture(raw.ownedFurniture, decorCfg);
  checked.roomDecor = sanitizeRoomDecor(raw.roomDecor, checked.rooms, checked.ownedFurniture, decorCfg);

  const rawStays = Array.isArray(raw.roomStays) ? raw.roomStays : [];
  const validQuirks = new Set(Array.isArray(cfg?.guestQuirks?.quirks) ? cfg.guestQuirks.quirks.map((q) => q.id) : []);
  const cleanQuirk = (q) => (typeof q === 'string' && q && (!validQuirks.size || validQuirks.has(q)) ? q : null);
  checked.roomStays = Array.from({ length: checked.rooms }, (_, i) => {
    const st = rawStays[i];
    const guestTier = st?.guestTier && cfg.guests[st.guestTier]
      ? st.guestTier
      : baseGuestTier(cfg, checked, i);
    const variant = Number.isInteger(st?.variant)
      ? normGuestVariant(st.variant)
      : guestVariantFor(i, 0);
    const quirk = cleanQuirk(st?.quirk);
    const request = sanitizeGuestRequest(cfg, st?.request);
    return {
      stayLeft: int(st?.stayLeft ?? (2 + (i % 3)), 1, 5),
      rateMult: num(st?.rateMult, 0.75, 1.45, 1),
      fearMult: num(st?.fearMult, 0.75, 1.45, 1),
      guestTier,
      variant,
      ...(st?.checkedIn ? { checkedIn: true } : {}),
      ...(quirk ? { quirk } : {}),
      ...(st?.isRegular ? { isRegular: true, visits: int(st.visits ?? 2, 2, 99), ...(request ? { request } : {}) } : {}),
    };
  });

  const maxQ = cfg.counter?.maxQueuePerNight ?? 4;
  const rawQueue = Array.isArray(raw.counterQueue) ? raw.counterQueue : [];
  checked.counterQueue = rawQueue
    .filter((q) => q && typeof q === 'object' && Number.isFinite(q.roomIndex))
    .slice(0, maxQ)
    .map((q) => {
      const roomIndex = int(q.roomIndex, 0, Math.max(0, checked.rooms - 1));
      const fallbackStay = checked.roomStays[roomIndex];
      const guestTier = q.guestTier && cfg.guests[q.guestTier]
        ? q.guestTier
        : (fallbackStay?.guestTier ?? baseGuestTier(cfg, checked, roomIndex));
      const variant = Number.isInteger(q.variant)
        ? normGuestVariant(q.variant)
        : (fallbackStay?.variant ?? guestVariantFor(roomIndex, checked.night));
      const quirk = cleanQuirk(q.quirk ?? fallbackStay?.quirk);
      const request = sanitizeGuestRequest(cfg, q.request ?? fallbackStay?.request);
      return {
        roomIndex,
        kind: q.kind === 'holiday' ? 'holiday' : 'regular',
        guestTier,
        variant,
        ...(q.eventId && typeof q.eventId === 'string' ? { eventId: q.eventId } : {}),
        ...(quirk ? { quirk } : {}),
        ...(q.isRegular ? { isRegular: true, visits: int(q.visits ?? 2, 2, 99), ...(request ? { request } : {}) } : {}),
      };
    });
  checked.regularGuests = sanitizeRegularGuests(cfg, raw.regularGuests);

  const rawEv = raw.activeEvent && typeof raw.activeEvent === 'object' ? raw.activeEvent : null;
  checked.activeEvent = rawEv && typeof rawEv.id === 'string' && int(rawEv.nightsLeft, 0, 10) > 0
    ? { id: rawEv.id, nightsLeft: int(rawEv.nightsLeft, 1, 10) }
    : { id: null, nightsLeft: 0 };

  const rawBoosts = raw.ghostBoosts && typeof raw.ghostBoosts === 'object' ? raw.ghostBoosts : {};
  checked.ghostBoosts = {};
  for (const [uid, b] of Object.entries(rawBoosts)) {
    if (b && Number.isFinite(b.fearMult)) {
      checked.ghostBoosts[uid] = { fearMult: num(b.fearMult, 1, 1.4, 1) };
    }
  }

  checked.ghostGear = sanitizeGhostGear(cfg, raw.ghostGear);
  checked.dealState = sanitizeDealState(raw.dealState);
  checked.chaosState = sanitizeChaosState(raw.chaosState);
  checked.banterState = sanitizeBanterState(raw.banterState);
  checked.lateChallengeState = sanitizeLateChallengeState(raw.lateChallengeState);
  const takenGear = new Set();

  if (Array.isArray(raw.ghostRoster) && raw.ghostRoster.length) {
    const counts = {};
    const roster = [];
    const seen = new Set();
    let maxUid = 0;
    for (const g of raw.ghostRoster) {
      if (!g || typeof g !== 'object' || !cfg.ghosts[g.type]) continue;
      counts[g.type] = (counts[g.type] ?? 0) + 1;
      if (counts[g.type] > maxOfGhostType(cfg, g.type)) continue;
      const uid = typeof g.uid === 'string' && g.uid && !seen.has(g.uid) ? g.uid : `g${roster.length + 1}`;
      seen.add(uid);
      const numUid = Number(uid.replace(/^g/, ''));
      if (Number.isFinite(numUid)) maxUid = Math.max(maxUid, numUid);
      roster.push({
        uid,
        type: g.type,
        level: int(g.level, 1, cfg.ghostLevel.max),
        trait: traits.includes(g.trait) ? g.trait : traits[roster.length % traits.length],
        stamina: int(g.stamina, 0, cfg.stamina.max),
        resting: Boolean(g.resting),
        floor: int(g.floor ?? -1, -1, 4),
        ...wornGearField(cfg, g.gear, checked.ghostGear.owned, takenGear),
        ...(Number.isInteger(g.look) && g.look >= 0 && g.look < GHOST_LOOK_COUNT ? { look: g.look } : {}),
      });
    }
    if (roster.length) {
      checked.ghostRoster = roster;
      checked.nextGhostUid = Math.max(int(raw.nextGhostUid, roster.length + 1, 1e6), maxUid + 1);
    }
  }

  const rawCol = raw.collection && typeof raw.collection === 'object' ? raw.collection : {};
  const validGuestIds = new Set(Object.keys(cfg.guests));
  const validGhostIds = new Set(Object.keys(cfg.ghosts));
  const seenGuests = Array.isArray(rawCol.guests) ? rawCol.guests.filter((id) => validGuestIds.has(id)) : [];
  const seenGhosts = Array.isArray(rawCol.ghosts) ? rawCol.ghosts.filter((id) => validGhostIds.has(id)) : [];
  checked.collection = {
    guests: [...new Set([...seenGuests, ...checked.roomStays.map((st) => st.guestTier)])],
    ghosts: [...new Set([...seenGhosts, ...checked.ghostRoster.map((g) => g.type)])],
  };

  checked.playerAvatar = sanitizePlayerAvatar(raw.playerAvatar, true);
  checked.managerRoom = sanitizeManagerRoom(raw.managerRoom, cfg?.managerRoom ?? null);
  checked.managerSkills = sanitizeManagerSkills(raw.managerSkills, cfg, checked.managerRoom);
  checked.endings = ['partners', 'tycoon', 'hell_manager'].filter((e) => Array.isArray(raw.endings) && raw.endings.includes(e));
  checked.meta = sanitizeMeta(raw.meta);
  // Saves from before `finished` existed: five seals finish any round; an ending can only be from this round in round 1.
  if (checked.seals >= cfg.seals.length || (checked.meta.cycle === 0 && checked.endings.length)) {
    checked.meta = sanitizeMeta({ ...checked.meta, finished: checked.meta.cycle + 1 });
  }
  return syncGearUnlocks(cfg, checked);
}
