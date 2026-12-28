// Pure logic state machine for the 4-slide Opening Cutscene (Oops! Haunted Hotel).
// Zero DOM or Pixi dependencies so it runs directly under node --test.

export const INTRO_SEEN_KEY = 'oopsHotel.intro.seen';

export const DEFAULT_INTRO_CFG = Object.freeze({
  schemaVersion: 1,
  skipLabel: 'ข้าม',
  replayLabel: 'ดูคัทซีนเปิดเกมอีกครั้ง',
  slides: [
    {
      id: 'open_01_hotel',
      sceneKey: 'hotel_exterior',
      speaker: '',
      mood: 'calm',
      text: 'ประกาศเซ้งโรงแรมกลางเมือง 0 บาท ฟรีทุกอย่าง… ยกเว้นดอกจันทร์ตัวจิ๋วท้ายกระดาษ',
      nextLabel: 'ต่อไป',
      juice: { anim: 'popup_open', fx: 'dust_mote', sfx: 'cutscene_thunder_soft' },
    },
    {
      id: 'open_02_lobby',
      sceneKey: 'lobby_ghosts',
      speaker: '',
      mood: 'nervous',
      text: 'เปิดประตูเข้ามาเจอฝุ่นหนาเตอะ กับบิลลี่และเจ้าแมวมิดไนต์แอบจ้องอยู่หลังเคาน์เตอร์',
      nextLabel: 'ต่อไป',
      juice: { anim: 'bounce', fx: 'sparkle', sfx: 'cutscene_door_creak' },
    },
    {
      id: 'open_03_devil',
      sceneKey: 'devil_contract',
      speaker: 'เจ้าหนี้ปีศาจ',
      mood: 'smug',
      text: 'อ้าว หยิบสมุดข้าไปเซ็นซะแล้ว อ่านก่อนสักบรรทัดก็ไม่มี',
      nextLabel: 'ต่อไป',
      juice: { anim: 'sway', fx: 'alert_pop', sfx: 'devil_note' },
    },
    {
      id: 'open_04_stamp',
      sceneKey: 'contract_stamp',
      speaker: 'เจ้าหนี้ปีศาจ',
      mood: 'hyped',
      text: 'ยินดีด้วย เจ้าติดหนี้ 5 งวด เงิน 5 ล้าน ความกลัว 5 ล้าน… ลงชื่อซะ แล้วเปิดตึกคืนนี้เลย!',
      nextLabel: 'ลงชื่อผู้จัดการ',
      juice: { anim: 'shake', fx: 'cash_burst', sfx: 'stamp_thud' },
    },
  ],
});

function safeGet(backend, key) {
  try { return backend?.getItem?.(key) ?? null; } catch { return null; }
}

function safeSet(backend, key, value) {
  try { backend?.setItem?.(key, value); return true; } catch { return false; }
}

function safeRemove(backend, key) {
  try { backend?.removeItem?.(key); return true; } catch { return false; }
}

/** Normalizes opening cutscene JSON with safe fallback to DEFAULT_INTRO_CFG. */
export function normalizeIntroConfig(rawCfg) {
  const skipLabel = typeof rawCfg?.skipLabel === 'string' && rawCfg.skipLabel.trim()
    ? rawCfg.skipLabel.trim()
    : DEFAULT_INTRO_CFG.skipLabel;
  const replayLabel = typeof rawCfg?.replayLabel === 'string' && rawCfg.replayLabel.trim()
    ? rawCfg.replayLabel.trim()
    : DEFAULT_INTRO_CFG.replayLabel;
  const rawSlides = Array.isArray(rawCfg?.slides) ? rawCfg.slides : [];
  const slides = rawSlides
    .filter((s) => s && typeof s === 'object'
      && typeof s.id === 'string' && s.id.trim()
      && typeof s.sceneKey === 'string' && s.sceneKey.trim()
      && typeof s.text === 'string' && s.text.trim())
    .map((s, idx, arr) => ({
      id: s.id.trim(),
      sceneKey: s.sceneKey.trim(),
      speaker: typeof s.speaker === 'string' ? s.speaker.trim() : '',
      mood: typeof s.mood === 'string' && s.mood.trim() ? s.mood.trim() : 'calm',
      text: s.text.trim(),
      nextLabel: typeof s.nextLabel === 'string' && s.nextLabel.trim()
        ? s.nextLabel.trim()
        : (idx === arr.length - 1 ? 'ลงชื่อผู้จัดการ' : 'ต่อไป'),
      juice: {
        anim: typeof s.juice?.anim === 'string' ? s.juice.anim.trim() : 'popup_open',
        fx: typeof s.juice?.fx === 'string' ? s.juice.fx.trim() : '',
        sfx: typeof s.juice?.sfx === 'string' ? s.juice.sfx.trim() : '',
      },
    }));
  return {
    schemaVersion: Number.isInteger(rawCfg?.schemaVersion) ? rawCfg.schemaVersion : 1,
    skipLabel,
    replayLabel,
    slides: slides.length ? slides : DEFAULT_INTRO_CFG.slides.map((s) => ({ ...s, juice: { ...s.juice } })),
  };
}

export function hasSeenIntro(backend) {
  return safeGet(backend, INTRO_SEEN_KEY) === '1';
}

export function markIntroSeen(backend) {
  return safeSet(backend, INTRO_SEEN_KEY, '1');
}

export function clearIntroSeen(backend) {
  return safeRemove(backend, INTRO_SEEN_KEY);
}

/**
 * Plays automatically only for a brand-new save / post-reset save (before manager contract is signed)
 * when the intro has not already been marked seen.
 */
export function shouldAutoPlayIntro(saved, state, backend) {
  if (hasSeenIntro(backend)) return false;
  if (!saved) return true;
  if (!state || typeof state !== 'object') return true;
  return !state.playerAvatar?.created;
}

export function createIntroState(slides, active = false, mode = 'onboarding') {
  const list = Array.isArray(slides) && slides.length ? slides : DEFAULT_INTRO_CFG.slides;
  return {
    slides: list,
    active: Boolean(active),
    coverOpen: false,
    index: 0,
    mode: mode === 'replay' ? 'replay' : 'onboarding',
    completed: false,
    skipped: false,
  };
}

export function startIntro(intro, mode = 'onboarding') {
  const list = intro?.slides?.length ? intro.slides : DEFAULT_INTRO_CFG.slides;
  return {
    slides: list,
    active: true,
    coverOpen: false,
    index: 0,
    mode: mode === 'replay' ? 'replay' : 'onboarding',
    completed: false,
    skipped: false,
  };
}

export function openIntroCover(intro) {
  if (!intro?.active || intro.coverOpen) return intro;
  return { ...intro, coverOpen: true };
}

export function currentIntroSlide(intro) {
  if (!intro?.active || !Array.isArray(intro.slides)) return null;
  return intro.slides[intro.index] ?? null;
}

export function nextIntroSceneKey(intro) {
  if (!intro?.active || !Array.isArray(intro.slides)) return null;
  return intro.slides[intro.index + 1]?.sceneKey ?? null;
}

export function isLastIntroSlide(intro) {
  if (!intro?.active || !Array.isArray(intro.slides) || !intro.slides.length) return false;
  return intro.index >= intro.slides.length - 1;
}

export function nextIntroSlide(intro) {
  if (!intro?.active) return intro;
  const nextIdx = intro.index + 1;
  if (nextIdx >= intro.slides.length) {
    return { ...intro, active: false, coverOpen: true, index: intro.slides.length, completed: true, skipped: false };
  }
  return { ...intro, coverOpen: true, index: nextIdx };
}

export function prevIntroSlide(intro) {
  if (!intro?.active || !intro.coverOpen || intro.index <= 0) return intro;
  return { ...intro, index: intro.index - 1 };
}

export function skipIntro(intro) {
  if (!intro?.active) return intro;
  return { ...intro, active: false, completed: true, skipped: true };
}
