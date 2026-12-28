// Pure logic for Devil Deals & Guest Reviews (Phase 1: data/phase1_deals_th.json).
// Zero Pixi/DOM dependencies so node --test can exercise every branch directly.

const VALID_TRAITS = new Set(['dark', 'sound', 'doll', 'mirror']);
const MAX_ACTIVE_BUFFS = 8;
const MAX_RECENT_REVIEWS = 6;
const DEAL_INTERVAL_NIGHTS = 2;

const clampNum = (v, lo, hi, fb) => (Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : fb);
const clampInt = (v, lo, hi, fb) => (Number.isFinite(v) ? Math.min(hi, Math.max(lo, Math.floor(v))) : fb);

export function defaultDealState() {
  return {
    activeBuffs: [],
    nextThemeDiscount: 0,
    nextNightReviewBonus: 0,
    lastDealNight: 0,
    lastDealId: null,
    recentReviews: [],
  };
}

export function sanitizeDealState(raw) {
  const base = defaultDealState();
  if (!raw || typeof raw !== 'object') return base;

  const activeBuffs = [];
  if (Array.isArray(raw.activeBuffs)) {
    for (const b of raw.activeBuffs) {
      if (!b || typeof b !== 'object') continue;
      const nightsLeft = clampInt(b.nightsLeft, 0, 10, 0);
      if (nightsLeft <= 0) continue;
      const entry = {
        id: typeof b.id === 'string' && b.id ? b.id : 'deal_buff',
        title: typeof b.title === 'string' ? b.title.slice(0, 60) : '',
        nightsLeft,
      };
      if (Number.isFinite(b.fearMult)) entry.fearMult = clampNum(b.fearMult, 0.5, 3, 1);
      if (Number.isFinite(b.moneyMult)) entry.moneyMult = clampNum(b.moneyMult, 0.5, 3, 1);
      if (Number.isFinite(b.staminaCostMult)) entry.staminaCostMult = clampNum(b.staminaCostMult, 0.5, 3, 1);
      if (Number.isFinite(b.bonusTargets)) entry.bonusTargets = clampInt(b.bonusTargets, 0, 3, 0);
      if (Number.isFinite(b.viralTipMult)) entry.viralTipMult = clampNum(b.viralTipMult, 1, 3, 1);
      if (Number.isFinite(b.betAllRoomsScared)) entry.betAllRoomsScared = clampInt(b.betAllRoomsScared, 0, 1e6, 0);
      if (typeof b.traitBoost === 'string' && VALID_TRAITS.has(b.traitBoost) && Number.isFinite(b.mult)) {
        entry.traitBoost = b.traitBoost;
        entry.mult = clampNum(b.mult, 1, 3, 1);
      }
      activeBuffs.push(entry);
      if (activeBuffs.length >= MAX_ACTIVE_BUFFS) break;
    }
  }

  const recentReviews = [];
  if (Array.isArray(raw.recentReviews)) {
    for (const r of raw.recentReviews) {
      if (!r || typeof r !== 'object' || typeof r.id !== 'string' || !r.id) continue;
      recentReviews.push({
        id: r.id,
        night: clampInt(r.night, 0, 1e7, 0),
        guestId: typeof r.guestId === 'string' ? r.guestId : 'guest_normal',
        phobiaHint: typeof r.phobiaHint === 'string' && VALID_TRAITS.has(r.phobiaHint) ? r.phobiaHint : null,
        stars: clampInt(r.stars, 1, 5, 4),
        text: typeof r.text === 'string' ? r.text.slice(0, 240) : '',
      });
      if (recentReviews.length >= MAX_RECENT_REVIEWS) break;
    }
  }

  return {
    activeBuffs,
    nextThemeDiscount: clampNum(raw.nextThemeDiscount, 0, 0.8, 0),
    nextNightReviewBonus: clampNum(raw.nextNightReviewBonus, 0, 0.25, 0),
    lastDealNight: clampInt(raw.lastDealNight, 0, 1e7, 0),
    lastDealId: typeof raw.lastDealId === 'string' && raw.lastDealId ? raw.lastDealId : null,
    recentReviews,
  };
}

export function reviewStarBonusPct(stars) {
  const n = clampInt(stars, 1, 5, 3);
  if (n >= 5) return 0.08;
  if (n === 4) return 0.04;
  return 0;
}

export function getDealModifiers(s) {
  const ds = s?.dealState;
  const out = {
    fearMult: 1,
    moneyMult: 1,
    staminaCostMult: 1,
    bonusTargets: 0,
    viralTipMult: 1,
    traitBoosts: { dark: 1, sound: 1, doll: 1, mirror: 1 },
    betAllRoomsScared: 0,
    nextThemeDiscount: clampNum(ds?.nextThemeDiscount, 0, 0.8, 0),
    reviewMoneyBonusPct: clampNum(ds?.nextNightReviewBonus, 0, 0.25, 0),
  };
  if (!ds || !Array.isArray(ds.activeBuffs)) return out;
  for (const b of ds.activeBuffs) {
    if (!b || (b.nightsLeft ?? 0) <= 0) continue;
    if (Number.isFinite(b.fearMult)) out.fearMult *= b.fearMult;
    if (Number.isFinite(b.moneyMult)) out.moneyMult *= b.moneyMult;
    if (Number.isFinite(b.staminaCostMult)) out.staminaCostMult *= b.staminaCostMult;
    if (Number.isFinite(b.bonusTargets)) out.bonusTargets += b.bonusTargets;
    if (Number.isFinite(b.viralTipMult)) out.viralTipMult *= b.viralTipMult;
    if (Number.isFinite(b.betAllRoomsScared)) out.betAllRoomsScared += b.betAllRoomsScared;
    if (b.traitBoost && VALID_TRAITS.has(b.traitBoost) && Number.isFinite(b.mult)) {
      out.traitBoosts[b.traitBoost] *= b.mult;
    }
  }
  out.fearMult = clampNum(out.fearMult, 0.5, 3, 1);
  out.moneyMult = clampNum(out.moneyMult, 0.5, 3, 1);
  out.staminaCostMult = clampNum(out.staminaCostMult, 0.5, 3, 1);
  out.bonusTargets = clampInt(out.bonusTargets, 0, 3, 0);
  out.viralTipMult = clampNum(out.viralTipMult, 1, 3, 1);
  for (const k of VALID_TRAITS) out.traitBoosts[k] = clampNum(out.traitBoosts[k], 1, 3, 1);
  return out;
}

export function themeCostWithDiscount(baseCost, s) {
  const raw = Number.isFinite(baseCost) ? Math.max(0, baseCost) : 0;
  const disc = clampNum(s?.dealState?.nextThemeDiscount, 0, 0.8, 0);
  return Math.max(0, Math.round(raw * (1 - disc)));
}

export function canAffordDealChoice(s, choice) {
  if (!choice || typeof choice !== 'object') return false;
  const c = choice.cost ?? {};
  const moneyCost = Number.isFinite(c.money) ? Math.max(0, c.money) : 0;
  const fearCost = Number.isFinite(c.fear) ? Math.max(0, c.fear) : 0;
  return (s?.wallet?.money ?? 0) >= moneyCost && (s?.wallet?.fear ?? 0) >= fearCost;
}

export function applyDealChoice(cfg, s, deal, choiceIndex) {
  const choice = deal?.choices?.[choiceIndex];
  if (!choice || !canAffordDealChoice(s, choice)) {
    return { state: s, applied: false, choice: choice ?? null };
  }

  const c = choice.cost ?? {};
  const e = choice.effect ?? {};
  const moneyCost = Number.isFinite(c.money) ? Math.max(0, Math.floor(c.money)) : 0;
  const fearCost = Number.isFinite(c.fear) ? Math.max(0, Math.floor(c.fear)) : 0;
  const instantMoney = Number.isFinite(e.instantMoney) ? Math.max(0, Math.floor(e.instantMoney)) : 0;

  const ds = sanitizeDealState(s.dealState);
  const nextBuffs = ds.activeBuffs.map((b) => ({ ...b }));

  const hasTimed = Number.isFinite(e.fearMult)
    || Number.isFinite(c.moneyMult)
    || Number.isFinite(e.moneyMult)
    || Number.isFinite(c.staminaCostMult)
    || Number.isFinite(e.bonusTargets)
    || Number.isFinite(e.viralTipMult)
    || Number.isFinite(e.betAllRoomsScared)
    || (typeof e.traitBoost === 'string' && VALID_TRAITS.has(e.traitBoost) && Number.isFinite(e.mult));

  if (hasTimed) {
    const nightsLeft = clampInt(e.nights ?? c.nights ?? 1, 1, 10, 1);
    const entry = {
      id: deal.id ?? 'deal',
      title: deal.title ?? '',
      nightsLeft,
    };
    if (Number.isFinite(e.fearMult)) entry.fearMult = clampNum(e.fearMult, 0.5, 3, 1);
    if (Number.isFinite(c.moneyMult)) entry.moneyMult = clampNum(c.moneyMult, 0.5, 3, 1);
    if (Number.isFinite(e.moneyMult)) entry.moneyMult = clampNum((entry.moneyMult ?? 1) * e.moneyMult, 0.5, 3, 1);
    if (Number.isFinite(c.staminaCostMult)) entry.staminaCostMult = clampNum(c.staminaCostMult, 0.5, 3, 1);
    if (Number.isFinite(e.bonusTargets)) entry.bonusTargets = clampInt(e.bonusTargets, 0, 3, 0);
    if (Number.isFinite(e.viralTipMult)) entry.viralTipMult = clampNum(e.viralTipMult, 1, 3, 1);
    if (Number.isFinite(e.betAllRoomsScared)) entry.betAllRoomsScared = clampInt(e.betAllRoomsScared, 0, 1e6, 0);
    if (typeof e.traitBoost === 'string' && VALID_TRAITS.has(e.traitBoost) && Number.isFinite(e.mult)) {
      entry.traitBoost = e.traitBoost;
      entry.mult = clampNum(e.mult, 1, 3, 1);
    }
    nextBuffs.push(entry);
  }

  let nextRoster = s.ghostRoster;
  if (Number.isFinite(e.restoreAllStamina) && e.restoreAllStamina > 0 && Array.isArray(s.ghostRoster)) {
    const maxStam = cfg?.stamina?.max ?? 100;
    const targetStam = Math.min(maxStam, Math.max(0, Math.floor(e.restoreAllStamina)));
    nextRoster = s.ghostRoster.map((g) => ({
      ...g,
      stamina: Math.max(g.stamina ?? 0, targetStam),
      resting: false,
    }));
  }

  const nextThemeDiscount = Number.isFinite(e.nextThemeDiscount)
    ? Math.max(ds.nextThemeDiscount, clampNum(e.nextThemeDiscount, 0, 0.8, 0))
    : ds.nextThemeDiscount;

  const nextState = {
    ...s,
    wallet: {
      money: Math.max(0, (s.wallet?.money ?? 0) - moneyCost + instantMoney),
      fear: Math.max(0, (s.wallet?.fear ?? 0) - fearCost),
    },
    lifetime: {
      money: (s.lifetime?.money ?? 0) + instantMoney,
      fear: s.lifetime?.fear ?? 0,
    },
    ghostRoster: nextRoster,
    dealState: sanitizeDealState({
      ...ds,
      activeBuffs: nextBuffs,
      nextThemeDiscount,
      lastDealNight: s.night ?? ds.lastDealNight,
      lastDealId: deal.id ?? ds.lastDealId,
    }),
  };

  return { state: nextState, applied: true, choice };
}

export function tickDealBuffs(s, { allRoomsScared = false } = {}) {
  const ds = sanitizeDealState(s?.dealState);
  let betPayout = 0;
  let betAttempted = false;
  const remaining = [];
  for (const b of ds.activeBuffs) {
    if ((b.betAllRoomsScared ?? 0) > 0) {
      betAttempted = true;
      if (allRoomsScared) betPayout += b.betAllRoomsScared;
    }
    if ((b.nightsLeft ?? 0) > 1) {
      remaining.push({ ...b, nightsLeft: b.nightsLeft - 1 });
    }
  }
  return {
    dealState: sanitizeDealState({ ...ds, activeBuffs: remaining, nextNightReviewBonus: 0 }),
    betPayout,
    betAttempted,
    betWon: betAttempted && betPayout > 0,
  };
}

export function pickNightReview(dealsCfg, s, roomGuestIds = [], { roomStays = null, quirksCfg = null } = {}) {
  const list = Array.isArray(dealsCfg?.reviews) ? dealsCfg.reviews : [];
  if (!list.length) return null;
  const ds = sanitizeDealState(s?.dealState);
  const lastId = ds.recentReviews[0]?.id ?? null;
  const stays = Array.isArray(roomStays) ? roomStays : (Array.isArray(s?.roomStays) ? s.roomStays : []);

  // If any staying guest has the real_reviewer quirk, prioritize them and grant +1 star bonus.
  const reviewerStay = stays.find((st) => {
    if (!st?.quirk) return false;
    const qDef = Array.isArray(quirksCfg?.quirks)
      ? quirksCfg.quirks.find((q) => q.id === st.quirk)
      : null;
    return Boolean(qDef?.guaranteeReview || st.quirk === 'real_reviewer');
  });

  const guestSet = new Set(roomGuestIds);
  let pool = reviewerStay ? list.filter((r) => r.guestId === reviewerStay.guestTier) : [];
  if (!pool.length) pool = list.filter((r) => guestSet.has(r.guestId));
  if (!pool.length) pool = list;
  const fresh = pool.filter((r) => r.id !== lastId);
  if (fresh.length) pool = fresh;

  const idx = Math.abs((s?.night ?? 0) * 5 + (s?.rooms ?? 2) * 3) % pool.length;
  const picked = pool[idx];
  const matchedStay = reviewerStay && reviewerStay.guestTier === picked.guestId
    ? reviewerStay
    : stays.find((st) => st?.guestTier === picked.guestId);
  const bonusStar = reviewerStay ? 1 : 0;
  const stars = clampInt((picked.stars ?? 4) + bonusStar, 1, 5, 4);
  const bonusPct = reviewStarBonusPct(stars);
  return {
    id: picked.id,
    night: s?.night ?? 0,
    guestId: picked.guestId,
    variant: Number.isInteger(matchedStay?.variant) ? matchedStay.variant : 0,
    phobiaHint: picked.phobiaHint ?? null,
    stars,
    bonusPct,
    fromReviewerQuirk: Boolean(reviewerStay),
    text: picked.text ?? '',
  };
}

export function recordNightReview(s, review) {
  if (!review) return s;
  const ds = sanitizeDealState(s?.dealState);
  const nextReviews = [review, ...ds.recentReviews.filter((r) => r.id !== review.id || r.night !== review.night)]
    .slice(0, MAX_RECENT_REVIEWS);
  const nextBonus = Math.max(ds.nextNightReviewBonus ?? 0, reviewStarBonusPct(review.stars));
  return {
    ...s,
    dealState: sanitizeDealState({ ...ds, recentReviews: nextReviews, nextNightReviewBonus: nextBonus }),
  };
}

export function isDealEligibleForState(deal, s) {
  if (!deal || typeof deal !== 'object') return false;
  const seals = Math.max(0, Math.floor(s?.seals ?? 0));
  const chapter = seals + 1;
  if (Number.isFinite(deal.minSeal) && seals < deal.minSeal) return false;
  if (Number.isFinite(deal.maxSeal) && seals > deal.maxSeal) return false;
  if ((deal.chapter ?? 1) > chapter) return false;
  return true;
}

export function isHighStakesDeal(deal) {
  return Boolean(deal && (deal.chapter ?? 1) >= 4);
}

export function pickNightDeal(dealsCfg, s) {
  const list = Array.isArray(dealsCfg?.deals) ? dealsCfg.deals : [];
  if (!list.length) return null;
  const night = s?.night ?? 0;
  const ds = sanitizeDealState(s?.dealState);
  if (night < DEAL_INTERVAL_NIGHTS) return null;
  if (night - ds.lastDealNight < DEAL_INTERVAL_NIGHTS) return null;

  const seals = Math.max(0, Math.floor(s?.seals ?? 0));
  const chapter = Math.max(1, seals + 1);
  let pool = list.filter((d) => isDealEligibleForState(d, s));
  if (!pool.length) pool = list;
  const fresh = pool.filter((d) => d.id !== ds.lastDealId);
  if (fresh.length) pool = fresh;

  // In Periods 3-5, weight current-period and late-game deals higher so high-stakes deals appear regularly.
  let weighted = pool;
  if (chapter >= 3) {
    weighted = [];
    for (const d of pool) {
      const ch = d.chapter ?? 1;
      const weight = ch === chapter ? 4 : (ch >= 3 ? 2 : 1);
      for (let k = 0; k < weight; k++) weighted.push(d);
    }
  }

  const idx = Math.abs(night * 7 + (s?.rooms ?? 2) * 3 + seals) % weighted.length;
  return weighted[idx] ?? null;
}

const TRAIT_SHORT = { dark: 'มืด', sound: 'เสียง', doll: 'ตุ๊กตา', mirror: 'กระจก' };

export function summarizeActiveBuffs(s) {
  const ds = sanitizeDealState(s?.dealState);
  const tags = [];
  for (const b of ds.activeBuffs) {
    const parts = [];
    if (b.fearMult && b.fearMult !== 1) parts.push(`กลัว ${b.fearMult > 1 ? '+' : ''}${Math.round((b.fearMult - 1) * 100)}%`);
    if (b.moneyMult && b.moneyMult !== 1) parts.push(`เงิน ${b.moneyMult > 1 ? '+' : ''}${Math.round((b.moneyMult - 1) * 100)}%`);
    if (b.traitBoost && b.mult > 1) parts.push(`สาย${TRAIT_SHORT[b.traitBoost] ?? b.traitBoost} x${b.mult}`);
    if (b.bonusTargets > 0) parts.push(`หลอกเพิ่ม +${b.bonusTargets} ห้อง`);
    if (b.viralTipMult > 1) parts.push(`ทิปไวรัล +${Math.round((b.viralTipMult - 1) * 100)}%`);
    if (b.betAllRoomsScared > 0) parts.push(`พนันหลอกครบทุกห้อง +${b.betAllRoomsScared.toLocaleString('en-US')}`);
    if (b.staminaCostMult > 1) parts.push(`เหนื่อยไว x${b.staminaCostMult}`);
    if (parts.length) tags.push(`${parts.join(' · ')} (${b.nightsLeft} คืน)`);
  }
  if (ds.nextThemeDiscount > 0) {
    tags.push(`ลดค่าซื้อธีมถัดไป ${Math.round(ds.nextThemeDiscount * 100)}%`);
  }
  if (ds.nextNightReviewBonus > 0) {
    tags.push(`โบนัสดาวโรงแรม +${Math.round(ds.nextNightReviewBonus * 100)}% (คืนถัดไป)`);
  }
  return tags;
}
