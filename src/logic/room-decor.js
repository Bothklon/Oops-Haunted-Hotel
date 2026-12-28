// Pure logic for Per-Room Modular Furniture (Model 2: Buy Once into Catalog, Equip Freely Per Room).
// Zero Pixi/DOM dependencies so node --test can validate all rules directly.

import { themeCostWithDiscount, sanitizeDealState } from './deals-reviews.js';

export const ROOM_DECOR_SLOTS = Object.freeze(['wall', 'bed', 'lamp', 'window', 'side', 'decor']);

export const DEFAULT_ROOM_EQUIPPED = Object.freeze({
  wall: 'rwall_wood',
  bed: 'rbed_futon',
  lamp: 'rlamp_bulb',
  window: 'rwin_blinds',
  side: 'rside_stool',
  decor: 'rdecor_frame',
});

export const DEFAULT_OWNED_FURNITURE = Object.freeze(Object.values(DEFAULT_ROOM_EQUIPPED));

function itemIndex(decorCfg) {
  const map = new Map();
  if (Array.isArray(decorCfg?.items)) {
    for (const item of decorCfg.items) {
      if (item && typeof item.id === 'string' && ROOM_DECOR_SLOTS.includes(item.slot)) {
        map.set(item.id, item);
      }
    }
  }
  return map;
}

export function defaultRoomSlotMap(decorCfg = null) {
  const eq = { ...DEFAULT_ROOM_EQUIPPED };
  if (Array.isArray(decorCfg?.items)) {
    for (const item of decorCfg.items) {
      if (item?.starter && ROOM_DECOR_SLOTS.includes(item.slot) && typeof item.id === 'string') {
        eq[item.slot] = item.id;
      }
    }
  }
  return eq;
}

export function defaultOwnedFurniture(decorCfg = null) {
  const owned = new Set(DEFAULT_OWNED_FURNITURE);
  if (Array.isArray(decorCfg?.items)) {
    for (const item of decorCfg.items) {
      if (item?.starter && typeof item.id === 'string') owned.add(item.id);
    }
  }
  return [...owned];
}

export function defaultRoomDecorArray(roomCount, decorCfg = null) {
  const n = Math.max(0, Math.floor(roomCount || 0));
  const base = defaultRoomSlotMap(decorCfg);
  return Array.from({ length: n }, () => ({ ...base }));
}

export function sanitizeOwnedFurniture(raw, decorCfg = null) {
  const byId = itemIndex(decorCfg);
  const hasCatalog = byId.size > 0;
  const owned = new Set(defaultOwnedFurniture(decorCfg));
  if (Array.isArray(raw)) {
    for (const id of raw) {
      if (typeof id !== 'string' || !id) continue;
      if (!hasCatalog || byId.has(id)) owned.add(id);
    }
  }
  return [...owned];
}

export function sanitizeRoomDecor(rawDecor, roomCount, ownedList, decorCfg = null) {
  const n = Math.max(0, Math.floor(roomCount || 0));
  const base = defaultRoomSlotMap(decorCfg);
  const byId = itemIndex(decorCfg);
  const hasCatalog = byId.size > 0;
  const owned = new Set(Array.isArray(ownedList) ? ownedList : defaultOwnedFurniture(decorCfg));
  const src = Array.isArray(rawDecor) ? rawDecor : [];

  return Array.from({ length: n }, (_, i) => {
    const raw = src[i] && typeof src[i] === 'object' ? src[i] : {};
    const out = { ...base };
    for (const slot of ROOM_DECOR_SLOTS) {
      const id = raw[slot];
      if (typeof id !== 'string' || !owned.has(id)) continue;
      if (!hasCatalog || byId.get(id)?.slot === slot) out[slot] = id;
    }
    return out;
  });
}

export function sanitizeOwnedThemes(rawOwnedThemes, roomThemes, cfg = null) {
  const valid = cfg?.themes ? new Set(Object.keys(cfg.themes)) : null;
  const owned = new Set(['classic']);
  if (Array.isArray(rawOwnedThemes)) {
    for (const id of rawOwnedThemes) {
      if (typeof id === 'string' && (!valid || valid.has(id))) owned.add(id);
    }
  }
  if (Array.isArray(roomThemes)) {
    for (const id of roomThemes) {
      if (typeof id === 'string' && (!valid || valid.has(id))) owned.add(id);
    }
  }
  return [...owned];
}

function hasAnyHauntedTheme(s) {
  const fromOwned = Array.isArray(s?.ownedThemes) && s.ownedThemes.some((id) => id && id !== 'classic');
  const fromRooms = Array.isArray(s?.roomThemes) && s.roomThemes.some((id) => id && id !== 'classic');
  return fromOwned || fromRooms;
}

export function isRoomFurnUnlocked(cfg, s, item, conditionFn = null) {
  if (!item) return false;
  if (item.starter) return true;
  if (s?.ownedFurniture?.includes(item.id)) return true;
  const cond = item.unlockBy;
  if (!cond) return true;
  if (typeof conditionFn === 'function' && !conditionFn(cfg, s, item)) return false;
  if (Number.isFinite(cond.seals) && (s?.seals ?? 0) < cond.seals) return false;
  if (Number.isFinite(cond.rooms) && (s?.rooms ?? 0) < cond.rooms) return false;
  if (Number.isFinite(cond.collectionGhosts) && (s?.collection?.ghosts?.length ?? 0) < cond.collectionGhosts) return false;
  if (Number.isFinite(cond.collectionGuests) && (s?.collection?.guests?.length ?? 0) < cond.collectionGuests) return false;
  if (Number.isFinite(cond.ownedFurnitureCount) && (s?.ownedFurniture?.length ?? 0) < cond.ownedFurnitureCount) return false;
  if (cond.anyTheme && !hasAnyHauntedTheme(s)) return false;
  return true;
}

export function getRoomFurnUnlockProgress(cfg, s, item, conditionFn = null) {
  const unlocked = isRoomFurnUnlocked(cfg, s, item, conditionFn);
  const cond = item?.unlockBy;
  if (unlocked || !cond) return { unlocked: true, missing: [], summary: '' };
  const missing = [];
  if (Number.isFinite(cond.seals) && (s?.seals ?? 0) < cond.seals) {
    missing.push({ key: 'seals', cur: s?.seals ?? 0, req: cond.seals, label: `งวด ${s?.seals ?? 0}/${cond.seals}` });
  }
  if (Number.isFinite(cond.rooms) && (s?.rooms ?? 0) < cond.rooms) {
    missing.push({ key: 'rooms', cur: s?.rooms ?? 0, req: cond.rooms, label: `ห้อง ${s?.rooms ?? 0}/${cond.rooms}` });
  }
  if (Number.isFinite(cond.collectionGhosts) && (s?.collection?.ghosts?.length ?? 0) < cond.collectionGhosts) {
    const cur = s?.collection?.ghosts?.length ?? 0;
    missing.push({ key: 'collectionGhosts', cur, req: cond.collectionGhosts, label: `ผี ${cur}/${cond.collectionGhosts} สาย` });
  }
  if (Number.isFinite(cond.collectionGuests) && (s?.collection?.guests?.length ?? 0) < cond.collectionGuests) {
    const cur = s?.collection?.guests?.length ?? 0;
    missing.push({ key: 'collectionGuests', cur, req: cond.collectionGuests, label: `แขก ${cur}/${cond.collectionGuests} สาย` });
  }
  if (Number.isFinite(cond.ownedFurnitureCount) && (s?.ownedFurniture?.length ?? 0) < cond.ownedFurnitureCount) {
    const cur = s?.ownedFurniture?.length ?? 0;
    missing.push({ key: 'ownedFurnitureCount', cur, req: cond.ownedFurnitureCount, label: `เฟอร์ฯ ${cur}/${cond.ownedFurnitureCount} ชิ้น` });
  }
  if (cond.anyTheme && !hasAnyHauntedTheme(s)) {
    missing.push({ key: 'anyTheme', cur: 0, req: 1, label: 'มีธีมผีสิง 0/1' });
  }
  return {
    unlocked: false,
    missing,
    summary: missing.map((m) => m.label).join(' · '),
  };
}

export function getRoomDecor(s, roomIdx, decorCfg = null) {
  const base = defaultRoomSlotMap(decorCfg);
  const entry = Array.isArray(s?.roomDecor) ? s.roomDecor[roomIdx] : null;
  if (!entry || typeof entry !== 'object') return base;
  return { ...base, ...entry };
}

// Evaluates equipped set piece counts & active/next combo tiers for a single room.
export function getRoomSetCombos(decorCfg, s, roomIdx) {
  if (!decorCfg || !Array.isArray(decorCfg.sets) || !Array.isArray(decorCfg.items)) return [];
  const byId = itemIndex(decorCfg);
  const owned = new Set(Array.isArray(s?.ownedFurniture) ? s.ownedFurniture : defaultOwnedFurniture(decorCfg));
  const eq = getRoomDecor(s, roomIdx, decorCfg);
  const counts = new Map();
  for (const slot of ROOM_DECOR_SLOTS) {
    const id = eq[slot];
    if (!id || !owned.has(id)) continue;
    const item = byId.get(id);
    if (!item || item.slot !== slot || !item.set) continue;
    counts.set(item.set, (counts.get(item.set) ?? 0) + 1);
  }
  const results = [];
  for (const setDef of decorCfg.sets) {
    const count = counts.get(setDef.id) ?? 0;
    if (count <= 0) continue;
    const tiers = Array.isArray(setDef.tiers)
      ? [...setDef.tiers].sort((a, b) => (a.min ?? 0) - (b.min ?? 0))
      : [];
    let activeTier = null;
    let nextTier = null;
    for (const t of tiers) {
      if (count >= (t.min ?? 0)) activeTier = t;
      else if (!nextTier) nextTier = t;
    }
    results.push({
      id: setDef.id,
      themeColor: setDef.themeColor ?? 'money',
      count,
      activeTier,
      nextTier,
      ratePct: activeTier && Number.isFinite(activeTier.ratePct) ? Math.max(0, activeTier.ratePct) : 0,
      fearPct: activeTier && Number.isFinite(activeTier.fearPct) ? Math.max(0, activeTier.fearPct) : 0,
    });
  }
  results.sort((a, b) => Number(Boolean(b.activeTier)) - Number(Boolean(a.activeTier)) || b.count - a.count);
  return results;
}

// Computes additive ratePct & fearPct for a single room from its equipped modular furniture + active set combos.
export function getRoomDecorBonuses(decorCfg, s, roomIdx) {
  const out = { ratePct: 0, fearPct: 0, comboRatePct: 0, comboFearPct: 0, tierSum: 0, activeSets: [] };
  if (!decorCfg || !Array.isArray(decorCfg.items)) return out;
  const byId = itemIndex(decorCfg);
  const owned = new Set(Array.isArray(s?.ownedFurniture) ? s.ownedFurniture : defaultOwnedFurniture(decorCfg));
  const eq = getRoomDecor(s, roomIdx, decorCfg);
  for (const slot of ROOM_DECOR_SLOTS) {
    const id = eq[slot];
    if (!id || !owned.has(id)) continue;
    const item = byId.get(id);
    if (!item || item.slot !== slot) continue;
    out.ratePct += Number.isFinite(item.ratePct) ? Math.max(0, item.ratePct) : 0;
    out.fearPct += Number.isFinite(item.fearPct) ? Math.max(0, item.fearPct) : 0;
    out.tierSum += Number.isFinite(item.tier) ? Math.max(0, item.tier) : 0;
  }
  const combos = getRoomSetCombos(decorCfg, s, roomIdx);
  for (const c of combos) {
    if (!c.activeTier) continue;
    out.comboRatePct += c.ratePct;
    out.comboFearPct += c.fearPct;
    out.activeSets.push(c);
  }
  out.comboRatePct = Math.round(out.comboRatePct * 1000) / 1000;
  out.comboFearPct = Math.round(out.comboFearPct * 1000) / 1000;
  out.ratePct = Math.round((out.ratePct + out.comboRatePct) * 1000) / 1000;
  out.fearPct = Math.round((out.fearPct + out.comboFearPct) * 1000) / 1000;
  return out;
}

// Average luxury-equivalent tier (0..6) across all rooms based on modular roomDecor (or 0 if none).
export function roomDecorLuxuryLevel(decorCfg, s) {
  if (!decorCfg || !Array.isArray(s?.roomDecor) || !s.roomDecor.length) return 0;
  let sum = 0;
  for (let i = 0; i < s.roomDecor.length; i++) {
    sum += getRoomDecorBonuses(decorCfg, s, i).tierSum / ROOM_DECOR_SLOTS.length;
  }
  return Math.min(6, Math.round((sum / s.roomDecor.length) * 1.2));
}

// Model 2: Buy a furniture piece ONCE into state.ownedFurniture, and auto-equip on roomIdx if provided.
export function buyRoomFurniture(cfg, decorCfg, s, itemId, roomIdx = -1, conditionFn = null) {
  const byId = itemIndex(decorCfg);
  const item = byId.get(itemId);
  if (!item) return s;
  const owned = new Set(Array.isArray(s.ownedFurniture) ? s.ownedFurniture : defaultOwnedFurniture(decorCfg));
  if (owned.has(item.id)) {
    return roomIdx >= 0 ? equipRoomFurniture(decorCfg, s, roomIdx, item.id) : s;
  }
  if (!isRoomFurnUnlocked(cfg, s, item, conditionFn)) return s;
  const cur = item.currency === 'fear' ? 'fear' : 'money';
  const cost = Number.isFinite(item.cost) ? Math.max(0, item.cost) : 0;
  if ((s.wallet?.[cur] ?? 0) < cost) return s;

  owned.add(item.id);
  const next = {
    ...s,
    wallet: { ...s.wallet, [cur]: s.wallet[cur] - cost },
    ownedFurniture: [...owned],
    roomDecor: sanitizeRoomDecor(s.roomDecor, s.rooms, [...owned], decorCfg),
  };
  if (roomIdx >= 0 && roomIdx < next.rooms) {
    next.roomDecor = next.roomDecor.map((r, i) => (i === roomIdx ? { ...r, [item.slot]: item.id } : r));
  }
  return next;
}

// Free equip of any owned furniture piece onto a specific room.
export function equipRoomFurniture(decorCfg, s, roomIdx, itemId) {
  if (roomIdx < 0 || roomIdx >= (s?.rooms ?? 0)) return s;
  const byId = itemIndex(decorCfg);
  const item = byId.get(itemId);
  if (!item) return s;
  const owned = new Set(Array.isArray(s.ownedFurniture) ? s.ownedFurniture : defaultOwnedFurniture(decorCfg));
  if (!owned.has(item.id)) return s;
  const current = sanitizeRoomDecor(s.roomDecor, s.rooms, [...owned], decorCfg);
  if (current[roomIdx]?.[item.slot] === item.id) return s;
  return {
    ...s,
    ownedFurniture: [...owned],
    roomDecor: current.map((r, i) => (i === roomIdx ? { ...r, [item.slot]: item.id } : r)),
  };
}

// Convenience: copy one room's modular decor + theme onto all open rooms (free under Model 2).
export function applyRoomDecorToAll(decorCfg, s, sourceRoomIdx) {
  if (sourceRoomIdx < 0 || sourceRoomIdx >= (s?.rooms ?? 0)) return s;
  const owned = sanitizeOwnedFurniture(s.ownedFurniture, decorCfg);
  const current = sanitizeRoomDecor(s.roomDecor, s.rooms, owned, decorCfg);
  const template = current[sourceRoomIdx];
  if (!template) return s;
  const srcTheme = s.roomThemes?.[sourceRoomIdx] ?? 'classic';
  return {
    ...s,
    ownedFurniture: owned,
    roomDecor: current.map(() => ({ ...template })),
    roomThemes: Array.from({ length: s.rooms }, () => srcTheme),
  };
}

// Model 2 Theme purchase/switch: buy theme once into ownedThemes, then equip on any room for free.
export function buyOrEquipRoomTheme(cfg, s, roomIdx, themeId, unlockedSet = null) {
  if (roomIdx < 0 || roomIdx >= (s?.rooms ?? 0)) return s;
  const t = cfg?.themes?.[themeId];
  if (!t) return s;
  if (t.requires && unlockedSet && !unlockedSet.has(t.requires)) return s;

  const ownedThemes = new Set(sanitizeOwnedThemes(s.ownedThemes, s.roomThemes, cfg));
  const roomThemes = Array.from({ length: s.rooms }, (_, i) => s.roomThemes?.[i] ?? 'classic');

  if (ownedThemes.has(themeId)) {
    if (roomThemes[roomIdx] === themeId) return s;
    roomThemes[roomIdx] = themeId;
    return { ...s, ownedThemes: [...ownedThemes], roomThemes };
  }

  const cost = themeCostWithDiscount(t.cost, s);
  if ((s.wallet?.money ?? 0) < cost) return s;
  ownedThemes.add(themeId);
  roomThemes[roomIdx] = themeId;
  const hadDiscount = (s.dealState?.nextThemeDiscount ?? 0) > 0;
  return {
    ...s,
    wallet: { ...s.wallet, money: s.wallet.money - cost },
    ownedThemes: [...ownedThemes],
    roomThemes,
    ...(hadDiscount ? { dealState: sanitizeDealState({ ...s.dealState, nextThemeDiscount: 0 }) } : {}),
  };
}

// Migrate legacy global v4 furniture levels (0..6) into Model 2 ownedFurniture & roomDecor.
export function migrateLegacyFurnitureToRoomDecor(decorCfg, s) {
  const rooms = Math.max(1, Math.floor(s?.rooms ?? 2));
  const owned = new Set(defaultOwnedFurniture(decorCfg));
  const base = defaultRoomSlotMap(decorCfg);
  const fl = s?.furniture ?? {};
  const avgLv = Math.min(5, Math.max(0, Math.round(
    ((fl.bed ?? 0) + (fl.lamp ?? 0) + (fl.comfort ?? 0) + (fl.decor ?? 0)) / 4
  )));
  if (Array.isArray(decorCfg?.items) && avgLv > 0) {
    for (const slot of ROOM_DECOR_SLOTS) {
      const slotItems = decorCfg.items
        .filter((it) => it.slot === slot && (it.tier ?? 0) <= avgLv)
        .sort((a, b) => (a.tier ?? 0) - (b.tier ?? 0));
      for (const it of slotItems) owned.add(it.id);
      const best = slotItems[slotItems.length - 1];
      if (best) base[slot] = best.id;
    }
  }
  const ownedArr = [...owned];
  return {
    ownedFurniture: ownedArr,
    roomDecor: Array.from({ length: rooms }, () => ({ ...base })),
  };
}
