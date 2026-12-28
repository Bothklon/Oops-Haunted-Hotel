// Pure logic for Settings preferences (reduceMotion) and hands-on spotlight Night-1 tutorial.
// Zero DOM or Pixi dependencies so it runs directly under node --test.

export const PREF_REDUCE_MOTION_KEY = 'oopsHotel.pref.reduceMotion';
export const PREF_TIME_SPEED_KEY = 'oopsHotel.pref.timeSpeed';
export const GUIDE_DONE_KEY = 'oopsHotel.guide.done';
export const GUIDE_HINTS_KEY = 'oopsHotel.guide.hints';

export const DEFAULT_CONTEXT_HINTS = {
  first_office_open: 'ซื้อของแต่งห้องผู้จัดการครบสายจะปลดสกิลติดตัวอัตโนมัติ แตะเครื่องรางบนผนังเพื่อสลับสกิลได้ตลอด!',
  first_late_bounty: 'ใบสั่งพิเศษงวด 3–5 มาแล้ว! แตะป้ายใบสั่งด้านบนดูเงื่อนไข ทำครบในคืนเดียวรับโบนัสฝั่งตามหลังทันที',
};

export const DEFAULT_GUIDE_STEPS = [
  {
    id: 'open_counter',
    selector: '#dockCounter',
    waitFor: 'overlay:counter',
    title: 'แตะ "เคาน์เตอร์" รับแขก',
    body: 'แขกมารอหน้าล็อบบี้แล้ว แตะปุ่มที่ไฮไลต์เพื่อเปิดเคาน์เตอร์เช็กอิน',
  },
  {
    id: 'checkin_guest',
    selector: '#cChoices',
    waitFor: 'action:counter_choice',
    skipIfEmptyQueue: true,
    title: 'เลือกวิธีรับมือแขก',
    body: 'แตะเลือกคำตอบด้านล่างเพื่อส่งแขกเข้าห้อง (เลือกสายทำเงิน หรือสายเร่งความกลัวก็ได้)',
  },
  {
    id: 'close_counter',
    selector: '#closeCounter',
    waitFor: 'overlay:none',
    title: 'กลับไปดูหน้าตึก',
    body: 'รับแขกเข้าห้องเรียบร้อย! แตะปุ่ม "ปิด" มุมขวาบนเพื่อกลับมาดูโรงแรม (แตะห้องบนตึกเพื่อส่องจุดอ่อนแขกได้ตลอด)',
  },
  {
    id: 'open_ghost',
    selector: '#dockGhost',
    waitFor: 'overlay:ghost',
    title: 'แตะ "คุยผี" สั่งงานลูกน้อง',
    body: 'มาทักทายผีประจำโรงแรมกัน แตะปุ่ม "คุยผี" ที่ไฮไลต์ด้านล่าง',
  },
  {
    id: 'interact_ghost',
    selector: '#cChoices',
    waitFor: 'action:ghost_choice',
    title: 'ชวนผีคุยรับโบนัสคืนนี้',
    body: 'แตะตัวเลือกคุยกับผีเพื่อรับบัฟเพิ่มพลังหลอน (ด้านบนสั่งย้ายชั้นให้ตรงจุดอ่อนแขกหรือให้พักแรงได้ด้วย)',
  },
  {
    id: 'close_ghost',
    selector: '#closeCounter',
    waitFor: 'overlay:none',
    title: 'ปิดหน้าคุยผี',
    body: 'ผีพร้อมลุยแล้ว! แตะปุ่ม "ปิด" มุมขวาบนเพื่อไปขั้นสุดท้าย',
  },
  {
    id: 'open_ledger',
    selector: '#dockLedger',
    waitFor: 'overlay:ledger',
    title: 'เปิด "สัญญา" ดูเป้ายอดส่งเจ้าหนี้',
    body: 'แตะปุ่ม "สัญญา" เพื่อดูยอดเงินกับความกลัวที่ต้องเก็บ รวมถึงเปิดห้องและจ้างผีเพิ่ม!',
  },
];

function safeGet(backend, key) {
  try { return backend?.getItem?.(key) ?? null; } catch { return null; }
}

function safeSet(backend, key, value) {
  try { backend?.setItem?.(key, value); return true; } catch { return false; }
}

function safeRemove(backend, key) {
  try { backend?.removeItem?.(key); return true; } catch { return false; }
}

/**
 * Loads the persisted reduce-motion preference.
 * Falls back to `systemPrefersReduced` when the user has not explicitly chosen yet.
 */
export function loadReduceMotionPref(backend, systemPrefersReduced = false) {
  const raw = safeGet(backend, PREF_REDUCE_MOTION_KEY);
  if (raw === '1') return true;
  if (raw === '0') return false;
  return Boolean(systemPrefersReduced);
}

/** Saves the user's explicit reduce-motion preference ('1' or '0'). */
export function saveReduceMotionPref(backend, enabled) {
  const value = Boolean(enabled);
  safeSet(backend, PREF_REDUCE_MOTION_KEY, value ? '1' : '0');
  return value;
}

const speedList = (speeds) => {
  const ok = Array.isArray(speeds) ? speeds.filter((s) => Number.isFinite(s) && s > 0) : [];
  return ok.length ? ok : [1];
};

/** Loads the chosen night speed. Anything that is not on the list falls back to the first (normal) speed. */
export function loadTimeSpeedPref(backend, speeds) {
  const list = speedList(speeds);
  const value = Number(safeGet(backend, PREF_TIME_SPEED_KEY));
  return list.includes(value) ? value : list[0];
}

export function saveTimeSpeedPref(backend, speed) {
  safeSet(backend, PREF_TIME_SPEED_KEY, String(speed));
  return speed;
}

/** The speed after `current`, back to the first one at the end. */
export function nextTimeSpeed(speeds, current) {
  const list = speedList(speeds);
  return list[(list.indexOf(current) + 1) % list.length];
}

/** Normalizes hands-on tutorial steps from data/guide_th.json with safe fallback. */
export function normalizeGuideSteps(guideCfg) {
  const raw = Array.isArray(guideCfg?.steps) ? guideCfg.steps : [];
  const valid = raw
    .filter((s) => s && typeof s === 'object'
      && typeof s.id === 'string'
      && typeof s.selector === 'string'
      && typeof s.waitFor === 'string'
      && typeof s.title === 'string'
      && typeof s.body === 'string')
    .map((s) => ({
      id: s.id,
      selector: s.selector,
      waitFor: s.waitFor,
      skipIfEmptyQueue: Boolean(s.skipIfEmptyQueue),
      title: s.title,
      body: s.body,
    }));
  return valid.length ? valid : DEFAULT_GUIDE_STEPS;
}

/** Whether the Night-1 tutorial should start automatically on this save. */
export function shouldAutoStartGuide(state, backend) {
  if (!state || typeof state !== 'object') return false;
  if ((state.night ?? 0) > 0) return false;
  if ((state.meta?.cycle ?? 0) > 0) return false;
  return safeGet(backend, GUIDE_DONE_KEY) !== '1';
}

export function markGuideDone(backend) {
  safeSet(backend, GUIDE_DONE_KEY, '1');
}

export function clearGuideDone(backend) {
  safeRemove(backend, GUIDE_DONE_KEY);
}

function readSeenHints(backend) {
  const raw = safeGet(backend, GUIDE_HINTS_KEY);
  if (!raw) return new Set();
  try {
    const arr = JSON.parse(raw);
    return new Set(Array.isArray(arr) ? arr.filter((x) => typeof x === 'string') : []);
  } catch {
    return new Set();
  }
}

export function hasSeenHint(backend, id) {
  if (!id || typeof id !== 'string') return true;
  return readSeenHints(backend).has(id);
}

export function markHintSeen(backend, id) {
  if (!id || typeof id !== 'string') return false;
  const seen = readSeenHints(backend);
  if (seen.has(id)) return false;
  seen.add(id);
  safeSet(backend, GUIDE_HINTS_KEY, JSON.stringify([...seen].slice(0, 32)));
  return true;
}

export function clearSeenHints(backend) {
  safeRemove(backend, GUIDE_HINTS_KEY);
}

export function getContextHint(guideCfg, id) {
  const custom = guideCfg?.contextHints?.[id];
  if (typeof custom === 'string' && custom.trim()) return custom.trim();
  return DEFAULT_CONTEXT_HINTS[id] ?? '';
}

/**
 * Pure state machine for the hands-on spotlight tutorial.
 */
export function createGuideState(steps, active = false) {
  const list = Array.isArray(steps) && steps.length ? steps : DEFAULT_GUIDE_STEPS;
  return {
    steps: list,
    active: Boolean(active),
    index: 0,
    completed: false,
  };
}

export function currentGuideStep(guide) {
  if (!guide?.active) return null;
  return guide.steps[guide.index] ?? null;
}

export function advanceGuide(guide, context = {}) {
  if (!guide?.active) return guide;
  let nextIdx = guide.index + 1;
  while (nextIdx < guide.steps.length) {
    const step = guide.steps[nextIdx];
    if (step.skipIfEmptyQueue && context.queueLength === 0) {
      nextIdx += 1;
      continue;
    }
    break;
  }
  if (nextIdx >= guide.steps.length) {
    return { ...guide, active: false, index: guide.steps.length, completed: true };
  }
  return { ...guide, index: nextIdx };
}

export function skipGuide(guide) {
  if (!guide) return guide;
  return { ...guide, active: false, completed: true };
}

export function restartGuide(guide) {
  const list = guide?.steps?.length ? guide.steps : DEFAULT_GUIDE_STEPS;
  return { steps: list, active: true, index: 0, completed: false };
}

/**
 * Fires a hands-on tutorial event (e.g. 'overlay:counter', 'action:counter_choice', 'overlay:none').
 * Advances only when the event matches the current step's `waitFor` trigger.
 */
export function onGuideEvent(guide, eventName, context = {}) {
  const step = currentGuideStep(guide);
  if (!step || !eventName) return guide;
  if (step.waitFor === eventName) return advanceGuide(guide, context);
  return guide;
}

/**
 * Safe 2-step reset helper: clears main save and guide completion flag while preserving audio/motion prefs.
 */
export function performFullSaveReset({ storage, backend }) {
  storage?.clear?.();
  clearGuideDone(backend);
  clearSeenHints(backend);
  return true;
}
