// All in-game artwork, hand-built from paper pieces. Palette and layer notes: ART.md
import { INK, RIM, bake, cut, line, dot, halo, rng, rect, round, oval, path, cutPoly, mix, canvas } from './paint.js';

export const PAL = {
  night: ['#141a3d', '#2a2a5e', '#56467a'],
  dusk: ['#3b3470', '#8a5585', '#e0926f'],
  dawn: ['#41558a', '#8f86ad', '#f2c4a0'],
  wall: '#5d4a78', trim: '#e8d6b4', roof: '#9a4a57', roofDark: '#6f3550',
  wood: '#7a5146', brass: '#d9a94a', teal: '#4f8f8a', plum: '#8b3450', cream: '#f4e8d0', ghost: '#eef6ee',
};

const star = (cx, cy, r, inner = 0.34) => cutPoly(
  Array.from({ length: 8 }, (_, i) => {
    const a = (i * Math.PI) / 4 - Math.PI / 2, k = i % 2 ? r * inner : r;
    return [cx + Math.cos(a) * k, cy + Math.sin(a) * k];
  }), 2, 0, 99);

// ---------------- sky ----------------
export const SKY = { x: -110, y: -420, w: 610, h: 1060 };
export function sky(phase) {
  return bake(`sky-${phase}`, SKY.w, SKY.h, (g) => {
    g.translate(-SKY.x, -SKY.y);
    const [top, mid, low] = PAL[phase];
    const gr = g.createLinearGradient(0, -200, 0, 500);
    gr.addColorStop(0, top); gr.addColorStop(0.55, mid); gr.addColorStop(1, low);
    g.fillStyle = gr;
    g.fillRect(SKY.x, SKY.y, SKY.w, SKY.h);
    const r = rng(41);
    for (let i = 0; i < 70; i++) { // wet-in-wet clouds of pigment
      halo(g, SKY.x + r() * SKY.w, SKY.y + r() * 900, 30 + r() * 100,
        r() > 0.5 ? '255,226,214' : '14,18,52', 0.08 + r() * 0.08);
    }
    for (let i = 0; i < 190; i++) // spattered star paint
      dot(g, SKY.x + r() * SKY.w, SKY.y + r() * 620, 0.3 + r() * 0.9, RIM, phase === 'night' ? 0.35 + r() * 0.5 : 0.18);
  });
}

export function moon() {
  return bake('moon', 92, 92, (g) => {
    halo(g, 46, 46, 46, '255,232,178', 0.55);
    cut(g, oval(46, 46, 23), '#f6dfa4', { depth: 4, seed: 9 });
    for (const [x, y, r] of [[37, 39, 5], [53, 52, 7], [50, 34, 2.5], [38, 56, 3]]) dot(g, x, y, r, '#d9b676', 0.55);
  });
}

export const twinkle = () => bake('twinkle', 16, 16, (g) => cut(g, star(8, 8, 6), '#ffe9b8', { depth: 1, wash: 0.4 }));

export function cloud(kind) {
  return bake(`cloud-${kind}`, 118, 52, (g) => {
    const tone = ['#8d83b8', '#b39ac0', '#6f70a8'][kind];
    const d = 'M12 40 C2 39 3 26 15 27 C13 15 31 9 39 20 C44 4 71 4 74 22 C85 13 101 20 97 30 C112 29 113 42 100 41 Z';
    cut(g, path(d, 4, 6, 108, 36), tone, { depth: 4 });
    line(g, 'M22 34 q14 -5 26 0 M58 31 q13 -6 27 1', RIM, 1, 0.45);
  });
}

// distant hills with cut pine silhouettes, three layers
export function hills() {
  return bake('hills', SKY.w, 250, (g) => {
    g.translate(-SKY.x, 0);
    const layer = (y, color, seed, amp) => {
      const r = rng(seed), pts = [[SKY.x, 250]];
      for (let x = SKY.x; x <= SKY.x + SKY.w; x += 61) pts.push([x, y + (r() - 0.5) * amp]);
      pts.push([SKY.x + SKY.w, y], [SKY.x + SKY.w, 250]);
      cut(g, cutPoly(pts, seed, 1.4, 14), color, { depth: 6 });
    };
    const pine = (x, y, h, color) => cut(g, cutPoly([[x, y - h], [x + h * 0.16, y - h * 0.62], [x + h * 0.08, y - h * 0.62], [x + h * 0.27, y - h * 0.3],
      [x + h * 0.14, y - h * 0.3], [x + h * 0.36, y], [x - h * 0.36, y], [x - h * 0.14, y - h * 0.3], [x - h * 0.27, y - h * 0.3],
      [x - h * 0.08, y - h * 0.62], [x - h * 0.16, y - h * 0.62]], x | 0, 0.5, 8), color, { depth: 3 });
    layer(92, '#57528a', 5, 44);
    for (const [x, h] of [[-60, 52], [-28, 70], [6, 46], [372, 58], [404, 78], [444, 50]]) pine(x, 120, h, '#3f3d72');
    layer(132, '#3d3a6a', 8, 30);
    layer(190, '#2b2a55', 13, 20);
  });
}

// ---------------- building ----------------
export const HOUSE = { x: 0, y: 70, w: 390, h: 452 }; // world rect of the shell texture
export function house() {
  return bake('house', HOUSE.w, HOUSE.h, (g) => {
    g.translate(0, -HOUSE.y);
    // chimneys behind the roof
    for (const [x, y, h] of [[62, 108, 46], [296, 100, 54]]) {
      cut(g, rect(x, y, 24, h, x), '#7c4560', { depth: 4 });
      cut(g, rect(x - 4, y - 7, 32, 9, x + 1), PAL.trim, { depth: 3 });
    }
    // roof: mansard with rows of scalloped shingles
    const roof = cutPoly([[8, 164], [44, 122], [150, 116], [195, 88], [240, 116], [346, 122], [382, 164]], 21, 0.8);
    cut(g, roof, PAL.roofDark, { depth: 7 });
    g.save(); g.clip(roof.path);
    for (let row = 0; row < 7; row++) {
      const y = 98 + row * 10;
      for (let x = -8 + (row % 2) * 9; x < 398; x += 18)
        cut(g, path(`M${x} ${y} h18 v6 c0 8 -18 8 -18 0 Z`, x, y, 18, 12), row % 3 === 1 ? PAL.roof : mix(PAL.roof, PAL.roofDark, 0.45), { depth: 2, grain: 0.4, rim: 0.4 });
    }
    g.restore();
    // round attic window
    cut(g, oval(195, 128, 19), PAL.trim, { depth: 4 });
    cut(g, oval(195, 128, 13.5), '#f3b95f', { depth: 0, rim: 0, to: '#c9713f' });
    line(g, 'M195 114 v28 M181 128 h28', PAL.wood, 2);
    // main walls
    cut(g, rect(15, 160, 360, 348, 31, 0.5), PAL.wall, { depth: 8 });
    // foundation
    cut(g, rect(9, 503, 372, 15, 33, 0.8), '#8d7f91', { depth: 4 });
    const r = rng(77);
    for (let x = 14; x < 370; x += 22 + r() * 9) line(g, `M${x} 505 v11`, INK, 1, 0.35);
    // eave trim with dentils
    for (let x = 16; x < 368; x += 14) cut(g, rect(x, 164, 8, 9, x), mix(PAL.trim, PAL.wall, 0.25), { depth: 2, grain: 0.3 });
    cut(g, rect(7, 157, 376, 9, 35), PAL.trim, { depth: 4 });
    // side pilasters
    for (const x of [13, 365]) cut(g, rect(x, 168, 12, 336, x + 3), mix(PAL.trim, PAL.wall, 0.45), { depth: 3 });
  });
}

// underground: earth strata, roots and bones
export function earth() {
  return bake('earth', SKY.w, 240, (g) => {
    g.translate(-SKY.x, 0);
    const band = (y, color, seed) => cut(g, cutPoly([[SKY.x, y], [-20, y + 7], [90, y - 4], [230, y + 6], [330, y - 3], [SKY.x + SKY.w, y + 5], [SKY.x + SKY.w, 240], [SKY.x, 240]], seed, 1.6, 12), color, { depth: 4 });
    band(8, '#4b3550', 3); band(46, '#3d2c49', 4); band(98, '#2d2240', 6);
    line(g, 'M4 12 c6 14 -2 22 6 34 M8 27 c7 3 9 9 10 14 M384 14 c-8 12 2 20 -5 38 M381 32 c-6 2 -9 8 -10 13', '#a5806a', 1.6, 0.8);
    for (const [x, y] of [[2, 70], [382, 78]]) cut(g, oval(x, y, 6, 4, 0.5), '#cbbca6', { depth: 2 });
  });
}

export function sign(font) {
  return bake('sign', 216, 62, (g) => {
    line(g, 'M42 0 L48 16 M174 0 L168 16', RIM, 1, 0.7);
    cut(g, path('M16 18 Q108 6 200 18 L192 34 L204 50 Q108 40 12 50 L24 34 Z', 12, 10, 192, 42), '#eddcb6', { depth: 5 });
    line(g, 'M30 22 Q108 13 186 22 M26 45 Q108 37 190 45', PAL.plum, 1, 0.6);
    g.fillStyle = INK; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = `700 15px ${font}`;
    g.fillText('Oops! Haunted Hotel', 108, 31, 160);
    dot(g, 42, 18, 2, PAL.brass); dot(g, 174, 18, 2, PAL.brass);
  });
}

// ---------------- rooms ----------------
export const ROOM = { w: 82, h: 82 };
const WALLS = ['#b98a86', '#8fa59a', '#c4a06f', '#9a91b8'];
const LUX_WALLS = ['#a24c62', '#3a7a78', '#b57444', '#5f4c8c'];
const WAINSCOT = ['#6e4a52', '#4a6462', '#7a5842', '#524670'];

function wallpaper(g, variant, luxury) {
  const tone = (luxury >= 3 ? LUX_WALLS : WALLS)[variant];
  cut(g, rect(1, 1, 80, 80, variant + 50, 0.2), tone, { depth: 0, rim: 0 });
  // Subtle watercolor wallpaper motif
  g.save(); g.globalAlpha = luxury >= 3 ? 0.24 : 0.18; g.fillStyle = RIM; g.strokeStyle = RIM; g.lineWidth = 1;
  if (variant === 0) for (let x = 7; x < 82; x += 11) line(g, `M${x} 2 v56`, RIM, 2.4, 0.16);
  if (variant === 1) for (let y = 8; y < 56; y += 13) for (let x = 7 + ((y / 13) % 2) * 6; x < 82; x += 13) line(g, `M${x} ${y} q3 -5 0 -8 q-3 3 0 8`, RIM, 1, 0.45);
  if (variant === 2) for (let y = 8; y < 56; y += 12) for (let x = 7; x < 82; x += 12) line(g, `M${x - 3} ${y} l3 -3 l3 3 l-3 3 z`, RIM, 0.85, 0.45);
  if (variant === 3) for (let y = 9; y < 56; y += 14) for (let x = 8 + ((y / 14) % 2) * 7; x < 82; x += 14) { g.globalAlpha = 0.3; g.beginPath(); g.arc(x, y, 1.5, 0, 7); g.fill(); }
  g.restore();

  // Ceiling crown molding (appears cleanly from lv >= 2)
  if (luxury >= 2) {
    cut(g, rect(0, 0, 82, 4.5, 55 + variant, 0.2), luxury >= 5 ? PAL.brass : PAL.trim, { depth: 1, rim: 0.5, wash: 0.4 });
  }
  // Lower wood wainscot paneling & chair rail (lv >= 3)
  if (luxury >= 3) {
    cut(g, rect(0, 51, 82, 16, 61 + variant, 0.2), WAINSCOT[variant], { depth: 1, rim: 0.4, wash: 0.5 });
    line(g, 'M0 51.5 H82', luxury >= 5 ? PAL.brass : PAL.trim, 1.4, 0.75);
    for (let px = 6; px < 76; px += 18) {
      line(g, `M${px} 54.5 h12 v8 h-12 Z`, INK, 0.7, 0.28);
    }
  } else {
    // Simple baseboard trim on starter rooms
    cut(g, rect(0, 62, 82, 5, 65, 0.2), '#5e3f47', { depth: 0, rim: 0.25 });
  }

  // Hardwood floor with staggered parquet seams
  cut(g, rect(-2, 66, 86, 18, 4), luxury >= 4 ? '#694148' : '#77525a', { depth: 3 });
  line(g, 'M0 66.8 H82', RIM, 0.9, 0.38);
  for (let x = 10; x < 82; x += 15) line(g, `M${x} 67.5 l-4 14`, INK, 0.85, 0.32);
  if (luxury >= 3) line(g, 'M4 74 H78', RIM, 0.7, 0.18);
}

function innerShade(g) { // recessed box: the wall above and left casts into the room
  const top = g.createLinearGradient(0, 0, 0, 15);
  top.addColorStop(0, 'rgba(22,27,51,.48)'); top.addColorStop(1, 'rgba(22,27,51,0)');
  g.fillStyle = top; g.fillRect(0, 0, 82, 15);
  const left = g.createLinearGradient(0, 0, 9, 0);
  left.addColorStop(0, 'rgba(22,27,51,.38)'); left.addColorStop(1, 'rgba(22,27,51,0)');
  g.fillStyle = left; g.fillRect(0, 0, 9, 82);
}

function normRoomSpec(spec) {
  if (spec && typeof spec === 'object') {
    const clamp = (n) => Math.max(0, Math.min(6, Number(n) || 0));
    return { bed: clamp(spec.bed), lamp: clamp(spec.lamp), comfort: clamp(spec.comfort), decor: clamp(spec.decor) };
  }
  const lv = Math.max(0, Math.min(6, Number(spec) || 0));
  return { bed: lv, lamp: lv, comfort: lv, decor: lv };
}

export function room(variant, luxuryOrSpec = 0) {
  const f = normRoomSpec(luxuryOrSpec);
  const key = (f.bed === f.lamp && f.lamp === f.comfort && f.comfort === f.decor)
    ? `room-${variant}-${f.bed}`
    : `room-${variant}-${f.bed}-${f.lamp}-${f.comfort}-${f.decor}`;
  return bake(key, ROOM.w, ROOM.h, (g) => {
    wallpaper(g, variant, f.comfort);

    // ---- 1. Moonlit Arched Window + Velvet Curtains (comfort) ----
    const wx = 8, arch = `M${wx} 40 V22 Q${wx} 10 ${wx + 11.5} 10 Q${wx + 23} 10 ${wx + 23} 22 V40 Z`;
    cut(g, path(arch, wx, 10, 23, 30), '#242d5e', { depth: 0, rim: 0, to: '#625288' });
    dot(g, wx + 16, 18.5, 3.6, '#f6dfa4');
    dot(g, wx + 14.4, 17.4, 3, '#3c4074');
    dot(g, wx + 5.5, 26, 0.85, RIM);
    dot(g, wx + 18, 31, 0.7, RIM);
    line(g, arch, f.comfort >= 5 ? PAL.brass : PAL.trim, 2.5);
    line(g, `M${wx + 11.5} 10 V40 M${wx} 26.5 h23`, f.comfort >= 5 ? PAL.brass : PAL.trim, 1.2);
    cut(g, rect(wx - 3, 39, 29, 4, 7), f.comfort >= 5 ? PAL.brass : PAL.trim, { depth: 2 });
    if (f.comfort >= 3) {
      const drapeCol = f.comfort >= 6 ? '#9c2d48' : PAL.plum;
      for (const [cx, k] of [[wx - 3.5, 1], [wx + 26.5, -1]]) {
        cut(g, path(`M${cx} 9 q${8 * k} 3 ${6.5 * k} 13 q${-1.5 * k} 10 ${-4.5 * k} 21 l${-4.5 * k} -1 Z`, Math.min(cx, cx + 8 * k), 9, 9, 34), drapeCol, { depth: 2 });
        line(g, `M${cx + 1 * k} 27 q${3 * k} 1.5 ${5 * k} 0`, PAL.brass, 1.3);
      }
      line(g, `M${wx - 5} 9 H${wx + 28}`, PAL.brass, 1.6);
    }

    // ---- 2. Ceiling Lighting (lamp: bare bulb -> shade -> 3-arm -> 5-arm grand chandelier) ----
    if (f.lamp >= 4) {
      line(g, 'M44 0 V10', PAL.brass, 1.3);
      const arms = f.lamp >= 6 ? [33, 38.5, 44, 49.5, 55] : [36, 44, 52];
      line(g, `M${arms[0]} 14 q${(arms[arms.length - 1] - arms[0]) / 2} 8 ${arms[arms.length - 1] - arms[0]} 0 M44 10 v10`, PAL.brass, 1.7);
      for (const ax of arms) {
        const ay = ax === 44 ? 10 : 12.5;
        halo(g, ax, ay, 8.5, '255,214,140', 0.45);
        dot(g, ax, ay, 1.5, '#fff3c4', 1, 2.4);
      }
    } else if (f.lamp >= 1) {
      line(g, 'M44 0 V10', INK, 1);
      cut(g, path('M37 18 Q38 10 44 10 Q50 10 51 18 Z', 37, 10, 14, 8), f.lamp >= 2 ? PAL.teal : '#9e8976', { depth: 2 });
      line(g, 'M37.5 17.5 H50.5', PAL.brass, 1, 0.7);
      halo(g, 44, 20, 15, '255,214,140', 0.46);
      dot(g, 44, 19.5, 2.2, '#ffe6a8');
    } else {
      line(g, 'M44 0 Q45 7 43 14', INK, 0.9);
      halo(g, 43, 16.5, 11, '255,204,132', 0.34);
      dot(g, 43, 16, 2.1, '#ffe4a8');
      line(g, 'M80 2 L64 2 M80 2 L80 18 M80 2 L68 14 M74 2 Q74 8 80 9', RIM, 0.6, 0.35);
    }

    // ---- 3. Wall AC (comfort) & Ancestral Haunted Portrait (decor) ----
    if (f.comfort >= 1) {
      cut(g, round(55, 7, 23, 9.5, 3), '#eef0ea', { depth: 2, wash: 0.35 });
      line(g, 'M58 13.5 h17', INK, 0.85, 0.5);
      dot(g, 74.5, 10, 1, PAL.teal);
    } else {
      line(g, 'M69 5 l-5 8 l4 3 l-6 9 M64 16 l-4 2', INK, 0.85, 0.45);
    }
    if (f.decor >= 3) {
      cut(g, rect(59, 22, 16, 20, 8), PAL.brass, { depth: 2 });
      cut(g, rect(61.5, 24.5, 11, 15, 9), '#352e52', { depth: 0, rim: 0, to: '#5a4972' });
      dot(g, 67, 29.5, 2.7, '#d8c8b4', 0.85);
      line(g, 'M63.5 38 q3.5 -6 7 0', '#d8c8b4', 2.2, 0.8);
      if (f.decor >= 5) { dot(g, 66, 29.5, 0.6, '#ffcf70'); dot(g, 68, 29.5, 0.6, '#ffcf70'); }
    }

    // ---- 4. Background Dresser / Vanity Chest (decor) ----
    if (f.decor >= 2) {
      const wood = f.decor >= 5 ? '#5a343e' : '#734a44';
      cut(g, rect(57, 48, 21, 20, 72 + f.decor), wood, { depth: 2 });
      cut(g, rect(55.5, 46.5, 24, 3, 73), f.decor >= 5 ? PAL.brass : '#8d6255', { depth: 1 });
      line(g, 'M59 54.5 h17 M59 61 h17', INK, 0.8, 0.45);
      dot(g, 67.5, 51.8, 1.1, PAL.brass);
      dot(g, 67.5, 57.8, 1.1, PAL.brass);
      dot(g, 67.5, 64.2, 1.1, PAL.brass);
      if (f.decor >= 6) {
        cut(g, round(61, 44.5, 13, 2, 1), PAL.brass, { depth: 1 });
        cut(g, path('M64 44.5 l1 -4.5 h4 l1 4.5 Z', 64, 40, 6, 4.5), '#f4e8d0', { depth: 1, wash: 0.3 });
        dot(g, 71.5, 43, 1.5, '#d87ea0');
      } else {
        cut(g, oval(68, 43.5, 2.8, 3.4), '#8ab8b0', { depth: 1, wash: 0.4 });
        dot(g, 68, 39.8, 1.6, '#d87ea0');
      }
    }

    // ---- 5. Woven / Persian Carpet on Floor (decor) ----
    if (f.decor >= 2) {
      const rugCol = f.decor >= 6 ? '#9c2d48' : f.decor >= 4 ? '#a8455a' : PAL.teal;
      cut(g, oval(41, 74.5, f.decor >= 4 ? 35 : 27, f.decor >= 4 ? 6.2 : 4.6), rugCol, { depth: 1 });
      if (f.decor >= 4) {
        line(g, 'M14 74.5 Q41 70 68 74.5 Q41 79 14 74.5', PAL.brass, 0.9, 0.65);
      }
    }

    // ---- 6. Nightstand & Table Lamp (lamp) ----
    if (f.lamp >= 1) {
      cut(g, rect(46, 56, 10, 13, 81), f.lamp >= 5 ? '#5a343e' : PAL.wood, { depth: 2 });
      line(g, 'M47.5 62 h7', INK, 0.7, 0.45);
      dot(g, 51, 59, 0.9, PAL.brass);
      line(g, 'M51 56 v-4', PAL.brass, 1.4);
      cut(g, path('M47.5 52 L49 47 H53 L54.5 52 Z', 47.5, 47, 7, 5), f.lamp >= 4 ? '#f6dfa4' : '#e8d6b4', { depth: 1, wash: 0.3 });
      halo(g, 51, 51, 8, '255,214,140', 0.38);
    } else {
      cut(g, rect(46, 59, 9, 9, 80), '#6d4e42', { depth: 2 });
      line(g, 'M46.5 63.5 h8 M47 60 l7 7', INK, 0.7, 0.45);
    }

    // ---- 7. Bed Makeover (bed: cot -> carved -> 4-poster canopy at 6) ----
    const frame = f.bed >= 5 ? PAL.brass : PAL.wood;
    if (f.bed >= 6) {
      line(g, 'M6 76 V34 M44 76 V34 M5 34 H45', PAL.brass, 2.2);
      dot(g, 6, 33, 2, PAL.brass); dot(g, 44, 33, 2, PAL.brass);
      cut(g, path('M5 34 H45 V40 Q35 44 25 39 Q15 44 5 40 Z', 5, 34, 40, 10), '#8c2f45', { depth: 2 });
      line(g, 'M6 39.5 Q15 43.5 25 38.5 Q35 43.5 44 39.5', PAL.brass, 1, 0.8);
    }
    if (f.bed >= 2) {
      cut(g, path('M5 71 V47 Q5 41 11.5 41 Q18 41 18 47 V71 Z', 5, 41, 13, 30), frame, { depth: 3 });
      if (f.bed >= 4) cut(g, oval(11.5, 48, 3.6, 4.4), '#8c2f45', { depth: 1, wash: 0.4 });
    } else {
      cut(g, rect(6, 51, 6, 20, 12), frame, { depth: 2 });
    }
    cut(g, rect(8, 61.5, 37, 8.5, 13), '#efe3cd', { depth: 3 });
    cut(g, oval(16, 59.5, 6.8, 3.8, -0.15), RIM, { depth: 2, wash: 0.45 });
    if (f.bed >= 4) cut(g, oval(20.5, 60.5, 5.4, 3.2, 0.1), '#f6dfa4', { depth: 1, wash: 0.35 });

    const blanket = f.bed >= 6 ? '#9c2d48' : f.bed >= 5 ? PAL.plum : f.bed >= 2 ? PAL.teal : '#8d8a78';
    cut(g, path('M20 59.5 Q32 54.5 46 59.5 L47 72 Q33 70 20 72 Z', 20, 55, 27, 17), blanket, { depth: 3 });
    if (f.bed < 2) {
      cut(g, rect(28, 62, 8, 7, 14), '#b4846a', { depth: 1 });
      line(g, 'M27 63 h2 M35 68 h2 M31 61 v2', RIM, 0.8);
    } else {
      line(g, 'M22 63.5 q11 -3.8 22 0', f.bed >= 5 ? PAL.brass : RIM, 1.1, 0.72);
      if (f.bed >= 5) line(g, 'M24 67.5 q9 -3 19 0', PAL.brass, 0.85, 0.55);
    }
    line(g, 'M10 70 v7 M43 72 v6', frame, 2.6);

    if (f.bed >= 4) {
      cut(g, round(38, 69, 12, 5.5, 2), f.bed >= 6 ? PAL.brass : '#7a5aa8', { depth: 2 });
      line(g, 'M40 74.5 v3 M48 74.5 v3', frame, 1.4);
    }

    // ---- 8. Potted Plant on Brass Stand (decor >= 5) ----
    if (f.decor >= 5) {
      for (const [dx, dy, a] of [[-4.5, -5, -0.75], [0, -9.5, 0], [4, -5.5, 0.7]]) {
        cut(g, oval(75 + dx, 61 + dy, 2.7, 6.2, a), '#558c5e', { depth: 1 });
      }
      cut(g, path('M70.5 62 h9.5 l-2 10.5 h-5.5 Z', 70.5, 62, 9.5, 10.5), f.decor >= 6 ? '#e8d6b4' : '#c0704a', { depth: 2 });
      if (f.decor >= 6) line(g, 'M71 65.5 h8.5', PAL.brass, 1.1);
    }

    innerShade(g);
  });
}

export function roomFrame(cellar) {
  return bake(`frame-${cellar}`, 94, 94, (g) => {
    cut(g, rect(3, 3, 86, 86, cellar ? 91 : 90, 0.5), cellar ? '#8d7f91' : PAL.trim, { depth: 3 });
  });
}

export function emptyRoom(variant) {
  return bake(`empty-${variant}`, ROOM.w, ROOM.h, (g) => {
    cut(g, rect(1, 1, 80, 80, variant + 60, 0.2), '#3c3560', { depth: 0, rim: 0 });
    cut(g, rect(-2, 66, 86, 18, 4), '#322a4c', { depth: 2, rim: 0.3 });
    for (let x = 12; x < 80; x += 18) line(g, `M${x} 68 l-4 12`, INK, 0.8, 0.35);
    // Draped dust sheet over shrouded furniture
    const d = variant % 2
      ? 'M10 74 Q12 48 28 44 Q40 34 50 48 Q64 50 66 74 Q52 70 42 76 Q26 70 10 74 Z'
      : 'M14 75 Q12 38 32 38 Q50 36 52 56 Q64 58 64 75 Q48 70 38 76 Q26 72 14 75 Z';
    cut(g, path(d, 10, 36, 56, 40), '#a9a3bd', { depth: 4, rim: 0.6 });
    line(g, 'M26 52 q2 12 -2 20 M44 54 q4 10 2 18', INK, 0.9, 0.25);
    // Stacked dusty vintage suitcase on right
    cut(g, round(58, 63, 17, 10, 2), '#6d556a', { depth: 2 });
    line(g, 'M62 63 v10 M71 63 v10', PAL.brass, 1, 0.5);
    line(g, 'M2 2 L24 2 M2 2 L2 22 M2 2 L18 18 M9 2 Q8 9 2 10 M17 2 Q15 15 2 18', RIM, 0.6, 0.3);
    innerShade(g);
  });
}

export function boarded(variant) { // closed for now: shuttered window, kept quiet so open floors stand out
  return bake(`boarded-${variant}`, ROOM.w, ROOM.h, (g) => {
    cut(g, rect(1, 1, 80, 80, variant + 70, 0.2), '#322e58', { depth: 0, rim: 0, wash: 0.8 });
    const arch = 'M26 60 V30 Q26 14 41 14 Q56 14 56 30 V60 Z';
    cut(g, path(arch, 26, 14, 30, 46), '#1f2044', { depth: 0, rim: 0 });
    if (variant === 2) { dot(g, 37, 34, 1.25, '#d8c28a', 0.36, 1.0); dot(g, 45, 34, 1.25, '#d8c28a', 0.36, 1.0); } // faint ambient eyes in locked room
    else {
      for (const x of [27, 42]) {
        cut(g, rect(x, 27, 13, 32, x + variant), '#4d426c', { depth: 2, rim: 0.3 });
        for (let y = 33; y < 56; y += 6) line(g, `M${x + 2} ${y} h9`, INK, 1.2, 0.55);
      }
      if (variant === 1) cut(g, cutPoly([[22, 38], [60, 46], [59, 53], [21, 45]], 5, 0.6), '#6c5262', { depth: 2, rim: 0.3 });
    }
    line(g, arch, '#8a7da6', 2);
    cut(g, rect(22, 59, 38, 4, variant + 4), '#8a7da6', { depth: 2, rim: 0.4 });
    innerShade(g);
  });
}

export function lockTag(text, font) {
  return bake(`lock-${text}`, 240, 48, (g) => {
    g.font = `600 14px ${font}`;
    const tw = Math.min(170, g.measureText(text).width), half = (tw + 24) / 2 + 14, x = 120 - (tw + 24) / 2;
    line(g, `M${120 - half + 30} 0 l8 14 M${120 + half - 30} 0 l-8 14`, RIM, 1, 0.6);
    cut(g, path(`M${120 - half + 10} 12 H${120 + half - 10} L${120 + half} 27 L${120 + half - 10} 42 H${120 - half + 10} L${120 - half} 27 Z`, 120 - half, 12, half * 2, 30), '#eddcb6', { depth: 4 });
    line(g, `M${x + 3} 25 v-4 q0 -6 5 -6 q5 0 5 6 v4`, INK, 2.2);
    cut(g, round(x, 24, 16, 12, 3), PAL.brass, { depth: 1 });
    dot(g, x + 8, 29, 1.7, INK); line(g, `M${x + 8} 30 v3`, INK, 1.4);
    g.fillStyle = INK; g.textAlign = 'left'; g.textBaseline = 'middle';
    g.font = `600 14px ${font}`;
    g.fillText(text, x + 24, 28, 170);
  });
}

// Miniature diegetic brass padlock for locked floors (32x36 @2x, zero runtime filters)
export function lockedFloorPadlock() {
  return bake('locked-floor-padlock', 32, 36, (g) => {
    halo(g, 16, 19, 14, '255,222,148', 0.28);
    // Curved steel-brass shackle
    line(g, 'M10 15 V10 A6 6 0 0 1 22 10 V15', '#4c3a4e', 3.4);
    line(g, 'M10 15 V10 A6 6 0 0 1 22 10 V15', '#e8d09a', 1.4, 0.85);
    // Handcrafted brass padlock body + warm rim highlight
    cut(g, round(7, 14, 18, 15, 4), PAL.brass, { depth: 3, to: '#9b6924', seed: 391 });
    line(g, 'M9 17 H23', '#fff4cf', 1.0, 0.55);
    // Dark keyhole
    dot(g, 16, 20.5, 2.0, INK);
    line(g, 'M16 21.5 v4', INK, 1.8);
  });
}
export const padlock = lockedFloorPadlock;

// ---------------- guests (paper dolls: body + head) ----------------
export const GUEST_VARIANTS = 4;
const normVar = (v, n) => (((v | 0) % n) + n) % n;

const GUEST = {
  guest_normal: [
    { coat: '#5f86ad', hair: '#4a3346', skin: '#f2cfae', head: 'oval', hat: 'cap', hatColor: '#5f86ad', body: 'straps' },
    { coat: '#4e8a7d', hair: '#3d2b3c', skin: '#e4b991', head: 'round', hairStyle: 'bob', glasses: 'round', body: 'scarf_bag', accent: '#f4ead8' },
    { coat: '#c9964a', hair: '#6c4338', skin: '#f7d9be', head: 'oval', hat: 'beret', hatColor: '#8b3450', hairStyle: 'side', body: 'stripes_tea', accent: '#f4ead8' },
    { coat: '#b5665a', hair: '#2e2a48', skin: '#d9a57d', head: 'slim', hairStyle: 'bun', bow: '#e8d6b4', body: 'collar_umbrella', accent: '#f4ead8' },
  ],
  guest_timid: [
    { coat: '#c9809c', hair: '#7b4b3a', skin: '#f7d8bd', head: 'round', hairStyle: 'fringe', body: 'pillow' },
    { coat: '#9686b8', hair: '#3b2e4a', skin: '#f0caa6', head: 'round', hat: 'beanie', hatColor: '#c9809c', hairStyle: 'pigtails', body: 'blanket' },
    { coat: '#d8b878', hair: '#8c4a3c', skin: '#f9dfc7', head: 'oval', hairStyle: 'wavy', glasses: 'round', body: 'scarf_lantern', accent: '#8b3450' },
    { coat: '#7fa69a', hair: '#2b2640', skin: '#e2b792', head: 'round', hairStyle: 'bob', headband: '#e8a0b0', body: 'plushie' },
  ],
  guest_youtuber: [
    { coat: '#d9853f', hair: '#2f2a48', skin: '#e9bd96', head: 'square', hairStyle: 'spiky', headphones: PAL.teal, body: 'phone' },
    { coat: '#3f8282', hair: '#5a3b34', skin: '#f2cfae', head: 'oval', hat: 'cap_back', hatColor: '#8b3450', body: 'ringlight', accent: '#f4ead8' },
    { coat: '#b84d62', hair: '#785da8', skin: '#f7d8bd', head: 'slim', headphones: PAL.brass, hairStyle: 'wavy', body: 'mic_lanyard', accent: '#f4ead8' },
    { coat: '#3b426b', hair: '#28233d', skin: '#d8a47c', head: 'square', hat: 'beanie', hatColor: '#d9853f', shades: PAL.teal, body: 'camcorder', accent: '#d99a2b' },
  ],
  guest_vip: [
    { coat: '#7a5aa8', hair: '#d6c7a8', skin: '#f2cfae', head: 'slim', hairStyle: 'side', shades: INK, body: 'stole', accent: '#f4ead8' },
    { coat: '#8e3a58', hair: '#2a233d', skin: '#f7d9be', head: 'slim', hat: 'wide', hatColor: '#6f3550', hairStyle: 'wavy', shades: INK, body: 'pearls_clutch', accent: PAL.brass },
    { coat: '#3d7d76', hair: '#6b4238', skin: '#e6ba94', head: 'oval', hairStyle: 'wavy', headband: PAL.brass, shades: INK, body: 'brooch_cup', accent: PAL.brass },
    { coat: '#c9a05c', hair: '#b9aec9', skin: '#f2cfae', head: 'oval', hairStyle: 'bob', shades: '#4a2c48', body: 'stole', accent: '#8b3450' },
  ],
  guest_tycoon: [
    { coat: '#2f3558', hair: '#8e8791', skin: '#eabf9d', head: 'square', hat: 'tophat', hatColor: INK, band: PAL.plum, mustache: true, monocle: true, body: 'tux' },
    { coat: '#6e2c44', hair: '#dcd6d0', skin: '#f2cfae', head: 'round', hat: 'bowler', hatColor: INK, band: PAL.brass, mustache: true, monocle: true, body: 'vest_cane' },
    { coat: '#2e4e4d', hair: '#c8c4cc', skin: '#dba880', head: 'square', hat: 'fedora', hatColor: '#4a3b52', band: PAL.brass, mustache: true, glasses: 'gold', body: 'double_coat' },
    { coat: '#3e3152', hair: '#4a3846', skin: '#f5d5b8', head: 'square', hat: 'tophat', hatColor: '#e8d6b4', band: '#8b3450', mustache: true, monocle: true, body: 'scarf_briefcase' },
  ],
  // Phase A: 4 new unlockable guest archetypes (synced 1:1 with counter-portraits.js)
  guest_reviewer: [
    { coat: '#8a6b52', hair: '#3b2b3e', skin: '#f3d2b3', head: 'slim', hat: 'beret', hatColor: '#2f3558', glasses: 'round', body: 'notebook_pen', accent: '#f4ead8' },
    { coat: '#465a73', hair: '#52342f', skin: '#e7bc96', head: 'square', hairStyle: 'side', glasses: 'gold', body: 'star_clipboard', accent: '#d9a94a' },
    { coat: '#6b495f', hair: '#2c253d', skin: '#f7d8bd', head: 'oval', hat: 'fedora', hatColor: '#8b3450', band: '#e8d6b4', body: 'vintage_cam', accent: '#e8d6b4' },
    { coat: '#4b6b5c', hair: '#6a4638', skin: '#dca982', head: 'slim', hairStyle: 'bob', glasses: 'round', body: 'espresso_scarf', accent: '#c9804a' },
  ],
  guest_occult: [
    { coat: '#c9883e', hair: '#2d243b', skin: '#edd0b0', head: 'round', hairStyle: 'bun', headband: '#c2405a', body: 'amulet_incense', accent: '#f6dfa4' },
    { coat: '#7e4a76', hair: '#3d2838', skin: '#e5b992', head: 'oval', hairStyle: 'wavy', bow: '#d9a94a', body: 'charm_pouch', accent: '#e8565f' },
    { coat: '#3d746e', hair: '#28233a', skin: '#f4d3b6', head: 'oval', hairStyle: 'side', body: 'lotus_shawl', accent: '#f3c75a' },
    { coat: '#a64d5b', hair: '#4a3038', skin: '#dfac85', head: 'round', hairStyle: 'pigtails', headband: '#d9a94a', body: 'beads_talisman', accent: '#f6dfa4' },
  ],
  guest_exorcist: [
    { coat: '#323c63', hair: '#2a243b', skin: '#e7bc96', head: 'square', hat: 'talisman_hat', hatColor: '#2a2b4a', band: '#f3c75a', mustache: true, body: 'talisman_bell', accent: '#f3c75a' },
    { coat: '#7a3342', hair: '#4a3644', skin: '#f2cfae', head: 'oval', hat: 'headband_charm', hatColor: '#f3c75a', hairStyle: 'spiky', body: 'wooden_sword', accent: '#e8d6b4' },
    { coat: '#4b5a46', hair: '#6b6374', skin: '#dda982', head: 'square', hat: 'talisman_hat', hatColor: '#4c3448', band: '#e8565f', glasses: 'round', body: 'mirror_charm', accent: '#d9a94a' },
    { coat: '#3d2f52', hair: '#262138', skin: '#f6d7bc', head: 'slim', hat: 'headband_charm', hatColor: '#e8565f', hairStyle: 'bun', body: 'occult_scroll', accent: '#f3c75a' },
  ],
  guest_heir: [
    { coat: '#3a2b4f', hair: '#d8d0df', skin: '#f6dfd0', head: 'slim', hairStyle: 'wavy', body: 'skeleton_key', accent: '#d9a94a' },
    { coat: '#5c283e', hair: '#292238', skin: '#f0ccb0', head: 'slim', hat: 'tophat', hatColor: '#2f2642', band: '#d9a94a', monocle: true, body: 'pocket_watch', accent: '#f4ead8' },
    { coat: '#2b4a52', hair: '#9a8ca8', skin: '#f5d9c6', head: 'oval', hat: 'wide', hatColor: '#2b2440', hairStyle: 'side', body: 'locket_cape', accent: '#d9a94a' },
    { coat: '#463759', hair: '#4a323e', skin: '#ecd0b8', head: 'slim', hairStyle: 'bun', bow: '#8b3450', body: 'lace_parasol', accent: '#f4ead8' },
  ],
};

export function guestLook(id, variant = 0) {
  const list = GUEST[id] ?? GUEST.guest_normal;
  return list[normVar(variant, list.length)];
}

export function guestBody(id, variant = 0) {
  const v = normVar(variant, GUEST_VARIANTS);
  const k = guestLook(id, v);
  if (id === 'guest_occult') {
    // 2-person couple standing shoulder-to-shoulder in the hotel!
    const p2Coats = ['#3d746e', '#c9883e', '#a64d5b', '#4e6f8c'];
    const c2 = p2Coats[v];
    return bake(`body-${id}-${v}`, 34, 34, (g) => {
      // Right partner body
      line(g, 'M20 26 v6 M26 26 v6', INK, 2.5);
      cut(g, path('M17 28 Q18 11 23 11 Q28 11 29 28 Q23 31 17 28 Z', 17, 11, 12, 20), c2, { depth: 2, seed: 310 + v });
      // Left partner body
      line(g, 'M8 26 v6 M14 26 v6', INK, 2.5);
      cut(g, path('M5 29 Q6 12 11 12 Q16 12 17 29 Q11 32 5 29 Z', 5, 12, 12, 20), k.coat, { depth: 2, seed: 300 + v });
      // Matching lucky amulet & red fate thread between them
      line(g, 'M11 16 Q17 21 23 15', '#e05368', 1.1);
      dot(g, 11, 18, 1.5, k.accent ?? '#f6dfa4');
      dot(g, 23, 17, 1.5, '#f6dfa4');
    });
  }
  return bake(`body-${id}-${v}`, 34, 34, (g) => {
    line(g, 'M13 26 v6 M21 26 v6', INK, 3.4);
    cut(g, path('M9 29 Q10 9 17 9 Q24 9 25 29 Q17 32 9 29 Z', 9, 9, 16, 22), k.coat, { depth: 2, seed: 300 + v * 17 });
    line(g, 'M11 16 q-4 5 -2 9', k.coat, 3.2); line(g, 'M23 16 q4 5 2 9', k.coat, 3.2);
    switch (k.body) {
      case 'straps':
        line(g, 'M14 13 v14 M20 13 v14', RIM, 1, 0.55);
        break;
      case 'scarf_bag':
        cut(g, round(11, 10, 12, 4, 2), k.accent, { depth: 1, wash: 0.4 });
        cut(g, rect(19, 13, 3, 7, 11), k.accent, { depth: 1, wash: 0.4 });
        cut(g, round(24, 21, 7, 7, 1.5), '#8a5a44', { depth: 1 });
        line(g, 'M26 21 v-2 h3 v2', PAL.brass, 1);
        break;
      case 'stripes_tea':
        line(g, 'M11 17 h12 M10.5 21 h13 M10.5 25 h13', k.accent, 1.1, 0.55);
        cut(g, rect(24, 18, 5, 6, 12), '#f4ead8', { depth: 1, wash: 0.3 });
        line(g, 'M26.5 15 v3', PAL.teal, 1);
        break;
      case 'collar_umbrella':
        cut(g, path('M13 10 L17 15 L21 10 Z', 13, 10, 8, 5), k.accent, { depth: 0 });
        line(g, 'M7 14 v16', '#5a4158', 1.6);
        line(g, 'M7 14 q-2 -2.5 -4 0', PAL.brass, 1.2);
        break;
      case 'pillow':
        cut(g, oval(17, 22, 7.5, 5.5, 0.12), '#f4ead8', { depth: 2 });
        line(g, 'M13 20 l8 4', PAL.plum, 0.7, 0.5);
        break;
      case 'blanket':
        cut(g, path('M9 14 Q17 19 25 14 L26 28 Q17 31 8 28 Z', 8, 14, 18, 16), '#ede2cc', { depth: 2, wash: 0.5 });
        line(g, 'M10 20 q7 3 14 0 M10 24 q7 3 14 0', '#c9809c', 0.9, 0.5);
        break;
      case 'scarf_lantern':
        cut(g, round(10, 10, 14, 4.5, 2), k.accent, { depth: 1 });
        cut(g, round(24, 20, 6, 7, 2), '#f3c75a', { depth: 1, wash: 0.3 });
        halo(g, 27, 23.5, 5, '255,220,140', 0.45);
        break;
      case 'plushie':
        cut(g, oval(17, 22, 5.5, 5.2), '#cfa682', { depth: 2 });
        dot(g, 13.5, 17.5, 2, '#cfa682'); dot(g, 20.5, 17.5, 2, '#cfa682');
        dot(g, 15.4, 21.5, 0.8, INK); dot(g, 18.6, 21.5, 0.8, INK);
        break;
      case 'phone':
        cut(g, rect(22, 17, 6, 10, 3), INK, { depth: 1 });
        dot(g, 25, 19.5, 1, '#e8565f');
        break;
      case 'ringlight':
        line(g, 'M12 15 h10', k.accent, 1.5, 0.65);
        line(g, 'M27 17 v12', INK, 1.4);
        cut(g, oval(27, 15, 3.6, 3.6), '#fff4d4', { depth: 1, wash: 0.2 });
        dot(g, 27, 15, 1.6, INK);
        break;
      case 'mic_lanyard':
        line(g, 'M14 11 L17 19 L20 11', k.accent, 1);
        cut(g, rect(15, 18, 4, 5, 19), '#f4ead8', { depth: 0 });
        line(g, 'M25 22 l3 -5', INK, 1.4);
        dot(g, 28.5, 16.5, 2.1, '#4a4366');
        break;
      case 'camcorder':
        cut(g, path('M14 11 L17 20 L20 11 Z', 14, 11, 6, 9), k.accent, { depth: 0 });
        cut(g, round(21, 17, 9, 6, 1.5), INK, { depth: 1 });
        dot(g, 23.5, 19.5, 1, '#e8565f');
        break;
      case 'stole':
        cut(g, path('M9 13 q4 5 8 2 q4 3 8 -2 q1 8 -8 7 q-9 1 -8 -7 Z', 8, 12, 18, 9), k.accent, { depth: 1 });
        break;
      case 'pearls_clutch':
        for (const [px, py] of [[13, 13], [15.5, 14.5], [18.5, 14.5], [21, 13]]) dot(g, px, py, 1.1, RIM);
        cut(g, round(22, 22, 8, 5, 1.5), k.accent, { depth: 1 });
        break;
      case 'brooch_cup':
        cut(g, oval(17, 15, 2.4, 2.4), k.accent, { depth: 1 });
        dot(g, 17, 15, 1, PAL.plum);
        cut(g, path('M24 18 h5 l-1 5 h-3 Z', 24, 18, 5, 5), '#f4ead8', { depth: 1, wash: 0.3 });
        break;
      case 'tux':
        cut(g, path('M14 11 L17 21 L20 11 Z', 14, 11, 6, 10), '#f4ead8', { depth: 0 });
        line(g, 'M17 13 v7', PAL.plum, 1.8); line(g, 'M12 24 q5 4 10 0', PAL.brass, 1);
        break;
      case 'vest_cane':
        cut(g, path('M13 11 h8 l1 13 h-10 Z', 12, 11, 10, 13), '#e8d6b4', { depth: 0 });
        cut(g, path('M14 13 L17 15 L20 13 L20 16 L17 14.5 L14 16 Z', 14, 13, 6, 3), PAL.brass, { depth: 0 });
        line(g, 'M27 16 v15', PAL.brass, 1.6);
        line(g, 'M27 16 q2 -2.5 3.5 0', PAL.brass, 1.4);
        break;
      case 'double_coat':
        for (const y of [16, 21, 26]) { dot(g, 14.5, y, 1, PAL.brass); dot(g, 19.5, y, 1, PAL.brass); }
        cut(g, path('M19 13 l3 -1.5 l0.5 3 Z', 19, 11, 4, 4), PAL.plum, { depth: 0 });
        break;
      case 'scarf_briefcase':
        cut(g, round(12, 10, 10, 4, 2), '#f4ead8', { depth: 1, wash: 0.4 });
        cut(g, round(22, 21, 9, 7, 1.5), PAL.brass, { depth: 1 });
        line(g, 'M25 21 v-2 h3 v2', INK, 1);
        break;
      // Phase A bodies
      case 'notebook_pen':
        cut(g, path('M13 11 L17 17 L21 11 Z', 13, 11, 8, 6), k.accent, { depth: 0 });
        cut(g, round(22, 18, 7, 9, 1.2), '#f4e8d0', { depth: 1, wash: 0.3 });
        line(g, 'M29 17 l-4 6', PAL.plum, 1.3);
        break;
      case 'star_clipboard':
        cut(g, path('M13 11 L17 17 L21 11 Z', 13, 11, 8, 6), '#f4ead8', { depth: 0 });
        cut(g, round(22, 17, 8, 10, 1.2), '#7a5146', { depth: 1 });
        dot(g, 24.5, 20.5, 0.9, PAL.brass); dot(g, 27.5, 20.5, 0.9, PAL.brass);
        break;
      case 'vintage_cam':
        line(g, 'M13 11 L17 19 L21 11', INK, 1);
        cut(g, round(13, 18, 8, 6, 1.2), '#36324d', { depth: 1 });
        dot(g, 17, 21, 1.8, PAL.brass);
        break;
      case 'espresso_scarf':
        cut(g, round(11, 10, 12, 4, 2), k.accent, { depth: 1 });
        cut(g, round(23, 20, 6, 6, 1.2), '#f4ead8', { depth: 1, wash: 0.3 });
        line(g, 'M25 18 v-2 M27 17 v-2', RIM, 0.8, 0.7);
        break;
      case 'amulet_incense':
        line(g, 'M13 11 Q17 20 21 11', PAL.brass, 1);
        dot(g, 17, 18, 2, k.accent);
        line(g, 'M26 27 l2 -9 M28 27 l2 -8', '#c9964a', 1);
        dot(g, 28, 18, 1, '#e8565f');
        break;
      case 'charm_pouch':
        cut(g, path('M12 11 Q17 16 22 11 Z', 12, 11, 10, 5), k.accent, { depth: 0 });
        cut(g, round(23, 19, 6.5, 7.5, 1.5), '#c2405a', { depth: 1 });
        dot(g, 26.2, 23, 1.1, PAL.brass);
        break;
      case 'lotus_shawl':
        cut(g, path('M9 13 Q17 19 25 13 L23 21 Q17 24 11 21 Z', 9, 13, 16, 11), k.accent, { depth: 1 });
        dot(g, 26, 22, 2.6, '#e88aa0');
        break;
      case 'beads_talisman':
        for (const [bx, by] of [[12, 13], [15, 15], [19, 15], [22, 13]]) dot(g, bx, by, 1.2, '#7a4838');
        cut(g, rect(23, 18, 6, 9, 44), '#f3c75a', { depth: 1, wash: 0.3 });
        line(g, 'M26 20 v5', '#b53445', 1);
        break;
      case 'talisman_bell':
        cut(g, path('M12 11 L17 19 L22 11 Z', 12, 11, 10, 8), k.accent, { depth: 1 });
        cut(g, rect(23, 17, 6, 9, 47), '#f3c75a', { depth: 1, wash: 0.3 });
        line(g, 'M26 19 v5', '#b53445', 1);
        break;
      case 'wooden_sword':
        cut(g, path('M12 11 L17 18 L22 11 Z', 12, 11, 10, 7), k.accent, { depth: 0 });
        line(g, 'M25 28 l3 -13', '#b88454', 2.2);
        line(g, 'M24 23 h5', PAL.brass, 1.5);
        break;
      case 'mirror_charm':
        cut(g, round(12, 10, 10, 4, 1.5), k.accent, { depth: 1 });
        cut(g, oval(26, 21, 3.8, 3.8), PAL.brass, { depth: 1 });
        dot(g, 26, 21, 2.3, '#d4e2ea');
        break;
      case 'occult_scroll':
        cut(g, path('M12 11 L17 18 L22 11 Z', 12, 11, 10, 7), k.accent, { depth: 0 });
        cut(g, round(21, 20, 10, 5, 1.5), '#f4e4c1', { depth: 1 });
        line(g, 'M26 20 v5', '#b53445', 1.2);
        break;
      case 'skeleton_key':
        cut(g, path('M13 11 L17 19 L21 11 Z', 13, 11, 8, 8), '#f4ead8', { depth: 1 });
        dot(g, 17, 15, 1.6, PAL.plum);
        dot(g, 26, 18, 2.4, PAL.brass);
        line(g, 'M26 20 v8 M26 25 h2.5', PAL.brass, 1.4);
        break;
      case 'pocket_watch':
        cut(g, path('M13 11 L17 19 L21 11 Z', 13, 11, 8, 8), k.accent, { depth: 0 });
        cut(g, oval(26, 22, 3.2, 3.2), PAL.brass, { depth: 1 });
        dot(g, 26, 22, 2, '#f7efe0');
        break;
      case 'locket_cape':
        cut(g, path('M8 13 Q17 19 26 13 L27 21 Q17 25 7 21 Z', 7, 13, 20, 12), mix(k.coat, '#1a1c3a', 0.2), { depth: 1 });
        dot(g, 17, 17, 2.2, k.accent);
        break;
      case 'lace_parasol':
        cut(g, path('M13 11 L17 18 L21 11 Z', 13, 11, 8, 7), k.accent, { depth: 0 });
        line(g, 'M27 16 v14', '#5c3c4c', 1.4);
        cut(g, path('M21 19 Q27 13 33 19 Z', 21, 13, 12, 6), '#f4e8d8', { depth: 1, wash: 0.3 });
        break;
    }
  });
}

export function guestHead(id, scared = false, variant = 0) {
  const v = normVar(variant, GUEST_VARIANTS);
  const k = guestLook(id, v);
  if (id === 'guest_occult') {
    // 2-person couple heads side-by-side with floating heart!
    const p2Hair = ['#28233a', '#2e2438', '#3b2838', '#2b243b'][v];
    const p2Skin = ['#e6be98', '#e8c19c', '#f5d7bc', '#e2b690'][v];
    return bake(`head-v2-${id}-${Boolean(scared)}-${v}`, 34, 34, (g) => {
      const drawMiniHead = (cx, cy, skin, hair, hasBun, bandCol) => {
        if (hasBun) cut(g, oval(cx, cy - 8.2, 3.4, 2.8), hair, { depth: 1 });
        cut(g, oval(cx, cy, 6.4, 6.2), skin, { depth: 2, wash: 0.45 });
        cut(g, path(`M${cx - 6.4} ${cy - 0.5} Q${cx - 6} ${cy - 6.8} ${cx} ${cy - 6.8} Q${cx + 6} ${cy - 6.8} ${cx + 6.4} ${cy - 0.5} Q${cx} ${cy - 3.6} ${cx - 6.4} ${cy - 0.5} Z`, cx - 6.5, cy - 7, 13, 7), hair, { depth: 1 });
        if (bandCol) line(g, `M${cx - 5.2} ${cy - 3.6} Q${cx} ${cy - 6.4} ${cx + 5.2} ${cy - 3.6}`, bandCol, 1.5);
        if (scared) {
          dot(g, cx - 2.3, cy + 0.2, 1.7, RIM); dot(g, cx + 2.3, cy + 0.2, 1.7, RIM);
          dot(g, cx - 2.3, cy + 0.3, 0.75, INK); dot(g, cx + 2.3, cy + 0.3, 0.75, INK);
          cut(g, oval(cx, cy + 3.6, 1.5, 1.7), '#5a2234', { depth: 0, rim: 0 });
        } else {
          dot(g, cx - 2.3, cy + 0.3, 1.3, RIM); dot(g, cx + 2.3, cy + 0.3, 1.3, RIM);
          dot(g, cx - 2.3, cy + 0.4, 0.85, INK); dot(g, cx + 2.3, cy + 0.4, 0.85, INK);
          line(g, `M${cx - 1.6} ${cy + 3.3} q1.6 1.2 3.2 0`, INK, 0.9);
          dot(g, cx - 4.1, cy + 2.2, 1.1, '#d9768a', 0.45);
          dot(g, cx + 4.1, cy + 2.2, 1.1, '#d9768a', 0.45);
        }
      };
      // Right partner slightly taller, left partner leaning close
      drawMiniHead(23.5, 20.5, p2Skin, p2Hair, v === 2, v === 2 ? '#d9a94a' : null);
      drawMiniHead(10.5, 22, k.skin, k.hair, true, k.headband ?? '#c2405a');
      // Tiny heart between them
      cut(g, path('M17 10.5 C15.2 8 12.2 9 13 11.4 C13.6 13.2 17 15 17 15 C17 15 20.4 13.2 21 11.4 C21.8 9 18.8 8 17 10.5 Z', 12, 8, 10, 7), scared ? '#74cae8' : '#e05368', { depth: 1 });
    });
  }
  return bake(`head-v2-${id}-${Boolean(scared)}-${v}`, 34, 34, (g) => {
    const skinShadow = mix(k.skin, '#8c564a', 0.28);

    // Back hair silhouettes before neck/face (matching counter-portraits.js)
    if (k.hairStyle === 'bob') cut(g, path('M6 17 Q5 28 11 29.5 L23 29.5 Q29 28 28 17 Z', 6, 17, 22, 13), k.hair, { depth: 1 });
    else if (k.hairStyle === 'wavy') cut(g, path('M5 16 Q3 29 10 31.5 L24 31.5 Q31 29 29 16 Z', 4, 16, 26, 16), k.hair, { depth: 1 });
    else if (k.hairStyle === 'pigtails') {
      cut(g, oval(5.5, 22, 3.6, 6.2, 0.22), k.hair, { depth: 1 });
      cut(g, oval(28.5, 22, 3.6, 6.2, -0.22), k.hair, { depth: 1 });
    } else if (k.hairStyle === 'bun') {
      cut(g, oval(17, 6.5, 5.2, 4.3), k.hair, { depth: 1 });
    }

    // Neck + subtle chin shadow (gives counter-bust proportions even at mini scale)
    cut(g, rect(14.2, 27.5, 5.6, 5.5, 410 + v), skinShadow, { depth: 0, rim: 0 });

    // Sculpted ears on left & right of head
    const earX = k.head === 'slim' ? 8.2 : k.head === 'square' ? 7.2 : 7.5;
    cut(g, oval(earX, 21, 2.3, 3.1), k.skin, { depth: 1, wash: 0.35 });
    cut(g, oval(34 - earX, 21, 2.3, 3.1), k.skin, { depth: 1, wash: 0.35 });

    // Sculpted head shape matching counter-portraits.js (oval / round / square / slim)
    const headShape = k.head === 'square'
      ? round(7.5, 11.2, 19, 18.2, 6)
      : k.head === 'round'
        ? oval(17, 20.2, 10.2, 9.4)
        : k.head === 'slim'
          ? path('M8.5 18 Q8.5 10.8 17 10.8 Q25.5 10.8 25.5 18 Q25.2 26.8 17 29.5 Q8.8 26.8 8.5 18 Z', 8.5, 10.8, 17, 19)
          : oval(17, 20, 9.6, 9.6);
    cut(g, headShape, k.skin, { depth: 2, wash: 0.52, grain: 0.32, seed: 400 + v * 13 });

    // Front hair + hats (synced with counter-portraits.js)
    if (k.hat === 'cap') {
      cut(g, path('M7 17 Q9 8 19 9 Q27 10 30 19.5 L26 21.5 Q25 15 20 14.5 Q13 13 7 17 Z', 7, 8, 23, 14), k.hatColor, { depth: 1 });
    } else if (k.hat === 'cap_back') {
      cut(g, path('M7 19.5 Q6 9 17 9 Q28 9 27 19.5 Q23 15 17 15 Q11 15 7 19.5 Z', 6, 9, 22, 11), k.hair, { depth: 1 });
      cut(g, path('M8 14 Q9 6 18 7 Q26 7 27 14.5 L4 15.5 Z', 4, 6, 23, 10), k.hatColor, { depth: 1 });
    } else if (k.hat === 'tophat') {
      cut(g, rect(11, 2, 13, 11, 5 + v), k.hatColor, { depth: 1 });
      cut(g, rect(7, 12, 21, 3, 6 + v), k.hatColor, { depth: 1 });
      line(g, 'M11.5 10.5 h12', k.band ?? PAL.plum, 2);
    } else if (k.hat === 'bowler') {
      cut(g, path('M9 14 Q9 4 17 4 Q25 4 25 14 Z', 9, 4, 16, 10), k.hatColor, { depth: 1 });
      cut(g, rect(6, 13, 22, 2.8, 14), k.hatColor, { depth: 1 });
      line(g, 'M10 12 h14', k.band ?? PAL.brass, 1.6);
    } else if (k.hat === 'fedora') {
      cut(g, path('M10 14 L12 6 Q17 8 22 6 L24 14 Z', 10, 6, 14, 8), k.hatColor, { depth: 1 });
      cut(g, rect(6, 13, 22, 2.8, 15), k.hatColor, { depth: 1 });
      line(g, 'M10.5 12 h13', k.band ?? PAL.brass, 1.5);
    } else if (k.hat === 'beret') {
      cut(g, path('M7 20 Q5 10 17 10 Q29 10 27 20 Q23 15 17 15 Q11 16 7 20 Z', 6, 10, 22, 11), k.hair, { depth: 1 });
      cut(g, oval(18, 9, 9.5, 4.8, -0.18), k.hatColor, { depth: 2 });
      dot(g, 19, 4.5, 1.3, k.hatColor);
    } else if (k.hat === 'beanie') {
      cut(g, path('M7 19.5 Q6 10 17 10 Q28 10 27 19.5 Q23 15 17 15 Q11 16 7 19.5 Z', 6, 10, 22, 10), k.hair, { depth: 1 });
      cut(g, path('M7 15 Q8 4 17 4 Q26 4 27 15 Z', 7, 4, 20, 11), k.hatColor, { depth: 1 });
      cut(g, round(6.5, 12.5, 21, 3.5, 1.5), mix(k.hatColor, RIM, 0.25), { depth: 1, wash: 0.3 });
    } else if (k.hat === 'wide') {
      cut(g, path('M7 20 Q6 10 17 10 Q28 10 27 20 Q23 15 17 15 Q11 15 7 20 Z', 6, 10, 22, 11), k.hair, { depth: 1 });
      cut(g, oval(17, 12, 14, 3.4, -0.08), k.hatColor, { depth: 2 });
      cut(g, path('M11 12 Q12 5 17 5 Q22 5 23 12 Z', 11, 5, 12, 7), k.hatColor, { depth: 1 });
      line(g, 'M11.5 10.5 h11', PAL.brass, 1.4);
    } else if (k.hat === 'talisman_hat') {
      cut(g, path('M7 19.5 Q6 10 17 10 Q28 10 27 19.5 Q23 15 17 15 Q11 15 7 19.5 Z', 6, 10, 22, 10), k.hair, { depth: 1 });
      cut(g, path('M9 13 Q10 5 17 5 Q24 5 25 13 Z', 9, 5, 16, 8), k.hatColor, { depth: 1 });
      cut(g, rect(6.5, 12, 21, 2.8, 17), k.hatColor, { depth: 1 });
      line(g, 'M9.5 11.5 h15', k.band ?? '#f3c75a', 1.4);
      cut(g, rect(14.5, 8.5, 5, 8.5, 18), '#f3c75a', { depth: 2, wash: 0.3 });
      line(g, 'M17 10 v5', '#b53445', 1);
    } else if (k.hat === 'headband_charm') {
      cut(g, path('M7 19 L9 10 L13 13 L16.5 7.5 L20.5 12.5 L25 9.5 L27 19 Q22 14.5 17 15 Q12 14.5 7 19 Z', 7, 7.5, 20, 12), k.hair, { depth: 1 });
      cut(g, round(7.5, 11.5, 19, 3.2, 1.5), k.hatColor ?? '#f3c75a', { depth: 1 });
      dot(g, 17, 13.1, 2, '#b53445');
    } else if (k.hairStyle === 'spiky') {
      cut(g, path('M7 19 L9 10 L13 13 L16.5 7.5 L20.5 12.5 L25 9.5 L27 19 Q22 14.5 17 15 Q12 14.5 7 19 Z', 7, 7.5, 20, 12), k.hair, { depth: 1 });
    } else if (k.hairStyle === 'fringe') {
      cut(g, path('M7 20 Q6 9.5 17 9.5 Q28 9.5 27 20 Q24 15.5 21 16.5 Q17 15 13 16.5 Q10 15.5 7 20 Z', 6, 9.5, 22, 11), k.hair, { depth: 1 });
    } else {
      cut(g, path('M7 20 Q5 9 17 9 Q30 9 27 21 Q25 14.5 21 14 Q16 18 9 16.5 Q8 18 7 20 Z', 6, 9, 24, 13), k.hair, { depth: 1 });
    }

    if (k.bow) {
      cut(g, path('M13 10 L17 12 L21 10 L21 14 L17 12.2 L13 14 Z', 13, 10, 8, 4), k.bow, { depth: 1 });
      dot(g, 17, 12, 1.3, PAL.plum);
    }
    if (k.headband) line(g, 'M8.5 14.5 Q17 9.5 25.5 14.5', k.headband, 2.2);
    if (k.headphones) {
      line(g, 'M6.8 20 Q8 6.8 17 6.8 Q27 6.8 27.2 20', k.headphones, 2.2);
      cut(g, oval(6.8, 21, 2.6, 4), k.headphones, { depth: 1 });
      cut(g, oval(27.2, 21, 2.6, 4), k.headphones, { depth: 1 });
    }

    // Expressive Comic Faces (matching counter-portraits.js!)
    if (scared) {
      // Shocked eyes: big white sclera + pinpoint pupils + high panic brows + wavy scream mouth + sweat drops
      for (const x of [13, 21]) {
        cut(g, oval(x, 20.2, 2.8, 3.1), RIM, { depth: 0, rim: 0 });
        dot(g, x, 20.4, 1.1, INK);
      }
      line(g, 'M10 16.2 l5 -1.4 M24 16.2 l-5 -1.4', INK, 1.25);
      cut(g, oval(17, 25.8, 2.4, 2.6), '#5a2234', { depth: 0, rim: 0 });
      line(g, 'M15 25.8 h4', RIM, 0.8);
      dot(g, 7.2, 16, 1.4, '#8fd4f5', 0.9);
      dot(g, 26.8, 16, 1.4, '#8fd4f5', 0.9);
    } else {
      // Expressive brows (distinct per guest personality)
      if (id === 'guest_timid') {
        line(g, 'M10.8 17.4 q2 -1.2 4 -0.3 M23.2 17.4 q-2 -1.2 -4 -0.3', k.hair, 1.15);
      } else if (id === 'guest_youtuber') {
        line(g, 'M10.8 16.6 q2 -1.2 4.2 -0.2 M19 17.2 l4.2 -1.2', k.hair, 1.25);
      } else if (id === 'guest_tycoon') {
        line(g, 'M10.6 16.8 h4.6 M18.8 16.8 h4.6', k.hair, 1.4);
      } else {
        line(g, 'M11 17.2 q2 -0.8 4 0 M19 17.2 q2 -0.8 4 0', k.hair, 1.1);
      }

      if (k.shades) {
        cut(g, round(9.8, 18.2, 6.7, 4.1, 2), k.shades, { depth: 0 });
        cut(g, round(17.5, 18.2, 6.7, 4.1, 2), k.shades, { depth: 0 });
        line(g, 'M16.2 19.8 h1.6', k.shades, 1.1);
        line(g, 'M11.2 19.3 l2.2 -0.6 M19 19.3 l2.2 -0.6', RIM, 0.8, 0.6);
      } else {
        // Crisp sclera + dark pupil + tiny eye sparkle (reads like the counter bust!)
        for (const x of [13.2, 20.8]) {
          dot(g, x, 20.4, 2.1, RIM);
          dot(g, x + (id === 'guest_timid' ? 0.35 : 0), 20.5, 1.35, INK);
          dot(g, x - 0.45, 19.8, 0.55, RIM);
        }
        if (k.glasses) {
          const gc = k.glasses === 'gold' ? PAL.brass : INK;
          line(g, 'M10.2 20.4 a3 3 0 1 1 6 0 a3 3 0 1 1 -6 0 M17.8 20.4 a3 3 0 1 1 6 0 a3 3 0 1 1 -6 0 M16.2 20.4 h1.6', gc, 0.95);
        }
      }

      // Tiny sculpted nose dot + expressive mouth/mustache
      dot(g, 17, 22.8, 0.7, skinShadow, 0.7);
      if (k.mustache) {
        line(g, 'M12.6 25.2 q4.4 -3.2 8.8 0', k.hair, 2.5);
        if (k.monocle) line(g, 'M20.8 17 a3.6 3.6 0 1 1 -.1 0 M24 22 q2 5 0 8', PAL.brass, 0.9);
      } else if (id === 'guest_timid') {
        line(g, 'M14.8 25.8 q1.1 -1.1 2.2 0 q1.1 1.1 2.2 0', INK, 1.05);
      } else if (id === 'guest_youtuber') {
        line(g, 'M14.4 25.2 q3.2 1.8 5.2 -0.6', INK, 1.15);
      } else {
        line(g, 'M14.8 25.2 q2.2 1.7 4.4 0', INK, 1.1);
      }
      dot(g, 10.4, 23.8, 1.8, '#d9768a', 0.48); dot(g, 23.6, 23.8, 1.8, '#d9768a', 0.48);
    }
  });
}

// ---------------- ghosts ----------------
export const GHOST_VARIANTS = 3;
export const GHOST_SIZE = {
  ghost_basic: [46, 52],
  ghost_cat: [48, 52],
  ghost_mid: [54, 66],
  ghost_musicbox: [50, 62],
  ghost_doll: [50, 60],
  ghost_bellboy: [56, 64],
  ghost_mirror: [58, 66],
  ghost_maid: [54, 64],
  ghost_boss: [72, 76],
  ghost_devil: [56, 66],
};
// bare = true leaves out the built-in headwear so ghost-gear.js can put a hat there.
export function ghost(id, variant = 0, bare = false) {
  const v = normVar(variant, GHOST_VARIANTS);
  const [w, h] = GHOST_SIZE[id] ?? GHOST_SIZE.ghost_basic;
  return bake(`ghost-${id}-${v}${bare ? '-bare' : ''}`, w, h, (g) => {
    if (id === 'ghost_mid') { // the hallway auntie: 3 distinct looks
      const hair = ['#342c55', '#2d284d', '#3a335c'][v];
      const gown = ['#b9ddd2', '#d8b4cc', '#b9c7e6'][v];
      if (v === 2) {
        // High bun updo + twin brass pins
        if (!bare) {
          cut(g, oval(27, 8, 8.5, 6.5), hair, { depth: 2 });
          line(g, 'M15 6 L39 10 M16 11 L38 5', PAL.brass, 1.5);
        }
        cut(g, path('M14 26 Q13 10 27 10 Q41 10 40 26 L38 36 L16 36 Z', 13, 10, 28, 26), hair, { depth: 2 });
      } else {
        cut(g, path('M10 26 Q8 4 27 4 Q48 4 44 28 Q50 46 44 52 Q42 40 38 36 L16 36 Q12 44 11 54 Q4 44 10 26 Z', 6, 4, 44, 50), hair, { depth: 3 });
      }
      cut(g, path('M16 26 Q27 14 38 26 Q40 42 48 58 Q40 55 37 62 Q31 55 25 63 Q21 55 12 59 Q16 46 16 26 Z', 12, 20, 36, 43), gown, { depth: 3, seed: 510 + v });
      if (v === 2) cut(g, path('M15 31 Q27 38 39 31 L41 40 Q27 45 13 40 Z', 13, 31, 28, 14), '#5f6ea0', { depth: 2 });
      cut(g, oval(27, 22, 11, 12), '#e4efe6', { depth: 2, wash: 0.6 });
      cut(g, path('M15 21 Q16 8 28 9 Q40 9 39 22 Q33 17 30 12 Q24 20 15 21 Z', 15, 8, 25, 14), hair, { depth: 1 });
      if (v === 1) { // red-gold floral hairpin + antique comb
        cut(g, oval(37, 14, 4.2, 4.2), '#c24a64', { depth: 1 });
        dot(g, 37, 14, 1.5, PAL.brass);
        cut(g, round(38, 41, 10, 4.5, 1.5), PAL.brass, { depth: 1 });
        line(g, 'M39.5 45.5 v3.5 M42 45.5 v3.5 M44.5 45.5 v3.5 M46.5 45.5 v3.5', PAL.brass, 1);
      } else if (v === 2) { // warm hanging paper lantern
        line(g, 'M10 38 v4', INK, 1);
        cut(g, oval(10, 46, 5, 5.5), '#f3c75a', { depth: 2, wash: 0.4 });
        halo(g, 10, 46, 8, '255,214,140', 0.45);
      }
      // Expressive sassy Auntie face (matching counter-portraits.js)
      line(g, 'M19 18.5 q3.5 -1.4 6.5 0.5 M29 18.5 q3.5 -1.4 6.5 0.5', hair, 1.4);
      for (const ex of [22.5, 31.5]) {
        cut(g, oval(ex, 22.8, 2.6, 2.1), RIM, { depth: 0, rim: 0 });
        dot(g, ex + 0.5, 23, 1.3, INK);
        line(g, `M${ex - 3} 21.3 q3 -1 6 0`, INK, 1.3);
      }
      line(g, 'M24 29 q3.2 2.2 6.2 -0.6', PAL.plum, 1.7);
      dot(g, 19, 26.5, 2.1, '#c9668a', 0.48); dot(g, 35.5, 26.5, 2.1, '#c9668a', 0.48);
      cut(g, oval(14, 40, 3.5, 7, 0.9), '#e4efe6', { depth: 2 }); cut(g, oval(41, 39, 3.5, 7, -0.9), '#e4efe6', { depth: 2 });
    } else if (id === 'ghost_boss') { // the basement lord: 3 distinct looks
      const cloak = ['#8e4668', '#3f437a', '#3d7672'][v];
      const horn = ['#e8d6b4', '#d9a94a', '#efe3cd'][v];
      cut(g, path('M14 30 Q2 16 10 4 Q14 18 26 20 Z', 6, 4, 20, 28), horn, { depth: 3 });
      cut(g, path('M58 30 Q70 16 62 4 Q58 18 46 20 Z', 46, 4, 20, 28), horn, { depth: 3 });
      cut(g, path('M12 40 Q14 14 36 14 Q58 14 60 40 Q62 56 70 70 Q60 66 55 73 Q47 66 40 74 Q33 66 26 73 Q18 65 4 70 Q12 56 12 40 Z', 4, 14, 66, 60), cloak, { depth: 4, seed: 540 + v });
      if (v === 1) { // nobleman high pleated crimson-gold collar
        cut(g, path('M14 44 L22 24 L50 24 L58 44 L48 52 L24 52 Z', 14, 24, 44, 28), '#8c2f45', { depth: 2 });
        line(g, 'M16 42 L23 26 M56 42 L49 26', PAL.brass, 1.6);
      } else if (v === 2) { // occult plum mantle + golden talisman
        cut(g, path('M18 48 Q36 58 54 48 L50 66 Q36 72 22 66 Z', 18, 48, 36, 22), '#6f3550', { depth: 2 });
        cut(g, rect(32, 53, 8, 13, 55), '#f3c75a', { depth: 1, wash: 0.3 });
        line(g, 'M34 56 h4 M36 56 v7 M34 61 h4', '#8c2f45', 1.1);
      }
      cut(g, path('M22 36 Q24 21 36 21 Q48 21 50 36 Q50 50 36 52 Q22 50 22 36 Z', 22, 21, 28, 31), '#f0dcd4', { depth: 2, wash: 0.6 });
      if (bare) {
        cut(g, path('M23 30 Q23 17 36 17 Q49 17 49 30 Q43 23 36 24 Q29 23 23 30 Z', 23, 17, 26, 13), '#3a2f4e', { depth: 1 });
      } else if (v === 2) { // tall antique ceremonial hat with brass crescent
        cut(g, path('M23 21 L27 3 Q36 0 45 3 L49 21 Z', 23, 2, 26, 19), '#2f2848', { depth: 2 });
        line(g, 'M24 19 h24', PAL.brass, 2);
        cut(g, path('M37 7 a4.5 4.5 0 1 0 3 7.5 a3.5 3.5 0 0 1 -3 -7.5 Z', 31, 6, 10, 9), PAL.brass, { depth: 0 });
      } else {
        cut(g, path('M24 17 L27 6 L32 13 L36 2 L40 13 L45 6 L48 17 Z', 24, 2, 24, 15), PAL.brass, { depth: 2 });
        dot(g, 36, 13, 1.8, v === 1 ? '#4f8f8a' : '#c2405a');
      }
      // Expressive Basement Lord face (bright glowing sclera + sharp brows + smirk with fangs)
      line(g, 'M25.5 30.5 l8.5 3.4 M46.5 30.5 l-8.5 3.4', INK, 2.4);
      for (const ex of [30.5, 41.5]) {
        cut(g, oval(ex, 36, 3.2, 2.6), '#fff4d4', { depth: 0, rim: 0 });
        dot(g, ex, 36.2, 1.7, INK);
        dot(g, ex - 0.7, 35.4, 0.6, RIM);
      }
      if (v === 1) line(g, 'M41.5 31.8 a4.2 4.2 0 1 1 -.1 0 M45.5 37 q2 5 0 9', PAL.brass, 1.1);
      line(g, 'M28 43 q8 6 16 0', INK, 1.8); line(g, 'M31 45 l1.5 3.2 l1.5 -2 M38 46 l1.5 2 l1.5 -3.2', RIM, 1.3);
      line(g, 'M14 46 q-8 4 -7 12 M58 46 q8 4 7 12', '#f0dcd4', 5);
    } else if (id === 'ghost_devil') { // Count Debit on staff — matched skin, storybook eyes, 3 suit palettes, brass staff badge
      const [suit, suitDark, vest] = [
        ['#362a4d', '#241c38', '#a33852'],
        ['#2c4259', '#1d2d40', '#bd863c'],
        ['#2b4d47', '#1c3531', '#845491'],
      ][v];
      const lapel = mix(suit, RIM, 0.14);
      const skin = '#dc7c7c', skinDeep = '#c26068', horn = '#f4e6ca', hornDeep = '#d7bc92';
      // Curled devil tail + spade tip
      line(g, 'M39 54 Q52 60 50 49', '#a64454', 2.4);
      cut(g, path('M50 43 L54 50 L46 50 Z', 46, 43, 8, 7), skin, { depth: 1, to: skinDeep });
      // Ivory paper-cut horns tucked behind head
      cut(g, path('M17 18 Q8 12 10 3 Q15 9 22 12 Z', 9, 3, 13, 15), horn, { depth: 2, to: hornDeep });
      cut(g, path('M39 18 Q48 12 46 3 Q41 9 34 12 Z', 34, 3, 13, 15), horn, { depth: 2, to: hornDeep });
      // Tailored coat + wispy ghostly hem
      cut(g, path('M15 37 Q28 30 41 37 Q43 50 47 60 Q40 56 36 63 Q31 57 27 64 Q22 57 17 62 Q14 56 8 60 Q13 48 15 37 Z', 8, 32, 39, 32), suit, { depth: 3, to: suitDark, seed: 660 + v });
      // Cream shirt V + silk cravat + gold tie pin
      cut(g, path('M22 35 L28 52 L34 35 Z', 22, 35, 12, 17), '#f6ecda', { depth: 1, wash: 0.3 });
      cut(g, path('M26 37 H30 L31.5 49 L28 53 L24.5 49 Z', 24, 37, 8, 16), vest, { depth: 1, to: mix(vest, INK, 0.25) });
      dot(g, 28, 42.5, 1.35, '#f4c752');
      // High velvet collar + matching suit lapels with gold trim
      cut(g, path('M15 37 L18 29 L28 36 L38 29 L41 37 L36 41 L28 37 L20 41 Z', 15, 29, 26, 12), vest, { depth: 1 });
      cut(g, path('M20 36 L26 49 L22 50 L17 38 Z', 17, 36, 9, 14), lapel, { depth: 1, to: suitDark });
      cut(g, path('M36 36 L30 49 L34 50 L39 38 Z', 30, 36, 9, 14), lapel, { depth: 1, to: suitDark });
      line(g, 'M20.5 36.8 L25.5 48 M35.5 36.8 L30.5 48', PAL.brass, 0.85, 0.78);
      // Brass-rimmed hotel staff nameplate badge on right chest
      cut(g, round(32.5, 42, 8.5, 6.2, 1.6), '#f6ecda', { depth: 1.2, wash: 0.25 });
      line(g, 'M33 42.5 H40.5 V47.7 H33 Z', PAL.brass, 0.75, 0.9);
      dot(g, 35.4, 45.1, 1.35, PAL.brass);
      line(g, 'M37.4 44.5 H39.6 M37.4 46.1 H39.2', INK, 0.65, 0.75);
      // Pointed ears + coral-rose paper-cut head + widow's peak hair
      cut(g, path('M16 24 L9 20 L13 29 Z', 9, 20, 8, 9), skin, { depth: 1, to: skinDeep });
      cut(g, path('M40 24 L47 20 L43 29 Z', 39, 20, 8, 9), skin, { depth: 1, to: skinDeep });
      cut(g, path('M15 21 Q15 9 28 9 Q41 9 41 21 L39 29 Q36 36 28 38 Q20 36 17 29 Z', 15, 9, 26, 29), skin, { depth: 2.5, to: skinDeep, wash: 0.45 });
      cut(g, path('M14.5 23 Q14 7 28 7 Q42 7 41.5 23 L39 17 Q33 12 28 18 Q23 12 17 17 Z', 14, 7, 28, 16), '#2e2445', { depth: 1.5, to: '#1e1633' });
      // Rosy watercolor cheeks
      dot(g, 19.2, 28.2, 2.4, '#f09494', 0.45, 1.5);
      dot(g, 36.8, 28.2, 2.4, '#f09494', 0.45, 1.5);
      // Storybook building-standard eyes: warm-cream sclera + dark ink pupil + warm catchlight + angled sly lid
      for (const [ex, dir] of [[22, -1], [34, 1]]) {
        cut(g, oval(ex, 24, 2.8, 2.6), '#fff8ee', { depth: 0, rim: 0, wash: 0.1 });
        dot(g, ex + 0.4, 24.2, 1.55, INK);
        dot(g, ex - 0.35, 23.4, 0.65, RIM);
        cut(g, path(`M${ex - 3.2} ${21.0 - dir * 0.4} H${ex + 3.2} L${ex + 3.2} ${23.2 + dir * 0.45} L${ex - 3.2} ${23.2 - dir * 0.45} Z`, ex - 3.2, 20.4, 6.4, 3.6), skin, { depth: 0, rim: 0, wash: 0.12 });
        line(g, `M${ex - 3.0} ${23.2 - dir * 0.45} L${ex + 3.0} ${23.2 + dir * 0.45}`, INK, 1.0, 0.92);
      }
      line(g, 'M18 19.6 L25.4 22.0 M30.6 21.4 Q34 18.0 38.2 19.0', INK, 1.55);
      // Cheeky lopsided smirk + peeking ivory fang + neat goatee
      line(g, 'M22.5 31 Q29 33.4 34.5 28.6', INK, 1.55);
      cut(g, path('M31 31.0 L32.3 33.6 L33.5 29.8 Z', 31, 29.8, 3, 4), '#fffdf8', { depth: 0, rim: 0 });
      cut(g, path('M26 36 H30 L28 39.8 Z', 26, 36, 4, 4), '#2e2445', { depth: 0, rim: 0 });
      // The gilded crimson debt ledger he always carries
      cut(g, rect(8, 41, 12, 14, 66), '#8f2540', { depth: 2, to: '#5a1428' });
      line(g, 'M9.5 41.5 V54.5', PAL.brass, 1.0, 0.85);
      cut(g, rect(10.5, 43, 7.5, 10, 67), '#f4ead8', { depth: 0, rim: 0 });
      line(g, 'M12 46 h4.5 M12 48.5 h4.5 M12 51 h3', INK, 0.8, 0.72);
      cut(g, oval(20, 48, 2.8, 2.6), skin, { depth: 1, to: skinDeep });
    } else if (id === 'ghost_musicbox') { // Phase A: Musicbox Spirit (porcelain ballerina + wind-up key)
      const dress = ['#e6b6c2', '#a8c6dc', '#c9b8df'][v];
      const ribbon = ['#b54866', '#4c6d96', '#7d5aa8'][v];
      // Brass wind-up key on top
      line(g, 'M25 4 v10', PAL.brass, 2.2);
      cut(g, oval(20.5, 5, 4, 3.2), PAL.brass, { depth: 1 });
      cut(g, oval(29.5, 5, 4, 3.2), PAL.brass, { depth: 1 });
      dot(g, 20.5, 5, 1.5, '#362e54'); dot(g, 29.5, 5, 1.5, '#362e54');
      // Scalloped porcelain tutu dress
      cut(g, path('M14 31 Q25 22 36 31 Q38 44 43 54 Q34 51 30 57 Q25 51 20 57 Q16 51 7 54 Q12 44 14 31 Z', 7, 24, 36, 33), dress, { depth: 3, seed: 560 + v });
      cut(g, oval(25, 14, 7.5, 5.5), '#52405e', { depth: 2 });
      cut(g, oval(25, 24, 10.5, 10), '#f4ece8', { depth: 2, wash: 0.45 });
      cut(g, path('M14 23 Q15 12 25 12 Q35 12 36 23 Q31 18 25 19 Q19 18 14 23 Z', 14, 12, 22, 11), '#52405e', { depth: 1 });
      cut(g, path('M18 14 L25 17 L32 14 L31 19 L25 17.5 L19 19 Z', 18, 14, 14, 5), ribbon, { depth: 1 });
      dot(g, 25, 17, 1.4, PAL.brass);
      // Expressive face + floating brass music note
      for (const ex of [20.5, 29.5]) {
        cut(g, oval(ex, 24.5, 2.4, 2.4), RIM, { depth: 0, rim: 0 });
        dot(g, ex, 24.7, 1.35, INK);
      }
      line(g, 'M22 29.5 q3 2.2 6 0', PAL.plum, 1.4);
      dot(g, 17, 27.5, 2, '#e4889e', 0.5); dot(g, 33, 27.5, 2, '#e4889e', 0.5);
      dot(g, 43, 38, 2.4, PAL.brass); line(g, 'M45 38 v-9 l4 1.5', PAL.brass, 1.5);
    } else if (id === 'ghost_doll') { // Phase A: Antique Deadpan Doll (twin bows + porcelain crack)
      const gown = ['#8c3b4c', '#3c4368', '#527062'][v];
      const hair = ['#4a3136', '#282238', '#7d5a42'][v];
      cut(g, oval(11, 29, 5.5, 10, 0.16), hair, { depth: 2 });
      cut(g, oval(39, 29, 5.5, 10, -0.16), hair, { depth: 2 });
      cut(g, path('M14 31 Q25 24 36 31 L42 54 Q25 58 8 54 Z', 8, 26, 34, 32), gown, { depth: 3, seed: 575 + v });
      cut(g, path('M16 32 Q25 38 34 32 L32 38 Q25 41 18 38 Z', 16, 32, 18, 9), '#f4ead8', { depth: 1, wash: 0.35 });
      cut(g, oval(25, 23, 11, 10.5), '#f2e8df', { depth: 2, wash: 0.45 });
      cut(g, path('M13 22 Q13 10 25 10 Q37 10 37 22 L34 17 H16 Z', 13, 10, 24, 12), hair, { depth: 2 });
      // Twin crimson bows
      cut(g, oval(13, 14, 4.5, 3, -0.3), '#c94c66', { depth: 2 });
      cut(g, oval(37, 14, 4.5, 3, 0.3), '#c94c66', { depth: 2 });
      for (const ex of [20.5, 29.5]) {
        cut(g, oval(ex, 23.5, 2.5, 2.5), RIM, { depth: 0, rim: 0 });
        dot(g, ex, 23.5, 1.4, INK);
      }
      if (v === 1) {
        cut(g, oval(20.5, 23.5, 2.8, 2.8), '#332b4a', { depth: 0 });
        line(g, 'M19 22 l3 3 M22 22 l-3 3', RIM, 0.9);
      }
      line(g, 'M31 27 l2 2.5 l-1 2', '#5c4b66', 0.9, 0.78);
      line(g, 'M22.5 29 h5', INK, 1.2);
      dot(g, 17, 27, 1.9, '#d97088', 0.5); dot(g, 33, 27, 1.9, '#d97088', 0.5);
    } else if (id === 'ghost_mirror') { // Phase A: Mirror Reflection Spirit (ornate cracked mirror halo)
      const glass = ['#9db4d8', '#c6a8d6', '#94c4c4'][v];
      const cloak = ['#46507d', '#624878', '#3c666e'][v];
      // Ornate brass mirror frame halo behind head
      cut(g, oval(29, 26, 20, 22), PAL.brass, { depth: 3, seed: 590 + v });
      cut(g, oval(29, 26, 17, 19), '#2b3158', { depth: 0, rim: 0 });
      line(g, 'M16 17 l9 8 l-6 9 M41 15 l-6 9 l7 8', '#e6f4ff', 1, 0.55);
      // Spectral body & face
      cut(g, path('M17 36 Q29 28 41 36 L47 59 Q38 55 34 62 Q29 56 24 62 Q20 55 11 59 Z', 11, 30, 36, 32), cloak, { depth: 3 });
      cut(g, oval(29, 25, 10, 11.5), glass, { depth: 2, wash: 0.6 });
      cut(g, path('M19 24 Q19 12 29 12 Q39 12 39 24 Q34 18 29 19 Q24 18 19 24 Z', 19, 12, 20, 12), '#2d3156', { depth: 1 });
      for (const ex of [24.5, 33.5]) {
        cut(g, oval(ex, 25.5, 2.5, 2.2), '#fffdf8', { depth: 0, rim: 0 });
        dot(g, ex + 0.5, 25.6, 1.35, INK);
      }
      line(g, 'M25.5 31.5 q3.5 2 7 -0.8', PAL.plum, 1.5);
      // Floating glass shards
      cut(g, path('M6 44 l5 -6 l2 8 Z', 6, 38, 7, 8), '#dceeff', { depth: 1, wash: 0.25 });
      cut(g, path('M52 43 l-5 -6 l-2 8 Z', 45, 37, 7, 8), '#dceeff', { depth: 1, wash: 0.25 });
    } else if (id === 'ghost_cat') { // Nine-Lives Black Hotel Cat: pointed ears, curled tail, glowing eyes, brass bell collar
      const fur = ['#27233c', '#322c4a', '#2b2138'][v];
      const earIn = ['#64486d', '#585075', '#764968'][v];
      const collar = ['#9e324a', '#3d7e7a', '#7d4b88'][v];
      const eyeL = ['#ffe066', '#8cf2c2', '#ffe066'][v];
      const eyeR = ['#ffe066', '#8cf2c2', '#84e6d8'][v];
      // Curled ghostly S-tail rising on right
      cut(g, path('M32 39 Q44 37 44 26 Q44 17 37 17 Q33 17 34 21 Q38 21 38 26 Q38 33 30 34 Z', 30, 17, 15, 23), fur, { depth: 2, seed: 605 + v });
      // Floating wispy cat body
      cut(g, path('M13 31 Q13 24 23 24 Q33 24 33 31 Q35 42 37 47 Q31 44 28 49 Q23 44 18 49 Q15 44 9 47 Q11 41 13 31 Z', 9, 24, 28, 25), fur, { depth: 3, seed: 600 + v });
      if (v === 1) { // tuxedo cream chest bib & little white paws
        cut(g, path('M18 30 Q23 33 28 30 L26 40 Q23 42 20 40 Z', 18, 30, 10, 12), '#f0e8da', { depth: 1, wash: 0.3 });
      }
      // Little tucked paws
      cut(g, oval(18, 39, 3.2, 2.5), v === 1 ? '#f0e8da' : mix(fur, RIM, 0.14), { depth: 1, wash: 0.3 });
      cut(g, oval(28, 39, 3.2, 2.5), v === 1 ? '#f0e8da' : mix(fur, RIM, 0.14), { depth: 1, wash: 0.3 });
      // Velvet collar + brass bell
      cut(g, round(14.5, 26.5, 17, 4, 2), collar, { depth: 2 });
      if (v === 2) {
        cut(g, path('M17 29.5 L23 31.5 L29 29.5 L28 33.5 L23 32 L18 33.5 Z', 17, 29, 12, 5), collar, { depth: 1 });
      }
      cut(g, oval(23, 32, 3.1, 3.1), PAL.brass, { depth: 2 });
      dot(g, 23, 32.8, 0.9, INK);
      dot(g, 22, 31, 0.8, '#fff7dc');
      // Tall pointed cat ears
      cut(g, path('M13 15 L10 3 L20 10 Z', 10, 3, 10, 12), fur, { depth: 2 });
      cut(g, path('M33 15 L36 3 L26 10 Z', 26, 3, 10, 12), fur, { depth: 2 });
      cut(g, path('M13.5 13 L12 6.5 L18 10.5 Z', 12, 6, 6, 7), earIn, { depth: 0, rim: 0 });
      cut(g, path('M32.5 13 L34 6.5 L28 10.5 Z', 28, 6, 6, 7), earIn, { depth: 0, rim: 0 });
      // Sculpted cat head
      cut(g, oval(23, 18.5, 11, 9.2), fur, { depth: 3, seed: 610 + v });
      if (v === 2) { // silver-lilac crescent mark on forehead
        cut(g, path('M24.2 11.2 a2.7 2.7 0 1 0 1.8 4.6 a2.1 2.1 0 0 1 -1.8 -4.6 Z', 20, 11, 6, 5), '#e8dff4', { depth: 0, rim: 0 });
      }
      // Glowing eyes with subtle soft halo & slit pupils
      halo(g, 18.5, 18, 5, v === 1 ? '140,242,194' : '255,224,102', 0.42);
      halo(g, 27.5, 18, 5, v === 2 ? '132,230,216' : (v === 1 ? '140,242,194' : '255,224,102'), 0.42);
      cut(g, oval(18.5, 18, 3.1, 2.7), eyeL, { depth: 0, rim: 0, wash: 0.15 });
      cut(g, oval(27.5, 18, 3.1, 2.7), eyeR, { depth: 0, rim: 0, wash: 0.15 });
      cut(g, oval(18.5, 18, 1.0, 2.2), INK, { depth: 0, rim: 0 });
      cut(g, oval(27.5, 18, 1.0, 2.2), INK, { depth: 0, rim: 0 });
      dot(g, 17.5, 17.1, 0.75, '#fffdf8'); dot(g, 26.5, 17.1, 0.75, '#fffdf8');
      // Nose, cat :3 mouth, crisp whiskers
      dot(g, 23, 21, 1.3, '#d9889e');
      line(g, 'M20.2 22.8 q1.4 1.6 2.8 0 q1.4 1.6 2.8 0', RIM, 1.1, 0.85);
      line(g, 'M14 19.5 L7 18 M14 21.5 L7 22 M32 19.5 L39 18 M32 21.5 L39 22', RIM, 0.85, 0.65);
    } else if (id === 'ghost_bellboy') { // Headless Bellboy: wine-red brass uniform holding his own head on a serving tray
      const coat = ['#8c2e44', '#692c4e', '#7e2d3b'][v];
      const capCol = ['#752438', '#54213e', '#6b2232'][v];
      const trayCol = v === 1 ? PAL.brass : '#d6dfe8';
      const hair = ['#2f2948', '#5a587a', '#4c3846'][v];
      // Ghostly mist curling out of the empty collar!
      cut(g, path('M15 24 Q14 16 19 15 Q17 10 21 9 Q23 14 25 18 Q24 23 23 25 Z', 14, 9, 12, 16), '#d8eee8', { depth: 1, wash: 0.45, rim: 0.5 });
      // Tailored bellboy uniform body (positioned slightly left so tray+head shines on right)
      cut(g, path('M10 27 Q19 22 28 27 L31 54 Q25 51 22 57 Q18 52 14 58 Q11 52 7 55 Z', 7, 23, 24, 35), coat, { depth: 3, seed: 620 + v });
      // Standing collar + brass epaulettes
      cut(g, round(13.5, 22, 11, 5.5, 2), v === 2 ? '#3e7a76' : mix(coat, INK, 0.2), { depth: 2 });
      line(g, 'M14 24.5 H24', PAL.brass, 1.2);
      cut(g, round(8.5, 26, 5.5, 3, 1.2), PAL.brass, { depth: 1 });
      cut(g, round(24, 26, 5.5, 3, 1.2), PAL.brass, { depth: 1 });
      if (v === 1) line(g, 'M12 29 Q19 35 26 29', PAL.brass, 1.3);
      // Double-breasted brass buttons & waist belt
      for (const by of [32, 37, 42]) { dot(g, 16, by, 1.2, PAL.brass); dot(g, 22, by, 1.2, PAL.brass); }
      line(g, 'M10.5 45.5 H27.5', PAL.brass, 1.5);
      // Left arm tucked politely + Right arm holding up the serving tray
      line(g, 'M10 31 Q6 38 9 43', coat, 3.8);
      line(g, 'M27 32 Q33 38 38 35', coat, 3.8);
      if (v === 2) cut(g, path('M29 34 h5 l1 9 l-5 1 Z', 29, 34, 6, 10), '#f4ead8', { depth: 1, wash: 0.3 });
      cut(g, oval(39, 35.5, 3, 2.4), '#f4ead8', { depth: 2, wash: 0.25 }); // white gloved hand
      // Serving tray
      cut(g, oval(40, 32.5, 13, 3.8), trayCol, { depth: 3, seed: 625 + v });
      line(g, 'M30 32.5 Q40 35 50 32.5', RIM, 1, 0.7);
      // His own smiling head perched proudly on the tray!
      cut(g, oval(40, 22.5, 9.2, 9.2), '#e8ede8', { depth: 3, wash: 0.55, seed: 628 + v });
      cut(g, path('M31 21 Q31 12 40 12 Q49 12 49 21 Q44 17 40 18 Q36 17 31 21 Z', 31, 12, 18, 9), hair, { depth: 1 });
      // Classic tilted pillbox bellboy cap
      if (!bare) {
        cut(g, path('M33.5 13 L35 6.5 Q40 5 45 6.5 L46.5 13 Z', 33, 5, 14, 8), capCol, { depth: 2 });
        line(g, 'M34 12.2 H46', PAL.brass, 1.6);
        dot(g, 40, 9.5, v === 2 ? 1.5 : 1.1, PAL.brass);
      }
      // Polite 5-star eyes & cheerful smile
      for (const ex of [36.5, 43.5]) {
        cut(g, oval(ex, 22.5, 2.2, 2.1), RIM, { depth: 0, rim: 0 });
        dot(g, ex, 22.6, 1.2, INK);
      }
      if (v === 1) line(g, 'M36.5 26.5 q3.5 -2 7 0', hair, 1.8);
      line(g, 'M37.5 27.8 q2.5 2 5 0', PAL.plum, 1.3);
      dot(g, 33.8, 25.2, 1.7, '#d9788e', 0.45); dot(g, 46.2, 25.2, 1.7, '#d9788e', 0.45);
    } else if (id === 'ghost_maid') { // Invisible Auntie Maid: floating cap + spectacles + ruffled apron + broom/duster
      const dress = ['#3a3c5c', '#4d3654', '#344f52'][v];
      const apron = ['#f4ece0', '#f2e6d4', '#eef2ec'][v];
      const ribbon = ['#6b4a70', '#8c3b54', '#4e786c'][v];
      // Floating diagonal broom (v0, v2) or fluffy feather duster (v1) on the right
      if (v === 1) {
        line(g, 'M39 54 L46 21', '#7a5146', 2.4);
        cut(g, oval(46, 18, 6.2, 7.5, 0.25), '#6fa8a2', { depth: 2, seed: 641 });
        cut(g, oval(44, 15, 4.2, 5, -0.2), '#f4ead8', { depth: 1, wash: 0.3 });
        line(g, 'M42 23 l6 1', PAL.brass, 1.4);
      } else {
        line(g, 'M46 13 L41 44', '#7a5146', 2.4);
        cut(g, path('M37 44 H45 L49 58 Q41 60 34 57 Z', 34, 44, 15, 16), '#c99c58', { depth: 2, seed: 640 + v });
        line(g, 'M37 47 H46', v === 2 ? '#b84558' : '#7a5146', 1.8);
        line(g, 'M38 49 l-1 7 M41 49 v8 M44 49 l1 7', '#8c6230', 0.9, 0.65);
      }
      // Floating ruffled maid dress & empty dark collar opening
      cut(g, path('M12 31 Q23 26 34 31 L38 56 Q31 53 27 59 Q23 53 19 59 Q15 53 8 56 Z', 8, 27, 30, 32), dress, { depth: 3, seed: 635 + v });
      // Empty collar cavity so you see she's invisible inside!
      cut(g, oval(23, 29.5, 6.5, 2.8), '#181a30', { depth: 0, rim: 0 });
      cut(g, path('M14 30 Q18 35 23 32 Q28 35 32 30 L30 34 Q23 37 16 34 Z', 14, 30, 18, 7), apron, { depth: 1, wash: 0.3 });
      // Crisp white ruffled apron bib & skirt
      cut(g, path('M16 33 H30 L33 54 Q23 58 13 54 Z', 13, 33, 20, 25), apron, { depth: 2, wash: 0.35, seed: 638 + v });
      line(g, 'M15 41 H31', ribbon, 1.6);
      cut(g, path('M19 40 L23 42 L27 40 L26 44 L23 42.5 L20 44 Z', 19, 40, 8, 4), ribbon, { depth: 1 });
      if (v === 2) { // brass housekeeper key ring on apron waist
        line(g, 'M29 44 a2.4 2.4 0 1 1 -.1 0 M30 47 v4', PAL.brass, 1.2);
      }
      // Floating lace sleeve cuffs (left on hip, right gripping broom/duster)
      cut(g, oval(9, 41, 3.2, 2.6, 0.3), apron, { depth: 2, wash: 0.3 });
      cut(g, oval(41.5, 36, 3.2, 2.6, -0.3), apron, { depth: 2, wash: 0.3 });
      // Floating spectacles + expressive stern brows hovering in empty head space!
      line(g, 'M15.5 16.5 l5 1.4 M30.5 16.5 l-5 1.4', '#6d628a', 1.25);
      line(g, 'M14.5 21 a3.5 3.5 0 1 1 7 0 a3.5 3.5 0 1 1 -7 0 M24.5 21 a3.5 3.5 0 1 1 7 0 a3.5 3.5 0 1 1 -7 0 M21.5 21 h3', PAL.brass, 1.35);
      dot(g, 18, 21, 1.1, '#ffe699', 0.9); dot(g, 28, 21, 1.1, '#ffe699', 0.9);
      // Floating frilly Victorian maid cap hovering above!
      if (!bare) {
        cut(g, path('M11 13 Q13 5 18 8 Q23 3 28 8 Q33 5 35 13 Q23 10.5 11 13 Z', 11, 3, 24, 10), apron, { depth: 3, wash: 0.35, seed: 645 + v });
        line(g, 'M13.5 12 Q23 10 32.5 12', ribbon, 1.4);
      }
    } else { // trainee: 3 distinct bedsheet looks
      const sheet = [PAL.ghost, '#e8e4f6', '#e2f4ec'][v];
      cut(g, path('M9 26 Q9 6 23 6 Q37 6 37 26 Q38 38 43 46 Q36 43 33 49 Q28 43 23 49 Q18 43 13 49 Q10 43 3 46 Q9 38 9 26 Z', 3, 6, 40, 43), sheet, { depth: 3, wash: 0.7, seed: 500 + v });
      if (v === 1) { // sleepy striped nightcap + tiny brass lantern
        if (!bare) {
          cut(g, path('M11 13 Q18 1 35 6 Q39 11 36 16 Q24 11 11 13 Z', 11, 2, 27, 14), '#7a5aa8', { depth: 2 });
          line(g, 'M16 9 q6 -2 12 0 M19 6 q6 -1 11 1', RIM, 1.2, 0.7);
          cut(g, oval(37, 15, 3, 3), '#f4ead8', { depth: 1, wash: 0.3 });
        }
        cut(g, round(35, 30, 6, 7, 2), '#f3c75a', { depth: 1, wash: 0.3 });
        halo(g, 38, 33.5, 6, '255,214,140', 0.5);
      } else if (v === 2 && !bare) { // cute coral bow + round spectacles
        cut(g, path('M13 6 L19 9.5 L25 6 L24 12 L19 9.8 L14 12 Z', 13, 6, 12, 6), '#c2546c', { depth: 1 });
        dot(g, 19, 9.5, 1.5, PAL.brass);
      }
      // Expressive Trainee Ghost face (brows + big bright glossy eyes + cute O-mouth)
      line(g, 'M13.5 16.5 q3.5 -2 6.5 -0.4 M32.5 16.5 q-3.5 -2 -6.5 -0.4', '#6d628a', 1.2);
      for (const ex of [17, 29]) {
        cut(g, oval(ex, 21.5, 3.1, 3.6), INK, { depth: 0, rim: 0 });
        dot(g, ex - 0.8, 20.1, 1.1, RIM);
        dot(g, ex + 1, 22.8, 0.55, RIM);
      }
      if (v === 2) line(g, 'M12.8 21 a4.2 4.2 0 1 1 8.4 0 a4.2 4.2 0 1 1 -8.4 0 M24.8 21 a4.2 4.2 0 1 1 8.4 0 a4.2 4.2 0 1 1 -8.4 0 M21.2 21 h3.6', PAL.brass, 1.1);
      cut(g, oval(23, 31, 3, 3.8), INK, { depth: 0, rim: 0 });
      dot(g, 12.5, 28, 2.4, '#e08a9c', 0.5); dot(g, 33.5, 28, 2.4, '#e08a9c', 0.5);
      const patch = ['#d9b98a', '#8ab8b0', '#d88ca4'][v];
      cut(g, rect(27, 37, 7, 7, 4 + v), patch, { depth: 1 });
      line(g, 'M26 39 h2 M33 42 h2 M30 36 v2 M31 43 v2', INK, 0.7, 0.6);
    }
  });
}

// ---------------- front of the box ----------------
export const FRAME = { x: -40, y: -30, w: 470, h: 660 };
export function frame() {
  return bake('frame', FRAME.w, FRAME.h, (g) => {
    g.translate(-FRAME.x, -FRAME.y);
    const side = (dir, inset, color, seed, depth) => {
      const edge = dir < 0 ? FRAME.x : FRAME.x + FRAME.w, base = dir < 0 ? 0 : 390;
      const r = rng(seed), p = new Path2D();
      p.moveTo(edge, FRAME.y);
      p.lineTo(base - dir * (inset + 14), FRAME.y);
      let y = FRAME.y;
      while (y < FRAME.y + FRAME.h) {
        const step = 52 + r() * 46;
        const bulge = inset - 3 + r() * 8;
        p.bezierCurveTo(base - dir * (bulge + 7), y + step * 0.2, base - dir * (bulge - 6), y + step * 0.75, base - dir * inset * (0.55 + r() * 0.5), y + step);
        y += step;
      }
      p.lineTo(edge, y); p.closePath();
      cut(g, { path: p, box: [dir < 0 ? FRAME.x : 390 - inset - 16, FRAME.y, 40 + inset + 16, FRAME.h] }, color, { depth, seed });
    };
    side(-1, 10, '#6d6aa6', 3, 7); side(1, 10, '#6d6aa6', 9, 7);
    side(-1, 3, '#b7b4d8', 5, 5); side(1, 3, '#b7b4d8', 12, 5);
    // foreground garden: grass tufts, tombstones, a lantern
    const tomb = (x, y, w, h) => {
      cut(g, path(`M${x} ${y + h} V${y + w / 2} a${w / 2} ${w / 2} 0 0 1 ${w} 0 V${y + h} Z`, x, y, w, h), '#a7a2bd', { depth: 4 });
      line(g, `M${x + w / 2} ${y + 6} v11 M${x + w / 2 - 4} ${y + 10} h8`, INK, 1.4, 0.55);
    };
    tomb(14, 566, 24, 34); tomb(346, 572, 20, 28);
    cut(g, round(316, 571, 13, 17, 3), '#f3b95f', { depth: 3 });
    line(g, 'M319 571 q3.5 -8 7 0 M316 588 h13', INK, 1.6);
    const tuft = (x, y, k, color) => cut(g, path(`M${x} ${y} q${3 * k} ${-13 * k} ${6 * k} ${-2 * k} q${3 * k} ${-19 * k} ${7 * k} ${-1 * k} q${5 * k} ${-12 * k} ${8 * k} ${3 * k} Z`, x, y - 18 * k, 22 * k, 20 * k), color, { depth: 3 });
    const grass = (y, color, seed) => {
      const r = rng(seed);
      cut(g, cutPoly([[FRAME.x, y], [60, y + 6], [150, y - 2], [250, y + 5], [340, y - 3], [430, y + 2], [430, 640], [FRAME.x, 640]], seed, 1.5, 10), color, { depth: 5 });
      for (let x = -30; x < 420; x += 26 + r() * 30) tuft(x, y + 4, 0.55 + r() * 0.45, color);
    };
    grass(596, '#41507a', 23);
    grass(610, '#2f3562', 29);
  });
}

export const slip = () => bake('slip', 18, 12, (g) => {
  cut(g, rect(2, 2, 13, 8, 2), '#9cc48a', { depth: 1, wash: 0.5 });
  dot(g, 8.5, 6, 2, '#f4e8d0');
});
export const mote = () => bake('mote', 10, 10, (g) => halo(g, 5, 5, 5, '255,236,196', 0.9));
export const puff = () => bake('puff', 14, 14, (g) => cut(g, star(7, 7, 6, 0.45), '#d6fff0', { depth: 0, wash: 0.3, rim: 0 }));

// ---------------- pictures reused by the HTML HUD ----------------
const urls = new Map();
function url(key, w, h, draw) {
  if (!urls.has(key)) { const [c, g] = canvas(w, h); draw(g); urls.set(key, c.toDataURL()); }
  return urls.get(key);
}
export const ghostUrl = (id, variant = 0) => ghost(id, variant).canvas.toDataURL();
export const roomUrl = (variant, luxury) => room(variant, luxury).canvas.toDataURL();
// parchment used as CSS background so the HUD shares the same paper as the scene
export const paperUrl = (color) => url(`paper-${color}`, 256, 256, (g) => {
  cut(g, { path: new Path2D('M-20 -20H276V276H-20Z'), box: [0, 0, 256, 256] }, color, { depth: 0, rim: 0, wash: 0.45, grain: 0.7, to: color, seed: 5 });
});
