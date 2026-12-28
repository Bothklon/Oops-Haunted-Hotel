// Pure logic for Period 3-5 Late-Game Sub-Missions (Bounties) & Balance-Tilt Warning.
// Zero PixiJS / DOM dependencies so `node --test` can verify every branch deterministically.

const DEFAULT_COOLDOWN_NIGHTS = 5;
const IMBALANCE_GAP_TRIGGER = 0.25; // >= 25% progress gap between money & fear
const IMBALANCE_GAP_CLEAR = 0.15;   // clears automatically once gap drops < 15%
const IMBALANCE_STREAK_REQ = 3;     // must persist 3 consecutive nights
const IMBALANCE_WARN_COOLDOWN = 5;  // warn at most once per 5 nights
const MAX_DIRECT_REWARD_MULT = 1.5; // hard cap for flat moneyBonusPct/fearBonusPct
const MAX_TRAILING_NIGHT_MULT = 2.0; // hard cap for trailingNightMult per QA spec
const MAX_STAMINA_RESTORE = 50;     // hard cap: <= +50 stamina points

const FALLBACK_CHALLENGES = [
  {
    id: 'bounty_p3_vip_phobia',
    minSeal: 2,
    title: 'ใบสั่งหลอนแขกตัวตึง',
    shortGoal: 'หลอกแขกตัวตึงตรงจุดอ่อน {cur}/{target}',
    text: 'คืนนี้แขกสายแข็งเข้าพักเพียบ ลองหลอกหมอผี วีไอพี ทายาท หรือเสี่ยให้ตรงจุดอ่อนครบ 2 ห้องสิ',
    completeText: 'สะใจ! แขกใจแข็งร้องลั่นแบบนี้ ข้าแถมโบนัสปิดบัญชีให้เลย',
    rewardHint: '+โบนัสฝั่งตามหลัง 1.5 คืน',
    condition: { type: 'phobia_match_tiers', tiers: ['guest_exorcist', 'guest_vip', 'guest_heir', 'guest_tycoon'], count: 2 },
    reward: { trailingNightMult: 1.5, restoreAllStamina: 0 },
    juice: { anim: 'bounce', fx: 'cash_burst', sfx: 'stamp_thud' },
  },
  {
    id: 'bounty_p3_combo_trio',
    minSeal: 2,
    title: 'วงผีประสานหลอน',
    shortGoal: 'ติดคอมโบผี 3 สายในคืนเดียว ({cur}/{target})',
    text: 'จัดผีอย่างน้อย 3 สายลงประสานหลอนในคืนเดียวให้ดูหน่อย ถ้าจังหวะสวยข้าชงกาแฟนรกแจกทั้งตึก',
    completeText: 'เข้าขากันดีนี่ เอาแรงคืนไปทั้งตึก คืนหน้าลุยต่อได้เลย',
    rewardHint: '+โบนัสฝั่งตามหลัง 1.2 คืน · ฟื้นแรงผี +30%',
    condition: { type: 'combo_ghost_types', minTypes: 3 },
    reward: { trailingNightMult: 1.2, restoreAllStamina: 30 },
    juice: { anim: 'shake', fx: 'sparkle', sfx: 'bell_ding' },
  },
];

const FALLBACK_WARNINGS = {
  fearTrailing: {
    shortLabel: 'ความกลัวตามหลัง · เสี่ยงจบสายเจ้าสัว',
    hint: 'สลับสกิลผู้จัดการสายหลอน หรือจัดผีให้ตรงจุดอ่อนแขกบนชั้นนั้น',
    devilLines: ['เงินล้นตู้แต่ความกลัวตามหลังห่างนะเจ้า ปล่อยไว้ระวังหลุดไปจบสายเจ้าสัวล่ะ'],
    juice: { sfx: 'paper_rustle' },
  },
  moneyTrailing: {
    shortLabel: 'เงินตามหลัง · เสี่ยงจบสายผู้จัดการนรก',
    hint: 'อัปเตียงและเฟอร์นิเจอร์เพิ่มค่าห้อง หรือเลือกตัวเลือกเก็บเงินหน้าเคาน์เตอร์',
    devilLines: ['หลอนจนแขกขวัญผวา แต่เงินในบัญชีตามหลังห่างนะ ระวังได้ตำแหน่งผู้จัดการนรกฟรี ๆ'],
    juice: { sfx: 'paper_rustle' },
  },
};

const clamp = (v, min, max) => Math.min(max, Math.max(min, v));

export function defaultLateChallengeState() {
  return {
    activeId: null,
    assignedNight: -1,
    cooldownUntilNight: 0,
    completedIds: [],
    imbalanceStreak: 0,
    imbalanceSide: null,
    lastWarnNight: -99,
    warnActive: false,
  };
}

export function sanitizeLateChallengeState(raw) {
  const base = defaultLateChallengeState();
  if (!raw || typeof raw !== 'object') return base;
  const activeId = typeof raw.activeId === 'string' && raw.activeId.length > 0 && raw.activeId.length <= 64
    ? raw.activeId
    : null;
  const assignedNight = Number.isFinite(raw.assignedNight) ? Math.max(-1, Math.floor(raw.assignedNight)) : -1;
  const cooldownUntilNight = Number.isFinite(raw.cooldownUntilNight) ? Math.max(0, Math.floor(raw.cooldownUntilNight)) : 0;
  const completedIds = Array.isArray(raw.completedIds)
    ? [...new Set(raw.completedIds.filter((id) => typeof id === 'string' && id.length > 0 && id.length <= 64))].slice(0, 32)
    : [];
  const imbalanceStreak = Number.isFinite(raw.imbalanceStreak) ? clamp(Math.floor(raw.imbalanceStreak), 0, 99) : 0;
  const imbalanceSide = raw.imbalanceSide === 'fear' || raw.imbalanceSide === 'money' ? raw.imbalanceSide : null;
  const lastWarnNight = Number.isFinite(raw.lastWarnNight) ? Math.max(-99, Math.floor(raw.lastWarnNight)) : -99;
  const warnActive = Boolean(raw.warnActive && imbalanceSide);
  return {
    activeId,
    assignedNight,
    cooldownUntilNight,
    completedIds,
    imbalanceStreak,
    imbalanceSide,
    lastWarnNight,
    warnActive,
  };
}

export function normalizeLateChallengesConfig(raw) {
  const srcList = Array.isArray(raw?.bounties)
    ? raw.bounties
    : (Array.isArray(raw?.challenges) ? raw.challenges : null);

  const challenges = (srcList && srcList.length ? srcList : FALLBACK_CHALLENGES)
    .filter((c) => c && typeof c.id === 'string' && c.condition && typeof c.condition.type === 'string')
    .map((c) => ({
      id: c.id,
      minSeal: Number.isFinite(c.minSeal) ? Math.max(0, Math.floor(c.minSeal)) : 2,
      title: typeof c.title === 'string' ? c.title : 'ใบสั่งพิเศษจากเจ้าหนี้',
      shortGoal: typeof c.shortGoal === 'string' ? c.shortGoal : '',
      text: typeof c.text === 'string' ? c.text : '',
      completeText: typeof c.completeText === 'string' ? c.completeText : 'ทำสำเร็จแล้ว! รับโบนัสไปเลย',
      rewardHint: typeof c.rewardHint === 'string' ? c.rewardHint : '',
      condition: c.condition,
      reward: c.reward && typeof c.reward === 'object' ? c.reward : { trailingNightMult: 1.2 },
      juice: c.juice && typeof c.juice === 'object' ? c.juice : { sfx: 'stamp_thud' },
    }));

  const rawCfg = raw?.config ?? {};
  const rawUi = raw?.ui ?? {};
  const rawWarn = raw?.imbalanceWarnings ?? raw?.warnings ?? {};
  const fearSrc = rawWarn.money_ahead ?? rawWarn.fearTrailing ?? rawWarn.moneyLead ?? {};
  const moneySrc = rawWarn.fear_ahead ?? rawWarn.moneyTrailing ?? rawWarn.fearLead ?? {};

  return {
    bountyMinSeal: Number.isFinite(rawCfg.bountyMinSeal) ? clamp(Math.floor(rawCfg.bountyMinSeal), 0, 5) : 2,
    cooldownNights: Number.isFinite(rawCfg.bountyCooldownNights ?? raw?.cooldownNights)
      ? clamp(Math.floor(rawCfg.bountyCooldownNights ?? raw?.cooldownNights), 2, 10)
      : DEFAULT_COOLDOWN_NIGHTS,
    imbalanceMinSeal: Number.isFinite(rawCfg.imbalanceMinSeal) ? clamp(Math.floor(rawCfg.imbalanceMinSeal), 0, 5) : 1,
    imbalanceGapPct: Number.isFinite(rawCfg.imbalanceGapPct) ? clamp(rawCfg.imbalanceGapPct, 0.1, 0.6) : IMBALANCE_GAP_TRIGGER,
    imbalanceClearGapPct: Number.isFinite(rawCfg.imbalanceClearGapPct) ? clamp(rawCfg.imbalanceClearGapPct, 0.05, 0.4) : IMBALANCE_GAP_CLEAR,
    imbalanceStreakNights: Number.isFinite(rawCfg.imbalanceStreakNights) ? clamp(Math.floor(rawCfg.imbalanceStreakNights), 1, 10) : IMBALANCE_STREAK_REQ,
    imbalanceCooldownNights: Number.isFinite(rawCfg.imbalanceCooldownNights) ? clamp(Math.floor(rawCfg.imbalanceCooldownNights), 1, 15) : IMBALANCE_WARN_COOLDOWN,
    ui: {
      bountyBadge: typeof rawUi.bountyBadge === 'string' && rawUi.bountyBadge ? rawUi.bountyBadge : 'ใบสั่งพิเศษ',
      bountyCompletedBadge: typeof rawUi.bountyCompletedBadge === 'string' && rawUi.bountyCompletedBadge ? rawUi.bountyCompletedBadge : 'ปิดใบสั่งสำเร็จ!',
      warningDismissLabel: typeof rawUi.warningDismissLabel === 'string' && rawUi.warningDismissLabel ? rawUi.warningDismissLabel : 'รับทราบ',
    },
    challenges,
    warnings: {
      fearTrailing: {
        shortLabel: fearSrc.hudPill || fearSrc.shortLabel || fearSrc.label || FALLBACK_WARNINGS.fearTrailing.shortLabel,
        hint: fearSrc.tip || fearSrc.hint || fearSrc.text || FALLBACK_WARNINGS.fearTrailing.hint,
        devilLines: Array.isArray(fearSrc.devilLines) && fearSrc.devilLines.length ? fearSrc.devilLines : FALLBACK_WARNINGS.fearTrailing.devilLines,
        juice: fearSrc.juice ?? FALLBACK_WARNINGS.fearTrailing.juice,
      },
      moneyTrailing: {
        shortLabel: moneySrc.hudPill || moneySrc.shortLabel || moneySrc.label || FALLBACK_WARNINGS.moneyTrailing.shortLabel,
        hint: moneySrc.tip || moneySrc.hint || moneySrc.text || FALLBACK_WARNINGS.moneyTrailing.hint,
        devilLines: Array.isArray(moneySrc.devilLines) && moneySrc.devilLines.length ? moneySrc.devilLines : FALLBACK_WARNINGS.moneyTrailing.devilLines,
        juice: moneySrc.juice ?? FALLBACK_WARNINGS.moneyTrailing.juice,
      },
    },
  };
}

export function getActiveLateChallenge(lateCfg, state) {
  const id = state?.lateChallengeState?.activeId;
  if (!id || !Array.isArray(lateCfg?.challenges)) return null;
  return lateCfg.challenges.find((c) => c.id === id) ?? null;
}

export function pickNextLateChallenge(lateCfg, state) {
  const minSeal = lateCfg?.bountyMinSeal ?? 2;
  const seals = state?.seals ?? 0;
  if (seals < minSeal) return null;
  const lc = sanitizeLateChallengeState(state?.lateChallengeState);
  if (lc.activeId) return getActiveLateChallenge(lateCfg, state);
  if ((state?.night ?? 0) < lc.cooldownUntilNight) return null;

  const eligible = (lateCfg?.challenges ?? []).filter((c) => (c.minSeal ?? minSeal) <= seals);
  if (!eligible.length) return null;

  const doneSet = new Set(lc.completedIds);
  const unseen = eligible.filter((c) => !doneSet.has(c.id));
  const pool = unseen.length ? unseen : eligible;
  const idx = Math.abs((state?.night ?? 0) + seals * 3) % pool.length;
  return pool[idx];
}

export function evaluateChallengeCondition(condition, prevState, nightRes) {
  if (!condition || typeof condition !== 'object') {
    return { completed: false, progress: 0, target: 1 };
  }
  const scares = Array.isArray(nightRes?.scares) ? nightRes.scares : [];
  const roomStays = prevState?.roomStays ?? [];
  const rooms = Math.max(1, Number(prevState?.rooms) || 1);

  if (condition.type === 'scare_tiers_in_night' || condition.type === 'phobia_match_tiers') {
    const tiers = new Set(Array.isArray(condition.tiers) ? condition.tiers : []);
    const target = Math.max(1, Math.floor(Number(condition.count) || 1));
    const requireMatch = condition.type === 'phobia_match_tiers' ? true : Boolean(condition.requireMatch);
    const hitRooms = new Set();
    for (const sc of scares) {
      const tier = sc.guestTier ?? roomStays[sc.room]?.guestTier ?? null;
      if (!tier || !tiers.has(tier)) continue;
      if (requireMatch && !sc.matched) continue;
      hitRooms.add(sc.room);
    }
    const progress = hitRooms.size;
    return { completed: progress >= target, progress: Math.min(progress, target), target };
  }

  if (condition.type === 'phobia_matches_in_night') {
    const target = Math.max(1, Math.floor(Number(condition.count) || 1));
    const progress = scares.filter((sc) => Boolean(sc.matched)).length;
    return { completed: progress >= target, progress: Math.min(progress, target), target };
  }

  if (condition.type === 'skill_procs_in_night') {
    const target = Math.max(1, Math.floor(Number(condition.count) || 1));
    const progress = scares.filter((sc) => Boolean(sc.skillTriggered)).length;
    return { completed: progress >= target, progress: Math.min(progress, target), target };
  }

  if (condition.type === 'combo_ghost_types') {
    const target = Math.max(1, Math.floor(Number(condition.minTypes ?? condition.count) || 2));
    const types = new Set(scares.map((sc) => sc.ghostType).filter(Boolean));
    const progress = types.size;
    return { completed: progress >= target, progress: Math.min(progress, target), target };
  }

  if (condition.type === 'scare_all_rooms' || condition.type === 'all_rooms_scared') {
    const minRooms = Math.max(1, Math.floor(Number(condition.minRooms) || 8));
    if (rooms < minRooms) return { completed: false, progress: 0, target: rooms };
    const hitRooms = new Set(scares.map((sc) => sc.room).filter((r) => Number.isFinite(r)));
    const progress = hitRooms.size;
    return { completed: progress >= rooms, progress: Math.min(progress, rooms), target: rooms };
  }

  return { completed: false, progress: 0, target: 1 };
}

export function trailingCurrencyForState(balanceCfg, state) {
  const seals = state?.seals ?? 0;
  const goal = balanceCfg?.seals?.[seals] ?? balanceCfg?.seals?.[balanceCfg?.seals?.length - 1];
  if (!goal || !goal.money || !goal.fear) return 'both';
  const mRatio = (state?.lifetime?.money ?? 0) / goal.money;
  const fRatio = (state?.lifetime?.fear ?? 0) / goal.fear;
  if (Math.abs(mRatio - fRatio) < 0.02) return 'both';
  return mRatio > fRatio ? 'fear' : 'money';
}

export function computeChallengeReward(challenge, prevNightRes, trailingCurrency = 'both') {
  const rw = challenge?.reward ?? {};
  const baseMoney = Number.isFinite(prevNightRes?.money) ? Math.max(0, prevNightRes.money) : 0;
  const baseFear = Number.isFinite(prevNightRes?.fear) ? Math.max(0, prevNightRes.fear) : 0;

  let moneyBonus = 0;
  let fearBonus = 0;

  if (Number.isFinite(rw.trailingNightMult) && rw.trailingNightMult > 0) {
    const mult = clamp(rw.trailingNightMult, 0, MAX_TRAILING_NIGHT_MULT);
    if (trailingCurrency === 'fear') {
      fearBonus = Math.round(baseFear * mult);
    } else if (trailingCurrency === 'money') {
      moneyBonus = Math.round(baseMoney * mult);
    } else {
      moneyBonus = Math.round(baseMoney * mult * 0.5);
      fearBonus = Math.round(baseFear * mult * 0.5);
    }
  } else {
    const mPct = Number.isFinite(rw.moneyBonusPct) ? clamp(rw.moneyBonusPct, 0, MAX_DIRECT_REWARD_MULT) : 0;
    const fPct = Number.isFinite(rw.fearBonusPct) ? clamp(rw.fearBonusPct, 0, MAX_DIRECT_REWARD_MULT) : 0;
    moneyBonus = Math.round(baseMoney * mPct);
    fearBonus = Math.round(baseFear * fPct);
  }

  let staminaGain = 0;
  if (Number.isFinite(rw.restoreAllStamina) && rw.restoreAllStamina > 0) {
    staminaGain = Math.round(clamp(rw.restoreAllStamina, 0, MAX_STAMINA_RESTORE));
  } else if (Number.isFinite(rw.restoreStaminaPct) && rw.restoreStaminaPct > 0) {
    staminaGain = Math.round(clamp(rw.restoreStaminaPct * 100, 0, MAX_STAMINA_RESTORE));
  }

  return {
    moneyBonus,
    fearBonus,
    staminaGain,
    restoreStaminaPct: staminaGain / 100,
  };
}

export function evaluateImbalanceStatus(balanceCfg, state, lateCfg) {
  const minSeal = lateCfg?.imbalanceMinSeal ?? 1;
  const clearGap = lateCfg?.imbalanceClearGapPct ?? IMBALANCE_GAP_CLEAR;
  const seals = state?.seals ?? 0;
  const goal = balanceCfg?.seals?.[seals];
  const lc = sanitizeLateChallengeState(state?.lateChallengeState);
  if (seals < minSeal || !goal || !goal.money || !goal.fear) {
    return {
      active: false,
      trailing: null,
      gapPct: 0,
      shortLabel: '',
      hint: '',
      devilLine: '',
      juice: null,
    };
  }
  const mRatio = clamp((state?.lifetime?.money ?? 0) / goal.money, 0, 1);
  const fRatio = clamp((state?.lifetime?.fear ?? 0) / goal.fear, 0, 1);
  const gap = Math.abs(mRatio - fRatio);
  const trailing = mRatio >= fRatio ? 'fear' : 'money';
  const warnCopy = trailing === 'fear'
    ? (lateCfg?.warnings?.fearTrailing ?? FALLBACK_WARNINGS.fearTrailing)
    : (lateCfg?.warnings?.moneyTrailing ?? FALLBACK_WARNINGS.moneyTrailing);
  const lines = Array.isArray(warnCopy.devilLines) && warnCopy.devilLines.length ? warnCopy.devilLines : [warnCopy.shortLabel];
  const devilLine = lines[Math.abs(state?.night ?? 0) % lines.length];

  return {
    active: Boolean(lc.warnActive && gap >= clearGap),
    trailing: lc.warnActive && gap >= clearGap ? (lc.imbalanceSide ?? trailing) : null,
    gapPct: Math.round(gap * 100),
    shortLabel: warnCopy.shortLabel,
    hint: warnCopy.hint,
    devilLine,
    juice: warnCopy.juice ?? null,
  };
}

export function processNightLateChallenges(balanceCfg, lateCfg, prevState, nextState, prevNightRes) {
  let lc = sanitizeLateChallengeState(nextState?.lateChallengeState ?? prevState?.lateChallengeState);
  let state = { ...nextState };
  let completedChallenge = null;
  let newChallenge = null;

  // 1. Evaluate currently active challenge against the night that just finished.
  const active = lc.activeId ? (lateCfg?.challenges ?? []).find((c) => c.id === lc.activeId) : null;
  if (active) {
    const res = evaluateChallengeCondition(active.condition, prevState, prevNightRes);
    if (res.completed) {
      const trailing = trailingCurrencyForState(balanceCfg, state);
      const reward = computeChallengeReward(active, prevNightRes, trailing);
      state = {
        ...state,
        wallet: {
          money: (state.wallet?.money ?? 0) + reward.moneyBonus,
          fear: (state.wallet?.fear ?? 0) + reward.fearBonus,
        },
        lifetime: {
          money: (state.lifetime?.money ?? 0) + reward.moneyBonus,
          fear: (state.lifetime?.fear ?? 0) + reward.fearBonus,
        },
      };
      if (reward.staminaGain > 0 && Array.isArray(state.ghostRoster)) {
        state.ghostRoster = state.ghostRoster.map((g) => ({
          ...g,
          stamina: clamp((Number(g.stamina) || 0) + reward.staminaGain, 0, 100),
        }));
      }
      const cooldown = lateCfg?.cooldownNights ?? DEFAULT_COOLDOWN_NIGHTS;
      lc = {
        ...lc,
        activeId: null,
        assignedNight: -1,
        cooldownUntilNight: (state.night ?? 0) + cooldown,
        completedIds: [...new Set([...lc.completedIds, active.id])].slice(-32),
      };
      completedChallenge = { challenge: active, reward, trailing };
    }
  }

  // 2. Assign a new Period 3-5 challenge when eligible & off cooldown.
  const bountyMinSeal = lateCfg?.bountyMinSeal ?? 2;
  if (!lc.activeId && (state.seals ?? 0) >= bountyMinSeal && (state.night ?? 0) >= lc.cooldownUntilNight) {
    const picked = pickNextLateChallenge(lateCfg, { ...state, lateChallengeState: lc });
    if (picked) {
      lc = {
        ...lc,
        activeId: picked.id,
        assignedNight: state.night ?? 0,
      };
      newChallenge = picked;
    }
  }

  // 3. Update balance-tilt streak & warning state.
  const imbMinSeal = lateCfg?.imbalanceMinSeal ?? 1;
  const triggerGap = lateCfg?.imbalanceGapPct ?? IMBALANCE_GAP_TRIGGER;
  const clearGap = lateCfg?.imbalanceClearGapPct ?? IMBALANCE_GAP_CLEAR;
  const streakReq = lateCfg?.imbalanceStreakNights ?? IMBALANCE_STREAK_REQ;
  const warnCooldown = lateCfg?.imbalanceCooldownNights ?? IMBALANCE_WARN_COOLDOWN;

  const seals = state.seals ?? 0;
  const goal = balanceCfg?.seals?.[seals];
  let imbalanceJustTriggered = false;
  if (seals >= imbMinSeal && goal && goal.money > 0 && goal.fear > 0) {
    const mRatio = clamp((state.lifetime?.money ?? 0) / goal.money, 0, 1);
    const fRatio = clamp((state.lifetime?.fear ?? 0) / goal.fear, 0, 1);
    const gap = Math.abs(mRatio - fRatio);
    const trailing = mRatio >= fRatio ? 'fear' : 'money';

    if (gap >= triggerGap) {
      const streak = lc.imbalanceSide === trailing ? lc.imbalanceStreak + 1 : 1;
      const canWarn = streak >= streakReq && ((state.night ?? 0) - lc.lastWarnNight) >= warnCooldown;
      lc = {
        ...lc,
        imbalanceSide: trailing,
        imbalanceStreak: Math.min(99, streak),
        warnActive: lc.warnActive || canWarn,
        lastWarnNight: canWarn ? (state.night ?? 0) : lc.lastWarnNight,
      };
      imbalanceJustTriggered = canWarn;
    } else if (gap < clearGap) {
      lc = {
        ...lc,
        imbalanceStreak: 0,
        imbalanceSide: null,
        warnActive: false,
      };
    }
  } else {
    lc = {
      ...lc,
      imbalanceStreak: 0,
      imbalanceSide: null,
      warnActive: false,
    };
  }

  state = { ...state, lateChallengeState: lc };
  const imbalance = {
    ...evaluateImbalanceStatus(balanceCfg, state, lateCfg),
    justTriggered: imbalanceJustTriggered,
  };

  return { state, completedChallenge, newChallenge, imbalance };
}
