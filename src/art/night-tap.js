// Pre-baked Paper-Cut Textures & Palette for Night Active Micro-Interaction (Tap-to-Assist & Drop Collectibles).
// Art assets only: zero game logic, zero runtime GPU filters, tiny cached textures (22-48px) with Grayscale+Tint support.
import { INK, RIM, bake, cut, dot, oval, path, cutPoly } from './paint.js';

// Palette for tinting reticle/bursts and coloring float() text by combo tier / drop kind.
export const NIGHT_TAP_PALETTE = Object.freeze({
  tip: { tint: 0xffe082, floatColor: 0xffe48f, ringTint: 0xffd166 },
  fear: { tint: 0x8ef5d4, floatColor: 0x9cf7dc, ringTint: 0x73e8c5 },
  combo1: { tint: 0xfff0b8, floatColor: 0xffe999, ringTint: 0xffe08a },
  combo2: { tint: 0xffb86c, floatColor: 0xffc67d, ringTint: 0xffae5c },
  combo3: { tint: 0xff82a9, floatColor: 0xff9ec4, ringTint: 0xff7aa8 },
});

// 1. Tip Coin (28x28): Hand-cut brass/gold paper coin with warm rim & tiny bell emblem.
export function tapTipCoin() {
  return bake('night_tap_tip_coin', 28, 28, (g) => {
    cut(g, oval(14, 14, 10.5, 10.5), '#eab74b', { depth: 2.2, rim: 0.95, to: '#c48628', seed: 41 });
    cut(g, oval(14, 14, 7.6, 7.6), '#f8d878', { depth: 0, rim: 0.5, to: '#dfa33e', seed: 42 });
    // Inner paper ring
    g.strokeStyle = 'rgba(42,33,66,0.38)';
    g.lineWidth = 1;
    g.beginPath();
    g.arc(14, 14, 7.6, 0, Math.PI * 2);
    g.stroke();
    // Tiny hotel star / coin emblem
    const star = cutPoly(
      [[14, 9.2], [15.3, 12.6], [18.8, 14], [15.3, 15.4], [14, 18.8], [12.7, 15.4], [9.2, 14], [12.7, 12.6]],
      43,
      0.18,
      6,
    );
    cut(g, star, RIM, { depth: 0, rim: 0, wash: 0.25, grain: 0.15, seed: 44 });
    // Specular highlight dot
    dot(g, 10.4, 9.8, 1.4, RIM);
  });
}

// 2. Fear Orb / Wisp (28x32): Paper-cut mint-teal ghost flame with warm core & playful eyes.
export function tapFearOrb() {
  return bake('night_tap_fear_orb', 28, 32, (g) => {
    const outer = path(
      'M14 3 C18 9 23 13.5 23 19.5 C23 24.8 19 28.5 14 28.5 C9 28.5 5 24.8 5 19.5 C5 13.5 10 9 14 3 Z',
      5, 3, 18, 25.5,
    );
    cut(g, outer, '#5fe0ba', { depth: 2.4, rim: 0.9, to: '#288f7b', seed: 51 });
    const core = path(
      'M14 9.5 C16.8 13.5 19.5 16 19.5 20 C19.5 23.2 17 25.5 14 25.5 C11 25.5 8.5 23.2 8.5 20 C8.5 16 11.2 13.5 14 9.5 Z',
      8.5, 9.5, 11, 16,
    );
    cut(g, core, '#d8fff0', { depth: 0, rim: 0.4, to: '#8ff2d4', seed: 52 });
    // Playful tiny wisp eyes matching hotel paper-doll style
    dot(g, 11.8, 20.2, 1.35, INK);
    dot(g, 16.2, 20.2, 1.35, INK);
    dot(g, 11.4, 19.7, 0.5, RIM);
    dot(g, 15.8, 19.7, 0.5, RIM);
  });
}

// 3. Tap-Assist Reticle Ring (48x48, light neutral for runtime sprite.tint by combo tier).
export function tapAssistRing() {
  return bake('night_tap_assist_ring', 48, 48, (g) => {
    // Soft paper-cut dashed halo (no blur filter, pure Canvas 2D strokes)
    g.save();
    g.strokeStyle = 'rgba(22,27,51,0.28)';
    g.lineWidth = 4.2;
    g.setLineDash([7, 5]);
    g.beginPath();
    g.arc(24.8, 25.2, 18, 0, Math.PI * 2);
    g.stroke();

    g.strokeStyle = RIM;
    g.lineWidth = 2.6;
    g.setLineDash([7, 5]);
    g.beginPath();
    g.arc(24, 24, 18, 0, Math.PI * 2);
    g.stroke();
    g.restore();

    // 4 small hand-cut corner ticks
    for (const [x, y] of [[24, 3.5], [44.5, 24], [24, 44.5], [3.5, 24]]) {
      dot(g, x, y, 2.2, RIM);
    }
  });
}

// 4. Tap Burst Star (22x22, white-cream neutral for particlePool + tint on tap hit).
export function tapBurstStar() {
  return bake('night_tap_burst_star', 22, 22, (g) => {
    const s = cutPoly(
      [[11, 2], [13.4, 8.6], [20, 11], [13.4, 13.4], [11, 20], [8.6, 13.4], [2, 11], [8.6, 8.6]],
      61,
      0.22,
      6,
    );
    cut(g, s, RIM, { depth: 1.4, rim: 0.7, wash: 0.25, grain: 0.2, seed: 62 });
  });
}
