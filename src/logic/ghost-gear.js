// Pure logic for the ghost wardrobe (2 slots: head + charm). No Pixi, no DOM.
// Rules: a mission unlocks a piece for good, it is bought once, and one ghost wears it at a time.

export const GHOST_GEAR_SLOTS = Object.freeze(['head', 'charm']);
export const GHOST_LOOK_COUNT = 3;
// Every condition key a gear piece may use. A test rejects anything else, because unknown keys are never checked.
export const GEAR_UNLOCK_KEYS = Object.freeze(['night', 'seal', 'rooms', 'ghostLevel', 'theme', 'collectionGhosts', 'collectionGuests']);

export const defaultGhostGear = () => ({ unlocked: [], owned: [] });

const itemsOf = (cfg) => (Array.isArray(cfg?.ghostGear?.items) ? cfg.ghostGear.items : []);
export const gearItem = (cfg, id) => itemsOf(cfg).find((it) => it.id === id) ?? null;
export const isGearOwned = (s, id) => Boolean(s?.ghostGear?.owned?.includes(id));

const have = {
  night: (s) => s.night ?? 0,
  seal: (s) => s.seals ?? 0,
  rooms: (s) => s.rooms ?? 0,
  ghostLevel: (s) => Math.max(0, ...(s.ghostRoster ?? []).map((g) => g.level ?? 0)),
  collectionGhosts: (s) => s.collection?.ghosts?.length ?? 0,
  collectionGuests: (s) => s.collection?.guests?.length ?? 0,
};

/** One row per condition: { key, cur, req, done, theme? }. Themes count as 0/1. */
export function gearConditions(s, item) {
  return Object.entries(item?.unlockBy ?? {}).map(([key, want]) => {
    if (key === 'theme') {
      const done = Boolean(s.roomThemes?.includes(want));
      return { key, theme: want, cur: done ? 1 : 0, req: 1, done };
    }
    const raw = have[key] ? have[key](s) : 0; // an unknown key stays locked instead of unlocking for free
    return { key, cur: Math.min(raw, want), req: want, done: raw >= want };
  });
}

export function isGearUnlocked(cfg, s, id) {
  const it = gearItem(cfg, id);
  if (!it) return false;
  return Boolean(s?.ghostGear?.unlocked?.includes(id)) || isGearOwned(s, id) || gearConditions(s, it).every((c) => c.done);
}

/** Records missions that are complete now, so later changes (such as another room theme) never lock a piece again. */
export function syncGearUnlocks(cfg, s) {
  const fresh = itemsOf(cfg).filter((it) => !s.ghostGear?.unlocked?.includes(it.id) && isGearUnlocked(cfg, s, it.id));
  if (!fresh.length) return s;
  const cur = s.ghostGear ?? defaultGhostGear();
  return { ...s, ghostGear: { ...cur, unlocked: [...cur.unlocked, ...fresh.map((it) => it.id)] } };
}

export function newlyUnlockedGear(prev, next) {
  const before = new Set(prev?.ghostGear?.unlocked ?? []);
  return (next?.ghostGear?.unlocked ?? []).filter((id) => !before.has(id));
}

export const gearWearer = (s, id) => s?.ghostRoster?.find((g) => GHOST_GEAR_SLOTS.some((slot) => g.gear?.[slot] === id)) ?? null;

/** Puts an owned piece on a ghost and takes it off whoever wore it. */
export function equipGear(cfg, s, uid, id) {
  const it = gearItem(cfg, id);
  if (!it || !isGearOwned(s, id)) return s;
  const target = s.ghostRoster.find((g) => g.uid === uid);
  if (!target || target.gear?.[it.slot] === id) return s;
  return {
    ...s,
    ghostRoster: s.ghostRoster.map((g) => {
      if (g.uid === uid) return { ...g, gear: { ...g.gear, [it.slot]: id } };
      return g.gear?.[it.slot] === id ? withoutSlot(g, it.slot) : g;
    }),
  };
}

function withoutSlot(g, slot) {
  const gear = { ...g.gear };
  delete gear[slot];
  return { ...g, gear };
}

export function unequipGear(s, uid, slot) {
  if (!s.ghostRoster.find((g) => g.uid === uid)?.gear?.[slot]) return s;
  return { ...s, ghostRoster: s.ghostRoster.map((g) => (g.uid === uid ? withoutSlot(g, slot) : g)) };
}

/** Buys once and, with a uid, dresses that ghost. Returns the same state when it is not possible. */
export function buyGear(cfg, s, id, uid = null) {
  const it = gearItem(cfg, id);
  if (!it || isGearOwned(s, id) || !isGearUnlocked(cfg, s, id)) return s;
  const cur = it.currency === 'fear' ? 'fear' : 'money';
  const cost = Number.isFinite(it.cost) ? Math.max(0, it.cost) : Infinity;
  if (!((s.wallet?.[cur] ?? 0) >= cost)) return s;
  const bag = s.ghostGear ?? defaultGhostGear();
  const next = {
    ...s,
    wallet: { ...s.wallet, [cur]: s.wallet[cur] - cost },
    ghostGear: { unlocked: [...new Set([...bag.unlocked, id])], owned: [...bag.owned, id] },
  };
  return uid ? equipGear(cfg, next, uid, id) : next;
}

/** Own skill plus worn gear, summed per key. Names and descriptions are ignored. */
export function ghostEffects(cfg, g) {
  const fx = {};
  const add = (src) => {
    for (const [k, v] of Object.entries(src ?? {})) if (Number.isFinite(v)) fx[k] = (fx[k] ?? 0) + v;
  };
  add(cfg?.ghosts?.[g?.type]?.passive);
  for (const slot of GHOST_GEAR_SLOTS) {
    const it = g?.gear?.[slot] ? gearItem(cfg, g.gear[slot]) : null;
    if (it?.slot === slot) add(it.effect);
  }
  return fx;
}

/** Colour look 0..2. Ghosts without a chosen look keep the one they always had (from their uid). */
export function ghostLook(member, fallbackIdx = 0) {
  if (Number.isInteger(member?.look)) return ((member.look % GHOST_LOOK_COUNT) + GHOST_LOOK_COUNT) % GHOST_LOOK_COUNT;
  const digits = parseInt(String(member?.uid ?? '').replace(/\D+/g, ''), 10);
  return Number.isFinite(digits) && digits > 0 ? (digits - 1) % GHOST_LOOK_COUNT : fallbackIdx % GHOST_LOOK_COUNT;
}

export function setGhostLook(s, uid, look) {
  if (!Number.isInteger(look) || look < 0 || look >= GHOST_LOOK_COUNT) return s;
  return { ...s, ghostRoster: s.ghostRoster.map((g) => (g.uid === uid ? { ...g, look } : g)) };
}

/** Picks a ghost's dressing reaction line from data/ghost_gear_th.json (special item -> slot -> remove). */
export function pickGearQuip(gearTxt, ghostType, action, itemId = null, slot = 'head') {
  const q = gearTxt?.quips?.[ghostType];
  if (!q || typeof q !== 'object') return '';
  if (action === 'remove') return typeof q.remove === 'string' ? q.remove : '';
  if (itemId && typeof q.special?.[itemId] === 'string') return q.special[itemId];
  return typeof q[slot] === 'string' ? q[slot] : '';
}

// ---- Save cleaning. Without a catalogue (its file failed to load) ids are kept, so a bad load never deletes gear. ----
const looksLikeGear = (id) => typeof id === 'string' && /^(head|charm)_[a-z]{1,24}$/.test(id);
const slotOf = (cfg, id) => (itemsOf(cfg).length ? gearItem(cfg, id)?.slot : (looksLikeGear(id) ? id.split('_')[0] : null)) ?? null;

export function sanitizeGhostGear(cfg, raw) {
  const clean = (list) => [...new Set(Array.isArray(list) ? list : [])].filter((id) => slotOf(cfg, id)).slice(0, 64);
  const owned = clean(raw?.owned);
  return { owned, unlocked: [...new Set([...clean(raw?.unlocked), ...owned])] };
}

/** Cleans one ghost's gear. `taken` is shared by the whole roster so a piece is worn only once. */
export function sanitizeWornGear(cfg, raw, owned, taken) {
  const out = {};
  for (const slot of GHOST_GEAR_SLOTS) {
    const id = raw?.[slot];
    if (typeof id !== 'string' || slotOf(cfg, id) !== slot || !owned.includes(id) || taken.has(id)) continue;
    taken.add(id);
    out[slot] = id;
  }
  return out;
}
