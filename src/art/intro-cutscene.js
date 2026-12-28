// Opening Cutscene — Pop-Up Shadow-Box Storybook (4 scenes x 3 paper-cut layers)
// Logical size 360x260 -> baked at S=2 (720x520 px max per layer) via src/art/paint.js.
// Lazy-baked per scene on demand; call clearIntroCutsceneCache() after cutscene ends to free VRAM.
import { INK, RIM, bake, cut, line, dot, halo, rng, rect, round, oval, path, cutPoly } from './paint.js';
import { PAL } from './pieces.js';
import { devilParlorBackdrop, devilPortrait, DEVIL_PARLOR_SIZE, DEVIL_PORTRAIT_SIZE } from './devil.js';

export const INTRO_SCENE_SIZE = Object.freeze({ w: 360, h: 260 });
export const INTRO_COVER_SIZE = Object.freeze({ w: 230, h: 420 });
export const INTRO_SCENE_KEYS = Object.freeze([
  'hotel_exterior',
  'lobby_ghosts',
  'devil_contract',
  'contract_stamp',
]);

const { w: W, h: H } = INTRO_SCENE_SIZE;

let cacheGen = 0;
const sceneCache = new Map();
let coverCacheUrl = null;
const ownedEntries = [];

function bakeLayer(sceneKey, layerName, draw, w = W, h = H) {
  const key = `intro-g${cacheGen}-${sceneKey}-${layerName}`;
  const entry = bake(key, w, h, draw);
  ownedEntries.push(entry);
  return entry.canvas.toDataURL('image/png');
}

function drawShadowBoxFrame(g, { pillarColor = '#22183a', rimAlpha = 0.5, bottomH = 10, seed = 801 } = {}) {
  cut(g, rect(-4, -2, 16, H + 4, seed, 0.35), pillarColor, { depth: 5, rim: rimAlpha });
  cut(g, rect(W - 12, -2, 16, H + 4, seed + 1, 0.35), pillarColor, { depth: 5, rim: rimAlpha });
  cut(g, rect(-4, -2, W + 8, 11, seed + 2, 0.25), pillarColor, { depth: 4, rim: rimAlpha * 0.8 });
  cut(g, rect(-4, H - bottomH, W + 8, bottomH + 4, seed + 3, 0.25), pillarColor, { depth: 4, rim: rimAlpha });
  line(g, `M12 ${H - bottomH} H${W - 12}`, RIM, 0.9, 0.45);
}

function drawDustMotes(g, seed, count = 14, color = '#ffe8b5') {
  const r = rng(seed);
  for (let i = 0; i < count; i++) {
    const x = 22 + r() * (W - 44);
    const y = 20 + r() * (H - 48);
    const rad = 1.1 + r() * 2.1;
    halo(g, x, y, rad * 3.4, '255,226,162', 0.28);
    dot(g, x, y, rad, color, 0.72 + r() * 0.25);
  }
}

// =========================================================================
// SCENE 1: hotel_exterior — Abandoned Haunted Hotel + "0 บาท*" Sign
// =========================================================================
function drawHotelExteriorBack(g) {
  // Night watercolor sky wash
  const gr = g.createLinearGradient(0, 0, 0, H);
  gr.addColorStop(0, PAL.night[0]);
  gr.addColorStop(0.55, PAL.night[1]);
  gr.addColorStop(1, PAL.night[2]);
  g.fillStyle = gr;
  g.fillRect(0, 0, W, H);

  const r = rng(101);
  for (let i = 0; i < 22; i++) {
    halo(g, r() * W, r() * 170, 22 + r() * 54, r() > 0.5 ? '255,228,210' : '16,20,56', 0.09);
  }
  for (let i = 0; i < 65; i++) {
    dot(g, 12 + r() * (W - 24), 10 + r() * 135, 0.4 + r() * 0.9, RIM, 0.35 + r() * 0.55);
  }

  // Glowing full moon
  halo(g, 286, 58, 66, '255,232,178', 0.48);
  cut(g, oval(286, 58, 26), '#f6dfa4', { depth: 4, seed: 102 });
  for (const [cx, cy, cr] of [[276, 52, 5], [295, 65, 7], [292, 46, 2.8]]) {
    dot(g, cx, cy, cr, '#d9b676', 0.52);
  }

  // Soft watercolor paper clouds
  cut(g, path('M18 76 C8 75 9 62 22 63 C22 50 42 46 50 56 C57 44 82 46 84 60 C96 56 105 64 98 76 Z', 8, 44, 96, 34), '#746ea4', { depth: 3, wash: 0.7, seed: 103 });
  cut(g, path('M216 98 C206 97 207 86 220 87 C222 76 244 74 252 84 C262 76 286 78 286 90 C298 88 304 98 292 99 Z', 206, 74, 98, 26), '#857eb0', { depth: 3, wash: 0.7, seed: 104 });

  // Distant layered hills + pine silhouettes
  cut(g, cutPoly([[0, 186], [62, 166], [136, 178], [218, 160], [298, 174], [360, 162], [360, H], [0, H]], 105, 1.2, 16), '#433e73', { depth: 5 });
  cut(g, cutPoly([[0, 208], [94, 194], [190, 206], [284, 192], [360, 204], [360, H], [0, H]], 106, 1.0, 16), '#2f2c59', { depth: 4 });
  for (const [px, ph] of [[32, 46], [56, 58], [308, 54], [332, 44]]) {
    cut(g, cutPoly([
      [px, 196 - ph], [px + ph * 0.22, 196 - ph * 0.56], [px + ph * 0.11, 196 - ph * 0.56],
      [px + ph * 0.32, 196], [px - ph * 0.32, 196], [px - ph * 0.11, 196 - ph * 0.56], [px - ph * 0.22, 196 - ph * 0.56],
    ], px, 0.5, 9), '#25234a', { depth: 3 });
  }
}

function drawHotelExteriorMid(g) {
  // Ground courtyard mound
  cut(g, cutPoly([[0, 218], [95, 210], [250, 212], [360, 220], [360, H], [0, H]], 110, 1.0, 18), '#272247', { depth: 4 });
  // Winding cobblestone path
  cut(g, path('M152 214 Q168 232 146 258 H212 Q196 232 204 214 Z', 146, 214, 68, 46), '#6b5b7a', { depth: 1.5, to: '#483b59', seed: 111 });

  // Haunted Hotel 3-story silhouette (slightly quirky paper-cut Victorian mansard)
  halo(g, 180, 140, 108, '255,204,136', 0.2);
  // Chimney + tiny wisp
  cut(g, rect(218, 46, 16, 36, 112), '#5b425e', { depth: 3, to: '#3d2a45' });
  cut(g, rect(214, 42, 24, 6, 113), PAL.roofDark, { depth: 2 });
  // Left & right wings
  cut(g, rect(86, 116, 48, 102, 114, 0.7), '#4d3e69', { depth: 4, to: '#34294c' });
  cut(g, rect(226, 116, 48, 102, 115, 0.7), '#4d3e69', { depth: 4, to: '#34294c' });
  // Wing pitched roofs
  cut(g, cutPoly([[78, 120], [110, 90], [140, 120]], 116, 0.8), PAL.roof, { depth: 4, to: PAL.roofDark });
  cut(g, cutPoly([[220, 120], [250, 90], [282, 120]], 117, 0.8), PAL.roof, { depth: 4, to: PAL.roofDark });

  // Central tower body
  cut(g, rect(126, 86, 108, 134, 118, 0.8), PAL.wall, { depth: 5, to: '#3d3058' });
  // Mansard main roof + spire
  cut(g, cutPoly([[116, 92], [134, 52], [226, 52], [244, 92]], 119, 0.8), PAL.roof, { depth: 5, to: PAL.roofDark });
  cut(g, cutPoly([[166, 54], [180, 26], [194, 54]], 120, 0.5), PAL.roofDark, { depth: 4 });
  line(g, 'M180 18 V30 M175 23 H185', PAL.brass, 1.8, 0.9);
  // Roof trim cornices
  cut(g, rect(120, 88, 120, 6, 121), PAL.trim, { depth: 2, to: '#c8b08a' });

  // Lit & dark attic/guest windows
  const win = (x, y, ww, wh, lit) => {
    cut(g, round(x, y, ww, wh, 3), lit ? '#ffd685' : '#261e42', { depth: 1.5, to: lit ? '#e59a4a' : '#19132e', wash: 0.45 });
    if (lit) halo(g, x + ww / 2, y + wh / 2, ww * 1.15, '255,214,133', 0.34);
    line(g, `M${x + ww / 2} ${y} V${y + wh} M${x} ${y + wh * 0.5} H${x + ww}`, INK, 1.1, 0.72);
  };
  win(170, 64, 20, 18, true); // Attic glowing window
  win(140, 106, 20, 26, true);
  win(170, 106, 20, 26, false);
  win(200, 106, 20, 26, true);
  win(98, 134, 20, 24, false);
  win(242, 134, 20, 24, true);
  win(140, 146, 20, 24, false);
  win(200, 146, 20, 24, true);

  // Grand arched front entrance + warm lobby light
  cut(g, path('M162 218 V176 Q162 158 180 158 Q198 158 198 176 V218 Z', 162, 158, 36, 60), PAL.trim, { depth: 3 });
  cut(g, path('M166 218 V177 Q166 163 180 163 Q194 163 194 177 V218 Z', 166, 163, 28, 55), '#f3be66', { depth: 0, rim: 0, to: '#c97b3e' });
  halo(g, 180, 196, 36, '255,208,128', 0.35);

  // Crooked wooden hotel sign hanging above entrance
  g.save();
  g.translate(180, 140);
  g.rotate(-0.06);
  cut(g, round(-44, -10, 88, 20, 4), '#69433a', { depth: 3, to: '#422826', seed: 122 });
  line(g, 'M-40 -6 H40 M-40 6 H40', PAL.brass, 0.9, 0.65);
  g.fillStyle = '#fff5dc';
  g.font = '700 9.5px "Sarabun", "Noto Sans Thai", sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText('HAUNTED HOTEL', 0, 0.5);
  g.restore();

  // Iron fence posts left & right
  for (let fx = 34; fx <= 326; fx += 18) {
    if (fx > 134 && fx < 226) continue;
    line(g, `M${fx} 200 V226`, '#1c1736', 2.4, 0.92);
    dot(g, fx, 199, 2.2, '#1c1736');
  }
  line(g, 'M30 208 H134 M226 208 H330 M30 220 H134 M226 220 H330', '#1c1736', 2, 0.9);

  // Comedic "เซ้งด่วน! 0 บาท*" cream paper poster tacked to right gate post
  g.save();
  g.translate(274, 196);
  g.rotate(0.08);
  cut(g, rect(-38, -24, 76, 50, 125, 0.7), PAL.cream, { depth: 4, to: '#dfcca8' });
  // Red wax tack at top
  dot(g, 0, -19, 3.2, '#b0344e');
  dot(g, -1, -20, 1.1, '#ffd4dc');
  // Bold crimson banner + 0 บาท*
  cut(g, rect(-33, -13, 66, 13, 126, 0.2), '#9b2c46', { depth: 0, rim: 0, wash: 0.35 });
  g.fillStyle = '#fff8ee';
  g.font = '700 8.5px "Sarabun", "Noto Sans Thai", sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText('เซ้งด่วน!', 0, -6.2);
  g.fillStyle = '#2a2142';
  g.font = '800 15px "Sarabun", "Noto Sans Thai", sans-serif';
  g.fillText('0 บาท*', 0, 11);
  // Tiny fine-print squiggle line at bottom
  line(g, 'M-26 21 H26', '#7a6354', 1.1, 0.65);
  g.restore();
}

function drawHotelExteriorFront(g) {
  // Foreground iron gate archway + crooked dark branches
  cut(g, path('M-4 0 H46 Q32 48 16 86 Q26 160 18 260 H-4 Z', -4, 0, 50, H), '#1b1636', { depth: 5, rim: 0.45, seed: 130 });
  cut(g, path('M364 0 H314 Q328 52 344 92 Q334 166 342 260 H364 Z', 314, 0, 50, H), '#1b1636', { depth: 5, rim: 0.45, seed: 131 });
  // Twisting bare branch top-left + tiny dangling paper spider
  line(g, 'M10 42 Q46 32 76 48 M42 36 Q54 22 66 18', '#1b1636', 3.4, 0.95);
  line(g, 'M66 44 V78', RIM, 0.7, 0.42);
  cut(g, oval(66, 81, 4.2, 3.6), '#2a2142', { depth: 1.5, wash: 0.2 });
  dot(g, 64.5, 81, 0.9, '#ffe066');
  dot(g, 67.5, 81, 0.9, '#ffe066');

  drawDustMotes(g, 132, 13);
  drawShadowBoxFrame(g, { pillarColor: '#1a1533', seed: 133 });
}

// =========================================================================
// SCENE 2: lobby_ghosts — Dusty Lobby + Peeking Billy & Midnight
// =========================================================================
function drawLobbyGhostsBack(g) {
  // Deep dusky plum-indigo lobby walls
  cut(g, rect(0, 0, W, H, 201, 0.2), '#33284f', { depth: 0, rim: 0, to: '#1b1530' });
  for (let x = 20; x < W - 12; x += 26) {
    line(g, `M${x} 14 V194`, '#473869', 8, 0.24);
    line(g, `M${x + 13} 14 V194`, PAL.brass, 0.7, 0.14);
  }

  // Tall arched moonlight window / open door spill in center-back
  cut(g, path('M124 196 V84 Q124 30 180 30 Q236 30 236 84 V196 Z', 124, 30, 112, 166), PAL.trim, { depth: 4, to: '#bfa682' });
  cut(g, path('M131 196 V86 Q131 38 180 38 Q229 38 229 86 V196 Z', 131, 38, 98, 158), '#232852', { depth: 0, rim: 0, to: '#3f487a' });
  // Diagonal pale moonlight shaft
  g.save();
  const beam = g.createLinearGradient(150, 38, 220, 215);
  beam.addColorStop(0, 'rgba(224,236,255,0.28)');
  beam.addColorStop(1, 'rgba(224,236,255,0)');
  g.fillStyle = beam;
  g.beginPath();
  g.moveTo(140, 46); g.lineTo(222, 46); g.lineTo(278, 232); g.lineTo(106, 232); g.closePath();
  g.fill();
  g.restore();

  // Dusty wooden wall key rack on left
  cut(g, round(38, 72, 62, 74, 5), '#55383c', { depth: 3, to: '#352028', seed: 204 });
  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 3; col++) {
      const kx = 50 + col * 19, ky = 86 + row * 20;
      dot(g, kx, ky, 2.2, PAL.brass, 0.85);
      if ((row + col) % 2 === 0) {
        line(g, `M${kx} ${ky + 2} V${ky + 11}`, PAL.brass, 1.3, 0.78);
        dot(g, kx, ky + 12, 2.4, '#d9a94a', 0.8);
      }
    }
  }

  // Tilted haunted portrait frame on right
  g.save();
  g.translate(292, 102);
  g.rotate(0.09);
  cut(g, round(-24, -30, 48, 60, 4), PAL.brass, { depth: 3, to: '#946726' });
  cut(g, rect(-18, -24, 36, 48, 206, 0.2), '#2b2242', { depth: 0, rim: 0 });
  dot(g, -6, -6, 2.2, '#f4e8d0', 0.7);
  dot(g, 6, -6, 2.2, '#f4e8d0', 0.7);
  g.restore();

  // Crooked brass chandelier hanging from top
  g.save();
  g.translate(180, 14);
  g.rotate(-0.07);
  line(g, 'M0 0 V28', PAL.brass, 2.2);
  cut(g, path('M-34 34 Q0 46 34 34 L30 40 Q0 52 -30 40 Z', -34, 34, 68, 18), PAL.brass, { depth: 2 });
  for (const cx of [-28, 0, 28]) {
    cut(g, rect(cx - 2.5, 22, 5, 13, 210 + cx), '#f4e8d0', { depth: 1 });
    cut(g, oval(cx, 18, 2.6, 4.4), '#ffd46b', { depth: 0, rim: 0 });
    halo(g, cx, 18, 16, '255,212,112', 0.32);
  }
  g.restore();

  // Dusty wooden floor
  cut(g, rect(0, 192, W, 68, 209, 0.25), '#4a323b', { depth: 2, to: '#291a24' });
}

function drawLobbyGhostsMid(g) {
  // Billy (ghost_basic) peeking playfully from behind left side of counter
  g.save();
  g.translate(112, 132);
  halo(g, 0, 4, 46, '232,246,238', 0.34);
  // Wavy cream-white sheet body
  cut(g, path('M-28 42 Q-30 -24 0 -30 Q30 -24 28 42 Q18 35 10 43 Q0 34 -10 43 Q-18 35 -28 42 Z', -30, -30, 60, 74), PAL.ghost, { depth: 4, to: '#cdded8', seed: 220 });
  // Big curious storybook eyes + rosy cheeks + surprised "o" mouth
  cut(g, oval(-10, -4, 4.5, 5.2), INK, { depth: 0, rim: 0 });
  cut(g, oval(10, -4, 4.5, 5.2), INK, { depth: 0, rim: 0 });
  dot(g, -11.4, -6, 1.6, RIM);
  dot(g, 8.6, -6, 1.6, RIM);
  dot(g, -18, 4, 4.2, '#ee9aa8', 0.45, 2.6);
  dot(g, 18, 4, 4.2, '#ee9aa8', 0.45, 2.6);
  cut(g, oval(0, 7, 3.6, 4.4), '#53436e', { depth: 0, rim: 0 });
  g.restore();

  // Grand check-in mahogany counter in foreground-mid
  cut(g, rect(36, 162, 288, 92, 222, 0.4), '#6b423c', { depth: 5, to: '#3e2326' });
  cut(g, rect(28, 154, 304, 13, 223, 0.4), '#945d4d', { depth: 4, to: '#673d36' });
  line(g, 'M30 156 H330', RIM, 1.2, 0.65);
  // Decorative carved wood panels
  for (const px of [52, 144, 236]) {
    cut(g, round(px, 178, 72, 54, 4), '#543232', { depth: 1.5, to: '#3d2226' });
    line(g, `M${px + 6} 184 H${px + 66} M${px + 6} 226 H${px + 66}`, PAL.brass, 1.0, 0.45);
  }

  // Billy's tiny paper hands gripping the counter top edge
  cut(g, oval(92, 157, 7.5, 5.5), PAL.ghost, { depth: 2, wash: 0.35 });
  cut(g, oval(132, 157, 7.5, 5.5), PAL.ghost, { depth: 2, wash: 0.35 });

  // Brass hotel service bell on counter center
  cut(g, oval(180, 154, 15, 4.5), '#4a2e2e', { depth: 1.5 });
  cut(g, path('M168 153 Q169 138 180 138 Q191 138 192 153 Z', 168, 138, 24, 15), PAL.brass, { depth: 2.5, to: '#a87628' });
  dot(g, 180, 136, 2.8, '#ffe28a');
  dot(g, 175, 144, 2.2, '#fff7dc', 0.8);

  // Midnight (ghost_cat) perched proudly on right side of counter
  g.save();
  g.translate(254, 128);
  const fur = '#27233c';
  // Curled ghostly S-tail
  cut(g, path('M18 24 Q38 22 38 6 Q38 -8 26 -8 Q20 -8 21 -2 Q28 -2 28 6 Q28 16 14 18 Z', 14, -8, 26, 34), fur, { depth: 3, seed: 226 });
  // Seated cat body
  cut(g, path('M-18 28 Q-18 -2 0 -4 Q18 -2 18 28 Z', -18, -4, 36, 32), fur, { depth: 4, seed: 227 });
  // Pointed ears
  cut(g, path('M-16 -14 L-20 -34 L-4 -22 Z', -20, -34, 16, 20), fur, { depth: 2.5 });
  cut(g, path('M16 -14 L20 -34 L4 -22 Z', 4, -34, 16, 20), fur, { depth: 2.5 });
  cut(g, path('M-14 -16 L-17 -28 L-7 -20 Z', -17, -28, 10, 12), '#64486d', { depth: 0, rim: 0 });
  cut(g, path('M14 -16 L17 -28 L7 -20 Z', 7, -28, 10, 12), '#64486d', { depth: 0, rim: 0 });
  // Cat head
  cut(g, oval(0, -10, 18, 14.5), fur, { depth: 3.5, seed: 228 });
  // Crimson velvet collar + brass bell
  cut(g, round(-13, 2, 26, 6, 3), '#9e324a', { depth: 2 });
  cut(g, oval(0, 10, 4.8, 4.8), PAL.brass, { depth: 2 });
  dot(g, 0, 11, 1.3, INK);
  // Glowing golden cat eyes + vertical slit pupils
  halo(g, -7.5, -10, 11, '255,224,102', 0.52);
  halo(g, 7.5, -10, 11, '255,224,102', 0.52);
  cut(g, oval(-7.5, -10, 4.8, 4.2), '#ffe066', { depth: 0, rim: 0, wash: 0.15 });
  cut(g, oval(7.5, -10, 4.8, 4.2), '#ffe066', { depth: 0, rim: 0, wash: 0.15 });
  cut(g, oval(-7.5, -10, 1.4, 3.6), INK, { depth: 0, rim: 0 });
  cut(g, oval(7.5, -10, 1.4, 3.6), INK, { depth: 0, rim: 0 });
  dot(g, -9, -11.5, 1.1, '#fffdf4');
  dot(g, 6, -11.5, 1.1, '#fffdf4');
  // Little paws on counter
  cut(g, oval(-8, 26, 5.2, 3.8), '#3b3559', { depth: 1.5 });
  cut(g, oval(8, 26, 5.2, 3.8), '#3b3559', { depth: 1.5 });
  g.restore();
}

function drawLobbyGhostsFront(g) {
  // Corner cobweb filigree
  line(g, 'M12 10 L58 10 M12 10 L48 42 M12 10 L26 56 M20 30 Q34 26 40 10 M24 44 Q42 36 52 10', RIM, 0.9, 0.28);
  line(g, 'M348 10 L302 10 M348 10 L312 42 M348 10 L334 56 M340 30 Q326 26 320 10', RIM, 0.9, 0.28);
  drawDustMotes(g, 232, 16, '#eef6ff');
  drawShadowBoxFrame(g, { pillarColor: '#231838', seed: 235 });
}

// =========================================================================
// SCENE 3: devil_contract — Reuses devilParlorBackdrop + devilPortrait!
// =========================================================================
function drawDevilContractBack(g) {
  // Reuse the baked 360x240 Devil Parlor from src/art/devil.js
  const parlor = devilParlorBackdrop();
  g.fillStyle = '#26162e';
  g.fillRect(0, 0, W, H);
  g.drawImage(parlor.canvas, 0, 0, DEVIL_PARLOR_SIZE.w, DEVIL_PARLOR_SIZE.h);
  // Seamless lower desk extension for the extra 20px height
  cut(g, rect(-4, 232, W + 8, 32, 301, 0.25), '#3c1d28', { depth: 2, to: '#22101a' });
  line(g, `M14 242 H${W - 14}`, PAL.brass, 1.0, 0.35);
}

function drawDevilContractMid(g) {
  // Warm ember spotlight behind the Devil Creditor
  halo(g, 180, 114, 96, '255,196,120', 0.44);

  // Reuse the baked 120x132 Devil Bust from src/art/devil.js (scaled slightly to 144x158)
  const bust = devilPortrait();
  const bw = Math.round(DEVIL_PORTRAIT_SIZE.w * 1.18);
  const bh = Math.round(DEVIL_PORTRAIT_SIZE.h * 1.18);
  g.drawImage(bust.canvas, (W - bw) / 2, 34, bw, bh);

  // Foreground Soul Contract Book held out by the Devil (crimson leather + gold 5-seal cover)
  g.save();
  g.translate(180, 200);
  g.rotate(-0.04);
  halo(g, 0, 0, 74, '255,210,130', 0.38);
  // Book pages block edge
  cut(g, round(-56, -26, 114, 56, 6), PAL.cream, { depth: 5, to: '#d7c199', seed: 305 });
  // Crimson leather cover
  cut(g, round(-58, -32, 112, 54, 6), '#8f2540', { depth: 5, to: '#541226', seed: 306 });
  // Gold stitched spine & corner clasps
  cut(g, rect(-58, -32, 14, 54, 307, 0.2), '#5c1428', { depth: 1.5 });
  line(g, 'M-44 -30 V20', PAL.brass, 1.6, 0.85);
  line(g, 'M-38 -25 H46 V15 H-38 Z', PAL.brass, 1.2, 0.72);
  // Brass corner brackets
  for (const [cx, cy] of [[44, -28], [44, 14]]) {
    cut(g, round(cx, cy, 8, 6, 1.5), PAL.brass, { depth: 1 });
  }
  // 5 empty golden seal slots arrayed across the cover
  for (let i = 0; i < 5; i++) {
    const sx = -26 + i * 16;
    const sy = -4;
    cut(g, oval(sx, sy, 6.2, 6.2), '#541226', { depth: 1, rim: 0.45 });
    line(g, `M${sx - 5.2} ${sy} a5.2 5.2 0 1 0 10.4 0 a5.2 5.2 0 1 0 -10.4 0`, PAL.brass, 1.2, 0.9);
  }
  g.fillStyle = '#ffe9b8';
  g.font = '700 8.5px "Sarabun", "Noto Sans Thai", sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText('สัญญาวิญญาณ 5 งวด', 5, -17);
  g.restore();
}

function drawDevilContractFront(g) {
  // Subtle crimson velvet curtain side frames + warm floating embers
  for (const [cx, k] of [[0, 1], [W, -1]]) {
    const xMin = Math.min(cx, cx + 28 * k);
    cut(g, path(`M${cx} 0 H${cx + 28 * k} Q${cx + 20 * k} 115 ${cx + 12 * k} 260 H${cx} Z`, xMin, 0, 28, H), '#5c182d', { depth: 5, to: '#330c1a', seed: 312 + cx });
  }
  drawDustMotes(g, 315, 14, '#ffd98a');
  drawShadowBoxFrame(g, { pillarColor: '#26142c', seed: 316 });
}

// =========================================================================
// SCENE 4: contract_stamp — Close-Up Contract Parchment + Red Wax Seal
// =========================================================================
function drawContractStampBack(g) {
  // Candlelit mahogany desk surface
  cut(g, rect(0, 0, W, H, 401, 0.2), '#47232c', { depth: 0, rim: 0, to: '#21101a' });
  halo(g, 180, 128, 165, '255,198,124', 0.34);

  // Corner rolled scroll & antique brass inkpot
  cut(g, round(18, 22, 54, 16, 6), '#ead9b7', { depth: 3, to: '#c7b086', seed: 402 });
  cut(g, rect(41, 22, 8, 16, 403), '#9b2c46', { depth: 0, rim: 0 });
  cut(g, round(296, 28, 34, 26, 6), '#2a1f3f', { depth: 3, to: '#191229', seed: 404 });
  cut(g, rect(303, 21, 20, 8, 405), PAL.brass, { depth: 2 });
  dot(g, 313, 25, 4, '#5e2338', 0.9);
}

function drawContractStampMid(g) {
  // Large tilted cream parchment contract sheet
  g.save();
  g.translate(180, 134);
  g.rotate(-0.025);
  cut(g, rect(-122, -104, 244, 208, 410, 0.9), PAL.cream, { depth: 6, to: '#e1cda6' });
  // Decorative double border
  line(g, 'M-112 -94 H112 V94 H-112 Z', '#b89464', 1.2, 0.72);
  line(g, 'M-108 -90 H108 V90 H-108 Z', '#b89464', 0.7, 0.45);

  // Crimson header ribbon
  cut(g, round(-92, -82, 184, 24, 5), '#9b2c46', { depth: 2, to: '#6d1b31', seed: 411 });
  g.fillStyle = '#fff8ee';
  g.font = '700 12px "Sarabun", "Noto Sans Thai", sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText('สัญญาเช่าโรงแรมผีสิง', 0, -70);

  // Two clear quota badges: Money 5M & Fear 5M
  cut(g, round(-92, -48, 86, 30, 7), '#f9efdc', { depth: 1.5, to: '#ead8b8' });
  cut(g, round(6, -48, 86, 30, 7), '#f0e6f5', { depth: 1.5, to: '#dfd0ec' });
  // Gold coin emblem
  cut(g, oval(-74, -33, 9, 9), '#e8b343', { depth: 1 });
  dot(g, -74, -33, 4.5, '#fff3c4', 0.7);
  // Purple fear emblem
  cut(g, oval(24, -33, 9, 9), '#684a94', { depth: 1 });
  dot(g, 21.5, -34, 1.5, '#fff8ee');
  dot(g, 26.5, -34, 1.5, '#fff8ee');

  g.fillStyle = INK;
  g.font = '800 12px "Sarabun", "Noto Sans Thai", sans-serif';
  g.textAlign = 'left';
  g.fillText('เงิน 5 ล้าน', -60, -32.5);
  g.fillText('กลัว 5 ล้าน', 38, -32.5);

  // 5-Seal Track row (1st stamped crimson, 2-5 waiting brass)
  for (let i = 0; i < 5; i++) {
    const sx = -76 + i * 38;
    const sy = 4;
    if (i === 0) {
      cut(g, oval(sx, sy, 13, 13), '#b32d48', { depth: 2, to: '#78192e' });
      dot(g, sx, sy, 6, '#f6c85e', 0.9);
    } else {
      cut(g, oval(sx, sy, 12, 12), '#efe0c2', { depth: 1, rim: 0.4 });
      line(g, `M${sx - 10} ${sy} a10 10 0 1 0 20 0 a10 10 0 1 0 -20 0`, PAL.brass, 1.4, 0.85);
      g.fillStyle = '#8f6b36';
      g.font = '700 10px "Sarabun", "Noto Sans Thai", sans-serif';
      g.textAlign = 'center';
      g.fillText(String(i + 1), sx, sy + 0.5);
    }
  }

  // Contract ruled lines + signature dotted line
  line(g, 'M-90 34 H88 M-90 48 H64', '#9c8369', 1.2, 0.52);
  g.save();
  g.setLineDash([4, 4]);
  line(g, 'M-90 74 H18', INK, 1.5, 0.72);
  g.restore();
  g.fillStyle = '#6b5349';
  g.font = '600 9.5px "Sarabun", "Noto Sans Thai", sans-serif';
  g.textAlign = 'left';
  g.fillText('ลงชื่อผู้จัดการ:', -90, 63);
  g.restore();
}

function drawContractStampFront(g) {
  // Dramatic stamped crimson wax seal on lower-right of contract + golden impact rays
  const sx = 248, sy = 194;
  halo(g, sx, sy, 48, '255,198,116', 0.45);
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4 + 0.2;
    line(
      g,
      `M${sx + Math.cos(a) * 28} ${sy + Math.sin(a) * 28} L${sx + Math.cos(a) * 40} ${sy + Math.sin(a) * 40}`,
      '#ffe08a',
      2.0,
      0.85,
    );
  }
  // Scalloped paper-cut wax seal blob
  const pts = [];
  for (let i = 0; i < 14; i++) {
    const a = (i * Math.PI * 2) / 14;
    const rad = i % 2 ? 25 : 22;
    pts.push([sx + Math.cos(a) * rad, sy + Math.sin(a) * rad]);
  }
  cut(g, cutPoly(pts, 420, 0.6, 8), '#b52845', { depth: 5, to: '#6f142a' });
  cut(g, oval(sx, sy, 16.5, 16.5), '#961e38', { depth: 1.5, rim: 0.7 });
  // Embossed mini hotel bell icon inside wax seal
  cut(g, path(`M${sx - 7} ${sy + 4} Q${sx - 6} ${sy - 6} ${sx} ${sy - 6} Q${sx + 6} ${sy - 6} ${sx + 7} ${sy + 4} Z`, sx - 7, sy - 6, 14, 10), '#f6d179', { depth: 1 });
  dot(g, sx, sy + 6, 2.0, '#f6d179');

  // Crisp feather quill pen poised at the signature line
  g.save();
  g.translate(158, 198);
  g.rotate(-0.48);
  cut(g, path('M0 0 L8 -4 L44 -14 Q64 -18 82 -10 Q66 0 42 4 L8 3 Z', 0, -18, 82, 24), '#faf3e4', { depth: 4, to: '#dcd0b8', seed: 422 });
  line(g, 'M0 0 L76 -11', PAL.brass, 1.8, 0.92);
  cut(g, path('M-8 2 L2 -2 L3 3 Z', -8, -2, 11, 5), PAL.brass, { depth: 1 });
  g.restore();

  drawDustMotes(g, 425, 12, '#ffe5a3');
  drawShadowBoxFrame(g, { pillarColor: '#251422', seed: 426 });
}

// =========================================================================
// Public API (Lazy-Bake per scene + DOM Helper + Cache Release)
// =========================================================================
const SCENE_DRAWERS = Object.freeze({
  hotel_exterior: [drawHotelExteriorBack, drawHotelExteriorMid, drawHotelExteriorFront],
  lobby_ghosts: [drawLobbyGhostsBack, drawLobbyGhostsMid, drawLobbyGhostsFront],
  devil_contract: [drawDevilContractBack, drawDevilContractMid, drawDevilContractFront],
  contract_stamp: [drawContractStampBack, drawContractStampMid, drawContractStampFront],
});

/**
 * Lazy-bakes the 3 paper-cut layers (back, mid, front) for one cutscene slide.
 * Reuses cached data URLs until clearIntroCutsceneCache() is called.
 */
export function renderIntroCutsceneScene(sceneKey) {
  const key = SCENE_DRAWERS[sceneKey] ? sceneKey : 'hotel_exterior';
  let cached = sceneCache.get(key);
  if (!cached) {
    const [drawBack, drawMid, drawFront] = SCENE_DRAWERS[key];
    const back = bakeLayer(key, 'back', drawBack);
    const mid = bakeLayer(key, 'mid', drawMid);
    const front = bakeLayer(key, 'front', drawFront);
    cached = Object.freeze({
      sceneKey: key,
      width: W,
      height: H,
      back,
      mid,
      front,
      layers: Object.freeze({ back, mid, front }),
    });
    sceneCache.set(key, cached);
  }
  return cached;
}

/**
 * Convenience DOM helper: applies the 3 layers onto <img> elements with
 * data-intro-layer="back|mid|front" inside stageEl.
 */
export function applyIntroCutsceneScene(stageEl, sceneKey) {
  const scene = renderIntroCutsceneScene(sceneKey);
  if (stageEl) {
    stageEl.dataset.scene = scene.sceneKey;
    for (const name of ['back', 'mid', 'front']) {
      const img = stageEl.querySelector(`[data-intro-layer="${name}"]`);
      if (img && img.src !== scene[name]) img.src = scene[name];
    }
  }
  return scene;
}

// =========================================================================
// CLOSED BOOK COVER (230x420 -> 460x840 @2x) — Crimson Leather & Gold Crest
// =========================================================================
function drawBookCover(g) {
  const { w: cw, h: ch } = INTRO_COVER_SIZE;

  // Crimson-burgundy leather hardcover base
  cut(g, rect(0, 0, cw, ch, 501, 0.2), '#6c1e34', { depth: 0, rim: 0.4, to: '#370b1a', wash: 0.9, grain: 0.65 });
  halo(g, cw * 0.54, ch * 0.44, 125, '255,196,120', 0.22);

  // Left stitched leather spine + 4 raised binding ribs
  cut(g, rect(0, 0, 20, ch, 502, 0.15), '#421022', { depth: 3, rim: 0.3, to: '#260814' });
  line(g, `M20 0 V${ch}`, PAL.brass, 1.3, 0.7);
  for (const ry of [66, 156, 254, 344]) {
    cut(g, round(1, ry - 6, 18, 12, 3), '#59172d', { depth: 1.5, to: '#2e0a18' });
    line(g, `M3 ${ry} H17`, PAL.brass, 0.9, 0.55);
  }

  // Ornate double brass border frame
  line(g, `M30 18 H${cw - 14} V${ch - 18} H30 Z`, PAL.brass, 1.7, 0.85);
  line(g, `M36 24 H${cw - 20} V${ch - 24} H36 Z`, PAL.brass, 0.9, 0.55);

  // Brass corner brackets on all 4 inner corners
  const corner = (x, y, dx, dy) => {
    cut(g, cutPoly([[x, y], [x + dx * 20, y], [x + dx * 15, y + dy * 6], [x + dx * 6, y + dy * 6], [x + dx * 6, y + dy * 15], [x, y + dy * 20]], (x + y) | 0, 0.2, 10), PAL.brass, { depth: 1.5, to: '#9e6d24', wash: 0.4 });
    dot(g, x + dx * 4.5, y + dy * 4.5, 1.5, '#fff4cf');
  };
  corner(28, 16, 1, 1);
  corner(cw - 12, 16, -1, 1);
  corner(28, ch - 16, 1, -1);
  corner(cw - 12, ch - 16, -1, -1);

  // Top gold title banner (centered inside safe frame)
  const cx = 123;
  cut(g, round(cx - 76, 56, 152, 40, 7), '#4d1226', { depth: 2.5, to: '#330a18', seed: 505 });
  line(g, `M${cx - 70} 62 H${cx + 70} M${cx - 70} 90 H${cx + 70}`, PAL.brass, 1.0, 0.72);
  g.fillStyle = '#ffe9b2';
  g.font = '800 15.5px "Sarabun", "Noto Sans Thai", sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText('สัญญาโรงแรมผีสิง', cx, 76);

  // Central embossed arched medallion with Haunted Hotel silhouette + crescent moon
  halo(g, cx, 194, 68, '255,212,134', 0.28);
  cut(g, path(`M${cx - 52} 252 V174 Q${cx - 52} 126 ${cx} 126 Q${cx + 52} 126 ${cx + 52} 174 V252 Z`, cx - 52, 126, 104, 126), PAL.brass, { depth: 3.5, to: '#9f6e24', seed: 508 });
  cut(g, path(`M${cx - 46} 246 V176 Q${cx - 46} 132 ${cx} 132 Q${cx + 46} 132 ${cx + 46} 176 V246 Z`, cx - 46, 132, 92, 114), '#231b3d', { depth: 0, rim: 0, to: '#141028' });
  // Glowing moon inside crest
  halo(g, cx + 20, 158, 20, '255,232,174', 0.45);
  cut(g, oval(cx + 20, 158, 10.5, 10.5), '#f7dfa2', { depth: 1.5, wash: 0.35 });
  // Miniature paper-cut haunted hotel silhouette inside crest
  cut(g, rect(cx - 26, 190, 52, 54, 510, 0.5), '#554270', { depth: 2, to: '#35274c' });
  cut(g, cutPoly([[cx - 32, 192], [cx - 20, 168], [cx + 20, 168], [cx + 32, 192]], 511, 0.5), '#9a4657', { depth: 2, to: '#672a3e' });
  cut(g, cutPoly([[cx - 8, 169], [cx, 150], [cx + 8, 169]], 512, 0.3), '#672a3e', { depth: 1.5 });
  for (const [wx, wy] of [[cx - 15, 200], [cx + 5, 200], [cx - 15, 218], [cx + 5, 218]]) {
    cut(g, round(wx, wy, 10, 12, 2), '#ffd57e', { depth: 0.5, rim: 0, wash: 0.25 });
  }
  cut(g, path(`M${cx - 7} 244 V226 Q${cx - 7} 219 ${cx} 219 Q${cx + 7} 219 ${cx + 7} 226 V244 Z`, cx - 7, 219, 14, 25), '#f5be62', { depth: 0, rim: 0 });

  // 5 tiny golden seal stars under the medallion
  for (let i = 0; i < 5; i++) {
    const sx = cx - 40 + i * 20;
    dot(g, sx, 274, 4.0, PAL.brass, 0.9);
    dot(g, sx, 274, 1.7, '#fff4cf', 0.9);
  }

  // Subtitle plate
  g.fillStyle = '#f2d9a2';
  g.font = '700 10.5px "Sarabun", "Noto Sans Thai", sans-serif';
  g.fillText('OOPS! HAUNTED HOTEL', cx, 298);
  line(g, `M${cx - 58} 312 H${cx + 58}`, PAL.brass, 1.0, 0.55);

  // Right-edge leather clasp + crimson wax seal locking the book
  cut(g, round(cw - 38, 202, 40, 22, 6), '#4a1124', { depth: 3.5, to: '#2a0815', seed: 515 });
  line(g, `M${cw - 34} 207 H${cw - 4} M${cw - 34} 219 H${cw - 4}`, PAL.brass, 0.9, 0.65);
  cut(g, oval(cw - 30, 213, 12.5, 12.5), '#b82947', { depth: 3, to: '#72152b' });
  cut(g, oval(cw - 30, 213, 8, 8), '#991e39', { depth: 1, rim: 0.65 });
  dot(g, cw - 30, 213, 2.8, '#f8d580', 0.95);
}

/**
 * Lazy-bakes the closed leather-bound storybook cover (260x360 -> 520x720 @2x).
 */
export function renderIntroBookCover() {
  if (!coverCacheUrl) {
    coverCacheUrl = bakeLayer('book_cover', 'front', drawBookCover, INTRO_COVER_SIZE.w, INTRO_COVER_SIZE.h);
  }
  return coverCacheUrl;
}

/**
 * Releases cutscene-only offscreen canvases & Pixi textures after cutscene ends.
 * Safe for replay: increments cacheGen so future replay re-bakes cleanly.
 * Never destroys shared textures from src/art/devil.js.
 */
export function clearIntroCutsceneCache() {
  sceneCache.clear();
  coverCacheUrl = null;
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
