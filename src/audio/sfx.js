// Oops! Haunted Hotel : procedural tactile paper-cut audio (Web Audio, zero assets).
// API: createSfx() -> {
//   unlock(), play(cue, opts?), playJuice(juiceOrCue),
//   playScare({ ghostType, matched, skillTriggered, combo }),
//   playCombo(step), getGhostSkillCue(ghostType),
//   setMuted(bool), isMuted(), setVolume(0..1), getVolume(),
//   setTime(0..1), setAmbient(bool), isAmbientEnabled(),
//   setBgm(bool), isBgmEnabled(), setBgmMode(mode), getBgmMode(),
//   listCues()
// }
// Unknown cues and calls before unlock() are silent and never throw.

const MUTE_KEY = 'oopsHotel.sfx.muted';
const VOL_KEY = 'oopsHotel.sfx.volume';
const AMB_KEY = 'oopsHotel.sfx.ambient';
const BGM_KEY = 'oopsHotel.sfx.bgm';
const MAX_VOICES = 8;        // total one-shot cues sounding at once
const MASTER = 0.8;          // headroom before the limiter
const AMBIENT_LEVEL = 0.055; // gentle wind/room bed under SFX
const BGM_LEVEL = 0.032;     // warm wooden music-box bed (opt-in, low fatigue)
const UNLOCK_GRACE = 600;    // ms: resume() is async, keep cues fired in the first tap

// gain = loudness of the cue, cooldown in ms, max = same cue overlapping,
// priority cues still play when MAX_VOICES is reached.
const CUES = {
  // Core v0.2 cues (kept 100% compatible)
  night_start:  { gain: 0.55, cooldown: 1500, max: 1, dur: 1.8,  priority: true },
  coin:         { gain: 0.30, cooldown: 70,   max: 3, dur: 0.25 },
  scare:        { gain: 0.50, cooldown: 180,  max: 2, dur: 0.55 },
  buy:          { gain: 0.50, cooldown: 120,  max: 2, dur: 0.45 },
  page_flip:    { gain: 0.35, cooldown: 120,  max: 2, dur: 0.30 },
  seal_break:   { gain: 0.70, cooldown: 600,  max: 1, dur: 1.10, priority: true },
  devil_note:   { gain: 0.45, cooldown: 500,  max: 1, dur: 0.80, priority: true },
  error:        { gain: 0.35, cooldown: 250,  max: 1, dur: 0.25 },
  ending:       { gain: 0.55, cooldown: 3000, max: 1, dur: 3.00, priority: true },

  // Compatibility aliases & fixes for main.js cues
  scare_basic:  { gain: 0.48, cooldown: 180,  max: 2, dur: 0.55 },
  night_payday: { gain: 0.46, cooldown: 350,  max: 1, dur: 0.65, priority: true },
  tap:          { gain: 0.24, cooldown: 65,   max: 3, dur: 0.09 },

  // Phase 1 tactile paper-cut & narrative JSON cues
  paper_flip:   { gain: 0.35, cooldown: 120,  max: 2, dur: 0.30 },
  paper_rustle: { gain: 0.28, cooldown: 140,  max: 2, dur: 0.26 },
  stamp_thud:   { gain: 0.55, cooldown: 180,  max: 2, dur: 0.38, priority: true },
  bell_ding:    { gain: 0.42, cooldown: 120,  max: 2, dur: 0.55 },
  ui_tap:       { gain: 0.24, cooldown: 65,   max: 3, dur: 0.09 },
  popup_open:   { gain: 0.38, cooldown: 150,  max: 2, dur: 0.32 },
  cash_burst:   { gain: 0.44, cooldown: 220,  max: 2, dur: 0.52 },
  scare_match:  { gain: 0.54, cooldown: 180,  max: 2, dur: 0.65 },
  ghost_rest:   { gain: 0.30, cooldown: 200,  max: 2, dur: 0.38 },
  ghost_wake:   { gain: 0.34, cooldown: 200,  max: 2, dur: 0.36 },
  floor_scroll: { gain: 0.18, cooldown: 220,  max: 1, dur: 0.16 },

  // Book page-flip transition cues (fast card flip + slow stealth-load flip & settle)
  book_turn:      { gain: 0.36, cooldown: 180,  max: 1, dur: 0.28 },
  book_close:     { gain: 0.30, cooldown: 160,  max: 1, dur: 0.22 },
  book_turn_slow: { gain: 0.34, cooldown: 320,  max: 1, dur: 0.52 },
  page_settle:    { gain: 0.26, cooldown: 140,  max: 1, dur: 0.12 },

  // Opening cutscene tactile paper-cut cues
  cutscene_quill:        { gain: 0.34, cooldown: 220,  max: 1, dur: 0.42 },
  cutscene_thunder_soft: { gain: 0.42, cooldown: 1200, max: 1, dur: 1.35, priority: true },
  cutscene_door_creak:   { gain: 0.36, cooldown: 600,  max: 1, dur: 0.58 },

  // Ghost skill groups (4 personalities) + combo pitch escalation
  scare_skill_chime:   { gain: 0.48, cooldown: 160, max: 2, dur: 0.56 },
  scare_skill_glass:   { gain: 0.46, cooldown: 160, max: 2, dur: 0.54 },
  scare_skill_scratch: { gain: 0.48, cooldown: 160, max: 2, dur: 0.48 },
  scare_skill_stamp:   { gain: 0.52, cooldown: 180, max: 2, dur: 0.52, priority: true },
  combo_pop:           { gain: 0.42, cooldown: 90,  max: 3, dur: 0.34 },

  // Manager skills, warp & night/chaos event cues
  warp_whoosh:    { gain: 0.42, cooldown: 200, max: 2, dur: 0.42 },
  charm_equip:    { gain: 0.36, cooldown: 140, max: 2, dur: 0.34 },
  event_rain:     { gain: 0.38, cooldown: 600, max: 1, dur: 0.95 },
  event_blackout: { gain: 0.46, cooldown: 600, max: 1, dur: 0.72, priority: true },
  event_chaos:    { gain: 0.48, cooldown: 500, max: 1, dur: 0.68, priority: true },
};

// Map all 10 ghost types to their 4 tactile skill SFX groups.
export const GHOST_SKILL_CUE = Object.freeze({
  ghost_basic:    'scare_skill_scratch', // Billy
  ghost_cat:      'scare_skill_scratch', // Midnight
  ghost_musicbox: 'scare_skill_chime',   // Melody
  ghost_mid:      'scare_skill_chime',   // Madame Velvet
  ghost_doll:     'scare_skill_scratch', // Dolly
  ghost_bellboy:  'scare_skill_chime',   // Mr. Bell
  ghost_mirror:   'scare_skill_glass',   // Mira
  ghost_maid:     'scare_skill_scratch', // Mrs. Dusty
  ghost_boss:     'scare_skill_glass',   // Lord Grave
  ghost_devil:    'scare_skill_stamp',   // Count Debit
});

// Procedural music-box / lounge waltz patterns (frequencies in Hz, 0 = rest).
// Trailing rests give natural breathing pauses between phrases so the loop never fatigues the ear.
const BGM_PATTERNS = {
  // Warm quirky hotel lobby waltz (3/4 feel, cozy comedic charm + 4-step breathing rest)
  lobby: {
    stepMs: 420,
    melody: [392.0, 0, 466.16, 523.25, 0, 466.16, 392.0, 349.23, 392.0, 0, 311.13, 0, 0, 0, 0, 0],
    bass:   [130.81, 0, 0, 196.0, 0, 0, 155.56, 0, 0, 146.83, 0, 0, 0, 0, 0, 0],
    bright: 0.85,
  },
  // Playful haunted music-box tiptoe during night scares (+ 4-step breathing rest)
  night: {
    stepMs: 360,
    melody: [440.0, 523.25, 659.25, 0, 622.25, 523.25, 440.0, 0, 392.0, 493.88, 587.33, 0, 0, 0, 0, 0],
    bass:   [110.0, 0, 0, 164.81, 0, 0, 130.81, 0, 0, 123.47, 0, 0, 0, 0, 0, 0],
    bright: 1.0,
  },
  // Sparse storybook waltz for opening/epilogue cutscenes (+ 4-step breathing rest)
  cutscene: {
    stepMs: 500,
    melody: [329.63, 0, 392.0, 0, 493.88, 0, 440.0, 0, 392.0, 0, 329.63, 0, 0, 0, 0, 0],
    bass:   [110.0, 0, 0, 0, 146.83, 0, 0, 0, 130.81, 0, 0, 0, 0, 0, 0, 0],
    bright: 0.75,
  },
  // Cheeky mischief loop for chaos events / devil deals (+ 4-step breathing rest)
  chaos: {
    stepMs: 290,
    melody: [440.0, 466.16, 523.25, 466.16, 440.0, 0, 392.0, 415.30, 440.0, 0, 329.63, 0, 0, 0, 0, 0],
    bass:   [110.0, 0, 164.81, 0, 110.0, 0, 146.83, 0, 110.0, 0, 123.47, 0, 0, 0, 0, 0],
    bright: 0.9,
  },
};

const VALID_BGM_MODES = new Set(['lobby', 'night', 'cutscene', 'chaos', 'silent']);

const rand = (min, max) => min + Math.random() * (max - min);
const clamp01 = (v) => Math.min(1, Math.max(0, v));
const clock = () => globalThis.performance?.now?.() ?? Date.now();

function load(key) {
  try { return globalThis.localStorage.getItem(key); } catch { return null; }
}

function save(key, value) {
  try { globalThis.localStorage.setItem(key, value); } catch { /* private mode */ }
}

export function createSfx() {
  let ctx = null;
  let master = null;
  let noiseBuffer = null;
  let unlockedAt = 0;
  let muted = load(MUTE_KEY) === '1';
  const storedVolume = parseFloat(load(VOL_KEY));
  let volume = Number.isFinite(storedVolume) ? clamp01(storedVolume) : 1;
  let ambientEnabled = load(AMB_KEY) !== '0';
  // Opt-in by default so players start with calm paper SFX + soft room wind without synth fatigue.
  let bgmEnabled = load(BGM_KEY) === '1';
  let bgmMode = 'lobby';
  let suspendedByLifecycle = false;
  let ambient = null;
  let bgmBus = null;
  let bgmTimer = null;
  let bgmStep = 0;
  let nightProgress = 0;
  const lastPlayed = new Map();
  let voices = [];

  const hidden = () => globalThis.document?.hidden === true;

  function resume() {
    if (ctx && ctx.state !== 'running' && ctx.state !== 'closed' && !hidden()) {
      ctx.resume()?.catch(() => {});
    }
  }

  function applyLevel() {
    if (!master) return;
    const t = ctx.currentTime;
    master.gain.cancelScheduledValues(t);
    master.gain.setTargetAtTime(muted ? 0 : MASTER * volume, t, 0.015);
    applyAmbientState();
    applyBgmState();
  }

  function applyAmbientState() {
    if (!ambient || !ctx) return;
    const t = ctx.currentTime;
    const on = ambientEnabled && !muted && volume > 0 && !hidden();
    ambient.gain.gain.cancelScheduledValues(t);
    ambient.gain.gain.setTargetAtTime(on ? AMBIENT_LEVEL : 0.0001, t, 0.25);
  }

  function applyAmbientTone(progress) {
    if (!ambient || !ctx) return;
    const p = clamp01(progress);
    const t = ctx.currentTime;
    // 0.0 (dusk): warm cozy breeze -> 0.5 (midnight): hollow cool draft -> 1.0 (dawn): light air
    const midnight = 1 - Math.abs(p * 2 - 1); // 0 at dusk/dawn, 1 at midnight
    const filterFreq = 460 - midnight * 210 + p * 90;
    const droneFreq = 110 - midnight * 14 + p * 8;
    ambient.filter.frequency.setTargetAtTime(filterFreq, t, 0.35);
    ambient.filter.Q.setTargetAtTime(0.7 + midnight * 0.9, t, 0.35);
    ambient.drone.frequency.setTargetAtTime(droneFreq, t, 0.4);
  }

  function ensureAmbient() {
    if (ambient || !ctx || !master || !noiseBuffer) return;
    const bus = ctx.createGain();
    bus.gain.value = 0.0001;
    bus.connect(master);

    // Looping soft filtered paper-wind noise
    const wind = ctx.createBufferSource();
    wind.buffer = noiseBuffer;
    wind.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 420;
    filter.Q.value = 0.8;
    const windGain = ctx.createGain();
    windGain.gain.value = 0.75;
    wind.connect(filter);
    filter.connect(windGain);
    windGain.connect(bus);

    // Very soft warm hotel hum (barely audible, grounds the room tone)
    const drone = ctx.createOscillator();
    drone.type = 'sine';
    drone.frequency.value = 110;
    const droneGain = ctx.createGain();
    droneGain.gain.value = 0.22;
    drone.connect(droneGain);
    droneGain.connect(bus);

    wind.start();
    drone.start();
    ambient = { gain: bus, filter, drone, wind };
    applyAmbientTone(nightProgress);
    applyAmbientState();
  }

  // ---- procedural music-box / lobby BGM ----

  function ensureBgmBus() {
    if (bgmBus || !ctx || !master) return;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 1220; // warm wooden music-box tone, no sharp synth edge
    filter.Q.value = 0.45;
    const gain = ctx.createGain();
    gain.gain.value = 0.0001;
    filter.connect(gain);
    gain.connect(master);
    bgmBus = { filter, gain };
  }

  function stopBgmLoop() {
    if (bgmTimer !== null) {
      clearInterval(bgmTimer);
      bgmTimer = null;
    }
  }

  function playBgmNote(freq, dur, peak, attack, harmonicGain) {
    if (!ctx || !bgmBus || !freq) return;
    const t = ctx.currentTime + 0.02;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, t);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g);
    g.connect(bgmBus.filter);
    osc.start(t);
    osc.stop(t + dur + 0.03);

    if (harmonicGain > 0) {
      const over = ctx.createOscillator();
      over.type = 'sine';
      over.frequency.setValueAtTime(freq * 2.0, t);
      const og = ctx.createGain();
      og.gain.setValueAtTime(0.0001, t);
      og.gain.exponentialRampToValueAtTime(peak * harmonicGain, t + attack * 0.85);
      og.gain.exponentialRampToValueAtTime(0.0001, t + dur * 0.5);
      over.connect(og);
      og.connect(bgmBus.filter);
      over.start(t);
      over.stop(t + dur * 0.5 + 0.03);
    }
  }

  function tickBgm() {
    if (
      !ctx || ctx.state !== 'running' || !bgmEnabled || muted || volume === 0 ||
      hidden() || suspendedByLifecycle || bgmMode === 'silent'
    ) {
      return;
    }
    const pat = BGM_PATTERNS[bgmMode];
    if (!pat) return;
    const idx = bgmStep % pat.melody.length;
    bgmStep += 1;

    const mFreq = pat.melody[idx];
    const bFreq = pat.bass[idx];
    if (mFreq) {
      playBgmNote(mFreq * rand(0.997, 1.003), (pat.stepMs / 1000) * 1.55, 0.36, 0.028, 0.10 * pat.bright);
    }
    if (bFreq) {
      playBgmNote(bFreq, (pat.stepMs / 1000) * 1.85, 0.26, 0.038, 0);
    }
  }

  function applyBgmState() {
    if (!ctx) return;
    const shouldPlay = (
      ctx.state === 'running' &&
      bgmEnabled &&
      !muted &&
      volume > 0 &&
      !hidden() &&
      !suspendedByLifecycle &&
      bgmMode !== 'silent'
    );
    if (shouldPlay) {
      ensureBgmBus();
      const t = ctx.currentTime;
      bgmBus.gain.gain.cancelScheduledValues(t);
      bgmBus.gain.gain.setTargetAtTime(BGM_LEVEL, t, 0.32);
      const pat = BGM_PATTERNS[bgmMode];
      if (pat && bgmTimer === null) {
        bgmTimer = setInterval(tickBgm, pat.stepMs);
      }
    } else {
      stopBgmLoop();
      if (bgmBus) {
        const t = ctx.currentTime;
        bgmBus.gain.gain.cancelScheduledValues(t);
        bgmBus.gain.gain.setTargetAtTime(0.0001, t, 0.14);
      }
    }
  }

  function pauseForBackground() {
    suspendedByLifecycle = true;
    stopBgmLoop();
    applyAmbientState();
    applyBgmState();
    ctx?.suspend?.()?.catch(() => {});
  }

  function resumeFromForeground() {
    if (hidden()) return;
    suspendedByLifecycle = false;
    resume();
    applyAmbientState();
    applyBgmState();
  }

  function restartBgmLoop() {
    stopBgmLoop();
    bgmStep = 0;
    applyBgmState();
  }

  function build() {
    const AC = globalThis.AudioContext || globalThis.webkitAudioContext;
    if (!AC) return false;
    ctx = new AC();

    master = ctx.createGain();
    master.gain.value = muted ? 0 : MASTER * volume;

    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -10;
    limiter.knee.value = 6;
    limiter.ratio.value = 12;
    limiter.attack.value = 0.003;
    limiter.release.value = 0.2;
    master.connect(limiter);
    limiter.connect(ctx.destination);

    noiseBuffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;

    // Guard iOS Safari interrupted/suspended AudioContext state so BGM timers never stick.
    ctx.onstatechange = () => {
      if (!ctx) return;
      if (ctx.state === 'running' && !hidden() && !suspendedByLifecycle) {
        applyAmbientState();
        applyBgmState();
      } else {
        stopBgmLoop();
        if (bgmBus) {
          const t = ctx.currentTime;
          bgmBus.gain.gain.cancelScheduledValues(t);
          bgmBus.gain.gain.setTargetAtTime(0.0001, t, 0.08);
        }
      }
    };

    globalThis.document?.addEventListener('visibilitychange', () => {
      if (hidden()) pauseForBackground();
      else resumeFromForeground();
    });
    // iOS Safari app-switch / lock screen may fire pagehide or blur before visibilitychange.
    globalThis.window?.addEventListener('pagehide', pauseForBackground);
    globalThis.window?.addEventListener('blur', pauseForBackground);
    globalThis.window?.addEventListener('pageshow', resumeFromForeground);
    globalThis.window?.addEventListener('focus', resumeFromForeground);

    // iOS may require a new gesture after a call or backgrounding.
    for (const type of ['touchend', 'pointerup', 'keydown']) {
      globalThis.document?.addEventListener(type, resumeFromForeground, { capture: true, passive: true });
    }
    return true;
  }

  function unlock() {
    try {
      if (!ctx && !build()) return;
      unlockedAt = clock();
      resume();
      // A silent one-sample buffer started inside the gesture unlocks older iOS.
      const src = ctx.createBufferSource();
      src.buffer = ctx.createBuffer(1, 1, ctx.sampleRate);
      src.connect(ctx.destination);
      src.start(0);
      if (ambient) applyAmbientState();
      applyBgmState();
    } catch { /* audio unavailable: stay silent */ }
  }

  // ---- synth building blocks ----

  function envelope(out, t, peak, attack, dur) {
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    g.connect(out);
    return g;
  }

  function tone(out, t, { type = 'sine', freq, to, peak = 0.5, attack = 0.005, dur = 0.2 }) {
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (to) osc.frequency.exponentialRampToValueAtTime(to, t + dur);
    osc.connect(envelope(out, t, peak, attack, dur));
    osc.start(t);
    osc.stop(t + dur + 0.02);
    return osc;
  }

  // Filtered noise is the "paper": rustle, flip, tear, fold.
  function paper(out, t, { filter = 'bandpass', freq, to, q = 0.8, peak = 0.5, attack = 0.01, dur = 0.2 }) {
    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer;
    const f = ctx.createBiquadFilter();
    f.type = filter;
    f.Q.value = q;
    f.frequency.setValueAtTime(freq, t);
    if (to) f.frequency.exponentialRampToValueAtTime(to, t + dur);
    src.connect(f);
    f.connect(envelope(out, t, peak, attack, dur));
    src.start(t, rand(0, Math.max(0, 1 - dur - 0.05)));
    src.stop(t + dur + 0.02);
  }

  function bell(out, t, freq, peak, dur) {
    tone(out, t, { freq, peak, dur });
    tone(out, t, { freq: freq * 2.76, peak: peak * 0.3, dur: dur * 0.5 });
  }

  function paperFlip(o, t, p) {
    paper(o, t, { freq: 1200 * p, to: 4200 * p, q: 0.7, peak: 0.6, attack: 0.07, dur: 0.18 });
    paper(o, t + 0.17, { filter: 'highpass', freq: 2500 * p, peak: 0.35, attack: 0.002, dur: 0.07 });
  }

  function uiTap(o, t, p) {
    tone(o, t, { type: 'triangle', freq: 420 * p, to: 210 * p, peak: 0.32, attack: 0.002, dur: 0.045 });
    paper(o, t, { filter: 'bandpass', freq: 2200 * p, q: 1.2, peak: 0.42, attack: 0.002, dur: 0.05 });
  }

  function basicScare(o, t, p) {
    const osc = tone(o, t, { type: 'triangle', freq: 260 * p, to: 620 * p, peak: 0.5, attack: 0.06, dur: 0.45 });
    const lfo = ctx.createOscillator();
    const depth = ctx.createGain();
    lfo.frequency.value = rand(10, 14);
    depth.gain.value = 28;
    lfo.connect(depth);
    depth.connect(osc.frequency);
    lfo.start(t);
    lfo.stop(t + 0.5);
    paper(o, t, { freq: 800 * p, to: 2600 * p, q: 1.5, peak: 0.3, attack: 0.1, dur: 0.4 });
  }

  // ---- cues: (output, start time, pitch multiplier) ----

  const SYNTH = {
    // Two low counter-bell strikes and a page of cold wind.
    night_start(o, t, p) {
      paper(o, t, { filter: 'lowpass', freq: 300 * p, to: 900 * p, peak: 0.35, attack: 0.5, dur: 1.4 });
      bell(o, t + 0.15, 392 * p, 0.45, 1.2);
      bell(o, t + 0.55, 311 * p, 0.4, 1.2);
    },
    coin(o, t, p) {
      paper(o, t, { filter: 'highpass', freq: 5000, peak: 0.2, attack: 0.002, dur: 0.04 });
      bell(o, t, 1320 * p, 0.35, 0.09);
      bell(o, t + 0.06, 1760 * p, 0.4, 0.17);
    },
    // Comedic "boo": a wobbly slide whistle ghost, not a horror sting.
    scare: basicScare,
    scare_basic: basicScare,
    // End-of-night payday: brisk bill count + warm register chime chord.
    night_payday(o, t, p) {
      for (let i = 0; i < 4; i++) {
        paper(o, t + i * 0.042, { freq: (1900 + i * 320) * p, q: 1.4, peak: 0.36, attack: 0.004, dur: 0.065 });
      }
      bell(o, t + 0.10, 1047 * p, 0.30, 0.18);
      bell(o, t + 0.19, 1319 * p, 0.34, 0.22);
      bell(o, t + 0.28, 1568 * p, 0.36, 0.34);
    },
    // Stamp thud, then a small receipt bell.
    buy(o, t, p) {
      tone(o, t, { freq: 170 * p, to: 60, peak: 0.8, dur: 0.14 });
      paper(o, t, { filter: 'lowpass', freq: 1400, peak: 0.5, attack: 0.002, dur: 0.09 });
      bell(o, t + 0.11, 988 * p, 0.3, 0.3);
    },
    page_flip: paperFlip,
    paper_flip: paperFlip,
    // Wax cracks, paper tears, a bright reward chord.
    seal_break(o, t, p) {
      for (let i = 0; i < 4; i++) {
        paper(o, t + i * 0.045 + rand(0, 0.012), { filter: 'highpass', freq: rand(1800, 3500), peak: 0.5, attack: 0.001, dur: 0.035 });
      }
      tone(o, t + 0.18, { freq: 140 * p, to: 50, peak: 0.6, dur: 0.22 });
      paper(o, t + 0.2, { freq: 3200 * p, to: 900, q: 1.2, peak: 0.45, attack: 0.02, dur: 0.32 });
      [523, 659, 784].forEach((f, i) => bell(o, t + 0.34 + i * 0.07, f * p, 0.22, 0.55));
    },
    // Scratchy quill and a sly falling two-note "heh heh".
    devil_note(o, t, p) {
      for (let i = 0; i < 3; i++) {
        paper(o, t + i * 0.09, { freq: rand(2500, 4000), q: 3, peak: 0.45, attack: 0.02, dur: 0.07 });
      }
      tone(o, t + 0.3, { type: 'triangle', freq: 233 * p, to: 208 * p, peak: 0.45, attack: 0.02, dur: 0.17 });
      tone(o, t + 0.5, { type: 'triangle', freq: 175 * p, to: 147 * p, peak: 0.45, attack: 0.02, dur: 0.28 });
    },
    // Soft double paper knock: "no" without a harsh buzzer.
    error(o, t, p) {
      for (const d of [0, 0.1]) {
        tone(o, t + d, { type: 'triangle', freq: 190 * p, to: 130 * p, peak: 0.55, dur: 0.08 });
        paper(o, t + d, { filter: 'lowpass', freq: 900, peak: 0.3, attack: 0.002, dur: 0.05 });
      }
    },
    // Contract torn up, then a little rising fanfare on counter bells.
    ending(o, t, p) {
      paper(o, t, { freq: 4000, to: 700, q: 1, peak: 0.5, attack: 0.03, dur: 0.55 });
      [523, 659, 784, 1047].forEach((f, i) => bell(o, t + 0.5 + i * 0.16, f * p, 0.3, 0.8));
      [262, 330, 392].forEach((f) => tone(o, t + 1.2, { type: 'triangle', freq: f * p, peak: 0.18, attack: 0.05, dur: 1.6 }));
    },

    // ---- Phase 1 tactile paper-cut cues ----

    // Dry paper rub / rustle for subtle UI & room transitions.
    paper_rustle(o, t, p) {
      paper(o, t, { freq: 1800 * p, to: 1100 * p, q: 1.1, peak: 0.45, attack: 0.03, dur: 0.14 });
      paper(o, t + 0.08, { freq: 2600 * p, to: 1900 * p, q: 1.4, peak: 0.32, attack: 0.02, dur: 0.13 });
    },
    // Heavy wooden/wax stamp hitting parchment (deals, themes, seals).
    stamp_thud(o, t, p) {
      tone(o, t, { freq: 155 * p, to: 48, peak: 0.85, attack: 0.003, dur: 0.18 });
      paper(o, t, { filter: 'lowpass', freq: 1200 * p, peak: 0.55, attack: 0.002, dur: 0.10 });
      paper(o, t + 0.07, { filter: 'bandpass', freq: 2400 * p, q: 1.6, peak: 0.25, attack: 0.01, dur: 0.09 });
    },
    // Crisp brass hotel counter bell.
    bell_ding(o, t, p) {
      paper(o, t, { filter: 'highpass', freq: 4200, peak: 0.18, attack: 0.001, dur: 0.025 });
      bell(o, t, 1175 * p, 0.45, 0.48);
    },
    // Light cardstock button tap.
    ui_tap: uiTap,
    tap: uiTap,
    // Pop-up book fold-out: crisp fold swoosh + gentle cardstock snap.
    popup_open(o, t, p) {
      paper(o, t, { freq: 900 * p, to: 3100 * p, q: 0.9, peak: 0.5, attack: 0.04, dur: 0.16 });
      tone(o, t + 0.11, { type: 'triangle', freq: 280 * p, to: 420 * p, peak: 0.32, attack: 0.008, dur: 0.11 });
      paper(o, t + 0.13, { filter: 'highpass', freq: 2800 * p, peak: 0.28, attack: 0.002, dur: 0.06 });
    },
    // Flutter of crisp paper bills + cheerful cash shimmer.
    cash_burst(o, t, p) {
      for (let i = 0; i < 4; i++) {
        paper(o, t + i * 0.045, { freq: (2100 + i * 350) * p, q: 1.5, peak: 0.38, attack: 0.005, dur: 0.07 });
      }
      bell(o, t + 0.10, 1320 * p, 0.28, 0.16);
      bell(o, t + 0.18, 1760 * p, 0.32, 0.24);
      bell(o, t + 0.26, 2093 * p, 0.26, 0.24);
    },
    // Phobia-matched scare: comedic boo + bright golden chime sparkle.
    scare_match(o, t, p) {
      basicScare(o, t, p * 1.06);
      bell(o, t + 0.14, 1047 * p, 0.30, 0.22);
      bell(o, t + 0.24, 1568 * p, 0.34, 0.34);
    },
    // Ghost tucked in to rest: soft falling paper sigh.
    ghost_rest(o, t, p) {
      tone(o, t, { type: 'sine', freq: 392 * p, to: 262 * p, peak: 0.35, attack: 0.03, dur: 0.28 });
      paper(o, t + 0.04, { filter: 'lowpass', freq: 1100 * p, to: 450 * p, peak: 0.32, attack: 0.05, dur: 0.26 });
    },
    // Ghost woken up: upward flutter + playful ready ping.
    ghost_wake(o, t, p) {
      paper(o, t, { freq: 1100 * p, to: 2900 * p, q: 1.0, peak: 0.35, attack: 0.02, dur: 0.14 });
      tone(o, t + 0.05, { type: 'triangle', freq: 330 * p, to: 523 * p, peak: 0.36, attack: 0.015, dur: 0.18 });
      bell(o, t + 0.12, 1047 * p, 0.24, 0.18);
    },
    // Subtle paper slide when switching/scrolling hotel floors.
    floor_scroll(o, t, p) {
      paper(o, t, { freq: 950 * p, to: 1750 * p, q: 1.0, peak: 0.38, attack: 0.02, dur: 0.12 });
    },
    // Thick watercolor cardstock turning forward + soft pop-up settle (~250ms).
    book_turn(o, t, p) {
      paper(o, t, { freq: 650 * p, to: 2600 * p, q: 0.85, peak: 0.52, attack: 0.045, dur: 0.16 });
      tone(o, t + 0.11, { type: 'triangle', freq: 220 * p, to: 330 * p, peak: 0.22, attack: 0.01, dur: 0.09 });
      paper(o, t + 0.16, { filter: 'highpass', freq: 2400 * p, peak: 0.30, attack: 0.003, dur: 0.075 });
    },
    // Cardstock folding/closing back down to the hotel view (~190ms).
    book_close(o, t, p) {
      paper(o, t, { freq: 2400 * p, to: 620 * p, q: 0.9, peak: 0.48, attack: 0.025, dur: 0.14 });
      tone(o, t + 0.10, { type: 'triangle', freq: 175 * p, to: 95 * p, peak: 0.28, attack: 0.004, dur: 0.075 });
      paper(o, t + 0.10, { filter: 'lowpass', freq: 900 * p, peak: 0.24, attack: 0.003, dur: 0.06 });
    },
    // Slow 300gsm watercolor page turn for full-page & stealth-load transitions (~500ms).
    book_turn_slow(o, t, p) {
      paper(o, t, { freq: 480 * p, to: 1850 * p, q: 0.9, peak: 0.44, attack: 0.10, dur: 0.30 });
      paper(o, t + 0.18, { freq: 1700 * p, to: 2850 * p, q: 0.75, peak: 0.36, attack: 0.08, dur: 0.22 });
      tone(o, t + 0.28, { type: 'triangle', freq: 185 * p, to: 265 * p, peak: 0.18, attack: 0.025, dur: 0.16 });
      paper(o, t + 0.38, { filter: 'highpass', freq: 2200 * p, peak: 0.20, attack: 0.01, dur: 0.10 });
    },
    // Soft cardstock landing flat once the stealth-loaded page is ready (~110ms).
    page_settle(o, t, p) {
      tone(o, t, { type: 'triangle', freq: 160 * p, to: 92 * p, peak: 0.34, attack: 0.003, dur: 0.075 });
      paper(o, t, { filter: 'lowpass', freq: 1050 * p, peak: 0.32, attack: 0.004, dur: 0.07 });
      paper(o, t + 0.03, { filter: 'highpass', freq: 2600 * p, peak: 0.14, attack: 0.002, dur: 0.05 });
    },

    // ---- Opening cutscene tactile paper-cut cues ----

    // Scratchy feather quill signing the devil's parchment contract (~400ms).
    cutscene_quill(o, t, p) {
      paper(o, t,        { freq: 3100 * p, to: 2400 * p, q: 2.8, peak: 0.46, attack: 0.012, dur: 0.095 });
      paper(o, t + 0.10, { freq: 2600 * p, to: 3700 * p, q: 2.6, peak: 0.50, attack: 0.015, dur: 0.115 });
      paper(o, t + 0.22, { freq: 3400 * p, to: 2200 * p, q: 2.4, peak: 0.42, attack: 0.012, dur: 0.105 });
      paper(o, t + 0.33, { filter: 'highpass', freq: 3800 * p, peak: 0.26, attack: 0.003, dur: 0.055 });
    },
    // Comedic soft paper-sheet thunder & cold draft (mobile-speaker safe, no harsh clipping).
    cutscene_thunder_soft(o, t, p) {
      paper(o, t,        { filter: 'lowpass', freq: 420 * p, to: 180 * p, peak: 0.55, attack: 0.09, dur: 0.65 });
      paper(o, t + 0.22, { filter: 'lowpass', freq: 520 * p, to: 150 * p, peak: 0.48, attack: 0.14, dur: 0.95 });
      tone(o, t + 0.04,  { type: 'triangle', freq: 128 * p, to: 68 * p, peak: 0.36, attack: 0.05, dur: 0.55 });
      paper(o, t + 0.02, { freq: 1100 * p, to: 520 * p, q: 1.1, peak: 0.24, attack: 0.12, dur: 0.85 });
    },
    // Cardboard/wooden hotel door hinge creaking open into the dusty lobby (~560ms).
    cutscene_door_creak(o, t, p) {
      const osc = tone(o, t, { type: 'triangle', freq: 295 * p, to: 465 * p, peak: 0.36, attack: 0.04, dur: 0.44 });
      const lfo = ctx.createOscillator();
      const depth = ctx.createGain();
      lfo.frequency.value = rand(18, 25);
      depth.gain.value = 18;
      lfo.connect(depth);
      depth.connect(osc.frequency);
      lfo.start(t);
      lfo.stop(t + 0.46);
      paper(o, t + 0.02, { freq: 1500 * p, to: 2300 * p, q: 1.8, peak: 0.30, attack: 0.05, dur: 0.38 });
      tone(o, t + 0.42,  { type: 'sine', freq: 165 * p, to: 95 * p, peak: 0.26, attack: 0.005, dur: 0.10 });
    },

    // ---- Ghost skill personality groups + combo pitch escalation ----

    // Group 1 (Melody, Mr. Bell, Madame Velvet): playful music-box trill + brass chime.
    scare_skill_chime(o, t, p) {
      paper(o, t, { freq: 1400 * p, to: 3000 * p, q: 1.1, peak: 0.28, attack: 0.02, dur: 0.16 });
      bell(o, t + 0.03, 880 * p,  0.28, 0.18);
      bell(o, t + 0.11, 1175 * p, 0.32, 0.22);
      bell(o, t + 0.20, 1568 * p, 0.36, 0.32);
    },
    // Group 2 (Mira, Lord Grave): shimmering paper-mirror chime + hollow shadow swoop.
    scare_skill_glass(o, t, p) {
      paper(o, t, { freq: 650 * p, to: 2400 * p, q: 1.8, peak: 0.34, attack: 0.05, dur: 0.30 });
      bell(o, t + 0.08, 1397 * p, 0.26, 0.26);
      bell(o, t + 0.15, 2093 * p, 0.24, 0.30);
      tone(o, t + 0.06, { type: 'sine', freq: 240 * p, to: 155 * p, peak: 0.28, attack: 0.04, dur: 0.36 });
    },
    // Group 3 (Billy, Midnight, Dolly, Mrs. Dusty): brisk cardstock scratch/whoosh + cheeky chirp.
    scare_skill_scratch(o, t, p) {
      paper(o, t,        { freq: 2200 * p, to: 4200 * p, q: 1.9, peak: 0.44, attack: 0.008, dur: 0.11 });
      paper(o, t + 0.09, { freq: 1800 * p, to: 3500 * p, q: 1.7, peak: 0.40, attack: 0.008, dur: 0.13 });
      tone(o, t + 0.06,  { type: 'triangle', freq: 340 * p, to: 690 * p, peak: 0.42, attack: 0.02, dur: 0.26 });
      bell(o, t + 0.20, 1319 * p, 0.22, 0.18);
    },
    // Group 4 (Count Debit): heavy invoice stamp thud + sly debt-collector coin ping.
    scare_skill_stamp(o, t, p) {
      tone(o, t, { freq: 150 * p, to: 48, peak: 0.80, attack: 0.003, dur: 0.17 });
      paper(o, t, { filter: 'lowpass', freq: 1300 * p, peak: 0.50, attack: 0.002, dur: 0.10 });
      paper(o, t + 0.08, { freq: 2800 * p, to: 1900 * p, q: 2.0, peak: 0.30, attack: 0.01, dur: 0.10 });
      bell(o, t + 0.14, 1568 * p, 0.32, 0.28);
    },
    // Escalating combo pop (pitch multiplier driven by combo step).
    combo_pop(o, t, p) {
      paper(o, t, { filter: 'highpass', freq: 2400 * p, peak: 0.26, attack: 0.002, dur: 0.05 });
      tone(o, t, { type: 'triangle', freq: 392 * p, to: 587 * p, peak: 0.36, attack: 0.006, dur: 0.12 });
      bell(o, t + 0.05, 988 * p, 0.34, 0.26);
    },

    // ---- Manager skills, warp & night/chaos event cues ----

    // NG+ Warp ("ก้าวพริบตา"): crisp paper-fold wind zip + star-charm sparkle.
    warp_whoosh(o, t, p) {
      paper(o, t, { freq: 700 * p, to: 3600 * p, q: 1.0, peak: 0.46, attack: 0.03, dur: 0.22 });
      tone(o, t + 0.04, { type: 'sine', freq: 330 * p, to: 880 * p, peak: 0.28, attack: 0.02, dur: 0.20 });
      bell(o, t + 0.16, 1760 * p, 0.26, 0.22);
    },
    // Wall-mounted skill charm tap/equip in Manager's Room.
    charm_equip(o, t, p) {
      tone(o, t, { type: 'triangle', freq: 320 * p, to: 190 * p, peak: 0.34, attack: 0.003, dur: 0.06 });
      bell(o, t + 0.03, 1397 * p, 0.28, 0.18);
      bell(o, t + 0.09, 1760 * p, 0.22, 0.20);
    },
    // Night Event: gentle paper-confetti rain patter swell.
    event_rain(o, t, p) {
      for (let i = 0; i < 6; i++) {
        paper(o, t + i * 0.095 + rand(0, 0.025), {
          freq: rand(2200, 4200) * p,
          q: 1.6,
          peak: 0.24,
          attack: 0.01,
          dur: 0.09,
        });
      }
      paper(o, t + 0.04, { filter: 'bandpass', freq: 1400 * p, to: 900 * p, q: 0.8, peak: 0.32, attack: 0.18, dur: 0.78 });
    },
    // Night Event: breaker-switch click + soft power-down droop.
    event_blackout(o, t, p) {
      tone(o, t, { type: 'triangle', freq: 520 * p, to: 140 * p, peak: 0.45, attack: 0.002, dur: 0.05 });
      paper(o, t, { filter: 'highpass', freq: 2600, peak: 0.38, attack: 0.001, dur: 0.035 });
      tone(o, t + 0.07, { type: 'sine', freq: 240 * p, to: 78 * p, peak: 0.38, attack: 0.02, dur: 0.48 });
      paper(o, t + 0.18, { filter: 'lowpass', freq: 720 * p, to: 260 * p, peak: 0.28, attack: 0.06, dur: 0.44 });
    },
    // Chaotic Day/Night Event alert: frantic double counter-bell + cheeky slide.
    event_chaos(o, t, p) {
      bell(o, t,        1175 * p, 0.38, 0.22);
      bell(o, t + 0.13, 1319 * p, 0.42, 0.28);
      tone(o, t + 0.22, { type: 'triangle', freq: 392 * p, to: 587 * p, peak: 0.34, attack: 0.02, dur: 0.24 });
      paper(o, t + 0.20, { freq: 1600 * p, to: 3200 * p, q: 1.2, peak: 0.28, attack: 0.03, dur: 0.24 });
    },
  };

  function play(cue, opts) {
    try {
      if (!ctx || muted || volume === 0 || hidden()) return;
      if (!Object.hasOwn(CUES, cue)) return;
      const now = clock();
      if (ctx.state !== 'running') {
        resume();
        // Drop instead of queueing, so sounds do not burst out later.
        if (now - unlockedAt > UNLOCK_GRACE) return;
      }
      const spec = CUES[cue];
      if (now - (lastPlayed.get(cue) ?? -Infinity) < spec.cooldown) return;
      voices = voices.filter((v) => v.end > now);
      if (voices.filter((v) => v.cue === cue).length >= spec.max) return;
      if (!spec.priority && voices.length >= MAX_VOICES) return;

      const pitchMul = Number.isFinite(opts?.pitch) ? Math.min(1.75, Math.max(0.65, opts.pitch)) : 1;
      const gainMul = Number.isFinite(opts?.gain) ? Math.min(1.25, Math.max(0.2, opts.gain)) : 1;

      const out = ctx.createGain();
      out.gain.value = spec.gain * gainMul * rand(0.9, 1.05);
      out.connect(master);
      SYNTH[cue](out, ctx.currentTime + 0.005, pitchMul * rand(0.96, 1.04));

      lastPlayed.set(cue, now);
      voices.push({ cue, end: now + spec.dur * 1000 });
      setTimeout(() => out.disconnect(), spec.dur * 1000 + 300);
    } catch { /* a sound must never break the game */ }
  }

  // Accepts either a cue string ("stamp_thud") or a PaperCut JSON juice object ({ sfx: "stamp_thud" }).
  function playJuice(juiceOrCue) {
    if (!juiceOrCue) return;
    const cue = typeof juiceOrCue === 'string' ? juiceOrCue : juiceOrCue.sfx;
    if (typeof cue === 'string') play(cue);
  }

  function getGhostSkillCue(ghostType) {
    return Object.hasOwn(GHOST_SKILL_CUE, ghostType) ? GHOST_SKILL_CUE[ghostType] : 'scare_match';
  }

  // Escalates pitch smoothly by semitone steps (clamped at +9 semitones so mobile speakers stay pleasant).
  function playCombo(step = 1) {
    const n = Math.max(1, Math.min(8, Math.floor(Number(step) || 1)));
    const semitones = Math.min(9, (n - 1) * 1.35);
    const pitch = Math.pow(2, semitones / 12);
    play('combo_pop', { pitch });
  }

  // Unified scare router: routes ghost skill group, phobia match, or basic scare + optional combo layer.
  function playScare({ ghostType, matched = false, skillTriggered = false, combo = 0 } = {}) {
    if (skillTriggered) {
      play(getGhostSkillCue(ghostType));
    } else if (matched) {
      play('scare_match');
    } else {
      play('scare');
    }
    if (Number(combo) >= 2) {
      playCombo(Number(combo));
    }
  }

  function setTime(progress) {
    try {
      const p = Number(progress);
      if (!Number.isFinite(p)) return;
      nightProgress = clamp01(p);
      if (!ctx || ctx.state !== 'running') return;
      if (ambientEnabled) ensureAmbient();
      applyAmbientTone(nightProgress);
    } catch { /* ignore */ }
  }

  function setAmbient(value) {
    ambientEnabled = Boolean(value);
    save(AMB_KEY, ambientEnabled ? '1' : '0');
    try {
      if (ambientEnabled && ctx && ctx.state === 'running') ensureAmbient();
      applyAmbientState();
    } catch { /* ignore */ }
  }

  function setBgm(value) {
    bgmEnabled = Boolean(value);
    save(BGM_KEY, bgmEnabled ? '1' : '0');
    try { applyBgmState(); } catch { /* ignore */ }
  }

  function setBgmMode(mode) {
    const next = VALID_BGM_MODES.has(mode) ? mode : 'lobby';
    if (next === bgmMode) return;
    bgmMode = next;
    try { restartBgmLoop(); } catch { /* ignore */ }
  }

  function setMuted(value) {
    muted = Boolean(value);
    save(MUTE_KEY, muted ? '1' : '0');
    try { applyLevel(); } catch { /* ignore */ }
  }

  function setVolume(value) {
    const v = Number(value);
    if (!Number.isFinite(v)) return;
    volume = clamp01(v);
    save(VOL_KEY, String(volume));
    try { applyLevel(); } catch { /* ignore */ }
  }

  return {
    unlock,
    play,
    playJuice,
    playScare,
    playCombo,
    getGhostSkillCue,
    setMuted,
    isMuted: () => muted,
    setVolume,
    getVolume: () => volume,
    setTime,
    setAmbient,
    isAmbientEnabled: () => ambientEnabled,
    setBgm,
    isBgmEnabled: () => bgmEnabled,
    setBgmMode,
    getBgmMode: () => bgmMode,
    listCues: () => Object.keys(CUES),
  };
}
