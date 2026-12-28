// Pre-baked Paper-Cut Textures for Payoff Juice:
// 1) Gold Combo Ribbon Badges (COMBO x2 / x3 / x4+)
// 2) Window Burst Micro-Props (coin + fear wisp for existing particlePool)
// 3) Crimson Wax Seal Stamp (Seals 1-5) matching intro-cutscene.js DNA (both Pixi texture & DOM data URL)
// Art assets only: zero game logic, zero runtime GPU filters, compact cached textures.
import { INK, RIM, bake, canvas as makeCanvas, cut, dot, line, oval, path, cutPoly } from './paint.js';

const DEFAULT_FONT = '"IBM Plex Sans Thai Looped", "Leelawadee UI", "Thonburi", sans-serif';
const ROMAN = ['I', 'II', 'III', 'IV', 'V'];

export const PAYOFF_JUICE_PALETTE = Object.freeze({
  combo2: { fill: '#f2c55c', to: '#c98827', text: INK, sparkTint: 0xffe28a },
  combo3: { fill: '#e88b43', to: '#b54c28', text: RIM, sparkTint: 0xffb76b },
  combo4: { fill: '#b82e4e', to: '#72172f', text: '#fff4cc', sparkTint: 0xff8cb0 },
  wax: { outer: '#b52845', outerTo: '#6f142a', inner: '#961e38', gold: '#f6d179', ray: '#ffe08a' },
});

// ---- 1. GOLD COMBO RIBBON BADGE (112x36) ----
export function comboBadge(level = 2, font = DEFAULT_FONT) {
  const n = Math.max(2, Math.min(5, Math.floor(Number(level) || 2)));
  const tier = n >= 4 ? PAYOFF_JUICE_PALETTE.combo4 : n === 3 ? PAYOFF_JUICE_PALETTE.combo3 : PAYOFF_JUICE_PALETTE.combo2;
  return bake(`payoff_combo_x${n}`, 112, 36, (g) => {
    // Hand-cut swallowtail paper ribbon
    const ribbon = cutPoly(
      [[10, 7], [102, 7], [96, 18], [102, 29], [10, 29], [16, 18]],
      120 + n,
      0.45,
      14,
    );
    cut(g, ribbon, tier.fill, { depth: 2.8, rim: 0.95, to: tier.to, seed: 130 + n });

    // Inner gold stitch border
    g.save();
    g.strokeStyle = n >= 3 ? 'rgba(255,236,170,0.72)' : 'rgba(42,33,66,0.28)';
    g.lineWidth = 1;
    g.strokeRect(21, 10.5, 70, 15);
    g.restore();

    // Small 4-point paper stars on left & right wings
    for (const cx of [25, 87]) {
      const star = cutPoly(
        [[cx, 13.5], [cx + 1.2, 16.8], [cx + 4.5, 18], [cx + 1.2, 19.2], [cx, 22.5], [cx - 1.2, 19.2], [cx - 4.5, 18], [cx - 1.2, 16.8]],
        140 + cx,
        0.12,
        6,
      );
      cut(g, star, n >= 3 ? '#ffe89e' : RIM, { depth: 0, rim: 0, wash: 0.2, grain: 0.1, seed: 150 + cx });
    }

    // Crisp bold label
    g.save();
    g.font = `800 13px ${font}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    if (n >= 3) {
      g.fillStyle = 'rgba(42,33,66,0.45)';
      g.fillText(`COMBO x${n}`, 56.8, 19.2);
    }
    g.fillStyle = tier.text;
    g.fillText(`COMBO x${n}`, 56, 18.4);
    g.restore();
  });
}

// ---- 2. WINDOW BURST MICRO-PROPS (for existing particlePool) ----
export function windowCoinBurst() {
  return bake('payoff_window_coin', 20, 20, (g) => {
    cut(g, oval(10, 10, 7.2, 7.2), '#f2c55c', { depth: 1.6, rim: 0.9, to: '#c48628', seed: 161 });
    cut(g, oval(10, 10, 4.6, 4.6), '#fae08c', { depth: 0, rim: 0.4, to: '#dca03c', seed: 162 });
    dot(g, 7.8, 7.4, 1.1, RIM);
  });
}

export function windowFearWisp() {
  return bake('payoff_window_wisp', 22, 22, (g) => {
    const puff = path(
      'M11 3 C15 6.5 18 10 18 14 C18 17.6 15 19.8 11 19.8 C7 19.8 4 17.6 4 14 C4 10 7 6.5 11 3 Z',
      4, 3, 14, 16.8,
    );
    cut(g, puff, '#74e8c4', { depth: 1.6, rim: 0.85, to: '#359c87', seed: 171 });
    dot(g, 11, 13.6, 3.2, '#e2fff4');
  });
}

// ---- 3. CRIMSON WAX SEAL STAMP (SEALS 1-5, 112x112) ----
function paintWaxSeal(g, sealNum) {
  const n = Math.max(1, Math.min(5, Math.floor(Number(sealNum) || 1)));
  const cx = 56, cy = 56;
  const WAX = PAYOFF_JUICE_PALETTE.wax;

  // Golden radial impact rays
  for (let i = 0; i < 10; i++) {
    const a = (i * Math.PI * 2) / 10 + 0.15;
    const r0 = i % 2 ? 38 : 36;
    const r1 = i % 2 ? 50 : 46;
    line(
      g,
      `M${cx + Math.cos(a) * r0} ${cy + Math.sin(a) * r0} L${cx + Math.cos(a) * r1} ${cy + Math.sin(a) * r1}`,
      WAX.ray,
      i % 2 ? 2.2 : 1.5,
      0.88,
    );
  }

  // Scalloped 14-point crimson paper-cut wax blob
  const pts = [];
  for (let i = 0; i < 14; i++) {
    const a = (i * Math.PI * 2) / 14;
    const rad = i % 2 ? 34 : 30;
    pts.push([cx + Math.cos(a) * rad, cy + Math.sin(a) * rad]);
  }
  cut(g, cutPoly(pts, 420 + n, 0.55, 8), WAX.outer, { depth: 4.5, rim: 0.9, to: WAX.outerTo, seed: 430 + n });

  // Recessed inner wax dish + embossed gold rim
  cut(g, oval(cx, cy, 23, 23), WAX.inner, { depth: 1.4, rim: 0.65, seed: 440 + n });
  g.save();
  g.strokeStyle = 'rgba(246,209,121,0.75)';
  g.lineWidth = 1.4;
  g.beginPath();
  g.arc(cx, cy, 20.5, 0, Math.PI * 2);
  g.stroke();
  g.restore();

  // Embossed mini hotel bell on upper half
  const bell = path(
    `M${cx - 8} ${cy - 1} Q${cx - 7} ${cy - 13} ${cx} ${cy - 13} Q${cx + 7} ${cy - 13} ${cx + 8} ${cy - 1} Z`,
    cx - 8, cy - 13, 16, 12,
  );
  cut(g, bell, WAX.gold, { depth: 1, rim: 0.5, to: '#d7a23f', seed: 450 + n });
  dot(g, cx, cy + 1.5, 2.2, WAX.gold);

  // Embossed Roman seal numeral (I - V) below bell
  g.save();
  g.font = '800 13px "Trirong", Georgia, serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillStyle = 'rgba(56,12,24,0.55)';
  g.fillText(ROMAN[n - 1], cx + 0.7, cy + 13.7);
  g.fillStyle = WAX.gold;
  g.fillText(ROMAN[n - 1], cx, cy + 13);
  g.restore();
}

export function waxSealStamp(sealNumber = 1) {
  const n = Math.max(1, Math.min(5, Math.floor(Number(sealNumber) || 1)));
  return bake(`payoff_wax_seal_${n}`, 112, 112, (g) => paintWaxSeal(g, n));
}

const sealDataUrlCache = new Map();
export function waxSealStampDataUrl(sealNumber = 1) {
  const n = Math.max(1, Math.min(5, Math.floor(Number(sealNumber) || 1)));
  if (sealDataUrlCache.has(n)) return sealDataUrlCache.get(n);
  const [c, g] = makeCanvas(112, 112, 2);
  paintWaxSeal(g, n);
  const url = c.toDataURL('image/png');
  sealDataUrlCache.set(n, url);
  return url;
}
