// Pure logic for Narrative Extras:
// 1. Ghost-to-Ghost Banter (same_floor / lobby_rest, requiresHiredDevil, cooldownNights)
// 2. 3-Part Returning Regular Guest Mini-Story Arcs (storyStep 0 -> 3)
// 3. 3-Ending Epilogue Storybook state machine
// Zero Pixi/DOM dependencies so node --test can exercise every branch directly.

import { sanitizeRegularGuests } from './guest-quirks.js';

const MAX_BANTER_SEEN = 24;
const clampInt = (v, lo, hi, fb) => (Number.isFinite(v) ? Math.min(hi, Math.max(lo, Math.floor(v))) : fb);

// ===== 1. GHOST-TO-GHOST BANTER =====

export function defaultBanterState() {
  return {
    lastNight: 0,
    seenIds: [],
  };
}

export function sanitizeBanterState(raw) {
  if (!raw || typeof raw !== 'object') return defaultBanterState();
  const seenIds = [];
  const dedup = new Set();
  if (Array.isArray(raw.seenIds)) {
    for (const id of raw.seenIds) {
      if (typeof id !== 'string' || !id || dedup.has(id)) continue;
      dedup.add(id);
      seenIds.push(id.slice(0, 64));
      if (seenIds.length >= MAX_BANTER_SEEN) break;
    }
  }
  return {
    lastNight: clampInt(raw.lastNight, 0, 1e7, 0),
    seenIds,
  };
}

export function hasHiredDevil(s) {
  return Array.isArray(s?.ghostRoster) && s.ghostRoster.some((g) => g && g.type === 'ghost_devil');
}

function pairMatchesContext(roster, ghostA, ghostB, context) {
  const listA = roster.filter((g) => g && g.type === ghostA);
  const listB = roster.filter((g) => g && g.type === ghostB);
  if (!listA.length || !listB.length) return null;

  if (context === 'lobby_rest') {
    for (const a of listA) {
      for (const b of listB) {
        if (a.uid === b.uid) continue;
        if (a.resting && b.resting) return [a, b];
      }
    }
    return null;
  }

  // Default: same_floor (both active / not resting, assigned to the same floor or both roaming -1)
  for (const a of listA) {
    if (a.resting) continue;
    for (const b of listB) {
      if (a.uid === b.uid || b.resting) continue;
      const fa = Number.isFinite(a.floor) ? a.floor : -1;
      const fb = Number.isFinite(b.floor) ? b.floor : -1;
      if (fa === fb) return [a, b];
    }
  }
  return null;
}

export function findEligibleBanters(banterCfg, s) {
  const list = Array.isArray(banterCfg?.banters) ? banterCfg.banters : [];
  const roster = Array.isArray(s?.ghostRoster) ? s.ghostRoster : [];
  if (!list.length || roster.length < 2) return [];

  const hiredDevil = hasHiredDevil(s);
  const out = [];
  for (const b of list) {
    if (!b || typeof b !== 'object' || !Array.isArray(b.ghosts) || b.ghosts.length < 2) continue;
    if (!Array.isArray(b.lines) || !b.lines.length) continue;
    if (b.requiresHiredDevil && !hiredDevil) continue;
    const context = b.context === 'lobby_rest' ? 'lobby_rest' : 'same_floor';
    const pair = pairMatchesContext(roster, b.ghosts[0], b.ghosts[1], context);
    if (pair) {
      out.push({ banter: b, ghosts: pair });
    }
  }
  return out;
}

export function pickGhostBanter(banterCfg, s) {
  const night = Math.max(0, Math.floor(s?.night ?? 0));
  const cooldown = clampInt(banterCfg?.cooldownNights, 0, 20, 2);
  const bs = sanitizeBanterState(s?.banterState);
  if (bs.lastNight > 0 && night - bs.lastNight < cooldown) return null;

  const eligible = findEligibleBanters(banterCfg, s);
  if (!eligible.length) return null;

  const seenSet = new Set(bs.seenIds);
  let pool = eligible.filter((e) => !seenSet.has(e.banter.id));
  if (!pool.length) {
    const lastId = bs.seenIds[0] ?? null;
    const nonRepeat = eligible.filter((e) => e.banter.id !== lastId);
    pool = nonRepeat.length ? nonRepeat : eligible;
  }

  const idx = Math.abs(night * 11 + (s?.ghostRoster?.length ?? 0) * 3 + bs.seenIds.length) % pool.length;
  return pool[idx] ?? null;
}

export function recordBanterSeen(s, banterId, night = null) {
  if (!banterId || typeof banterId !== 'string') return s;
  const bs = sanitizeBanterState(s?.banterState);
  const atNight = Number.isFinite(night) ? Math.max(0, Math.floor(night)) : Math.max(0, Math.floor(s?.night ?? 0));
  const nextSeen = [banterId, ...bs.seenIds.filter((id) => id !== banterId)].slice(0, MAX_BANTER_SEEN);
  return {
    ...s,
    banterState: sanitizeBanterState({
      lastNight: atNight,
      seenIds: nextSeen,
    }),
  };
}

// ===== 2. 3-PART RETURNING REGULAR GUEST ARCS =====

export function getGuestArcStep(arcsCfg, s, entry) {
  if (!arcsCfg?.arcs || !entry || entry.kind === 'holiday' || !entry.isRegular) return null;
  const tier = entry.guestTier;
  const arc = tier ? arcsCfg.arcs[tier] : null;
  if (!arc || !Array.isArray(arc.steps) || !arc.steps.length) return null;

  const regulars = sanitizeRegularGuests(null, s?.regularGuests);
  const exact = Number.isInteger(entry.variant)
    ? regulars.find((r) => r.guestTier === tier && r.variant === entry.variant)
    : null;
  const byTier = exact ?? regulars.find((r) => r.guestTier === tier) ?? null;
  const stepIndex = clampInt(byTier?.storyStep ?? entry.storyStep ?? 0, 0, arc.steps.length, 0);
  if (stepIndex >= arc.steps.length) return null;

  const stepDef = arc.steps[stepIndex];
  if (!stepDef) return null;
  return {
    arcId: arc.arcId ?? tier,
    title: arc.title ?? '',
    stepIndex,
    stepNumber: stepDef.step ?? (stepIndex + 1),
    totalSteps: arc.steps.length,
    stepBadge: stepDef.stepBadge ?? `ขาประจำ · ตอน ${stepIndex + 1}/${arc.steps.length}`,
    isFinale: stepIndex === arc.steps.length - 1,
    stepDef,
  };
}

export function advanceGuestArcStep(cfg, s, guestTier, variant = 0) {
  if (!guestTier || typeof guestTier !== 'string') return s;
  const regulars = sanitizeRegularGuests(cfg, s?.regularGuests).map((r) => ({ ...r }));
  let target = regulars.find((r) => r.guestTier === guestTier && r.variant === variant);
  if (!target) target = regulars.find((r) => r.guestTier === guestTier);
  if (target) {
    target.storyStep = Math.min(3, (target.storyStep ?? 0) + 1);
  } else {
    regulars.push({
      guestTier,
      variant: clampInt(variant, 0, 3, 0),
      visits: 2,
      lastNight: Math.max(0, Math.floor(s?.night ?? 0)),
      storyStep: 1,
    });
  }
  return {
    ...s,
    regularGuests: sanitizeRegularGuests(cfg, regulars),
  };
}

// ===== 3. ENDING EPILOGUE STORYBOOK =====

const DEFAULT_EPILOGUE_CFG = Object.freeze({
  schemaVersion: 1,
  skipLabel: 'ข้าม',
  continueLabel: 'กลับไปดูโรงแรม',
  ngPlusLabel: 'เปิดสมุดรอบใหม่ (NG+)',
  endings: {},
});

export function endingKeyFor(endId) {
  if (typeof endId !== 'string' || !endId.trim()) return 'ending_partners';
  const clean = endId.trim();
  return clean.startsWith('ending_') ? clean : `ending_${clean}`;
}

export function normalizeEpilogueConfig(rawCfg) {
  const skipLabel = typeof rawCfg?.skipLabel === 'string' && rawCfg.skipLabel.trim()
    ? rawCfg.skipLabel.trim()
    : DEFAULT_EPILOGUE_CFG.skipLabel;
  const continueLabel = typeof rawCfg?.continueLabel === 'string' && rawCfg.continueLabel.trim()
    ? rawCfg.continueLabel.trim()
    : DEFAULT_EPILOGUE_CFG.continueLabel;
  const ngPlusLabel = typeof rawCfg?.ngPlusLabel === 'string' && rawCfg.ngPlusLabel.trim()
    ? rawCfg.ngPlusLabel.trim()
    : DEFAULT_EPILOGUE_CFG.ngPlusLabel;

  const endings = {};
  const rawEndings = rawCfg?.endings && typeof rawCfg.endings === 'object' ? rawCfg.endings : {};
  for (const [key, def] of Object.entries(rawEndings)) {
    if (!def || typeof def !== 'object') continue;
    const rawSlides = Array.isArray(def.slides) ? def.slides : [];
    const slides = rawSlides
      .filter((sl) => sl && typeof sl === 'object' && typeof sl.sceneKey === 'string' && typeof sl.text === 'string')
      .map((sl, idx, arr) => ({
        id: typeof sl.id === 'string' && sl.id ? sl.id : `${key}_${idx + 1}`,
        sceneKey: sl.sceneKey.trim(),
        speaker: typeof sl.speaker === 'string' ? sl.speaker.trim() : '',
        mood: typeof sl.mood === 'string' && sl.mood.trim() ? sl.mood.trim() : 'smug',
        text: sl.text.trim(),
        nextLabel: typeof sl.nextLabel === 'string' && sl.nextLabel.trim()
          ? sl.nextLabel.trim()
          : (idx === arr.length - 1 ? continueLabel : 'พลิกหน้า ▸'),
        juice: {
          anim: typeof sl.juice?.anim === 'string' ? sl.juice.anim.trim() : 'popup_open',
          fx: typeof sl.juice?.fx === 'string' ? sl.juice.fx.trim() : '',
          sfx: typeof sl.juice?.sfx === 'string' ? sl.juice.sfx.trim() : '',
        },
      }));
    if (!slides.length) continue;
    const normKey = endingKeyFor(key);
    endings[normKey] = {
      id: normKey,
      title: typeof def.title === 'string' && def.title.trim() ? def.title.trim() : normKey,
      subtitle: typeof def.subtitle === 'string' ? def.subtitle.trim() : '',
      slides,
      ngPlusTease: typeof def.ngPlusTease === 'string' ? def.ngPlusTease.trim() : '',
    };
  }

  return {
    schemaVersion: Number.isInteger(rawCfg?.schemaVersion) ? rawCfg.schemaVersion : 1,
    skipLabel,
    continueLabel,
    ngPlusLabel,
    endings,
  };
}

export function createEpilogueState(epilogueCfg, endId) {
  const cfg = normalizeEpilogueConfig(epilogueCfg);
  const key = endingKeyFor(endId);
  const def = cfg.endings[key] ?? Object.values(cfg.endings)[0] ?? null;
  if (!def || !def.slides.length) {
    return {
      active: false,
      endingKey: key,
      title: '',
      subtitle: '',
      slides: [],
      index: 0,
      ngPlusTease: '',
      skipLabel: cfg.skipLabel,
      continueLabel: cfg.continueLabel,
      ngPlusLabel: cfg.ngPlusLabel,
      completed: true,
    };
  }
  return {
    active: true,
    endingKey: def.id,
    title: def.title,
    subtitle: def.subtitle,
    slides: def.slides,
    index: 0,
    ngPlusTease: def.ngPlusTease,
    skipLabel: cfg.skipLabel,
    continueLabel: cfg.continueLabel,
    ngPlusLabel: cfg.ngPlusLabel,
    completed: false,
  };
}

export function currentEpilogueSlide(ep) {
  if (!ep?.active || !Array.isArray(ep.slides)) return null;
  return ep.slides[ep.index] ?? null;
}

export function isLastEpilogueSlide(ep) {
  if (!ep?.active || !Array.isArray(ep.slides) || !ep.slides.length) return false;
  return ep.index >= ep.slides.length - 1;
}

export function nextEpilogueSlide(ep) {
  if (!ep?.active) return ep;
  const nextIdx = ep.index + 1;
  if (nextIdx >= ep.slides.length) {
    return { ...ep, active: false, index: ep.slides.length, completed: true };
  }
  return { ...ep, index: nextIdx };
}

export function prevEpilogueSlide(ep) {
  if (!ep?.active || ep.index <= 0) return ep;
  return { ...ep, index: ep.index - 1 };
}

export function closeEpilogueState(ep) {
  if (!ep) return null;
  return { ...ep, active: false, completed: true };
}
