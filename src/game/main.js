// Main game wiring: data -> pure logic -> PixiJS v8 Floor G scene + UX/UI v2 + 3 Pop-up Stages.
import {
  newGame, runNight, nightResult, checkSeals, shop, buy, unlocked, availableEnding,
  guestTiersForState, roomGuestTier, roomGuestLook, furnitureLevels, effectiveLuxury,
  lobbyTierForState, furnitureUpgradeCost, buyFurniture,
  applyCounterChoice, applyGhostChatChoice, activeEventDef, upcomingEventDef,
  maxGhostCount, ghostPassive, setGhostFloor, toggleGhostRest,
  isConditionMet, isGuestUnlocked, isGhostUnlocked, isGhostHinted, newlyUnlockedCharacters,
  DEFAULT_PLAYER_AVATAR, setPlayerAvatar,
  canStartNewGamePlus, startNewGamePlus, claimEnding, laggingSide,
  FURNITURE_PARTS, MANAGER_ROOM_SLOTS,
  isManagerRoomItemUnlocked, getManagerRoomBuffs, buyManagerRoomItem, equipManagerRoomItem,
  isWarpUnlocked, isWarpActive, skillForRoomSlot, managerSkillLevel, skillRepresentativeItemId,
  unlockedManagerSkills, syncManagerSkillAfterRoomBuy, equipManagerSkill, toggleManagerWarp, getManagerSkillBuffs,
} from '../logic/economy.js';
import {
  ROOM_DECOR_SLOTS, getRoomDecor, getRoomDecorBonuses, getRoomSetCombos,
  isRoomFurnUnlocked, getRoomFurnUnlockProgress,
  buyRoomFurniture, equipRoomFurniture, applyRoomDecorToAll, buyOrEquipRoomTheme, sanitizeOwnedThemes,
} from '../logic/room-decor.js';
import {
  gearItem, gearConditions, isGearOwned, isGearUnlocked, gearWearer, syncGearUnlocks, newlyUnlockedGear,
  buyGear, equipGear, unequipGear, ghostLook, setGhostLook, pickGearQuip, GHOST_GEAR_SLOTS, GHOST_LOOK_COUNT,
} from '../logic/ghost-gear.js';
import {
  themeCostWithDiscount, canAffordDealChoice, applyDealChoice,
  pickNightReview, recordNightReview, pickNightDeal, summarizeActiveBuffs, isHighStakesDeal,
} from '../logic/deals-reviews.js';
import { getQuirkDef, formatRequestLabel } from '../logic/guest-quirks.js';
import {
  pickGhostBanter, recordBanterSeen, getGuestArcStep, advanceGuestArcStep,
  normalizeEpilogueConfig, createEpilogueState, currentEpilogueSlide,
  isLastEpilogueSlide, nextEpilogueSlide, prevEpilogueSlide, closeEpilogueState,
} from '../logic/narrative-extras.js';
import {
  normalizeLateChallengesConfig, getActiveLateChallenge,
  evaluateImbalanceStatus, processNightLateChallenges,
} from '../logic/late-challenges.js';
import {
  pickDayChaosEvent, pickNightChaosEvent, canAffordChaosChoice, applyChaosChoice,
} from '../logic/chaos-events.js';
import {
  loadReduceMotionPref, saveReduceMotionPref, loadTimeSpeedPref, saveTimeSpeedPref, nextTimeSpeed, normalizeGuideSteps,
  shouldAutoStartGuide, markGuideDone, createGuideState, currentGuideStep,
  advanceGuide, skipGuide, restartGuide, onGuideEvent, performFullSaveReset,
  hasSeenHint, markHintSeen, getContextHint,
} from '../logic/settings-guide.js';
import {
  normalizeIntroConfig, shouldAutoPlayIntro, markIntroSeen, clearIntroSeen,
  createIntroState, startIntro, openIntroCover, currentIntroSlide, nextIntroSceneKey,
  isLastIntroSlide, nextIntroSlide, prevIntroSlide, skipIntro,
} from '../logic/intro-cutscene.js';
import { SAVE_VERSION, migrateV1ToV2, migrateV2ToV3, migrateV3ToV4, migrateV4ToV5, migrateV5ToV6, sanitizeState } from './save.js';
import { devilTrigger } from './devil.js';
import { createScene, W, H, FONT, TITLE_FONT } from './scene.js';
import { paperUrl, GUEST_VARIANTS } from '../art/pieces.js';
import { warmPhase1Textures } from '../art/themes.js';
import {
  counterSceneUrls, guestPortraitUrl,
  guestSilhouetteUrl, ghostSilhouetteUrl, warmCounterTextures,
} from '../art/counter.js';
import { dressedPortraitUrl, dressedGhostUrl, gearIconUrl, gearSilhouetteUrl } from '../art/ghost-gear.js';
import { showroomBackdropUrl, showroomRoomUrl } from '../art/showroom.js';
import * as managerRoomArt from '../art/manager-room.js';
import { managerRoomUrl, managerItemThumbUrl, managerSkillCharmUrl, managerSkillIconUrl } from '../art/manager-room.js';
import { warmLobbyTextures } from '../art/lobby.js';
import {
  MANAGER_OPTIONS, MANAGER_ACTIONS,
  managerPortraitUrl, managerBody, managerHead, creatorBackdropUrl,
} from '../art/manager.js';
import { devilPortraitUrl, devilParlorUrl } from '../art/devil.js';
import {
  applyIntroCutsceneScene, renderIntroCutsceneScene, renderIntroBookCover, clearIntroCutsceneCache,
} from '../art/intro-cutscene.js';
import {
  applyEpilogueScene, renderEpilogueScene, clearEpilogueBookCache,
} from '../art/epilogue-book.js';
import { createStage } from '../../engine/app.js';
import { createStorage } from '../../engine/storage.js';
import { createCloudSync } from '../cloud/cloud-save.js';
import { createCloudPanel, cloudStatusText } from '../cloud/cloud-ui.js';
import { createSaveCodec, isRealSave } from '../cloud/save-code.js';
import { createPageFlip, flipDirection, flipTierFor } from '../../engine/pageflip.js';

const $ = (id) => document.getElementById(id);
const json = (path) => fetch(path).then((r) => (r.ok ? r.json() : Promise.reject(new Error(path))));
const fmt = (n) => Math.floor(n).toLocaleString('en-US');
const short = (n) => (n >= 1e6 ? `${(n / 1e6).toFixed(1).replace(/\.0$/, '')}M` : n >= 1e3 ? `${(n / 1e3).toFixed(1).replace(/\.0$/, '')}k` : String(Math.floor(n)));

const cfg = await json('data/balance.json');
const managerRoomCfg = await json('data/manager_room.json').catch(() => ({ slots: MANAGER_ROOM_SLOTS, items: [] }));
cfg.managerRoom = managerRoomCfg;
const managerSkillsCfg = await json('data/manager_skills.json').catch(() => ({ skills: [] }));
cfg.managerSkills = managerSkillsCfg;
const managerSkillsTxt = await json('data/manager_skills_th.json').catch(() => ({ ui: {}, skills: {} }));
const roomFurnitureCfg = await json('data/room_furniture.json').catch(() => ({ slots: [], items: [] }));
cfg.roomFurniture = roomFurnitureCfg;
cfg.ghostGear = await json('data/ghost_gear.json').catch(() => ({ slots: [], items: [] }));
cfg.guestQuirks = await json('data/guest_quirks.json').catch(() => ({ quirks: [], requests: [] }));
const gearTxt = await json('data/ghost_gear_th.json').catch(() => ({}));
const roomFurnTxt = await json('data/room_furniture_th.json').catch(() => ({}));
const roomFurnArt = await import('../art/room-furniture.js').catch(() => null);
const officeTxt = await json('data/manager_room_th.json').catch(() => ({}));
const eventsCfg = await json('data/events.json').catch(() => ({ events: [] }));
const phase1Deals = await json('data/phase1_deals_th.json').catch(() => ({ deals: [], reviews: [] }));
const ghostBanterCfg = await json('data/ghost_banter_th.json').catch(() => ({ cooldownNights: 2, banters: [] }));
const guestArcsCfg = await json('data/guest_arcs_th.json').catch(() => ({ arcs: {} }));
const epilogueCfg = normalizeEpilogueConfig(await json('data/ending_epilogue_th.json').catch(() => null));
const lateChallengesCfg = normalizeLateChallengesConfig(await json('data/late_challenges_th.json').catch(() => null));
const chaosEventsCfg = await json('data/chaos_events_th.json').catch(() => ({ events: [] }));
const guideCfg = await json('data/guide_th.json').catch(() => ({}));
const introCfg = normalizeIntroConfig(await json('data/intro_cutscene_th.json').catch(() => null));
const talk = await json('data/dialogue_th.json').catch(() => ({ names: {}, lines: {} }));
const guestDialogs = await json('data/counter_guests_th.json').catch(() => ({ regular: [], holiday: [] }));
const ghostDialogs = await json('data/ghost_chat_th.json').catch(() => ({ chats: [] }));
const codex = await json('data/codex_th.json').catch(() => ({ ui: {}, guests: {}, ghosts: {} }));
const managerTxt = await json('data/manager_th.json').catch(() => ({ ui: {}, options: {}, randomNames: {}, creatorQuotes: {}, actions: {}, juiceCues: {} }));
const ngTxt = await json('data/ngplus_th.json').catch(() => ({}));
const sfx = await import('../audio/sfx.js')
  .then((m) => m.createSfx())
  .catch(() => ({
    unlock() {},
    play() {},
    playJuice() {},
    playScare() {},
    playCombo() {},
    setMuted() {},
    isMuted: () => false,
    setTime() {},
    setAmbient() {},
    isAmbientEnabled: () => true,
    setBgm() {},
    isBgmEnabled: () => true,
    setBgmMode() {},
  }));

const ghostLabels = Object.fromEntries(Object.entries(cfg.ghosts ?? {}).map(([k, v]) => [k, v.label ?? k]));
const NAMES = { ghost_basic: 'บิลลี่', ghost_mid: 'มาดามเวลเว็ต', ghost_boss: 'ลอร์ดเกรฟ', ...ghostLabels, ...talk.names };
const TRAIT_LABEL = { dark: 'กลัวความมืด', sound: 'กลัวเสียง', doll: 'กลัวตุ๊กตา', mirror: 'กลัวกระจก' };
// A guest fears a trait; a ghost haunts with it.
const GHOST_TRAIT_LABEL = { dark: 'สายความมืด', sound: 'สายเสียงหลอน', doll: 'สายตุ๊กตา', mirror: 'สายกระจก' };
const THEME_LABEL = {
  classic: 'มาตรฐาน',
  candle: 'เทียน',
  musicbox: 'ดนตรี',
  dollhouse: 'ตุ๊กตา',
  mirror_hall: 'กระจก',
};
const THEME_FULL = {
  classic: 'ห้องมาตรฐาน',
  candle: 'ห้องเทียนสลัว',
  musicbox: 'ห้องกล่องดนตรี',
  dollhouse: 'ห้องตุ๊กตาโบราณ',
  mirror_hall: 'ห้องกระจกเงา',
};
const FURN_NEXT = {
  bed: ['ฟูกใหม่', 'เตียงหัวโค้ง', 'เตียงไม้สัก', 'หมอนคู่+สตูล', 'ผ้านวมทอง', 'เตียงสี่เสา'],
  lamp: ['โคมโป๊ะผ้า', 'โคมตั้งโต๊ะ', 'โคมผนังอุ่น', 'แชนเดอเลียร์', 'แสงทองสลัว', 'โคม 5 ช่อ'],
  comfort: ['แอร์ติดผนัง', 'บัวฝ้าเพดาน', 'ม่านกำมะหยี่', 'พู่ทองม่าน', 'ผนังบัวไม้', 'ม่านหรูเต็มผนัง'],
  decor: ['โต๊ะข้างเตียง', 'ตู้ลิ้นชัก+พรม', 'กรอบรูปหลอน', 'พรมเปอร์เซีย', 'กระถางต้นไม้', 'ชุดน้ำชาทอง'],
};
const FLOOR_NAMES = { G: 'ชั้น G', 0: 'ชั้น 1', 1: 'ชั้น 2', 2: 'ชั้น 3', 3: 'VIP', 4: 'ใต้ดิน' };
const SEALS = ['ทดลองงาน', 'เริ่มมีชื่อเสียง', 'ตำนานปากต่อปาก', 'โรงแรมต้องสาป', 'ไถ่ถอนวิญญาณ'];
const FALLBACK = {
  intro: ['เซ็นแล้วนะ สมุดเล่มนั้นน่ะ ห้ามคืน', 'หาเงินกับความกลัวมาอย่างละ 5 ล้าน แบ่งส่ง 5 งวด', 'อ้อ คุยรับแขกหน้าเคาน์เตอร์กับแต่งห้องช่วยดันยอดได้ไวขึ้นเยอะ'],
  money_ahead: ['รวยอยู่คนเดียวนะเจ้า เมื่อไหร่จะเอาความกลัวมาส่ง'],
  fear_ahead: ['ผีขยันดีนี่ แล้วเงินล่ะ?'],
  brave_guest: ['แขกเขาใจแข็ง ผีของเจ้าเป่าลมใส่เฉยๆ อัปเกรดผีสิ'],
  idle: ['ทำงานต่อไป ข้ากำลังดูอยู่'],
  ending_partners: ['ครบทั้งคู่ สัญญาขาดแล้ว... สาขาสองเอาไหมล่ะ'],
  ending_tycoon: ['เอาเงินมาซื้อสัญญาคืนเนี่ยนะ... ก็ได้'],
  ending_hell_manager: ['โรงแรมเจ๊ง แต่ผีเต็มตึก ยินดีด้วย ผู้จัดการนรกสาขาโลกมนุษย์'],
};
const pick = (key) => {
  const list = talk.lines[key]?.length ? talk.lines[key] : FALLBACK[key] ?? ['ผ่านงวดแล้ว อย่าเพิ่งดีใจ'];
  return list[Math.floor(Math.random() * list.length)];
};

const storageOptions = {
  gameId: 'oops-haunted-hotel',
  version: SAVE_VERSION,
  migrations: {
    1: (d) => migrateV1ToV2(cfg, d),
    2: (d) => migrateV2ToV3(cfg, d),
    3: (d) => migrateV3ToV4(cfg, d),
    4: (d) => migrateV4ToV5(cfg, d),
    5: (d) => migrateV5ToV6(cfg, d),
  },
  sanitize: (d) => sanitizeState(cfg, d),
};
const storage = createStorage({ backend: window.localStorage, ...storageOptions });
const saved = storage.load();
let state = saved ?? newGame(cfg);

// Cloud save is optional: the save on this device always comes first and the game works without a net.
const cloud = createCloudSync({
  getLocal: () => ({ state, hasSave: isRealSave(state) }),
  codec: createSaveCodec(storageOptions),
  trustLocal: Boolean(saved),
  onChange: () => renderCloud(),
});

// Every save goes through here, so a finished mission unlocks its gear whatever action completed it.
let gearSeen = state;
const gearNews = [];
function persist() {
  state = syncGearUnlocks(cfg, state);
  gearNews.push(...newlyUnlockedGear(gearSeen, state));
  gearSeen = state;
  storage.save(state);
  cloud.touch();
}

// Preload Thai fonts before baking canvas textures
await Promise.all([`600 14px ${FONT}`, `700 15px ${TITLE_FONT}`].map((f) => document.fonts.load(f, 'กขOops'))).catch(() => {});
document.documentElement.style.setProperty('--paper', `url(${paperUrl('#f4e8d0')})`);

// The picture mode the player picked stays. What 'auto' found for this phone is kept for 3 days, then measured again.
const GFX_KEY = 'oopsHotel.pref.gfx', GFX_KEEP_MS = 3 * 864e5;
function savedGfx() {
  try {
    const g = JSON.parse(localStorage.getItem(GFX_KEY));
    return g && (g.mode !== 'auto' || Date.now() - g.at < GFX_KEEP_MS) ? g : null;
  } catch { return null; }
}
const { app, world, quality } = await createStage($('stage'), {
  width: W, height: H, background: 0x1d2142, onLost: () => location.reload(),
  isCovered: () => activeOverlay !== null || !$('modal').hidden || !$('introModal').hidden,
  savedQuality: savedGfx(),
  onQuality: (level, save) => {
    scene.setGrain(level.grain);
    try { localStorage.setItem(GFX_KEY, JSON.stringify({ ...save, at: Date.now() })); } catch { /* private mode */ }
  },
});
warmPhase1Textures(app.renderer);
warmCounterTextures(app.renderer);
warmLobbyTextures(app.renderer, lobbyTierForState(cfg, state));

let activeOverlay = null; // 'counter' | 'ghost' | 'showroom' | 'ledger' | 'creator' | 'office' | null
let selectedGhostIdx = 0;
let selectedShowroomRoom = 0;
let showroomSlotTab = 'wall';
let officeSlotTab = 'wall';
let counterBusy = false;
let replyTimer = null;
let replyDone = null;

// Keep a guest/ghost reply on screen long enough to read. A tap or closing the desk ends it early.
function holdReply(text, done) {
  counterBusy = true;
  $('cTop').classList.add('is-replying');
  $('cChoices').classList.add('is-replying');
  renderGuide();
  replyDone = done;
  replyTimer = setTimeout(finishReply, text ? Math.min(2600, 1400 + [...text].length * 18) : 360);
}
function finishReply() {
  if (!replyDone) return false;
  clearTimeout(replyTimer);
  const done = replyDone;
  replyDone = null;
  counterBusy = false;
  $('cTop').classList.remove('is-replying');
  $('cChoices').classList.remove('is-replying');
  done();
  renderGuide();
  return true;
}
let currentFloorKey = 'G';
let creatorDraft = { ...DEFAULT_PLAYER_AVATAR };
let creatorIsOnboarding = false;
let creatorTab = 'hair';
let creatorPreviewActionIdx = 1; // default 'counter'
let creatorQuoteText = '';
let counterBellTimer = null;
let reduceMotionEnabled = loadReduceMotionPref(
  window.localStorage,
  Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches),
);
function applyReduceMotion(enabled) {
  reduceMotionEnabled = Boolean(enabled);
  if (reduceMotionEnabled) document.documentElement.dataset.reduceMotion = '1';
  else delete document.documentElement.dataset.reduceMotion;
}
applyReduceMotion(reduceMotionEnabled);

const guideSteps = normalizeGuideSteps(guideCfg);
let guideState = createGuideState(guideSteps, false);

const pageFlip = createPageFlip();

function playCue(preferred, fallback = 'paper_flip') {
  const cues = typeof sfx.listCues === 'function' ? sfx.listCues() : [];
  if (cues.includes(preferred)) { sfx.play(preferred); return; }
  if (fallback) sfx.play(fallback);
}

function overlayModalEl(name) {
  if (name === 'counter' || name === 'ghost') return $('counterModal');
  if (name === 'showroom') return $('showroomModal');
  if (name === 'ledger') return $('ledgerModal');
  if (name === 'creator') return $('creatorModal');
  if (name === 'office') return $('officeModal');
  if (name === 'wardrobe') return $('wardrobeModal');
  if (name === 'settings') return $('settingsModal');
  return null;
}

function overlayCardEl(name) {
  const modal = overlayModalEl(name);
  return modal?.querySelector('.counter-card, .creator-sheet') ?? null;
}

function pickArr(list, fallback = '') {
  return Array.isArray(list) && list.length ? list[Math.floor(Math.random() * list.length)] : fallback;
}

function managerBark(actionKey) {
  return pickArr(managerTxt.actions?.[actionKey]?.barks, '');
}

const scene = createScene(world, {
  peekOptions: cfg.ghostPeek,
  guestOptions: cfg.guestRoutine,
  onLobbyTap(zone) {
    sfx.unlock();
    if (zone === 'counter') openOverlay('counter');
    else if (zone === 'ghost') openOverlay('ghost');
    else if (zone === 'office') openOverlay('office');
  },
  onRoomTap(roomIdx) {
    sfx.unlock();
    if (activeOverlay || !$('modal').hidden || !$('introModal').hidden) return;
    openRoomInspect(Math.max(0, Math.min(state.rooms - 1, roomIdx)));
  },
  // A dusty room on an open floor is the next one to buy: go straight to the page that sells it.
  onEmptyRoomTap() {
    if (activeOverlay || !$('modal').hidden || !$('introModal').hidden) return;
    ledgerTab = 'expand';
    openOverlay('ledger');
  },
  onGhostTap(uid) {
    sfx.unlock();
    if (activeOverlay || !$('modal').hidden) return;
    const idx = state.ghostRoster.findIndex((g) => g.uid === uid);
    if (idx >= 0) selectedGhostIdx = idx;
    openOverlay('ghost');
  },
});

// ---- 2D Pan + Pinch-to-Zoom + Double-Tap + Wheel Zoom on #stage ----
const pointers = new Map();
let lastPinchDist = 0;
let lastTapAt = 0;
const stageEl = $('stage');
// A tap on the building opens a page while the finger is still lifting. Without this, the browser then sends a
// late click to the same spot, which lands on the new page: it switched a tab or closed the room card at once.
stageEl.addEventListener('touchend', (e) => {
  if (e.target.tagName === 'CANVAS' && e.cancelable) e.preventDefault();
}, { passive: false });
stageEl.addEventListener('pointerdown', (e) => {
  if (e.target.closest('button') || e.target.closest('.corner-popover') || e.target.closest('.room-inspect-pop') || e.target.closest('.hud-v2') || e.target.closest('.guide-card')) return;
  closeCornerPopovers();
  pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  // Capture on the canvas, not its host: Pixi treats a pointerup that targets another element as
  // "outside" and then never fires pointertap on rooms, ghosts, the lobby or padlocks.
  e.target.setPointerCapture?.(e.pointerId);
  if (pointers.size === 2) {
    const [a, b] = [...pointers.values()];
    lastPinchDist = Math.hypot(a.x - b.x, a.y - b.y);
  } else if (pointers.size === 1) {
    const now = performance.now();
    if (now - lastTapAt < 280) scene.toggleOverview();
    lastTapAt = now;
  }
});
stageEl.addEventListener('pointermove', (e) => {
  scene.parallax(e.clientX / window.innerWidth - 0.5);
  if (!pointers.has(e.pointerId)) return;
  const prev = pointers.get(e.pointerId);
  const dx = e.clientX - prev.x;
  const dy = e.clientY - prev.y;
  pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (pointers.size === 2) {
    const [a, b] = [...pointers.values()];
    const dist = Math.hypot(a.x - b.x, a.y - b.y);
    if (lastPinchDist > 8) {
      const rect = stageEl.getBoundingClientRect();
      const mx = ((a.x + b.x) / 2 - rect.left) * (W / rect.width);
      const my = ((a.y + b.y) / 2 - rect.top) * (H / rect.height);
      scene.zoomBy(dist / lastPinchDist, mx, my);
    }
    lastPinchDist = dist;
  } else if (pointers.size === 1) {
    scene.panBy(dx * 1.05, dy * 1.05);
  }
});
const endPointer = (e) => {
  pointers.delete(e.pointerId);
  if (pointers.size < 2) lastPinchDist = 0;
};
window.addEventListener('pointerup', endPointer);
window.addEventListener('pointercancel', endPointer);
stageEl.addEventListener('wheel', (e) => {
  if (activeOverlay) return;
  e.preventDefault();
  const rect = stageEl.getBoundingClientRect();
  const mx = (e.clientX - rect.left) * (W / rect.width);
  const my = (e.clientY - rect.top) * (H / rect.height);
  scene.zoomBy(e.deltaY < 0 ? 1.1 : 0.91, mx, my);
}, { passive: false });

// ---- Night Playback & Modal Queue ----
let clock = 0, events = [], paused = !saved, devilAge = 0;
let scareCombo = 0, lastScareAt = -Infinity;
let chaosModalOpen = false;
let timeSpeed = loadTimeSpeedPref(window.localStorage, cfg.timeSpeeds);
const modalQueue = [];

function isPaused() {
  return paused || activeOverlay !== null || !$('cloudModal').hidden || !$('supportModal').hidden || !$('modal').hidden || !$('introModal').hidden || guideState.active;
}

function rebuild() {
  const ev = activeEventDef(eventsCfg, state);
  scene.build({
    roomCount: state.rooms,
    open: unlocked(cfg, state),
    luxury: effectiveLuxury(cfg, state),
    furniture: furnitureLevels(state),
    lobbyTier: lobbyTierForState(cfg, state),
    isHoliday: Boolean(ev),
    counterQueue: state.counterQueue ?? [],
    counterQueueCount: state.counterQueue?.length ?? 0,
    roomGuests: Array.from({ length: state.rooms }, (_, i) => roomGuestLook(cfg, state, i)),
    guestTiers: guestTiersForState(cfg, state),
    roomThemes: state.roomThemes,
    roomDecor: state.roomDecor,
    roomFurnCfg: cfg.roomFurniture,
    roomFurnArt,
    ghostRoster: state.ghostRoster,
  });
  planNight();
}

function planNight() {
  scareCombo = 0;
  lastScareAt = -Infinity;
  const evDef = activeEventDef(eventsCfg, state);
  const r = nightResult(cfg, state, evDef);
  if (!r.scares.length) { events = []; return; }
  events = r.scares.map((sc, i) => ({
    at: (0.08 + (0.82 * i) / r.scares.length) * cfg.nightSeconds,
    room: sc.room,
    ghostUid: sc.ghostUid,
    ghostType: sc.ghostType,
    label: `+${fmt(sc.fear)}`,
    matched: sc.matched,
    skillTriggered: Boolean(sc.skillTriggered),
    skillTag: sc.skillTag ?? '',
  })).filter((e) => e.at >= clock);
}

// ---- HUD & Corner Popovers ----
let inspectedRoomIdx = -1;
function closeRoomInspect() {
  inspectedRoomIdx = -1;
  if ($('roomInspectPop')) $('roomInspectPop').hidden = true;
}

function openRoomInspect(roomIdx) {
  const pop = $('roomInspectPop');
  if (!pop || roomIdx < 0 || roomIdx >= state.rooms) return;
  closeCornerPopovers();
  inspectedRoomIdx = roomIdx;

  const floorIdx = Math.floor(roomIdx / 4);
  const floorLabel = FLOOR_NAMES[floorIdx] ?? `ชั้น ${floorIdx + 1}`;
  const roomNo = floorIdx === 4 ? `B${(roomIdx % 4) + 1}` : `${floorIdx + 1}0${(roomIdx % 4) + 1}`;
  $('riTitle').textContent = `ห้อง ${roomNo}`;
  $('riFloor').textContent = floorLabel;

  const stay = state.roomStays?.[roomIdx] ?? null;
  const guestId = stay?.guestTier ?? roomGuestTier(cfg, state, roomIdx);
  const guestDef = cfg.guests?.[guestId];
  const guestName = NAMES[guestId] ?? guestDef?.label ?? 'แขกเข้าพัก';
  const phobia = guestDef?.phobia ?? 'dark';
  const phobiaLabel = TRAIT_LABEL[phobia] ?? phobia;
  const quirkDef = getQuirkDef(cfg.guestQuirks, stay?.quirk);
  const nightsLeft = stay?.stayLeft ?? stay?.nightsLeft ?? 1;

  const themeId = state.roomThemes?.[roomIdx] ?? 'classic';
  const themeLabel = THEME_FULL[themeId] ?? themeId;
  const activeCombos = getRoomSetCombos(cfg.roomFurniture, state, roomIdx).filter((c) => c.activeTier);
  const comboHtml = activeCombos.length
    ? activeCombos.map((c) => `<span class="ri-tag is-combo">${roomFurnTxt.sets?.[c.id]?.label ?? c.id} (${c.count} ชิ้น)</span>`).join(' ')
    : '<span class="ri-val">ยังไม่มีคอมโบเฟอร์นิเจอร์</span>';

  const floorGhosts = (state.ghostRoster ?? []).filter((g) => !g.resting && g.floor === floorIdx);
  const roamGhosts = (state.ghostRoster ?? []).filter((g) => !g.resting && (g.floor == null || g.floor < 0));
  const activeForRoom = floorGhosts.length ? floorGhosts : roamGhosts;
  const hasPhobiaMatch = activeForRoom.some((g) => (cfg.ghosts?.[g.type]?.trait ?? null) === phobia);
  const matchPill = activeForRoom.length
    ? (hasPhobiaMatch
      ? '<span class="inspect-match-pill is-strong">ตรงจุดอ่อน +</span>'
      : '<span class="inspect-match-pill is-neutral">ยังไม่ตรงสาย</span>')
    : '';
  const ghostText = floorGhosts.length
    ? floorGhosts.map((g) => NAMES[g.type] ?? g.type).join(', ')
    : (roamGhosts.length ? `ผีอิสระช่วยวน (${roamGhosts.length} ตน)` : 'ยังไม่มีผีออกหลอกชั้นนี้');

  const quirkHtml = quirkDef
    ? `<span class="ri-tag is-quirk">${quirkDef.label}</span>`
    : '<span class="ri-val">ปกติ</span>';

  $('riBody').innerHTML = `
    <div class="ri-row"><span class="ri-label">แขก:</span><span class="ri-val">${guestName} (เหลือ ${nightsLeft} คืน)</span></div>
    <div class="ri-row"><span class="ri-label">จุดอ่อน:</span><span class="ri-tag">${phobiaLabel}</span><span class="ri-label">นิสัย:</span>${quirkHtml}</div>
    <div class="ri-row"><span class="ri-label">ธีมห้อง:</span><span class="ri-val">${themeLabel}</span></div>
    <div class="ri-row"><span class="ri-label">คอมโบ:</span>${comboHtml}</div>
    <div class="ri-row"><span class="ri-label">ผีประจำชั้น:</span><span class="ri-val">${ghostText}</span> ${matchPill}</div>
  `;
  pop.hidden = false;
  sfx.play('ui_tap');
}

if ($('riCloseBtn')) {
  $('riCloseBtn').onclick = () => {
    sfx.unlock();
    sfx.play('ui_tap');
    closeRoomInspect();
  };
}
if ($('riDecorBtn')) {
  $('riDecorBtn').onclick = () => {
    sfx.unlock();
    const idx = inspectedRoomIdx >= 0 ? inspectedRoomIdx : 0;
    closeRoomInspect();
    selectedShowroomRoom = Math.max(0, Math.min(state.rooms - 1, idx));
    openOverlay('showroom');
  };
}
if ($('riGhostBtn')) {
  $('riGhostBtn').onclick = () => {
    sfx.unlock();
    closeRoomInspect();
    openOverlay('ghost');
  };
}

function closeCornerPopovers() {
  $('zoomPop').hidden = true;
  $('floorPop').hidden = true;
  $('zoomFab').setAttribute('aria-expanded', 'false');
  $('floorFab').setAttribute('aria-expanded', 'false');
  closeRoomInspect();
}

function renderFloorPop() {
  const open = unlocked(cfg, state);
  const list = [
    ...(open.has('floor4_vip') ? [['3', 'VIP']] : []),
    ...(open.has('floor3') ? [['2', 'ชั้น 3']] : []),
    ...(open.has('floor2') ? [['1', 'ชั้น 2']] : []),
    ['0', 'ชั้น 1'],
    ['G', 'ชั้น G'],
    ...(open.has('basement') ? [['4', 'ใต้ดิน']] : []),
  ];
  $('floorPop').innerHTML = list.map(([key, label]) =>
    `<button class="corner-pop-btn" data-floor="${key}" type="button" ${String(currentFloorKey) === key ? 'aria-current="true"' : ''}>${label}</button>`
  ).join('');
  $('floorLabel').textContent = FLOOR_NAMES[currentFloorKey] ?? 'ชั้น G';
}

function renderHud() {
  const goal = cfg.seals[Math.min(state.seals, cfg.seals.length - 1)];
  const cycle = state.meta?.cycle ?? 0;
  $('nightLabel').textContent = cycle > 0 ? `คืน ${state.night + 1} · NG+${cycle}` : `คืน ${state.night + 1}`;
  $('money').textContent = short(state.wallet.money);
  $('fear').textContent = short(state.wallet.fear);
  $('moneyBar').style.transform = `scaleX(${Math.min(1, state.lifetime.money / goal.money)})`;
  $('fearBar').style.transform = `scaleX(${Math.min(1, state.lifetime.fear / goal.fear)})`;
  const imb = evaluateImbalanceStatus(cfg, state, lateChallengesCfg);
  const moneyLag = Boolean(imb.active && imb.trailing === 'money');
  const fearLag = Boolean(imb.active && imb.trailing === 'fear');
  if ($('moneyPill')) $('moneyPill').classList.toggle('res-imbalance-lag', moneyLag);
  if ($('fearPill')) $('fearPill').classList.toggle('res-imbalance-lag', fearLag);
  if ($('moneyLagDot')) $('moneyLagDot').hidden = !moneyLag;
  if ($('fearLagDot')) $('fearLagDot').hidden = !fearLag;
  if ($('settingsMuteDot')) $('settingsMuteDot').hidden = !sfx.isMuted();
  if ($('settingsBtn')) $('settingsBtn').style.opacity = sfx.isMuted() ? '0.78' : '1';

  // Night / Holiday event ribbon & building VFX sync
  const ev = activeEventDef(eventsCfg, state);
  scene.setNightEvent?.(ev?.id ?? null);
  const up = !ev ? upcomingEventDef(eventsCfg, state.night) : null;
  if (ev) {
    $('eventRibbon').hidden = false;
    const effectNote = ev.shortEffect ? ` · ${ev.shortEffect}` : '';
    $('eventRibbonText').textContent = `${ev.label} (${state.activeEvent.nightsLeft} คืน)${effectNote}`;
  } else if (up) {
    $('eventRibbon').hidden = false;
    $('eventRibbonText').textContent = up.warnText;
  } else {
    $('eventRibbon').hidden = true;
  }

  // Period 3-5 Late-Game Bounty Pill
  const activeBounty = getActiveLateChallenge(lateChallengesCfg, state);
  const bountyEl = $('lateBountyPill');
  if (bountyEl) {
    if (activeBounty) {
      bountyEl.hidden = false;
      if ($('lateBountyBadge')) $('lateBountyBadge').textContent = lateChallengesCfg.ui?.bountyBadge ?? 'ใบสั่งพิเศษ';
      $('lateBountyText').textContent = activeBounty.title;
    } else {
      bountyEl.hidden = true;
    }
  }

  // Dock badges
  const qLen = state.counterQueue?.length ?? 0;
  $('counterBadge').hidden = qLen === 0;
  $('counterBadge').textContent = String(qLen);

  const tiredCount = state.ghostRoster.filter((g) => !g.resting && g.stamina < cfg.stamina.tiredAt).length;
  $('ghostBadge').hidden = tiredCount === 0;
  $('ghostBadge').textContent = String(tiredCount);

  renderFloorPop();
}

function showDevil(text, onTap = null) {
  devilTap = onTap;
  $('devilToastText').textContent = text;
  $('devilToast').hidden = false;
  devilAge = 7.5;
}

function showOnceHint(id, onTap = null) {
  if (hasSeenHint(window.localStorage, id)) return false;
  const text = getContextHint(guideCfg, id);
  if (!text) return false;
  markHintSeen(window.localStorage, id);
  showDevil(text, onTap);
  return true;
}

let devilTap = null; // where a tap on the current toast leads (default: the contract book)

// Gear news waits until no page covers the building and no other toast is showing.
function announceGearNews() {
  if (!gearNews.length || activeOverlay || !$('modal').hidden || !$('devilToast').hidden) return;
  const ids = gearNews.splice(0).filter((id) => !isGearOwned(state, id));
  if (!ids.length) return;
  const text = ids.length === 1
    ? wdText('unlockToast', { name: gearLabel(ids[0]) })
    : wdText('unlockToastMany', { n: ids.length });
  showDevil(text, () => openWardrobe(ids[0]));
}

function announceUnlocks(prevState, nextState) {
  const fresh = newlyUnlockedCharacters(cfg, prevState, nextState);
  if (fresh.ghosts.includes('ghost_devil')) {
    fresh.ghosts = fresh.ghosts.filter((id) => id !== 'ghost_devil');
    queueModal(ngTxt.devilUnlockTitle ?? 'เจ้าหนี้ปีศาจขอสมัครงาน', ngTxt.devilUnlockLines ?? ['จ้างได้ในแท็บขยายตึก'], ngTxt.devilUnlockBtn ?? 'รับไว้พิจารณา');
  }
  const toasts = [
    ...fresh.guests.map((id) => codex.guests?.[id]?.unlockToast ?? `ปลดล็อกแขกใหม่: ${cfg.guests[id]?.label ?? id}`),
    ...fresh.ghosts.map((id) => codex.ghosts?.[id]?.unlockToast ?? `ปลดล็อกผีใหม่: ${NAMES[id] ?? id}`),
  ];
  if (toasts.length) {
    showDevil(toasts[0]);
  }
}

// ---- Overlay Manager (3 Unified Pop-ups + Ledger) ----
function setDockActive(name) {
  const effective = name === 'office' ? 'showroom' : name === 'wardrobe' ? 'ghost' : name;
  const map = { counter: 'dockCounter', showroom: 'dockShowroom', ghost: 'dockGhost', ledger: 'dockLedger' };
  for (const [k, id] of Object.entries(map)) {
    $(id).setAttribute('aria-pressed', String(effective === k));
  }
}

function syncBgmMode() {
  if (!$('introModal').hidden) {
    sfx.setBgmMode?.('cutscene');
    return;
  }
  if (chaosModalOpen) {
    sfx.setBgmMode?.('chaos');
    return;
  }
  if (activeOverlay) {
    sfx.setBgmMode?.('lobby');
    return;
  }
  sfx.setBgmMode?.('night');
}

function closeOverlays(animate = false) {
  if (counterBellTimer) {
    clearTimeout(counterBellTimer);
    counterBellTimer = null;
  }
  const prev = activeOverlay;
  activeOverlay = null;
  finishReply();
  setDockActive(null);
  syncBgmMode();

  if (animate && prev) {
    const modal = overlayModalEl(prev);
    const card = overlayCardEl(prev);
    playCue('book_close', 'paper_flip');
    scene.kickBookBounce(-1);
    fireGuideEvent('overlay:none');
    pageFlip.flipOut(modal, card, { tier: flipTierFor(prev), dir: 'back', onDone: () => scheduleRenderGuide() });
    return;
  }

  pageFlip.cancelAll();
  $('counterModal').hidden = true;
  $('showroomModal').hidden = true;
  $('ledgerModal').hidden = true;
  $('creatorModal').hidden = true;
  $('officeModal').hidden = true;
  $('wardrobeModal').hidden = true;
  $('settingsModal').hidden = true;
  if (prev) fireGuideEvent('overlay:none');
  scheduleRenderGuide();
}

function openOverlay(name) {
  sfx.unlock();
  closeCornerPopovers();
  if (activeOverlay === name) { closeOverlays(true); return; }
  const prev = activeOverlay ?? 'building';
  const dir = flipDirection(prev, name);
  const tier = flipTierFor(name);

  closeOverlays(false);
  activeOverlay = name;
  setDockActive(name);
  playCue(tier === 'full' ? 'book_turn_slow' : 'book_turn', 'book_turn');

  if (name === 'counter') {
    scene.commandManager({ type: 'counter', action: 'counter', bark: managerBark('counter') });
    renderGuestCounter();
    $('counterModal').hidden = false;
    if (prev === 'building' && (state.counterQueue?.length ?? 0) > 0) {
      counterBellTimer = setTimeout(() => {
        counterBellTimer = null;
        if (activeOverlay === 'counter') sfx.play('bell_ding');
      }, 150);
    }
  } else if (name === 'ghost') {
    scene.commandManager({ type: 'ghost', action: 'ghost', bark: managerBark('ghost') });
    renderGhostCounter();
    $('counterModal').hidden = false;
    if (!modalQueue.length && $('modal').hidden) {
      const banterHit = pickGhostBanter(ghostBanterCfg, state);
      if (banterHit) queueGhostBanterModal(banterHit);
    }
  } else if (name === 'showroom') {
    renderShowroom();
    $('showroomModal').hidden = false;
  } else if (name === 'ledger') {
    renderLedger();
    $('ledgerModal').hidden = false;
  } else if (name === 'office') {
    renderManagerRoom(false, true, true);
    $('officeModal').hidden = false;
    showOnceHint('first_office_open');
  } else if (name === 'wardrobe') {
    renderWardrobe();
    $('wardrobeModal').hidden = false;
  } else if (name === 'settings') {
    renderSettings();
    $('settingsModal').hidden = false;
  }
  pageFlip.flipIn(overlayCardEl(name), { tier, dir });
  syncBgmMode();
  fireGuideEvent(`overlay:${name}`);
  scheduleRenderGuide();
}

// ---- 4G. Full Settings Book Modal & Hands-On Spotlight Tutorial ----
function renderSettings() {
  const soundOn = !sfx.isMuted();
  const muteBtn = $('setMuteToggle');
  muteBtn.setAttribute('aria-checked', String(soundOn));
  muteBtn.textContent = soundOn ? 'เปิด' : 'ปิด';

  const volPct = Math.round((sfx.getVolume?.() ?? 1) * 100);
  $('setVolumeRange').value = String(volPct);
  $('setVolumeVal').textContent = `${volPct}%`;

  const ambOn = Boolean(sfx.isAmbientEnabled?.() ?? true);
  const ambBtn = $('setAmbientToggle');
  ambBtn.setAttribute('aria-checked', String(ambOn));
  ambBtn.textContent = ambOn ? 'เปิด' : 'ปิด';

  const bgmOn = Boolean(sfx.isBgmEnabled?.() ?? true);
  const bgmBtn = $('setBgmToggle');
  if (bgmBtn) {
    bgmBtn.setAttribute('aria-checked', String(bgmOn));
    bgmBtn.textContent = bgmOn ? 'เปิด' : 'ปิด';
  }

  const rmBtn = $('setReduceMotionToggle');
  rmBtn.setAttribute('aria-checked', String(reduceMotionEnabled));
  rmBtn.textContent = reduceMotionEnabled ? 'เปิด' : 'ปิด';

  for (const b of $('setGfx').children) b.setAttribute('aria-checked', String(b.dataset.gfx === quality.mode));

  const cycle = state.meta?.cycle ?? 0;
  const ngLabel = cycle > 0 ? ` · รอบ NG+${cycle}` : '';
  $('setSaveSummary').textContent = `เซฟปัจจุบัน: คืนที่ ${state.night + 1} · ส่งส่วยแล้ว ${state.seals}/${cfg.seals.length} งวด${ngLabel}`;
  $('setResetConfirmBox').hidden = true;
  $('setResetCloudNote').hidden = !cloud.get().savedAt;
  renderCloud();
}

// ---- 4H. Cloud Save & Coffee pages (sit above Settings, the contract sheet and the building) ----
let cloudPanel = null;
let askedCloud = ''; // version of the cloud save the player was already asked about

function renderCloud() {
  const info = cloud.get();
  $('setCloudGroup').hidden = info.phase === 'off';
  $('creatorCloudBtn').hidden = info.phase === 'off' || !creatorIsOnboarding;
  $('setCloudStatus').textContent = cloudStatusText(info);
  cloudPanel?.update();
}

// The save goes in first, then the page starts again from it, exactly like opening the game.
function takeCloudSave(next) {
  if (!storage.save(next)) return false;
  markIntroSeen(window.localStorage);
  setTimeout(() => location.reload(), 0);
  return true;
}

function openCloudPage() {
  if (!cloudPanel) {
    cloudPanel = createCloudPanel({ cloud, getState: () => state, hasSave: () => isRealSave(state), onTake: takeCloudSave });
    $('cloudBody').append(cloudPanel.el);
  }
  askedCloud = cloud.get().cloud?.updatedAt ?? askedCloud;
  cloudPanel.update();
  $('cloudModal').hidden = false;
  playCue('paper_flip', '');
}

/** Asks once when two saves differ, and only when nothing else covers the building or the contract sheet. */
function askAboutCloud() {
  const info = cloud.get();
  if (info.phase !== 'conflict' || info.busy || askedCloud === info.cloud.updatedAt) return;
  const free = activeOverlay === null || (activeOverlay === 'creator' && creatorIsOnboarding);
  if (!free || guideState.active || !$('modal').hidden || !$('introModal').hidden || !$('cloudModal').hidden || !$('supportModal').hidden) return;
  openCloudPage();
}

let guideSyncTimer = null;
function scheduleRenderGuide() {
  renderGuide();
  if (!guideState.active) return;
  requestAnimationFrame(() => renderGuide());
  if (guideSyncTimer) clearTimeout(guideSyncTimer);
  guideSyncTimer = setTimeout(() => {
    guideSyncTimer = null;
    renderGuide();
  }, 240);
}

function fireGuideEvent(eventName) {
  if (!guideState.active) return;
  const next = onGuideEvent(guideState, eventName, {
    queueLength: state.counterQueue?.length ?? 0,
  });
  if (next === guideState) return;
  guideState = next;
  if (guideState.completed) {
    markGuideDone(window.localStorage);
    showDevil(guideCfg.completeToast ?? 'เก่งมาก! ตอนนี้เจ้าคุมโรงแรมเองได้แล้ว ลุยส่งส่วยเจ้าหนี้เลย!');
  }
  scheduleRenderGuide();
}

function positionScrim(top, left, right, bottom, vw, vh) {
  const sTop = $('guideScrimTop').style;
  const sBot = $('guideScrimBottom').style;
  const sLeft = $('guideScrimLeft').style;
  const sRight = $('guideScrimRight').style;
  sTop.top = '0px'; sTop.left = '0px'; sTop.width = `${vw}px`; sTop.height = `${Math.max(0, top)}px`;
  sBot.top = `${Math.min(vh, bottom)}px`; sBot.left = '0px'; sBot.width = `${vw}px`; sBot.height = `${Math.max(0, vh - bottom)}px`;
  sLeft.top = `${Math.max(0, top)}px`; sLeft.left = '0px'; sLeft.width = `${Math.max(0, left)}px`; sLeft.height = `${Math.max(0, bottom - top)}px`;
  sRight.top = `${Math.max(0, top)}px`; sRight.left = `${Math.min(vw, right)}px`; sRight.width = `${Math.max(0, vw - right)}px`; sRight.height = `${Math.max(0, bottom - top)}px`;
}

function renderGuide() {
  const layer = $('guideLayer');
  if (!layer) return;
  const step = currentGuideStep(guideState);
  const blocked = !$('modal').hidden || !$('creatorModal').hidden || activeOverlay === 'settings' || counterBusy;
  if (!step || blocked) {
    layer.hidden = true;
    return;
  }

  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const total = guideState.steps.length;
  $('guideStepBadge').textContent = `${guideCfg.title ?? 'บทฝึกมือใหม่'} ${guideState.index + 1}/${total}`;
  $('guideTitle').textContent = step.title;
  $('guideBody').textContent = step.body;

  const targetEl = document.querySelector(step.selector);
  const rect = targetEl ? targetEl.getBoundingClientRect() : null;
  const hasRect = rect && rect.width > 4 && rect.height > 4 && rect.bottom > 0 && rect.top < vh;

  const ring = $('guideRing');
  const ptr = $('guidePointer');
  const bubble = $('guideBubble');
  const fallbackRow = $('guideFallbackRow');

  if (hasRect) {
    const pad = 4;
    const top = Math.max(0, rect.top - pad);
    const left = Math.max(0, rect.left - pad);
    const right = Math.min(vw, rect.right + pad);
    const bottom = Math.min(vh, rect.bottom + pad);
    const cx = (left + right) / 2;
    const cy = (top + bottom) / 2;

    positionScrim(top, left, right, bottom, vw, vh);
    ring.hidden = false;
    ring.style.top = `${top}px`;
    ring.style.left = `${left}px`;
    ring.style.width = `${Math.max(0, right - left)}px`;
    ring.style.height = `${Math.max(0, bottom - top)}px`;

    const lowerHalf = cy > vh * 0.5;
    ptr.hidden = false;
    ptr.classList.toggle('is-up', !lowerHalf);
    ptr.style.left = `${Math.max(12, Math.min(vw - 46, cx - 17))}px`;
    if (lowerHalf) {
      ptr.style.top = `${Math.max(8, top - 38)}px`;
      bubble.style.top = 'auto';
      bubble.style.bottom = `${Math.min(vh - 180, Math.max(12, vh - top + 44))}px`;
    } else {
      ptr.style.top = `${Math.min(vh - 42, bottom + 6)}px`;
      bubble.style.bottom = 'auto';
      bubble.style.top = `${Math.min(vh - 180, Math.max(12, bottom + 46))}px`;
    }
    fallbackRow.hidden = true;
  } else {
    positionScrim(vh, 0, 0, vh, vw, vh);
    ring.hidden = true;
    ptr.hidden = true;
    bubble.style.top = `${Math.round(vh * 0.34)}px`;
    bubble.style.bottom = 'auto';
    fallbackRow.hidden = false;
  }

  layer.hidden = false;
}

window.addEventListener('resize', () => { if (guideState.active) renderGuide(); });

// ---- 4D. Phase B: Player Manager Creator (390px Paper-Cut v2) ----
function optLabel(cat, opt) {
  return managerTxt.options?.[cat]?.[opt.id]?.label ?? opt.label;
}

function drawManagerMiniCanvas(spec, action = 'counter', mood = 'calm') {
  const c = document.createElement('canvas');
  c.width = 48;
  c.height = 52;
  const g = c.getContext('2d');
  g.drawImage(managerBody(spec, action).canvas, 5, 16, 38, 38);
  g.drawImage(managerHead(spec, mood).canvas, 5, 0, 38, 38);
  return c;
}

function renderCreatorPanel() {
  const panel = $('creatorPanel');
  const labels = managerTxt.ui?.labels ?? {};
  const makeChips = (cat) => `
    <div class="creator-chip-grid">
      ${MANAGER_OPTIONS[cat].map((opt) =>
        `<button class="creator-chip ${creatorDraft[cat] === opt.id ? 'is-active' : ''}" data-av-key="${cat}" data-av-val="${opt.id}" type="button">${optLabel(cat, opt)}</button>`
      ).join('')}
    </div>`;
  const makeSwatches = (cat) => `
    <div class="creator-swatch-row">
      ${MANAGER_OPTIONS[cat].map((c) =>
        `<button class="creator-swatch ${creatorDraft[cat] === c.id ? 'is-active' : ''}" data-av-key="${cat}" data-av-val="${c.id}" type="button" style="background:${c.color}" title="${optLabel(cat, c)}" aria-label="${optLabel(cat, c)}"></button>`
      ).join('')}
    </div>`;

  if (creatorTab === 'hair') {
    panel.innerHTML = `
      <p class="creator-section-label">${labels.hair ?? 'ทรงผม'}</p>
      ${makeChips('hair')}
      <p class="creator-section-label">${labels.hairColor ?? 'สีผม'}</p>
      ${makeSwatches('hairColor')}
    `;
  } else if (creatorTab === 'outfit') {
    panel.innerHTML = `
      <p class="creator-section-label">${labels.outfit ?? 'ชุดผู้จัดการ'}</p>
      ${makeChips('outfit')}
      <p class="creator-section-label">${labels.outfitColor ?? 'สีชุด'}</p>
      ${makeSwatches('outfitColor')}
    `;
  } else if (creatorTab === 'accessory') {
    panel.innerHTML = `
      <p class="creator-section-label">${labels.accessory ?? 'พร็อพเสริม'}</p>
      ${makeChips('accessory')}
    `;
  } else {
    panel.innerHTML = `
      <p class="creator-section-label">${labels.skin ?? 'สีผิว'}</p>
      ${makeSwatches('skin')}
    `;
  }
}

function renderCreator() {
  const ui = managerTxt.ui ?? {};
  const action = MANAGER_ACTIONS[creatorPreviewActionIdx % MANAGER_ACTIONS.length];
  const mood = action === 'counter' ? 'happy' : 'calm';

  const creatorBg = $('creatorBg');
  if (creatorBg && !creatorBg.src) creatorBg.src = creatorBackdropUrl();
  $('creatorPortrait').src = managerPortraitUrl(creatorDraft, mood);
  const miniBox = $('creatorMiniBox');
  miniBox.innerHTML = '';
  miniBox.appendChild(drawManagerMiniCanvas(creatorDraft, action, mood));
  $('creatorMiniAction').textContent = ui.previewActions?.[action] ?? action;

  $('creatorName').value = creatorDraft.name ?? DEFAULT_PLAYER_AVATAR.name;
  $('creatorName').placeholder = ui.namePlaceholder ?? 'ใส่ชื่อผู้จัดการ';
  $('creatorTitle').textContent = creatorIsOnboarding ? (ui.onboardingTitle ?? 'ใบเซ็นสัญญาผู้จัดการ') : (ui.editTitle ?? 'แต่งตัวผู้จัดการ');
  $('creatorSaveBtn').textContent = creatorIsOnboarding ? (ui.onboardingSubmit ?? 'เซ็นสัญญา & เปิดโรงแรม') : (ui.editSubmit ?? 'บันทึกชุดผู้จัดการ');
  $('creatorRandBtn').textContent = ui.randomButton ?? 'สุ่มลุค';
  $('closeCreator').hidden = creatorIsOnboarding;
  $('creatorCloudBtn').hidden = !creatorIsOnboarding || cloud.get().phase === 'off';
  $('creatorQuote').textContent = `“${creatorQuoteText}”`;

  for (const btn of document.querySelectorAll('[data-av-gender]')) {
    btn.classList.toggle('is-active', btn.dataset.avGender === creatorDraft.gender);
  }
  for (const btn of document.querySelectorAll('[data-creator-tab]')) {
    btn.classList.toggle('is-active', btn.dataset.creatorTab === creatorTab);
  }
  renderCreatorPanel();
}

function openCreator(onboarding = false) {
  closeOverlays(false);
  creatorIsOnboarding = onboarding;
  creatorTab = 'hair';
  creatorDraft = { ...(state.playerAvatar ?? DEFAULT_PLAYER_AVATAR) };
  creatorQuoteText = pickArr(
    onboarding ? managerTxt.creatorQuotes?.onboarding : managerTxt.creatorQuotes?.edit,
    'เซ็นชื่อแล้วแต่งตัวให้พร้อม เดี๋ยวแขกก็มาเคาะประตูแล้ว!',
  );
  activeOverlay = 'creator';
  renderCreator();
  $('creatorModal').hidden = false;
  pageFlip.flipIn(overlayCardEl('creator'), { tier: 'full', dir: 'forward' });
}

// ---- 4A. Guest Counter & Holiday Group Check-in ----
function pickGuestDialog(entry) {
  const tier = entry.guestTier ?? roomGuestTier(cfg, state, entry.roomIndex);
  const phobia = cfg.guests[tier]?.phobia ?? 'dark';
  if (entry.kind === 'holiday' && guestDialogs.holiday?.length) {
    return guestDialogs.holiday[(state.night + entry.roomIndex) % guestDialogs.holiday.length];
  }
  const arcStep = getGuestArcStep(guestArcsCfg, state, entry);
  if (arcStep?.stepDef) {
    return { ...arcStep.stepDef, _arcStep: arcStep };
  }
  const pool = guestDialogs.regular ?? [];
  const exact = pool.filter((d) => d.guestTier === tier && d.phobia === phobia);
  const byTier = exact.length ? exact : pool.filter((d) => d.guestTier === tier);
  const list = byTier.length ? byTier : pool;
  if (list.length) return list[(state.night + entry.roomIndex) % list.length];
  return {
    guestTier: tier,
    phobia,
    mood: 'nervous',
    speakerName: 'แขกเข้าพัก',
    text: 'ขอห้องพักคืนนี้ครับ มีห้องว่างไหม?',
    choices: [
      { label: 'จัดห้องมาตรฐาน', hint: '+ค่าห้อง 10%', tone: 'money', reply: 'ขอบคุณครับ', replyMood: 'happy', effect: { rateMult: 1.1, stayNights: 3 }, juice: { sfx: 'bell_ding' } },
      { label: 'ส่งเข้าห้องหลอน', hint: '+ความกลัว 25%', tone: 'fear', reply: 'เอ๊ะ ทำไมเย็นยะเยือก...', replyMood: 'shock', effect: { fearMult: 1.25, stayNights: 2 }, juice: { sfx: 'paper_flip' } },
    ],
  };
}

function checkedInRoomIndices(entry, choice, roomCount) {
  const fillCount = Math.max(1, Math.min(4, Math.round(choice?.effect?.fillRooms ?? 1)));
  const total = Math.max(1, roomCount);
  return Array.from({ length: fillCount }, (_, k) => (entry.roomIndex + k) % total);
}

function renderGuestCounter() {
  const q = state.counterQueue ?? [];
  const ev = activeEventDef(eventsCfg, state);
  const urls = counterSceneUrls('guest', ev ? 'holiday' : null);
  $('cTop').dataset.mode = 'guest';
  $('cIcon').src = 'assets/ui/hotel.svg';
  $('cBg').src = urls.bg;
  $('cFg').src = urls.fg;
  $('cGhostTabs').hidden = true;
  $('cGhostControls').hidden = true;
  $('cPassive').hidden = true;
  $('cDressBtn').hidden = true;
  $('cQuickBtn').hidden = q.length === 0;

  if (!q.length) {
    $('cTitle').textContent = 'เคาน์เตอร์ว่าง · เช็กอินครบแล้ว';
    $('cPortrait').src = guestPortraitUrl('guest_normal', state.night % GUEST_VARIANTS, 'happy');
    $('cName').textContent = 'ล็อบบี้ชั้น G';
    $('cChip').textContent = 'ห้องพร้อมคืนนี้';
    $('cChip').dataset.trait = '';
    $('cGuestMeta').hidden = true;
    $('cSpeech').textContent = 'รับแขกครบทุกคิวแล้ว คืนนี้รอดูผีออกหลอกและเก็บเงินได้เลย!';
    $('cChoices').innerHTML = `<button class="counter-choice is-rest" data-close-counter="1" type="button"><span><strong>กลับไปดูตึกโรงแรม</strong><small>แขกทั้งหมดเข้าห้องแล้ว</small></span></button>`;
    return;
  }

  const entry = q[0];
  const dlg = pickGuestDialog(entry);
  const tier = entry.guestTier ?? roomGuestTier(cfg, state, entry.roomIndex);
  const variant = Number.isInteger(entry.variant) ? entry.variant : ((entry.roomIndex + state.night) % GUEST_VARIANTS);
  const phobia = cfg.guests[tier]?.phobia ?? dlg.phobia ?? 'dark';
  const quirkDef = getQuirkDef(cfg.guestQuirks, entry.quirk);
  const reqLabel = entry.isRegular && entry.request ? formatRequestLabel(entry.request) : '';

  $('cTitle').textContent = entry.kind === 'holiday'
    ? `หยุดยาวกรุ๊ปทัวร์ · คิว 1/${q.length}`
    : (entry.isRegular ? `แขกขาประจำกลับมา · คิว 1/${q.length}` : `เคาน์เตอร์เช็กอิน · คิว 1/${q.length}`);
  $('cPortrait').src = guestPortraitUrl(tier, variant, dlg.mood ?? 'nervous');
  $('cName').textContent = dlg.speakerName ?? 'แขกเข้าพัก';
  $('cChip').textContent = entry.kind === 'holiday' ? 'เหมาหลายห้อง' : (TRAIT_LABEL[phobia] ?? 'แขกใหม่');
  $('cChip').dataset.trait = phobia;

  const metaParts = [];
  if (dlg._arcStep) {
    metaParts.push(`<span class="arc-step-pill${dlg._arcStep.isFinale ? ' is-finale' : ''}">${dlg._arcStep.stepBadge}</span>`);
  }
  if (quirkDef) {
    metaParts.push(`<div class="counter-meta-pill"><b>นิสัย: ${quirkDef.label}</b><span>${quirkDef.shortHint}</span></div>`);
  }
  if (entry.isRegular && reqLabel) {
    metaParts.push(`<div class="counter-meta-pill is-regular"><b>ขาประจำ #${entry.visits ?? 2}</b><span>${reqLabel} (+25% เงิน/+15% กลัว)</span></div>`);
  }
  $('cGuestMeta').innerHTML = metaParts.join('');
  $('cGuestMeta').hidden = metaParts.length === 0;
  $('cSpeech').textContent = `“${dlg.text}”`;

  $('cChoices').innerHTML = (dlg.choices ?? []).map((ch, idx) => `
    <button class="counter-choice is-${ch.tone ?? 'money'}" data-guest-choice="${idx}" type="button">
      <span><strong>${ch.label}</strong><small>${ch.hint ?? ''}</small></span>
    </button>
  `).join('');
  $('cChoices')._current = { entry, dlg, tier, variant };
}

// ---- 4A-2. Ghost Chat Desk (Reusing Counter Card!) ----
let ghostChatSpin = 0;
function pickGhostDialog(g) {
  const ev = activeEventDef(eventsCfg, state);
  const trigger = g.resting ? 'resting' : (g.stamina < cfg.stamina.tiredAt ? 'tired' : (ev ? 'holiday' : 'normal'));
  const pool = ghostDialogs.chats ?? [];
  const exactPool = pool.filter((c) => c.ghostType === g.type && c.trigger === trigger);
  const byTypePool = exactPool.length ? exactPool : pool.filter((c) => c.ghostType === g.type);
  if (byTypePool.length) {
    const uidNum = parseInt(String(g.uid ?? '').replace(/\D+/g, ''), 10) || 0;
    const idx = (Math.max(0, (state.night | 0) - 1) + uidNum + ghostChatSpin) % byTypePool.length;
    return byTypePool[idx];
  }
  return {
    mood: g.resting ? 'happy' : 'sassy',
    speakerName: NAMES[g.type] ?? 'ทีมผี',
    text: 'คืนนี้จะให้ไปหลอกชั้นไหน หรือพักเอาแรงดีครับ?',
    choices: [
      { label: g.resting ? 'ปลุกมาทำงาน' : 'ให้พักคืนนี้', hint: g.resting ? 'พร้อมออกหลอก' : 'ฟื้นความอึด +55%', tone: 'rest', reply: 'รับทราบ!', replyMood: 'happy', effect: { action: g.resting ? 'wake' : 'rest' }, juice: { sfx: g.resting ? 'ghost_wake' : 'ghost_rest' } },
      { label: 'ย้ายชั้นประจำ', hint: 'สลับชั้นออกหลอก', tone: 'money', reply: 'เดี๋ยวลอยไปชั้นนั้นเลย', replyMood: 'sassy', effect: { action: 'cycle_floor' }, juice: { sfx: 'paper_flip' } },
    ],
  };
}

// The strips are rebuilt on each render: bring the selected pill back into view once layout exists.
function centerPressed(strip) {
  requestAnimationFrame(() => {
    const pill = strip?.querySelector('[aria-pressed="true"]');
    if (pill) strip.scrollLeft += pill.getBoundingClientRect().left - strip.getBoundingClientRect().left - (strip.clientWidth - pill.offsetWidth) / 2;
  });
}
function renderGhostCounter() {
  const roster = state.ghostRoster;
  selectedGhostIdx = Math.max(0, Math.min(roster.length - 1, selectedGhostIdx));
  const g = roster[selectedGhostIdx];
  const urls = counterSceneUrls('ghost');
  $('cTop').dataset.mode = 'ghost';
  $('cIcon').src = 'assets/ui/ghost.svg';
  $('cBg').src = urls.bg;
  $('cFg').src = urls.fg;
  $('cQuickBtn').hidden = true;
  $('cGuestMeta').hidden = true;

  // Ghost selector pills
  $('cGhostTabs').hidden = false;
  $('cGhostTabs').innerHTML = roster.map((m, i) =>
    `<button class="sr-theme-pill" data-ghost-idx="${i}" type="button" aria-pressed="${i === selectedGhostIdx}">${NAMES[m.type]} #${i + 1}${m.resting ? ' (พัก)' : ''}</button>`
  ).join('');

  // 1-tap Floor Assignment + Rest/Wake controls
  const openSet = unlocked(cfg, state);
  const openFloors = [0, 1, 2, 3, 4].filter((fl) => fl === 0 || openSet.has(cfg.rooms.floorUnlocks[fl - 1]));
  const floorBtns = [
    `<button class="ghost-floor-pill" data-ghost-floor="-1" type="button" aria-pressed="${g.floor === -1}">ทุกชั้น</button>`,
    ...openFloors.map((fl) => `<button class="ghost-floor-pill" data-ghost-floor="${fl}" type="button" aria-pressed="${g.floor === fl}">${FLOOR_NAMES[fl] ?? `ชั้น ${fl + 1}`}</button>`),
  ].join('');
  $('cGhostControls').hidden = false;
  $('cGhostControls').innerHTML = `
    <div class="ghost-floor-strip" role="group" aria-label="เลือกชั้นประจำการ">${floorBtns}</div>
    <button class="ghost-rest-btn ${g.resting ? 'is-resting' : ''}" data-ghost-rest="1" type="button">${g.resting ? 'ปลุกลุย' : 'ให้พัก'}</button>
  `;

  const gv = ghostLook(g, selectedGhostIdx);
  const dlg = pickGhostDialog(g);
  const floorText = g.floor >= 0 ? (FLOOR_NAMES[g.floor] ?? `ชั้น ${g.floor + 1}`) : 'ทุกชั้นอัตโนมัติ';
  const passive = ghostPassive(cfg, g.type);
  const soloResting = roster.length === 1 && g.resting;

  $('cTitle').textContent = `โต๊ะคุยผี · Lv.${g.level} · แรง ${g.stamina}%`;
  $('cPortrait').src = dressedPortraitUrl(g.type, gv, dlg.mood ?? 'sassy', g.gear);
  const fresh = cfg.ghostGear.items.filter((it) => !isGearOwned(state, it.id) && isGearUnlocked(cfg, state, it.id) && state.wallet[it.currency] >= it.cost).length;
  $('cDressBtn').hidden = !cfg.ghostGear.items.length;
  $('cDressLabel').textContent = wdText('openBtn');
  $('cDressBadge').hidden = !fresh;
  $('cDressBadge').textContent = fresh;
  $('cName').textContent = `${dlg.speakerName ?? NAMES[g.type]} #${selectedGhostIdx + 1}`;
  $('cChip').textContent = `${GHOST_TRAIT_LABEL[g.trait] ?? g.trait} · ${floorText}`;
  $('cChip').dataset.trait = g.trait;
  if (soloResting) {
    $('cPassive').hidden = false;
    $('cPassive').className = 'ghost-passive-pill is-warn';
    $('cPassive').innerHTML = `<b>ผีพักอยู่ตัวเดียว:</b> คืนนี้จะไม่มีใครหลอกแขก กด “ปลุกลุย” หรือเปิดครบ 3 ห้องเพื่อจ้าง${NAMES.ghost_cat}`;
  } else if (passive) {
    $('cPassive').hidden = false;
    $('cPassive').className = 'ghost-passive-pill';
    $('cPassive').innerHTML = `<b>สกิลติดตัว · ${passive.name}:</b> ${passive.desc}${passive.collectFearPct ? `<br><b>คืนนี้ทวง:</b> ${laggingSide(cfg, state) === 'fear' ? 'ความกลัว' : 'เงิน'}` : ''}${GHOST_GEAR_SLOTS.filter((s) => g.gear?.[s]).map((s) => `<br><b>${gearLabel(g.gear[s])}:</b> ${gearSkill(g.gear[s])}`).join('')}`;
  } else {
    $('cPassive').hidden = true;
  }
  $('cSpeech').textContent = `“${dlg.text}”`;

  const lvItem = shop(cfg, state).find((i) => i.type === 'level' && i.uid === g.uid);
  $('cChoices').innerHTML = (dlg.choices ?? []).map((ch, idx) => {
    const isTrain = ch.effect?.action === 'train';
    const cantTrain = isTrain && (!lvItem || state.wallet.fear < lvItem.cost);
    const hint = isTrain && lvItem ? `ใช้ความกลัว ${fmt(lvItem.cost)}` : (ch.hint ?? '');
    return `
      <button class="counter-choice is-${ch.tone ?? 'fear'}" data-ghost-choice="${idx}" type="button" ${cantTrain ? 'disabled' : ''}>
        <span><strong>${ch.label}</strong><small>${hint}</small></span>
      </button>
    `;
  }).join('');
  $('cChoices')._current = { g, gv, dlg };
  centerPressed($('cGhostTabs'));
  centerPressed($('cGhostControls').querySelector('.ghost-floor-strip'));
}

// ---- 4A-3. Ghost Wardrobe: 2 slots, unlock by mission, buy once, one wearer at a time ----
let wdSlot = 'head';
let wdPick = null; // piece being looked at; null = what the ghost wears
let wdQuipText = '';

const WD_TEXT = { openBtn: 'แต่งตัว', title: 'ตู้เสื้อผ้าผี', close: 'กลับ', onBuilding: 'บนตึก', empty: 'ว่าง', worn: 'ใส่อยู่', owned: 'มีแล้ว', free: 'ฟรี', pickTitle: 'ยังไม่ได้เลือก', pickText: 'แตะของด้านบนเพื่อลองใส่', tryTag: 'กำลังลอง', wornTag: 'ชุดที่ใส่อยู่', claimBtn: 'รับฟรีแล้วใส่เลย', buyBtn: 'ซื้อแล้วใส่ {cost}', shortBtn: 'ขาดอีก {n}', wearBtn: 'ใส่ชิ้นนี้', moveBtn: 'ย้ายมาใส่ (จาก{name})', removeBtn: 'ถอดออก', lockedBtn: 'ทำภารกิจให้ครบก่อน', look: 'สีที่ {n}', unlockToast: 'ปลดล็อกของแต่งผี: {name}! แตะเพื่อไปลอง', unlockToastMany: 'ปลดล็อกของแต่งผี {n} ชิ้น! แตะเพื่อไปลอง' };
const fill = (tpl, vars = {}) => Object.entries(vars).reduce((t, [k, v]) => t.replaceAll(`{${k}}`, String(v)), tpl);
function wdText(key, vars) { return fill(gearTxt.ui?.[key] ?? WD_TEXT[key] ?? key, vars); }
function gearLabel(id) { return gearTxt.items?.[id]?.label ?? id; }
// Skill lines come from the numbers in ghost_gear.json, so text and effect cannot drift apart.
function gearSkill(id) {
  return Object.entries(gearItem(cfg, id)?.effect ?? {}).map(([k, v]) =>
    fill(gearTxt.effects?.[k] ?? `${k} {n}`, { n: k.endsWith('Pct') ? Math.round(v * 100) : Math.abs(v) })).join(' · ');
}
const gearCondText = (c) => fill(gearTxt.conditions?.[c.key] ?? c.key, { n: c.req, theme: THEME_FULL[c.theme] ?? '' });
const wdGhost = () => state.ghostRoster[selectedGhostIdx] ?? state.ghostRoster[0];

function openWardrobe(pick = null) {
  selectedGhostIdx = Math.max(0, Math.min(state.ghostRoster.length - 1, selectedGhostIdx));
  wdPick = pick;
  wdQuipText = '';
  if (pick) wdSlot = gearItem(cfg, pick)?.slot ?? wdSlot;
  if (activeOverlay !== 'wardrobe') openOverlay('wardrobe');
}

const setSrc = (img, src) => { if (img.getAttribute('src') !== src) img.src = src; };

function renderWardrobe(pop = false) {
  const g = wdGhost();
  const look = ghostLook(g, selectedGhostIdx);
  const worn = g.gear ?? {};
  const pick = wdPick ?? worn[wdSlot] ?? null;
  const open = Boolean(pick) && isGearUnlocked(cfg, state, pick);
  const trying = open && worn[wdSlot] !== pick;
  const outfit = trying ? { ...worn, [wdSlot]: pick } : worn;

  $('wdTitle').textContent = wdText('title');
  $('closeWardrobe').textContent = wdText('close');
  $('wdMoney').textContent = short(state.wallet.money);
  $('wdFear').textContent = short(state.wallet.fear);
  $('wdName').textContent = `${NAMES[g.type]} #${selectedGhostIdx + 1}`;
  $('wdTag').textContent = wdText(trying ? 'tryTag' : 'wornTag');
  $('wdMiniLabel').textContent = wdText('onBuilding');
  const qEl = $('wdQuip');
  if (qEl) {
    qEl.hidden = !wdQuipText;
    qEl.textContent = wdQuipText ? `“${wdQuipText}”` : '';
  }
  setSrc($('wdBust'), dressedPortraitUrl(g.type, look, 'happy', outfit));
  setSrc($('wdMini'), dressedGhostUrl(g.type, look, outfit));
  if (pop) {
    $('wdBust').classList.remove('is-pop');
    requestAnimationFrame(() => $('wdBust').classList.add('is-pop'));
  }

  $('wdLooks').innerHTML = Array.from({ length: GHOST_LOOK_COUNT }, (_, i) =>
    `<button class="wd-look" data-wd-look="${i}" type="button" aria-pressed="${i === look}" aria-label="${wdText('look', { n: i + 1 })}"><img src="${dressedGhostUrl(g.type, i)}" alt=""></button>`).join('');

  $('wdSlots').innerHTML = GHOST_GEAR_SLOTS.map((slot) => `
    <button class="wd-slot" data-wd-slot="${slot}" type="button" aria-pressed="${slot === wdSlot}">
      ${worn[slot] ? `<img src="${gearIconUrl(worn[slot])}" alt="">` : '<i></i>'}
      <span><small>${gearTxt.ui?.slots?.[slot] ?? slot}</small><b>${worn[slot] ? gearLabel(worn[slot]) : wdText('empty')}</b></span>
    </button>`).join('');

  $('wdGrid').innerHTML = cfg.ghostGear.items.filter((it) => it.slot === wdSlot).map((it) => {
    const unlockedNow = isGearUnlocked(cfg, state, it.id);
    const conds = unlockedNow ? [] : gearConditions(state, it);
    let status;
    if (!unlockedNow) {
      const [cur, req] = conds.length === 1 ? [conds[0].cur, conds[0].req] : [conds.filter((c) => c.done).length, conds.length];
      status = `<small class="wd-st is-locked">${cur}/${req}</small>`;
    } else if (worn[wdSlot] === it.id) status = `<small class="wd-st is-worn">${wdText('worn')}</small>`;
    else if (isGearOwned(state, it.id)) status = `<small class="wd-st">${wdText('owned')}</small>`;
    else if (!it.cost) status = `<small class="wd-st is-free">${wdText('free')}</small>`;
    else status = `<small class="wd-st"><img src="assets/ui/${it.currency === 'fear' ? 'fear' : 'coin'}.svg" alt="">${short(it.cost)}</small>`;
    return `
      <button class="wd-item ${unlockedNow ? '' : 'is-locked'}" data-wd-item="${it.id}" type="button" aria-pressed="${pick === it.id}">
        <img class="wd-pic" src="${unlockedNow ? gearIconUrl(it.id) : gearSilhouetteUrl(it.id)}" alt=""><span>${gearLabel(it.id)}</span>${status}
      </button>`;
  }).join('');

  renderWardrobeDetail(g, pick, open, worn);
}

function renderWardrobeDetail(g, pick, open, worn) {
  const it = pick ? gearItem(cfg, pick) : null;
  if (!it) {
    $('wdDetail').innerHTML = `<b>${wdText('pickTitle')}</b><p>${wdText('pickText')}</p>`;
    return;
  }
  const btn = (act, label, cls = '') => `<button class="wd-go ${cls}" data-wd-act="${act}" type="button" ${act ? '' : 'disabled'}>${label}</button>`;
  const coin = `<img src="assets/ui/${it.currency === 'fear' ? 'fear' : 'coin'}.svg" alt="${it.currency === 'fear' ? 'ความกลัว' : 'เงิน'}">`;
  let action;
  if (!open) action = btn('', wdText('lockedBtn'));
  else if (worn[it.slot] === it.id) action = btn('remove', wdText('removeBtn'), 'is-soft');
  else if (isGearOwned(state, it.id)) {
    const who = gearWearer(state, it.id);
    action = btn('wear', who ? wdText('moveBtn', { name: `${NAMES[who.type]} #${state.ghostRoster.indexOf(who) + 1}` }) : wdText('wearBtn'));
  } else if (!it.cost) action = btn('buy', wdText('claimBtn'));
  else if (state.wallet[it.currency] < it.cost) action = btn('', `${coin}${wdText('shortBtn', { n: fmt(Math.ceil(it.cost - state.wallet[it.currency])) })}`);
  else action = btn('buy', `${coin}${wdText('buyBtn', { cost: fmt(it.cost) })}`);

  const tip = Object.keys(it.effect).map((k) => gearTxt.tips?.[k]).filter(Boolean)[0];
  const hint = gearTxt.items?.[it.id]?.hint;
  const body = open
    ? (tip ? `<p class="wd-tip">${tip}</p>` : '')
    : `${hint ? `<p class="wd-tip">${hint}</p>` : ''}<ul class="wd-conds">${gearConditions(state, it).map((c) =>
      `<li class="${c.done ? 'is-done' : ''}"><span>${gearCondText(c)}</span><b>${c.done ? 'ครบแล้ว' : `${c.cur}/${c.req}`}</b></li>`).join('')}</ul>`;
  $('wdDetail').innerHTML = `<b>${gearLabel(it.id)}</b><p>${gearSkill(it.id)}</p>${body}${action}`;
}

// ---- 4B. Per-Room Modular Furniture Showroom (Model 2: Buy Once, Equip Freely) ----
const srThumbCache = new Map();

function decorToLegacyLevels(decor) {
  const tierOf = (id) => cfg.roomFurniture?.items?.find((it) => it.id === id)?.tier ?? 0;
  const toLv = (t) => Math.min(6, Math.round(t * 1.2));
  return {
    bed: toLv(tierOf(decor.bed)),
    lamp: toLv(tierOf(decor.lamp)),
    comfort: toLv(Math.max(tierOf(decor.wall), tierOf(decor.window))),
    decor: toLv(Math.max(tierOf(decor.side), tierOf(decor.decor))),
  };
}

function previewUrlForRoomDecor(roomIdx, decor, themeId) {
  if (typeof roomFurnArt?.composeRoomUrl === 'function') {
    return roomFurnArt.composeRoomUrl(decor, themeId, roomIdx % 4);
  }
  return showroomRoomUrl(roomIdx % 4, decorToLegacyLevels(decor), themeId);
}

function thumbUrlForFurnItem(it, baseDecor, roomIdx, themeId) {
  if (typeof roomFurnArt?.roomFurnitureThumbUrl === 'function') {
    return roomFurnArt.roomFurnitureThumbUrl(it.id);
  }
  const key = `${it.id}:${themeId}`;
  if (srThumbCache.has(key)) return srThumbCache.get(key);
  const url = previewUrlForRoomDecor(roomIdx, { ...baseDecor, [it.slot]: it.id }, themeId);
  if (srThumbCache.size > 48) srThumbCache.clear();
  srThumbCache.set(key, url);
  return url;
}

function renderShowroom(pop = false, resetScroll = false) {
  if (selectedShowroomRoom >= state.rooms) selectedShowroomRoom = Math.max(0, state.rooms - 1);
  const roomIdx = selectedShowroomRoom;
  const decor = getRoomDecor(state, roomIdx, cfg.roomFurniture);
  const themeId = state.roomThemes?.[roomIdx] ?? 'classic';
  const bonuses = getRoomDecorBonuses(cfg.roomFurniture, state, roomIdx);
  const ownedSet = new Set(state.ownedFurniture ?? []);
  const ownedThemes = new Set(sanitizeOwnedThemes(state.ownedThemes, state.roomThemes, cfg));

  $('srTitle').textContent = `แต่งห้อง ${roomIdx + 1}`;
  $('srWallet').textContent = short(state.wallet.money);
  $('srBg').src = showroomBackdropUrl();
  const roomImg = $('srRoom');
  roomImg.src = previewUrlForRoomDecor(roomIdx, decor, themeId);
  if (pop) {
    const wrap = roomImg.parentElement;
    wrap?.classList.remove('is-pop');
    void wrap?.offsetWidth;
    wrap?.classList.add('is-pop');
  }

  // Room chips (Room 1..N)
  $('srRoomTabs').innerHTML = Array.from({ length: state.rooms }, (_, i) => {
    const active = i === roomIdx;
    return `<button class="sr-room-chip ${active ? 'is-active' : ''}" data-sr-room="${i}" type="button" role="tab" aria-selected="${active}">ห้อง ${i + 1}</button>`;
  }).join('');
  $('srApplyAll').hidden = state.rooms < 2;

  // Per-room bonus readout (includes active set combos)
  $('srMoneyBonus').textContent = `+${Math.round(bonuses.ratePct * 100)}% เงิน`;
  $('srFearBonus').textContent = `+${Math.round(bonuses.fearPct * 100)}% กลัว`;

  // Set Combo progress & active badges
  const combos = getRoomSetCombos(cfg.roomFurniture, state, roomIdx).filter((c) => c.activeTier || c.count >= 2);
  const comboEl = $('srCombos');
  if (combos.length) {
    comboEl.hidden = false;
    comboEl.innerHTML = combos.map((c) => {
      const setLabel = roomFurnTxt.sets?.[c.id]?.label ?? c.id;
      const bonusParts = [];
      if (c.ratePct) bonusParts.push(`+${Math.round(c.ratePct * 100)}% เงิน`);
      if (c.fearPct) bonusParts.push(`+${Math.round(c.fearPct * 100)}% กลัว`);
      if (c.activeTier) {
        const nextNote = c.nextTier ? ` · ${c.count}/${c.nextTier.min}` : ` · ${c.count}/6`;
        return `<span class="sr-combo-pill is-active is-${c.themeColor}">★ ${setLabel} (${bonusParts.join(' ')})${nextNote}</span>`;
      }
      const need = Math.max(1, (c.nextTier?.min ?? 3) - c.count);
      return `<span class="sr-combo-pill">${setLabel} ${c.count}/${c.nextTier?.min ?? 3} (ขาด ${need})</span>`;
    }).join('');
  } else {
    comboEl.hidden = true;
    comboEl.innerHTML = '';
  }

  // Per-room theme pills (Buy once into ownedThemes, switch freely per room)
  const open = unlocked(cfg, state);
  const availThemes = Object.entries(cfg.themes).filter(([, t]) => !t.requires || open.has(t.requires));
  $('srThemes').innerHTML = availThemes.map(([id, t]) => {
    const isActive = themeId === id;
    const isOwned = ownedThemes.has(id);
    const effCost = themeCostWithDiscount(t.cost, state);
    const canAfford = (state.wallet.money ?? 0) >= effCost;
    const label = THEME_LABEL[id] ?? id;
    const discTag = !isOwned && effCost < (t.cost ?? 0) ? ` ลด!` : '';
    const text = isOwned ? label : `${label} (${short(effCost)}${discTag})`;
    const cls = `sr-theme-pill${isActive ? ' is-active' : ''}${!isOwned ? ' is-buyable' : ''}`;
    return `<button class="${cls}" data-sr-theme="${id}" type="button" aria-pressed="${isActive}" ${!isOwned && !canAfford ? 'disabled' : ''}>${text}</button>`;
  }).join('');

  // 6 slot category tabs
  const slots = cfg.roomFurniture?.slots?.length ? cfg.roomFurniture.slots : ROOM_DECOR_SLOTS;
  $('srSlotTabs').innerHTML = slots.map((slot) => {
    const label = roomFurnTxt.slots?.[slot] ?? slot;
    const active = showroomSlotTab === slot;
    return `<button class="sr-slot-tab ${active ? 'is-active' : ''}" data-sr-slot="${slot}" type="button" role="tab" aria-selected="${active}">${label}</button>`;
  }).join('');

  // 6 furniture cards in active slot
  const items = (cfg.roomFurniture?.items ?? []).filter((it) => it.slot === showroomSlotTab);
  $('srGrid').innerHTML = items.map((it) => {
    const txt = roomFurnTxt.items?.[it.id] ?? {};
    const name = txt.label ?? it.id;
    const desc = txt.desc ?? '';
    const isOwned = ownedSet.has(it.id);
    const isEquipped = decor[it.slot] === it.id;
    const progress = getRoomFurnUnlockProgress(cfg, state, it, isConditionMet);
    const isUnlocked = progress.unlocked;
    const cur = it.currency === 'fear' ? 'fear' : 'money';
    const curLabel = cur === 'fear' ? 'กลัว' : '฿';
    const canAfford = (state.wallet?.[cur] ?? 0) >= (it.cost ?? 0);

    const stats = [];
    if (it.set) {
      const setShort = roomFurnTxt.sets?.[it.set]?.short ?? it.set;
      stats.push(`<span class="sr-set-tag is-${it.set}">${setShort}</span>`);
    }
    if (it.ratePct) stats.push(`<span class="sr-stat is-money">+${Math.round(it.ratePct * 100)}% เงิน</span>`);
    if (it.fearPct) stats.push(`<span class="sr-stat is-fear">+${Math.round(it.fearPct * 100)}% กลัว</span>`);
    if (!stats.length) stats.push('<span class="sr-stat">ของเริ่มต้น</span>');

    let btnLabel = '';
    let btnCls = 'sr-item-btn';
    let disabled = false;
    if (isEquipped) {
      btnLabel = roomFurnTxt.ui?.equipped ?? 'ใส่อยู่ในห้องนี้';
      btnCls += ' is-active';
      disabled = true;
    } else if (isOwned) {
      btnLabel = roomFurnTxt.ui?.equip ?? 'จัดวางในห้องนี้';
      btnCls += ' is-equip';
    } else if (!isUnlocked) {
      btnLabel = progress.summary || txt.unlockHint || 'ล็อกอยู่';
      btnCls += ' is-locked';
      disabled = true;
    } else {
      const lack = cur === 'fear' ? 'ความกลัวไม่พอ' : 'เงินไม่พอ';
      btnLabel = canAfford ? `ซื้อ ${short(it.cost)} ${curLabel}` : `${short(it.cost)} ${curLabel} (${lack})`;
      btnCls += canAfford ? '' : ' is-unaffordable';
      disabled = !canAfford;
    }

    const cardCls = `sr-item-card${isEquipped ? ' is-equipped' : ''}${!isOwned && !isUnlocked ? ' is-locked' : ''}`;
    const thumb = thumbUrlForFurnItem(it, decor, roomIdx, themeId);
    return `
      <article class="${cardCls}">
        <div class="sr-item-top">
          <img class="sr-item-thumb" src="${thumb}" alt="${name}">
          <div class="sr-item-meta">
            <span class="sr-item-name">${name}</span>
            <div class="sr-item-stats">${stats.join('')}</div>
          </div>
        </div>
        <p class="sr-item-desc">${desc}</p>
        <button class="${btnCls}" data-sr-item="${it.id}" type="button" ${disabled ? 'disabled' : ''}>${btnLabel}</button>
      </article>`;
  }).join('');
  if (resetScroll) $('srGrid').scrollLeft = 0;
}

// ---- 4C. Contract Ledger & Building Expansion / Ghost Hiring / Collection ----
let ledgerTab = 'contract';
let codexSubTab = 'guests';

function renderLedger() {
  const goal = cfg.seals[Math.min(state.seals, cfg.seals.length - 1)];
  $('ledgerTitle').textContent = `สมุดสัญญาปีศาจ · งวด ${Math.min(state.seals + 1, 5)}/5`;
  $('tabContract').setAttribute('aria-selected', String(ledgerTab === 'contract'));
  $('tabExpand').setAttribute('aria-selected', String(ledgerTab === 'expand'));
  $('tabCollection').setAttribute('aria-selected', String(ledgerTab === 'collection'));
  $('panelContract').hidden = ledgerTab !== 'contract';
  $('panelExpand').hidden = ledgerTab !== 'expand';
  $('panelCollection').hidden = ledgerTab !== 'collection';

  if (ledgerTab === 'contract') {
    const pips = SEALS.map((name, i) => {
      const cls = i < state.seals ? 'is-done' : (i === state.seals ? 'is-now' : '');
      return `<span class="seal-pip ${cls}" title="${name}">${i + 1}</span>`;
    }).join('');
    const mp = Math.min(1, state.lifetime.money / goal.money);
    const fp = Math.min(1, state.lifetime.fear / goal.fear);
    const end = availableEnding(cfg, state);
    const endBtn = end
      ? `<button class="expand-buy" data-ending="${end}" type="button" style="width:100%;margin-top:8px">ปิดสัญญาเลย (${end === 'partners' ? 'หุ้นส่วน' : end === 'tycoon' ? 'เจ้าสัว' : 'ผู้จัดการนรก'})</button>`
      : '';
    const cycle = state.meta?.cycle ?? 0;
    const nextCycle = cycle + 1;
    const curPct = Math.round((state.meta?.perks?.moneyBonus ?? 0) * 100);
    const nextPct = Math.min(24, nextCycle * 8);
    const canNg = canStartNewGamePlus(cfg, state);
    const ngCard = `
      <div class="ngplus-card">
        <div class="ngplus-head">
          <b>${ngTxt.cardTitle ?? 'รอบใหม่ New Game+'}</b>
          <span class="ngplus-pill">${cycle > 0 ? (ngTxt.warpBadge ?? 'สกิลวาร์ปเปิดแล้ว') : (canNg ? 'พร้อมปลดล็อก' : 'ล็อกอยู่')}</span>
        </div>
        <p class="ngplus-desc">${cycle > 0
          ? (ngTxt.perkSummary ?? 'รอบปัจจุบัน NG+{cycle} · สกิลวาร์ปพร้อมใช้ · โบนัสเงิน & กลัว +{pct}%').replaceAll('{cycle}', String(cycle)).replaceAll('{pct}', String(curPct))
          : (canNg ? (ngTxt.cardUnlockedDesc ?? 'พกสมุดตัวละคร, ผู้จัดการ และปลดล็อกสกิลวาร์ปข้ามชั้นทันที') : (ngTxt.cardLockedDesc ?? 'ส่งส่วยครบ 5 งวด หรือปิดฉากจบอย่างน้อย 1 แบบ เพื่อเปิด NG+'))}</p>
        ${cycle > 0 && !canNg ? `<p class="ngplus-desc">${ngTxt.nextRoundLockedDesc ?? 'ส่งส่วยครบ 5 งวด หรือปิดฉากจบในรอบนี้ก่อน ถึงจะขึ้นรอบใหม่ได้'}</p>` : ''}
        ${canNg ? `<button class="ngplus-btn" data-start-ngplus="1" type="button">${(ngTxt.startBtn ?? 'เริ่มรอบ NG+{nextCycle}').replaceAll('{nextCycle}', String(nextCycle)).replaceAll('{pct}', String(nextPct))}</button>` : ''}
      </div>
    `;
    const sealIdx = Math.min(state.seals, 4);
    const ghostCount = (state.ghostRoster ?? []).length;
    $('panelContract').innerHTML = `
      <div class="ledger-seal-banner">
        <span class="ledger-seal-kicker">สัญญาเช่าตึกผีสิง · งวด ${Math.min(state.seals + 1, 5)}/5</span>
        <b class="ledger-seal-name">“${SEALS[sealIdx]}”</b>
      </div>
      <div class="seal-strip" aria-label="ตราประทับ 5 งวด">${pips}</div>
      <div class="ledger-goal">
        <div class="ledger-goal-head"><span><img src="assets/ui/coin.svg" alt="">ยอดเงินงวดนี้</span><b>${fmt(state.lifetime.money)} / ${fmt(goal.money)}</b></div>
        <i class="ledger-track is-money"><u style="transform:scaleX(${mp})"></u></i>
      </div>
      <div class="ledger-goal">
        <div class="ledger-goal-head"><span><img src="assets/ui/fear.svg" alt="">ความกลัวงวดนี้</span><b>${fmt(state.lifetime.fear)} / ${fmt(goal.fear)}</b></div>
        <i class="ledger-track is-fear"><u style="transform:scaleX(${fp})"></u></i>
      </div>
      <div class="ledger-stats-grid" aria-label="สรุปสถานะโรงแรม">
        <div class="ledger-stat-tile">
          <img src="assets/ui/hotel.svg" alt="">
          <b>${state.rooms} ห้อง</b>
          <span>ห้องเปิดแล้ว</span>
        </div>
        <div class="ledger-stat-tile">
          <img src="assets/ui/ghost.svg" alt="">
          <b>${ghostCount}/${maxGhostCount(cfg, state)} ตน</b>
          <span>ผีในทีม</span>
        </div>
        <div class="ledger-stat-tile">
          <img src="assets/ui/moon.svg" alt="">
          <b>คืน ${state.night + 1}</b>
          <span>เปิดบริการ</span>
        </div>
      </div>
      <div class="devil-quote-box">
        <span class="devil-nameplate">เจ้าหนี้ปีศาจ</span>
        <img src="${devilPortraitUrl()}" alt="เจ้าหนี้ปีศาจ">
        <p>งวดที่ ${Math.min(state.seals + 1, 5)} “${SEALS[sealIdx]}” — ${pick(devilTrigger(cfg, state) ?? 'idle')}</p>
      </div>
      ${endBtn}
      ${ngCard}
    `;
  } else if (ledgerTab === 'expand') {
    const items = shop(cfg, state).filter((i) => i.type === 'room' || i.type === 'theme' || i.type === 'hire');
    const walletBar = `
      <div class="expand-wallet-bar" aria-label="ยอดเงินและความกลัวปัจจุบัน">
        <span class="expand-wallet-chip is-money"><img src="assets/ui/coin.svg" alt=""><b>${fmt(state.wallet.money)}</b></span>
        <span class="expand-wallet-chip is-fear"><img src="assets/ui/fear.svg" alt=""><b>${fmt(state.wallet.fear)}</b></span>
      </div>
    `;
    const rowsHtml = items.length
      ? items.map((item) => {
          const isFear = item.currency === 'fear';
          const canBuy = state.wallet[item.currency] >= item.cost;
          const iconSrc = item.type === 'room'
            ? 'assets/ui/hotel.svg'
            : item.type === 'theme'
              ? 'assets/ui/theme.svg'
              : 'assets/ui/ghost.svg';
          const title = item.type === 'room'
            ? `เปิดห้องใหม่ (ห้องที่ ${state.rooms + 1})`
            : item.type === 'theme'
              ? `ใส่${THEME_FULL[item.id] ?? item.id} (ห้อง ${(item.roomIndex ?? 0) + 1})`
              : `จ้าง${NAMES[item.id] ?? item.id}${cfg.ghosts[item.id]?.maxOwned === 1 ? '' : 'เพิ่ม'}`;
          const sub = item.type === 'room'
            ? 'รับแขกเพิ่ม +1 ห้อง · ขยายปีกตึก'
            : item.type === 'theme'
              ? `ตรงจุดอ่อนแขก +ความกลัวและค่าห้อง`
              : (() => {
                  const p = ghostPassive(cfg, item.id);
                  return p ? `${p.name}: ${p.desc}` : 'เพิ่มผีออกหลอกพร้อมกันในตึก';
                })();
          return `
            <div class="expand-row ${canBuy ? 'is-affordable' : ''}">
              <span class="expand-icon is-${item.type}"><img src="${iconSrc}" alt=""></span>
              <div class="expand-info"><b>${title}</b><small>${sub}</small></div>
              <button class="expand-buy" data-buy-type="${item.type}" data-buy-id="${item.id ?? ''}" data-buy-room="${item.roomIndex ?? ''}" type="button" ${canBuy ? '' : 'disabled'}>
                <img src="assets/ui/${isFear ? 'fear' : 'coin'}.svg" alt=""><span>${fmt(item.cost)}</span>
              </button>
            </div>
          `;
        }).join('')
      : `<p class="counter-speech">เปิดห้อง ธีม และจ้างผีครบตามงวดปัจจุบันแล้ว ส่งส่วยงวดถัดไปเพื่อปลดล็อกชั้นเพิ่ม!</p>`;
    $('panelExpand').innerHTML = walletBar + rowsHtml;
  }

  if (ledgerTab === 'collection') {
    const seenG = new Set(state.collection?.guests ?? []);
    const seenH = new Set(state.collection?.ghosts ?? []);
    const guestEntries = Object.entries(cfg.guests ?? {});
    const ghostEntries = Object.entries(cfg.ghosts ?? {}).filter(([id]) => isGhostHinted(cfg, state, id));
    const uiTxt = codex.ui ?? {};

    const renderCard = (kind, id, def) => {
      const unlockedNow = kind === 'guest' ? isGuestUnlocked(cfg, state, id) : isGhostUnlocked(cfg, state, id);
      const seen = kind === 'guest' ? seenG.has(id) : seenH.has(id);
      const meta = (kind === 'guest' ? codex.guests?.[id] : codex.ghosts?.[id]) ?? {};
      const isLocked = !seen && !unlockedNow;
      const imgUrl = isLocked
        ? (kind === 'guest' ? guestSilhouetteUrl(id, 0) : ghostSilhouetteUrl(id, 0))
        : (kind === 'guest' ? guestPortraitUrl(id, 0, 'calm') : (() => {
            const mate = state.ghostRoster.find((g) => g.type === id && (g.gear?.head || g.gear?.charm)) ?? state.ghostRoster.find((g) => g.type === id);
            return dressedPortraitUrl(id, mate ? ghostLook(mate) : 0, 'sassy', mate?.gear);
          })());
      const stamp = isLocked
        ? ''
        : `<span class="codex-stamp">${seen ? 'พบแล้ว' : (uiTxt.unlockedBadge ?? 'ปลดล็อกแล้ว')}</span>`;
      const mystery = isLocked ? `<span class="codex-mystery-badge">${uiTxt.lockedName ?? '???'}</span>` : '';
      const name = isLocked ? (uiTxt.lockedName ?? '???') : (meta.name ?? def.label ?? NAMES[id] ?? id);
      const tag = isLocked
        ? (uiTxt.lockedBadge ?? 'ยังไม่ปลดล็อก')
        : (kind === 'guest'
          ? (TRAIT_LABEL[def.phobia] ?? meta.tagline ?? 'แขกเข้าพัก')
          : `พลัง ${def.power} · เป้า ${def.targets}`);
      const hint = isLocked
        ? (meta.silhouetteHint ?? def.unlockHint ?? 'เล่นต่อเพื่อปลดล็อก')
        : (seen
          ? (meta.bio ?? meta.tagline ?? '')
          : (kind === 'guest' ? 'ปลดแล้ว! รอมาเยือนหน้าเคาน์เตอร์' : 'ปลดแล้ว! จ้างได้ในแท็บขยายตึก'));

      return `
        <article class="codex-card ${isLocked ? 'is-locked' : ''}">
          ${stamp}
          <div class="codex-portrait-frame">
            <img src="${imgUrl}" alt="">
            ${mystery}
          </div>
          <h4 class="codex-name">${name}</h4>
          <span class="codex-tag">${tag}</span>
          ${kind === 'ghost' && !isLocked && def.passive ? `<p class="codex-skill"><b>${def.passive.name}</b> ${def.passive.desc}</p>` : ''}
          <p class="codex-hint">${hint}</p>
        </article>
      `;
    };

    const isGuests = codexSubTab === 'guests';
    const activeList = isGuests ? guestEntries : ghostEntries;
    const totalSeen = seenG.size + seenH.size;
    const totalAll = guestEntries.length + ghostEntries.length;

    $('panelCollection').innerHTML = `
      <div class="codex-head">
        <h3 class="codex-title">${uiTxt.title ?? 'สมุดทะเบียนแขก & ทำเนียบผี'}</h3>
        <span class="codex-count-pill">${totalSeen}/${totalAll}</span>
      </div>
      <div class="codex-tabs" role="tablist">
        <button class="codex-tab ${isGuests ? 'is-active' : ''}" data-codex-tab="guests" type="button" aria-pressed="${isGuests}">
          ${uiTxt.tabGuests ?? 'ทะเบียนแขก'} (${seenG.size}/${guestEntries.length})
        </button>
        <button class="codex-tab ${!isGuests ? 'is-active' : ''}" data-codex-tab="ghosts" type="button" aria-pressed="${!isGuests}">
          ${uiTxt.tabGhosts ?? 'ทำเนียบผี'} (${seenH.size}/${ghostEntries.length})
        </button>
      </div>
      <div class="codex-grid">
        ${activeList.map(([id, def]) => renderCard(isGuests ? 'guest' : 'ghost', id, def)).join('')}
      </div>
    `;
  }
}

// ---- Story / Devil / Seal / Ending / Nightly Summary / Devil Deal Book Page Queue ----
function queueModal(title, lines, btn, onDone) {
  modalQueue.push({ kind: 'story', title, lines, btn, onDone });
  if ($('modal').hidden) nextModal();
}

function queueNightSummaryModal(summary) {
  // Replace any older unshown nightly summary so idle tabs never stack duplicates.
  const idx = modalQueue.findIndex((m) => m.kind === 'night_summary');
  const entry = { kind: 'night_summary', ...summary };
  if (idx >= 0) modalQueue[idx] = entry;
  else modalQueue.push(entry);
  if ($('modal').hidden) nextModal();
}

function queueDevilDealModal(deal) {
  if (!deal || modalQueue.some((m) => m.kind === 'devil_deal')) return;
  modalQueue.push({ kind: 'devil_deal', deal });
  if ($('modal').hidden) nextModal();
}

function queueChaosEventModal(ev) {
  if (!ev || modalQueue.some((m) => m.kind === 'chaos_event')) return;
  modalQueue.push({ kind: 'chaos_event', ev });
  if ($('modal').hidden) nextModal();
}

function queueGhostBanterModal(banterHit) {
  if (!banterHit?.banter || modalQueue.some((m) => m.kind === 'ghost_banter')) return;
  modalQueue.push({ kind: 'ghost_banter', banterHit });
  if ($('modal').hidden) nextModal();
}

function closeBookModal(modalEl, cardEl, onDone) {
  playCue('book_close', 'paper_flip');
  chaosModalOpen = false;
  if (modalQueue.length) {
    onDone?.();
    nextModal();
    return;
  }
  syncBgmMode();
  pageFlip.flipOut(modalEl, cardEl, {
    tier: 'full',
    dir: 'back',
    onDone: () => {
      onDone?.();
      if (modalQueue.length) nextModal();
      else {
        syncBgmMode();
        renderGuide();
      }
    },
  });
}

function nextModal() {
  if (!modalQueue.length) { $('modal').hidden = true; renderGuide(); return; }
  closeRoomInspect();
  const item = modalQueue.shift();
  const modalEl = $('modal');
  const cardEl = $('modalCard');
  cardEl.classList.remove('deal-high-stakes');
  renderGuide();

  if (item.kind === 'night_summary') {
    const rev = item.review;
    const starsHtml = rev
      ? Array.from({ length: 5 }, (_, i) => `<span class="${i < rev.stars ? '' : 'is-off'}">★</span>`).join('')
      : '';
    const guestLabel = rev ? (cfg.guests[rev.guestId]?.label ?? rev.guestId) : '';
    const bonusPct = rev ? Math.round((rev.bonusPct ?? 0) * 100) : 0;
    const bonusText = bonusPct > 0
      ? `โบนัสดาวโรงแรม: คืนถัดไปรายได้ +${bonusPct}%${rev.fromReviewerQuirk ? ' (นิสัยนักรีวิวตัวจริง)' : ''}`
      : '';
    const revMood = rev && rev.stars >= 4 ? 'happy' : 'nervous';
    const buffs = summarizeActiveBuffs(state);
    cardEl.innerHTML = `
      <div class="devil-book-kicker"><span>สรุปผลประจำคืน</span></div>
      <header class="devil-book-head">
        <h3>จบคืนที่ ${item.night}</h3>
      </header>
      <div class="devil-book-body">
        ${item.eventLabel ? `<div class="ns-event-pill">บรรยากาศคืนนี้: ${item.eventLabel}</div>` : ''}
        <div class="ns-stats">
          <div class="ns-stat is-money">
            <span class="ns-stat-label"><img src="assets/ui/coin.svg" alt="">รายได้คืนนี้</span>
            <b>+${fmt(item.moneyGain)} ฿</b>
          </div>
          <div class="ns-stat is-fear">
            <span class="ns-stat-label"><img src="assets/ui/fear.svg" alt="">ความกลัว</span>
            <b>+${fmt(item.fearGain)}</b>
          </div>
        </div>
        ${item.fulfilledRequests > 0 ? `<div class="ns-req-win">ทำตามคำขอขาประจำสำเร็จ ${item.fulfilledRequests} ราย (+โบนัสเงิน/กลัว)</div>` : ''}
        ${item.betPayout > 0 ? `<div class="ns-bet-win">ชนะพนันเจ้าหนี้! หลอกครบทุกห้อง รับเพิ่ม +${fmt(item.betPayout)} ฿</div>` : ''}
        ${item.completedChallenge ? `
          <div class="bounty-card is-complete">
            <div class="bounty-meta">
              <span class="bounty-tag">${lateChallengesCfg.ui?.bountyCompletedBadge ?? 'ปิดใบสั่งสำเร็จ!'}</span>
              <span class="bounty-reward-pill">${[
                item.completedChallenge.reward.moneyBonus > 0 ? `+${fmt(item.completedChallenge.reward.moneyBonus)} ฿` : '',
                item.completedChallenge.reward.fearBonus > 0 ? `+${fmt(item.completedChallenge.reward.fearBonus)} กลัว` : '',
                item.completedChallenge.reward.staminaGain > 0 ? `ฟื้นแรงผี +${item.completedChallenge.reward.staminaGain}%` : '',
              ].filter(Boolean).join(' · ') || item.completedChallenge.challenge.rewardHint || 'รับโบนัสแล้ว'}</span>
            </div>
            <p class="bounty-title">${item.completedChallenge.challenge.title}</p>
            <p class="bounty-desc">${item.completedChallenge.challenge.completeText}</p>
          </div>` : ''}
        ${item.imbalance?.active ? `
          <div class="imbalance-banner">
            <div class="imbalance-body">
              <span class="imbalance-tag">${item.imbalance.shortLabel}</span>
              <p class="imbalance-msg">${item.imbalance.hint}</p>
            </div>
          </div>` : ''}
        ${buffs.length ? `<div class="ns-buffs">${buffs.map((t) => `<span class="ns-buff-pill">${t}</span>`).join('')}</div>` : ''}
        ${rev ? `
          <article class="ns-review">
            <div class="ns-review-head">
              <img class="ns-review-avatar" src="${guestPortraitUrl(rev.guestId, rev.variant ?? 0, revMood)}" alt="${guestLabel}">
              <div class="ns-review-meta">
                <b>รีวิวจาก${guestLabel}</b>
                <span class="ns-stars" aria-label="${rev.stars} จาก 5 ดาว">${starsHtml}</span>
              </div>
            </div>
            <p class="ns-review-quote">“${rev.text}”</p>
            ${bonusText ? `<span class="ns-review-hint">${bonusText}</span>` : ''}
          </article>` : ''}
      </div>
      <footer class="devil-book-foot">
        <button id="modalOk" class="devil-wax-btn" type="button">${item.hasDealNext ? 'ดูข้อเสนอเจ้าหนี้' : (item.hasChaosNext ? 'ดูเหตุการณ์ประจำวัน' : (item.hasBanterNext ? 'ฟังผีเม้าท์กัน' : 'เปิดคืนถัดไป'))}</button>
      </footer>`;
    modalEl.hidden = false;
    chaosModalOpen = true;
    syncBgmMode();
    playCue('event_chaos', 'book_turn_slow');
    pageFlip.flipIn(cardEl, { tier: 'full', dir: 'forward' });
    let closing = false;
    $('modalOk').onclick = () => {
      if (closing) return;
      closing = true;
      sfx.unlock();
      closeBookModal(modalEl, cardEl, item.onDone);
    };
    return;
  }

  if (item.kind === 'devil_deal') {
    const deal = item.deal;
    const highStakes = isHighStakesDeal(deal);
    cardEl.classList.toggle('deal-high-stakes', highStakes);
    const choicesHtml = (deal.choices ?? []).map((ch, idx) => {
      const ok = canAffordDealChoice(state, ch);
      const isFree = !(ch.cost?.money > 0 || ch.cost?.fear > 0);
      const cls = `deal-choice-btn${idx === 0 ? ' is-primary' : ''}${isFree ? ' is-free' : ''}`;
      return `
        <button class="${cls}" data-deal-idx="${idx}" type="button" ${ok ? '' : 'disabled'}>
          <span class="deal-choice-main">
            <strong>${ch.label}</strong>
            <small>${ch.effectHint ?? ''}</small>
          </span>
          <span class="deal-choice-cost">${ch.costHint ?? ''}</span>
        </button>`;
    }).join('');
    cardEl.innerHTML = `
      <div class="devil-book-kicker"><span>ข้อเสนอพิเศษจากเจ้าหนี้ปีศาจ</span>${highStakes ? `<span class="deal-high-stakes-tag">เดิมพันสูง · งวด ${deal.chapter}</span>` : ''}</div>
      <div class="devil-book-stage">
        <img class="devil-stage-bg" src="${devilParlorUrl()}" alt="">
        <div class="devil-stage-bust">
          <img src="${devilPortraitUrl()}" alt="เจ้าหนี้ปีศาจ">
        </div>
      </div>
      <header class="devil-book-head">
        <h3>${deal.title}</h3>
      </header>
      <div class="devil-book-body">
        <p>${deal.text}</p>
        <div class="deal-wallet">
          <span><img src="assets/ui/coin.svg" alt="">${fmt(state.wallet.money)}</span>
          <span><img src="assets/ui/fear.svg" alt="">${fmt(state.wallet.fear)}</span>
        </div>
      </div>
      <footer class="devil-book-foot">
        <div class="deal-choices">${choicesHtml}</div>
      </footer>`;
    modalEl.hidden = false;
    chaosModalOpen = true;
    syncBgmMode();
    playCue('event_chaos', 'book_turn_slow');
    pageFlip.flipIn(cardEl, { tier: 'full', dir: 'forward' });
    let closing = false;
    cardEl.querySelectorAll('[data-deal-idx]').forEach((btnEl) => {
      btnEl.onclick = () => {
        if (closing) return;
        const idx = Number(btnEl.dataset.dealIdx);
        const res = applyDealChoice(cfg, state, deal, idx);
        if (!res.applied) return;
        closing = true;
        sfx.unlock();
        const prevSeals = state.seals;
        state = checkSeals(cfg, res.state);
        persist();
        renderHud();
        if (res.choice?.effect?.restoreAllStamina) rebuild();
        const cue = res.choice?.juice?.sfx;
        playCue(cue || 'ui_tap', 'ui_tap');
        if (res.choice?.reply) showDevil(res.choice.reply);
        if (state.seals > prevSeals) {
          sfx.play('seal_break');
          queueModal(`ส่งส่วยงวดที่ ${state.seals} ผ่านแล้ว!`, [pick(`seal_${state.seals}`)], 'ลุยต่อ');
        }
        closeBookModal(modalEl, cardEl);
      };
    });
    return;
  }

  if (item.kind === 'ghost_banter') {
    const { banter, ghosts } = item.banterHit;
    const lines = Array.isArray(banter?.lines) ? banter.lines : [];
    const roster = state.ghostRoster ?? [];
    const leftGhost = ghosts?.[0] ?? roster.find((g) => g.type === banter.ghosts?.[0]) ?? { type: banter.ghosts?.[0] ?? 'ghost_basic', look: 0, gear: {} };
    const rightGhost = ghosts?.[1] ?? roster.find((g) => g.type === banter.ghosts?.[1]) ?? { type: banter.ghosts?.[1] ?? 'ghost_cat', look: 0, gear: {} };
    const leftIdx = Math.max(0, roster.findIndex((g) => g.uid && g.uid === leftGhost.uid));
    const rightIdx = Math.max(0, roster.findIndex((g) => g.uid && g.uid === rightGhost.uid));
    const portraitFor = (g, idx) => {
      const look = ghostLook(g, idx);
      if (g.type === 'ghost_devil') {
        try { return dressedPortraitUrl('ghost_devil', look, 'sassy', g.gear); } catch { return devilPortraitUrl(); }
      }
      return dressedPortraitUrl(g.type, look, 'sassy', g.gear);
    };
    const leftSrc = portraitFor(leftGhost, leftIdx);
    const rightSrc = portraitFor(rightGhost, rightIdx);
    const leftName = NAMES[leftGhost.type] ?? leftGhost.type;
    const rightName = NAMES[rightGhost.type] ?? rightGhost.type;
    const badgeTitle = ghostBanterCfg.title ?? 'ผีหลังเคาน์เตอร์เม้าท์กัน';
    const closeLabel = ghostBanterCfg.closeLabel ?? 'รับทราบ';

    state = recordBanterSeen(state, banter.id, state.night);
    persist();

    let lineIdx = 0;
    let closing = false;
    const renderBanterLine = () => {
      const ln = lines[lineIdx] ?? lines[0];
      const leftSpeaking = ln?.speakerId === leftGhost.type;
      const rightSpeaking = ln?.speakerId === rightGhost.type;
      const isLast = lineIdx >= lines.length - 1;
      cardEl.innerHTML = `
        <div class="banter-card">
          <div class="banter-head">
            <span class="banter-badge">${badgeTitle}</span>
            <button id="banterCloseBtn" class="banter-close" type="button" aria-label="ปิดบทสนทนาผี">✕</button>
          </div>
          <div class="banter-portraits">
            <div class="banter-portrait ${leftSpeaking ? 'is-speaking' : 'is-listening'}">
              <img src="${leftSrc}" alt="${leftName}">
              <span class="banter-portrait-name">${leftName}</span>
            </div>
            <div class="banter-portrait is-right ${rightSpeaking ? 'is-speaking' : 'is-listening'}">
              <img src="${rightSrc}" alt="${rightName}">
              <span class="banter-portrait-name">${rightName}</span>
            </div>
          </div>
          <div class="banter-bubble">
            <p class="banter-speaker">${ln?.speaker ?? (leftSpeaking ? leftName : rightName)}</p>
            <p class="banter-text">“${ln?.text ?? ''}”</p>
          </div>
          <div class="banter-footer">
            <span class="banter-progress">${lineIdx + 1} / ${lines.length}</span>
            <button id="banterNextBtn" class="banter-next-btn" type="button">${isLast ? closeLabel : 'ฟังต่อ ▸'}</button>
          </div>
        </div>`;
      if (ln?.juice?.sfx) playCue(ln.juice.sfx, 'ui_tap');
      $('banterCloseBtn').onclick = () => {
        if (closing) return;
        closing = true;
        sfx.unlock();
        closeBookModal(modalEl, cardEl);
      };
      $('banterNextBtn').onclick = () => {
        if (closing) return;
        sfx.unlock();
        if (lineIdx < lines.length - 1) {
          lineIdx += 1;
          renderBanterLine();
        } else {
          closing = true;
          closeBookModal(modalEl, cardEl);
        }
      };
    };
    renderBanterLine();
    modalEl.hidden = false;
    playCue('book_turn', 'paper_flip');
    pageFlip.flipIn(cardEl, { tier: 'card', dir: 'forward' });
    return;
  }

  if (item.kind === 'chaos_event') {
    const ev = item.ev;
    const isNight = ev.timeOfDay === 'night';
    const kicker = isNight ? 'เหตุการณ์ปั่นกลางคืน!' : 'เรื่องวุ่นหน้าโรงแรม (กลางวัน)';
    const choicesHtml = (ev.choices ?? []).map((ch, idx) => {
      const ok = canAffordChaosChoice(state, ch);
      const isFree = !(ch.cost?.money > 0 || ch.cost?.fear > 0);
      const cls = `deal-choice-btn${idx === 0 ? ' is-primary' : ''}${isFree ? ' is-free' : ''}`;
      return `
        <button class="${cls}" data-chaos-idx="${idx}" type="button" ${ok ? '' : 'disabled'}>
          <span class="deal-choice-main">
            <strong>${ch.label}</strong>
            <small>${ch.effectHint ?? ''}</small>
          </span>
          <span class="deal-choice-cost">${ch.costHint ?? 'ฟรี'}</span>
        </button>`;
    }).join('');
    cardEl.innerHTML = `
      <div class="devil-book-kicker"><span>${kicker}</span></div>
      <header class="devil-book-head">
        <h3>${ev.title}</h3>
      </header>
      <div class="devil-book-body">
        ${ev.speaker ? `<span class="chaos-speaker-pill">${ev.speaker}</span>` : ''}
        <p>${ev.text}</p>
        <div class="deal-wallet">
          <span><img src="assets/ui/coin.svg" alt="">${fmt(state.wallet.money)}</span>
          <span><img src="assets/ui/fear.svg" alt="">${fmt(state.wallet.fear)}</span>
        </div>
      </div>
      <footer class="devil-book-foot">
        <div class="deal-choices">${choicesHtml}</div>
      </footer>`;
    modalEl.hidden = false;
    chaosModalOpen = true;
    syncBgmMode();
    playCue('event_chaos', 'book_turn_slow');
    pageFlip.flipIn(cardEl, { tier: 'full', dir: 'forward' });
    let closing = false;
    cardEl.querySelectorAll('[data-chaos-idx]').forEach((btnEl) => {
      btnEl.onclick = () => {
        if (closing) return;
        const idx = Number(btnEl.dataset.chaosIdx);
        const res = applyChaosChoice(cfg, state, ev, idx);
        if (!res.applied) return;
        closing = true;
        sfx.unlock();
        const prevSeals = state.seals;
        state = checkSeals(cfg, res.state);
        persist();
        renderHud();
        if (res.choice?.effect?.restoreAllStamina) rebuild();
        const cue = res.choice?.juice?.sfx;
        playCue(cue || 'ui_tap', 'ui_tap');
        if (res.choice?.reply) showDevil(res.choice.reply);
        if (state.seals > prevSeals) {
          sfx.play('seal_break');
          queueModal(`ส่งส่วยงวดที่ ${state.seals} ผ่านแล้ว!`, [pick(`seal_${state.seals}`)], 'ลุยต่อ');
        }
        closeBookModal(modalEl, cardEl);
      };
    });
    return;
  }

  const { title, lines, btn, onDone } = item;
  cardEl.innerHTML = `
    <div class="devil-book-kicker"><span>สาส์นจากเจ้าหนี้ปีศาจ</span></div>
    <div class="devil-book-stage">
      <img class="devil-stage-bg" src="${devilParlorUrl()}" alt="">
      <div class="devil-stage-bust">
        <img src="${devilPortraitUrl()}" alt="เจ้าหนี้ปีศาจ">
      </div>
    </div>
    <header class="devil-book-head">
      <h3>${title}</h3>
    </header>
    <div class="devil-book-body">
      ${lines.map((t) => `<p>${t}</p>`).join('')}
    </div>
    <footer class="devil-book-foot">
      <button id="modalOk" class="devil-wax-btn" type="button">${btn}</button>
    </footer>`;
  modalEl.hidden = false;
  playCue('book_turn_slow', 'book_turn');
  pageFlip.flipIn(cardEl, { tier: 'full', dir: 'forward' });
  let closing = false;
  $('modalOk').onclick = () => {
    if (closing) return;
    closing = true;
    sfx.unlock();
    closeBookModal(modalEl, cardEl, onDone);
  };
}

// ---- Event Listeners ----
$('settingsBtn').onclick = () => openOverlay('settings');
if ($('lateBountyPill')) {
  $('lateBountyPill').onclick = () => {
    sfx.unlock();
    sfx.play('ui_tap');
    const ch = getActiveLateChallenge(lateChallengesCfg, state);
    if (ch) showDevil(`${ch.title}: ${ch.text}`, () => openOverlay('ledger'));
  };
}
const onResPillTap = () => {
  const imb = evaluateImbalanceStatus(cfg, state, lateChallengesCfg);
  if (!imb.active) return;
  sfx.unlock();
  sfx.play('ui_tap');
  showDevil(`${imb.shortLabel} — ${imb.hint}`, () => openOverlay('ledger'));
};
if ($('moneyPill')) $('moneyPill').onclick = onResPillTap;
if ($('fearPill')) $('fearPill').onclick = onResPillTap;
$('closeSettings').onclick = () => closeOverlays(true);
$('setCloudBtn').onclick = () => { sfx.unlock(); openCloudPage(); };
$('creatorCloudBtn').onclick = () => { sfx.unlock(); openCloudPage(); };
$('closeCloud').onclick = () => { playCue('book_close', 'paper_flip'); $('cloudModal').hidden = true; };
$('setSupportBtn').onclick = () => {
  sfx.unlock();
  playCue('paper_flip', '');
  $('supportQr').src = $('supportSave').href; // loaded only when the page opens
  $('supportModal').hidden = false;
};
$('closeSupport').onclick = () => { playCue('book_close', 'paper_flip'); $('supportModal').hidden = true; };
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') cloud.onHide();
  else cloud.onShow();
});
window.addEventListener('pagehide', () => cloud.onHide());
$('setMuteToggle').onclick = () => {
  sfx.unlock();
  sfx.setMuted(!sfx.isMuted());
  if (!sfx.isMuted()) sfx.play('ui_tap');
  renderHud();
  renderSettings();
};
$('setVolumeRange').oninput = (e) => {
  const pct = Number(e.target.value);
  $('setVolumeVal').textContent = `${pct}%`;
  sfx.setVolume?.(pct / 100);
};
$('setVolumeRange').onchange = () => {
  sfx.unlock();
  sfx.play('ui_tap');
};
$('setAmbientToggle').onclick = () => {
  sfx.unlock();
  const next = !(sfx.isAmbientEnabled?.() ?? true);
  sfx.setAmbient?.(next);
  sfx.play('ui_tap');
  renderSettings();
};
if ($('setBgmToggle')) {
  $('setBgmToggle').onclick = () => {
    sfx.unlock();
    const next = !(sfx.isBgmEnabled?.() ?? true);
    sfx.setBgm?.(next);
    sfx.play('ui_tap');
    renderSettings();
  };
}
$('setReduceMotionToggle').onclick = () => {
  sfx.unlock();
  applyReduceMotion(saveReduceMotionPref(window.localStorage, !reduceMotionEnabled));
  sfx.play('ui_tap');
  renderSettings();
};
$('setGfx').onclick = (e) => {
  const mode = e.target.closest('[data-gfx]')?.dataset.gfx;
  if (!mode) return;
  sfx.unlock();
  quality.setMode(mode, performance.now());
  sfx.play('ui_tap');
  renderSettings();
};
let introState = createIntroState(introCfg.slides, false, 'onboarding');
let bookMode = 'intro'; // 'intro' | 'epilogue'
let epilogueState = null;
let introCoverTimer = null;
let introTurnTimer = null;
let introFlipping = false;

function clearIntroTimers() {
  if (introCoverTimer) { clearTimeout(introCoverTimer); introCoverTimer = null; }
  if (introTurnTimer) { clearTimeout(introTurnTimer); introTurnTimer = null; }
  introFlipping = false;
  const leaf = $('introFlipLeaf');
  if (leaf) leaf.classList.remove('is-turning-forward', 'is-turning-back');
}

function prebakeNextIntroSlide() {
  if (bookMode === 'epilogue') {
    const nextSl = epilogueState?.slides?.[epilogueState.index + 1];
    if (nextSl?.sceneKey) renderEpilogueScene(nextSl.sceneKey, { playerAvatar: state.playerAvatar });
    return;
  }
  const nextKey = nextIntroSceneKey(introState);
  if (nextKey) renderIntroCutsceneScene(nextKey);
}

function renderIntroCutscene({ playJuice = true, triggerStageAnim = true } = {}) {
  if (bookMode === 'epilogue') {
    renderEpilogueBook({ playJuice, triggerStageAnim });
    return;
  }
  const slide = currentIntroSlide(introState);
  if (!slide) return;
  const total = introState.slides.length;
  if ($('introPageNum')) $('introPageNum').textContent = `หน้า ${introState.index + 1} / ${total}`;
  $('introDots').innerHTML = introState.slides.map((s, idx) => {
    const cls = idx < introState.index ? 'is-done' : (idx === introState.index ? 'is-active' : '');
    return `<span class="intro-dot ${cls}"></span>`;
  }).join('');
  $('introSkipBtn').textContent = introCfg.skipLabel;

  const stageEl = $('introStage');
  applyIntroCutsceneScene(stageEl, slide.sceneKey);
  stageEl.dataset.anim = slide.juice?.anim || 'popup_open';
  stageEl.classList.remove('is-entering');
  if (triggerStageAnim) {
    void stageEl.offsetWidth;
    stageEl.classList.add('is-entering');
  }

  $('introSpeaker').textContent = slide.speaker || '';
  $('introText').textContent = slide.text;
  if ($('introTease')) $('introTease').hidden = true;
  if ($('introNgPlusBtn')) $('introNgPlusBtn').hidden = true;

  const last = isLastIntroSlide(introState);
  if ($('introTapHint')) $('introTapHint').hidden = last;
  const nextBtn = $('introNextBtn');
  nextBtn.textContent = last
    ? (introState.mode === 'replay' ? 'ปิด' : slide.nextLabel)
    : 'พลิกหน้า ▸';
  nextBtn.classList.toggle('is-final', last);

  if (playJuice) sfx.playJuice?.(slide.juice);
}

function renderEpilogueBook({ playJuice = true, triggerStageAnim = true } = {}) {
  const slide = currentEpilogueSlide(epilogueState);
  if (!slide) return;
  const total = epilogueState.slides.length;
  if ($('introPageNum')) $('introPageNum').textContent = `${epilogueState.title} · ${epilogueState.index + 1}/${total}`;
  $('introDots').innerHTML = epilogueState.slides.map((s, idx) => {
    const cls = idx < epilogueState.index ? 'is-done' : (idx === epilogueState.index ? 'is-active' : '');
    return `<span class="intro-dot ${cls}"></span>`;
  }).join('');
  $('introSkipBtn').textContent = epilogueState.skipLabel;

  const stageEl = $('introStage');
  applyEpilogueScene(stageEl, slide.sceneKey, { playerAvatar: state.playerAvatar });
  stageEl.dataset.anim = slide.juice?.anim || 'popup_open';
  stageEl.classList.remove('is-entering');
  if (triggerStageAnim) {
    void stageEl.offsetWidth;
    stageEl.classList.add('is-entering');
  }

  $('introSpeaker').textContent = slide.speaker || epilogueState.title;
  $('introText').textContent = slide.text;

  const last = isLastEpilogueSlide(epilogueState);
  const teaseEl = $('introTease');
  if (teaseEl) {
    teaseEl.textContent = epilogueState.ngPlusTease || '';
    teaseEl.hidden = !last || !epilogueState.ngPlusTease;
  }
  const ngBtn = $('introNgPlusBtn');
  if (ngBtn) {
    ngBtn.textContent = epilogueState.ngPlusLabel;
    ngBtn.hidden = !last || !canStartNewGamePlus(cfg, state);
  }
  if ($('introTapHint')) $('introTapHint').hidden = last;
  const nextBtn = $('introNextBtn');
  nextBtn.textContent = last ? epilogueState.continueLabel : (slide.nextLabel || 'พลิกหน้า ▸');
  nextBtn.classList.toggle('is-final', last && (!ngBtn || ngBtn.hidden));

  if (playJuice) sfx.playJuice?.(slide.juice);
}

function openIntroCutscene(mode = 'onboarding') {
  closeOverlays(false);
  closeRoomInspect();
  clearIntroTimers();
  bookMode = 'intro';
  epilogueState = null;
  introState = startIntro(introState, mode);
  paused = true;
  sfx.setTime?.(0.45);
  $('introModal').setAttribute('aria-label', 'คัทซีนเปิดเกม');

  // Show closed leather book cover while pre-baking page 1 underneath
  const coverEl = $('introCover');
  if ($('introCoverImg')) $('introCoverImg').src = renderIntroBookCover();
  if ($('introCoverSkipBtn')) $('introCoverSkipBtn').textContent = introCfg.skipLabel;
  if (coverEl) {
    coverEl.classList.remove('is-opening');
    coverEl.hidden = false;
  }
  renderIntroCutscene({ playJuice: false, triggerStageAnim: false });
  $('introModal').hidden = false;
  syncBgmMode();
}

function openEpilogueBook(endId) {
  const nextEp = createEpilogueState(epilogueCfg, endId);
  if (!nextEp.active) {
    queueModal('ปิดสัญญาเรียบร้อย!', [pick(`ending_${endId}`), 'เปิดรอบ New Game+ พร้อมสกิลวาร์ปได้ในแท็บสมุดสัญญาเลย!'], 'เล่นต่อเพื่อสะสมให้ครบ');
    return;
  }
  closeOverlays(false);
  closeRoomInspect();
  clearIntroTimers();
  bookMode = 'epilogue';
  epilogueState = nextEp;
  paused = true;
  $('introModal').setAttribute('aria-label', nextEp.title || 'บทส่งท้าย');

  const coverEl = $('introCover');
  if (coverEl) {
    coverEl.classList.remove('is-opening');
    coverEl.hidden = true;
  }
  renderEpilogueBook({ playJuice: true, triggerStageAnim: true });
  $('introModal').hidden = false;
  syncBgmMode();
  playCue('book_turn_slow', 'book_turn');
  pageFlip.flipIn($('introBookPage'), { tier: 'full', dir: 'forward' });
  prebakeNextIntroSlide();
}

function finishEpilogueBook({ openNgPlus = false } = {}) {
  clearIntroTimers();
  if ($('introTease')) $('introTease').hidden = true;
  if ($('introNgPlusBtn')) $('introNgPlusBtn').hidden = true;
  $('introModal').hidden = true;
  clearEpilogueBookCache();
  epilogueState = closeEpilogueState(epilogueState);
  bookMode = 'intro';
  paused = false;
  syncBgmMode();
  if (openNgPlus && canStartNewGamePlus(cfg, state)) {
    promptStartNewGamePlus();
  }
}

function onIntroCoverOpened() {
  const slide = currentIntroSlide(introState);
  if (!slide) return;
  const stageEl = $('introStage');
  stageEl.classList.remove('is-entering');
  void stageEl.offsetWidth;
  stageEl.classList.add('is-entering');
  sfx.playJuice?.(slide.juice);
  prebakeNextIntroSlide();
}

function triggerOpenIntroCover() {
  if (!introState.active || introState.coverOpen || introFlipping) return;
  sfx.unlock();
  sfx.play('book_turn_slow');
  introState = openIntroCover(introState);

  const coverEl = $('introCover');
  if (!coverEl || reduceMotionEnabled) {
    if (coverEl) {
      coverEl.classList.remove('is-opening');
      coverEl.hidden = true;
    }
    onIntroCoverOpened();
    return;
  }

  introFlipping = true;
  coverEl.classList.add('is-opening');
  introCoverTimer = setTimeout(() => {
    introCoverTimer = null;
    coverEl.hidden = true;
    coverEl.classList.remove('is-opening');
    introFlipping = false;
    onIntroCoverOpened();
  }, 480);
}

function finishIntroCutscene() {
  const mode = introState.mode;
  clearIntroTimers();
  const coverEl = $('introCover');
  if (coverEl) {
    coverEl.classList.remove('is-opening');
    coverEl.hidden = true;
  }
  $('introModal').hidden = true;
  clearIntroCutsceneCache();
  markIntroSeen(window.localStorage);
  sfx.setTime?.(Math.min(1, clock / cfg.nightSeconds));
  if (mode === 'onboarding') {
    openCreator(true);
  } else {
    paused = false;
  }
  syncBgmMode();
}

function flipIntroTo(dir = 'forward') {
  if (bookMode === 'epilogue') {
    if (!epilogueState?.active || introFlipping) return;
    sfx.unlock();
    if (dir === 'forward') {
      epilogueState = nextEpilogueSlide(epilogueState);
      if (!epilogueState.active) {
        sfx.play('ui_tap');
        finishEpilogueBook();
        return;
      }
    } else {
      if (epilogueState.index <= 0) return;
      epilogueState = prevEpilogueSlide(epilogueState);
    }

    sfx.play('book_turn_slow');
    renderEpilogueBook({ playJuice: true, triggerStageAnim: true });
    pageFlip.flipIn($('introBookPage'), { tier: 'card', dir });

    const leaf = $('introFlipLeaf');
    if (leaf && !reduceMotionEnabled) {
      leaf.classList.remove('is-turning-forward', 'is-turning-back');
      void leaf.offsetWidth;
      leaf.classList.add(dir === 'back' ? 'is-turning-back' : 'is-turning-forward');
    }

    introFlipping = true;
    introTurnTimer = setTimeout(() => {
      introTurnTimer = null;
      if (leaf) leaf.classList.remove('is-turning-forward', 'is-turning-back');
      introFlipping = false;
    }, reduceMotionEnabled ? 110 : 390);
    prebakeNextIntroSlide();
    return;
  }

  if (!introState.active || !introState.coverOpen || introFlipping) return;
  sfx.unlock();
  if (dir === 'forward') {
    const wasLast = isLastIntroSlide(introState);
    const wasOnboarding = introState.mode === 'onboarding';
    introState = nextIntroSlide(introState);
    if (!introState.active) {
      sfx.play(wasLast && wasOnboarding ? 'cutscene_quill' : 'ui_tap');
      finishIntroCutscene();
      return;
    }
  } else {
    if (introState.index <= 0) return;
    introState = prevIntroSlide(introState);
  }

  sfx.play('book_turn_slow');
  renderIntroCutscene({ playJuice: true, triggerStageAnim: true });
  pageFlip.flipIn($('introBookPage'), { tier: 'card', dir });

  const leaf = $('introFlipLeaf');
  if (leaf && !reduceMotionEnabled) {
    leaf.classList.remove('is-turning-forward', 'is-turning-back');
    void leaf.offsetWidth;
    leaf.classList.add(dir === 'back' ? 'is-turning-back' : 'is-turning-forward');
  }

  introFlipping = true;
  introTurnTimer = setTimeout(() => {
    introTurnTimer = null;
    if (leaf) leaf.classList.remove('is-turning-forward', 'is-turning-back');
    introFlipping = false;
  }, reduceMotionEnabled ? 110 : 390);

  prebakeNextIntroSlide();
}

function triggerSkipIntro() {
  sfx.unlock();
  sfx.play('ui_tap');
  if (bookMode === 'epilogue') {
    finishEpilogueBook();
    return;
  }
  introState = skipIntro(introState);
  finishIntroCutscene();
}

if ($('introCover')) {
  $('introCover').onclick = () => triggerOpenIntroCover();
  $('introCover').onkeydown = (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      triggerOpenIntroCover();
    }
  };
}
if ($('introCoverSkipBtn')) {
  $('introCoverSkipBtn').onclick = (e) => {
    e.stopPropagation();
    triggerSkipIntro();
  };
}
$('introNextBtn').onclick = () => flipIntroTo('forward');
if ($('introNgPlusBtn')) {
  $('introNgPlusBtn').onclick = () => {
    sfx.unlock();
    sfx.play('stamp_thud');
    finishEpilogueBook({ openNgPlus: true });
  };
}
$('introStage').onclick = () => flipIntroTo('forward');
$('introSkipBtn').onclick = () => triggerSkipIntro();

// Swipe left/right on open book page to flip forward/back
let introSwipeStart = null;
if ($('introBookPage')) {
  $('introBookPage').addEventListener('pointerdown', (e) => {
    const canSwipe = bookMode === 'epilogue'
      ? Boolean(epilogueState?.active)
      : Boolean(introState.active && introState.coverOpen);
    if (!canSwipe) return;
    if (e.target?.closest?.('button')) return;
    introSwipeStart = { x: e.clientX, y: e.clientY };
  });
  $('introBookPage').addEventListener('pointerup', (e) => {
    if (!introSwipeStart) return;
    const dx = e.clientX - introSwipeStart.x;
    const dy = e.clientY - introSwipeStart.y;
    introSwipeStart = null;
    if (Math.abs(dx) >= 42 && Math.abs(dx) > Math.abs(dy) * 1.2) {
      flipIntroTo(dx < 0 ? 'forward' : 'back');
    }
  });
  $('introBookPage').addEventListener('pointercancel', () => { introSwipeStart = null; });
}

if ($('setReplayIntroLabel')) $('setReplayIntroLabel').textContent = introCfg.replayLabel;
$('setReplayIntroBtn').onclick = () => {
  sfx.unlock();
  sfx.play('book_turn_slow');
  openIntroCutscene('replay');
};

$('setReplayGuideBtn').onclick = () => {
  sfx.unlock();
  sfx.play('paper_flip');
  guideState = restartGuide(guideState);
  closeOverlays(false);
  scheduleRenderGuide();
};
$('setResetAskBtn').onclick = () => {
  sfx.unlock();
  sfx.play('ui_tap');
  $('setResetConfirmBox').hidden = false;
  $('setResetConfirmBox').scrollIntoView({ behavior: reduceMotionEnabled ? 'auto' : 'smooth', block: 'nearest' });
};
$('setResetCancelBtn').onclick = () => {
  sfx.unlock();
  sfx.play('ui_tap');
  $('setResetConfirmBox').hidden = true;
};
$('setResetConfirmBtn').onclick = () => {
  sfx.unlock();
  sfx.play('stamp_thud');
  performFullSaveReset({ storage, backend: window.localStorage });
  clearIntroSeen(window.localStorage);
  state = newGame(cfg);
  askedCloud = cloud.get().savedAt; // the player just chose a new game, do not ask right away
  cloud.forget();
  gearSeen = state;
  gearNews.length = 0;
  modalQueue.length = 0;
  $('modal').hidden = true;
  clock = 0;
  events = [];
  devilAge = 0;
  $('devilToast').hidden = true;
  pendingNightChaos = null;
  nightChaosCheckedNight = -1;
  $('chaosAlertBtn').hidden = true;
  selectedGhostIdx = 0;
  selectedShowroomRoom = 0;
  guideState = createGuideState(guideSteps, false);
  closeOverlays(false);
  scene.setPlayerAvatar(state.playerAvatar);
  scene.setManagerWarp(false);
  syncManagerSkillVisual();
  rebuild();
  renderHud();
  scene.focusFloor('G');
  paused = true;
  openIntroCutscene('onboarding');
};

$('guideSkipBtn').onclick = () => {
  sfx.unlock();
  sfx.play('ui_tap');
  guideState = skipGuide(guideState);
  markGuideDone(window.localStorage);
  renderGuide();
};
$('guideNextBtn').onclick = () => {
  sfx.unlock();
  sfx.play('paper_flip');
  guideState = advanceGuide(guideState, { queueLength: state.counterQueue?.length ?? 0 });
  if (guideState.completed) markGuideDone(window.localStorage);
  scheduleRenderGuide();
};
$('eventRibbon').onclick = () => openOverlay('counter');
const devilToastImg = $('devilToast')?.querySelector('img');
if (devilToastImg) devilToastImg.src = devilPortraitUrl();
$('devilToast').onclick = () => { $('devilToast').hidden = true; if (devilTap) devilTap(); else openOverlay('ledger'); };

$('zoomFab').onclick = () => {
  const open = $('zoomPop').hidden;
  closeCornerPopovers();
  $('zoomPop').hidden = !open;
  $('zoomFab').setAttribute('aria-expanded', String(open));
};
$('zoomPop').onclick = (e) => {
  const z = e.target.closest('[data-zoom]')?.dataset.zoom;
  if (!z) return;
  sfx.unlock();
  if (z === 'in') scene.zoomBy(1.18);
  else if (z === 'out') scene.zoomBy(0.84);
  else scene.toggleOverview();
};

function renderTimeSpeed() {
  $('speedFab').textContent = `×${timeSpeed}`;
  $('speedFab').classList.toggle('is-fast', timeSpeed > 1);
  $('speedFab').setAttribute('aria-label', `ความเร็วเวลา ×${timeSpeed} แตะเพื่อเปลี่ยน`);
}
$('speedFab').onclick = () => {
  sfx.unlock();
  sfx.play('ui_tap');
  closeCornerPopovers();
  timeSpeed = saveTimeSpeedPref(window.localStorage, nextTimeSpeed(cfg.timeSpeeds, timeSpeed));
  renderTimeSpeed();
};
renderTimeSpeed();

$('floorFab').onclick = () => {
  const open = $('floorPop').hidden;
  closeCornerPopovers();
  $('floorPop').hidden = !open;
  $('floorFab').setAttribute('aria-expanded', String(open));
};
$('floorPop').onclick = (e) => {
  const fl = e.target.closest('[data-floor]')?.dataset.floor;
  if (fl === undefined) return;
  sfx.unlock();
  currentFloorKey = fl === 'G' ? 'G' : Number(fl);
  scene.focusFloor(currentFloorKey);
  if (state.meta?.perks?.warp) {
    const warped = scene.commandManager({ type: 'floor', floor: currentFloorKey, bark: pickArr(ngTxt.warpBarks, 'ฟึ่บ! วาร์ปมาถึงแล้ว') });
    if (warped) playCue('warp_whoosh', 'paper_flip');
  }
  renderFloorPop();
  closeCornerPopovers();
};

$('dockCounter').onclick = () => openOverlay('counter');
$('dockShowroom').onclick = () => openOverlay('showroom');
$('dockGhost').onclick = () => openOverlay('ghost');
$('dockLedger').onclick = () => openOverlay('ledger');

$('closeCounter').onclick = () => closeOverlays(true);
$('closeWardrobe').onclick = () => openOverlay('ghost');
$('cDressBtn').onclick = () => { if (!counterBusy) openWardrobe(); };
$('closeShowroom').onclick = () => closeOverlays(true);
$('closeLedger').onclick = () => closeOverlays(true);
$('closeCreator').onclick = () => closeOverlays(true);
$('editAvatarBtn').textContent = managerTxt.ui?.editButton ?? 'แต่งตัว';
$('editAvatarBtn').onclick = () => { sfx.unlock(); sfx.play('paper_flip'); openCreator(false); };

$('creatorMiniBox').onclick = () => {
  sfx.unlock();
  sfx.play('paper_flip');
  creatorPreviewActionIdx = (creatorPreviewActionIdx + 1) % MANAGER_ACTIONS.length;
  renderCreator();
};

$('creatorRandBtn').onclick = () => {
  sfx.unlock();
  sfx.play('paper_flip');
  const pickId = (arr) => arr[Math.floor(Math.random() * arr.length)].id;
  const g = pickId(MANAGER_OPTIONS.gender);
  const namePool = [...(managerTxt.randomNames?.[g] ?? []), ...(managerTxt.randomNames?.neutral ?? [])];
  creatorDraft = {
    ...creatorDraft,
    gender: g,
    name: pickArr(namePool, creatorDraft.name || DEFAULT_PLAYER_AVATAR.name),
    skin: pickId(MANAGER_OPTIONS.skin),
    hair: pickId(MANAGER_OPTIONS.hair),
    hairColor: pickId(MANAGER_OPTIONS.hairColor),
    outfit: pickId(MANAGER_OPTIONS.outfit),
    outfitColor: pickId(MANAGER_OPTIONS.outfitColor),
    accessory: pickId(MANAGER_OPTIONS.accessory),
  };
  renderCreator();
};

$('creatorModal').onclick = (e) => {
  const tabBtn = e.target.closest('[data-creator-tab]');
  if (tabBtn) {
    sfx.unlock();
    sfx.play('paper_flip');
    creatorTab = tabBtn.dataset.creatorTab;
    creatorDraft.name = $('creatorName').value;
    renderCreator();
    pageFlip.flipIn($('creatorPanel'), { tier: 'tab', dir: 'forward' });
    return;
  }
  const gBtn = e.target.closest('[data-av-gender]');
  if (gBtn) {
    sfx.unlock();
    sfx.play('paper_flip');
    creatorDraft.gender = gBtn.dataset.avGender;
    creatorDraft.name = $('creatorName').value;
    renderCreator();
    return;
  }
  const optBtn = e.target.closest('[data-av-key]');
  if (!optBtn) return;
  sfx.unlock();
  sfx.play('paper_flip');
  creatorDraft[optBtn.dataset.avKey] = optBtn.dataset.avVal;
  creatorDraft.name = $('creatorName').value;
  renderCreator();
};

$('creatorSaveBtn').onclick = () => {
  sfx.unlock();
  sfx.play(creatorIsOnboarding ? 'stamp_thud' : 'bell_ding');
  creatorDraft.name = $('creatorName').value;
  state = setPlayerAvatar(state, creatorDraft);
  persist();
  scene.setPlayerAvatar(state.playerAvatar);
  const wasOnboarding = creatorIsOnboarding;
  closeOverlays();
  scene.commandManager({ type: 'counter', action: 'counter', bark: managerBark('counter') });
  const tpl = pickArr(
    wasOnboarding ? managerTxt.creatorQuotes?.signed : managerTxt.creatorQuotes?.outfitChanged,
    wasOnboarding ? 'ยินดีต้อนรับ {name}! รีบไปรับแขกหน้าเคาน์เตอร์เลย' : 'เปลี่ยนลุคเรียบร้อย {name}!',
  );
  showDevil(tpl.replaceAll('{name}', state.playerAvatar.name));
  if (wasOnboarding) {
    paused = false;
    sfx.setAmbient?.(sfx.isAmbientEnabled?.() ?? true);
  syncBgmMode();
    pageFlip.sweepCurtain($('pageflipCurtain'), $('pageflipSheet'));
    scene.kickBookBounce(1);
    scene.startNightWalk();
    if (shouldAutoStartGuide(state, window.localStorage)) {
      guideState = restartGuide(guideState);
      renderGuide();
    }
  }
};

$('cQuickBtn').onclick = () => {
  if (!state.counterQueue?.length || counterBusy) return;
  sfx.unlock();
  sfx.play('stamp_thud');
  const dispatched = [];
  while (state.counterQueue.length) {
    const entry = state.counterQueue[0];
    const dlg = pickGuestDialog(entry);
    const ch = dlg.choices?.[0] ?? {};
    dispatched.push(...checkedInRoomIndices(entry, ch, state.rooms));
    state = applyCounterChoice(cfg, state, 0, ch);
  }
  persist();
  rebuild();
  scene.dispatchGuestCheckIn(dispatched);
  renderHud();
  renderGuestCounter();
  fireGuideEvent('action:counter_choice');
};

$('cGhostTabs').onclick = (e) => {
  const idx = e.target.closest('[data-ghost-idx]')?.dataset.ghostIdx;
  if (idx === undefined) return;
  selectedGhostIdx = Number(idx);
  sfx.play('paper_flip');
  renderGhostCounter();
};

$('cGhostControls').onclick = (e) => {
  const g = state.ghostRoster[selectedGhostIdx];
  if (!g) return;
  const floorBtn = e.target.closest('[data-ghost-floor]');
  if (floorBtn) {
    const nextFloor = Number(floorBtn.dataset.ghostFloor);
    if (!Number.isInteger(nextFloor) || nextFloor === g.floor) return;
    state = setGhostFloor(state, g.uid, nextFloor);
    persist();
    sfx.play('paper_flip');
    rebuild();
    renderHud();
    renderGhostCounter();
    return;
  }
  if (e.target.closest('[data-ghost-rest]')) {
    const wasResting = g.resting;
    state = toggleGhostRest(state, g.uid);
    persist();
    sfx.play(wasResting ? 'ghost_wake' : 'ghost_rest');
    rebuild();
    renderHud();
    renderGhostCounter();
  }
};

// Any tap on the desk while a reply shows only skips the reply, so it cannot also press a control under it.
$('counterModal').addEventListener('click', (e) => {
  if (e.target.closest('#closeCounter')) return;
  if (finishReply()) e.stopPropagation();
}, true);

$('cChoices').onclick = (e) => {
  if (counterBusy) return;
  if (e.target.closest('[data-close-counter]')) { closeOverlays(); return; }

  const gChoiceIdx = e.target.closest('[data-guest-choice]')?.dataset.guestChoice;
  if (gChoiceIdx !== undefined) {
    const cur = $('cChoices')._current;
    const ch = cur?.dlg?.choices?.[Number(gChoiceIdx)];
    if (!ch) return;
    sfx.play(ch.juice?.sfx ?? 'bell_ding');
    if (ch.replyMood) $('cPortrait').src = guestPortraitUrl(cur.tier, cur.variant, ch.replyMood);
    if (ch.reply) $('cSpeech').textContent = `“${ch.reply}”`;
    const dispatched = checkedInRoomIndices(cur.entry, ch, state.rooms);
    state = applyCounterChoice(cfg, state, 0, ch);
    if (cur.dlg?._arcStep) {
      state = advanceGuestArcStep(cfg, state, cur.tier, cur.variant);
    }
    persist();
    holdReply(ch.reply, () => {
      rebuild();
      scene.dispatchGuestCheckIn(dispatched);
      renderHud();
      if (activeOverlay === 'counter') renderGuestCounter();
      fireGuideEvent('action:counter_choice');
    });
    return;
  }

  const hChoiceIdx = e.target.closest('[data-ghost-choice]')?.dataset.ghostChoice;
  if (hChoiceIdx !== undefined) {
    const cur = $('cChoices')._current;
    const ch = cur?.dlg?.choices?.[Number(hChoiceIdx)];
    if (!ch) return;
    sfx.play(ch.juice?.sfx ?? 'paper_flip');
    if (ch.replyMood) $('cPortrait').src = dressedPortraitUrl(cur.g.type, cur.gv, ch.replyMood, cur.g.gear);
    if (ch.reply) $('cSpeech').textContent = `“${ch.reply}”`;
    state = applyGhostChatChoice(cfg, state, cur.g.uid, ch);
    ghostChatSpin += 1;
    persist();
    holdReply(ch.reply, () => {
      rebuild();
      renderHud();
      if (activeOverlay === 'ghost') renderGhostCounter();
      fireGuideEvent('action:ghost_choice');
    });
  }
};

$('wardrobeModal').onclick = (e) => {
  const g = wdGhost();
  const on = (attr) => e.target.closest(`[data-wd-${attr}]`)?.getAttribute(`data-wd-${attr}`);
  const slot = on('slot');
  const item = on('item');
  const look = on('look');
  const act = on('act');
  if (slot) {
    wdSlot = slot;
    wdPick = null;
    sfx.play('paper_flip');
    renderWardrobe();
    return;
  }
  if (item) {
    wdPick = item;
    sfx.play('paper_flip');
    renderWardrobe(isGearUnlocked(cfg, state, item));
    return;
  }
  let next = state;
  let quip = '';
  if (look != null) next = setGhostLook(state, g.uid, Number(look));
  else if (act) {
    const id = wdPick ?? g.gear?.[wdSlot];
    const slotOfItem = gearItem(cfg, id)?.slot ?? wdSlot;
    if (act === 'buy') next = buyGear(cfg, state, id, g.uid);
    else if (act === 'wear') next = equipGear(cfg, state, g.uid, id);
    else if (act === 'remove') next = unequipGear(state, g.uid, wdSlot);
    if (next !== state) quip = pickGearQuip(gearTxt, g.type, act, id, slotOfItem);
    wdPick = null;
  }
  if (next === state) return;
  state = next;
  if (quip) wdQuipText = quip;
  persist();
  sfx.play(act === 'buy' ? 'stamp_thud' : 'paper_flip');
  rebuild();
  renderHud();
  renderWardrobe(true);
};

$('srRoomTabs').onclick = (e) => {
  const raw = e.target.closest('[data-sr-room]')?.dataset.srRoom;
  if (raw == null) return;
  const idx = Number(raw);
  if (!Number.isInteger(idx) || idx === selectedShowroomRoom) return;
  selectedShowroomRoom = idx;
  sfx.play('paper_flip');
  $('srNote').textContent = `กำลังแต่งห้อง ${idx + 1} · เลือกเฟอร์นิเจอร์ได้อิสระ`;
  renderShowroom(true, false);
};

$('srApplyAll').onclick = () => {
  const next = applyRoomDecorToAll(cfg.roomFurniture, state, selectedShowroomRoom);
  if (next === state) return;
  state = next;
  persist();
  sfx.play('stamp_thud');
  $('srNote').textContent = `คัดลอกชุดแต่งห้อง ${selectedShowroomRoom + 1} ไปใช้กับทุกห้องแล้ว!`;
  rebuild();
  renderHud();
  renderShowroom(true, false);
};

$('srSlotTabs').onclick = (e) => {
  const slot = e.target.closest('[data-sr-slot]')?.dataset.srSlot;
  if (!slot || slot === showroomSlotTab) return;
  showroomSlotTab = slot;
  sfx.play('paper_flip');
  renderShowroom(false, true);
};

$('srThemes').onclick = (e) => {
  const th = e.target.closest('[data-sr-theme]')?.dataset.srTheme;
  if (!th) return;
  const open = unlocked(cfg, state);
  const wasOwned = sanitizeOwnedThemes(state.ownedThemes, state.roomThemes, cfg).includes(th);
  const next = buyOrEquipRoomTheme(cfg, state, selectedShowroomRoom, th, open);
  if (next === state) return;
  state = next;
  persist();
  sfx.play(wasOwned ? 'paper_flip' : 'stamp_thud');
  const trait = cfg.themes?.[th]?.weakness;
  const traitStr = trait ? ` · ดักแขก${TRAIT_LABEL[trait] ?? trait} +30%` : '';
  $('srNote').textContent = `${wasOwned ? 'เปลี่ยน' : 'ซื้อ'}ธีม${THEME_FULL[th] ?? th}ให้ห้อง ${selectedShowroomRoom + 1}${traitStr}`;
  rebuild();
  renderHud();
  renderShowroom(true, false);
};

$('srGrid').addEventListener('wheel', (e) => {
  const el = $('srGrid');
  if (el.scrollWidth <= el.clientWidth) return;
  if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
    el.scrollLeft += e.deltaY;
    e.preventDefault();
  }
}, { passive: false });

$('srGrid').onclick = (e) => {
  const itemId = e.target.closest('[data-sr-item]')?.dataset.srItem;
  if (!itemId) return;
  const wasOwned = (state.ownedFurniture ?? []).includes(itemId);
  const prev = state;
  const next = wasOwned
    ? equipRoomFurniture(cfg.roomFurniture, state, selectedShowroomRoom, itemId)
    : buyRoomFurniture(cfg, cfg.roomFurniture, state, itemId, selectedShowroomRoom, isConditionMet);
  if (next === state) return;
  state = next;
  persist();
  sfx.play(wasOwned ? 'paper_flip' : 'stamp_thud');
  const name = roomFurnTxt.items?.[itemId]?.label ?? itemId;
  $('srNote').textContent = wasOwned
    ? `จัดวาง "${name}" ในห้อง ${selectedShowroomRoom + 1} แล้ว!`
    : `ซื้อ "${name}" เข้าคลังและจัดวางในห้อง ${selectedShowroomRoom + 1} แล้ว!`;
  announceUnlocks(prev, state);
  rebuild();
  scene.commandManager({ type: 'room', roomIndex: selectedShowroomRoom, action: 'inspect', bark: managerBark('inspect') });
  renderHud();
  renderShowroom(true, false);
};

$('tabContract').onclick = () => { ledgerTab = 'contract'; sfx.play('paper_flip'); renderLedger(); pageFlip.flipIn($('panelContract'), { tier: 'tab', dir: 'back' }); };
$('tabExpand').onclick = () => { ledgerTab = 'expand'; sfx.play('paper_flip'); renderLedger(); pageFlip.flipIn($('panelExpand'), { tier: 'tab', dir: 'forward' }); };
$('tabCollection').onclick = () => { ledgerTab = 'collection'; sfx.play('paper_flip'); renderLedger(); pageFlip.flipIn($('panelCollection'), { tier: 'tab', dir: 'forward' }); };

$('panelCollection').onclick = (e) => {
  const tab = e.target.closest('[data-codex-tab]')?.dataset.codexTab;
  if (!tab || tab === codexSubTab) return;
  codexSubTab = tab;
  sfx.play('paper_flip');
  renderLedger();
  pageFlip.flipIn($('panelCollection').querySelector('.codex-grid'), { tier: 'tab', dir: tab === 'ghosts' ? 'forward' : 'back' });
};

function promptStartNewGamePlus() {
  if (!canStartNewGamePlus(cfg, state)) return;
  const nextCycle = (state.meta?.cycle ?? 0) + 1;
  const nextPct = Math.min(24, nextCycle * 8);
  const title = (ngTxt.confirmTitle ?? 'ยืนยันเริ่มรอบใหม่ NG+{nextCycle}').replaceAll('{nextCycle}', String(nextCycle));
  const lines = (ngTxt.confirmLines ?? [
    'สมุดตัวละคร, หน้าตาผู้จัดการ และฉากจบที่ปลดแล้วจะตามไปด้วย',
    'เงินสด, ห้องพัก, เฟอร์นิเจอร์ และทีมผีจะรีเซ็ตเริ่มใหม่ทั้งหมด',
    'ปลดล็อกสกิลวาร์ปผู้จัดการข้ามชั้นทันที + โบนัสเงิน & กลัว +{pct}%',
  ]).map((t) => t.replaceAll('{nextCycle}', String(nextCycle)).replaceAll('{pct}', String(nextPct)));
  const okLabel = (ngTxt.confirmBtn ?? 'เซ็นสัญญาขึ้นรอบ NG+{nextCycle}').replaceAll('{nextCycle}', String(nextCycle));
  closeOverlays();
  queueModal(title, lines, okLabel, () => {
    state = startNewGamePlus(cfg, state);
    clock = 0;
    persist();
    playCue('book_turn_slow', 'book_turn');
    pageFlip.sweepCurtain($('pageflipCurtain'), $('pageflipSheet'), {
      onMidFlip: () => {
        scene.setPlayerAvatar(state.playerAvatar);
        scene.setManagerWarp(isWarpActive(state));
        syncManagerSkillVisual();
        rebuild();
        renderHud();
        currentFloorKey = 'G';
        scene.focusFloor('G');
      },
      onDone: () => {
        playCue('page_settle', '');
        scene.commandManager({ type: 'counter', action: 'counter', forceWarp: true, bark: pickArr(ngTxt.warpBarks, 'ฟึ่บ! วาร์ปมาถึงแล้ว') });
      },
    });
    sfx.play('seal_break');
    showDevil((ngTxt.startedToast ?? 'เปิดรอบ NG+{cycle} แล้ว! สกิลวาร์ปข้ามชั้นพร้อมใช้งาน').replaceAll('{cycle}', String(state.meta.cycle)));
  });
}

$('panelContract').onclick = (e) => {
  const ngBtn = e.target.closest('[data-start-ngplus]');
  if (ngBtn && canStartNewGamePlus(cfg, state)) {
    promptStartNewGamePlus();
    return;
  }

  const end = e.target.closest('[data-ending]')?.dataset.ending;
  if (!end) return;
  closeOverlays();
  const prev = state;
  state = claimEnding(cfg, state, end);
  if (state !== prev) persist();
  openEpilogueBook(end);
  announceUnlocks(prev, state);
};

$('panelExpand').onclick = (e) => {
  const btn = e.target.closest('[data-buy-type]');
  if (!btn) return;
  const wanted = {
    type: btn.dataset.buyType,
    ...(btn.dataset.buyId ? { id: btn.dataset.buyId } : {}),
    ...(btn.dataset.buyRoom !== '' ? { roomIndex: Number(btn.dataset.buyRoom) } : {}),
  };
  const prev = state;
  const next = buy(cfg, state, wanted);
  if (next === state) return;
  state = next;
  persist();
  sfx.play('stamp_thud');
  announceUnlocks(prev, state);
  rebuild();
  if (wanted.type === 'room' || wanted.type === 'theme') {
    const barkKey = wanted.type === 'theme' ? 'theme_apply' : 'room_open';
    scene.commandManager({
      type: 'room',
      roomIndex: wanted.type === 'theme' ? (wanted.roomIndex ?? 0) : state.rooms - 1,
      action: 'inspect',
      bark: managerBark(barkKey),
    });
  }
  renderHud();
  renderLedger();
};

// ---- 4E. Manager's Private Room (Behind Floor G Counter) ----
const OFFICE_SLOT_LABELS = {
  wall: 'ผนัง',
  desk: 'โต๊ะ',
  lamp: 'โคมไฟ',
  corner: 'มุมพัก',
  shelf: 'ชั้นโชว์',
};

function formatOfficeBuffs(buff) {
  if (!buff) return '';
  const parts = [];
  if (buff.moneyPct) parts.push(`+${Math.round(buff.moneyPct * 100)}% เงิน`);
  if (buff.fearPct) parts.push(`+${Math.round(buff.fearPct * 100)}% กลัว`);
  if (buff.viralTipPct) parts.push(`+${Math.round(buff.viralTipPct * 100)}% ทิป`);
  if (buff.staminaRegen) parts.push(`+${buff.staminaRegen} แรงผี`);
  return parts.join(' · ');
}

function syncOfficeMirrorHitbox() {
  const sz = managerRoomArt.MANAGER_ROOM_SIZE ?? { w: 360, h: 310 };
  const toPct = (v, dim) => `${((v <= 1 ? v : v / dim) * 100).toFixed(3)}%`;
  const place = (btn, rect) => {
    if (!btn || !rect) return;
    btn.style.left = toPct(rect.x, sz.w);
    btn.style.top = toPct(rect.y, sz.h);
    btn.style.width = toPct(rect.w, sz.w);
    btn.style.height = toPct(rect.h, sz.h);
  };
  place(
    $('officeAvatarBtn'),
    managerRoomArt.MANAGER_ROOM_MIRROR_RECT ?? managerRoomArt.MIRROR_RECT ?? managerRoomArt.MANAGER_MIRROR_RECT,
  );
  place($('officeSkillCharmBtn'), managerRoomArt.SKILL_CHARM_RECT);
  place($('officeWarpCharmBtn'), managerRoomArt.WARP_CHARM_RECT);
}

let officeSkillPickerOpen = false;

function syncManagerSkillVisual() {
  const buffs = getManagerSkillBuffs(cfg, state);
  const def = (cfg.managerSkills?.skills ?? []).find((x) => x.id === buffs.equipped) ?? null;
  scene.setManagerWarp(isWarpActive(state));
  scene.setManagerSkillVisual(def
    ? { id: def.id, level: buffs.level, auraColor: def.auraColor, fxColor: def.fxColor }
    : { id: null, level: 0 });
}

function formatSkillTierBuff(tier) {
  if (!tier) return '';
  const parts = [];
  if (tier.moneyPct) parts.push(`เงิน +${Math.round(tier.moneyPct * 100)}%`);
  if (tier.viralTipPct) parts.push(`ทิป +${Math.round(tier.viralTipPct * 100)}%`);
  if (tier.phobiaBonusPct) parts.push(`ตรงจุดอ่อน +${Math.round(tier.phobiaBonusPct * 100)}%`);
  if (tier.nervePiercePct) parts.push(`ลดดื้อ -${Math.round(tier.nervePiercePct * 100)}%`);
  if (tier.staminaCostDelta) parts.push(`เหนื่อย ${tier.staminaCostDelta}/คืน`);
  if (tier.staminaRegen) parts.push(`ฟื้นแรง +${tier.staminaRegen}`);
  if (tier.specialGuestWeightPct) parts.push(`แขกพิเศษ +${Math.round(tier.specialGuestWeightPct * 100)}%`);
  if (tier.reviewMoneyBonusPct) parts.push(`โบนัสรีวิว +${Math.round(tier.reviewMoneyBonusPct * 100)}%`);
  if (tier.buildDiscountPct) parts.push(`ลดราคาสร้าง -${Math.round(tier.buildDiscountPct * 100)}%`);
  if (tier.ghostCapBonus) parts.push(`โควตาผี +${tier.ghostCapBonus}`);
  return parts.join(' · ');
}

function cssHexFrom0x(v, fb = '#ffd666') {
  return typeof v === 'string' && v.startsWith('0x') ? `#${v.slice(2)}` : fb;
}

function renderManagerSkillBar() {
  const ui = managerSkillsTxt.ui ?? {};
  const skTxt = managerSkillsTxt.skills ?? {};
  const slotNames = managerSkillsTxt.slotNames ?? OFFICE_SLOT_LABELS;
  const buffs = getManagerSkillBuffs(cfg, state);
  const unlockedList = unlockedManagerSkills(cfg, state);
  const eqDef = (cfg.managerSkills?.skills ?? []).find((x) => x.id === buffs.equipped) ?? null;

  // Live aura preview behind the standing mirror in Manager's Room
  const auraEl = $('officeAuraPreview');
  if (auraEl) {
    if (eqDef) {
      const hex = cssHexFrom0x(eqDef.auraColor);
      auraEl.style.background = `radial-gradient(circle, ${hex} 0%, transparent 70%)`;
      auraEl.classList.add('is-on');
    } else {
      auraEl.classList.remove('is-on');
    }
  }

  const eqName = eqDef
    ? `${skTxt[eqDef.id]?.name ?? eqDef.id} Lv.${buffs.level}`
    : (unlockedList.length ? (ui.noneSelected ?? 'เลือกสกิลติดตัว') : (ui.noneEquipped ?? 'ยังไม่ปลด · ซื้อของแต่งห้อง'));
  const slotIconId = eqDef?.id ?? unlockedList[0]?.id ?? 'golden_bell';
  const dotColor = eqDef ? cssHexFrom0x(eqDef.auraColor) : '#8c80a2';

  const warpUnlocked = isWarpUnlocked(state);
  const warpActive = isWarpActive(state);
  const warpStateText = !warpUnlocked
    ? (ui.warpLocked ?? 'ล็อก NG+')
    : (warpActive ? (ui.warpOn ?? 'ซ้อนอยู่') : (ui.warpOff ?? 'ปิดไว้'));

  // Diegetic wall-mounted skill charm (right of mirror) & NG+ warp key (left of mirror)
  const skillCharmBtn = $('officeSkillCharmBtn');
  const skillCharmImg = $('officeSkillCharmImg');
  if (skillCharmBtn && skillCharmImg) {
    if (eqDef && buffs.level > 0) {
      skillCharmImg.src = managerSkillCharmUrl(eqDef.id, buffs.level);
      skillCharmBtn.hidden = false;
      skillCharmBtn.setAttribute('aria-label', `แตะเพื่อเปลี่ยนสกิล (${eqName})`);
      skillCharmBtn.setAttribute('aria-expanded', String(officeSkillPickerOpen));
    } else {
      skillCharmBtn.hidden = true;
    }
  }
  const warpCharmBtn = $('officeWarpCharmBtn');
  const warpCharmImg = $('officeWarpCharmImg');
  if (warpCharmBtn && warpCharmImg) {
    if (warpUnlocked) {
      warpCharmImg.src = managerSkillCharmUrl('warp', 3);
      warpCharmBtn.hidden = false;
      warpCharmBtn.classList.toggle('is-off', !warpActive);
      warpCharmBtn.setAttribute('aria-pressed', String(warpActive));
    } else {
      warpCharmBtn.hidden = true;
    }
  }

  $('officeSkillBar').innerHTML = `
    <button class="mskill-slot-btn ${officeSkillPickerOpen ? 'is-open' : ''}" data-mskill-toggle="1" type="button" aria-expanded="${officeSkillPickerOpen}">
      <img class="mskill-slot-thumb" src="${managerSkillIconUrl(slotIconId)}" alt="">
      <span class="mskill-slot-meta">
        <span class="mskill-slot-kicker"><span class="mskill-dot" style="background:${dotColor}"></span>${ui.slotLabel ?? 'สกิลบนตึก (1/1)'}</span>
        <span class="mskill-slot-name">${eqName}</span>
      </span>
      <span class="mskill-slot-pill">${officeSkillPickerOpen ? 'พับเก็บ' : 'เปลี่ยน'}</span>
    </button>
    <button class="mskill-warp-btn ${warpUnlocked ? 'is-unlocked' : ''} ${warpUnlocked && !warpActive ? 'is-off' : ''}" data-mskill-warp="1" type="button" ${warpUnlocked ? '' : 'disabled'}>
      <span class="mskill-warp-label">${ui.warpShort ?? 'วาร์ป NG+'}</span>
      <span class="mskill-warp-state">${warpStateText}</span>
    </button>
  `;

  const picker = $('officeSkillPicker');
  picker.hidden = !officeSkillPickerOpen;
  if (!officeSkillPickerOpen) return;

  const maxLv = cfg.managerSkills?.maxLevel ?? 3;
  picker.innerHTML = `
    <div class="mskill-picker-head">
      <span class="mskill-picker-title">${ui.pickerTitle ?? 'เปลี่ยนสกิลติดตัวบนตึก (1/1)'}</span>
      <p class="mskill-picker-sub">${ui.pickerSubtitle ?? ''}</p>
    </div>
    <div class="mskill-picker-list">
      ${(cfg.managerSkills?.skills ?? []).map((sk) => {
        const t = skTxt[sk.id] ?? {};
        const lv = managerSkillLevel(cfg, state, sk.id);
        const isEq = buffs.equipped === sk.id;
        const curTier = lv > 0 ? sk.levels[lv - 1] : null;
        const nextTier = lv < maxLv ? sk.levels[lv] : null;
        const buffLine = curTier
          ? `ขั้น ${lv}: ${formatSkillTierBuff(curTier)}${nextTier ? ` → ขั้น ${lv + 1}: ${formatSkillTierBuff(nextTier)}` : ' (สูงสุด)'}`
          : `ขั้น 1: ${formatSkillTierBuff(nextTier)}`;
        const slotLabel = slotNames[sk.slot] ?? sk.slot;
        const btnLabel = lv <= 0
          ? (ui.lockedBtn ?? 'ซื้อของหมวด{slot}ก่อน').replace('{slot}', slotLabel)
          : (isEq ? (ui.unequipBtn ?? 'ถอดออก') : (ui.equipBtn ?? 'ใช้สกิลนี้'));
        return `
          <article class="mskill-card ${isEq ? 'is-equipped' : ''} ${lv <= 0 ? 'is-locked' : ''}">
            <div class="mskill-card-row">
              <img class="mskill-card-thumb" src="${managerSkillIconUrl(sk.id)}" alt="">
              <div class="mskill-card-info">
                <div class="mskill-card-title">
                  <span class="mskill-dot" style="background:${cssHexFrom0x(sk.auraColor)}"></span>
                  <span class="mskill-name">${t.name ?? sk.id}</span>
                  <span class="mskill-pips">Lv.${lv}/${maxLv}</span>
                </div>
                <p class="mskill-visual">${t.visual ?? ''}</p>
              </div>
            </div>
            <p class="mskill-buff-line">${buffLine}</p>
            <button class="mroom-action-btn ${isEq ? 'is-active' : (lv > 0 ? 'is-equip' : '')}" data-mskill-eq="${sk.id}" type="button" ${lv > 0 ? '' : 'disabled'}>${btnLabel}</button>
          </article>`;
      }).join('')}
    </div>
  `;
}

function renderManagerRoom(pop = false, stealthThumbs = false, resetScroll = false) {
  const mr = state.managerRoom ?? { owned: [], equipped: {} };
  const ownedSet = new Set(mr.owned ?? []);
  const buffs = getManagerRoomBuffs(cfg.managerRoom, state);

  $('officeTitle').textContent = officeTxt.ui?.title ?? 'ห้องพักผู้จัดการ';
  syncOfficeMirrorHitbox();
  const stageImg = $('officeStageImg');
  stageImg.src = managerRoomUrl(mr.equipped);
  if (pop) {
    stageImg.classList.remove('is-pop');
    void stageImg.offsetWidth;
    stageImg.classList.add('is-pop');
  }

  renderManagerSkillBar();

  // 5 slot tabs
  const slots = cfg.managerRoom?.slots ?? MANAGER_ROOM_SLOTS;
  $('officeTabs').innerHTML = slots.map((slot) => {
    const label = OFFICE_SLOT_LABELS[slot] ?? officeTxt.slots?.[slot] ?? slot;
    return `<button class="mroom-tab ${officeSlotTab === slot ? 'is-active' : ''}" data-office-slot="${slot}" type="button" role="tab" aria-selected="${officeSlotTab === slot}">${label}</button>`;
  }).join('');

  // Live active buff pills
  const pills = [];
  if (buffs.moneyPct) pills.push(`<span class="mroom-buff-pill is-money">เงิน +${Math.round(buffs.moneyPct * 100)}%</span>`);
  if (buffs.fearPct) pills.push(`<span class="mroom-buff-pill is-fear">กลัว +${Math.round(buffs.fearPct * 100)}%</span>`);
  if (buffs.viralTipPct) pills.push(`<span class="mroom-buff-pill is-tip">ทิป +${Math.round(buffs.viralTipPct * 100)}%</span>`);
  if (buffs.staminaRegen) pills.push(`<span class="mroom-buff-pill is-regen">ฟื้นแรงผี +${buffs.staminaRegen}</span>`);
  $('officeBuffs').innerHTML = pills.length ? pills.join('') : '<span class="mroom-buff-pill">ยังไม่มีบัฟ · เลือกแต่งห้องได้เลย</span>';

  const slotSkill = skillForRoomSlot(cfg.managerSkills, officeSlotTab);
  const slotSkillName = slotSkill ? (managerSkillsTxt.skills?.[slotSkill.id]?.name ?? slotSkill.id) : '';
  const slotSkillColor = slotSkill ? cssHexFrom0x(slotSkill.auraColor) : '#ffd666';

  const items = (cfg.managerRoom?.items ?? []).filter((it) => it.slot === officeSlotTab);
  $('officeGrid').innerHTML = items.map((it) => {
    const txt = officeTxt.items?.[it.id] ?? {};
    const name = txt.label ?? it.label ?? it.id;
    const desc = txt.desc ?? it.desc ?? '';
    const isOwned = ownedSet.has(it.id);
    const isEquipped = mr.equipped?.[it.slot] === it.id;
    const isUnlocked = isManagerRoomItemUnlocked(cfg, state, it, isConditionMet);
    const cur = it.currency === 'fear' ? 'fear' : 'money';
    const curLabel = cur === 'fear' ? 'กลัว' : '฿';
    const canAfford = (state.wallet?.[cur] ?? 0) >= (it.cost ?? 0);
    const buffStr = formatOfficeBuffs(it.buff) || 'ของเริ่มต้น';
    const skillBadge = !it.starter && slotSkill
      ? `<span class="mskill-item-badge"><span class="mskill-dot" style="background:${slotSkillColor}"></span>สกิล: ${slotSkillName}</span>`
      : '';

    let actionLabel = '';
    let btnClass = 'mroom-action-btn';
    let disabled = false;
    if (isEquipped) {
      actionLabel = officeTxt.ui?.equipped ?? 'ใช้งานอยู่';
      btnClass += ' is-active';
      disabled = true;
    } else if (isOwned) {
      actionLabel = officeTxt.ui?.equip ?? 'เลือกใช้';
      btnClass += ' is-equip';
    } else if (!isUnlocked) {
      actionLabel = txt.unlockHint ?? it.unlockHint ?? 'ล็อกอยู่';
      btnClass += ' is-locked';
      disabled = true;
    } else if ((it.cost ?? 0) <= 0) {
      actionLabel = officeTxt.ui?.claimFree ?? 'รับฟรี';
      btnClass += ' is-equip';
    } else {
      actionLabel = `ซื้อ ${short(it.cost)} ${curLabel}`;
      btnClass += canAfford ? ' is-buy' : ' is-unaffordable';
      disabled = !canAfford;
    }

    const cardState = isEquipped ? 'is-equipped' : (!isOwned && !isUnlocked ? 'is-locked' : '');
    const thumbAttr = stealthThumbs
      ? `data-thumb-id="${it.id}" style="background:#352b4f"`
      : `src="${managerItemThumbUrl(it.id)}"`;
    return `
      <article class="mroom-item ${cardState}">
        <div class="mroom-item-top">
          <img class="mroom-thumb" ${thumbAttr} alt="${name}">
          <div class="mroom-item-meta">
            <span class="mroom-item-name">${name}</span>
            <span class="mroom-item-buff">${buffStr}</span>
          </div>
        </div>
        ${skillBadge}
        <p class="mroom-item-desc">${desc}</p>
        <button class="${btnClass}" data-office-item="${it.id}" type="button" ${disabled ? 'disabled' : ''}>${actionLabel}</button>
      </article>`;
  }).join('');
  if (resetScroll) $('officeGrid').scrollLeft = 0;

  if (stealthThumbs) {
    const thumbEls = [...$('officeGrid').querySelectorAll('img[data-thumb-id]')];
    const tasks = thumbEls.map((el) => () => {
      if (!el.isConnected) return;
      el.src = managerItemThumbUrl(el.dataset.thumbId);
      el.removeAttribute('data-thumb-id');
    });
    pageFlip.runStealthBatch(tasks, {
      perFrame: 2,
      onDone: () => { if (activeOverlay === 'office') playCue('page_settle', ''); },
    });
  }
}

$('srTabOffice').onclick = () => { officeSkillPickerOpen = false; openOverlay('office'); };
$('ofTabGuests').onclick = () => openOverlay('showroom');
$('closeOffice').onclick = () => { officeSkillPickerOpen = false; closeOverlays(true); };
function toggleOfficeSkillPicker() {
  officeSkillPickerOpen = !officeSkillPickerOpen;
  playCue('charm_equip', 'paper_flip');
  renderManagerSkillBar();
}
function toggleOfficeWarp() {
  const next = toggleManagerWarp(state);
  if (next === state) return;
  state = next;
  persist();
  playCue(isWarpActive(state) ? 'warp_whoosh' : 'charm_equip', 'paper_flip');
  syncManagerSkillVisual();
  if (isWarpActive(state)) {
    scene.commandManager({ type: 'counter', action: 'counter', forceWarp: true, bark: pickArr(ngTxt.warpBarks, 'ฟึ่บ! วาร์ปมาถึงแล้ว') });
  }
  renderManagerSkillBar();
}
$('officeSkillBar').onclick = (e) => {
  if (e.target.closest('[data-mskill-toggle]')) {
    toggleOfficeSkillPicker();
    return;
  }
  if (e.target.closest('[data-mskill-warp]')) {
    toggleOfficeWarp();
  }
};
$('officeSkillCharmBtn').onclick = toggleOfficeSkillPicker;
$('officeWarpCharmBtn').onclick = toggleOfficeWarp;
$('officeSkillPicker').onclick = (e) => {
  const eqId = e.target.closest('[data-mskill-eq]')?.dataset.mskillEq;
  if (!eqId) return;
  const target = state.managerSkills?.equipped === eqId ? null : eqId;
  const next = equipManagerSkill(cfg, state, target);
  if (next === state) return;
  state = next;
  persist();
  playCue('charm_equip', 'paper_flip');
  syncManagerSkillVisual();
  if (target) {
    const bark = pickArr(managerSkillsTxt.skills?.[target]?.barks, 'สกิลพร้อมใช้งาน!');
    scene.triggerManagerSkillFx(bark);
  }
  officeSkillPickerOpen = false;
  renderHud();
  renderManagerSkillBar();
};
$('officeAvatarBtn').onclick = () => {
  sfx.unlock();
  sfx.play('paper_flip');
  openCreator(false);
};
syncOfficeMirrorHitbox();

$('officeGrid').addEventListener('wheel', (e) => {
  const el = $('officeGrid');
  if (el.scrollWidth <= el.clientWidth) return;
  if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
    el.scrollLeft += e.deltaY;
    e.preventDefault();
  }
}, { passive: false });

$('officeTabs').onclick = (e) => {
  const slot = e.target.closest('[data-office-slot]')?.dataset.officeSlot;
  if (!slot || slot === officeSlotTab) return;
  officeSlotTab = slot;
  sfx.play('paper_flip');
  renderManagerRoom(false, false, true);
};

$('officeGrid').onclick = (e) => {
  const itemId = e.target.closest('[data-office-item]')?.dataset.officeItem;
  if (!itemId) return;
  const ownedBefore = new Set(state.managerRoom?.owned ?? []);
  const itemDef = (cfg.managerRoom?.items ?? []).find((x) => x.id === itemId);
  let next = ownedBefore.has(itemId)
    ? equipManagerRoomItem(cfg.managerRoom, state, itemId)
    : buyManagerRoomItem(cfg, cfg.managerRoom, state, itemId, isConditionMet);
  if (next === state) return;
  const wasNewBuy = !ownedBefore.has(itemId);
  if (wasNewBuy && itemDef?.slot) {
    next = syncManagerSkillAfterRoomBuy(cfg, next, itemDef.slot);
  }
  state = next;
  persist();
  sfx.play(wasNewBuy ? 'stamp_thud' : 'paper_flip');
  syncManagerSkillVisual();
  if (wasNewBuy) {
    const sk = skillForRoomSlot(cfg.managerSkills, itemDef?.slot);
    if (sk && state.managerSkills?.equipped === sk.id) {
      const bark = pickArr(managerSkillsTxt.skills?.[sk.id]?.barks, 'สกิลพร้อมใช้งาน!');
      scene.triggerManagerSkillFx(bark);
    }
    const remark = pickArr(officeTxt.devilRemarks, 'แต่งห้องสวยเชียวนะ อย่าลืมยอดส่วยคืนนี้ล่ะ');
    $('officeNote').textContent = `“${remark}”`;
  }
  renderHud();
  renderManagerRoom(true);
};

// ---- Main Game Loop ----
let pendingNightChaos = null;
let nightChaosCheckedNight = -1;

$('chaosAlertBtn').onclick = () => {
  if (!pendingNightChaos) return;
  const ev = pendingNightChaos;
  pendingNightChaos = null;
  $('chaosAlertBtn').hidden = true;
  sfx.unlock();
  sfx.play('paper_flip');
  queueChaosEventModal(ev);
};

scene.setPlayerAvatar(state.playerAvatar);
syncManagerSkillVisual();
rebuild();
renderHud();
scene.focusFloor('G');

if (!saved || !state.playerAvatar?.created) {
  paused = true;
  if (shouldAutoPlayIntro(saved, state, window.localStorage)) {
    openIntroCutscene('onboarding');
  } else {
    openCreator(true);
  }
} else if (shouldAutoStartGuide(state, window.localStorage)) {
  guideState = restartGuide(guideState);
  renderGuide();
}

cloud.start();

app.ticker.add((t) => {
  const dt = Math.min(0.05, t.deltaMS / 1000);
  askAboutCloud();
  scene.update(dt, isPaused() ? 1 : timeSpeed);
  if (devilAge > 0 && (devilAge -= dt) <= 0) $('devilToast').hidden = true;
  announceGearNews();
  if (isPaused()) return;

  clock += dt * timeSpeed;
  const progress = Math.min(1, clock / cfg.nightSeconds);
  $('clock').style.transform = `scaleX(${progress})`;
  scene.setTime(progress);
  sfx.setTime?.(progress);

  while (events.length && clock >= events[0].at) {
    const ev = events.shift();
    scene.scare(ev.room, ev.ghostUid, ev.label, ev.matched, {
      ghostType: ev.ghostType,
      skillTriggered: ev.skillTriggered,
      skillTag: ev.skillTag,
    });
    scareCombo = (clock - lastScareAt) <= 2.6 ? Math.min(8, scareCombo + 1) : 1;
    lastScareAt = clock;
    if (typeof sfx.playScare === 'function') {
      sfx.playScare({
        ghostType: ev.ghostType,
        matched: ev.matched,
        skillTriggered: ev.skillTriggered,
        combo: scareCombo,
      });
    } else {
      sfx.play(ev.matched || ev.skillTriggered ? 'scare_match' : 'scare');
    }
  }

  if (progress >= 0.45 && nightChaosCheckedNight !== state.night) {
    nightChaosCheckedNight = state.night;
    const nightEv = pickNightChaosEvent(chaosEventsCfg, state);
    if (nightEv) {
      pendingNightChaos = nightEv;
      $('chaosAlertText').textContent = `${nightEv.title} · แตะจัดการ`;
      $('chaosAlertBtn').hidden = false;
      playCue('event_chaos', 'bell_ding');
    }
  }

  if (clock >= cfg.nightSeconds) {
    clock = 0;
    scareCombo = 0;
    lastScareAt = -Infinity;
    pendingNightChaos = null;
    $('chaosAlertBtn').hidden = true;
    const prevState = state;
    const prevSeals = state.seals;
    const prevMoney = state.wallet.money;
    const prevFear = state.wallet.fear;
    const prevEvDef = activeEventDef(eventsCfg, prevState);
    const prevEvId = prevState.activeEvent?.id ?? null;
    const prevGuestIds = guestTiersForState(cfg, prevState);
    const prevNightRes = nightResult(cfg, prevState, prevEvDef);
    state = runNight(cfg, state, eventsCfg);
    const lcRes = processNightLateChallenges(cfg, lateChallengesCfg, prevState, state, prevNightRes);
    state = lcRes.state;
    const moneyGain = Math.max(0, state.wallet.money - prevMoney);
    const fearGain = Math.max(0, state.wallet.fear - prevFear);
    const bountyMoney = lcRes.completedChallenge?.reward?.moneyBonus ?? 0;
    const betPayout = Math.max(0, moneyGain - prevNightRes.money - bountyMoney);
    const review = pickNightReview(phase1Deals, state, prevGuestIds, {
      roomStays: prevState.roomStays,
      quirksCfg: cfg.guestQuirks,
    });
    if (review) state = recordNightReview(state, review);
    const dealOffer = pickNightDeal(phase1Deals, state);
    const dayChaos = pickDayChaosEvent(chaosEventsCfg, state, { hasDealPending: Boolean(dealOffer) });
    const banterHit = !dealOffer && !dayChaos ? pickGhostBanter(ghostBanterCfg, state) : null;
    persist();
    cloud.onNewNight();
    scene.payday(`+${fmt(moneyGain)} ฿`);
    sfx.play('night_payday');
    playCue('book_turn_slow', 'book_turn');
    pageFlip.sweepCurtain($('pageflipCurtain'), $('pageflipSheet'), {
      onMidFlip: () => {
        rebuild();
        renderHud();
        scene.startNightWalk();
      },
      onDone: () => {
        scene.kickBookBounce(1);
        playCue('page_settle', '');
        if ($('creatorModal').hidden) {
          queueNightSummaryModal({
            night: state.night,
            moneyGain,
            fearGain,
            betPayout,
            fulfilledRequests: prevNightRes.fulfilledRequests ?? 0,
            eventLabel: prevEvDef?.label ?? null,
            review,
            hasDealNext: Boolean(dealOffer),
            hasChaosNext: Boolean(dayChaos),
            hasBanterNext: Boolean(banterHit),
            completedChallenge: lcRes.completedChallenge,
            imbalance: lcRes.imbalance,
          });
          if (lcRes.completedChallenge) {
            sfx.playJuice?.(lcRes.completedChallenge.challenge.juice);
            showDevil(lcRes.completedChallenge.challenge.completeText);
          } else if (lcRes.imbalance?.justTriggered) {
            sfx.playJuice?.(lcRes.imbalance.juice);
            showDevil(lcRes.imbalance.devilLine || `${lcRes.imbalance.shortLabel} — ${lcRes.imbalance.hint}`);
          } else if (lcRes.newChallenge) {
            showOnceHint('first_late_bounty', () => openOverlay('ledger'));
          }
          if (dealOffer) queueDevilDealModal(dealOffer);
          else if (dayChaos) queueChaosEventModal(dayChaos);
          else if (banterHit) queueGhostBanterModal(banterHit);
        }
      },
    });
    if (state.seals > prevSeals) {
      sfx.play('seal_break');
      queueModal(`ส่งส่วยงวดที่ ${state.seals} ผ่านแล้ว!`, [pick(`seal_${state.seals}`)], 'ลุยต่อ');
    }
    announceUnlocks(prevState, state);
    const newEv = activeEventDef(eventsCfg, state);
    if (newEv && newEv.id !== prevEvId) {
      if (newEv.id === 'thunderstorm') playCue('event_rain', '');
      else if (newEv.id === 'power_outage') playCue('event_blackout', '');
      const msg = newEv.groupCheckIn
        ? `${newEv.label} มาแล้ว! แตะเคาน์เตอร์รับกรุ๊ปทัวร์เลย`
        : `คืนพิเศษ: ${newEv.label}${newEv.shortEffect ? ` — ${newEv.shortEffect}` : ''}`;
      showDevil(msg);
    } else if (!dealOffer && Math.random() < 0.35) {
      const trig = devilTrigger(cfg, state);
      if (trig) showDevil(pick(trig));
    }
  }
});

scene.setGrain(quality.level.grain);

// Pages draw their pictures on first open, which froze slow phones for a moment. Draw the big ones
// now, before the building moves, and the small ones one at a time while the player is not touching it.
{
  showroomBackdropUrl();
  counterSceneUrls('guest', activeEventDef(eventsCfg, state) ? 'holiday' : null);
  counterSceneUrls('ghost');
  const steps = (cfg.roomFurniture?.items ?? []).filter((it) => it.slot === 'wall').map((it) => () => roomFurnArt?.roomFurnitureThumbUrl?.(it.id));
  const idle = window.requestIdleCallback ?? ((fn) => setTimeout(fn, 60));
  const next = () => idle(() => {
    if (!pointers.size && activeOverlay === null) { try { steps.shift()?.(); } catch { steps.length = 0; } }
    if (steps.length) setTimeout(next, 150);
  });
  setTimeout(next, 2500);
}
