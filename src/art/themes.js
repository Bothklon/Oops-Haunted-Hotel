// Phase 1 paper-cut artwork: room theme overlays, phobia medallions, resting tag & match sparks.
// Built on paint.js (pre-baked 2x watercolor paper-cut, zero runtime filters).
// VRAM strategy: 4 transparent 82x82 overlays layered over pieces.room() instead of 140 full room variants.
import { INK, RIM, bake, cut, line, dot, halo, rect, round, oval, path, cutPoly, canvas } from './paint.js';
import { PAL, ROOM, room } from './pieces.js';

export const THEME_PAL = {
  classic:     { accent: '#d9a94a', glow: 0xffc978, trait: null },
  candle:      { accent: '#ff9e5e', glow: 0xff8b4d, trait: 'dark' },
  musicbox:    { accent: '#62a4d8', glow: 0x7cb8ff, trait: 'sound' },
  dollhouse:   { accent: '#d87ea0', glow: 0xff9ec6, trait: 'doll' },
  mirror_hall: { accent: '#66c9b8', glow: 0x7ff5d4, trait: 'mirror' },
};

export const TRAIT_PAL = {
  dark:   { bg: '#3a3366', rim: '#f3c75a' },
  sound:  { bg: '#3f6e8c', rim: '#f4e8d0' },
  doll:   { bg: '#a85572', rim: '#f6dcc4' },
  mirror: { bg: '#4f8f8a', rim: '#d9a94a' },
};

function drawThemeOverlay(g, themeId) {
  if (themeId === 'candle') {
    // Draped gothic indigo valance with gold fringe + wrought-iron candelabra + glowing candle clusters
    cut(g, path('M1 1 H81 V12 Q68 19 56 10 Q41 20 26 10 Q14 19 1 12 Z', 1, 1, 80, 19), '#2f254f', { depth: 3, seed: 201 });
    line(g, 'M2 11 Q14 18 26 9.5 Q41 19 56 9.5 Q68 18 80 11', PAL.brass, 1.2, 0.8);
    // Hanging brass tassels along valance peaks
    for (const tx of [26, 56]) {
      line(g, `M${tx} 10 v5`, PAL.brass, 1.1);
      dot(g, tx, 15.5, 1.4, PAL.brass);
    }
    // Tall wrought-iron 3-arm floor candelabra (left side, clear of guest)
    line(g, 'M15 71 V45 M8 53 q7 4.5 14 0 M10 71 h10', INK, 2);
    for (const [cx, cy, ch] of [[8, 46, 7], [15, 39, 9.5], [22, 46, 7]]) {
      cut(g, rect(cx - 1.7, cy, 3.4, ch, cx), '#f6ebd6', { depth: 1, wash: 0.4, rim: 0.6 });
      halo(g, cx, cy - 2.5, 8.5, '255,168,90', 0.58);
      dot(g, cx, cy - 2.4, 1.6, '#ffbe6b', 1, 2.7);
      dot(g, cx, cy - 1.9, 0.85, '#fff7d6', 1, 1.4);
    }
    // Melted wax cluster on nightstand/mid-floor
    cut(g, rect(47, 57, 3.6, 8, 47), '#f6ebd6', { depth: 1, wash: 0.35 });
    cut(g, rect(51, 60, 3.4, 5.5, 51), '#efe0c2', { depth: 1, wash: 0.35 });
    halo(g, 49, 55, 8, '255,172,96', 0.5);
    dot(g, 48.8, 54.8, 1.3, '#ffbe6b', 1, 2.2);
    dot(g, 52.7, 58, 1.1, '#ffbe6b', 1, 1.8);
    return;
  }

  if (themeId === 'musicbox') {
    // Hanging golden paper musical notes on thin threads + antique brass horn gramophone & music box!
    line(g, 'M20 0 V20 M35 0 V14 M58 0 V23', RIM, 0.75, 0.58);
    for (const [nx, ny] of [[18, 22], [33, 16], [56, 25]]) {
      line(g, `M${nx + 2.5} ${ny} v-7 l4.2 -1.6`, '#d9a94a', 1.4);
      cut(g, oval(nx, ny, 3, 2.2, -0.3), '#f3c75a', { depth: 1, wash: 0.3 });
    }
    // Ornate carved wooden music cabinet (left-center, clear of guest)
    cut(g, rect(6, 54, 19, 16, 211), '#4b3d68', { depth: 2 });
    cut(g, rect(4.5, 52, 22, 3.5, 212), PAL.brass, { depth: 1 });
    // Gleaming vintage brass gramophone horn!
    line(g, 'M15 52 q-2 -6 4 -10', PAL.brass, 2.2);
    cut(g, path('M17 42 Q23 33 29 36 Q30 43 26 48 Q20 47 17 42 Z', 17, 34, 13, 14), '#e8b954', { depth: 2, wash: 0.45 });
    cut(g, oval(27.5, 42, 2.6, 5.2, 0.25), '#7a4d30', { depth: 0, rim: 0 });
    // Subtle sound wave arcs
    line(g, 'M32 39 q2 3 0 6 M35 37 q3 5 0 10', '#d8f0ff', 1, 0.65);
    // Tiny brass wind-up key on side
    line(g, 'M25 59 h4', PAL.brass, 1.5);
    cut(g, oval(30, 59, 2.4, 2.4), PAL.brass, { depth: 1, rim: 0.5 });
    return;
  }

  if (themeId === 'dollhouse') {
    // Pastel-gothic scalloped lace bunting + ornate wall shelf with 3 vintage porcelain dolls + stuffed bunny
    line(g, 'M2 13 Q22 22 42 12 Q62 21 80 11', '#d87ea0', 1.2, 0.78);
    for (const [bx, by, col] of [[12, 16, '#f4e8d0'], [26, 17, '#d87ea0'], [40, 13, '#f3c75a'], [54, 17, '#f4e8d0'], [68, 15, '#8357c4']]) {
      cut(g, cutPoly([[bx - 3.2, by - 1], [bx + 3.2, by - 1], [bx, by + 5.5]], bx, 0.2), col, { depth: 1, wash: 0.35 });
    }
    // Carved wooden doll display shelf (upper-right)
    cut(g, rect(43, 39, 35, 4, 221), '#7a5146', { depth: 2 });
    line(g, 'M47 43 v4.5 M74 43 v4.5', INK, 1.3, 0.55);
    // Three eerie-cute vintage porcelain dolls sitting on shelf
    for (const [dx, dress, hair] of [[50, '#c97b96', '#4a3346'], [61, '#6f8ea8', '#2b2640'], [72, '#d8b468', '#7b4b3a']]) {
      cut(g, cutPoly([[dx - 4.2, 39], [dx - 2.2, 31], [dx + 2.2, 31], [dx + 4.2, 39]], dx, 0.3), dress, { depth: 1 });
      cut(g, oval(dx, 28, 3.6, 3.6), '#f6dcc4', { depth: 1, wash: 0.4 });
      cut(g, path(`M${dx - 3.8} 28 Q${dx - 2.8} 23 ${dx} 23.5 Q${dx + 2.8} 23 ${dx + 3.8} 28 Z`, dx - 3.8, 23, 7.6, 5), hair, { depth: 0 });
      dot(g, dx - 1.2, 28.4, 0.85, INK); dot(g, dx + 1.2, 28.4, 0.85, INK);
    }
    // Giant stitched vintage stuffed bunny propped on left floor
    cut(g, oval(11, 66, 5.2, 5.8), '#e8d8c4', { depth: 2 });
    cut(g, oval(9, 57.5, 1.7, 4.6, -0.22), '#e8d8c4', { depth: 1 });
    cut(g, oval(13, 57.5, 1.7, 4.6, 0.22), '#e8d8c4', { depth: 1 });
    dot(g, 9.6, 64.5, 0.85, INK); dot(g, 12.6, 64.5, 0.85, INK);
    cut(g, path('M8.5 69 L11 70.5 L13.5 69 L13.5 72 L11 70.8 L8.5 72 Z', 8.5, 69, 5, 3), '#c24a64', { depth: 0 });
    return;
  }

  if (themeId === 'mirror_hall') {
    // Grand Victorian standing cheval mirror (center-right) with eerie reflection + crack + brass feet
    line(g, 'M34 61 l-2 8 M52 61 l2 8 M31 69 h5 M50 69 h5', PAL.brass, 1.8);
    cut(g, oval(43, 39, 13.5, 21), PAL.brass, { depth: 3, seed: 231 });
    cut(g, oval(43, 39, 10, 17), '#4f8f8a', { depth: 0, rim: 0, to: '#23424e', seed: 232 });
    // Watercolor diagonal glass sheen
    line(g, 'M36.5 31 L48.5 24 M35.5 43 L50.5 34', '#d8f5ee', 2.3, 0.55);
    // Faint spooky smiling silhouette peeking from inside the mirror!
    dot(g, 43, 37.5, 4.6, '#e4f7f2', 0.28, 5.8);
    dot(g, 41.3, 36.8, 0.9, '#161b33', 0.55);
    dot(g, 44.7, 36.8, 0.9, '#161b33', 0.55);
    line(g, 'M41 40 q2 1.6 4 0', '#161b33', 0.8, 0.5);
    // Hairline crack
    line(g, 'M47.5 28 l-4 7 l3 3 l-5 8.5', INK, 0.95, 0.68);
    // Top crest jewel
    cut(g, oval(43, 17.5, 3.2, 2.3), PAL.plum, { depth: 1, wash: 0.4 });
    // Matching ornate vanity mirror on left wall
    cut(g, oval(13, 52, 6.4, 9.5), PAL.brass, { depth: 2, seed: 235 });
    cut(g, oval(13, 52, 4.5, 7.2), '#5ea09a', { depth: 0, rim: 0, to: '#2b4e5a' });
    line(g, 'M10 50 l5 -3', '#d8f5ee', 1.4, 0.65);
  }
}

// Returns baked Pixi entry { canvas, texture } or null for 'classic' (zero wasted sprite/VRAM).
export function themeOverlay(themeId) {
  if (!themeId || themeId === 'classic' || !THEME_PAL[themeId]) return null;
  return bake(`theme-ov-${themeId}`, ROOM.w, ROOM.h, (g) => drawThemeOverlay(g, themeId));
}

// Pre-baked composite thumbnail (room + theme overlay) for HTML shop sheet.
const previewUrls = new Map();
export function themePreviewUrl(themeId, luxury = 0, variant = 1) {
  const key = `${themeId}-${Math.min(6, luxury)}-${variant}`;
  if (!previewUrls.has(key)) {
    const base = room(variant, luxury);
    const ov = themeOverlay(themeId);
    const [c, g] = canvas(ROOM.w, ROOM.h);
    g.drawImage(base.canvas, 0, 0, ROOM.w, ROOM.h);
    if (ov) g.drawImage(ov.canvas, 0, 0, ROOM.w, ROOM.h);
    previewUrls.set(key, c.toDataURL());
  }
  return previewUrls.get(key);
}

// Tiny 22x22 paper-cut phobia medallion for PixiJS (guest/ghost badge on stage).
export function phobiaBadge(trait) {
  const pal = TRAIT_PAL[trait] ?? TRAIT_PAL.dark;
  return bake(`phobia-${trait}`, 22, 22, (g) => {
    cut(g, oval(11, 11, 8.5), pal.bg, { depth: 2, wash: 0.5 });
    if (trait === 'dark') {
      cut(g, path('M12 6a5 5 0 1 0 3.5 8.5A4 4 0 0 1 12 6z', 7, 6, 9, 9), '#f3c75a', { depth: 0, wash: 0.2, rim: 0 });
      dot(g, 14.5, 9.5, 1.3, '#ff9e5e', 1, 1.9);
    } else if (trait === 'sound') {
      line(g, 'M9.5 14.5 V8.5 L14.5 7 V13', RIM, 1.4);
      dot(g, 8.3, 14.5, 1.7, '#f3c75a'); dot(g, 13.3, 13, 1.7, '#f3c75a');
    } else if (trait === 'doll') {
      cut(g, oval(11, 10, 4.2, 4.2), '#f6dcc4', { depth: 0, wash: 0.2, rim: 0 });
      dot(g, 9.5, 10, 0.9, INK); dot(g, 12.5, 10, 0.9, INK);
      line(g, 'M8 15.5 q3 -2.5 6 0', RIM, 1.6);
    } else {
      cut(g, oval(11, 11, 4.2, 5.8), PAL.brass, { depth: 0, wash: 0.2, rim: 0 });
      cut(g, oval(11, 11, 2.8, 4.3), '#7fd6c2', { depth: 0, wash: 0.1, rim: 0 });
      line(g, 'M9.5 10 l3 -2', RIM, 1, 0.8);
    }
  });
}

// Hanging paper-cut "Zzz" tag for resting ghosts.
export function restRibbon() {
  return bake('rest-ribbon', 34, 18, (g) => {
    cut(g, round(2, 2, 30, 14, 7), '#5d4a78', { depth: 2, wash: 0.5 });
    line(g, 'M8 6 h5 l-5 6 h5 M16 7 h4 l-4 5 h4 M23 8 h3.5 l-3.5 4 h3.5', '#f3c75a', 1.3);
  });
}

// Golden paper-cut starburst for matched phobia scares.
export function matchSpark() {
  return bake('match-spark', 16, 16, (g) => {
    const pts = Array.from({ length: 8 }, (_, i) => {
      const a = (i * Math.PI) / 4 - Math.PI / 2;
      const rad = i % 2 ? 2.4 : 6.8;
      return [8 + Math.cos(a) * rad, 8 + Math.sin(a) * rad];
    });
    cut(g, cutPoly(pts, 7, 0, 99), '#ffe38a', { depth: 0, wash: 0.3, rim: 0 });
  });
}

// GPU Pre-Upload / Warm-up (web-game-perf-playbook #4) to prevent first-use hitch on mobile.
export async function warmPhase1Textures(renderer) {
  const entries = [
    ...Object.keys(THEME_PAL).map((id) => themeOverlay(id)).filter(Boolean),
    ...Object.keys(TRAIT_PAL).map((t) => phobiaBadge(t)),
    restRibbon(),
    matchSpark(),
  ];
  if (renderer?.prepare?.upload) {
    for (const e of entries) await renderer.prepare.upload(e.texture);
  }
  return entries.length;
}
