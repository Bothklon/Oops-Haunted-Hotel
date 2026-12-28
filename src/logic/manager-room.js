// Pure logic for the Manager's Private Room behind the Floor G Counter.
// Zero Pixi/DOM dependencies so node --test can run all checks directly.

export const MANAGER_ROOM_SLOTS = Object.freeze(['wall', 'desk', 'lamp', 'corner', 'shelf']);

export const MANAGER_ROOM_BUFF_CAPS = Object.freeze({
  moneyPct: 0.12,
  fearPct: 0.12,
  viralTipPct: 0.08,
  staminaRegen: 10,
});

export const DEFAULT_MANAGER_ROOM_EQUIPPED = Object.freeze({
  wall: 'wall_wood',
  desk: 'desk_crate',
  lamp: 'lamp_candle',
  corner: 'corner_cushion',
  shelf: 'shelf_empty',
});

export const DEFAULT_MANAGER_ROOM_OWNED = Object.freeze(Object.values(DEFAULT_MANAGER_ROOM_EQUIPPED));

export function defaultManagerRoom(roomCfg = null) {
  const equipped = { ...DEFAULT_MANAGER_ROOM_EQUIPPED };
  const owned = new Set(DEFAULT_MANAGER_ROOM_OWNED);
  if (Array.isArray(roomCfg?.items)) {
    for (const item of roomCfg.items) {
      if (item?.starter && MANAGER_ROOM_SLOTS.includes(item.slot) && typeof item.id === 'string') {
        equipped[item.slot] = item.id;
        owned.add(item.id);
      }
    }
  }
  return { owned: [...owned], equipped };
}

function itemIndex(roomCfg) {
  const map = new Map();
  if (Array.isArray(roomCfg?.items)) {
    for (const item of roomCfg.items) {
      if (item && typeof item.id === 'string' && MANAGER_ROOM_SLOTS.includes(item.slot)) {
        map.set(item.id, item);
      }
    }
  }
  return map;
}

export function sanitizeManagerRoom(raw, roomCfg = null) {
  const base = defaultManagerRoom(roomCfg);
  const byId = itemIndex(roomCfg);
  const hasCatalog = byId.size > 0;

  const owned = new Set(base.owned);
  if (Array.isArray(raw?.owned)) {
    for (const id of raw.owned) {
      if (typeof id !== 'string' || !id) continue;
      if (!hasCatalog || byId.has(id)) owned.add(id);
    }
  }

  const equipped = { ...base.equipped };
  const rawEq = raw?.equipped && typeof raw.equipped === 'object' ? raw.equipped : {};
  for (const slot of MANAGER_ROOM_SLOTS) {
    const id = rawEq[slot];
    if (typeof id !== 'string' || !owned.has(id)) continue;
    if (!hasCatalog || byId.get(id)?.slot === slot) {
      equipped[slot] = id;
    }
  }

  return { owned: [...owned], equipped };
}

// Reuses the same unlockBy rule shape as economy.isConditionMet plus collection/endings/NG+ checks.
export function isManagerRoomItemUnlocked(cfg, s, item, conditionFn = null) {
  if (!item) return false;
  if (item.starter) return true;
  if (s?.managerRoom?.owned?.includes(item.id)) return true;
  const cond = item.unlockBy;
  if (!cond) return true;
  if (typeof conditionFn === 'function' && !conditionFn(cfg, s, item)) return false;
  if (Number.isFinite(cond.collectionGhosts) && (s?.collection?.ghosts?.length ?? 0) < cond.collectionGhosts) return false;
  if (Number.isFinite(cond.collectionGuests) && (s?.collection?.guests?.length ?? 0) < cond.collectionGuests) return false;
  if (Number.isFinite(cond.endings) && (s?.endings?.length ?? 0) < cond.endings) return false;
  if (Number.isFinite(cond.ngPlusCycle) && (s?.meta?.cycle ?? 0) < cond.ngPlusCycle) return false;
  if (Number.isFinite(cond.finishedRounds) && (s?.meta?.finished ?? s?.meta?.cycle ?? 0) < cond.finishedRounds) return false;
  return true;
}

const clampNum = (v, lo, hi) => (Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : lo);

// Additive light buffs summed across equipped items with hard balance caps.
export function getManagerRoomBuffs(roomCfg, s) {
  const caps = {
    moneyPct: clampNum(roomCfg?.caps?.moneyPct ?? MANAGER_ROOM_BUFF_CAPS.moneyPct, 0, 0.2),
    fearPct: clampNum(roomCfg?.caps?.fearPct ?? MANAGER_ROOM_BUFF_CAPS.fearPct, 0, 0.2),
    viralTipPct: clampNum(roomCfg?.caps?.viralTipPct ?? MANAGER_ROOM_BUFF_CAPS.viralTipPct, 0, 0.15),
    staminaRegen: clampNum(roomCfg?.caps?.staminaRegen ?? MANAGER_ROOM_BUFF_CAPS.staminaRegen, 0, 20),
  };
  const totals = { moneyPct: 0, fearPct: 0, viralTipPct: 0, staminaRegen: 0 };
  if (!roomCfg || !Array.isArray(roomCfg.items) || !s?.managerRoom?.equipped) return totals;

  const byId = itemIndex(roomCfg);
  const owned = new Set(Array.isArray(s.managerRoom.owned) ? s.managerRoom.owned : []);
  for (const slot of MANAGER_ROOM_SLOTS) {
    const id = s.managerRoom.equipped[slot];
    if (!id || !owned.has(id)) continue;
    const item = byId.get(id);
    if (!item || item.slot !== slot || !item.buff) continue;
    totals.moneyPct += Number.isFinite(item.buff.moneyPct) ? Math.max(0, item.buff.moneyPct) : 0;
    totals.fearPct += Number.isFinite(item.buff.fearPct) ? Math.max(0, item.buff.fearPct) : 0;
    totals.viralTipPct += Number.isFinite(item.buff.viralTipPct) ? Math.max(0, item.buff.viralTipPct) : 0;
    totals.staminaRegen += Number.isFinite(item.buff.staminaRegen) ? Math.max(0, item.buff.staminaRegen) : 0;
  }

  return {
    moneyPct: Math.round(Math.min(caps.moneyPct, totals.moneyPct) * 1000) / 1000,
    fearPct: Math.round(Math.min(caps.fearPct, totals.fearPct) * 1000) / 1000,
    viralTipPct: Math.round(Math.min(caps.viralTipPct, totals.viralTipPct) * 1000) / 1000,
    staminaRegen: Math.round(Math.min(caps.staminaRegen, totals.staminaRegen)),
  };
}

export function buyManagerRoomItem(cfg, roomCfg, s, itemId, conditionFn = null) {
  if (!roomCfg || !s) return s;
  const item = itemIndex(roomCfg).get(itemId);
  if (!item) return s;
  const mr = sanitizeManagerRoom(s.managerRoom, roomCfg);
  if (mr.owned.includes(item.id)) {
    return equipManagerRoomItem(roomCfg, s, item.id);
  }
  if (!isManagerRoomItemUnlocked(cfg, s, item, conditionFn)) return s;
  const currency = item.currency === 'fear' ? 'fear' : 'money';
  const cost = Number.isFinite(item.cost) ? Math.max(0, Math.floor(item.cost)) : 0;
  if ((s.wallet?.[currency] ?? 0) < cost) return s;

  return {
    ...s,
    wallet: { ...s.wallet, [currency]: s.wallet[currency] - cost },
    managerRoom: {
      owned: [...mr.owned, item.id],
      equipped: { ...mr.equipped, [item.slot]: item.id },
    },
  };
}

export function equipManagerRoomItem(roomCfg, s, itemId) {
  if (!roomCfg || !s) return s;
  const item = itemIndex(roomCfg).get(itemId);
  if (!item) return s;
  const mr = sanitizeManagerRoom(s.managerRoom, roomCfg);
  if (!mr.owned.includes(item.id)) return s;
  if (mr.equipped[item.slot] === item.id) return s;
  return {
    ...s,
    managerRoom: {
      ...mr,
      equipped: { ...mr.equipped, [item.slot]: item.id },
    },
  };
}

export function carryOverManagerRoom(roomCfg, prevRoom) {
  return sanitizeManagerRoom(prevRoom, roomCfg);
}
