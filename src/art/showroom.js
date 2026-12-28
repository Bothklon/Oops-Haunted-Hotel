// Watercolor Shadow-Box Room Showroom Stage (360x310) matching Scenes 1-3 visual language.
// Pre-baked 2x backdrop + Event-Driven live sample room composition (zero runtime filters, zero 60 FPS redraws).
import { RIM, bake, cut, line, dot, halo, rect, round, oval, path, canvas } from './paint.js';
import { PAL, ROOM, room } from './pieces.js';
import { themeOverlay } from './themes.js';

export const SHOWROOM_SIZE = Object.freeze({ w: 360, h: 310 });

function drawShowroomBg(g) {
  const { w, h } = SHOWROOM_SIZE;

  // 1. Deep plum-indigo boutique gallery wall with dreamy watercolor blooms
  cut(g, rect(0, 0, w, h, 801, 0.2), '#33274e', { depth: 0, rim: 0, to: '#1d1734' });
  for (let x = 16; x < w - 12; x += 24) {
    line(g, `M${x} 20 V252`, '#4f3e73', 7, 0.20);
    line(g, `M${x + 12} 20 V252`, PAL.brass, 0.7, 0.14);
  }
  // Subtle lower wainscot band behind the display ledge
  cut(g, rect(0, 206, w, 46, 802, 0.25), '#2b1f3f', { depth: 2, to: '#1c142d' });
  line(g, `M0 206 H${w}`, PAL.brass, 1.3, 0.55);

  // 2. Warm overhead gallery spotlight halo behind central sample room
  halo(g, w / 2, 148, 146, '255,220,162', 0.32);

  // 3. Cathedral Timber Ceiling Arch + Corner Cobweb Filigree (matches Scenes 1-3!)
  cut(g, rect(-4, -2, w + 8, 18, 803, 0.3), '#3a2538', { depth: 4, to: '#24172a' });
  cut(g, path('M-4 14 H364 V52 Q332 25 282 21 H78 Q28 25 -4 52 Z', -4, 14, w + 8, 40), '#4e3342', { depth: 5, to: '#332030', seed: 804 });
  line(g, 'M0 48 Q30 23 78 19 H282 Q330 23 360 48', PAL.brass, 1.4, 0.68);
  line(g, 'M14 18 L38 18 M14 18 L34 36 M14 18 L20 44 M18 30 Q26 28 29 18', RIM, 0.9, 0.18);
  line(g, 'M346 18 L322 18 M346 18 L326 36 M346 18 L340 44 M342 30 Q334 28 331 18', RIM, 0.9, 0.18);

  // Overhead brass gallery light bar illuminating the sample room
  cut(g, rect(148, 22, 64, 5, 805, 0.2), PAL.brass, { depth: 2, to: '#9e6b22' });
  line(g, 'M162 18 V22 M198 18 V22', PAL.brass, 1.8);
  halo(g, 180, 34, 54, '255,232,172', 0.34);

  // 4. Twin Ornate Brass Wall Sconces on Walnut Backplates flanking the sample room (x=62, x=298)
  for (const sx of [62, 298]) {
    halo(g, sx, 128, 48, '255,212,134', 0.38);
    // Carved walnut plaque
    cut(g, round(sx - 9, 134, 18, 34, 6), '#4c2f3b', { depth: 3, to: '#2e1b26', seed: 810 + sx });
    line(g, `M${sx - 6} 138 H${sx + 6} M${sx - 6} 164 H${sx + 6}`, PAL.brass, 1.0, 0.55);
    // Brass sconce arm & cup
    cut(g, rect(sx - 2.5, 134, 5, 20, sx), PAL.brass, { depth: 1.5 });
    cut(g, oval(sx, 134, 8, 3), PAL.brass, { depth: 1 });
    // Warm cream pleated shade + glowing core
    cut(g, path(`M${sx - 10} 133 Q${sx - 8} 116 ${sx} 116 Q${sx + 8} 116 ${sx + 10} 133 Z`, sx - 10, 116, 20, 17), '#f7e4b8', { depth: 2, wash: 0.45, to: '#dfc188' });
    line(g, `M${sx - 10} 133 H${sx + 10}`, PAL.brass, 1.2, 0.75);
    dot(g, sx, 126, 3.2, '#fff9df', 0.92);
  }

  // 5. Lush Draped Velvet Stage Curtains framing left & right edges with gold tie-backs
  for (const [cx, k] of [[0, 1], [w, -1]]) {
    const xMin = Math.min(cx, cx + 48 * k);
    cut(g, path(`M${cx} 16 H${cx + 48 * k} Q${cx + 42 * k} 112 ${cx + 26 * k} 182 Q${cx + 38 * k} 226 ${cx + 28 * k} 254 H${cx} Z`, xMin, 16, 48, 238), '#6b273f', { depth: 5, to: '#3d1527', seed: 820 + cx });
    // Soft vertical curtain fold highlights
    line(g, `M${cx + 16 * k} 22 Q${cx + 18 * k} 122 ${cx + 12 * k} 248`, '#923958', 3.0, 0.28);
    line(g, `M${cx + 30 * k} 22 Q${cx + 28 * k} 118 ${cx + 20 * k} 178`, '#2b0f1e', 2.0, 0.35);
    // Gold tie-back tassel cord
    line(g, `M${cx} 184 Q${cx + 16 * k} 188 ${cx + 27 * k} 180`, PAL.brass, 2.4, 0.9);
    dot(g, cx + 26 * k, 181, 3.0, '#f4c752');
  }

  // 6. Mahogany Showroom Display Pedestal Ledge & Props (y=248..310)
  cut(g, rect(-4, 254, w + 8, 58, 825, 0.3), '#53303a', { depth: 5, to: '#2e1925' });
  cut(g, rect(-4, 248, w + 8, 9, 826, 0.3), '#8c5a4c', { depth: 3.5, to: '#623c36' });
  line(g, `M0 250 H${w}`, RIM, 1.3, 0.65);
  line(g, `M12 264 H${w - 12}`, PAL.brass, 1.1, 0.42);
  // Subtle recessed wood panel lines on pedestal front
  for (const px of [34, 134, 234]) {
    cut(g, round(px, 270, 92, 24, 3), '#41232e', { depth: 0, rim: 0.25, wash: 0.4 });
  }
  // Cute showroom counter props on left & right of display ledge (never blocking sample room!)
  // Left: stacked fabric & wallpaper swatches
  cut(g, rect(36, 242, 28, 6, 827, 0.2), '#8c2f45', { depth: 1.5 });
  cut(g, rect(39, 237, 24, 5, 828, 0.2), '#2f7a6c', { depth: 1.5 });
  cut(g, rect(42, 232, 20, 5, 829, 0.2), '#e8d7b6', { depth: 1.5 });
  // Right: tiny brass showroom catalog + mini gold bell
  cut(g, rect(292, 241, 28, 7, 830, 0.2), '#684470', { depth: 1.5 });
  line(g, 'M296 244.5 H316', PAL.brass, 1.2, 0.8);
  cut(g, path('M324 248 Q330 239 336 248 Z', 324, 239, 12, 9), '#f4c752', { depth: 1.5 });
  dot(g, 330, 238, 1.6, RIM);

  // 7. Carved Multi-Layer Showcase Frame around Sample Room (inner opening x=90..270, y=60..240 = 180x180)
  // Decorative brass crown crest atop frame
  cut(g, oval(180, 48, 18, 7), PAL.brass, { depth: 2.5, to: '#9b6924' });
  dot(g, 180, 47, 2.5, '#fff4cf', 0.9);
  // Outer carved cream-gold frame
  cut(g, round(82, 52, 196, 196, 10), PAL.trim, { depth: 6, to: '#cfb68e', seed: 832 });
  line(g, 'M85 55 H275 V245 H85 Z', PAL.brass, 1.5, 0.72);
  // Corner brass rivets
  for (const [rx, ry] of [[87, 57], [273, 57], [87, 243], [273, 243]]) {
    dot(g, rx, ry, 2.0, PAL.brass);
  }
  // Inner deep recess for the live 180x180 sample room
  cut(g, round(90, 60, 180, 180, 6), '#221c38', { depth: 0, rim: 0 });

  // 8. Foreground Shadow-Box Side Pillars & Bottom Lip
  for (const px of [-2, w - 12]) {
    cut(g, rect(px, 0, 14, h, 835 + px, 0.35), '#2a2042', { depth: 5, rim: 0.45 });
  }
  cut(g, rect(-4, h - 10, w + 8, 12, 836, 0.25), '#2b1e36', { depth: 3 });
  line(g, `M12 ${h - 10} H${w - 12}`, RIM, 1.0, 0.45);
}

export function showroomBackdrop() {
  return bake('showroom-bg', SHOWROOM_SIZE.w, SHOWROOM_SIZE.h, drawShowroomBg);
}

let cachedBgUrl = null;
export function showroomBackdropUrl() {
  if (!cachedBgUrl) cachedBgUrl = showroomBackdrop().canvas.toDataURL();
  return cachedBgUrl;
}

// Event-Driven composite of the live sample room (base + 4 furniture levels + optional haunted theme overlay).
export function showroomRoomUrl(variant, furniture, themeId = 'classic') {
  const base = room(variant, furniture);
  const ov = themeOverlay(themeId);
  const [c, g] = canvas(ROOM.w, ROOM.h);
  g.drawImage(base.canvas, 0, 0, ROOM.w, ROOM.h);
  if (ov) g.drawImage(ov.canvas, 0, 0, ROOM.w, ROOM.h);
  return c.toDataURL();
}

export async function warmShowroomTextures(renderer) {
  const bg = showroomBackdrop();
  if (renderer?.prepare?.upload) await renderer.prepare.upload(bg.texture);
  return 1;
}
