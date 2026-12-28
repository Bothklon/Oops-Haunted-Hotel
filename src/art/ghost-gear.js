// Ghost wardrobe art: 8 headwear + 8 charms. Art only: prices, skills and saves live in data/ and src/logic/.
// On the building each piece is ONE shared baked texture placed on an anchor, so 18 dressed ghosts still
// use at most 16 small gear textures (no texture per combination, no runtime filters).
import { INK, RIM, S, bake, canvas, cut, dot, halo, line, oval, path, rect, round, sprite } from './paint.js';
import { PAL, GHOST_SIZE, GHOST_VARIANTS, ghost } from './pieces.js';
import { ghostPortrait } from './counter-portraits.js';

const flame = (g, x, y, k = 1, teal = false) => {
  halo(g, x, y, 8 * k, teal ? '130,240,214' : '255,206,120', 0.6);
  cut(g, path(`M${x} ${y - 5 * k} Q${x + 3.6 * k} ${y} ${x} ${y + 3 * k} Q${x - 3.6 * k} ${y} ${x} ${y - 5 * k} Z`, x - 3 * k, y - 5 * k, 6 * k, 8 * k), teal ? '#8df0d6' : '#ffc85a', { depth: 0, rim: 0, wash: 0.2, grain: 0.2 });
  dot(g, x, y + 0.8 * k, 1.1 * k, '#fffbe6', 1, 1.7 * k);
};
const note = (g, x, y) => { dot(g, x, y, 2, PAL.brass, 1, 1.6); line(g, `M${x + 1.7} ${y} v-7.5 l3.6 1.4`, PAL.brass, 1.4); };

// w/h = box; ax/ay = point that sits on the ghost anchor (brim centre for hats, grip for charms).
// hat(): 28 px brim inside a 44 x 40 box. charm(): 32 x 36 box.
const hat = (draw, o) => ({ slot: 'head', w: 44, h: 40, ax: 22, ay: 31, draw, ...o });
const charm = (draw, o) => ({ slot: 'charm', w: 32, h: 36, ax: 16, ay: 20, draw, ...o });

export const GHOST_GEAR_ART = {
  // ---- headwear ----
  head_butler: hat((g) => { // bowler, wine band, brass pin
    cut(g, oval(22, 31, 15.5, 4), '#2f2946', { depth: 3 });
    cut(g, path('M11.5 30 Q10 13 22 12.5 Q34 13 32.5 30 Q22 34 11.5 30 Z', 11, 12, 22, 21), '#40385c', { depth: 1 });
    cut(g, path('M11.4 25 Q22 29 32.6 25 L32.6 30 Q22 34 11.4 30 Z', 11, 25, 22, 8), '#a03a50', { depth: 0 });
    cut(g, oval(29, 28.6, 2.4, 2.4), PAL.brass, { depth: 1 });
  }),
  head_nightcap: hat((g) => {
    cut(g, path('M9 30 Q11 11 24 9 Q37 9 39 25 Q34 18 30.5 20 L35 30 Z', 9, 9, 30, 21), '#6f7fb8', { depth: 3 });
    line(g, 'M12.5 21 Q21 17 31 21 M17 14 Q25 11.5 32 16', RIM, 2, 0.7);
    cut(g, round(7.5, 26.5, 29, 7, 3.5), '#f4ead8', { depth: 2, wash: 0.4 });
    cut(g, oval(38.6, 27, 4.2, 4.2), '#f4ead8', { depth: 2, wash: 0.4 });
  }),
  head_detective: hat((g) => { // deerstalker
    cut(g, path('M10 30 Q9 14 22 13 Q35 14 34 30 Z', 10, 13, 24, 17), '#b58a5a', { depth: 3 });
    line(g, 'M16 15 Q14 22 15 30 M28 15 Q30 22 29 30 M22 13 V30 M11 22 Q22 18 33 22', '#6e4a3a', 1.3, 0.6);
    cut(g, path('M9 28 Q6 17 16 14.5 Q18.5 20 16.5 28 Z', 7, 14, 12, 14), '#9a7046', { depth: 2 });
    cut(g, path('M35 28 Q38 17 28 14.5 Q25.5 20 27.5 28 Z', 25, 14, 12, 14), '#9a7046', { depth: 2 });
    cut(g, path('M22 13 L15 9 L15.5 16.5 Z', 15, 9, 7, 8), '#a03a50', { depth: 1 });
    cut(g, path('M22 13 L29 9 L28.5 16.5 Z', 22, 9, 7, 8), '#a03a50', { depth: 1 });
    cut(g, path('M8 28.5 Q22 23.5 36 28.5 Q42 34 37 35.5 Q22 30 7 35.5 Q2 34 8 28.5 Z', 4, 25, 36, 11), '#a67a4c', { depth: 2 });
  }),
  head_guard: hat((g) => { // night watchman cap
    cut(g, path('M6 20 Q9 10.5 22 10 Q35 10.5 38 20 L32.5 27 H11.5 Z', 6, 10, 32, 17), '#3f5378', { depth: 3 });
    cut(g, path('M11 24.5 Q22 21.5 33 24.5 V30.5 Q22 28 11 30.5 Z', 11, 22, 22, 8), '#2a3350', { depth: 1 });
    line(g, 'M11.5 30 Q22 27.4 32.5 30', PAL.brass, 1.4);
    cut(g, path('M9.5 30.5 Q22 26.5 34.5 30.5 Q32 37 22 37 Q12 37 9.5 30.5 Z', 9, 28, 25, 9), '#22203a', { depth: 2 });
    line(g, 'M14 33.4 Q19 31.4 25 31.8', RIM, 1.2, 0.55);
    cut(g, path('M22 14.5 L27 16.5 Q27 22.5 22 24.5 Q17 22.5 17 16.5 Z', 17, 14, 10, 10), PAL.brass, { depth: 1 });
  }),
  head_candlecrown: hat((g) => {
    for (const [x, y] of [[11.5, 17], [22, 13.5], [32.5, 17]]) {
      cut(g, rect(x - 2.3, y, 4.6, 14, 21), '#f2e4c8', { depth: 2, wash: 0.4 });
      flame(g, x, y - 3.4, 0.95);
    }
    cut(g, path('M7 25 L11.5 28 L16.5 24 L22 28 L27.5 24 L32.5 28 L37 25 L35 34 Q22 37.5 9 34 Z', 7, 24, 30, 13), PAL.brass, { depth: 3 });
    dot(g, 22, 32, 1.9, '#a03a50'); dot(g, 14, 31.4, 1.2, '#a03a50'); dot(g, 30, 31.4, 1.2, '#a03a50');
  }),
  head_horns: hat((g) => {
    for (const m of [0, 1]) {
      g.save();
      if (m) { g.translate(44, 0); g.scale(-1, 1); }
      cut(g, path('M9.5 32 Q-1 20 7.5 5.5 Q8.5 19 19.5 28 Z', 3, 5, 17, 27), '#b23c4c', { depth: 3, seed: 31 });
      line(g, 'M6.2 23.5 Q9.5 22 11 20.8 M4.9 18.4 Q7.6 17.6 8.9 16.4', '#6b2234', 1.4, 0.7);
      g.restore();
    }
    line(g, 'M10 31.5 Q22 26.5 34 31.5', '#2f2946', 3);
  }),
  head_maestro: hat((g) => { // tall top hat with a brass note
    cut(g, oval(22, 31, 15.5, 4), '#4f3260', { depth: 3 });
    cut(g, path('M12.5 30.5 L10.5 8 Q22 4.5 33.5 8 L31.5 30.5 Q22 34 12.5 30.5 Z', 10, 5, 23, 28), '#6a4580', { depth: 1 });
    cut(g, oval(22, 7.8, 11.4, 2.6), '#7d5794', { depth: 0 });
    cut(g, path('M12 24 Q22 28 32 24 L31.5 30 Q22 34 12.5 30 Z', 12, 24, 20, 9), '#f2e4c8', { depth: 0, wash: 0.5 });
    note(g, 20, 20.5);
  }),
  head_veil: { slot: 'head', w: 60, h: 66, ax: 30, ay: 21, draw: (g) => { // open in front: never hides the face
    g.save(); g.globalAlpha = 0.86;
    cut(g, path('M4 60 Q3 12 30 9 Q57 12 56 60 Q52 54 47 61 Q44 55 42 59 Q48 26 30 21 Q12 26 18 59 Q16 55 13 61 Q8 54 4 60 Z', 4, 9, 52, 52), '#ece6f4', { depth: 3, wash: 0.5 });
    g.restore();
    line(g, 'M10 52 Q9 26 20 17 M50 52 Q51 26 40 17', '#a99cc4', 1.1, 0.6);
    for (const [x, y, r, c] of [[18, 18.5, 3.6, '#8b3450'], [24, 15.5, 4, '#e9c9cf'], [30.5, 14.5, 4.6, '#a03a50'], [37, 15.8, 4, '#e9c9cf'], [42.5, 18.8, 3.6, '#8b3450']]) {
      cut(g, oval(x, y, r, r * 0.92), c, { depth: 1 });
      line(g, `M${x - r * 0.45} ${y} q${r * 0.45} ${-r * 0.7} ${r * 0.9} 0 q${-r * 0.4} ${r * 0.6} ${-r * 0.6} ${r * 0.05}`, INK, 0.8, 0.45);
    }
  } },
  // ---- charms ----
  charm_bell: charm((g) => {
    cut(g, round(13.6, 3, 4.8, 11, 2.2), '#7a5146', { depth: 2 });
    dot(g, 16, 29.5, 2.6, '#8a6126');
    cut(g, path('M6.5 28 Q10 24.5 10 19 Q10.5 12.5 16 12.5 Q21.5 12.5 22 19 Q22 24.5 25.5 28 Q16 31 6.5 28 Z', 6, 12, 19, 18), PAL.brass, { depth: 3 });
    line(g, 'M9.6 24.5 Q16 26.5 22.4 24.5', '#8a6126', 1.2, 0.7);
    line(g, 'M13 17 Q12.4 20 12.4 22', '#fff3cf', 1.6, 0.85);
    line(g, 'M27 15 q3 3 2 7 M5 15 q-3 3 -2 7', PAL.brass, 1.3, 0.9);
  }),
  charm_coffee: charm((g) => {
    cut(g, oval(15, 29, 13, 3.6), '#f2e4d6', { depth: 3 });
    line(g, 'M23.5 18 Q31 17.5 29 22.5 Q27.5 25.5 22 25', '#f2e4d6', 2.6);
    cut(g, path('M5.5 15 H24.5 Q24.5 28.5 15 28.5 Q5.5 28.5 5.5 15 Z', 5, 15, 19, 14), '#f6ecdf', { depth: 2 });
    line(g, 'M7 21.5 Q15 24.5 23 21.5', '#a03a50', 2);
    cut(g, oval(15, 15.2, 9.5, 2.8), '#3a2430', { depth: 0 });
    line(g, 'M11 11 q-2.4 -3 0 -5 q2 -2 0 -4 M18 11 q-2.4 -3 0 -5 q2 -2 0 -4', '#e6f2ee', 1.7, 0.8);
  }),
  charm_magnifier: charm((g) => {
    line(g, 'M19.5 20 L27 31', '#5a3640', 5.4); line(g, 'M19.5 20 L21.5 23', PAL.brass, 5);
    cut(g, oval(13, 12.5, 10.5, 10.5), PAL.brass, { depth: 3 });
    cut(g, oval(13, 12.5, 7.9, 7.9), '#bfe2ea', { depth: 0, wash: 0.5 });
    line(g, 'M8 12 Q8.5 7.8 12.6 7.2', '#ffffff', 1.9, 0.9);
  }),
  charm_keys: charm((g) => {
    line(g, 'M9 9 a7 7 0 1 1 14 0 a7 7 0 1 1 -14 0', '#8a6126', 3.4); line(g, 'M9 9 a7 7 0 1 1 14 0 a7 7 0 1 1 -14 0', PAL.brass, 2);
    for (const [r, c] of [[0.5, '#9aa3b8'], [-0.5, '#b8743e'], [0, '#e0b454']]) {
      g.save(); g.translate(16, 15); g.rotate(r);
      cut(g, oval(0, 2.6, 3.8, 3.6), c, { depth: 2 }); dot(g, 0, 2.4, 1.5, INK, 0.8);
      cut(g, path('M-1.3 5.6 H1.3 V17 H5 V14.6 H3.6 V12.8 H1.3 Z', -1.3, 5, 6, 12), c, { depth: 1 });
      g.restore();
    }
  }),
  charm_candelabra: charm((g) => {
    line(g, 'M16 14 V31 M5.5 15 Q6 23 16 23 Q26 23 26.5 15', '#8a6126', 3.6); line(g, 'M16 14 V31 M5.5 15 Q6 23 16 23 Q26 23 26.5 15', PAL.brass, 2.2);
    cut(g, path('M8.5 34 Q10 30 16 29.5 Q22 30 23.5 34 Z', 8, 29, 15, 5), PAL.brass, { depth: 2 });
    for (const [x, y] of [[5.5, 9], [16, 7], [26.5, 9]]) {
      cut(g, rect(x - 1.9, y, 3.8, 6.4, 23), '#f2e4c8', { depth: 1, wash: 0.4 });
      cut(g, oval(x, y + 7, 3.2, 1.3), PAL.brass, { depth: 1 });
      flame(g, x, y - 2.6, 0.72);
    }
  }),
  charm_chains: charm((g) => { // shackle, links, iron ball
    line(g, 'M20 8 a5 5 0 1 1 9 2', '#565d78', 4); line(g, 'M20 8 a5 5 0 1 1 9 2', '#a9b1c8', 2);
    for (const [x, y, r] of [[21.5, 13, 0.6], [18.5, 17, -0.7], [15.5, 20.5, 0.6]]) {
      g.save(); g.translate(x, y); g.rotate(r + 0.7);
      line(g, 'M-1.6 -3 Q0 -4.6 1.6 -3 V3 Q0 4.6 -1.6 3 Z', '#565d78', 2.6); line(g, 'M-1.6 -3 Q0 -4.6 1.6 -3 V3 Q0 4.6 -1.6 3 Z', '#b9c0d4', 1.3);
      g.restore();
    }
    cut(g, oval(10.5, 26, 8, 8), '#5b6280', { depth: 3 });
    dot(g, 7.6, 22.8, 2, '#dfe4f0', 0.65);
  }),
  charm_baton: charm((g) => {
    line(g, 'M9 29 L25 6', INK, 3.6, 0.55); line(g, 'M9 29 L25 6', '#fbf3e2', 2.3);
    cut(g, oval(8.6, 29.4, 3.6, 5.2, 0.62), '#a03a50', { depth: 2 });
    note(g, 7, 14); note(g, 24, 22);
    line(g, 'M26 1.5 v3 M29.5 5.5 h-3 M30 1.8 l-2 2', '#ffe7a8', 1.2);
  }),
  charm_lantern: charm((g) => {
    halo(g, 16, 20, 15.5, '130,240,214', 0.42);
    line(g, 'M10 10 Q16 -2 22 10', PAL.brass, 1.8);
    cut(g, path('M7 13.5 L16 6.5 L25 13.5 Z', 7, 6, 18, 7), '#3d6a72', { depth: 2 });
    cut(g, path('M9 13.5 H23 L24.5 28 H7.5 Z', 7, 13, 17, 15), '#1f3b48', { depth: 2 });
    flame(g, 16, 21.5, 1.25, true);
    line(g, 'M12.4 14 L11.6 28 M19.6 14 L20.4 28', PAL.brass, 1.3);
    cut(g, round(6.5, 27.2, 19, 4.4, 1.8), '#3d6a72', { depth: 2 });
  }),
};
export const GHOST_GEAR_IDS = Object.keys(GHOST_GEAR_ART);
const gearOf = (id, slot) => (GHOST_GEAR_ART[id]?.slot === slot ? GHOST_GEAR_ART[id] : null);

// [x, y, scale, rotation] in ghost() sprite pixels, and in the 120 x 132 portrait.
const ANCHOR = {
  ghost_basic: { head: [23, 12.5, 0.9, -0.06], charm: [40, 35, 0.72], bustHead: [60, 33, 2.05, -0.05], bustCharm: [99, 103, 1.45] },
  ghost_cat: { head: [23, 12.5, 0.62, 0], charm: [36, 41, 0.66], bustHead: [60, 34, 1.5, 0], bustCharm: [96, 109, 1.35] },
  ghost_musicbox: { head: [25, 16, 0.78, -0.05], charm: [42, 41, 0.7], bustHead: [60, 34, 1.85, -0.04], bustCharm: [100, 106, 1.4] },
  ghost_mid: { head: [27, 14, 0.92, 0.05], charm: [45, 42, 0.74], bustHead: [60, 33, 2.05, 0.04], bustCharm: [98, 106, 1.45] },
  ghost_doll: { head: [25, 14.5, 0.84, 0], charm: [41, 42, 0.7], bustHead: [60, 33, 1.95, 0], bustCharm: [99, 107, 1.4] },
  ghost_bellboy: { head: [40, 15, 0.68, 0.06], charm: [8, 43, 0.7], bustHead: [75, 37, 1.5, 0.05], bustCharm: [20, 108, 1.35] },
  ghost_mirror: { head: [29, 15.5, 0.78, 0.05], charm: [47, 45, 0.72], bustHead: [60, 34, 1.95, 0.04], bustCharm: [100, 106, 1.4] },
  ghost_maid: { head: [23, 13.5, 0.84, -0.05], charm: [8.5, 41, 0.72], bustHead: [54, 32, 2, -0.04], bustCharm: [18, 106, 1.4] },
  ghost_boss: { head: [36, 23.5, 0.98, 0], charm: [63, 56, 0.86], bustHead: [60, 34, 2.05, 0], bustCharm: [100, 106, 1.5] },
  ghost_devil: { head: [28, 14, 0.86, 0], charm: [48, 46, 0.76], bustHead: [60, 33, 1.95, 0], bustCharm: [100, 108, 1.4] },
};
const anchorOf = (type) => ANCHOR[type] ?? ANCHOR.ghost_basic;

export function gearPiece(id) {
  const a = GHOST_GEAR_ART[id];
  return a ? bake(`gear-${id}`, a.w, a.h, a.draw) : null;
}

/** Sprites for one ghost, centred like sprite(ghost(..), 0, 0, 0.5, 0.5). Order: body, head, charm.
 *  gear = { head?: id, charm?: id }. Unknown ids and wrong slots are ignored. */
export function dressedGhostSprites(type, variant = 0, gear = {}) {
  const [w, h] = GHOST_SIZE[type] ?? GHOST_SIZE.ghost_basic, at = anchorOf(type);
  const head = gearOf(gear?.head, 'head'), prop = gearOf(gear?.charm, 'charm');
  const place = (id, art, [x, y, k, rot = 0]) => {
    const sp = sprite(gearPiece(id), x - w / 2, y - h / 2, art.ax / art.w, art.ay / art.h);
    sp.scale.set(k); sp.rotation = rot;
    return sp;
  };
  return {
    body: sprite(ghost(type, variant, Boolean(head)), 0, 0, 0.5, 0.5),
    head: head ? place(gear.head, head, at.head) : null,
    charm: prop ? place(gear.charm, prop, at.charm) : null,
  };
}

// ---- DOM images (bounded cache: wardrobe browsing can create many combinations) ----
const urls = new Map();
const URL_LIMIT = 48;
function cachedUrl(key, make) {
  let u = urls.get(key);
  if (u) urls.delete(key); else u = make();
  urls.set(key, u);
  if (urls.size > URL_LIMIT) urls.delete(urls.keys().next().value);
  return u;
}
function drawAt(g, art, [x, y, k, rot = 0]) {
  g.save(); g.translate(x, y); g.rotate(rot); g.scale(k, k); g.translate(-art.ax, -art.ay); art.draw(g); g.restore();
}
/** 120 x 132 bust with gear. The bust is drawn at 84% so tall hats stay inside the frame. */
export function dressedPortraitUrl(type, variant = 0, mood = 'sassy', gear = {}) {
  const v = ((variant | 0) % GHOST_VARIANTS + GHOST_VARIANTS) % GHOST_VARIANTS;
  const head = gearOf(gear?.head, 'head'), prop = gearOf(gear?.charm, 'charm'), at = anchorOf(type);
  return cachedUrl(`p-${type}-${v}-${mood}-${head ? gear.head : ''}-${prop ? gear.charm : ''}`, () => {
    const [c, g] = canvas(120, 132);
    g.translate(9.6, 21.1); g.scale(0.84, 0.84);
    g.drawImage(ghostPortrait(type, v, mood, Boolean(head)).canvas, 0, 0, 120, 132);
    if (head) drawAt(g, head, at.bustHead);
    if (prop) drawAt(g, prop, at.bustCharm);
    return c.toDataURL();
  });
}
/** Small full-body picture, same placement as on the building (for lists and previews). */
export function dressedGhostUrl(type, variant = 0, gear = {}) {
  const [w, h] = GHOST_SIZE[type] ?? GHOST_SIZE.ghost_basic, at = anchorOf(type), pad = 18;
  const head = gearOf(gear?.head, 'head'), prop = gearOf(gear?.charm, 'charm');
  return cachedUrl(`b-${type}-${variant}-${head ? gear.head : ''}-${prop ? gear.charm : ''}`, () => {
    const [c, g] = canvas(w + pad * 2, h + pad * 2);
    g.translate(pad, pad);
    g.drawImage(ghost(type, variant, Boolean(head)).canvas, 0, 0, w, h);
    if (head) drawAt(g, head, at.head);
    if (prop) drawAt(g, prop, at.charm);
    return c.toDataURL();
  });
}
/** Dark paper cut-out + small brass padlock, for pieces that are still locked. */
export function gearSilhouetteUrl(id) {
  const a = GHOST_GEAR_ART[id];
  if (!a) return '';
  return cachedUrl(`s-${id}`, () => {
    const [mask, m] = canvas(56, 56);
    const k = 50 / Math.max(a.w, a.h), size = mask.width;
    m.translate(28 - (a.w * k) / 2, 27 - (a.h * k) / 2); m.scale(k, k); a.draw(m);
    // Drop soft shadows and candle glow, keep only the hard paper outline.
    const px = m.getImageData(0, 0, size, size);
    for (let i = 3; i < px.data.length; i += 4) px.data[i] = Math.max(0, Math.min(255, (px.data[i] - 170) * 4));
    m.putImageData(px, 0, 0);
    const tint = (fill, inset = 0) => { // same outline in one colour; inset > 0 leaves only the top-left edge
      const [c, g] = canvas(56, 56);
      g.drawImage(mask, 0, 0, 56, 56);
      g.globalCompositeOperation = 'source-in'; g.fillStyle = fill(g); g.fillRect(0, 0, 56, 56);
      if (inset) { g.globalCompositeOperation = 'destination-out'; g.drawImage(mask, inset, inset * 1.1, 56, 56); }
      return c;
    };
    const [c, g] = canvas(56, 56);
    g.save();
    g.shadowColor = 'rgba(22,27,51,0.34)'; g.shadowBlur = 5; g.shadowOffsetX = 2; g.shadowOffsetY = 4;
    g.drawImage(tint((t) => { const w = t.createLinearGradient(8, 4, 30, 54); w.addColorStop(0, '#75669a'); w.addColorStop(1, '#40365f'); return w; }), 0, 0, 56, 56);
    g.restore();
    g.drawImage(tint(() => 'rgba(255,248,238,0.75)', 1), 0, 0, 56, 56);
    line(g, 'M41 43 V39.5 a4.5 4.5 0 0 1 9 0 V43', INK, 4.4);
    line(g, 'M41 43 V39.5 a4.5 4.5 0 0 1 9 0 V43', '#cfc6d8', 2.2);
    cut(g, round(38, 42, 15, 11.5, 2.6), PAL.brass, { depth: 1.5 });
    dot(g, 45.5, 46.8, 1.6, INK); line(g, 'M45.5 47 V50', INK, 1.5);
    return c.toDataURL();
  });
}
/** Square 56 px shop icon, drawn sharp at its own size. */
export function gearIconUrl(id) {
  const a = GHOST_GEAR_ART[id];
  if (!a) return '';
  return cachedUrl(`i-${id}`, () => {
    const [c, g] = canvas(56, 56, S);
    const k = 52 / Math.max(a.w, a.h);
    g.translate(28 - (a.w * k) / 2, 28 - (a.h * k) / 2); g.scale(k, k); a.draw(g);
    return c.toDataURL();
  });
}
