// Modular paper-cut watercolor pieces for the 2D-expandable hotel:
// Central brass-cage elevator, wooden spiral/zig-zag stairs, floor beams, roof wings & exterior trim.
// Zero runtime filters; all textures <= 256px for low VRAM on iOS Safari.
import { INK, RIM, bake, cut, line, dot, halo, rect, round, oval, path, cutPoly } from './paint.js';
import { PAL } from './pieces.js';

export const SHAFT = { w: 78, h: 94 };
export const CABIN = { w: 34, h: 52 };

// One floor segment of the central shaft: left = brass elevator shaft, right = wooden stairs.
export function shaftSegment(isBasement = false) {
  const key = isBasement ? 'shaft-base' : 'shaft-main';
  return bake(key, SHAFT.w, SHAFT.h, (g) => {
    const bg = isBasement ? '#2a2240' : '#3a2e54';
    const bgTo = isBasement ? '#1c1830' : '#27203d';
    // Recessed shaft cavity
    cut(g, rect(2, 0, SHAFT.w - 4, SHAFT.h, isBasement ? 301 : 302), bg, { depth: 0, rim: 0, to: bgTo });
    // Vertical brass guide rails on left (elevator lane: x=4..40)
    line(g, 'M8 0 V94 M36 0 V94', '#7a6342', 1.6, 0.7);
    line(g, 'M22 0 V94', '#b89552', 1.0, 0.45); // center cable guide
    // Warm recessed sconce light per floor
    halo(g, 22, 22, 16, '255,212,138', 0.28);
    // Divider pillar between elevator and stairs
    cut(g, rect(39, 0, 5, SHAFT.h, 305), PAL.wall, { depth: 2, to: '#42355c' });
    // Right lane (x=44..74): zig-zag wooden staircase with cream paper rim
    const steps = 6;
    for (let i = 0; i < steps; i++) {
      const sy = 12 + i * 13;
      const sx = i % 2 === 0 ? 45 : 49;
      cut(g, rect(sx, sy, 24, 5, 310 + i), PAL.wood, { depth: 1.5, wash: 0.4 });
    }
    // Handrail diagonal
    line(g, 'M46 14 L72 86', PAL.brass, 1.8, 0.85);
    line(g, 'M46 12 L72 84', RIM, 0.7, 0.5);
    // Floor landing sill across the bottom of the shaft segment
    cut(g, rect(0, SHAFT.h - 10, SHAFT.w, 10, 320), PAL.trim, { depth: 2, to: '#cdb58f' });
    // Brass arch trim on elevator opening
    line(g, 'M7 18 Q22 8 37 18', PAL.brass, 1.8, 0.8);
  });
}

// Victorian brass-cage elevator cabin (moves vertically in the left lane of the central shaft).
export function elevatorCabin() {
  return bake('elevator-cabin', CABIN.w, CABIN.h, (g) => {
    // Warm interior glow
    cut(g, round(3, 6, CABIN.w - 6, CABIN.h - 10, 4), '#4c385a', { depth: 2, to: '#2e2240', seed: 330 });
    halo(g, CABIN.w / 2, 18, 14, '255,214,130', 0.65);
    // Overhead brass lamp
    cut(g, oval(CABIN.w / 2, 10, 4.5, 2.5), '#ffe6a8', { depth: 0, rim: 0.8 });
    // Brass cage frame + diamond lattice
    cut(g, rect(2, 4, CABIN.w - 4, 5, 331), PAL.brass, { depth: 1.5 });
    cut(g, rect(2, CABIN.h - 6, CABIN.w - 4, 5, 332), PAL.brass, { depth: 1.5 });
    line(g, `M4 8 V${CABIN.h - 6} M${CABIN.w - 4} 8 V${CABIN.h - 6}`, PAL.brass, 2.2);
    // Lattice bars
    for (let x = 9; x <= CABIN.w - 9; x += 5) {
      line(g, `M${x} 9 V${CABIN.h - 6}`, PAL.brass, 1.0, 0.7);
    }
    line(g, `M5 24 L${CABIN.w - 5} 24`, PAL.brass, 1.3, 0.85);
    // Top pulley ring
    cut(g, oval(CABIN.w / 2, 3, 3.2, 2.5), PAL.brass, { depth: 1 });
  });
}

// Modular wing floor slab (left or right wing, 2 rooms wide = 188px).
export function wingSlab(isBasement = false) {
  const key = isBasement ? 'wing-slab-base' : 'wing-slab-main';
  return bake(key, 192, 94, (g) => {
    const wallCol = isBasement ? '#3f3554' : PAL.wall;
    const wallTo = isBasement ? '#29223a' : '#43345e';
    cut(g, rect(0, 0, 192, 94, isBasement ? 341 : 342), wallCol, { depth: 2, to: wallTo });
    // Decorative floor trim beam along bottom
    cut(g, rect(0, 84, 192, 10, 343), isBasement ? '#6a5b72' : PAL.trim, { depth: 1.5 });
    // Subtle plaster vertical pilasters
    for (const px of [2, 94, 186]) {
      cut(g, rect(px, 0, 4, 84, 344 + px), '#735e90', { depth: 0, rim: 0.4, wash: 0.3 });
    }
  });
}

// Modular pitched Victorian roof cap spanning the wide building (two halves or tiled cap).
export function roofHalf(flip = false) {
  return bake(flip ? 'roof-right' : 'roof-left', 268, 72, (g) => {
    const pts = flip
      ? [[0, 10], [238, 10], [264, 68], [0, 68]]
      : [[30, 10], [268, 10], [268, 68], [4, 68]];
    cut(g, cutPoly(pts, flip ? 352 : 351, 1.2), PAL.roof, { depth: 4, to: PAL.roofDark });
    // Shingle scallop lines
    for (let row = 0; row < 3; row++) {
      const y = 24 + row * 14;
      const xStart = flip ? 4 : 26 - row * 7;
      const xEnd = flip ? 242 + row * 7 : 264;
      for (let x = xStart; x < xEnd; x += 18) {
        line(g, `M${x} ${y} Q${x + 9} ${y + 6} ${x + 18} ${y}`, '#55253d', 1.1, 0.45);
      }
    }
    // Cream cornice trim
    cut(g, rect(flip ? 0 : 2, 62, 266, 8, 355), PAL.trim, { depth: 2 });
  });
}

// Center gable + circular attic window over the elevator shaft.
export function centerGable() {
  return bake('center-gable', 112, 82, (g) => {
    cut(g, cutPoly([[6, 74], [56, 8], [106, 74]], 361, 1.2), PAL.roof, { depth: 4, to: PAL.roofDark });
    line(g, 'M10 72 L56 12 L102 72', PAL.trim, 3.2);
    // Round attic rose window
    cut(g, oval(56, 48, 16, 16), PAL.trim, { depth: 2 });
    cut(g, oval(56, 48, 12.5, 12.5), '#e8b366', { depth: 0, rim: 0, to: '#b86c3a' });
    line(g, 'M56 35 V61 M43 48 H69', PAL.wood, 2.0);
    // Spire finial on top
    line(g, 'M56 10 V1', PAL.brass, 2.2);
    dot(g, 56, 2, 2.2, PAL.brass);
  });
}

// Lobby entrance doorway at ground floor center (below elevator shaft).
export function lobbyEntrance() {
  return bake('lobby-door', 68, 34, (g) => {
    cut(g, path('M6 34 V14 Q34 -2 62 14 V34 Z', 6, 4, 56, 30), PAL.brass, { depth: 2, seed: 371 });
    cut(g, path('M11 34 V16 Q34 4 57 16 V34 Z', 11, 8, 46, 26), '#2a1f3d', { depth: 0, rim: 0 });
    halo(g, 34, 24, 20, '255,204,122', 0.45);
    line(g, 'M34 10 V34', PAL.brass, 1.5, 0.8);
  });
}
