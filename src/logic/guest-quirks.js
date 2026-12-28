// Pure logic for Guest Quirks & Returning Regular Guests with Special Requests.
// Zero Pixi/DOM dependencies so node --test can validate every rule directly.

import { DEFAULT_ROOM_EQUIPPED, ROOM_DECOR_SLOTS } from './room-decor.js';

const MAX_REGULAR_GUESTS = 8;
const VALID_REQUEST_KINDS = new Set(['theme', 'upper_floor', 'phobia_scare', 'decorated_room']);
const THEME_NAMES_TH = {
  candle: 'เทียนสลัว',
  musicbox: 'กล่องดนตรี',
  dollhouse: 'บ้านตุ๊กตา',
  mirror_hall: 'โถงกระจกเงา',
};

const clampInt = (v, lo, hi, fb) => (Number.isFinite(v) ? Math.min(hi, Math.max(lo, Math.floor(v))) : fb);

function hashUnit(a, b, c = 0) {
  let h = ((a | 0) * 374761393 + (b | 0) * 668265263 + (c | 0) * 2147483647) | 0;
  h = ((h ^ (h >>> 13)) * 1274126177) | 0;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

export function getQuirkDef(quirksCfg, quirkId) {
  if (!quirkId || !Array.isArray(quirksCfg?.quirks)) return null;
  return quirksCfg.quirks.find((q) => q && q.id === quirkId) ?? null;
}

export function rollGuestQuirk(quirksCfg, roomIndex, night, guestTier = 'guest_normal') {
  const list = Array.isArray(quirksCfg?.quirks) ? quirksCfg.quirks : [];
  if (!list.length) return null;
  const chance = Number.isFinite(quirksCfg.quirkChance) ? quirksCfg.quirkChance : 0.75;
  let tierSeed = 0;
  for (let i = 0; i < guestTier.length; i++) tierSeed = (tierSeed * 31 + guestTier.charCodeAt(i)) | 0;
  const roll = hashUnit(roomIndex + 1, night + 11, tierSeed);
  if (roll > chance) return null;
  const pick = Math.floor(hashUnit(night + 3, roomIndex + 17, tierSeed + 7) * list.length);
  return list[pick]?.id ?? null;
}

export function sanitizeGuestRequest(cfg, raw) {
  if (!raw || typeof raw !== 'object' || !VALID_REQUEST_KINDS.has(raw.kind)) return null;
  if (raw.kind === 'theme') {
    const validThemes = cfg?.themes ? Object.keys(cfg.themes).filter((t) => t !== 'classic') : ['candle', 'musicbox', 'dollhouse', 'mirror_hall'];
    const target = typeof raw.target === 'string' && validThemes.includes(raw.target) ? raw.target : 'candle';
    return { kind: 'theme', target };
  }
  return { kind: raw.kind };
}

export function formatRequestLabel(request) {
  if (!request || typeof request !== 'object') return '';
  if (request.kind === 'theme') {
    const name = THEME_NAMES_TH[request.target] ?? request.target ?? 'ธีมพิเศษ';
    return `ขอห้องธีม${name}`;
  }
  if (request.kind === 'upper_floor') return 'ขออยู่ชั้นบน (ชั้น 2+)';
  if (request.kind === 'phobia_scare') return 'ขอผีหลอกให้ตรงจุดสักที';
  if (request.kind === 'decorated_room') return 'ขอห้องแต่งเฟอร์นิเจอร์สวยๆ';
  return '';
}

export function sanitizeRegularGuests(cfg, raw) {
  if (!Array.isArray(raw)) return [];
  const out = [];
  const seen = new Set();
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const guestTier = typeof item.guestTier === 'string' && (!cfg?.guests || cfg.guests[item.guestTier])
      ? item.guestTier
      : null;
    if (!guestTier) continue;
    const variant = clampInt(item.variant, 0, 3, 0);
    const key = `${guestTier}:${variant}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({
      guestTier,
      variant,
      visits: clampInt(item.visits, 1, 99, 1),
      lastNight: clampInt(item.lastNight, 0, 1e7, 0),
      storyStep: clampInt(item.storyStep, 0, 3, 0),
    });
    if (out.length >= MAX_REGULAR_GUESTS) break;
  }
  return out;
}

export function updateRegularGuests(cfg, prevRegulars, roomStays = [], scares = [], night = 0) {
  const list = sanitizeRegularGuests(cfg, prevRegulars).map((r) => ({ ...r }));
  const byKey = new Map(list.map((r) => [`${r.guestTier}:${r.variant}`, r]));
  const scaredRooms = new Set();
  for (const sc of scares) {
    if (sc && Number.isInteger(sc.room) && (sc.matched || (sc.fear ?? 0) > 0)) {
      scaredRooms.add(sc.room);
    }
  }
  for (let i = 0; i < roomStays.length; i++) {
    if (!scaredRooms.has(i)) continue;
    const st = roomStays[i];
    if (!st?.guestTier || (cfg?.guests && !cfg.guests[st.guestTier])) continue;
    const variant = clampInt(st.variant, 0, 3, 0);
    const key = `${st.guestTier}:${variant}`;
    const existing = byKey.get(key);
    if (existing) {
      if (st.isRegular && existing.lastNight < night) {
        existing.visits = Math.min(99, existing.visits + 1);
      }
      existing.lastNight = night;
    } else {
      const entry = { guestTier: st.guestTier, variant, visits: 1, lastNight: night, storyStep: 0 };
      byKey.set(key, entry);
      list.push(entry);
    }
  }
  list.sort((a, b) => (b.lastNight - a.lastNight) || (b.visits - a.visits));
  return list.slice(0, MAX_REGULAR_GUESTS);
}

export function pickSpecialRequest(cfg, s, roomIndex, nextNight) {
  const candidates = [{ kind: 'phobia_scare' }, { kind: 'decorated_room' }];
  const ownedThemes = Array.isArray(s?.ownedThemes)
    ? s.ownedThemes.filter((t) => t && t !== 'classic' && (!cfg?.themes || cfg.themes[t]))
    : [];
  const roomThemes = Array.isArray(s?.roomThemes)
    ? s.roomThemes.filter((t) => t && t !== 'classic' && (!cfg?.themes || cfg.themes[t]))
    : [];
  const themePool = [...new Set([...ownedThemes, ...roomThemes])];
  if (themePool.length) {
    const tIdx = Math.floor(hashUnit(nextNight + 5, roomIndex + 2, 13) * themePool.length);
    candidates.push({ kind: 'theme', target: themePool[tIdx] });
  }
  const perFloor = cfg?.rooms?.perFloor ?? 4;
  if ((s?.rooms ?? 2) > perFloor && roomIndex >= perFloor) {
    candidates.push({ kind: 'upper_floor' });
  }
  const idx = Math.floor(hashUnit(roomIndex + 7, nextNight + 19, 29) * candidates.length);
  return candidates[idx] ?? { kind: 'phobia_scare' };
}

export function rollRegularArrival(cfg, quirksCfg, s, roomIndex, nextNight) {
  if (nextNight < 2) return null;
  const regulars = sanitizeRegularGuests(cfg, s?.regularGuests);
  if (!regulars.length) return null;
  const chance = Number.isFinite(quirksCfg?.regularChance) ? quirksCfg.regularChance : 0.35;
  const roll = hashUnit(roomIndex + 23, nextNight + 31, regulars.length + 5);
  if (roll > chance) return null;
  const pickIdx = Math.floor(hashUnit(nextNight + 41, roomIndex + 13, 97) * regulars.length);
  const reg = regulars[pickIdx];
  if (!reg) return null;
  return {
    guestTier: reg.guestTier,
    variant: reg.variant,
    isRegular: true,
    visits: Math.min(99, reg.visits + 1),
    storyStep: clampInt(reg.storyStep, 0, 3, 0),
    request: pickSpecialRequest(cfg, s, roomIndex, nextNight),
  };
}

export function evaluateSpecialRequest(cfg, s, roomIndex, stay, scareInfo = null) {
  const req = stay?.request;
  if (!req || !VALID_REQUEST_KINDS.has(req.kind)) return false;
  if (req.kind === 'theme') {
    return (s?.roomThemes?.[roomIndex] ?? 'classic') === req.target;
  }
  if (req.kind === 'upper_floor') {
    const perFloor = cfg?.rooms?.perFloor ?? 4;
    return Math.floor(roomIndex / perFloor) >= 1;
  }
  if (req.kind === 'phobia_scare') {
    return Boolean(scareInfo?.matched);
  }
  if (req.kind === 'decorated_room') {
    const decor = s?.roomDecor?.[roomIndex];
    if (!decor || typeof decor !== 'object') return false;
    let upgraded = 0;
    for (const slot of ROOM_DECOR_SLOTS) {
      if (decor[slot] && decor[slot] !== DEFAULT_ROOM_EQUIPPED[slot]) upgraded++;
    }
    return upgraded >= 2;
  }
  return false;
}
