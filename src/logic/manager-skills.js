// Pure logic for Manager Passive Skills (Model B: derived from owned Manager Room decor + 1/1 switcher slot + NG+ Warp stack).
// Zero Pixi/DOM dependencies so node --test can run all checks directly.

export const MANAGER_SKILL_IDS = Object.freeze([
  'golden_bell',
  'spook_aura',
  'ghost_tea',
  'master_builder',
  'eagle_eye',
]);

export const MANAGER_SKILL_MAX_LEVEL = 3;

export const MANAGER_SKILL_CAPS = Object.freeze({
  moneyPct: 0.12,
  viralTipPct: 0.10,
  phobiaBonusPct: 0.20,
  nervePiercePct: 0.14,
  staminaCostDelta: -5,
  staminaRegen: 10,
  specialGuestWeightPct: 0.45,
  reviewMoneyBonusPct: 0.12,
  buildDiscountPct: 0.20,
  ghostCapBonus: 1,
});

export function defaultManagerSkills() {
  return {
    equipped: null,
    warpOn: true,
  };
}

function skillMap(skillCfg) {
  const map = new Map();
  if (Array.isArray(skillCfg?.skills)) {
    for (const sk of skillCfg.skills) {
      if (sk && typeof sk.id === 'string') map.set(sk.id, sk);
    }
  }
  return map;
}

export function skillForRoomSlot(skillCfg, slot) {
  if (!slot || !Array.isArray(skillCfg?.skills)) return null;
  return skillCfg.skills.find((sk) => sk?.slot === slot) ?? null;
}

// Single Source of Truth: skill level (0..3) equals how many non-starter items are owned in its linked Manager Room slot.
export function managerSkillLevel(cfg, s, skillId) {
  const skillCfg = cfg?.managerSkills ?? cfg;
  const roomCfg = cfg?.managerRoom ?? null;
  const def = skillMap(skillCfg).get(skillId);
  if (!def || !def.slot) return 0;
  const maxLv = Math.min(skillCfg?.maxLevel ?? MANAGER_SKILL_MAX_LEVEL, def.levels?.length ?? MANAGER_SKILL_MAX_LEVEL);
  const owned = new Set(Array.isArray(s?.managerRoom?.owned) ? s.managerRoom.owned : []);
  if (!owned.size) return 0;

  if (Array.isArray(roomCfg?.items) && roomCfg.items.length) {
    let count = 0;
    for (const it of roomCfg.items) {
      if (it && it.slot === def.slot && !it.starter && owned.has(it.id)) count++;
    }
    return Math.min(maxLv, count);
  }
  // Fallback when roomCfg is omitted: count owned ids starting with `<slot>_` excluding starter names.
  const prefix = `${def.slot}_`;
  const starters = new Set(['wall_wood', 'desk_crate', 'lamp_candle', 'corner_cushion', 'shelf_empty']);
  let count = 0;
  for (const id of owned) {
    if (typeof id === 'string' && id.startsWith(prefix) && !starters.has(id)) count++;
  }
  return Math.min(maxLv, count);
}

// Returns the highest-tier owned item id in the skill's linked slot (used as diegetic paper-cut icon in the switcher).
export function skillRepresentativeItemId(cfg, s, skillId) {
  const skillCfg = cfg?.managerSkills ?? cfg;
  const roomCfg = cfg?.managerRoom ?? null;
  const def = skillMap(skillCfg).get(skillId);
  if (!def || !def.slot || !Array.isArray(roomCfg?.items)) return null;
  const owned = new Set(Array.isArray(s?.managerRoom?.owned) ? s.managerRoom.owned : []);
  const slotItems = roomCfg.items.filter((it) => it && it.slot === def.slot && !it.starter);
  let best = null;
  for (const it of slotItems) {
    if (owned.has(it.id)) best = it.id;
  }
  return best ?? slotItems[0]?.id ?? null;
}

export function unlockedManagerSkills(cfg, s) {
  const skillCfg = cfg?.managerSkills ?? cfg;
  const list = [];
  for (const sk of skillCfg?.skills ?? []) {
    const lv = managerSkillLevel(cfg, s, sk.id);
    if (lv > 0) list.push({ id: sk.id, level: lv, slot: sk.slot });
  }
  return list;
}

export function sanitizeManagerSkills(raw, cfg = null, managerRoom = null) {
  const skillCfg = cfg?.managerSkills ?? cfg;
  const byId = skillMap(skillCfg);
  const validIds = byId.size ? byId : new Set(MANAGER_SKILL_IDS);
  const hasId = (id) => (validIds instanceof Map ? validIds.has(id) : validIds.has(id));

  let equipped = typeof raw?.equipped === 'string' && hasId(raw.equipped) ? raw.equipped : null;
  if (equipped && managerRoom) {
    const lv = managerSkillLevel(cfg, { managerRoom }, equipped);
    if (lv <= 0) equipped = null;
  }

  return {
    equipped,
    warpOn: raw?.warpOn !== false,
  };
}

export function isWarpUnlocked(s) {
  return Boolean(s?.meta?.perks?.warp);
}

// Warp is a dedicated bonus slot earned by beating the game (NG+), stacking with 1 main passive skill.
export function isWarpActive(s) {
  return isWarpUnlocked(s) && s?.managerSkills?.warpOn !== false;
}

// Auto-equip the skill linked to a newly purchased room item if the single main slot is currently empty.
export function syncManagerSkillAfterRoomBuy(cfg, s, boughtItemSlot) {
  if (!s || !boughtItemSlot) return s;
  const skillCfg = cfg?.managerSkills ?? null;
  const ms = sanitizeManagerSkills(s.managerSkills, cfg, s.managerRoom);
  if (ms.equipped) return s;
  const sk = skillForRoomSlot(skillCfg, boughtItemSlot);
  if (!sk) return s;
  if (managerSkillLevel(cfg, s, sk.id) <= 0) return s;
  return {
    ...s,
    managerSkills: { ...ms, equipped: sk.id },
  };
}

export function equipManagerSkill(cfg, s, skillId) {
  if (!s) return s;
  const ms = sanitizeManagerSkills(s.managerSkills, cfg, s.managerRoom);
  if (skillId === null || skillId === '') {
    if (ms.equipped === null) return s;
    return { ...s, managerSkills: { ...ms, equipped: null } };
  }
  if (managerSkillLevel(cfg, s, skillId) <= 0) return s;
  if (ms.equipped === skillId) return s;
  return {
    ...s,
    managerSkills: { ...ms, equipped: skillId },
  };
}

export function toggleManagerWarp(s) {
  if (!s || !isWarpUnlocked(s)) return s;
  const ms = sanitizeManagerSkills(s.managerSkills, null, null);
  return {
    ...s,
    managerSkills: { ...ms, warpOn: !ms.warpOn },
  };
}

const clamp = (v, lo, hi) => (Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : lo);

// Returns buffs strictly for the 1 currently equipped passive skill (derived from owned room decor) + warpActive.
export function getManagerSkillBuffs(cfg, s) {
  const skillCfg = cfg?.managerSkills ?? cfg;
  const empty = {
    equipped: null,
    level: 0,
    warpActive: isWarpActive(s),
    moneyPct: 0,
    viralTipPct: 0,
    phobiaBonusPct: 0,
    nervePiercePct: 0,
    staminaCostDelta: 0,
    staminaRegen: 0,
    specialGuestWeightPct: 0,
    reviewMoneyBonusPct: 0,
    buildDiscountPct: 0,
    ghostCapBonus: 0,
  };
  if (!skillCfg || !s?.managerSkills?.equipped) return empty;
  const ms = sanitizeManagerSkills(s.managerSkills, cfg, s.managerRoom);
  if (!ms.equipped) return empty;
  const def = skillMap(skillCfg).get(ms.equipped);
  const lv = managerSkillLevel(cfg, s, ms.equipped);
  if (!def || lv <= 0 || !Array.isArray(def.levels)) return empty;
  const tier = def.levels[Math.min(lv, def.levels.length) - 1] ?? {};
  const caps = { ...MANAGER_SKILL_CAPS, ...(skillCfg.caps ?? {}) };

  return {
    equipped: ms.equipped,
    level: lv,
    warpActive: isWarpActive(s),
    moneyPct: clamp(tier.moneyPct ?? 0, 0, caps.moneyPct),
    viralTipPct: clamp(tier.viralTipPct ?? 0, 0, caps.viralTipPct),
    phobiaBonusPct: clamp(tier.phobiaBonusPct ?? 0, 0, caps.phobiaBonusPct),
    nervePiercePct: clamp(tier.nervePiercePct ?? 0, 0, caps.nervePiercePct),
    staminaCostDelta: clamp(tier.staminaCostDelta ?? 0, caps.staminaCostDelta, 0),
    staminaRegen: Math.round(clamp(tier.staminaRegen ?? 0, 0, caps.staminaRegen)),
    specialGuestWeightPct: clamp(tier.specialGuestWeightPct ?? 0, 0, caps.specialGuestWeightPct),
    reviewMoneyBonusPct: clamp(tier.reviewMoneyBonusPct ?? 0, 0, caps.reviewMoneyBonusPct),
    buildDiscountPct: clamp(tier.buildDiscountPct ?? 0, 0, caps.buildDiscountPct),
    ghostCapBonus: Math.round(clamp(tier.ghostCapBonus ?? 0, 0, caps.ghostCapBonus)),
  };
}

export function carryOverManagerSkills(cfg, raw, carriedRoom = null) {
  const ms = sanitizeManagerSkills(raw, cfg, carriedRoom);
  return {
    equipped: ms.equipped,
    warpOn: true,
  };
}
