// Ending Epilogue — Pop-Up Shadow-Box Storybook (3 endings x 3 paper-cut layers)
// Logical size 360x260 -> baked at S=2 (720x520 px max per layer) via src/art/paint.js.
// Lazy-baked per ending on demand; call clearEpilogueBookCache() after epilogue closes to free VRAM.
// Zero runtime GPU filters (pure Canvas 2D pre-baked shadows).
// All characters strictly reuse the game's real portrait renderers (manager.js, counter-portraits.js, devil.js).
import { INK, RIM, bake, cut, line, dot, halo, rng, rect, round, oval, path, cutPoly } from './paint.js';
import { PAL } from './pieces.js';
import { devilPortrait } from './devil.js';
import { managerPortrait, DEFAULT_MANAGER, normalizeManagerSpec, managerSpecKey } from './manager.js';
import { ghostPortrait } from './counter-portraits.js';

export const EPILOGUE_SCENE_SIZE = Object.freeze({ w: 360, h: 260 });
export const EPILOGUE_SCENE_KEYS = Object.freeze([
  'epilogue_partners',
  'epilogue_tycoon',
  'epilogue_hell_manager',
]);

const { w: W, h: H } = EPILOGUE_SCENE_SIZE;
const THAI_FONT = '"IBM Plex Sans Thai Looped", "Sarabun", "Leelawadee UI", sans-serif';

let cacheGen = 0;
const sceneCache = new Map();
const ownedEntries = [];

function bakeLayer(cacheId, layerName, draw, w = W, h = H) {
  const key = `epilogue-g${cacheGen}-${cacheId}-${layerName}`;
  const entry = bake(key, w, h, draw);
  ownedEntries.push(entry);
  return entry.canvas.toDataURL('image/png');
}

function drawPortraitOnCanvas(g, entry, x, y, w, h, { flipX = false } = {}) {
  if (!entry?.canvas) return;
  g.save();
  if (flipX) {
    g.translate(x + w, y);
    g.scale(-1, 1);
    g.drawImage(entry.canvas, 0, 0, entry.canvas.width, entry.canvas.height, 0, 0, w, h);
  } else {
    g.drawImage(entry.canvas, 0, 0, entry.canvas.width, entry.canvas.height, x, y, w, h);
  }
  g.restore();
}

function drawShadowBoxFrame(g, { pillarColor = '#22183a', rimAlpha = 0.5, bottomH = 10, seed = 901 } = {}) {
  cut(g, rect(-4, -2, 16, H + 4, seed, 0.35), pillarColor, { depth: 5, rim: rimAlpha });
  cut(g, rect(W - 12, -2, 16, H + 4, seed + 1, 0.35), pillarColor, { depth: 5, rim: rimAlpha });
  cut(g, rect(-4, -2, W + 8, 11, seed + 2, 0.25), pillarColor, { depth: 4, rim: rimAlpha * 0.8 });
  cut(g, rect(-4, H - bottomH, W + 8, bottomH + 4, seed + 3, 0.25), pillarColor, { depth: 4, rim: rimAlpha });
  line(g, `M12 ${H - bottomH} H${W - 12}`, RIM, 0.9, 0.45);
}

function drawMotes(g, seed, count = 14, color = '#ffe8b5', haloRgb = '255,226,162') {
  const r = rng(seed);
  for (let i = 0; i < count; i++) {
    const x = 22 + r() * (W - 44);
    const y = 20 + r() * (H - 48);
    const rad = 1.1 + r() * 2.0;
    halo(g, x, y, rad * 3.2, haloRgb, 0.26);
    dot(g, x, y, rad, color, 0.72 + r() * 0.25);
  }
}

function drawMiniWaxSeal(g, cx, cy, r = 10, seed = 950) {
  const pts = [];
  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI * 2) / 12;
    const rad = i % 2 ? r : r * 0.88;
    pts.push([cx + Math.cos(a) * rad, cy + Math.sin(a) * rad]);
  }
  cut(g, cutPoly(pts, seed, 0.35, 6), '#b52845', { depth: 2.2, rim: 0.75, to: '#6f142a' });
  cut(g, oval(cx, cy, r * 0.62, r * 0.62), '#961e38', { depth: 0.8, rim: 0.55 });
  dot(g, cx, cy, r * 0.24, '#f6d179', 0.95);
}

// =========================================================================
// SCENE 1: epilogue_partners — Fireplace Toast + On-Model Ghost Crew
// =========================================================================
function drawPartnersBack(g) {
  // Warm twilight-wine parlor wallpaper
  const gr = g.createLinearGradient(0, 0, 0, H);
  gr.addColorStop(0, '#3a223d');
  gr.addColorStop(0.58, '#54304a');
  gr.addColorStop(1, '#2a1a32');
  g.fillStyle = gr;
  g.fillRect(0, 0, W, H);

  // Subtle vertical paper wallpaper stripes
  g.save();
  g.fillStyle = 'rgba(255,232,196,0.05)';
  for (let x = 14; x < W - 14; x += 22) g.fillRect(x, 0, 9, H);
  g.restore();

  // Arched night window on upper left
  cut(g, path('M22 126 V58 Q22 32 50 32 Q78 32 78 58 V126 Z', 22, 32, 56, 94), '#26244f', { depth: 3, to: '#181838', seed: 601 });
  halo(g, 60, 54, 20, '255,234,178', 0.42);
  cut(g, oval(60, 54, 8.5, 8.5), '#f7dfa4', { depth: 1, wash: 0.3 });
  line(g, 'M50 34 V124 M24 82 H76', '#4f3348', 2.0, 0.9);
  cut(g, round(18, 122, 64, 8, 3), '#633c4c', { depth: 2, to: '#422634' });

  // Cozy brick fireplace centered behind the toast
  halo(g, 180, 142, 102, '255,186,98', 0.42);
  cut(g, rect(116, 86, 128, 130, 604, 0.45), '#6a3e4d', { depth: 4, to: '#472736' });
  cut(g, round(108, 78, 144, 13, 4), '#7e4d49', { depth: 3.5, to: '#543033', seed: 605 });
  // Fireplace hearth cavity
  cut(g, path('M138 210 V142 Q138 118 180 118 Q222 118 222 142 V210 Z', 138, 118, 84, 92), '#241422', { depth: 0, rim: 0 });
  // Paper-cut layered warm fire flames
  cut(g, path('M154 204 Q158 164 172 152 Q178 168 184 142 Q198 160 206 204 Z', 154, 142, 52, 62), '#e86f3a', { depth: 2, to: '#b83c2a', seed: 606 });
  cut(g, path('M164 204 Q170 174 180 162 Q190 176 196 204 Z', 164, 162, 32, 42), '#ffd26a', { depth: 1, to: '#f29a38', seed: 607 });
  cut(g, oval(180, 196, 11, 7.5), '#fff2c4', { depth: 0, rim: 0 });

  // Framed "Branch 2" hotel blueprint above fireplace
  cut(g, round(144, 24, 72, 46, 4), '#3d587c', { depth: 3, to: '#283c5c', seed: 608 });
  line(g, 'M150 30 H210 V64 H150 Z', '#d4e9ff', 1.1, 0.7);
  line(g, 'M160 58 V41 L180 33 L200 41 V58 Z', '#fff8ee', 1.3, 0.85);
  line(g, 'M173 58 V48 H187 V58', '#ffd980', 1.2, 0.85);

  // Subtle decorative wall sconce on upper right to balance the window
  halo(g, 310, 68, 30, '255,204,132', 0.36);
  cut(g, round(305, 72, 10, 14, 2), PAL.brass, { depth: 1.5, to: '#9e6b22' });
  cut(g, path('M310 54 Q317 64 310 72 Q303 64 310 54 Z', 303, 54, 14, 18), '#ffd574', { depth: 1, to: '#e87c3c' });
}

function drawPartnersMid(g) {
  // Festive overhead paper bunting
  line(g, 'M14 34 Q180 68 346 32', PAL.brass, 1.4, 0.78);
  const flags = ['#c83e5b', '#eab852', '#5ea895', '#e87e5a', '#c83e5b', '#eab852'];
  for (let i = 0; i < flags.length; i++) {
    const fx = 54 + i * 50;
    const fy = 40 + Math.sin(((i + 0.5) / flags.length) * Math.PI) * 13;
    cut(g, cutPoly([[fx - 8, fy], [fx + 8, fy], [fx, fy + 14]], 620 + i, 0.25), flags[i], { depth: 1.5 });
  }

  // Cheering on-model ghost crew peeking cleanly over the center of the sofa
  // Positioned strictly within x=100..256 so ZERO overlap with Count Debit (left) or Manager (right)
  g.save();
  g.beginPath();
  g.rect(12, 50, W - 24, 108); // Clip neatly at the sofa backrest top (y=158)
  g.clip();

  drawPortraitOnCanvas(g, ghostPortrait('ghost_basic', 0, 'happy'), 96, 86, 56, 62);
  drawPortraitOnCanvas(g, ghostPortrait('ghost_cat', 0, 'happy'), 132, 92, 54, 60);
  drawPortraitOnCanvas(g, ghostPortrait('ghost_mid', 0, 'happy'), 166, 82, 58, 64);
  drawPortraitOnCanvas(g, ghostPortrait('ghost_boss', 0, 'happy'), 202, 86, 56, 62);

  g.restore();

  // Velvet lobby sofa backrest & cushions in front of the peeking ghosts' lower edges
  cut(g, round(52, 152, 256, 58, 16), '#7a2b46', { depth: 4, to: '#4c182c', seed: 612 });
  cut(g, round(66, 164, 228, 44, 10), '#943756', { depth: 2, to: '#632138', seed: 613 });
}

function drawPartnersFront(g, opts) {
  // Left: Count Debit (real on-model portrait from devil.js)
  drawPortraitOnCanvas(g, devilPortrait(), 12, 102, 102, 112);

  // Right: Player Manager (real on-model portrait from manager.js matching state.playerAvatar)
  const spec = normalizeManagerSpec(opts?.playerAvatar ?? DEFAULT_MANAGER);
  drawPortraitOnCanvas(g, managerPortrait(spec, 'happy'), 246, 102, 102, 112);

  // Center: Two golden goblets clinking between them with sparkle burst
  halo(g, 180, 174, 34, '255,232,148', 0.5);
  g.save();
  g.translate(166, 182);
  g.rotate(0.28);
  cut(g, path('M-9 -13 H9 L6 2 Q0 7 -6 2 Z', -9, -13, 18, 19), '#f6d179', { depth: 2, to: '#c48a28' });
  line(g, 'M0 5 V15 M-5 15 H5', PAL.brass, 2.2, 0.95);
  g.restore();

  g.save();
  g.translate(194, 182);
  g.rotate(-0.28);
  cut(g, path('M-9 -13 H9 L6 2 Q0 7 -6 2 Z', -9, -13, 18, 19), '#f6d179', { depth: 2, to: '#c48a28' });
  line(g, 'M0 5 V15 M-5 15 H5', PAL.brass, 2.2, 0.95);
  g.restore();

  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI * 2) / 6 + 0.3;
    line(g, `M${180 + Math.cos(a) * 13} ${168 + Math.sin(a) * 13} L${180 + Math.cos(a) * 22} ${168 + Math.sin(a) * 22}`, '#fff2b2', 1.8, 0.92);
  }

  // Foreground mahogany table edge + wide "สัญญาหุ้นส่วน 50 / 50" scroll with wax seal cleanly to the right
  cut(g, rect(10, 212, W - 20, 46, 630, 0.4), '#4c2530', { depth: 4, to: '#2d131c' });
  cut(g, round(86, 216, 188, 30, 5), '#f5ead4', { depth: 2.5, to: '#e1cfa9', seed: 631 });
  g.fillStyle = INK;
  g.font = `700 12px ${THAI_FONT}`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText('สัญญาหุ้นส่วน 50 / 50', 164, 231);
  drawMiniWaxSeal(g, 254, 231, 9.2, 632);

  drawMotes(g, 635, 14, '#ffe8a8');
  drawShadowBoxFrame(g, { pillarColor: '#291527', seed: 636 });
}

// =========================================================================
// SCENE 2: epilogue_tycoon — 5-Star Golden Hotel + Overflowing Tips & Ledger
// =========================================================================
function drawTycoonBack(g) {
  // Celebratory champagne-gold sunrise sky wash
  const gr = g.createLinearGradient(0, 0, 0, H);
  gr.addColorStop(0, '#2a2252');
  gr.addColorStop(0.5, '#684478');
  gr.addColorStop(1, '#d49a6a');
  g.fillStyle = gr;
  g.fillRect(0, 0, W, H);

  // Soft radiating gold beams behind hotel
  halo(g, 180, 130, 140, '255,226,144', 0.42);
  g.save();
  g.fillStyle = 'rgba(255,234,168,0.12)';
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4 - 0.15;
    g.beginPath();
    g.moveTo(180, 142);
    g.lineTo(180 + Math.cos(a) * 230, 142 + Math.sin(a) * 230);
    g.lineTo(180 + Math.cos(a + 0.18) * 230, 142 + Math.sin(a + 0.18) * 230);
    g.closePath();
    g.fill();
  }
  g.restore();

  // Warm cream watercolor clouds
  cut(g, path('M18 76 C10 75 11 63 24 64 C26 52 46 50 54 59 C64 51 86 53 86 65 C98 63 104 75 92 76 Z', 10, 50, 94, 28), '#f5dec2', { depth: 2.5, wash: 0.6, seed: 701 });
  cut(g, path('M254 82 C244 81 246 70 258 71 C262 60 282 58 290 67 C300 60 322 62 322 73 C332 71 338 82 326 83 Z', 244, 58, 94, 26), '#f5dec2', { depth: 2.5, wash: 0.6, seed: 702 });

  // Distant plush hills
  cut(g, cutPoly([[0, 188], [88, 170], [180, 182], [276, 166], [360, 180], [360, H], [0, H]], 703, 1.0, 18), '#493469', { depth: 4 });
}

function drawTycoonMid(g) {
  // Grand renovated Haunted Hotel glowing with golden windows
  cut(g, rect(96, 86, 168, 134, 710, 0.5), '#553a6e', { depth: 5, to: '#35224c' });
  // Ornate mansard crimson-gold roof
  cut(g, cutPoly([[84, 88], [108, 54], [252, 54], [276, 88]], 711, 0.45), '#9e354d', { depth: 4, to: '#661c32' });
  line(g, 'M88 86 H272 M110 56 H250', PAL.brass, 1.8, 0.85);

  // Glowing 5-Star Golden Crown Signboard on roof
  halo(g, 180, 42, 54, '255,224,132', 0.48);
  cut(g, round(108, 22, 144, 32, 8), '#3b1e3b', { depth: 3.5, to: '#221026', seed: 712 });
  line(g, 'M113 26 H247 V50 H113 Z', '#ffd978', 1.6, 0.92);
  for (let i = 0; i < 5; i++) {
    const sx = 132 + i * 24;
    const star = cutPoly(
      [[sx, 30], [sx + 2.4, 35.4], [sx + 8, 36.2], [sx + 3.8, 40], [sx + 5, 45.6], [sx, 42.6], [sx - 5, 45.6], [sx - 3.8, 40], [sx - 8, 36.2], [sx - 2.4, 35.4]],
      714 + i,
      0.1,
      5,
    );
    cut(g, star, '#ffe07d', { depth: 1, rim: 0.5, to: '#d89b2d' });
  }

  // Rows of warmly lit luxury windows
  for (const wy of [100, 136]) {
    for (const wx of [112, 148, 184, 220]) {
      cut(g, round(wx, wy, 24, 24, 3), '#ffe18c', { depth: 1.5, rim: 0.4, to: '#f2a944' });
      line(g, `M${wx + 12} ${wy} V${wy + 24} M${wx} ${wy + 12} H${wx + 24}`, '#663c4f', 1.1, 0.65);
    }
  }

  // Grand porch awning & "จองเต็มข้ามปี" ribbon banner
  cut(g, round(122, 168, 116, 22, 5), '#b52845', { depth: 2.5, to: '#78172d', seed: 720 });
  line(g, 'M126 172 H234 M126 186 H234', '#ffd978', 1.0, 0.8);
  g.fillStyle = '#fff4d2';
  g.font = `700 11.5px ${THAI_FONT}`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText('★ จองเต็มข้ามปี ★', 180, 179.5);
}

function drawTycoonFront(g) {
  // Foreground luxury brass & walnut counter
  cut(g, rect(10, 198, W - 20, 58, 725, 0.4), '#572f34', { depth: 4, to: '#33191f' });
  line(g, 'M14 202 H346', PAL.brass, 1.8, 0.85);

  // Left: Overflowing golden tip coins & fanned banknotes
  for (const [bx, by, rot] of [[42, 198, -0.35], [58, 192, -0.15], [76, 195, 0.14], [94, 200, 0.32]]) {
    g.save();
    g.translate(bx, by);
    g.rotate(rot);
    cut(g, round(-18, -10, 36, 20, 3), '#7eb88c', { depth: 2, to: '#4e8260' });
    cut(g, oval(0, 0, 5, 5), '#e9f7dd', { depth: 0, rim: 0 });
    g.restore();
  }
  const coins = [[44, 220], [58, 224], [74, 222], [88, 226], [52, 212], [68, 214], [82, 216], [62, 206]];
  for (let i = 0; i < coins.length; i++) {
    const [cx, cy] = coins[i];
    cut(g, oval(cx, cy, 10, 6.5), '#f2c55c', { depth: 1.5, rim: 0.9, to: '#c48628', seed: 730 + i });
  }

  // Right: Thick crimson leather Reservation Ledger stamped "จองเต็ม!"
  cut(g, round(192, 174, 132, 68, 6), '#781d36', { depth: 4, to: '#490e20', seed: 740 });
  cut(g, round(200, 180, 116, 56, 4), '#f6ecd7', { depth: 1.5, to: '#e4d2b2', seed: 741 });
  line(g, 'M258 182 V234', '#c9b493', 1.4, 0.8);
  for (let y = 192; y <= 222; y += 9) {
    line(g, `M208 ${y} H248 M266 ${y} H306`, '#9a8474', 1.2, 0.55);
  }
  // Angled crimson "จองเต็ม!" stamp across right page
  g.save();
  g.translate(284, 208);
  g.rotate(-0.22);
  cut(g, round(-28, -12, 56, 24, 4), '#b52845', { depth: 1.5, rim: 0.7, to: '#821830' });
  g.fillStyle = '#fff5d8';
  g.font = `800 11.5px ${THAI_FONT}`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText('จองเต็ม!', 0, 0.5);
  g.restore();

  // Brass concierge bell in center foreground
  cut(g, oval(152, 224, 17, 6), '#a87224', { depth: 2 });
  cut(g, path('M138 222 Q139 204 152 204 Q165 204 166 222 Z', 138, 204, 28, 18), '#f5cf73', { depth: 2.5, to: '#c28829' });
  dot(g, 152, 202, 3.2, '#ffe89e');

  drawMotes(g, 745, 16, '#ffe999');
  drawShadowBoxFrame(g, { pillarColor: '#2e1a2d', seed: 746 });
}

// =========================================================================
// SCENE 3: epilogue_hell_manager — Velvet Underworld Desk + 5 Wax Seals + Coffee
// =========================================================================
function drawHellManagerBack(g) {
  // Deep crimson-plum velvet underworld hall
  const gr = g.createLinearGradient(0, 0, 0, H);
  gr.addColorStop(0, '#240c1d');
  gr.addColorStop(0.55, '#4c162e');
  gr.addColorStop(1, '#1d0a18');
  g.fillStyle = gr;
  g.fillRect(0, 0, W, H);

  // Tall gothic underworld arches
  for (const ax of [74, 180, 286]) {
    cut(g, path(`M${ax - 42} 210 V88 Q${ax - 42} 34 ${ax} 34 Q${ax + 42} 34 ${ax + 42} 88 V210 Z`, ax - 42, 34, 84, 176), '#340f23', { depth: 4, to: '#1b0714', seed: 800 + ax });
    line(g, `M${ax - 36} 200 V88 Q${ax - 36} 42 ${ax} 42 Q${ax + 36} 42 ${ax + 36} 88 V200`, PAL.brass, 1.1, 0.45);
  }

  // Twin brass wall sconces with warm amber glow
  for (const sx of [56, 304]) {
    halo(g, sx, 82, 42, '255,176,104', 0.45);
    cut(g, round(sx - 5, 86, 10, 16, 2), PAL.brass, { depth: 2, to: '#9e6b22' });
    cut(g, path(`M${sx} 64 Q${sx + 8} 76 ${sx} 86 Q${sx - 8} 76 ${sx} 64 Z`, sx - 8, 64, 16, 22), '#ffd26b', { depth: 1, to: '#e87638' });
  }
}

function drawHellManagerMid(g) {
  // Velvet high-back manager throne behind center desk
  cut(g, path('M116 196 V86 Q116 56 154 56 Q192 56 192 86 V196 Z', 116, 56, 76, 140), '#821c38', { depth: 5, to: '#4a0d20', seed: 810 });
  line(g, 'M124 188 V88 Q124 64 154 64 Q184 64 184 88 V188', PAL.brass, 1.5, 0.72);
  for (const [tx, ty] of [[142, 92], [166, 92], [154, 110], [142, 128], [166, 128]]) {
    dot(g, tx, ty, 2.0, '#f2c872', 0.78);
  }

  // Count Debit on right side serving fresh hot coffee (real on-model portrait)
  drawPortraitOnCanvas(g, devilPortrait(), 224, 62, 110, 121);

  // Brass coffee pot held by Count Debit + pouring coffee stream
  cut(g, path('M220 156 L236 140 H252 L258 172 H222 Z', 220, 140, 38, 32), '#dfa542', { depth: 2.5, to: '#9e681c', seed: 814 });
  line(g, 'M254 146 Q266 154 256 164', '#f2c872', 2.4, 0.9);
  line(g, 'M222 156 Q214 176 214 196', '#5c2d1f', 2.8, 0.92);
}

function drawHellManagerFront(g) {
  // Imposing mahogany executive desk in foreground
  cut(g, rect(10, 184, W - 20, 72, 820, 0.45), '#471a26', { depth: 5, to: '#260b14' });
  line(g, 'M16 189 H344', PAL.brass, 1.8, 0.82);

  // Brass Desk Nameplate: "ผู้จัดการขุมนรก"
  cut(g, round(106, 168, 122, 24, 4), '#2d101c', { depth: 3, to: '#17070f', seed: 822 });
  line(g, 'M110 172 H224 V188 H110 Z', '#f4cc74', 1.2, 0.88);
  g.fillStyle = '#ffe9b2';
  g.font = `700 11.5px ${THAI_FONT}`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText('ผู้จัดการขุมนรก', 167, 180.5);

  // Open Soul Contract Ledger with ALL 5 Crimson Wax Seals stamped
  cut(g, round(26, 198, 166, 50, 5), '#6e1930', { depth: 3.5, to: '#420b1b', seed: 824 });
  cut(g, round(32, 202, 154, 42, 4), '#f5ead4', { depth: 1.5, to: '#e2cfa9', seed: 825 });
  for (let i = 0; i < 5; i++) {
    drawMiniWaxSeal(g, 52 + i * 28.5, 223, 10.2, 830 + i);
  }

  // Porcelain coffee cup + saucer on right side of desk with rising paper steam
  cut(g, oval(216, 232, 20, 6.5), '#e8dcc8', { depth: 2, to: '#c4b49c' });
  cut(g, path('M204 206 H228 L224 228 Q216 232 208 228 Z', 204, 206, 24, 26), '#fff8ee', { depth: 2, to: '#ded0bc' });
  line(g, 'M227 212 Q235 217 226 223', '#e8dcc8', 2.2, 0.95);
  line(g, 'M211 200 Q207 192 213 185 M220 198 Q224 190 218 183', '#fff2dc', 1.6, 0.65);

  drawMotes(g, 840, 15, '#ffb88c', '255,156,112');
  drawShadowBoxFrame(g, { pillarColor: '#1f0915', seed: 841 });
}

// =========================================================================
// Public API (Lazy-Bake per ending + DOM Helper + Cache Release)
// =========================================================================
const SCENE_DRAWERS = Object.freeze({
  epilogue_partners: [drawPartnersBack, drawPartnersMid, drawPartnersFront],
  epilogue_tycoon: [drawTycoonBack, drawTycoonMid, drawTycoonFront],
  epilogue_hell_manager: [drawHellManagerBack, drawHellManagerMid, drawHellManagerFront],
});

/**
 * Lazy-bakes the 3 paper-cut layers (back, mid, front) for one epilogue ending.
 * Accepts optional opts = { playerAvatar } so epilogue_partners renders the player's customized manager.
 * Reuses cached data URLs until clearEpilogueBookCache() is called.
 */
export function renderEpilogueScene(sceneKey, opts = {}) {
  const key = SCENE_DRAWERS[sceneKey] ? sceneKey : 'epilogue_partners';
  const avatarKey = key === 'epilogue_partners'
    ? managerSpecKey(opts?.playerAvatar ?? DEFAULT_MANAGER)
    : 'default';
  const cacheId = `${key}-${avatarKey}`;
  let cached = sceneCache.get(cacheId);
  if (!cached) {
    const [drawBack, drawMid, drawFront] = SCENE_DRAWERS[key];
    const back = bakeLayer(cacheId, 'back', (g) => drawBack(g, opts));
    const mid = bakeLayer(cacheId, 'mid', (g) => drawMid(g, opts));
    const front = bakeLayer(cacheId, 'front', (g) => drawFront(g, opts));
    cached = Object.freeze({
      sceneKey: key,
      width: W,
      height: H,
      back,
      mid,
      front,
      layers: Object.freeze({ back, mid, front }),
    });
    sceneCache.set(cacheId, cached);
  }
  return cached;
}

/**
 * Convenience DOM helper: applies the 3 layers onto <img> elements with
 * data-epilogue-layer="back|mid|front" (or data-intro-layer when reusing #introModal).
 */
export function applyEpilogueScene(stageEl, sceneKey, opts = {}) {
  const scene = renderEpilogueScene(sceneKey, opts);
  if (stageEl) {
    stageEl.dataset.scene = scene.sceneKey;
    for (const name of ['back', 'mid', 'front']) {
      const img =
        stageEl.querySelector(`[data-epilogue-layer="${name}"]`) ||
        stageEl.querySelector(`[data-intro-layer="${name}"]`);
      if (img && img.src !== scene[name]) img.src = scene[name];
    }
  }
  return scene;
}

/**
 * Releases epilogue-only offscreen canvases & Pixi textures after closing the book.
 * Safe for replay: increments cacheGen so future replay re-bakes cleanly.
 * Never destroys shared textures from devil.js, manager.js, or counter-portraits.js.
 */
export function clearEpilogueBookCache() {
  sceneCache.clear();
  while (ownedEntries.length) {
    const entry = ownedEntries.pop();
    try {
      entry.texture?.destroy?.(true);
    } catch {
      // ignore if already destroyed
    }
    if (entry.canvas) {
      entry.canvas.width = 0;
      entry.canvas.height = 0;
    }
  }
  cacheGen += 1;
}
