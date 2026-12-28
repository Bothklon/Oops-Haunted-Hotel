#!/usr/bin/env node
// Oops! Haunted Hotel — 40.0s Teaser Audio Generator (Skyfall-Noir Orchestral + Tactile Paper SFX + Devil Laugh)
// Pure Node.js DSP (zero external npm packages). Outputs 48kHz stereo WAV stems + beat-map JSON.
// Run: node tools/build-teaser-audio.mjs

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OUT_DIR = path.join(__dirname, 'teaser-audio');
fs.mkdirSync(OUT_DIR, { recursive: true });

const SR = 48000;
const DURATION = 40.0;
const TOTAL_SAMPLES = Math.round(SR * DURATION);
const BPM = 80; // 0.75s/beat -> aligns to the exact ms with teaser_script_th.json cuts (4.0, 8.5, 13.0, 20.5, 28.0)
const BEAT = 60 / BPM; // 0.75s

// Deterministic PRNG for reproducible renders
let rngState = 0x51a9f011;
function rand() {
  rngState = (rngState * 1664525 + 1013904223) >>> 0;
  return rngState / 0xffffffff;
}
function randRange(a, b) {
  return a + rand() * (b - a);
}
function whiteNoise() {
  return rand() * 2 - 1;
}

function midiToHz(m) {
  return 440 * Math.pow(2, (m - 69) / 12);
}

// Stereo buffer helper
class StereoBus {
  constructor(length) {
    this.L = new Float64Array(length);
    this.R = new Float64Array(length);
  }
  addMono(startSec, mono, gain = 1, pan = 0) {
    const start = Math.floor(startSec * SR);
    const gL = gain * Math.cos((pan + 1) * Math.PI * 0.25);
    const gR = gain * Math.sin((pan + 1) * Math.PI * 0.25);
    const len = mono.length;
    for (let i = 0; i < len; i++) {
      const idx = start + i;
      if (idx < 0 || idx >= this.L.length) continue;
      this.L[idx] += mono[i] * gL;
      this.R[idx] += mono[i] * gR;
    }
  }
  addStereo(startSec, bufL, bufR, gain = 1) {
    const start = Math.floor(startSec * SR);
    const len = bufL.length;
    for (let i = 0; i < len; i++) {
      const idx = start + i;
      if (idx < 0 || idx >= this.L.length) continue;
      this.L[idx] += bufL[i] * gain;
      this.R[idx] += bufR[i] * gain;
    }
  }
}

// Biquad filter (stateful, per-sample)
class Biquad {
  constructor(type, freq, q = 0.707, gainDb = 0) {
    this.x1 = this.x2 = this.y1 = this.y2 = 0;
    this.set(type, freq, q, gainDb);
  }
  set(type, freq, q = 0.707, gainDb = 0) {
    const f = Math.max(20, Math.min(SR * 0.45, freq));
    const w0 = (2 * Math.PI * f) / SR;
    const cos = Math.cos(w0);
    const sin = Math.sin(w0);
    const alpha = sin / (2 * Math.max(0.1, q));
    const A = Math.pow(10, gainDb / 40);
    let b0 = 1, b1 = 0, b2 = 0, a0 = 1, a1 = 0, a2 = 0;
    if (type === 'lowpass') {
      b0 = (1 - cos) / 2; b1 = 1 - cos; b2 = (1 - cos) / 2;
      a0 = 1 + alpha; a1 = -2 * cos; a2 = 1 - alpha;
    } else if (type === 'highpass') {
      b0 = (1 + cos) / 2; b1 = -(1 + cos); b2 = (1 + cos) / 2;
      a0 = 1 + alpha; a1 = -2 * cos; a2 = 1 - alpha;
    } else if (type === 'bandpass') {
      b0 = alpha; b1 = 0; b2 = -alpha;
      a0 = 1 + alpha; a1 = -2 * cos; a2 = 1 - alpha;
    } else if (type === 'peaking') {
      b0 = 1 + alpha * A; b1 = -2 * cos; b2 = 1 - alpha * A;
      a0 = 1 + alpha / A; a1 = -2 * cos; a2 = 1 - alpha / A;
    }
    this.b0 = b0 / a0; this.b1 = b1 / a0; this.b2 = b2 / a0;
    this.a1 = a1 / a0; this.a2 = a2 / a0;
  }
  process(x) {
    const y = this.b0 * x + this.b1 * this.x1 + this.b2 * this.x2 - this.a1 * this.y1 - this.a2 * this.y2;
    this.x2 = this.x1; this.x1 = x;
    this.y2 = this.y1; this.y1 = y;
    return y;
  }
}

function tanhSat(x, drive = 1) {
  return Math.tanh(x * drive) / Math.tanh(drive);
}

// Stereo Hall Reverb (Schroeder/Freeverb-inspired 6-comb + 2-allpass per channel)
function applyHallReverb(bus, wet = 0.26, decay = 0.80, dampFreq = 3200) {
  const len = bus.L.length;
  const outL = new Float64Array(len);
  const outR = new Float64Array(len);

  const combDelaysL = [1557, 1617, 1491, 1422, 1277, 1356].map((d) => Math.round((d * SR) / 44100));
  const combDelaysR = [1580, 1640, 1514, 1445, 1300, 1379].map((d) => Math.round((d * SR) / 44100));
  const apDelaysL = [225, 556].map((d) => Math.round((d * SR) / 44100));
  const apDelaysR = [248, 579].map((d) => Math.round((d * SR) / 44100));

  function processChannel(src, dst, cDelays, aDelays) {
    const combs = cDelays.map((d) => ({
      buf: new Float64Array(d),
      idx: 0,
      lp: 0,
      fb: decay,
    }));
    const aps = aDelays.map((d) => ({
      buf: new Float64Array(d),
      idx: 0,
    }));
    const damp = Math.exp((-2 * Math.PI * dampFreq) / SR);
    const invDamp = 1 - damp;

    for (let i = 0; i < len; i++) {
      const x = src[i];
      let sum = 0;
      for (let c = 0; c < combs.length; c++) {
        const cb = combs[c];
        const y = cb.buf[cb.idx];
        cb.lp = y * invDamp + cb.lp * damp;
        cb.buf[cb.idx] = x + cb.lp * cb.fb;
        cb.idx = (cb.idx + 1) % cb.buf.length;
        sum += y;
      }
      sum /= combs.length;
      for (let a = 0; a < aps.length; a++) {
        const ap = aps[a];
        const bufOut = ap.buf[ap.idx];
        const v = sum + bufOut * 0.5;
        ap.buf[ap.idx] = v;
        sum = bufOut - v * 0.5;
        ap.idx = (ap.idx + 1) % ap.buf.length;
      }
      dst[i] = src[i] * (1 - wet * 0.35) + sum * wet;
    }
  }

  processChannel(bus.L, outL, combDelaysL, apDelaysL);
  processChannel(bus.R, outR, combDelaysR, apDelaysR);
  bus.L = outL;
  bus.R = outR;
}

// ============================================================================
// ORCHESTRAL INSTRUMENTS (Skyfall-Noir Palette)
// ============================================================================

// 1. Dark Grand Piano (warm felt hammer + rich harmonics + subtle inharmonicity)
function synthPianoNote(midi, dur, velocity = 0.8) {
  const n = Math.floor((dur + 1.2) * SR);
  const out = new Float64Array(n);
  const f0 = midiToHz(midi);
  const inharm = 0.00018 * Math.pow(f0 / 110, 0.7);
  const partials = [
    { k: 1, a: 1.0, d: 2.2 },
    { k: 2, a: 0.48, d: 1.6 },
    { k: 3, a: 0.24, d: 1.15 },
    { k: 4, a: 0.14 * velocity, d: 0.82 },
    { k: 5, a: 0.08 * velocity, d: 0.55 },
    { k: 6, a: 0.04 * velocity, d: 0.38 },
  ];
  const lp = new Biquad('lowpass', Math.min(4800, 900 + f0 * 4.2 + velocity * 1400), 0.7);
  const hammerLp = new Biquad('bandpass', 1800, 1.2);
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    const attack = Math.min(1, t / 0.006);
    const rel = t > dur ? Math.exp(-(t - dur) / 0.38) : 1;
    let s = 0;
    for (let p = 0; p < partials.length; p++) {
      const { k, a, d } = partials[p];
      const fk = f0 * k * Math.sqrt(1 + inharm * k * k);
      if (fk > SR * 0.42) continue;
      s += Math.sin(2 * Math.PI * fk * t) * a * Math.exp(-t / (d * Math.max(0.5, 220 / Math.max(80, f0))));
    }
    // Soft felt hammer transient
    const hammer = t < 0.025 ? hammerLp.process(whiteNoise()) * Math.exp(-t / 0.005) * 0.18 * velocity : 0;
    out[i] = lp.process((s * 0.45 + hammer) * attack * rel * velocity);
  }
  return out;
}

// 2. Lush Orchestral String Ensemble (detuned voices + vibrato + resonant body)
function synthStringNote(midi, dur, amp = 0.22, attack = 0.35, release = 0.45, bright = 1.0) {
  const totalDur = dur + release;
  const n = Math.floor(totalDur * SR);
  const outL = new Float64Array(n);
  const outR = new Float64Array(n);
  const f0 = midiToHz(midi);
  const detunes = [-0.007, -0.0025, 0.0028, 0.0075];
  const pans = [-0.65, -0.22, 0.22, 0.65];
  const phases = detunes.map(() => rand() * Math.PI * 2);
  const vibRate = randRange(4.8, 5.7);
  const vibDelay = Math.min(0.4, dur * 0.3);

  const lpL = new Biquad('lowpass', Math.min(4200, (1200 + f0 * 2.4) * bright), 0.75);
  const lpR = new Biquad('lowpass', Math.min(4200, (1200 + f0 * 2.4) * bright), 0.75);
  const bodyL = new Biquad('peaking', 480, 1.3, 3.0);
  const bodyR = new Biquad('peaking', 480, 1.3, 3.0);

  for (let i = 0; i < n; i++) {
    const t = i / SR;
    let env = 1;
    if (t < attack) {
      env = Math.pow(t / Math.max(0.01, attack), 1.3);
    } else if (t > dur) {
      env = Math.max(0, 1 - (t - dur) / Math.max(0.02, release));
      env = env * env;
    }
    const vibAmt = t > vibDelay ? Math.min(1, (t - vibDelay) / 0.35) * 0.0045 : 0;
    const vib = 1 + Math.sin(2 * Math.PI * vibRate * t) * vibAmt;

    let sL = 0;
    let sR = 0;
    for (let v = 0; v < detunes.length; v++) {
      const f = f0 * (1 + detunes[v]) * vib;
      phases[v] += (2 * Math.PI * f) / SR;
      // Soft band-limited sawtooth via 6 harmonics
      const ph = phases[v];
      const w =
        Math.sin(ph) * 0.55 +
        Math.sin(2 * ph) * 0.28 +
        Math.sin(3 * ph) * 0.18 +
        Math.sin(4 * ph) * 0.11 +
        Math.sin(5 * ph) * 0.065 +
        Math.sin(6 * ph) * 0.04;
      const p = pans[v];
      sL += w * (0.5 - p * 0.35);
      sR += w * (0.5 + p * 0.35);
    }
    outL[i] = bodyL.process(lpL.process(sL * env * amp * 0.38));
    outR[i] = bodyR.process(lpR.process(sR * env * amp * 0.38));
  }
  return { L: outL, R: outR };
}

// 3. Cinematic Noir Brass (French Horns & Trombones — warm brass bloom + waveshaping)
function synthBrassNote(midi, dur, amp = 0.28, attack = 0.14, swell = false) {
  const release = 0.32;
  const n = Math.floor((dur + release) * SR);
  const outL = new Float64Array(n);
  const outR = new Float64Array(n);
  const f0 = midiToHz(midi);
  const detunes = [-0.0045, 0.0, 0.0048];
  const phases = detunes.map(() => rand() * Math.PI * 2);

  const lpL = new Biquad('lowpass', 900, 1.1);
  const lpR = new Biquad('lowpass', 900, 1.1);

  for (let i = 0; i < n; i++) {
    const t = i / SR;
    let env = 1;
    if (swell) {
      env = t < dur ? Math.pow(t / Math.max(0.05, dur), 1.6) * 0.92 + 0.08 : Math.max(0, 1 - (t - dur) / release);
    } else if (t < attack) {
      env = Math.pow(t / Math.max(0.01, attack), 0.9);
    } else if (t > dur) {
      env = Math.max(0, 1 - (t - dur) / release);
    }
    // Dynamic brass filter bloom
    if ((i & 31) === 0) {
      const cut = 480 + env * (swell ? 2400 : 1850);
      lpL.set('lowpass', cut, 1.05);
      lpR.set('lowpass', cut, 1.05);
    }
    let sL = 0;
    let sR = 0;
    for (let v = 0; v < detunes.length; v++) {
      const f = f0 * (1 + detunes[v]);
      phases[v] += (2 * Math.PI * f) / SR;
      const ph = phases[v];
      // Rich brassy harmonic stack
      const raw =
        Math.sin(ph) * 0.5 +
        Math.sin(2 * ph) * 0.45 +
        Math.sin(3 * ph) * 0.34 +
        Math.sin(4 * ph) * 0.24 +
        Math.sin(5 * ph) * 0.16 +
        Math.sin(6 * ph) * 0.10 +
        Math.sin(7 * ph) * 0.06;
      const brass = tanhSat(raw, 1.65);
      sL += brass * (v === 0 ? 0.85 : v === 2 ? 0.35 : 0.6);
      sR += brass * (v === 2 ? 0.85 : v === 0 ? 0.35 : 0.6);
    }
    outL[i] = lpL.process(sL * env * amp * 0.36);
    outR[i] = lpR.process(sR * env * amp * 0.36);
  }
  return { L: outL, R: outR };
}

// 4. Timpani / Orchestral Boom
function synthTimpani(midi, amp = 0.65, dur = 1.45) {
  const n = Math.floor(dur * SR);
  const out = new Float64Array(n);
  const f0 = midiToHz(midi);
  const lp = new Biquad('lowpass', 360, 0.9);
  const malletLp = new Biquad('bandpass', 420, 1.2);
  let ph1 = 0, ph2 = 0, ph3 = 0;
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    const pitchEnv = 1 + 0.32 * Math.exp(-t / 0.035);
    const f = f0 * pitchEnv;
    ph1 += (2 * Math.PI * f) / SR;
    ph2 += (2 * Math.PI * f * 1.50) / SR;
    ph3 += (2 * Math.PI * f * 1.98) / SR;
    const env = Math.min(1, t / 0.004) * Math.exp(-t / 0.42);
    const body = Math.sin(ph1) * 0.72 + Math.sin(ph2) * 0.24 * Math.exp(-t / 0.22) + Math.sin(ph3) * 0.12 * Math.exp(-t / 0.14);
    const mallet = t < 0.04 ? malletLp.process(whiteNoise()) * Math.exp(-t / 0.01) * 0.55 : 0;
    out[i] = lp.process(tanhSat(body * env + mallet, 1.4)) * amp;
  }
  return out;
}

// 5. Heavy Noir Kick + Snare/Rimshot
function synthNoirKick(amp = 0.55) {
  const n = Math.floor(0.45 * SR);
  const out = new Float64Array(n);
  let ph = 0;
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    const f = 44 + 92 * Math.exp(-t / 0.032);
    ph += (2 * Math.PI * f) / SR;
    const env = Math.min(1, t / 0.002) * Math.exp(-t / 0.16);
    const click = t < 0.012 ? whiteNoise() * Math.exp(-t / 0.003) * 0.22 : 0;
    out[i] = tanhSat(Math.sin(ph) * env + click, 1.5) * amp;
  }
  return out;
}

function synthNoirSnare(amp = 0.34, big = false) {
  const n = Math.floor((big ? 0.55 : 0.32) * SR);
  const out = new Float64Array(n);
  const bp = new Biquad('bandpass', big ? 1350 : 1750, 0.85);
  const hp = new Biquad('highpass', 420, 0.7);
  let ph = 0;
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    const f = (big ? 175 : 210) * (1 + 0.4 * Math.exp(-t / 0.015));
    ph += (2 * Math.PI * f) / SR;
    const body = Math.sin(ph) * Math.exp(-t / 0.065) * 0.45;
    const wire = hp.process(bp.process(whiteNoise())) * Math.exp(-t / (big ? 0.16 : 0.095)) * 0.85;
    out[i] = tanhSat(body + wire, 1.2) * amp;
  }
  return out;
}

// 6. Subtle Haunted Celesta / Music-Box Glint (ties back to Oops! Haunted Hotel identity)
function synthCelesta(midi, amp = 0.14) {
  const n = Math.floor(1.1 * SR);
  const out = new Float64Array(n);
  const f0 = midiToHz(midi);
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    const env = Math.min(1, t / 0.003) * Math.exp(-t / 0.32);
    const s =
      Math.sin(2 * Math.PI * f0 * t) * 0.7 +
      Math.sin(2 * Math.PI * f0 * 2.0 * t) * 0.2 * Math.exp(-t / 0.14) +
      Math.sin(2 * Math.PI * f0 * 4.02 * t) * 0.1 * Math.exp(-t / 0.08);
    out[i] = s * env * amp;
  }
  return out;
}

// 7. Night Paper-Wind Bed (very gentle ambient air under 0.0–4.0s)
function synthNightWind(dur, amp = 0.045) {
  const n = Math.floor(dur * SR);
  const out = new Float64Array(n);
  const bp = new Biquad('bandpass', 380, 1.2);
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    const fadeIn = Math.min(1, t / 0.4);
    const fadeOut = Math.min(1, (dur - t) / 0.4);
    if ((i & 127) === 0) {
      bp.set('bandpass', 340 + Math.sin(t * 1.4) * 95, 1.1);
    }
    out[i] = bp.process(whiteNoise()) * fadeIn * fadeOut * amp;
  }
  return out;
}

// ============================================================================
// TACTILE PAPER-CUT SFX (Faithful to src/audio/sfx.js)
// ============================================================================

function sfxPaper(bus, startSec, { filter = 'bandpass', freq = 1800, to = null, q = 1.2, peak = 0.4, attack = 0.02, dur = 0.18 }, pan = 0) {
  const n = Math.floor((dur + 0.05) * SR);
  const buf = new Float64Array(n);
  const flt = new Biquad(filter, freq, q);
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    if (to && (i & 31) === 0) {
      const ratio = Math.min(1, t / Math.max(0.01, dur));
      flt.set(filter, freq * Math.pow(to / freq, ratio), q);
    }
    let env = 0;
    if (t < attack) env = t / Math.max(0.001, attack);
    else if (t < dur) env = Math.pow(1 - (t - attack) / Math.max(0.005, dur - attack), 1.6);
    buf[i] = flt.process(whiteNoise()) * env * peak;
  }
  bus.addMono(startSec, buf, 1, pan);
}

function sfxTone(bus, startSec, { type = 'sine', freq = 220, to = null, peak = 0.5, attack = 0.005, dur = 0.2 }, pan = 0) {
  const n = Math.floor((dur + 0.04) * SR);
  const buf = new Float64Array(n);
  let ph = 0;
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    const ratio = Math.min(1, t / Math.max(0.01, dur));
    const f = to ? freq * Math.pow(to / freq, ratio) : freq;
    ph += (2 * Math.PI * f) / SR;
    let w = Math.sin(ph);
    if (type === 'triangle') {
      w = (2 / Math.PI) * Math.asin(Math.sin(ph));
    }
    let env = 0;
    if (t < attack) env = t / Math.max(0.001, attack);
    else if (t < dur) env = Math.pow(1 - (t - attack) / Math.max(0.005, dur - attack), 1.8);
    buf[i] = w * env * peak;
  }
  bus.addMono(startSec, buf, 1, pan);
}

function sfxBell(bus, startSec, freq, peak = 0.35, dur = 0.45, pan = 0) {
  const n = Math.floor((dur + 0.08) * SR);
  const buf = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    const env = Math.min(1, t / 0.002) * Math.exp(-t / (dur * 0.34));
    const s =
      Math.sin(2 * Math.PI * freq * t) * 0.65 +
      Math.sin(2 * Math.PI * freq * 2.756 * t) * 0.25 * Math.exp(-t / (dur * 0.16)) +
      Math.sin(2 * Math.PI * freq * 5.404 * t) * 0.10 * Math.exp(-t / (dur * 0.08));
    buf[i] = s * env * peak;
  }
  bus.addMono(startSec, buf, 1, pan);
}

// Individual game SFX cues matching src/audio/sfx.js
function triggerSfx(bus, cue, t, opts = {}) {
  const p = opts.pitch ?? 1.0;
  const g = opts.gain ?? 1.0;
  const pan = opts.pan ?? 0;

  if (cue === 'book_turn_slow') {
    sfxPaper(bus, t,        { freq: 480 * p, to: 1850 * p, q: 0.9, peak: 0.55 * g, attack: 0.10, dur: 0.34 }, pan - 0.15);
    sfxPaper(bus, t + 0.18, { freq: 1700 * p, to: 2850 * p, q: 0.75, peak: 0.44 * g, attack: 0.08, dur: 0.24 }, pan + 0.15);
    sfxTone(bus, t + 0.28,  { type: 'triangle', freq: 185 * p, to: 265 * p, peak: 0.22 * g, attack: 0.025, dur: 0.16 }, pan);
  } else if (cue === 'cutscene_door_creak') {
    // Creaking wooden/cardboard hotel door with subtle pitch wobble
    const n = Math.floor(0.55 * SR);
    const buf = new Float64Array(n);
    let ph = 0;
    for (let i = 0; i < n; i++) {
      const sec = i / SR;
      const baseF = 295 * p * Math.pow(465 / 295, Math.min(1, sec / 0.44));
      const f = baseF + Math.sin(2 * Math.PI * 21 * sec) * 18;
      ph += (2 * Math.PI * f) / SR;
      const env = Math.min(1, sec / 0.04) * (sec < 0.44 ? Math.pow(1 - sec / 0.44, 0.7) : 0);
      buf[i] = (2 / Math.PI) * Math.asin(Math.sin(ph)) * env * 0.32 * g;
    }
    bus.addMono(t, buf, 1, pan);
    sfxPaper(bus, t + 0.02, { freq: 1500 * p, to: 2300 * p, q: 1.8, peak: 0.34 * g, attack: 0.05, dur: 0.38 }, pan);
    sfxTone(bus, t + 0.42,  { type: 'sine', freq: 165 * p, to: 95 * p, peak: 0.28 * g, attack: 0.005, dur: 0.11 }, pan);
  } else if (cue === 'bell_ding') {
    sfxPaper(bus, t, { filter: 'highpass', freq: 4200, peak: 0.22 * g, attack: 0.001, dur: 0.025 }, pan);
    sfxBell(bus, t, 1175 * p, 0.48 * g, 0.56, pan);
  } else if (cue === 'book_turn') {
    sfxPaper(bus, t,        { freq: 650 * p, to: 2600 * p, q: 0.85, peak: 0.56 * g, attack: 0.045, dur: 0.16 }, pan);
    sfxTone(bus, t + 0.11,  { type: 'triangle', freq: 220 * p, to: 330 * p, peak: 0.24 * g, attack: 0.01, dur: 0.09 }, pan);
    sfxPaper(bus, t + 0.16, { filter: 'highpass', freq: 2400 * p, peak: 0.34 * g, attack: 0.003, dur: 0.075 }, pan);
  } else if (cue === 'stamp_thud') {
    sfxTone(bus, t,        { type: 'sine', freq: 155 * p, to: 44, peak: 0.92 * g, attack: 0.003, dur: 0.22 }, pan);
    sfxPaper(bus, t,       { filter: 'lowpass', freq: 1200 * p, peak: 0.62 * g, attack: 0.002, dur: 0.11 }, pan);
    sfxPaper(bus, t + 0.06,{ filter: 'bandpass', freq: 2400 * p, q: 1.5, peak: 0.28 * g, attack: 0.01, dur: 0.09 }, pan);
  } else if (cue === 'scare_skill_chime') {
    sfxPaper(bus, t, { freq: 1400 * p, to: 3000 * p, q: 1.1, peak: 0.32 * g, attack: 0.02, dur: 0.16 }, pan);
    sfxBell(bus, t + 0.03, 880 * p, 0.30 * g, 0.20, pan - 0.2);
    sfxBell(bus, t + 0.11, 1175 * p, 0.34 * g, 0.24, pan);
    sfxBell(bus, t + 0.20, 1568 * p, 0.38 * g, 0.36, pan + 0.2);
  } else if (cue === 'scare_skill_scratch') {
    sfxPaper(bus, t,        { freq: 2200 * p, to: 4200 * p, q: 1.9, peak: 0.48 * g, attack: 0.008, dur: 0.11 }, pan - 0.15);
    sfxPaper(bus, t + 0.09, { freq: 1800 * p, to: 3500 * p, q: 1.7, peak: 0.44 * g, attack: 0.008, dur: 0.13 }, pan + 0.15);
    sfxTone(bus, t + 0.06,  { type: 'triangle', freq: 340 * p, to: 690 * p, peak: 0.36 * g, attack: 0.02, dur: 0.26 }, pan);
    sfxBell(bus, t + 0.20, 1319 * p, 0.24 * g, 0.20, pan);
  } else if (cue === 'scare_skill_glass') {
    sfxPaper(bus, t, { freq: 650 * p, to: 2400 * p, q: 1.8, peak: 0.38 * g, attack: 0.05, dur: 0.30 }, pan);
    sfxBell(bus, t + 0.08, 1397 * p, 0.30 * g, 0.28, pan - 0.25);
    sfxBell(bus, t + 0.15, 2093 * p, 0.28 * g, 0.34, pan + 0.25);
    sfxTone(bus, t + 0.06, { type: 'sine', freq: 240 * p, to: 155 * p, peak: 0.30 * g, attack: 0.04, dur: 0.36 }, pan);
  } else if (cue === 'combo_pop') {
    sfxPaper(bus, t,       { filter: 'highpass', freq: 2400 * p, peak: 0.30 * g, attack: 0.002, dur: 0.05 }, pan);
    sfxTone(bus, t,        { type: 'triangle', freq: 392 * p, to: 587 * p, peak: 0.38 * g, attack: 0.006, dur: 0.12 }, pan);
    sfxBell(bus, t + 0.05, 988 * p, 0.36 * g, 0.28, pan);
  } else if (cue === 'event_chaos') {
    sfxBell(bus, t,        1175 * p, 0.40 * g, 0.22, -0.2);
    sfxBell(bus, t + 0.13, 1319 * p, 0.44 * g, 0.28, 0.2);
    sfxTone(bus, t + 0.22, { type: 'triangle', freq: 392 * p, to: 587 * p, peak: 0.34 * g, attack: 0.02, dur: 0.24 }, pan);
    sfxPaper(bus, t + 0.20,{ freq: 1600 * p, to: 3200 * p, q: 1.2, peak: 0.30 * g, attack: 0.03, dur: 0.24 }, pan);
  } else if (cue === 'night_payday') {
    for (let i = 0; i < 4; i++) {
      sfxPaper(bus, t + i * 0.042, { freq: (1900 + i * 320) * p, q: 1.4, peak: 0.40 * g, attack: 0.004, dur: 0.065 }, (i - 1.5) * 0.2);
    }
    sfxBell(bus, t + 0.10, 1047 * p, 0.32 * g, 0.20, -0.2);
    sfxBell(bus, t + 0.19, 1319 * p, 0.36 * g, 0.24, 0.0);
    sfxBell(bus, t + 0.28, 1568 * p, 0.38 * g, 0.38, 0.2);
  } else if (cue === 'book_close') {
    // Dramatic heavy leather book slam
    sfxPaper(bus, t - 0.06, { freq: 2600 * p, to: 520 * p, q: 0.85, peak: 0.65 * g, attack: 0.02, dur: 0.14 }, pan);
    sfxTone(bus, t,         { type: 'sine', freq: 145 * p, to: 42, peak: 0.95 * g, attack: 0.002, dur: 0.24 }, pan);
    sfxPaper(bus, t,        { filter: 'lowpass', freq: 950 * p, peak: 0.72 * g, attack: 0.002, dur: 0.12 }, pan);
    sfxPaper(bus, t + 0.01, { filter: 'bandpass', freq: 1900 * p, q: 1.3, peak: 0.38 * g, attack: 0.003, dur: 0.07 }, pan);
  }
}

// ============================================================================
// COUNT DEBIT'S VILLAINOUS LAUGH ("หึ… หึหึ… ฮะฮะฮ่า") — Formant Vocal Synth
// ============================================================================
function synthDevilLaugh() {
  const dur = 2.65;
  const n = Math.floor(dur * SR);
  const out = new Float64Array(n);

  // Syllables: [start, dur, f0Start, f0End, F1, F2, F3, amp, breath]
  // Deep sly baritone chuckle -> accelerating mocking laugh -> triumphant dark drop
  const syllables = [
    // "หึ..." (sly nasal chuckle)
    { t0: 0.05, d: 0.22, f0a: 138, f0b: 112, f1: 380, f2: 1180, f3: 2450, amp: 0.62, br: 0.40 },
    // pause...
    // "หึ-หึ..." (amused double chuckle)
    { t0: 0.56, d: 0.17, f0a: 148, f0b: 122, f1: 420, f2: 1220, f3: 2500, amp: 0.70, br: 0.35 },
    { t0: 0.78, d: 0.18, f0a: 158, f0b: 128, f1: 460, f2: 1260, f3: 2550, amp: 0.76, br: 0.35 },
    // "ฮะ-ฮะ-ฮ่า!" (open charismatic villain laugh)
    { t0: 1.12, d: 0.18, f0a: 172, f0b: 138, f1: 680, f2: 1180, f3: 2500, amp: 0.88, br: 0.30 },
    { t0: 1.34, d: 0.19, f0a: 164, f0b: 126, f1: 710, f2: 1150, f3: 2480, amp: 0.94, br: 0.30 },
    { t0: 1.57, d: 0.52, f0a: 154, f0b: 98,  f1: 730, f2: 1120, f3: 2420, amp: 1.00, br: 0.34 },
  ];

  for (const s of syllables) {
    const startIdx = Math.floor(s.t0 * SR);
    const len = Math.floor(s.d * SR);
    const flt1 = new Biquad('bandpass', s.f1, 5.2);
    const flt2 = new Biquad('bandpass', s.f2, 7.0);
    const flt3 = new Biquad('bandpass', s.f3, 8.5);
    const breathFlt = new Biquad('bandpass', 1900, 1.4);
    const warmLp = new Biquad('lowpass', 3400, 0.75);
    let ph = 0;

    for (let i = 0; i < len; i++) {
      const idx = startIdx + i;
      if (idx >= n) break;
      const u = i / len;
      const t = i / SR;
      // Natural pitch drop + slight devilish vibrato on final long syllable
      const vib = s.d > 0.3 ? Math.sin(2 * Math.PI * 5.8 * t) * 3.5 : 0;
      const f0 = s.f0a + (s.f0b - s.f0a) * Math.pow(u, 0.85) + vib;
      ph += f0 / SR;
      if (ph >= 1) ph -= 1;

      // Rosenberg-like glottal pulse (rich chesty male baritone voice)
      let glottal = 0;
      if (ph < 0.42) {
        glottal = 0.5 * (1 - Math.cos((Math.PI * ph) / 0.42));
      } else if (ph < 0.58) {
        glottal = Math.cos((Math.PI * (ph - 0.42)) / (2 * 0.16));
      }
      // Subtle sub-harmonic growl for villainous texture
      const growl = 1 + 0.14 * Math.sin(2 * Math.PI * (f0 * 0.5) * t);

      // Syllable envelope: aspirate 'h' attack then voiced vowel then tapering tail
      const hEnv = Math.exp(-t / 0.032) * s.br;
      const vEnv = Math.min(1, Math.max(0, (t - 0.012) / 0.028)) * Math.pow(1 - u, 0.75);
      const breath = breathFlt.process(whiteNoise()) * (hEnv + vEnv * 0.16);
      const source = (glottal - 0.25) * growl * vEnv + breath;

      const formants =
        flt1.process(source) * 2.2 +
        flt2.process(source) * 1.45 +
        flt3.process(source) * 0.65;

      out[idx] += warmLp.process(tanhSat(formants, 1.35)) * s.amp * 0.62;
    }
  }
  return out;
}

// ============================================================================
// COMPOSE THE 40.0s SKYFALL-NOIR SCORE
// ============================================================================
const bgmBus = new StereoBus(TOTAL_SAMPLES);
const sfxBus = new StereoBus(TOTAL_SAMPLES);
const laughBus = new StereoBus(TOTAL_SAMPLES);

const beatMap = {
  schemaVersion: 1,
  project: 'Oops! Haunted Hotel',
  durationSec: DURATION,
  sampleRate: SR,
  key: 'C minor',
  bpm: BPM,
  beatSec: BEAT,
  targetLoudnessLufs: -14.0,
  truePeakMaxDbtp: -1.0,
  sections: [
    { id: 'open_book_cover', startSec: 0.0, endSec: 2.0, energy: 'whisper' },
    { id: 'open_book_zoom', startSec: 2.0, endSec: 4.0, energy: 'intrigue' },
    { id: 'gameplay_counter', startSec: 4.0, endSec: 8.5, energy: 'groove' },
    { id: 'gameplay_decor', startSec: 8.5, endSec: 13.0, energy: 'build' },
    { id: 'peak_haunt_montage', startSec: 13.0, endSec: 20.5, energy: 'peak_1' },
    { id: 'peak_combo_payday', startSec: 20.5, endSec: 28.0, energy: 'peak_2' },
    { id: 'climax_wax_seal', startSec: 28.0, endSec: 33.5, energy: 'climax' },
    { id: 'hard_silence_zoom_out', startSec: 33.5, endSec: 34.2, energy: 'silence' },
    { id: 'close_book_logo', startSec: 34.2, endSec: 37.2, energy: 'slam_resolve' },
    { id: 'stinger_devil_laugh', startSec: 37.2, endSec: 40.0, energy: 'stinger' },
  ],
  musicalBeatsSec: [],
  sfxEvents: [],
};

// Record exact beat grid from 4.0s to 33.25s for video editor snap-cuts
for (let t = 4.0; t <= 33.501; t += BEAT) {
  beatMap.musicalBeatsSec.push(Number(t.toFixed(3)));
}

function addPianoChord(t, midis, dur, vel = 0.72) {
  midis.forEach((m, idx) => {
    const pan = -0.35 + (idx / Math.max(1, midis.length - 1)) * 0.7;
    bgmBus.addMono(t + idx * 0.014, synthPianoNote(m, dur, vel), 0.38, pan);
  });
}

function addStringChord(t, midis, dur, amp = 0.24, attack = 0.35, release = 0.45, bright = 1.0) {
  midis.forEach((m) => {
    const st = synthStringNote(m, dur, amp, attack, release, bright);
    bgmBus.addStereo(t, st.L, st.R, 1.0);
  });
}

function addBrassChord(t, midis, dur, amp = 0.28, attack = 0.14, swell = false) {
  midis.forEach((m) => {
    const br = synthBrassNote(m, dur, amp, attack, swell);
    bgmBus.addStereo(t, br.L, br.R, 1.0);
  });
}

// --- SECTION 1 & 2: 0.0–4.0s (Opening Book Cover + Zoom Into Hotel) ---
// Sparse, haunting Skyfall-style C minor piano + subtle night paper-wind
bgmBus.addMono(0.0, synthNightWind(4.2, 0.048), 1.0, 0);
addPianoChord(0.05, [36, 48, 55, 63], 2.2, 0.65); // Deep Cm
bgmBus.addMono(1.05, synthPianoNote(67, 1.2, 0.56), 0.36, 0.2); // G4
bgmBus.addMono(1.60, synthPianoNote(68, 0.9, 0.58), 0.36, 0.25); // Ab4 (signature noir tension!)
addPianoChord(2.00, [44, 51, 55, 63], 1.8, 0.74); // Abmaj7 on "...ยกเว้นดอกจันท้ายสัญญา"
bgmBus.addMono(2.85, synthPianoNote(62, 0.8, 0.65), 0.36, 0.15); // D4
bgmBus.addMono(3.35, synthPianoNote(59, 0.75, 0.72), 0.38, 0.1); // B3 (leading tone into C!)
// Subtle dark cello swell leading into 4.0s
addStringChord(2.0, [36, 48], 2.0, 0.16, 0.8, 0.3, 0.65);

// --- SECTION 3: 4.0–8.5s (Lobby Pan & Counter Check-in — 6 beats at 80 BPM) ---
// Slow, weighty Skyfall noir pulse enters: Cm9 (3 beats) -> Abmaj7 (3 beats)
addStringChord(4.0, [36, 48, 55, 62, 63], 2.25, 0.25, 0.30, 0.45, 0.85); // Cm9
addStringChord(6.25, [32, 44, 51, 55, 60], 2.25, 0.26, 0.28, 0.45, 0.90); // Abmaj7
// Piano rhythmic anchors on downbeats
addPianoChord(4.0, [36, 48, 55, 63], 1.4, 0.75);
addPianoChord(5.5, [48, 55, 62], 0.75, 0.62);
addPianoChord(6.25, [32, 44, 51, 60], 1.4, 0.75);
addPianoChord(7.75, [44, 51, 55], 0.75, 0.62);
// Iconic chromatic noir motif on celesta/piano upper register
bgmBus.addMono(4.75, synthCelesta(79, 0.11), 1.0, 0.35); // G5
bgmBus.addMono(5.50, synthCelesta(80, 0.12), 1.0, 0.35); // Ab5
bgmBus.addMono(7.00, synthCelesta(79, 0.11), 1.0, -0.35); // G5
bgmBus.addMono(7.75, synthCelesta(75, 0.12), 1.0, -0.35); // Eb5
// Heavy slow noir drums (4.0..8.5s)
for (let b = 0; b < 6; b++) {
  const t = 4.0 + b * BEAT;
  if (b % 3 === 0) {
    bgmBus.addMono(t, synthNoirKick(0.55), 1.0, 0);
    bgmBus.addMono(t, synthTimpani(36, 0.40, 1.0), 1.0, -0.15);
  }
  if (b % 3 === 1) {
    bgmBus.addMono(t + BEAT * 0.5, synthNoirKick(0.36), 1.0, 0);
  }
  if (b % 3 === 2) {
    bgmBus.addMono(t, synthNoirSnare(0.28, false), 1.0, 0.08);
  }
}

// --- SECTION 4: 8.5–13.0s (Room Decor Snap-Cuts — 6 beats, building tension) ---
// Fm9 (3 beats) -> G7b9 (3 beats)
addStringChord(8.5, [29, 41, 48, 56, 63, 67], 2.25, 0.28, 0.25, 0.4, 1.05); // Fm9
addStringChord(10.75, [31, 43, 47, 53, 56, 62], 2.25, 0.32, 0.22, 0.35, 1.25); // G7b9
// Warm French horn enters on the build!
addBrassChord(8.5, [41, 53, 56], 2.0, 0.19, 0.25, false);
addBrassChord(10.75, [43, 55, 59], 2.2, 0.26, 0.15, true); // Swell into 13.0s peak!
// Piano chords
addPianoChord(8.5, [41, 48, 56, 63], 1.4, 0.78);
addPianoChord(10.75, [43, 47, 53, 56], 1.8, 0.84);
// Drums + rising timpani roll into 13.0s
for (let b = 0; b < 6; b++) {
  const t = 8.5 + b * BEAT;
  if (b === 0 || b === 3) {
    bgmBus.addMono(t, synthNoirKick(0.60), 1.0, 0);
    bgmBus.addMono(t, synthTimpani(b === 0 ? 41 : 43, 0.48, 1.1), 1.0, 0.1);
  }
  if (b === 1 || b === 4) {
    bgmBus.addMono(t, synthNoirSnare(0.32, false), 1.0, -0.05);
  }
  if (b === 5) {
    // 4-hit timpani fill leading into 13.0s drop
    for (let k = 0; k < 4; k++) {
      bgmBus.addMono(t + k * (BEAT / 4), synthTimpani(43, 0.32 + k * 0.11, 0.55), 1.0, -0.2 + k * 0.13);
    }
  }
}

// --- SECTION 5: 13.0–20.5s (PEAK 1: Haunt Montage — 10 beats, Full Skyfall Orchestra!) ---
// Chords: Cm9 (13.0–15.25) -> Abmaj7 (15.25–17.5) -> Fm9 (17.5–19.0) -> G7b9 (19.0–20.5)
addStringChord(13.0,  [36, 48, 55, 63, 72, 74], 2.25, 0.32, 0.14, 0.35, 1.35);
addStringChord(15.25, [32, 44, 51, 60, 67, 72], 2.25, 0.32, 0.14, 0.35, 1.35);
addStringChord(17.5,  [29, 41, 48, 56, 63, 72], 1.50, 0.34, 0.12, 0.32, 1.40);
addStringChord(19.0,  [31, 43, 47, 53, 56, 68], 1.50, 0.36, 0.12, 0.32, 1.48);

// Full dramatic Brass stabs & sustains
addBrassChord(13.0,  [36, 48, 55, 63], 1.9, 0.34, 0.08, false);
addBrassChord(15.25, [32, 44, 51, 60], 1.9, 0.34, 0.08, false);
addBrassChord(17.5,  [41, 48, 56, 63], 1.3, 0.36, 0.08, false);
addBrassChord(19.0,  [43, 47, 53, 56], 1.45, 0.38, 0.10, true);

// Soaring original Noir String/Brass melody line (spy-drama contour)
const mel1 = [
  [13.00, 72, 1.2], [14.50, 74, 0.7], [15.25, 75, 1.3], [16.75, 72, 0.7],
  [17.50, 77, 1.0], [18.625, 75, 0.4], [19.00, 74, 1.3],
];
for (const [t, m, d] of mel1) {
  const st = synthStringNote(m, d, 0.26, 0.10, 0.25, 1.5);
  bgmBus.addStereo(t, st.L, st.R, 1.0);
}

// Heavy orchestral drums (13.0..20.5s, 10 beats)
for (let b = 0; b < 10; b++) {
  const t = 13.0 + b * BEAT;
  if (b % 2 === 0) {
    bgmBus.addMono(t, synthNoirKick(0.66), 1.0, 0);
    bgmBus.addMono(t, synthTimpani(b < 3 ? 36 : b < 6 ? 32 : b < 8 ? 41 : 43, 0.56, 1.2), 1.0, b % 4 === 0 ? -0.2 : 0.2);
  } else {
    bgmBus.addMono(t, synthNoirSnare(0.40, true), 1.0, 0);
    bgmBus.addMono(t + BEAT * 0.5, synthNoirKick(0.44), 1.0, 0);
  }
}

// --- SECTION 6: 20.5–28.0s (PEAK 2: Combo & Payday — 10 beats, Driving Energy!) ---
// Chords: Cm9 (20.5–22.75) -> Eb/Bb (22.75–24.25) -> Abmaj7 (24.25–26.5) -> Fm7b5/D (26.5–28.0)
addStringChord(20.5,  [36, 48, 55, 63, 72, 79], 2.25, 0.35, 0.12, 0.35, 1.45);
addStringChord(22.75, [34, 46, 55, 63, 70, 79], 1.50, 0.34, 0.12, 0.32, 1.45);
addStringChord(24.25, [32, 44, 51, 60, 67, 75], 2.25, 0.36, 0.12, 0.35, 1.50);
addStringChord(26.5,  [38, 44, 53, 60, 68, 74], 1.50, 0.38, 0.12, 0.30, 1.55);

addBrassChord(20.5,  [36, 48, 55, 63], 2.0, 0.38, 0.07, false);
addBrassChord(22.75, [34, 46, 55, 63], 1.35, 0.36, 0.07, false);
addBrassChord(24.25, [32, 44, 51, 60], 2.0, 0.38, 0.07, false);
addBrassChord(26.5,  [38, 44, 53, 60], 1.45, 0.40, 0.08, true);

// Second soaring phrase (higher, triumphant mischief)
const mel2 = [
  [20.50, 79, 1.3], [22.00, 80, 0.7], [22.75, 79, 0.9], [23.875, 75, 0.4],
  [24.25, 79, 1.1], [25.75, 77, 0.7], [26.50, 75, 0.8], [27.25, 74, 0.7],
];
for (const [t, m, d] of mel2) {
  const st = synthStringNote(m, d, 0.28, 0.09, 0.25, 1.55);
  bgmBus.addStereo(t, st.L, st.R, 1.0);
}

// Driving drums + syncopated kicks (20.5..28.0s, 10 beats)
for (let b = 0; b < 10; b++) {
  const t = 20.5 + b * BEAT;
  if (b % 2 === 0) {
    bgmBus.addMono(t, synthNoirKick(0.70), 1.0, 0);
    bgmBus.addMono(t, synthTimpani(b < 3 ? 36 : b < 5 ? 34 : b < 8 ? 32 : 38, 0.60, 1.1), 1.0, b % 4 === 0 ? -0.22 : 0.22);
  } else {
    bgmBus.addMono(t, synthNoirSnare(0.44, true), 1.0, 0);
    bgmBus.addMono(t + BEAT * 0.5, synthNoirKick(0.48), 1.0, 0);
  }
}

// --- SECTION 7: 28.0–33.5s (CLIMAX: 5 งวด · 5 ล้าน · ห้ามเบี้ยว — Massive G7b9 Swell!) ---
// 28.0–30.25: Fm9/Ab -> 30.25–33.46: Giant G7b9 orchestral crescendo -> HARD CUT at 33.50s!
addStringChord(28.0,  [32, 44, 53, 60, 68, 77], 2.25, 0.36, 0.14, 0.30, 1.50);
addBrassChord(28.0,   [32, 44, 53, 60], 2.1, 0.38, 0.10, false);

addStringChord(30.25, [31, 43, 47, 53, 56, 68, 74], 3.20, 0.42, 0.20, 0.05, 1.65);
addBrassChord(30.25,  [31, 43, 47, 53, 56, 62], 3.20, 0.46, 0.18, true); // Huge Skyfall swell!

// Dramatic climax timpani & hits
bgmBus.addMono(28.00, synthTimpani(32, 0.68, 1.3), 1.0, -0.2);
bgmBus.addMono(28.00, synthNoirKick(0.74), 1.0, 0);
bgmBus.addMono(28.75, synthNoirSnare(0.46, true), 1.0, 0);
bgmBus.addMono(29.50, synthTimpani(38, 0.66, 1.2), 1.0, 0.2);
bgmBus.addMono(30.25, synthTimpani(31, 0.78, 1.5), 1.0, 0);
bgmBus.addMono(30.25, synthNoirKick(0.78), 1.0, 0);
// Wax seal accent hit at 31.0s
bgmBus.addMono(31.00, synthTimpani(43, 0.74, 1.4), 1.0, 0);
// Crescendo timpani roll 31.4 -> 33.42s right into the hard cut!
for (let i = 0; i < 16; i++) {
  const t = 31.40 + i * 0.125;
  const grow = 0.26 + (i / 15) * 0.56;
  bgmBus.addMono(t, synthTimpani(31 + (i % 2 === 0 ? 0 : 12), grow, 0.45), 1.0, (i % 2 === 0 ? -0.18 : 0.18));
}

// --- SECTION 8: 33.5–34.2s (HARD SILENCE — Zoom out into book) ---
// Apply hall reverb to the first 33.5s orchestral body, THEN enforce a razor-sharp hard silence cut at 33.50s!
applyHallReverb(bgmBus, 0.28, 0.80, 3200);

// Razor-sharp Hard Silence gate from 33.50s to 34.20s (with 45ms smooth anti-click ramp)
const cutStart = Math.floor(33.48 * SR);
const cutEnd = Math.floor(33.53 * SR);
const silenceEnd = Math.floor(34.20 * SR);
for (let i = cutStart; i < silenceEnd; i++) {
  if (i < cutEnd) {
    const k = 1 - (i - cutStart) / (cutEnd - cutStart);
    bgmBus.L[i] *= k * k;
    bgmBus.R[i] *= k * k;
  } else {
    bgmBus.L[i] = 0;
    bgmBus.R[i] = 0;
  }
}

// --- SECTION 9: 34.2–37.2s (Book Slams Shut + Lone Noir Piano Resolve) ---
// Add the lone dark Cm(add9) closing piano strike AFTER the hard silence gate, with its own dark tail!
const outroBus = new StereoBus(TOTAL_SAMPLES);
outroBus.addMono(34.24, synthPianoNote(36, 3.0, 0.88), 0.55, -0.15); // C2
outroBus.addMono(34.25, synthPianoNote(48, 3.0, 0.82), 0.48, 0.05);  // C3
outroBus.addMono(34.27, synthPianoNote(55, 2.8, 0.72), 0.40, 0.18);  // G3
outroBus.addMono(34.29, synthPianoNote(62, 2.8, 0.68), 0.36, 0.25);  // D4 (add9 mystery)
outroBus.addMono(34.31, synthPianoNote(63, 2.8, 0.70), 0.38, -0.22); // Eb4 (minor)
// Subtle low cello sustain fading gently before the devil laugh
const outroCello = synthStringNote(36, 2.6, 0.18, 0.08, 0.9, 0.55);
outroBus.addStereo(34.24, outroCello.L, outroCello.R, 1.0);
applyHallReverb(outroBus, 0.34, 0.82, 2600);

// Merge outroBus into bgmBus (only from 34.20s onward so silence stays pure!)
for (let i = silenceEnd; i < TOTAL_SAMPLES; i++) {
  // Smooth fade out of outro tail by 39.8s
  const sec = i / SR;
  const fade = sec > 37.5 ? Math.max(0, 1 - (sec - 37.5) / 2.2) : 1;
  bgmBus.L[i] = outroBus.L[i] * fade;
  bgmBus.R[i] = outroBus.R[i] * fade;
}

// ============================================================================
// PLACE ALL TACTILE PAPER-CUT SFX & DEVIL LAUGH ON TIMECODES
// ============================================================================
const sfxSchedule = [
  { t: 0.15,  cue: 'book_turn_slow',      opts: { gain: 1.05, pan: 0.0 },   beat: 'open_book_cover' },
  { t: 2.15,  cue: 'cutscene_door_creak', opts: { gain: 0.95, pan: -0.1 },  beat: 'open_book_zoom' },
  { t: 4.35,  cue: 'bell_ding',           opts: { gain: 0.95, pan: 0.15 },  beat: 'gameplay_counter' },
  { t: 8.85,  cue: 'book_turn',           opts: { gain: 1.0,  pan: -0.15 }, beat: 'gameplay_decor' },
  { t: 10.75, cue: 'stamp_thud',          opts: { gain: 0.95, pan: 0.0 },   beat: 'gameplay_decor' },
  { t: 13.50, cue: 'scare_skill_chime',   opts: { gain: 1.0,  pan: -0.2 },  beat: 'peak_haunt_montage' },
  { t: 16.00, cue: 'scare_skill_scratch', opts: { gain: 1.0,  pan: 0.2 },   beat: 'peak_haunt_montage' },
  { t: 18.50, cue: 'scare_skill_glass',   opts: { gain: 1.0,  pan: -0.1 },  beat: 'peak_haunt_montage' },
  { t: 21.25, cue: 'combo_pop',           opts: { gain: 0.95, pitch: 1.00, pan: -0.25 }, beat: 'peak_combo_payday' },
  { t: 22.75, cue: 'combo_pop',           opts: { gain: 1.00, pitch: 1.15, pan: 0.0 },   beat: 'peak_combo_payday' },
  { t: 24.25, cue: 'combo_pop',           opts: { gain: 1.05, pitch: 1.32, pan: 0.25 },  beat: 'peak_combo_payday' },
  { t: 25.00, cue: 'event_chaos',         opts: { gain: 0.95, pan: 0.0 },   beat: 'peak_combo_payday' },
  { t: 26.50, cue: 'night_payday',        opts: { gain: 1.05, pan: 0.0 },   beat: 'peak_combo_payday' },
  { t: 31.00, cue: 'stamp_thud',          opts: { gain: 1.18, pitch: 0.88, pan: 0.0 },  beat: 'climax_wax_seal' },
  { t: 34.20, cue: 'book_close',          opts: { gain: 1.25, pitch: 0.92, pan: 0.0 },  beat: 'close_book_logo' },
  { t: 34.22, cue: 'stamp_thud',          opts: { gain: 1.15, pitch: 0.78, pan: 0.0 },  beat: 'close_book_logo' },
];

for (const ev of sfxSchedule) {
  triggerSfx(sfxBus, ev.cue, ev.t, ev.opts);
  beatMap.sfxEvents.push({ timeSec: ev.t, cue: ev.cue, beatId: ev.beat });
}

// Gentle room reverb on SFX so they sit inside the same acoustic space
applyHallReverb(sfxBus, 0.14, 0.62, 3800);

// Keep 33.50–34.14s pure silence on SFX bus too
for (let i = Math.floor(33.50 * SR); i < Math.floor(34.14 * SR); i++) {
  sfxBus.L[i] = 0;
  sfxBus.R[i] = 0;
}

// Count Debit's villainous laugh at 37.25s (isolated stem + mixed into SFX bus)
const laughMono = synthDevilLaugh();
const laughOnlyBus = new StereoBus(Math.floor(3.2 * SR));
laughOnlyBus.addMono(0.05, laughMono, 3.8, 0);
applyHallReverb(laughOnlyBus, 0.28, 0.76, 2900);

// Place laugh onto full 40s laughBus & sfxBus at 37.20s
laughBus.addStereo(37.20, laughOnlyBus.L, laughOnlyBus.R, 1.0);
sfxBus.addStereo(37.20, laughOnlyBus.L, laughOnlyBus.R, 1.0);
beatMap.sfxEvents.push({ timeSec: 37.25, cue: 'devil_evil_laugh', beatId: 'stinger_devil_laugh' });

// ============================================================================
// DYNAMIC DUCKING & STEREO MIX (BGM ducks softly under key SFX)
// ============================================================================
const mixBus = new StereoBus(TOTAL_SAMPLES);
let envFollow = 0;
const atkCoeff = Math.exp(-1 / (0.008 * SR));
const relCoeff = Math.exp(-1 / (0.14 * SR));

for (let i = 0; i < TOTAL_SAMPLES; i++) {
  const sfxPeak = Math.max(Math.abs(sfxBus.L[i]), Math.abs(sfxBus.R[i]));
  envFollow = sfxPeak > envFollow
    ? atkCoeff * envFollow + (1 - atkCoeff) * sfxPeak
    : relCoeff * envFollow + (1 - relCoeff) * sfxPeak;
  // Gentle ducking up to -3.5 dB when SFX hits
  const duck = 1 / (1 + envFollow * 0.9);
  mixBus.L[i] = bgmBus.L[i] * duck * 0.92 + sfxBus.L[i] * 0.95;
  mixBus.R[i] = bgmBus.R[i] * duck * 0.92 + sfxBus.R[i] * 0.95;

  // Clean fade-in (first 15ms) and fade-out (last 180ms)
  if (i < SR * 0.015) {
    const k = i / (SR * 0.015);
    mixBus.L[i] *= k; mixBus.R[i] *= k;
    bgmBus.L[i] *= k; bgmBus.R[i] *= k;
  } else if (i > TOTAL_SAMPLES - SR * 0.18) {
    const k = Math.max(0, (TOTAL_SAMPLES - i) / (SR * 0.18));
    mixBus.L[i] *= k; mixBus.R[i] *= k;
    bgmBus.L[i] *= k; bgmBus.R[i] *= k;
    sfxBus.L[i] *= k; sfxBus.R[i] *= k;
  }
}

// ============================================================================
// WAV WRITER (16-bit PCM Stereo, 48kHz, soft-limited for clean pre-master export)
// ============================================================================
function writeWav(filePath, L, R, targetPeak = 0.88) {
  let maxAbs = 1e-6;
  for (let i = 0; i < L.length; i++) {
    const a = Math.max(Math.abs(L[i]), Math.abs(R[i]));
    if (a > maxAbs) maxAbs = a;
  }
  const scale = maxAbs > targetPeak ? targetPeak / maxAbs : 1.0;

  const numChannels = 2;
  const bitsPerSample = 16;
  const blockAlign = (numChannels * bitsPerSample) / 8;
  const byteRate = SR * blockAlign;
  const dataSize = L.length * blockAlign;
  const buf = Buffer.alloc(44 + dataSize);

  buf.write('RIFF', 0);
  buf.writeUInt32LE(36 + dataSize, 4);
  buf.write('WAVE', 8);
  buf.write('fmt ', 12);
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20); // PCM
  buf.writeUInt16LE(numChannels, 22);
  buf.writeUInt32LE(SR, 24);
  buf.writeUInt32LE(byteRate, 28);
  buf.writeUInt16LE(blockAlign, 32);
  buf.writeUInt16LE(bitsPerSample, 34);
  buf.write('data', 36);
  buf.writeUInt32LE(dataSize, 40);

  let offset = 44;
  for (let i = 0; i < L.length; i++) {
    const sL = Math.max(-1, Math.min(1, L[i] * scale));
    const sR = Math.max(-1, Math.min(1, R[i] * scale));
    buf.writeInt16LE(Math.round(sL * 32767), offset);
    buf.writeInt16LE(Math.round(sR * 32767), offset + 2);
    offset += 4;
  }
  fs.writeFileSync(filePath, buf);
  return { maxAbs, scale, bytes: buf.length };
}

const rawMixPath = path.join(OUT_DIR, '_raw-mix.wav');
const bgmPath = path.join(OUT_DIR, 'teaser-bgm-only.wav');
const sfxPath = path.join(OUT_DIR, 'teaser-sfx-only.wav');
const laughPath = path.join(OUT_DIR, 'teaser-laugh-only.wav');
const beatMapPath = path.join(OUT_DIR, 'teaser-beat-map.json');

const rMix = writeWav(rawMixPath, mixBus.L, mixBus.R, 0.89);
const rBgm = writeWav(bgmPath, bgmBus.L, bgmBus.R, 0.86);
const rSfx = writeWav(sfxPath, sfxBus.L, sfxBus.R, 0.86);
const rLaugh = writeWav(laughPath, laughOnlyBus.L, laughOnlyBus.R, 0.86);

fs.writeFileSync(beatMapPath, JSON.stringify(beatMap, null, 2), 'utf8');

console.log('Rendered stems successfully:');
console.log('  _raw-mix.wav      :', rMix);
console.log('  teaser-bgm-only   :', rBgm);
console.log('  teaser-sfx-only   :', rSfx);
console.log('  teaser-laugh-only :', rLaugh);
console.log('  teaser-beat-map   :', beatMapPath);
