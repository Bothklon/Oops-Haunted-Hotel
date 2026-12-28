// Per-ghost Paper-Cut Scare Choreography & Signature Micro-Particles (10 ghosts).
// Art & motion curves only: zero game logic, zero runtime filters, 16-24px baked particle textures.
import { INK, RIM, bake, cut, line, dot, oval, round, path, cutPoly } from './paint.js';

export const GHOST_SCARE_TYPES = Object.freeze([
  'ghost_basic',
  'ghost_cat',
  'ghost_musicbox',
  'ghost_mid',
  'ghost_doll',
  'ghost_bellboy',
  'ghost_mirror',
  'ghost_maid',
  'ghost_boss',
  'ghost_devil',
]);

const FALLBACK_TYPE = 'ghost_basic';
const normType = (t) => (GHOST_SCARE_TYPES.includes(t) ? t : FALLBACK_TYPE);
const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

const REDUCED_POSE = Object.freeze({ dx: 0, dy: 0, sx: 1, sy: 1, rot: 0, alpha: 1 });

// ---- 1. PROCEDURAL PAPER-CUT SCARE POSE (offset/multiplier over ceiling peek) ----
export function ghostScarePose(ghostType, age = 0, show = 1.2, { reduced = false, skillTriggered = false } = {}) {
  if (reduced) return { ...REDUCED_POSE };
  const type = normType(ghostType);
  const t = Math.max(0, Number(age) || 0);
  const dur = Math.max(0.18, Number(show) || 1.2);
  const u = clamp(t / dur, 0, 1);
  const env = Math.sin(u * Math.PI);
  const amp = skillTriggered ? 1.28 : 1;

  switch (type) {
    case 'ghost_basic': {
      // Billy: "Peek-a-boo!" bouncy sheet squash & stretch
      const pulse = Math.sin(t * 14) * env * amp;
      const hop = Math.abs(Math.sin(t * 10)) * 3.5 * env * amp;
      return {
        dx: 0,
        dy: -hop,
        sx: 1 + pulse * 0.22 + (skillTriggered ? 0.08 * env : 0),
        sy: 1 - pulse * 0.14 + (skillTriggered ? 0.06 * env : 0),
        rot: Math.sin(t * 8) * 0.09 * env * amp,
        alpha: 1,
      };
    }

    case 'ghost_cat': {
      // Midnight: quick diagonal feline pounce
      const sweep = Math.sin(u * Math.PI * 1.6);
      return {
        dx: sweep * 13 * amp,
        dy: Math.sin(u * Math.PI) * 6.5 * amp,
        sx: 1 + 0.12 * env * amp,
        sy: 1 - 0.08 * env,
        rot: -0.22 * sweep * amp,
        alpha: 1,
      };
    }

    case 'ghost_musicbox': {
      // Melody: wind-up music-box ballerina twirl
      const c = Math.cos(t * (skillTriggered ? 11.5 : 9.2));
      const sx = (c >= 0 ? 1 : -1) * (0.28 + Math.abs(c) * 0.72);
      return {
        dx: Math.sin(t * 5) * 4 * env * amp,
        dy: Math.sin(t * 7) * 3 * env * amp,
        sx,
        sy: 1 + 0.08 * env * amp,
        rot: Math.sin(t * 5.2) * 0.16 * env * amp,
        alpha: 1,
      };
    }

    case 'ghost_mid': {
      // Madame Velvet: smooth horizontal hallway glide
      const glide = Math.sin(u * Math.PI * 2);
      return {
        dx: glide * 15 * amp,
        dy: Math.abs(glide) * 2.5 * env,
        sx: 1 + 0.08 * env * amp,
        sy: 1 - 0.04 * env,
        rot: Math.cos(u * Math.PI * 2) * 0.15 * env * amp,
        alpha: 0.92 + 0.08 * Math.abs(glide),
      };
    }

    case 'ghost_doll': {
      // Dolly: stepped mechanical paper-doll head tilt
      const step = Math.floor(t * (skillTriggered ? 8.5 : 6.5)) % 4;
      const tilt = step === 0 ? -0.26 : step === 1 ? 0.28 : step === 2 ? -0.18 : 0.22;
      const twitch = (step % 2 ? 1 : -1) * 2.2 * env * amp;
      return {
        dx: twitch,
        dy: 0,
        sx: 1 + (skillTriggered ? 0.07 * env : 0),
        sy: 1 + (step % 2 ? 0.05 : -0.04) * env * amp,
        rot: tilt * env * amp,
        alpha: 1,
      };
    }

    case 'ghost_bellboy': {
      // Mr. Bell: springy vertical bellhop bounce
      const b = Math.abs(Math.sin(t * (skillTriggered ? 14 : 11.5)));
      return {
        dx: Math.sin(t * 6) * 2.5 * env,
        dy: -b * 8.5 * env * amp,
        sx: 1 - (b - 0.45) * 0.16 * env * amp,
        sy: 1 + (b - 0.45) * 0.24 * env * amp,
        rot: Math.sin(t * 11.5) * 0.1 * env * amp,
        alpha: 1,
      };
    }

    case 'ghost_mirror': {
      // Mira: abrupt mirror-flip flicker across the glass
      const flip = Math.floor(t * (skillTriggered ? 7.5 : 5.5)) % 2 === 0 ? 1 : -1;
      const shimmer = 0.72 + 0.28 * Math.abs(Math.cos(t * 15));
      return {
        dx: flip * 5.5 * env * amp,
        dy: Math.sin(t * 8) * 2 * env,
        sx: flip * (1 + 0.09 * env * amp),
        sy: 1 + 0.05 * env,
        rot: flip * 0.08 * env * amp,
        alpha: shimmer,
      };
    }

    case 'ghost_maid': {
      // Mrs. Dusty: brisk circular feather-duster sweep
      const ang = t * (skillTriggered ? 10.5 : 8.5);
      return {
        dx: Math.cos(ang) * 11 * env * amp,
        dy: Math.sin(ang) * 5 * env * amp,
        sx: 1 + 0.07 * Math.abs(Math.cos(ang)) * env * amp,
        sy: 1 + 0.05 * env,
        rot: Math.sin(ang) * 0.22 * env * amp,
        alpha: 1,
      };
    }

    case 'ghost_boss': {
      // Lord Grave: looming dark swell
      const grow = 1 + 0.28 * env * amp;
      return {
        dx: 0,
        dy: 4.5 * env * amp,
        sx: grow,
        sy: grow,
        rot: Math.sin(t * 4.2) * 0.08 * env * amp,
        alpha: 1,
      };
    }

    case 'ghost_devil': {
      // Count Debit: sharp debt-collector swoop & flourish
      const swoosh = Math.sin(u * Math.PI * 2);
      return {
        dx: swoosh * 12 * amp,
        dy: Math.sin(u * Math.PI) * 5.5 * amp,
        sx: 1 + 0.14 * env * amp,
        sy: 1 + 0.08 * env * amp,
        rot: Math.sin(t * 12) * 0.19 * env * amp,
        alpha: 1,
      };
    }

    default:
      return { ...REDUCED_POSE };
  }
}

// ---- 2. BAKED 16-24px PAPER-CUT SIGNATURE PARTICLES (cached once per ghost) ----
function drawFourStar(g, cx, cy, sz, color, seed) {
  cut(g, cutPoly([
    [cx, cy - sz],
    [cx + sz * 0.34, cy - sz * 0.34],
    [cx + sz, cy],
    [cx + sz * 0.34, cy + sz * 0.34],
    [cx, cy + sz],
    [cx - sz * 0.34, cy + sz * 0.34],
    [cx - sz, cy],
    [cx - sz * 0.34, cy - sz * 0.34],
  ], seed, 0.05), color, { depth: 0, rim: 0, wash: 0, grain: 0 });
}

export function ghostScareParticle(ghostType) {
  const type = normType(ghostType);

  switch (type) {
    case 'ghost_basic':
      // Fluffy cream paper-cut puff with tiny playful peek-eyes
      return bake('scare-p-ghost_basic', 20, 20, (g) => {
        cut(g, oval(10, 11, 7.2, 6.2), '#f5f2ea', { depth: 1.5, to: '#d7e2db', seed: 1201 });
        cut(g, oval(6.2, 8.5, 4.2, 3.8), '#faf6ee', { depth: 0.8, rim: 0.6, seed: 1202 });
        cut(g, oval(13.8, 8.8, 4.0, 3.6), '#faf6ee', { depth: 0.8, rim: 0.6, seed: 1203 });
        dot(g, 8.1, 10.5, 1.15, INK);
        dot(g, 11.9, 10.5, 1.15, INK);
      });

    case 'ghost_cat':
      // Golden paper-cut claw scratch arcs
      return bake('scare-p-ghost_cat', 22, 22, (g) => {
        line(g, 'M4 6 Q11 9 17 17', '#ffe28a', 2.4, 0.95);
        line(g, 'M7 4 Q13 8 19 14', '#f3c24f', 2.1, 0.92);
        line(g, 'M3 10 Q9 13 14 19', '#fff4cc', 1.8, 0.88);
        drawFourStar(g, 16.5, 6.5, 3.2, RIM, 1211);
      });

    case 'ghost_musicbox':
      // Cream-gold beamed eighth music note
      return bake('scare-p-ghost_musicbox', 20, 20, (g) => {
        line(g, 'M7.5 14 V5.5 L15.5 3.5 V12', '#f3c75a', 2.0, 0.95);
        line(g, 'M7.5 5.5 L15.5 3.5', '#fff4d4', 2.6, 0.95);
        cut(g, oval(6, 14.5, 3.2, 2.4, -0.3), '#f6d884', { depth: 1, to: '#c48d32', seed: 1221 });
        cut(g, oval(14, 12.5, 3.2, 2.4, -0.3), '#f6d884', { depth: 1, to: '#c48d32', seed: 1222 });
      });

    case 'ghost_mid':
      // Velvety rose-plum paper-cut petal
      return bake('scare-p-ghost_mid', 20, 20, (g) => {
        cut(g, path('M10 3 C16 5 17 13 10 17 C3 13 4 5 10 3 Z', 3, 3, 14, 14), '#c44b6c', { depth: 1.5, to: '#78223d', seed: 1231 });
        line(g, 'M10 5.5 Q12 10 10 15', '#ffdce6', 1.0, 0.65);
      });

    case 'ghost_doll':
      // Eerie puppet cross-threads + crimson eye glint
      return bake('scare-p-ghost_doll', 20, 20, (g) => {
        line(g, 'M3 3 L17 17 M17 3 L3 17', '#f0e2cc', 1.0, 0.72);
        cut(g, oval(10, 10, 5.2, 3.6), '#fff4e6', { depth: 1, rim: 0.7, seed: 1241 });
        dot(g, 10, 10, 2.4, '#c92e4b');
        dot(g, 9.2, 9.2, 0.9, '#fff9ee');
      });

    case 'ghost_bellboy':
      // Miniature brass service bell + sound wave
      return bake('scare-p-ghost_bellboy', 22, 22, (g) => {
        cut(g, round(4.5, 14.5, 13, 3.2, 1.4), '#5a2e38', { depth: 1.2, seed: 1251 });
        cut(g, path('M6 14.5 Q6.5 7 11 7 Q15.5 7 16 14.5 Z', 6, 7, 10, 7.5), '#f2c45a', { depth: 1.5, to: '#b37a20', seed: 1252 });
        dot(g, 11, 5.5, 1.6, '#ffe79e');
        line(g, 'M3 9 Q2 6.5 4.5 5 M19 9 Q20 6.5 17.5 5', '#fff5d6', 1.3, 0.85);
      });

    case 'ghost_mirror':
      // Faceted ice-blue paper-cut mirror shard
      return bake('scare-p-ghost_mirror', 22, 22, (g) => {
        cut(g, cutPoly([[11, 2], [18, 9], [13, 20], [5, 12]], 1261, 0.2), '#bce8ff', { depth: 1.5, to: '#5a8eb8' });
        line(g, 'M8 10 L14 6 M9 15 L15 11', '#ffffff', 1.3, 0.78);
      });

    case 'ghost_maid':
      // Pastel soap bubble + paper-cut sparkle star
      return bake('scare-p-ghost_maid', 20, 20, (g) => {
        cut(g, oval(9, 11, 5.8, 5.8), '#c7f5eb', { depth: 1, rim: 0.9, wash: 0.45, to: '#8bc4d4', seed: 1271 });
        dot(g, 7.2, 9.2, 1.5, '#ffffff', 0.9);
        drawFourStar(g, 15.5, 5.5, 3.6, '#fff8de', 1272);
      });

    case 'ghost_boss':
      // Deep-indigo paper-cut miniature bat with glowing gold eyes
      return bake('scare-p-ghost_boss', 24, 20, (g) => {
        cut(g, cutPoly([
          [12, 7], [15, 4], [22, 6], [19, 13], [15, 11],
          [12, 15], [9, 11], [5, 13], [2, 6], [9, 4],
        ], 1281, 0.2), '#3c2e63', { depth: 1.8, to: '#1c1836' });
        dot(g, 10.6, 9.2, 1.0, '#ffe182');
        dot(g, 13.4, 9.2, 1.0, '#ffe182');
      });

    case 'ghost_devil':
      // Cream paper invoice slip with crimson wax seal stamp
      return bake('scare-p-ghost_devil', 22, 22, (g) => {
        cut(g, cutPoly([[5, 3], [16, 4], [17, 19], [4, 18]], 1291, 0.35), '#f5ead2', { depth: 1.6, to: '#dfd0ae' });
        line(g, 'M7 7.5 H14 M7 10.5 H13 M7 13.5 H11', INK, 1.1, 0.65);
        dot(g, 13.8, 14.8, 2.6, '#b82a42');
        dot(g, 13.8, 14.8, 1.0, '#f5d27a');
      });

    default:
      return ghostScareParticle(FALLBACK_TYPE);
  }
}

// ---- 3. PARTICLE POOL FX STYLE PER GHOST (capped for 18-ghost mobile safety) ----
const FX_PROFILES = Object.freeze({
  ghost_basic:    { count: 4, spread: 48, lift: 42, gravity: 30,  life: 0.72, tint: 0xffffff, scale: 0.90, floatColor: 0xdcf7e8 },
  ghost_cat:      { count: 5, spread: 58, lift: 48, gravity: 42,  life: 0.68, tint: 0xfff3c4, scale: 0.92, floatColor: 0xffe488 },
  ghost_musicbox: { count: 5, spread: 54, lift: 46, gravity: -16, life: 0.85, tint: 0xfff8dc, scale: 0.90, floatColor: 0xfff0b8 },
  ghost_mid:      { count: 5, spread: 68, lift: 36, gravity: 22,  life: 0.82, tint: 0xffd8e4, scale: 0.92, floatColor: 0xf7b8d0 },
  ghost_doll:     { count: 4, spread: 44, lift: 34, gravity: 10,  life: 0.78, tint: 0xffd2d8, scale: 0.88, floatColor: 0xff9ea8 },
  ghost_bellboy:  { count: 5, spread: 54, lift: 58, gravity: 52,  life: 0.74, tint: 0xfff0be, scale: 0.94, floatColor: 0xffdf80 },
  ghost_mirror:   { count: 5, spread: 64, lift: 52, gravity: 48,  life: 0.72, tint: 0xe6f7ff, scale: 0.92, floatColor: 0xbce8ff },
  ghost_maid:     { count: 5, spread: 64, lift: 44, gravity: -22, life: 0.86, tint: 0xe2fff7, scale: 0.90, floatColor: 0xbef5e8 },
  ghost_boss:     { count: 5, spread: 72, lift: 62, gravity: -12, life: 0.88, tint: 0xe5d4ff, scale: 0.98, floatColor: 0xd6b8ff },
  ghost_devil:    { count: 6, spread: 70, lift: 56, gravity: 34,  life: 0.84, tint: 0xfff2d2, scale: 0.96, floatColor: 0xffd27a },
});

export function ghostScareFxStyle(ghostType, { matched = false, skillTriggered = false } = {}) {
  const base = FX_PROFILES[normType(ghostType)] ?? FX_PROFILES[FALLBACK_TYPE];
  const boosted = Boolean(matched || skillTriggered);
  const count = boosted ? Math.min(8, base.count + (matched && skillTriggered ? 2 : 1)) : Math.min(6, base.count);
  return {
    count,
    spread: Math.round(base.spread * (boosted ? 1.15 : 1)),
    lift: Math.round(base.lift * (boosted ? 1.12 : 1)),
    gravity: base.gravity,
    life: Number((base.life * (boosted ? 1.1 : 1)).toFixed(2)),
    tint: matched && !skillTriggered ? 0xfff2b2 : base.tint,
    scale: Number((base.scale * (skillTriggered ? 1.12 : matched ? 1.06 : 1)).toFixed(2)),
    floatColor: skillTriggered ? base.floatColor : matched ? 0xffe985 : base.floatColor,
  };
}
