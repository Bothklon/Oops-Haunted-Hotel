// Roof hiding places for idle ghosts. Each one is a back piece, then the ghost, then a front piece that hides its
// lower body, so no Pixi mask is needed. 2 dormers + 2 chimneys share 3 small textures. Origin: bottom centre.
import { INK, RIM, bake, cut, line, halo, rect, path, cutPoly } from './paint.js';
import { PAL } from './pieces.js';

/** World positions on the current roof (roof face y 56..108). `up` = ghost foot height when it is showing. */
export const ROOF_HIDEOUTS = [
  { kind: 'dormer', x: -158, y: 109, up: -27 },
  { kind: 'chimney', x: 84, y: 98, up: -42 },
  { kind: 'dormer', x: 158, y: 109, up: -27 },
  { kind: 'chimney', x: -84, y: 98, up: -42 },
];
export const HIDE_W = 46; // widest ghost body that fits behind a front piece

export const dormerBack = () => bake('hide-dormer-back', 76, 92, (g) => {
  cut(g, cutPoly([[4, 38], [38, 6], [72, 38], [66, 44], [66, 88], [10, 88], [10, 44]], 401, 0.8), PAL.roofDark, { depth: 4 });
  cut(g, path('M14 88 V40 Q38 8 62 40 V88 Z', 14, 22, 48, 66), '#33264f', { depth: 0, rim: 0, to: '#5c3f5c' });
  halo(g, 38, 58, 30, '255,196,112', 0.6);
  line(g, 'M5 39 L38 8 L71 39', INK, 5.4, 0.35);
  line(g, 'M5 38 L38 7 L71 38', PAL.trim, 4);
  line(g, 'M5 36.6 L38 5.6 L71 36.6', RIM, 1, 0.8);
});
export const dormerFront = () => bake('hide-dormer-front', 76, 42, (g) => {
  cut(g, rect(9, 5, 58, 34, 411), PAL.wall, { depth: 3, to: '#43345e' });
  for (const x of [23, 38, 53]) line(g, `M${x} 11 V36`, '#2f2448', 1.2, 0.5);
  cut(g, rect(5, 2, 66, 7, 412), PAL.trim, { depth: 2.5 });
});
export const chimneyFront = () => bake('hide-chimney', 64, 56, (g) => {
  cut(g, rect(9, 8, 46, 45, 421), '#8a5a63', { depth: 4, to: '#573552' });
  for (let r = 0; r < 4; r++) {
    const y = 18 + r * 9;
    line(g, `M10 ${y} H54`, '#3f2540', 1, 0.5);
    for (let x = r % 2 ? 20 : 27; x < 54; x += 14) line(g, `M${x} ${y} V${y + 9}`, '#3f2540', 1, 0.45);
  }
  cut(g, rect(4, 2, 56, 9, 422), PAL.trim, { depth: 3, to: '#cdb58f' });
});
