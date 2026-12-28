// Modular Per-Room Furniture Artwork (6 slots x 6 pieces = 36 handcrafted Watercolor Shadow-Box Paper-Cut assets).
// Renders crisp 82x82 @2x room composites for PixiJS v8 (scene.js LRU cache) & Showroom preview,
// plus zoomed 56x56 @2x collectible item thumbnails for the Showroom horizontal tray.
// Zero runtime filters; each modular piece is lazily cached on a lightweight offscreen canvas.
import { Texture, ImageSource } from '../../vendor/pixi.min.mjs';
import { S, INK, RIM, canvas, cut, line, dot, halo, rect, round, oval, path, cutPoly, mix } from './paint.js';
import { PAL, ROOM } from './pieces.js';
import { themeOverlay } from './themes.js';

export const ROOM_FURN_SLOTS = Object.freeze(['wall', 'window', 'decor', 'side', 'bed', 'lamp']);

export const DEFAULT_ROOM_DECOR = Object.freeze({
  wall: 'rwall_wood',
  bed: 'rbed_futon',
  lamp: 'rlamp_bulb',
  window: 'rwin_blinds',
  side: 'rside_stool',
  decor: 'rdecor_frame',
});

// Bounding crop boxes (logical px inside 82x82) for crisp zoomed 56x56 thumbnails
const SLOT_THUMB_CROP = Object.freeze({
  wall:   { x: 0,  y: 0,  w: 82, h: 82 },
  window: { x: 2,  y: 5,  w: 38, h: 38 },
  decor:  { x: 50, y: 14, w: 30, h: 30 },
  side:   { x: 46, y: 39, w: 35, h: 35 },
  bed:    { x: 2,  y: 33, w: 46, h: 46 },
  lamp:   { x: 25, y: 0,  w: 38, h: 32 },
});

const ITEM_THUMB_CROP = Object.freeze({
  rdecor_persian: { x: 8,  y: 58, w: 66, h: 24 },
  rdecor_fur:     { x: 8,  y: 56, w: 66, h: 25 },
  rbed_futon:     { x: 3,  y: 50, w: 44, h: 29 },
  rbed_canopy:    { x: 2,  y: 31, w: 46, h: 46 },
  rwin_grand:     { x: 2,  y: 6,  w: 39, h: 39 },
  rwin_moon:      { x: 2,  y: 6,  w: 38, h: 38 },
});

const pieceCanvasCache = new Map();
const roomUrlCache = new Map();
const thumbUrlCache = new Map();
const MAX_URL_CACHE = 40;

// ---- 1. WALL & FLOOR (6 items) ----
function drawWall(g, id, variant = 0) {
  const floorY = 66;
  if (id === 'rwall_stripe') {
    const base = ['#b69996', '#8ea69a', '#bfa17c', '#9890b6'][variant % 4];
    cut(g, rect(0, 0, 82, floorY + 2, 101, 0.2), base, { depth: 0, rim: 0 });
    for (let x = 5; x < 82; x += 10) {
      line(g, `M${x} 2 V${floorY}`, RIM, 3.2, 0.22);
      line(g, `M${x + 5} 2 V${floorY}`, INK, 0.6, 0.12);
    }
    cut(g, rect(0, 0, 82, 4.5, 102, 0.2), PAL.trim, { depth: 1, rim: 0.5, wash: 0.35 });
    cut(g, rect(0, 56, 82, 11, 103, 0.2), '#664a52', { depth: 1, rim: 0.35 });
    line(g, 'M0 56.5 H82', PAL.trim, 1.2, 0.75);
    cut(g, rect(-2, floorY, 86, 18, 104, 0.2), '#7d5650', { depth: 2.5, to: '#5a3a3a' });
    for (let x = 8; x < 82; x += 14) line(g, `M${x} ${floorY + 1} l-4 15`, INK, 0.85, 0.3);
    return;
  }

  if (id === 'rwall_wine') {
    cut(g, rect(0, 0, 82, floorY + 2, 111, 0.2), '#762842', { depth: 0, rim: 0, to: '#48172b' });
    for (let x = 7; x < 82; x += 12) {
      line(g, `M${x} 4 V52`, '#9b3a58', 3.4, 0.24);
      line(g, `M${x + 6} 4 V52`, PAL.brass, 0.6, 0.22);
    }
    cut(g, rect(0, 0, 82, 4.5, 112, 0.2), PAL.brass, { depth: 1, rim: 0.55, wash: 0.4 });
    cut(g, rect(0, 51, 82, 16, 113, 0.2), '#3d2030', { depth: 1.5, rim: 0.35 });
    line(g, 'M0 51.5 H82', PAL.brass, 1.4, 0.82);
    for (let px = 6; px < 76; px += 18) line(g, `M${px} 54.5 h12 v8 h-12 Z`, PAL.brass, 0.65, 0.32);
    cut(g, rect(-2, floorY, 86, 18, 114, 0.2), '#5e353a', { depth: 2.5, to: '#3a1e26' });
    for (let x = 10; x < 82; x += 14) line(g, `M${x} ${floorY + 1} l-4 15`, INK, 0.9, 0.34);
    return;
  }

  if (id === 'rwall_gothic') {
    cut(g, rect(0, 0, 82, floorY + 2, 121, 0.2), '#4e4866', { depth: 0, rim: 0, to: '#322e48' });
    // Ashlar stone blocks with hand-cut mortar lines
    for (let row = 0; row < 6; row++) {
      const y = 3 + row * 10.5;
      line(g, `M0 ${y} H82`, '#242038', 0.9, 0.42);
      const off = (row % 2) * 9;
      for (let x = off; x < 82; x += 18) {
        line(g, `M${x} ${y} v10.5`, '#242038', 0.85, 0.38);
        if ((row + x) % 3 === 0) cut(g, rect(x + 1, y + 1, 16, 8.5, 122 + row * 7 + x, 0.25), '#5c5578', { depth: 0, rim: 0.25, wash: 0.5 });
      }
    }
    // Subtle gothic pointed blind-arch cornice
    line(g, 'M0 5 H82', '#7a7294', 1.4, 0.55);
    cut(g, rect(-2, floorY, 86, 18, 128, 0.2), '#3e3a54', { depth: 2.5, to: '#26233a' });
    for (let x = 6; x < 82; x += 16) line(g, `M${x} ${floorY + 1} l-5 15`, '#1d1a30', 1.0, 0.45);
    line(g, 'M0 73 H82', '#1d1a30', 0.8, 0.35);
    return;
  }

  if (id === 'rwall_vintage') {
    cut(g, rect(0, 0, 82, floorY + 2, 131, 0.2), '#a7b5a1', { depth: 0, rim: 0, to: '#7f907c' });
    // Delicate watercolor botanical vines & blush petals
    for (let x = 11; x < 80; x += 18) {
      line(g, `M${x} 6 Q${x - 4} 20 ${x} 34 Q${x + 4} 44 ${x} 52`, '#657d67', 1.0, 0.48);
      for (let y = 12; y < 50; y += 16) {
        dot(g, x + 2.5, y, 2.2, '#e8b6b8', 0.72);
        dot(g, x - 2.2, y + 7, 1.8, '#f6e7c8', 0.72);
        dot(g, x + 2.5, y, 0.8, '#d9a94a', 0.85);
      }
    }
    cut(g, rect(0, 0, 82, 4.5, 132, 0.2), '#efe2c6', { depth: 1, rim: 0.6, wash: 0.35 });
    cut(g, rect(0, 52, 82, 15, 133, 0.2), '#d9cbb0', { depth: 1, rim: 0.45 });
    line(g, 'M0 52.5 H82', '#f7efe0', 1.3, 0.85);
    cut(g, rect(-2, floorY, 86, 18, 134, 0.2), '#916c55', { depth: 2.5, to: '#6b4c3d' });
    for (let x = 9; x < 82; x += 14) line(g, `M${x} ${floorY + 1} l-3.5 15`, INK, 0.75, 0.25);
    return;
  }

  if (id === 'rwall_gold') {
    cut(g, rect(0, 0, 82, floorY + 2, 141, 0.2), '#c89e5a', { depth: 0, rim: 0, to: '#8c6434' });
    // Opulent Victorian gilded damask frames & crown frieze
    for (let px = 6; px < 74; px += 24) {
      cut(g, round(px, 9, 20, 38, 3), '#d6af6a', { depth: 0, rim: 0.45, wash: 0.5 });
      line(g, `M${px + 2} 11 h16 v34 h-16 Z`, '#fff0c2', 0.9, 0.65);
      dot(g, px + 10, 28, 3.2, '#f5d78e', 0.4);
    }
    cut(g, rect(0, 0, 82, 5, 142, 0.2), '#e8be62', { depth: 1.5, rim: 0.7 });
    cut(g, rect(0, 51, 82, 16, 143, 0.2), '#5c2d3c', { depth: 1.5, rim: 0.4 });
    line(g, 'M0 51.5 H82', '#f4cf74', 1.6, 0.9);
    cut(g, rect(-2, floorY, 86, 18, 144, 0.2), '#69343e', { depth: 2.5, to: '#401c26' });
    for (let x = 8; x < 82; x += 13) line(g, `M${x} ${floorY + 1} l-4 15`, '#f0c46c', 0.6, 0.25);
    return;
  }

  // Starter: rwall_wood (warm aged hotel timber planks)
  const plankTone = ['#8a6a64', '#7e6a6e', '#8e7464', '#786678'][variant % 4];
  cut(g, rect(0, 0, 82, floorY + 2, 151, 0.2), plankTone, { depth: 0, rim: 0, to: mix(plankTone, '#2d2138', 0.28) });
  for (let x = 11; x < 82; x += 13) {
    line(g, `M${x} 2 V62`, '#2c1e2e', 0.9, 0.34);
    line(g, `M${x + 1.2} 2 V62`, RIM, 0.55, 0.14);
  }
  cut(g, rect(0, 61, 82, 6, 152, 0.2), '#593b42', { depth: 0, rim: 0.28 });
  cut(g, rect(-2, floorY, 86, 18, 153, 0.2), '#755056', { depth: 2.5, to: '#543840' });
  line(g, `M0 ${floorY + 0.8} H82`, RIM, 0.85, 0.35);
  for (let x = 10; x < 82; x += 15) line(g, `M${x} ${floorY + 1.5} l-4 14`, INK, 0.85, 0.32);
}

// ---- 2. WINDOW & CURTAINS (6 items, upper-left x=6..36, y=9..42) ----
function drawWindow(g, id) {
  if (id === 'rwin_blinds') {
    cut(g, rect(9, 12, 23, 27, 201, 0.25), '#252d5c', { depth: 0, rim: 0, to: '#4b4578' });
    // Faint peeking silhouette behind slats
    dot(g, 24, 24, 3.8, '#171934', 0.6);
    // Wooden horizontal blind slats
    for (let y = 14; y <= 36; y += 3.6) {
      cut(g, rect(9.5, y, 22, 2.3, 202 + y, 0.15), '#9e7458', { depth: 0.7, rim: 0.35, wash: 0.35 });
    }
    line(g, 'M14 12 V38 M27 12 V38', '#4d3228', 0.9, 0.65);
    line(g, 'M9 12 H32 V39 H9 Z', '#6b473d', 2.0);
    cut(g, rect(7, 38.5, 27, 3.5, 209, 0.2), '#7a5146', { depth: 1.5 });
    return;
  }

  if (id === 'rwin_arch') {
    const wx = 9, arch = `M${wx} 40 V22 Q${wx} 10 ${wx + 11.5} 10 Q${wx + 23} 10 ${wx + 23} 22 V40 Z`;
    cut(g, path(arch, wx, 10, 23, 30), '#242d5e', { depth: 0, rim: 0, to: '#625288' });
    dot(g, wx + 15.5, 18.5, 3.8, '#f6dfa4');
    dot(g, wx + 13.8, 17.4, 3.1, '#3b4074');
    dot(g, wx + 6, 25, 0.9, RIM); dot(g, wx + 18, 31, 0.75, RIM);
    line(g, arch, PAL.trim, 2.5);
    line(g, `M${wx + 11.5} 10 V40 M${wx} 26.5 h23`, PAL.trim, 1.2);
    cut(g, rect(wx - 3, 39, 29, 4, 211), PAL.trim, { depth: 2 });
    return;
  }

  if (id === 'rwin_velvet') {
    const wx = 10, arch = `M${wx} 40 V22 Q${wx} 11 ${wx + 10.5} 11 Q${wx + 21} 11 ${wx + 21} 22 V40 Z`;
    cut(g, path(arch, wx, 11, 21, 29), '#232c5c', { depth: 0, rim: 0, to: '#5a4d84' });
    dot(g, wx + 14, 19, 3.4, '#f6dfa4');
    line(g, arch, PAL.brass, 2.0);
    line(g, `M${wx + 10.5} 11 V40 M${wx} 26 h21`, PAL.brass, 1.1);
    cut(g, rect(wx - 2.5, 39, 26, 3.6, 221), PAL.brass, { depth: 1.5 });
    // Lush draped burgundy velvet curtains + brass tie-backs
    for (const [cx, k] of [[wx - 3.5, 1], [wx + 24.5, -1]]) {
      cut(g, path(`M${cx} 9 q${8.5 * k} 3 ${7 * k} 13 q${-1.5 * k} 10 ${-4.5 * k} 21 l${-5 * k} -1 Z`, Math.min(cx, cx + 8.5 * k), 9, 9.5, 34), '#8c2844', { depth: 2.5, to: '#531428' });
      line(g, `M${cx + 0.8 * k} 26 q${3.2 * k} 1.6 ${5.4 * k} 0`, '#f3c75a', 1.5);
    }
    line(g, `M${wx - 5.5} 9 H${wx + 26.5}`, PAL.brass, 1.8);
    dot(g, wx - 5.5, 9, 1.8, '#f3c75a'); dot(g, wx + 26.5, 9, 1.8, '#f3c75a');
    return;
  }

  if (id === 'rwin_stained') {
    const wx = 9;
    const lancet = `M${wx} 40 V22 Q${wx} 13 ${wx + 11.5} 8 Q${wx + 23} 13 ${wx + 23} 22 V40 Z`;
    halo(g, wx + 11.5, 25, 18, '182,148,255', 0.25);
    cut(g, path(lancet, wx, 8, 23, 32), '#33295c', { depth: 0, rim: 0 });
    // Jewel-toned watercolor stained glass panes
    cut(g, rect(wx + 2, 22, 9, 16, 231, 0.15), '#a83c66', { depth: 0, rim: 0, wash: 0.7 });
    cut(g, rect(wx + 12, 22, 9, 16, 232, 0.15), '#3c8c88', { depth: 0, rim: 0, wash: 0.7 });
    cut(g, oval(wx + 11.5, 17, 5.5, 5.5), '#e8b34e', { depth: 0, rim: 0, wash: 0.6 });
    dot(g, wx + 11.5, 17, 2.4, '#fff2c2', 0.9);
    // Dark lead came muntins
    line(g, `M${wx + 11.5} 9 V40 M${wx + 1} 23 H${wx + 22} M${wx + 1} 31 H${wx + 22}`, INK, 1.25);
    line(g, lancet, '#3a304d', 2.4);
    cut(g, rect(wx - 2.5, 39, 28, 3.8, 235), '#68607a', { depth: 2 });
    return;
  }

  if (id === 'rwin_grand') {
    cut(g, rect(6, 11, 30, 29, 241, 0.2), '#1f2854', { depth: 0, rim: 0, to: '#5a4e86' });
    // Distant moonlit Victorian skyline silhouette
    cut(g, path('M6 40 V31 H11 V26 H16 V33 H20 V24 L23 20 L26 24 V32 H31 V28 H36 V40 Z', 6, 20, 30, 20), '#171936', { depth: 0, rim: 0, wash: 0.2 });
    dot(g, 13, 17, 3.4, '#f6dfa4');
    dot(g, 28, 16, 0.9, RIM); dot(g, 32, 21, 0.75, RIM);
    dot(g, 13, 30, 0.9, '#ffd278'); dot(g, 23, 28, 0.9, '#ffd278'); dot(g, 29, 34, 0.9, '#ffd278');
    // Grand cream-gold double sash frame
    line(g, 'M6 11 H36 V40 H6 Z', PAL.trim, 2.4);
    line(g, 'M16 11 V40 M26 11 V40 M6 25 H36', PAL.trim, 1.15);
    cut(g, rect(4, 39, 34, 3.8, 244), PAL.brass, { depth: 2 });
    return;
  }

  // rwin_moon: Grand circular full-moon rose window
  const cx = 20.5, cy = 24.5;
  halo(g, cx, cy, 19, '255,232,168', 0.32);
  cut(g, oval(cx, cy, 14.5, 14.5), PAL.brass, { depth: 2.5, to: '#946322' });
  cut(g, oval(cx, cy, 12, 12), '#1e2754', { depth: 0, rim: 0, to: '#4e4880' });
  // Luminous full moon filling upper half
  cut(g, oval(cx, cy - 1, 7.2, 7.2), '#f8e3a8', { depth: 0, rim: 0, to: '#dfbb72' });
  dot(g, cx - 2.2, cy - 2.5, 1.6, '#d4ad64', 0.55);
  dot(g, cx + 2.4, cy + 1, 1.9, '#d4ad64', 0.45);
  // Delicate brass celestial tracery
  line(g, `M${cx} ${cy - 12} V${cy + 12} M${cx - 12} ${cy} H${cx + 12}`, PAL.brass, 1.0, 0.8);
  line(g, `M${cx - 8.5} ${cy - 8.5} L${cx + 8.5} ${cy + 8.5} M${cx + 8.5} ${cy - 8.5} L${cx - 8.5} ${cy + 8.5}`, PAL.brass, 0.7, 0.55);
  line(g, `M${cx - 3.4} ${cy} a3.4 3.4 0 1 0 6.8 0 a3.4 3.4 0 1 0 -6.8 0`, PAL.brass, 1.0);
}

// ---- 3. DECOR & RUGS (6 items, upper-right wall x=55..77, y=17..42 OR floor rug y=68..80) ----
function drawDecor(g, id) {
  if (id === 'rdecor_persian') {
    // Rich woven Persian carpet on floor + small brass accent plaque on wall
    cut(g, round(10, 69, 62, 10.5, 2), '#8f2942', { depth: 1.5, to: '#5e182c', seed: 311 });
    cut(g, round(14, 70.8, 54, 7, 1.5), '#3b6d6c', { depth: 0, rim: 0, wash: 0.5 });
    line(g, 'M13 70.5 H69 V78 H13 Z', '#e8be62', 0.9, 0.85);
    for (const dx of [26, 41, 56]) {
      cut(g, cutPoly([[dx, 71.5], [dx + 4.5, 74.2], [dx, 77], [dx - 4.5, 74.2]], dx, 0.1), '#e8be62', { depth: 0, rim: 0, wash: 0.35 });
    }
    // Fringes
    for (let fy = 70; fy <= 78.5; fy += 2.1) {
      line(g, `M7.5 ${fy} h2.5 M72 ${fy} h2.5`, '#efe0c2', 0.9, 0.85);
    }
    return;
  }

  if (id === 'rdecor_mirror') {
    // Ornate oval Baroque wall mirror on upper-right wall
    cut(g, oval(66, 30, 9.2, 12.2), PAL.brass, { depth: 2.5, to: '#946220', seed: 321 });
    cut(g, oval(66, 30, 6.8, 9.5), '#559690', { depth: 0, rim: 0, to: '#23424e' });
    line(g, 'M61.5 26 L69.5 21 M61 33 L70.5 27', '#dff7f0', 1.6, 0.65);
    // Faint slow-lagging reflection silhouette
    dot(g, 66.5, 29.5, 2.5, '#e8faf5', 0.3, 3.4);
    cut(g, oval(66, 17.5, 3, 2), '#f3c75a', { depth: 1, wash: 0.3 });
    return;
  }

  if (id === 'rdecor_clock') {
    // Antique grandfather-style hanging wall pendulum clock
    cut(g, round(60, 17, 13, 25, 4), '#5e3838', { depth: 2.5, to: '#3b1f26', seed: 331 });
    cut(g, oval(66.5, 23.5, 5.2, 5.2), '#f6ebd2', { depth: 0.8, wash: 0.3 });
    line(g, 'M66.5 23.5 V19.8 M66.5 23.5 L68.6 22', INK, 1.0);
    dot(g, 66.5, 23.5, 0.9, PAL.plum);
    // Glass pendulum window + swinging brass disc
    cut(g, rect(63, 30.5, 7, 9.5, 332, 0.15), '#251a2e', { depth: 0, rim: 0 });
    line(g, 'M66.5 30.5 L68 37.5', PAL.brass, 0.9);
    dot(g, 68, 37.5, 1.8, '#f3c75a');
    line(g, 'M60 17 H73', PAL.brass, 1.2);
    return;
  }

  if (id === 'rdecor_fur') {
    // Plush cream faux-fur floor rug + twin warm brass floor candlesticks
    cut(g, path('M14 75 Q18 68 30 70 Q41 67 52 70 Q64 68 68 75 Q63 80 48 79 Q41 81 34 79 Q19 80 14 75 Z', 14, 67, 54, 14), '#f4ead8', { depth: 1.5, to: '#d8c7ab', seed: 341 });
    line(g, 'M22 73 q6 -1.5 12 0 M48 74 q6 -1.5 11 0', RIM, 1.1, 0.7);
    // Warm twin wall-mounted brass candlesticks above
    for (const cx of [61, 71]) {
      line(g, `M${cx} 36 V29`, PAL.brass, 1.5);
      cut(g, rect(cx - 1.5, 25, 3, 5, cx), '#f7ecd6', { depth: 1, wash: 0.3 });
      halo(g, cx, 23, 7, '255,204,120', 0.55);
      dot(g, cx, 23, 1.4, '#ffce70', 1, 2.2);
    }
    return;
  }

  if (id === 'rdecor_portrait') {
    // Cursed ancestral portrait with glowing amber eyes + velvet wall tassel
    cut(g, rect(56.5, 18, 19, 23.5, 351, 0.25), PAL.brass, { depth: 2.8, to: '#916020' });
    cut(g, rect(59, 20.5, 14, 18.5, 352, 0.2), '#2b1e3d', { depth: 0, rim: 0, to: '#56294a' });
    // Noble Victorian silhouette inside portrait
    cut(g, path('M61 39 Q66 32 71 39 Z', 61, 32, 10, 7), '#1d162c', { depth: 0, rim: 0 });
    dot(g, 66, 28, 3.6, '#d9c6b4', 0.9);
    // Glowing cursed amber eyes!
    halo(g, 64.7, 27.8, 3.2, '255,198,84', 0.65);
    halo(g, 67.3, 27.8, 3.2, '255,198,84', 0.65);
    dot(g, 64.7, 27.8, 0.9, '#ffe27a');
    dot(g, 67.3, 27.8, 0.9, '#ffe27a');
    cut(g, oval(66, 17.5, 3.4, 2), '#8c2844', { depth: 1 });
    return;
  }

  // Starter: rdecor_frame (crooked vintage picture frame)
  g.save();
  g.translate(66, 28);
  g.rotate(-0.14);
  cut(g, rect(-8, -7, 16, 14, 301, 0.2), '#7a5244', { depth: 2 });
  cut(g, rect(-6, -5, 12, 10, 302, 0.15), '#3c436b', { depth: 0, rim: 0, to: '#726596' });
  dot(g, 2.5, -2, 1.8, '#f6dfa4');
  cut(g, path('M-6 5 L-1 0 L2 3 L4 1 L6 5 Z', -6, 0, 12, 5), '#29294a', { depth: 0, rim: 0 });
  g.restore();
  line(g, 'M63 21 L66 17 L69 20', INK, 0.7, 0.55);
  dot(g, 66, 17, 1.1, PAL.brass);
}

// ---- 4. SIDE FURNITURE (6 items, lower-right x=48..79, y=41..71) ----
function drawSide(g, id) {
  if (id === 'rside_bookshelf') {
    cut(g, rect(53, 42, 24, 28, 411, 0.25), '#613c38', { depth: 2.5, to: '#3d2226' });
    cut(g, rect(55, 44.5, 20, 23.5, 412, 0.15), '#291c33', { depth: 0, rim: 0 });
    const bookCols = ['#9c334c', '#3f7c78', '#d49d44', '#6b5294', '#b05a42', '#4c6d99'];
    for (let row = 0; row < 3; row++) {
      const sy = 51.5 + row * 7.8;
      cut(g, rect(54.5, sy, 21, 1.8, 413 + row, 0.1), '#7a5146', { depth: 0.6, rim: 0.3 });
      let bx = 56;
      for (let k = 0; k < 5 && bx < 73; k++) {
        const bw = 2.6 + ((k + row) % 2) * 0.8;
        const bh = 5 + ((k * 3 + row) % 2) * 1.2;
        cut(g, rect(bx, sy - bh, bw, bh, 416 + row * 6 + k, 0.1), bookCols[(k + row * 2) % bookCols.length], { depth: 0.4, rim: 0.3, wash: 0.4 });
        bx += bw + 0.7;
      }
    }
    cut(g, rect(51.5, 40.5, 27, 2.8, 419, 0.2), '#7a5146', { depth: 1.2 });
    return;
  }

  if (id === 'rside_vanity') {
    // Tabletop oval mirror
    cut(g, oval(65, 49.5, 5.8, 7.2), PAL.brass, { depth: 2, to: '#946220' });
    cut(g, oval(65, 49.5, 4.2, 5.5), '#75b5ae', { depth: 0, rim: 0, to: '#355c66' });
    line(g, 'M62.5 48 L67 45.5', '#e4faf4', 1.2, 0.75);
    // Vanity desk & legs
    cut(g, rect(52, 56, 26, 6.5, 421, 0.2), '#8b5e54', { depth: 2, to: '#5e3a38' });
    line(g, 'M54 62.5 V70 M76 62.5 V70', '#5e3a38', 2.2);
    dot(g, 58, 59.2, 1.0, PAL.brass); dot(g, 72, 59.2, 1.0, PAL.brass);
    // Perfume bottle + cushioned stool
    cut(g, oval(56, 54.3, 1.8, 2.2), '#e890b0', { depth: 0.8, wash: 0.4 });
    cut(g, round(60, 63.5, 10, 4.5, 2), '#b8506c', { depth: 1.5 });
    line(g, 'M61.5 68 V70.5 M68.5 68 V70.5', PAL.brass, 1.4);
    return;
  }

  if (id === 'rside_sofa') {
    // Plush tufted velvet loveseat with brass studs
    cut(g, round(50, 50, 29, 13, 5), '#8c2c4a', { depth: 2.5, to: '#59182f', seed: 431 });
    for (const bx of [57, 64.5, 72]) dot(g, bx, 55, 1.0, '#4a1226', 0.7);
    // Rolled armrests
    cut(g, oval(51, 59, 3.6, 5.5), '#9e3656', { depth: 2 });
    cut(g, oval(78, 59, 3.6, 5.5), '#9e3656', { depth: 2 });
    // Seat cushion + golden throw pillow
    cut(g, round(52.5, 59.5, 24, 7.5, 3), '#a63c5a', { depth: 1.8, to: '#73233b' });
    cut(g, round(68, 54.5, 7, 6.5, 2), '#f2cf7e', { depth: 1.5, wash: 0.45 });
    line(g, 'M53 67 V70.5 M76 67 V70.5', PAL.brass, 2.0);
    return;
  }

  if (id === 'rside_tub') {
    // Luxurious clawfoot porcelain bathtub with pastel bubbles!
    // Brass shower faucet on right
    line(g, 'M76 56 V47 Q76 44 73 44', PAL.brass, 1.8);
    dot(g, 72.5, 44.5, 1.5, PAL.brass);
    // Bubbles peeking above rim
    for (const [bx, by, br] of [[55, 53.5, 3.2], [60, 52.5, 3.8], [65.5, 53.2, 3.4], [70, 54, 2.8]]) {
      cut(g, oval(bx, by, br, br * 0.85), '#f5f2fa', { depth: 0.8, wash: 0.25, rim: 0.9 });
    }
    // Curved porcelain tub body
    cut(g, path('M48.5 55 H79.5 Q78 68.5 72 68.5 H56 Q50 68.5 48.5 55 Z', 48.5, 55, 31, 13.5), '#f6efe4', { depth: 2.5, to: '#d4c9bd', seed: 441 });
    line(g, 'M48 55 H80', PAL.brass, 1.8);
    // Brass claw feet
    line(g, 'M55 68.5 L53.5 71 M73 68.5 L74.5 71', PAL.brass, 2.2);
    return;
  }

  if (id === 'rside_curio') {
    // Tall occult curio display cabinet with glowing potions & crystal ball
    cut(g, round(52.5, 41, 25, 29, 3), '#3d2744', { depth: 2.8, to: '#221429', seed: 451 });
    cut(g, rect(55, 44, 20, 23, 452, 0.15), '#1e1733', { depth: 0, rim: 0 });
    line(g, 'M55 52 H75 M55 60 H75', PAL.brass, 1.1);
    // Top shelf: glowing emerald & violet potion flasks
    halo(g, 60, 48.5, 5, '118,240,192', 0.45);
    cut(g, oval(60, 49, 2.5, 2.8), '#5fd4a8', { depth: 0.8, wash: 0.35 });
    cut(g, oval(69, 49.2, 2.3, 2.5), '#b572e0', { depth: 0.8, wash: 0.35 });
    // Middle shelf: glowing crystal ball on brass stand
    halo(g, 65, 56.2, 6, '156,220,255', 0.55);
    cut(g, oval(65, 56, 3.2, 3.2), '#bce8ff', { depth: 1, wash: 0.3 });
    cut(g, rect(62.5, 58.8, 5, 1.4, 455), PAL.brass, { depth: 0.5 });
    // Bottom shelf: tiny vintage skull & scroll
    cut(g, oval(60.5, 64, 2.6, 2.6), '#efe4d0', { depth: 0.8, wash: 0.3 });
    dot(g, 59.6, 64, 0.65, INK); dot(g, 61.4, 64, 0.65, INK);
    cut(g, rect(66, 63, 7, 3.5, 456), '#d9be8a', { depth: 0.8 });
    line(g, 'M54 42 H76 V69 H54 Z', PAL.brass, 1.0, 0.65);
    return;
  }

  // Starter: rside_stool (tiny wooden bedside stool with water glass & flashlight)
  cut(g, rect(55, 57, 13, 3.2, 401, 0.2), '#8a5f4d', { depth: 1.5 });
  line(g, 'M57 60 V70 M66 60 V70 M57 65 H66', '#694438', 1.8);
  // Glass of water
  cut(g, rect(57.5, 53.5, 3.2, 3.6, 402, 0.1), '#9ed0db', { depth: 0.8, wash: 0.3 });
  // Little brass flashlight
  cut(g, rect(62, 55.2, 4.8, 1.8, 403, 0.1), PAL.brass, { depth: 0.6 });
}

// ---- 5. BED (6 items, lower-left x=4..48, y=34..76) ----
function drawBed(g, id) {
  if (id === 'rbed_wood') {
    // Sturdy carved teak bed with cream duvet
    cut(g, round(6, 48, 8, 26, 2), '#7a4d3f', { depth: 2.5, to: '#52302a' });
    cut(g, round(41, 58, 5, 16, 1.5), '#7a4d3f', { depth: 2 });
    cut(g, rect(8, 63, 35, 9, 511, 0.2), '#694136', { depth: 2 });
    cut(g, round(10, 57, 32, 10, 3), '#f3e7cf', { depth: 1.5 });
    cut(g, round(10.5, 53.5, 10, 5.5, 2.5), '#fff6e8', { depth: 1.2 });
    cut(g, round(19, 57, 23, 11.5, 3), '#4f827c', { depth: 1.8, to: '#345a58' });
    line(g, 'M20 62 H41', '#f3e7cf', 0.9, 0.45);
    return;
  }

  if (id === 'rbed_iron') {
    // Classic dark wrought-iron scrolled headboard + plum-gold quilt
    line(g, 'M7.5 74 V44 M15 62 V46 M43.5 74 V56 M7.5 46 Q11 42 15 46', '#2b243b', 2.2);
    line(g, 'M8 52 Q11.5 48 15 52 M8 57 Q11.5 53 15 57', '#2b243b', 1.2);
    dot(g, 7.5, 43.5, 2.0, PAL.brass); dot(g, 43.5, 55.5, 1.8, PAL.brass);
    cut(g, round(9, 57, 34, 11, 3), '#efe4d0', { depth: 1.8 });
    cut(g, round(10, 53.5, 10, 5.5, 2.5), '#f8f0e2', { depth: 1.2 });
    cut(g, round(18.5, 57, 24.5, 12, 3), '#6e3866', { depth: 2, to: '#461f44' });
    line(g, 'M20 60 H42 M20 65 H42', PAL.brass, 0.85, 0.55);
    return;
  }

  if (id === 'rbed_canopy') {
    // Grand 4-poster canopy bed with wine velvet curtains
    line(g, 'M6.5 75 V34 M44.5 75 V34 M5 34 H46', PAL.brass, 2.2);
    dot(g, 6.5, 33, 2.0, '#f3c75a'); dot(g, 44.5, 33, 2.0, '#f3c75a');
    // Top scalloped canopy valance
    cut(g, path('M5 34 H46 V41 Q36 45 25.5 39.5 Q15 45 5 41 Z', 5, 34, 41, 11), '#8c2b46', { depth: 2.5, to: '#57162b' });
    line(g, 'M6 40 Q15 44 25.5 39 Q36 44 45 40', '#f3c75a', 1.0, 0.85);
    // Side sheer curtains tied to posts
    cut(g, path('M6.5 40 Q12 50 7.5 64 H5.5 V40 Z', 5.5, 40, 7, 24), '#b84b68', { depth: 1, wash: 0.45 });
    cut(g, path('M44.5 40 Q39 50 43.5 64 H45.5 V40 Z', 39, 40, 6.5, 24), '#b84b68', { depth: 1, wash: 0.45 });
    // Mattress & royal quilt
    cut(g, round(8, 56.5, 35, 12.5, 3), '#f6ebd6', { depth: 2 });
    cut(g, round(9.5, 52.5, 10.5, 6, 2.5), '#fff8ee', { depth: 1.2 });
    cut(g, round(18, 56.5, 25, 13, 3), '#942e48', { depth: 2, to: '#61192d' });
    line(g, 'M19.5 60.5 H41.5', '#f3c75a', 1.1, 0.8);
    return;
  }

  if (id === 'rbed_princess') {
    // Sumptuous rose-cream princess bed with scalloped headboard & cloud pillows
    cut(g, path('M6 74 V46 Q10 40 15 44 Q19 42 19 48 V74 Z', 6, 40, 13, 34), '#d88aa4', { depth: 2.5, to: '#a35672' });
    line(g, 'M7.5 46 Q10.5 41.5 14.5 44.5', '#f3c75a', 1.2);
    // Fluffy lace bed skirt
    cut(g, round(8, 63, 37, 11, 2), '#f8e6ea', { depth: 2, to: '#dfc0ca' });
    line(g, 'M9 71 Q14 74 19 71 Q24 74 29 71 Q34 74 39 71 Q42 73 45 71', RIM, 1.3, 0.9);
    // Cloud pillows
    cut(g, oval(14, 55, 5.5, 4.2), '#fff8f4', { depth: 1.5, wash: 0.25 });
    cut(g, oval(18.5, 56.5, 4.8, 3.6), '#f5d2df', { depth: 1.2, wash: 0.3 });
    // Satin rose quilt
    cut(g, round(18, 56.5, 26.5, 12, 4), '#e089a4', { depth: 2, to: '#b35c7a' });
    line(g, 'M20 60 H42 M20 64.5 H42', '#fff4e6', 0.9, 0.6);
    return;
  }

  if (id === 'rbed_coffin') {
    // Luxury Gothic velvet-lined coffin bed!
    // Propped dark mahogany hexagonal coffin lid behind
    cut(g, cutPoly([[6, 62], [8, 43], [14, 39], [20, 43], [20, 62]], 551, 0.2), '#3b1f2e', { depth: 2.5, to: '#21101b' });
    line(g, 'M10 44 L14 41.5 L18 44 V58', PAL.brass, 1.0, 0.8);
    // Horizontal hexagonal coffin base
    cut(g, cutPoly([[6, 66], [10, 56], [38, 56], [46, 62], [44, 73], [9, 73]], 552, 0.2), '#462234', { depth: 3, to: '#26101e' });
    line(g, 'M10.5 57 H37.5 L44.5 62.5', PAL.brass, 1.3, 0.85);
    // Deep crimson tufted satin interior & pillow
    cut(g, cutPoly([[10, 62], [13, 57.5], [37, 57.5], [42, 62], [38, 66.5], [12, 66.5]], 553, 0.15), '#9e213e', { depth: 1, to: '#661127' });
    cut(g, oval(15.5, 58.5, 4.5, 3.2), '#c93856', { depth: 1.2 });
    // Tiny golden gothic cross motif on side panel
    line(g, 'M26 67 V71.5 M24 69 H28', '#f3c75a', 1.1);
    return;
  }

  // Starter: rbed_futon (simple folded cotton floor futon)
  cut(g, round(6, 64, 37, 9.5, 4), '#d8cbb6', { depth: 1.8, to: '#b8a68e' });
  cut(g, oval(12.5, 63.5, 5.2, 2.8), '#f5ecdc', { depth: 1.2, wash: 0.3 });
  cut(g, round(17, 63.5, 25.5, 10, 3.5), '#8c6b78', { depth: 1.5, to: '#654858' });
  line(g, 'M22 64.5 V72.5 M30 64.5 V72.5 M38 64.5 V72.5', '#f5ecdc', 0.75, 0.32);
}

// ---- 6. CEILING LAMP (6 items, top-center x=28..58, y=0..26) ----
function drawLamp(g, id) {
  if (id === 'rlamp_fabric') {
    line(g, 'M44 0 V10', INK, 1.1);
    halo(g, 44, 19, 17, '255,216,144', 0.48);
    cut(g, path('M35.5 18.5 Q37 9.5 44 9.5 Q51 9.5 52.5 18.5 Z', 35.5, 9.5, 17, 9), '#ebd6ae', { depth: 2, to: '#c9ad7c' });
    line(g, 'M36 18 H52', PAL.brass, 1.2, 0.8);
    dot(g, 44, 19.5, 2.4, '#fff2c2');
    return;
  }

  if (id === 'rlamp_candelabra') {
    line(g, 'M44 0 V9', '#2b243b', 1.4);
    line(g, 'M34 15 Q44 21 54 15 M44 9 V18', '#2b243b', 1.8);
    for (const [cx, cy] of [[34, 12], [44, 10], [54, 12]]) {
      cut(g, rect(cx - 1.3, cy, 2.6, 4.2, cx), '#f6ebd6', { depth: 0.8, wash: 0.3 });
      halo(g, cx, cy - 1.5, 7.5, '255,190,104', 0.52);
      dot(g, cx, cy - 1.5, 1.4, '#ffce70', 1, 2.2);
    }
    return;
  }

  if (id === 'rlamp_crystal') {
    line(g, 'M44 0 V7', PAL.brass, 1.4);
    halo(g, 44, 16, 20, '235,244,255', 0.45);
    line(g, 'M33 13 Q44 19 55 13 M37 18 Q44 23 51 18', PAL.brass, 1.5);
    // Sparkling crystal teardrop prisms
    for (const [px, py] of [[34, 15.5], [39, 17.5], [44, 19], [49, 17.5], [54, 15.5], [44, 11.5]]) {
      cut(g, cutPoly([[px, py - 2.4], [px + 1.8, py + 0.5], [px, py + 3], [px - 1.8, py + 0.5]], px, 0.1), '#e4f4ff', { depth: 0.8, wash: 0.25, rim: 0.95 });
    }
    dot(g, 44, 13.5, 2.4, '#ffffff', 0.92);
    return;
  }

  if (id === 'rlamp_spirit') {
    line(g, 'M44 0 V8', '#2f2848', 1.3);
    halo(g, 44, 16.5, 21, '114,226,255', 0.52);
    // Ornate octagonal occult lantern cage
    cut(g, cutPoly([[40, 8], [48, 8], [50.5, 14], [48.5, 21], [39.5, 21], [37.5, 14]], 641, 0.2), '#3b2e5a', { depth: 2 });
    cut(g, oval(44, 15, 4.2, 5.2), '#66d9e8', { depth: 0, rim: 0, to: '#2d6896' });
    // Floating spectral cyan flame inside
    dot(g, 44, 15.2, 2.2, '#e2ffff', 0.95, 3.3);
    line(g, 'M40 8 H48 M39.5 21 H48.5 M44 21 V24', PAL.brass, 1.2);
    return;
  }

  if (id === 'rlamp_sunburst') {
    line(g, 'M44 0 V8', PAL.brass, 1.6);
    halo(g, 44, 14.5, 23, '255,214,112', 0.56);
    // Golden radiating sunburst rays
    for (let i = 0; i < 12; i++) {
      const a = (i * Math.PI * 2) / 12;
      const r1 = 4.5, r2 = i % 2 === 0 ? 11.5 : 8.2;
      line(g, `M${44 + Math.cos(a) * r1} ${14.5 + Math.sin(a) * r1} L${44 + Math.cos(a) * r2} ${14.5 + Math.sin(a) * r2}`, '#f3c75a', i % 2 === 0 ? 1.5 : 1.0);
    }
    cut(g, oval(44, 14.5, 5.2, 5.2), '#f5cb62', { depth: 2, to: '#b87c24' });
    dot(g, 44, 14.5, 2.6, '#fff8d6', 0.95);
    return;
  }

  // Starter: rlamp_bulb (crooked cord bare Edison bulb)
  line(g, 'M44 0 Q45.5 7 43.5 13.5', INK, 1.0);
  halo(g, 43.5, 16.5, 12, '255,204,132', 0.38);
  cut(g, oval(43.5, 16, 2.5, 3.0), '#ffe4a4', { depth: 0.8, wash: 0.2 });
  dot(g, 43.5, 15.8, 1.1, '#fffaf0', 0.9);
}

function drawSlotPiece(g, slot, id, variant = 0) {
  if (slot === 'wall') return drawWall(g, id, variant);
  if (slot === 'window') return drawWindow(g, id);
  if (slot === 'decor') return drawDecor(g, id);
  if (slot === 'side') return drawSide(g, id);
  if (slot === 'bed') return drawBed(g, id);
  if (slot === 'lamp') return drawLamp(g, id);
}

function getPieceCanvas(slot, id, variant = 0) {
  const key = slot === 'wall' ? `${id}:v${variant % 4}` : id;
  let c = pieceCanvasCache.get(key);
  if (!c) {
    const [cv, g] = canvas(ROOM.w, ROOM.h);
    drawSlotPiece(g, slot, id, variant);
    pieceCanvasCache.set(key, (c = cv));
  }
  return c;
}

function drawInnerShadowBox(g) {
  const top = g.createLinearGradient(0, 0, 0, 15);
  top.addColorStop(0, 'rgba(22,27,51,.46)');
  top.addColorStop(1, 'rgba(22,27,51,0)');
  g.fillStyle = top;
  g.fillRect(0, 0, ROOM.w, 15);

  const left = g.createLinearGradient(0, 0, 9, 0);
  left.addColorStop(0, 'rgba(22,27,51,.36)');
  left.addColorStop(1, 'rgba(22,27,51,0)');
  g.fillStyle = left;
  g.fillRect(0, 0, 9, ROOM.h);
}

function normalizeDecor(decor) {
  return {
    wall: decor?.wall || DEFAULT_ROOM_DECOR.wall,
    window: decor?.window || DEFAULT_ROOM_DECOR.window,
    decor: decor?.decor || DEFAULT_ROOM_DECOR.decor,
    side: decor?.side || DEFAULT_ROOM_DECOR.side,
    bed: decor?.bed || DEFAULT_ROOM_DECOR.bed,
    lamp: decor?.lamp || DEFAULT_ROOM_DECOR.lamp,
  };
}

function stampRoomCanvas(decor, variant = 0, themeId = 'classic') {
  const d = normalizeDecor(decor);
  const [c, g] = canvas(ROOM.w, ROOM.h);
  for (const slot of ROOM_FURN_SLOTS) {
    const piece = getPieceCanvas(slot, d[slot], variant);
    g.drawImage(piece, 0, 0, ROOM.w, ROOM.h);
  }
  drawInnerShadowBox(g);
  if (themeId && themeId !== 'classic') {
    const ov = themeOverlay(themeId);
    if (ov) g.drawImage(ov.canvas, 0, 0, ROOM.w, ROOM.h);
  }
  return c;
}

// PixiJS entry { canvas, texture } for scene.js (scene.js owns LRU eviction & texture.destroy(true)).
export function composeRoom(decor, variant = 0) {
  const c = stampRoomCanvas(decor, variant, 'classic');
  const texture = new Texture({ source: new ImageSource({ resource: c, resolution: S }) });
  return { canvas: c, texture };
}

// Event-Driven LRU data-URL for Showroom 180x180 preview frame.
export function composeRoomUrl(decor, themeId = 'classic', variant = 0) {
  const d = normalizeDecor(decor);
  const key = `${variant % 4}|${themeId}|${d.wall}|${d.window}|${d.decor}|${d.side}|${d.bed}|${d.lamp}`;
  if (roomUrlCache.has(key)) {
    const hit = roomUrlCache.get(key);
    roomUrlCache.delete(key);
    roomUrlCache.set(key, hit);
    return hit;
  }
  const url = stampRoomCanvas(d, variant, themeId).toDataURL();
  roomUrlCache.set(key, url);
  while (roomUrlCache.size > MAX_URL_CACHE) {
    roomUrlCache.delete(roomUrlCache.keys().next().value);
  }
  return url;
}

function slotOfItemId(itemId) {
  if (!itemId || typeof itemId !== 'string') return 'wall';
  if (itemId.startsWith('rwall_')) return 'wall';
  if (itemId.startsWith('rwin_')) return 'window';
  if (itemId.startsWith('rdecor_')) return 'decor';
  if (itemId.startsWith('rside_')) return 'side';
  if (itemId.startsWith('rbed_')) return 'bed';
  if (itemId.startsWith('rlamp_')) return 'lamp';
  return 'wall';
}

// Zoomed 56x56 @2x collectible paper-cut thumbnail for Showroom item cards (.sr-item-thumb).
export function roomFurnitureThumbUrl(itemId) {
  if (thumbUrlCache.has(itemId)) return thumbUrlCache.get(itemId);
  const slot = slotOfItemId(itemId);
  const crop = ITEM_THUMB_CROP[itemId] ?? SLOT_THUMB_CROP[slot] ?? SLOT_THUMB_CROP.wall;
  const [c, g] = canvas(56, 56);

  // Soft watercolor studio card backdrop so every piece pops crisply
  if (slot !== 'wall') {
    const bg = g.createRadialGradient(28, 26, 4, 28, 28, 34);
    bg.addColorStop(0, '#463868');
    bg.addColorStop(1, '#251d3c');
    g.fillStyle = bg;
    g.fillRect(0, 0, 56, 56);
    halo(g, 28, 28, 24, '255,226,174', 0.16);
  }

  const piece = getPieceCanvas(slot, itemId, 0);
  const pad = slot === 'wall' ? 0 : 4;
  const avail = 56 - pad * 2;
  const scale = Math.min(avail / crop.w, avail / crop.h);
  const dw = crop.w * scale;
  const dh = crop.h * scale;
  const dx = (56 - dw) / 2;
  const dy = (56 - dh) / 2;

  g.drawImage(
    piece,
    crop.x * S, crop.y * S, crop.w * S, crop.h * S,
    dx, dy, dw, dh
  );

  // Subtle warm paper-cut inner rim
  line(g, 'M1.5 1.5 H54.5 V54.5 H1.5 Z', RIM, 1.0, 0.25);

  const url = c.toDataURL();
  thumbUrlCache.set(itemId, url);
  return url;
}
