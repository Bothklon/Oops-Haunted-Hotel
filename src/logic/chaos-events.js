// Pure logic for Chaotic Day/Night Choice Events (data/chaos_events_th.json).
// Zero Pixi/DOM dependencies so node --test can validate every branch directly.

import { sanitizeDealState } from './deals-reviews.js';

const VALID_TRAITS = new Set(['dark', 'sound', 'doll', 'mirror']);
const DAY_COOLDOWN_NIGHTS = 2;
const NIGHT_COOLDOWN_NIGHTS = 2;

const clampNum = (v, lo, hi, fb) => (Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : fb);
const clampInt = (v, lo, hi, fb) => (Number.isFinite(v) ? Math.min(hi, Math.max(lo, Math.floor(v))) : fb);

export function defaultChaosState() {
  return {
    lastDayNight: 0,
    lastNightEventNight: -1,
    lastDayId: null,
    lastNightId: null,
  };
}

export function sanitizeChaosState(raw) {
  const base = defaultChaosState();
  if (!raw || typeof raw !== 'object') return base;
  return {
    lastDayNight: clampInt(raw.lastDayNight, 0, 1e7, 0),
    lastNightEventNight: clampInt(raw.lastNightEventNight, -1, 1e7, -1),
    lastDayId: typeof raw.lastDayId === 'string' && raw.lastDayId ? raw.lastDayId.slice(0, 64) : null,
    lastNightId: typeof raw.lastNightId === 'string' && raw.lastNightId ? raw.lastNightId.slice(0, 64) : null,
  };
}

/** Accepts either { events: [{ timeOfDay: 'day'|'night', ... }] } or { day: [...], night: [...] }. */
export function normalizeChaosCatalog(raw) {
  const day = [];
  const night = [];
  if (!raw || typeof raw !== 'object') return { day, night };
  if (Array.isArray(raw.events)) {
    for (const ev of raw.events) {
      if (!ev || typeof ev !== 'object' || !ev.id) continue;
      if (ev.timeOfDay === 'night') night.push(ev);
      else day.push({ ...ev, timeOfDay: 'day' });
    }
  }
  if (Array.isArray(raw.day)) {
    for (const ev of raw.day) {
      if (ev && typeof ev === 'object' && ev.id) day.push({ ...ev, timeOfDay: 'day' });
    }
  }
  if (Array.isArray(raw.night)) {
    for (const ev of raw.night) {
      if (ev && typeof ev === 'object' && ev.id) night.push({ ...ev, timeOfDay: 'night' });
    }
  }
  return { day, night };
}

export function canAffordChaosChoice(s, choice) {
  if (!choice || typeof choice !== 'object') return false;
  const c = choice.cost ?? {};
  const moneyCost = Number.isFinite(c.money) ? Math.max(0, c.money) : 0;
  const fearCost = Number.isFinite(c.fear) ? Math.max(0, c.fear) : 0;
  return (s?.wallet?.money ?? 0) >= moneyCost && (s?.wallet?.fear ?? 0) >= fearCost;
}

export function pickDayChaosEvent(chaosCfg, s, { hasDealPending = false } = {}) {
  if (hasDealPending) return null;
  const { day } = normalizeChaosCatalog(chaosCfg);
  if (!day.length) return null;
  const night = s?.night ?? 0;
  if (night < 1) return null;
  const cs = sanitizeChaosState(s?.chaosState);
  if (night - cs.lastDayNight < DAY_COOLDOWN_NIGHTS) return null;

  const seals = s?.seals ?? 0;
  let pool = day.filter((ev) => (ev.minSeal ?? 0) <= seals);
  if (!pool.length) pool = day;
  const fresh = pool.filter((ev) => ev.id !== cs.lastDayId);
  if (fresh.length) pool = fresh;

  const idx = Math.abs(night * 11 + (s?.rooms ?? 2) * 5 + seals * 3) % pool.length;
  return pool[idx] ?? null;
}

export function pickNightChaosEvent(chaosCfg, s) {
  const { night: list } = normalizeChaosCatalog(chaosCfg);
  if (!list.length) return null;
  const curNight = s?.night ?? 0;
  if (curNight < 1) return null;
  const cs = sanitizeChaosState(s?.chaosState);
  if (cs.lastNightEventNight >= 0 && curNight - cs.lastNightEventNight < NIGHT_COOLDOWN_NIGHTS) return null;

  const seals = s?.seals ?? 0;
  let pool = list.filter((ev) => (ev.minSeal ?? 0) <= seals);
  if (!pool.length) pool = list;
  const fresh = pool.filter((ev) => ev.id !== cs.lastNightId);
  if (fresh.length) pool = fresh;

  const idx = Math.abs(curNight * 13 + (s?.rooms ?? 2) * 7 + seals * 5) % pool.length;
  return pool[idx] ?? null;
}

export function applyChaosChoice(cfg, s, ev, choiceIndex) {
  const choice = ev?.choices?.[choiceIndex];
  if (!choice || !canAffordChaosChoice(s, choice)) {
    return { state: s, applied: false, choice: choice ?? null };
  }

  const c = choice.cost ?? {};
  const e = choice.effect ?? {};
  const moneyCost = Number.isFinite(c.money) ? Math.max(0, Math.floor(c.money)) : 0;
  const fearCost = Number.isFinite(c.fear) ? Math.max(0, Math.floor(c.fear)) : 0;
  const instantMoney = Number.isFinite(e.instantMoney) ? Math.max(0, Math.floor(e.instantMoney)) : 0;
  const instantFear = Number.isFinite(e.instantFear) ? Math.max(0, Math.floor(e.instantFear)) : 0;

  const ds = sanitizeDealState(s?.dealState);
  const nextBuffs = ds.activeBuffs.map((b) => ({ ...b }));

  const stamMult = Number.isFinite(c.staminaCostMult)
    ? c.staminaCostMult
    : (Number.isFinite(e.staminaCostMult) ? e.staminaCostMult : null);
  const moneyMultCombined = (Number.isFinite(c.moneyMult) ? c.moneyMult : 1)
    * (Number.isFinite(e.moneyMult) ? e.moneyMult : 1);
  const hasMoneyMult = Number.isFinite(c.moneyMult) || Number.isFinite(e.moneyMult);

  const hasTimed = Number.isFinite(e.fearMult)
    || hasMoneyMult
    || stamMult !== null
    || Number.isFinite(e.bonusTargets)
    || Number.isFinite(e.viralTipMult)
    || (typeof e.traitBoost === 'string' && VALID_TRAITS.has(e.traitBoost) && Number.isFinite(e.mult));

  if (hasTimed) {
    const nightsLeft = clampInt(e.nights ?? c.nights ?? 1, 1, 10, 1);
    const entry = {
      id: ev.id ?? 'chaos_evt',
      title: ev.title ?? '',
      nightsLeft,
    };
    if (Number.isFinite(e.fearMult)) entry.fearMult = clampNum(e.fearMult, 0.5, 3, 1);
    if (hasMoneyMult) entry.moneyMult = clampNum(moneyMultCombined, 0.5, 3, 1);
    if (stamMult !== null) entry.staminaCostMult = clampNum(stamMult, 0.5, 3, 1);
    if (Number.isFinite(e.bonusTargets)) entry.bonusTargets = clampInt(e.bonusTargets, 0, 3, 0);
    if (Number.isFinite(e.viralTipMult)) entry.viralTipMult = clampNum(e.viralTipMult, 1, 3, 1);
    if (typeof e.traitBoost === 'string' && VALID_TRAITS.has(e.traitBoost) && Number.isFinite(e.mult)) {
      entry.traitBoost = e.traitBoost;
      entry.mult = clampNum(e.mult, 1, 3, 1);
    }
    nextBuffs.push(entry);
  }

  let nextRoster = s.ghostRoster;
  if (Number.isFinite(e.restoreAllStamina) && e.restoreAllStamina > 0 && Array.isArray(s.ghostRoster)) {
    const maxStam = cfg?.stamina?.max ?? 100;
    const delta = Math.floor(e.restoreAllStamina);
    nextRoster = s.ghostRoster.map((g) => ({
      ...g,
      stamina: delta >= maxStam ? maxStam : Math.min(maxStam, (g.stamina ?? 0) + delta),
      resting: false,
    }));
  }

  const nextNightReviewBonus = Number.isFinite(e.reviewBonusPct) && e.reviewBonusPct > 0
    ? Math.max(ds.nextNightReviewBonus ?? 0, clampNum(e.reviewBonusPct, 0, 0.25, 0))
    : (ds.nextNightReviewBonus ?? 0);

  const cs = sanitizeChaosState(s?.chaosState);
  const isNightEvt = ev.timeOfDay === 'night';
  const nextChaosState = sanitizeChaosState({
    ...cs,
    ...(isNightEvt
      ? { lastNightEventNight: s?.night ?? 0, lastNightId: ev.id ?? cs.lastNightId }
      : { lastDayNight: s?.night ?? 0, lastDayId: ev.id ?? cs.lastDayId }),
  });

  const nextState = {
    ...s,
    wallet: {
      money: Math.max(0, (s.wallet?.money ?? 0) - moneyCost + instantMoney),
      fear: Math.max(0, (s.wallet?.fear ?? 0) - fearCost + instantFear),
    },
    lifetime: {
      money: (s.lifetime?.money ?? 0) + instantMoney,
      fear: (s.lifetime?.fear ?? 0) + instantFear,
    },
    ghostRoster: nextRoster,
    dealState: sanitizeDealState({
      ...ds,
      activeBuffs: nextBuffs,
      nextNightReviewBonus,
    }),
    chaosState: nextChaosState,
  };

  return { state: nextState, applied: true, choice };
}
