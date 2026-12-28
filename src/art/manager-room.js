// Manager's Private Room behind Floor G — Watercolor Shadow-Box Paper-Cut Diorama (360x310 @2x).
// Renders all 5 modular slots (wall, desk, lamp, corner, shelf) x 4 items = 20 handcrafted pieces
// plus a permanent diegetic standing brass mirror (MIRROR_RECT) for Character Creator access.
// Event-Driven composition with LRU data-URL cache (zero 60 FPS redraws, zero runtime filters).
import { INK, RIM, canvas, cut, line, dot, halo, rect, round, oval, path, cutPoly } from './paint.js';
import { PAL } from './pieces.js';

export const MANAGER_ROOM_SIZE = Object.freeze({ w: 360, h: 310 });

// Diegetic clickable antique standing mirror hitbox (center gap between desk & lounge corner)
export const MIRROR_RECT = Object.freeze({
  x: 152,
  y: 128,
  w: 62,
  h: 122,
  leftPct: Number(((152 / 360) * 100).toFixed(3)),
  topPct: Number(((128 / 310) * 100).toFixed(3)),
  widthPct: Number(((62 / 360) * 100).toFixed(3)),
  heightPct: Number(((122 / 310) * 100).toFixed(3)),
});

// Diegetic wall-mounted skill charm sconce (right of mirror, clear of corner/lamp/mirror)
export const SKILL_CHARM_RECT = Object.freeze({
  x: 214,
  y: 134,
  w: 50,
  h: 52,
  leftPct: Number(((214 / 360) * 100).toFixed(3)),
  topPct: Number(((134 / 310) * 100).toFixed(3)),
  widthPct: Number(((50 / 360) * 100).toFixed(3)),
  heightPct: Number(((52 / 310) * 100).toFixed(3)),
});

// Diegetic wall-hung NG+ Warp key hook (left of mirror, clear of shelf/desk/mirror)
export const WARP_CHARM_RECT = Object.freeze({
  x: 100,
  y: 134,
  w: 48,
  h: 52,
  leftPct: Number(((100 / 360) * 100).toFixed(3)),
  topPct: Number(((134 / 310) * 100).toFixed(3)),
  widthPct: Number(((48 / 360) * 100).toFixed(3)),
  heightPct: Number(((52 / 310) * 100).toFixed(3)),
});

const MAX_ROOM_CACHE = 32;
const roomUrlCache = new Map();
const thumbUrlCache = new Map();
const skillCharmCache = new Map();
const skillIconCache = new Map();

export const DEFAULT_EQUIPPED = Object.freeze({
  wall: 'wall_wood',
  desk: 'desk_crate',
  lamp: 'lamp_candle',
  corner: 'corner_cushion',
  shelf: 'shelf_empty',
});

const FLOOR_Y = 216;

// ---- 1. WALL, WINDOW, DRAPES & PERSPECTIVE FLOOR (360x310) ----
function drawWall(g, id) {
  const { w, h } = MANAGER_ROOM_SIZE;
  const fy = FLOOR_Y;

  if (id === 'wall_wine') {
    cut(g, rect(0, 0, w, fy, 901, 0.2), '#5b243c', { depth: 0, rim: 0, to: '#321426' });
    for (let x = 14; x < w; x += 22) {
      line(g, `M${x} 24 V${fy - 36}`, '#7d3450', 7, 0.24);
      line(g, `M${x + 11} 24 V${fy - 36}`, PAL.brass, 0.8, 0.22);
    }
    // Mahogany wainscot + brass chair rail
    cut(g, rect(0, fy - 36, w, 36, 902, 0.25), '#3c202f', { depth: 2.5, to: '#24121d' });
    for (let px = 22; px < w - 20; px += 46) {
      cut(g, round(px, fy - 28, 34, 20, 2), '#482638', { depth: 0, rim: 0.28, wash: 0.45 });
    }
    line(g, `M0 ${fy - 36} H${w}`, PAL.brass, 1.8, 0.82);
    cut(g, rect(0, fy, w, h - fy, 903, 0.2), '#5c3934', { depth: 0, rim: 0, to: '#311c21' });
  } else if (id === 'wall_library') {
    cut(g, rect(0, 0, w, fy, 911, 0.2), '#28213e', { depth: 0, rim: 0, to: '#18142a' });
    // Built-in tall dark oak bookcases flanking & behind the room
    for (const bx of [18, 128, 238]) {
      cut(g, round(bx, 34, 104, 178, 4), '#442b34', { depth: 3.5, to: '#2a1a24', seed: 912 + bx });
      cut(g, rect(bx + 6, 40, 92, 166, 913 + bx, 0.2), '#201832', { depth: 0, rim: 0 });
      for (let row = 0; row < 5; row++) {
        const sy = 68 + row * 31;
        cut(g, rect(bx + 4, sy, 96, 4.5, 914 + row, 0.2), '#603d43', { depth: 1.5 });
        const cols = ['#8c2f45', '#3e6d68', '#c89236', '#694e8c', '#a6573e', '#4c658f'];
        let cx = bx + 8;
        for (let k = 0; k < 9 && cx < bx + 92; k++) {
          const bw = 6 + ((k * 7 + row * 3) % 5);
          const bh = 18 + ((k * 5 + row) % 8);
          cut(g, rect(cx, sy - bh, bw, bh, 920 + row * 11 + k, 0.2), cols[(k + row) % cols.length], { depth: 0.8, rim: 0.4 });
          cx += bw + 1.5;
        }
      }
    }
    cut(g, rect(0, fy, w, h - fy, 919, 0.2), '#4c3333', { depth: 0, rim: 0, to: '#271920' });
  } else if (id === 'wall_mulberry') {
    // Handmade warm cream mulberry paper with shoji cedar lattice
    cut(g, rect(0, 0, w, fy, 931, 0.2), '#efe0c2', { depth: 0, rim: 0, to: '#d4bb94' });
    for (let x = 44; x < w; x += 68) line(g, `M${x} 24 V${fy - 30}`, '#967050', 2.2, 0.36);
    for (let y = 56; y < fy - 24; y += 36) line(g, `M14 ${y} H${w - 14}`, '#967050', 1.5, 0.32);
    // Warm cedar lower paneling & tatami-gold floor
    cut(g, rect(0, fy - 30, w, 30, 932, 0.25), '#7a523e', { depth: 2.5, to: '#54352b' });
    line(g, `M0 ${fy - 30} H${w}`, '#e5be6a', 1.6, 0.8);
    cut(g, rect(0, fy, w, h - fy, 933, 0.2), '#b8976a', { depth: 0, rim: 0, to: '#826342' });
  } else {
    // Starter: wall_wood (cozy warm plum-walnut timber planks)
    cut(g, rect(0, 0, w, fy, 941, 0.2), '#594150', { depth: 0, rim: 0, to: '#352639' });
    for (let x = 22; x < w; x += 34) {
      line(g, `M${x} 20 V${fy - 32}`, '#2b1d2e', 1.5, 0.34);
      line(g, `M${x + 1.8} 20 V${fy - 32}`, RIM, 0.7, 0.12);
    }
    cut(g, rect(0, fy - 32, w, 32, 942, 0.25), '#48303b', { depth: 2.5, to: '#301e2a' });
    line(g, `M0 ${fy - 32} H${w}`, PAL.trim, 1.6, 0.65);
    cut(g, rect(0, fy, w, h - fy, 943, 0.2), '#6f4e40', { depth: 0, rim: 0, to: '#422c28' });
  }

  // Subtle corner shadows giving shadow-box room depth
  cut(g, rect(12, 24, 18, fy - 24, 944, 0.1), '#1d1630', { depth: 0, rim: 0, wash: 0.2, grain: 0, to: '#281f3d' });
  cut(g, rect(w - 30, 24, 18, fy - 24, 945, 0.1), '#1d1630', { depth: 0, rim: 0, wash: 0.2, grain: 0, to: '#281f3d' });

  // Perspective floorboard lines + baseboard trim
  line(g, `M0 ${fy} H${w}`, '#261826', 2.0, 0.65);
  for (let y = fy + 16; y < h - 8; y += 18) {
    line(g, `M12 ${y} H${w - 12}`, '#261a24', 1.1, 0.24);
  }
  for (const fx of [72, 130, 230, 288]) {
    const spread = (fx - 180) * 1.48;
    line(g, `M${fx} ${fy} L${180 + spread} ${h}`, '#261a24', 1.0, 0.18);
  }

  // Moonlit Gothic Arched Window at upper-center (x=148..212, y=42..120)
  halo(g, 180, 78, 62, '182,208,255', 0.20);
  const wOuter = 'M148 120 V74 A32 30 0 0 1 212 74 V120 Z';
  const wInner = 'M154 116 V75 A26 24 0 0 1 206 75 V116 Z';
  cut(g, path(wOuter, 148, 44, 64, 76), '#563b46', { depth: 4, seed: 949 });
  cut(g, path(wInner, 154, 51, 52, 65), '#21224a', { depth: 0, rim: 0, to: '#3d3a70' });
  // Crescent moon + distant twilight stars
  cut(g, oval(190, 68, 7.5), '#fae4aa', { depth: 1, wash: 0.45 });
  dot(g, 186.5, 65.5, 6.4, '#292954', 0.96);
  dot(g, 165, 66, 1.3, '#fff6d8', 0.85);
  dot(g, 172, 78, 1.0, '#fff6d8', 0.72);
  // Window mullions & wooden sill
  line(g, 'M180 51 V116 M154 86 H206', '#563b46', 2.4);
  line(g, wOuter, PAL.brass, 0.9, 0.45);
  cut(g, rect(142, 117, 76, 7, 950, 0.3), PAL.trim, { depth: 2.5 });

  // Soft velvet curtains framing the arched window with brass tie-backs
  const drapeCol = id === 'wall_mulberry' ? '#7d4b52' : '#5e243d';
  const drapeDark = id === 'wall_mulberry' ? '#533039' : '#3a1528';
  cut(g, path('M140 50 Q154 50 156 70 Q150 94 142 118 L134 118 Q138 86 136 52 Z', 134, 50, 22, 68), drapeCol, { depth: 3, to: drapeDark, seed: 951 });
  cut(g, path('M220 50 Q206 50 204 70 Q210 94 218 118 L226 118 Q222 86 224 52 Z', 204, 50, 22, 68), drapeCol, { depth: 3, to: drapeDark, seed: 952 });
  line(g, 'M135 90 Q144 93 151 89 M225 90 Q216 93 209 89', PAL.brass, 2.0, 0.85);

  // Soft diagonal moonlight shaft falling onto the floor
  g.save();
  g.globalAlpha = 0.085;
  const beam = g.createLinearGradient(180, 72, 130, 286);
  beam.addColorStop(0, '#dbe8ff');
  beam.addColorStop(1, 'rgba(219,232,255,0)');
  g.fillStyle = beam;
  g.beginPath();
  g.moveTo(156, 118);
  g.lineTo(204, 118);
  g.lineTo(256, 294);
  g.lineTo(96, 294);
  g.closePath();
  g.fill();
  g.restore();

  // Perspective woven runner rug in foreground center (in front of the mirror)
  const rugCol = id === 'wall_mulberry' ? '#9e4756' : id === 'wall_wine' ? '#943049' : '#6c4569';
  const rugDark = id === 'wall_mulberry' ? '#6c2d3b' : id === 'wall_wine' ? '#5e1c30' : '#432746';
  cut(g, cutPoly([[118, 250], [242, 250], [262, 292], [98, 292]], 948, 0.3), rugCol, { depth: 2, to: rugDark });
  line(g, 'M124 255 H236 L252 287 H108 Z', '#f4e3be', 1.2, 0.62);
  line(g, 'M132 260 H228 L240 282 H120 Z', PAL.brass, 0.9, 0.45);
  // Delicate cream fringe tassels on left & right rug edges
  for (let i = 0; i < 6; i++) {
    const t = i / 5;
    const ly = 254 + t * 34;
    const lx = 116 - t * 18;
    const rx = 244 + t * 18;
    line(g, `M${lx} ${ly} H${lx - 5} M${rx} ${ly} H${rx + 5}`, '#f4e3be', 1.3, 0.72);
  }
}

// ---- 2. CATHEDRAL TIMBER CEILING ARCH (Matches Scenes 1 & 2) ----
function drawCeilingArch(g) {
  const { w } = MANAGER_ROOM_SIZE;
  cut(g, rect(-4, -2, w + 8, 18, 954, 0.3), '#3a2538', { depth: 4, to: '#24172a' });
  cut(g, path('M-4 14 H364 V54 Q332 26 282 22 H78 Q28 26 -4 54 Z', -4, 14, w + 8, 42), '#4e3342', { depth: 5, to: '#332030', seed: 955 });
  line(g, 'M0 50 Q30 24 78 20 H282 Q330 24 360 50', PAL.brass, 1.4, 0.68);
  // Subtle paper-cut cobweb filigree tucked in top corners
  line(g, 'M14 18 L38 18 M14 18 L34 36 M14 18 L20 44 M18 30 Q26 28 29 18', RIM, 0.9, 0.18);
  line(g, 'M346 18 L322 18 M346 18 L326 36 M346 18 L340 44 M342 30 Q334 28 331 18', RIM, 0.9, 0.18);
}

// ---- 3. PERMANENT DIEGETIC STANDING BRASS MIRROR (Click -> Dress Up) ----
function drawMirror(g) {
  const cx = 183;
  // Soft warm floor contact shadow beneath trestle legs
  g.save();
  g.fillStyle = 'rgba(22,27,51,0.34)';
  g.beginPath();
  g.ellipse(cx, 243, 27, 5, 0, 0, Math.PI * 2);
  g.fill();
  g.restore();

  // Gentle ethereal glow behind mirror to invite interaction
  halo(g, cx, 180, 44, '255,232,178', 0.22);

  // Turned dark-walnut & brass cheval stand posts + curved feet
  cut(g, rect(158, 152, 4.5, 86, 956, 0.2), '#4e2f3c', { depth: 2.5, to: '#2e1b26' });
  cut(g, rect(203.5, 152, 4.5, 86, 957, 0.2), '#4e2f3c', { depth: 2.5, to: '#2e1b26' });
  // Brass pivot knobs & lower crossbar
  dot(g, 160.2, 182, 2.8, PAL.brass);
  dot(g, 205.8, 182, 2.8, PAL.brass);
  line(g, 'M160 228 H206', '#4e2f3c', 3.2);
  // Curved feet
  line(g, 'M160 236 Q155 243 151 243 M160 236 Q165 243 169 243', '#4e2f3c', 3.0);
  line(g, 'M206 236 Q201 243 197 243 M206 236 Q211 243 215 243', '#4e2f3c', 3.0);

  // Ornate brass crown crest at top of mirror frame
  cut(g, oval(cx, 134, 7.5, 4.5), PAL.brass, { depth: 1.5, to: '#9e6b22' });
  dot(g, cx, 133, 2.0, '#fff4cf', 0.9);

  // Tall arched antique brass frame (x=163..203, y=136..226)
  const mOuter = 'M163 224 V158 A20 22 0 0 1 203 158 V224 Q183 229 163 224 Z';
  const mGlass = 'M167.5 220 V159 A15.5 17.5 0 0 1 198.5 159 V220 Q183 224 167.5 220 Z';
  cut(g, path(mOuter, 163, 136, 40, 92), PAL.brass, { depth: 4, to: '#9b6924', seed: 958 });
  cut(g, path(mGlass, 167.5, 141.5, 31, 82), '#4e4c7c', { depth: 0, rim: 0.45, to: '#28254c', seed: 959 });

  // Soft moonlit glass sheen & diagonal reflections inside mirror
  g.save();
  g.clip(new Path2D(mGlass));
  // Subtle warm vanity reflection glow
  const refl = g.createRadialGradient(cx - 4, 170, 4, cx, 178, 36);
  refl.addColorStop(0, 'rgba(255,244,218,0.28)');
  refl.addColorStop(1, 'rgba(255,244,218,0)');
  g.fillStyle = refl;
  g.fillRect(166, 140, 34, 86);
  // Crisp diagonal glass streaks
  line(g, 'M166 168 L194 146', '#fff8ee', 4.5, 0.22);
  line(g, 'M170 184 L201 160', '#fff8ee', 2.2, 0.18);
  line(g, 'M168 206 L198 186', '#cfe4ff', 3.0, 0.14);
  g.restore();

  // Inner brass beading + two dainty 4-point sparkles so mirror catches the eye
  line(g, mGlass, '#f6d88b', 1.0, 0.65);
  for (const [sx, sy, sz] of [[174, 154, 4.0], [193, 198, 3.0]]) {
    cut(g, cutPoly([[sx, sy - sz], [sx + sz * 0.35, sy - sz * 0.35], [sx + sz, sy], [sx + sz * 0.35, sy + sz * 0.35], [sx, sy + sz], [sx - sz * 0.35, sy + sz * 0.35], [sx - sz, sy], [sx - sz * 0.35, sy - sz * 0.35]], 959 + sx, 0.05), '#fff9e6', { depth: 0, rim: 0, wash: 0, grain: 0 });
  }
}

// ---- 4. TROPHY SHELF (Upper-Left Wall, x=24..122, y=62..130) ----
function drawShelf(g, id) {
  const sy = 118;
  // Base wooden wall shelf + brass brackets
  cut(g, round(24, sy, 96, 8, 2.5), '#7a4e42', { depth: 3.5, to: '#52312e', seed: 960 });
  line(g, `M34 ${sy + 8} v10 M108 ${sy + 8} v10`, PAL.brass, 2.2);

  if (id === 'shelf_seal_frame') {
    // Framed Golden Devil-Contract Wax Seal Certificate
    cut(g, round(38, sy - 46, 68, 46, 4), PAL.brass, { depth: 4, to: '#a97426', seed: 961 });
    cut(g, round(43, sy - 41, 58, 36, 2), '#f4e8d0', { depth: 0, rim: 0.4 });
    line(g, `M50 ${sy - 31} H94 M50 ${sy - 24} H86 M50 ${sy - 17} H78`, '#5e4c62', 1.6, 0.7);
    cut(g, oval(88, sy - 16, 7.5, 7.5), '#9e2c44', { depth: 1.5 });
    dot(g, 88, sy - 16, 2.8, '#f6d47a', 0.9);
  } else if (id === 'shelf_ghost_plush') {
    // Adorable mini paper-cut sheet-ghost plush + glowing jar
    cut(g, path(`M48 ${sy} V${sy - 26} A14 14 0 0 1 76 ${sy - 26} V${sy} L70 ${sy - 5} L62 ${sy} L54 ${sy - 5} Z`, 48, sy - 40, 28, 40), '#f7f1e6', { depth: 3, to: '#d7cde2', seed: 962 });
    dot(g, 57, sy - 24, 2.2, INK);
    dot(g, 67, sy - 24, 2.2, INK);
    dot(g, 53, sy - 20, 2.4, '#e58e9b', 0.55);
    dot(g, 71, sy - 20, 2.4, '#e58e9b', 0.55);
    // Tiny spirit jar beside plush
    halo(g, 96, sy - 15, 20, '156,228,255', 0.45);
    cut(g, round(87, sy - 23, 18, 23, 5), '#b8e8f2', { depth: 2, to: '#74a8c4', seed: 963 });
    cut(g, rect(90, sy - 27, 12, 5, 964), PAL.brass, { depth: 1 });
    dot(g, 96, sy - 12, 3.2, '#ffffff', 0.92);
  } else if (id === 'shelf_ng_trophy') {
    // Legendary Golden Skeleton Key under Glass Bell Jar on velvet cushion
    halo(g, 72, sy - 22, 30, '255,216,120', 0.46);
    cut(g, round(48, sy - 8, 48, 8, 3), '#8c2f45', { depth: 2 });
    g.save();
    g.globalAlpha = 0.34;
    cut(g, path(`M52 ${sy - 8} V${sy - 30} A20 18 0 0 1 92 ${sy - 30} V${sy - 8} Z`, 52, sy - 48, 40, 40), '#d8f0ff', { depth: 1.5, rim: 0.9, wash: 0.2, grain: 0 });
    g.restore();
    // Golden key inside
    cut(g, oval(72, sy - 33, 7.5, 7.5), '#f4c752', { depth: 1.5, to: '#c28320' });
    dot(g, 72, sy - 33, 2.8, '#3a2b4c');
    cut(g, rect(70, sy - 27, 4, 19, 965), '#f4c752', { depth: 1 });
    cut(g, rect(74, sy - 19, 7, 3, 966), '#f4c752', { depth: 0.8 });
    cut(g, rect(74, sy - 14, 5, 3, 967), '#f4c752', { depth: 0.8 });
    dot(g, 62, sy - 37, 2.2, '#fff8ee', 0.9);
  } else {
    // Starter: shelf_empty (cozy little stacked books + tiny cobweb)
    cut(g, rect(32, sy - 16, 10, 16, 968, 0.3), '#685672', { depth: 1.5 });
    cut(g, rect(43, sy - 13, 8, 13, 969, 0.3), '#8c4b5a', { depth: 1.5 });
    line(g, `M104 ${sy} L116 ${sy - 11} M110 ${sy} L116 ${sy - 5}`, '#d8d2e6', 0.9, 0.48);
  }
}

// ---- 5. MANAGER'S DESK & CHAIR (Left Side, x=20..146, y=168..276) ----
function drawDesk(g, id) {
  const dy = 210;
  if (id === 'desk_vintage') {
    // Warm walnut desk + green blotter + brass inkwell
    cut(g, rect(28, dy + 8, 110, 56, 970), '#6d443e', { depth: 5, to: '#3f2326' });
    cut(g, round(22, dy, 122, 10, 3), '#94624c', { depth: 3 });
    for (const dx of [35, 86]) {
      cut(g, round(dx, dy + 17, 42, 16, 2), '#543230', { depth: 0, rim: 0.45 });
      dot(g, dx + 21, dy + 25, 2.2, PAL.brass);
    }
    // Ledger, feather quill & small green desk caddy
    cut(g, rect(40, dy - 7, 32, 7, 971), '#8c2f45', { depth: 1.5 });
    line(g, `M84 ${dy} L95 ${dy - 18}`, '#f4e8d0', 2.2);
    cut(g, rect(108, dy - 10, 15, 10, 972), '#3e6d68', { depth: 1.5 });
  } else if (id === 'desk_accountant') {
    // Mahogany accountant desk + brass abacus + stacked gold coins
    cut(g, rect(26, dy + 6, 116, 58, 973), '#5b2d3b', { depth: 5.5, to: '#331724' });
    cut(g, round(20, dy - 1, 128, 10, 3), '#d8be92', { depth: 3 });
    line(g, `M30 ${dy + 14} H138 V${dy + 58} H30 Z`, PAL.brass, 1.2, 0.65);
    // Brass abacus frame
    cut(g, round(34, dy - 20, 34, 20, 3), PAL.brass, { depth: 2, seed: 974 });
    cut(g, rect(38, dy - 16, 26, 12, 975), '#2e223e', { depth: 0, rim: 0 });
    for (let r = 0; r < 2; r++) {
      line(g, `M38 ${dy - 13 + r * 5} H64`, PAL.brass, 1.0);
      dot(g, 44 + r * 4, dy - 13 + r * 5, 2, '#f0b84b');
      dot(g, 56 - r * 3, dy - 13 + r * 5, 2, '#f0b84b');
    }
    // Gold coin stacks & ledger
    cut(g, rect(80, dy - 8, 34, 8, 976), '#2f7a6c', { depth: 1.5 });
    for (const [cx, ch] of [[122, 13], [131, 9]]) {
      cut(g, round(cx, dy - ch, 8, ch, 2), '#f0b84b', { depth: 1.2 });
    }
  } else if (id === 'desk_executive') {
    // Carved executive teak desk + tufted velvet chair behind + gold bell
    cut(g, path(`M58 ${dy} V${dy - 32} A24 15 0 0 1 106 ${dy - 32} V${dy} Z`, 58, dy - 47, 48, 47), '#7a253d', { depth: 3.5, to: '#4b1629', seed: 977 });
    line(g, `M64 ${dy - 26} H100 M64 ${dy - 15} H100`, PAL.brass, 1.1, 0.45);
    cut(g, rect(24, dy + 4, 120, 60, 978), '#4a2634', { depth: 5.5, to: '#281420' });
    cut(g, round(18, dy - 3, 132, 10, 3.5), '#ebd5b0', { depth: 3 });
    // Ornate gold front crest
    cut(g, round(60, dy + 18, 48, 26, 5), '#361b28', { depth: 0, rim: 0.4 });
    cut(g, round(66, dy + 24, 36, 14, 3), PAL.brass, { depth: 1.5 });
    // Brass bell + deluxe contract book
    cut(g, path(`M34 ${dy - 3} Q41 ${dy - 13} 48 ${dy - 3} Z`, 34, dy - 13, 14, 10), '#f4c752', { depth: 1.5 });
    dot(g, 41, dy - 14, 1.8, RIM);
    cut(g, rect(100, dy - 11, 34, 9, 979), '#8c2f45', { depth: 1.5 });
    line(g, `M104 ${dy - 7} H130`, '#f6d47a', 1.4);
  } else {
    // Starter: desk_crate (cozy stacked wooden shipping crate + open notebook + inkpot + small lantern)
    cut(g, rect(34, dy + 10, 94, 52, 980, 0.7), '#8b634a', { depth: 4.5, to: '#593b2e' });
    cut(g, round(30, dy + 6, 102, 7, 2), '#a27658', { depth: 2.5, to: '#74503c' });
    line(g, `M36 ${dy + 26} H126 M36 ${dy + 44} H126 M36 ${dy + 14} L126 ${dy + 58}`, '#4a3126', 2.0, 0.58);
    // Warm notebook & inkpot on top
    cut(g, rect(44, dy - 1, 32, 7, 981), '#e8d7b6', { depth: 1.5 });
    line(g, `M48 ${dy + 2} H72`, '#7a5c68', 1.1, 0.6);
    cut(g, oval(92, dy + 2, 5, 4), '#3a2d4c', { depth: 1 });
    line(g, `M94 ${dy} L102 ${dy - 10}`, '#f4e8d0', 1.8);
    // Tiny warm desk mug
    cut(g, round(108, dy - 4, 11, 10, 3), '#9e4756', { depth: 1.2 });
  }
}

// ---- 6. LOUNGE / COMPANION CORNER (Right Side, x=222..342, y=166..278) ----
function drawCorner(g, id) {
  const cy = 220;
  if (id === 'corner_teapot') {
    // Cozy low wooden tea table + steaming ceramic teapot + teacup
    cut(g, round(238, cy + 16, 86, 32, 4), '#6b433b', { depth: 4.5, to: '#3f2526', seed: 982 });
    cut(g, round(234, cy + 10, 94, 8, 3), '#9c6b53', { depth: 2.5 });
    // Cream watercolor teapot
    cut(g, oval(272, cy - 2, 16, 13), '#e8d9be', { depth: 2.5, to: '#c4ae8c', seed: 983 });
    cut(g, path(`M256 ${cy - 1} Q247 ${cy - 4} 249 ${cy - 12}`, 247, cy - 12, 10, 12), '#d8c3a0', { depth: 1 });
    line(g, `M287 ${cy - 8} Q295 ${cy - 2} 287 ${cy + 4}`, '#c4ae8c', 2.6);
    cut(g, oval(272, cy - 15, 6.5, 3.2), '#9e3e52', { depth: 1 });
    // Warm rising steam wisps
    line(g, `M266 ${cy - 22} Q262 ${cy - 32} 269 ${cy - 40} M276 ${cy - 24} Q282 ${cy - 34} 275 ${cy - 43}`, '#fff8ee', 2.0, 0.65);
    // Tiny teacup
    cut(g, round(302, cy, 14, 11, 3), '#9e3e52', { depth: 1.5 });
  } else if (id === 'corner_velvet') {
    // Plush burgundy velvet armchair + cream throw pillow
    cut(g, round(232, cy - 22, 98, 72, 14), '#872942', { depth: 5.5, to: '#501629', seed: 984 });
    cut(g, round(244, cy - 14, 74, 38, 10), '#a63653', { depth: 1.5, to: '#732138' });
    // Rolled armrests
    cut(g, round(226, cy + 2, 20, 46, 9), '#78223a', { depth: 3 });
    cut(g, round(316, cy + 2, 20, 46, 9), '#78223a', { depth: 3 });
    // Cream throw pillow
    cut(g, round(272, cy - 4, 28, 24, 6), '#f2e1be', { depth: 2, to: '#d4bd94' });
    dot(g, 286, cy + 8, 2.3, PAL.brass);
  } else if (id === 'corner_blackcat') {
    // Woven cozy pet basket + curled sleeping black cat with golden collar
    cut(g, oval(284, cy + 34, 46, 19), '#a67b56', { depth: 4.5, to: '#694833', seed: 985 });
    cut(g, oval(284, cy + 30, 38, 14), '#d65a6e', { depth: 0, rim: 0.4 });
    // Curled black cat body
    cut(g, oval(282, cy + 22, 23, 15), '#27203a', { depth: 2.5, to: '#171226', seed: 986 });
    // Sleeping head & pointy ears
    cut(g, oval(265, cy + 17, 11.5, 10.5), '#2d2542', { depth: 2 });
    cut(g, cutPoly([[256, cy + 11], [259, cy + 1], [265, cy + 9]], 987, 0.2), '#2d2542', { depth: 1 });
    cut(g, cutPoly([[266, cy + 9], [272, cy + 1], [275, cy + 11]], 988, 0.2), '#2d2542', { depth: 1 });
    // Closed happy sleeping eyes & golden bell collar
    line(g, `M259 ${cy + 17} q3 3 5 0 M267 ${cy + 17} q3 3 5 0`, '#f4d58d', 1.4);
    line(g, `M260 ${cy + 25} Q267 ${cy + 29} 275 ${cy + 25}`, '#d9485e', 2.4);
    dot(g, 267, cy + 28, 2.6, '#f4c752');
    // Curled tail & gentle "z" floating
    line(g, `M301 ${cy + 25} Q315 ${cy + 17} 307 ${cy + 7}`, '#27203a', 4.5);
    line(g, `M249 ${cy - 3} H255 L249 ${cy + 3} H255`, '#fff8ee', 1.4, 0.72);
  } else {
    // Starter: corner_cushion (cozy quilted floor cushion + folded plaid throw)
    cut(g, oval(284, cy + 36, 40, 16), '#78567b', { depth: 4, to: '#4b3556', seed: 989 });
    cut(g, oval(284, cy + 31, 28, 10), '#e6d3b1', { depth: 1.5, to: '#c7af88' });
    dot(g, 284, cy + 31, 3.0, '#8c2f45');
    // Small cozy side footstool / pillow behind cushion
    cut(g, round(296, cy + 12, 26, 20, 6), '#9e4756', { depth: 2.5, to: '#6a2a3a', seed: 988 });
    dot(g, 309, cy + 22, 2.0, PAL.brass);
  }
}

// ---- 7. LAMP & AMBIENT LIGHTING (Ceiling Beam / Right Wall) ----
function drawLamp(g, id) {
  const { w } = MANAGER_ROOM_SIZE;
  if (id === 'lamp_linen') {
    halo(g, w / 2, 74, 128, '255,216,142', 0.36);
    cut(g, oval(180, 18, 6, 3), PAL.brass, { depth: 1 });
    line(g, 'M180 18 V32', PAL.brass, 2.2);
    cut(g, cutPoly([[158, 54], [167, 32], [193, 32], [202, 54]], 990, 0.3), '#f7e6c4', { depth: 3.5, to: '#dfbe89' });
    line(g, 'M158 54 H202', PAL.brass, 1.6);
    dot(g, 180, 54, 4.8, '#fff7dc', 0.92);
  } else if (id === 'lamp_spirit') {
    // Floating spirit lantern hanging cleanly from right ceiling arch
    halo(g, 284, 90, 96, '142,226,255', 0.38);
    halo(g, 284, 90, 48, '196,158,255', 0.28);
    cut(g, oval(284, 24, 5, 2.8), PAL.brass, { depth: 1 });
    line(g, 'M284 24 V60', '#3a3154', 2.0);
    cut(g, path('M270 74 Q284 56 298 74 V96 Q284 106 270 96 Z', 270, 60, 28, 44), '#3a3154', { depth: 3.5, seed: 991 });
    cut(g, round(275, 73, 18, 22, 6), '#c9f3ff', { depth: 0, rim: 0.6, to: '#87c5f0' });
    dot(g, 284, 84, 4.5, '#ffffff', 0.95);
  } else if (id === 'lamp_chandelier') {
    // Ornate mini brass & crystal chandelier anchored to ceiling rosette
    halo(g, w / 2, 62, 144, '255,224,154', 0.42);
    cut(g, oval(180, 18, 8, 3.5), PAL.brass, { depth: 1.5 });
    line(g, 'M180 18 V32', PAL.brass, 2.4);
    line(g, 'M142 46 Q180 34 218 46', PAL.brass, 2.6);
    line(g, 'M154 52 Q180 62 206 52', '#e8f4ff', 1.4, 0.8);
    for (const cx of [144, 167, 193, 216]) {
      cut(g, rect(cx - 2, 36, 4, 10, 992 + cx), '#fff6e0', { depth: 1 });
      dot(g, cx, 33, 3.2, '#ffe182', 0.95);
      dot(g, cx, 32, 1.4, '#ffffff', 0.95);
    }
    for (const [sx, sy] of [[154, 60], [180, 64], [206, 60]]) {
      cut(g, cutPoly([[sx, sy - 4], [sx + 3, sy], [sx, sy + 4], [sx - 3, sy]], 995 + sx, 0.1), '#ffffff', { depth: 0.8 });
    }
  } else {
    // Starter: lamp_candle (brass candlestick on cozy right wall ledge)
    halo(g, 284, 100, 74, '255,204,118', 0.34);
    cut(g, round(266, 118, 38, 6.5, 2), '#69443e', { depth: 2.5 });
    line(g, 'M274 124.5 v7 M296 124.5 v7', PAL.brass, 1.8);
    cut(g, rect(281, 98, 6.5, 20, 996), '#f7ebd2', { depth: 1.5 });
    cut(g, oval(284, 118, 9.5, 3), PAL.brass, { depth: 1 });
    cut(g, oval(284, 92, 3.6, 5.8), '#ffcb5c', { depth: 0, rim: 0.6 });
    dot(g, 284, 93, 1.8, '#fffaf0', 0.95);
  }
}

// ---- 8. FOREGROUND SHADOW-BOX FRAME ----
function drawRoomFrame(g) {
  const { w, h } = MANAGER_ROOM_SIZE;
  for (const px of [-2, w - 12]) {
    cut(g, rect(px, 0, 14, h, 998 + px, 0.35), '#2a2042', { depth: 5, rim: 0.45 });
  }
  cut(g, rect(-4, h - 10, w + 8, 12, 999, 0.25), '#2b1e36', { depth: 3 });
  line(g, `M12 ${h - 10} H${w - 12}`, RIM, 1.0, 0.45);
}

// ---- PUBLIC API ----
export function managerRoomCanvas(equipped = DEFAULT_EQUIPPED) {
  const eq = { ...DEFAULT_EQUIPPED, ...(equipped || {}) };
  const [c, g] = canvas(MANAGER_ROOM_SIZE.w, MANAGER_ROOM_SIZE.h);
  drawWall(g, eq.wall);
  drawCeilingArch(g);
  drawShelf(g, eq.shelf);
  drawMirror(g);
  drawDesk(g, eq.desk);
  drawCorner(g, eq.corner);
  drawLamp(g, eq.lamp);
  drawRoomFrame(g);
  return c;
}

export function managerRoomUrl(equipped = DEFAULT_EQUIPPED) {
  const eq = { ...DEFAULT_EQUIPPED, ...(equipped || {}) };
  const key = `${eq.wall}|${eq.desk}|${eq.lamp}|${eq.corner}|${eq.shelf}`;
  if (roomUrlCache.has(key)) return roomUrlCache.get(key);
  const url = managerRoomCanvas(eq).toDataURL();
  if (roomUrlCache.size >= MAX_ROOM_CACHE) {
    const oldest = roomUrlCache.keys().next().value;
    roomUrlCache.delete(oldest);
  }
  roomUrlCache.set(key, url);
  return url;
}

// Zoomed 68x52 handcrafted paper-cut thumbnail per item for 390px horizontal cards (zero emojis!)
export function managerItemThumbUrl(itemId) {
  if (thumbUrlCache.has(itemId)) return thumbUrlCache.get(itemId);
  const [c, g] = canvas(68, 52);
  cut(g, round(2, 2, 64, 48, 8), '#352b4f', { depth: 0, rim: 0.5, to: '#231c38' });
  g.save();
  g.clip(round(2, 2, 64, 48, 8).path);
  if (itemId === 'wall_wood') {
    cut(g, rect(0, 0, 68, 36, 1001, 0.2), '#594150', { depth: 0, rim: 0, to: '#352639' });
    for (let x = 10; x < 68; x += 14) {
      line(g, `M${x} 0 V36`, '#2b1d2e', 1.4, 0.45);
      line(g, `M${x + 1.5} 0 V36`, RIM, 0.7, 0.16);
    }
    cut(g, rect(0, 34, 68, 18, 1002, 0.2), '#48303b', { depth: 2 });
    line(g, 'M0 34 H68', PAL.trim, 1.8, 0.8);
  } else if (itemId === 'wall_wine') {
    cut(g, rect(0, 0, 68, 36, 1003, 0.2), '#662642', { depth: 0, rim: 0, to: '#381529' });
    for (let x = 8; x < 68; x += 14) {
      line(g, `M${x} 0 V36`, '#8c3858', 5, 0.35);
      line(g, `M${x + 7} 0 V36`, PAL.brass, 0.9, 0.45);
    }
    cut(g, rect(0, 34, 68, 18, 1004, 0.2), '#3c202f', { depth: 2 });
    line(g, 'M0 34 H68', PAL.brass, 2.0, 0.9);
  } else if (itemId === 'wall_library') {
    cut(g, rect(0, 0, 68, 52, 1005, 0.2), '#28213e', { depth: 0, rim: 0 });
    cut(g, rect(4, 4, 60, 44, 1006, 0.2), '#442b34', { depth: 2 });
    cut(g, rect(8, 8, 52, 36, 1007, 0.2), '#201832', { depth: 0, rim: 0 });
    const cols = ['#8c2f45', '#3e6d68', '#c89236', '#694e8c', '#a6573e', '#4c658f'];
    for (let row = 0; row < 2; row++) {
      const sy = 25 + row * 19;
      cut(g, rect(6, sy, 56, 3.5, 1008 + row), '#603d43', { depth: 1 });
      for (let k = 0; k < 6; k++) {
        cut(g, rect(10 + k * 8, sy - 13 - (k % 3), 6.5, 13 + (k % 3), 1010 + row * 7 + k, 0.2), cols[(k + row * 2) % cols.length], { depth: 0.6, rim: 0.4 });
      }
    }
  } else if (itemId === 'wall_mulberry') {
    cut(g, rect(0, 0, 68, 38, 1018, 0.2), '#f2e3c6', { depth: 0, rim: 0, to: '#d7be96' });
    for (let x = 16; x < 68; x += 22) line(g, `M${x} 0 V38`, '#967050', 2.0, 0.52);
    for (let y = 14; y < 38; y += 14) line(g, `M0 ${y} H68`, '#967050', 1.5, 0.48);
    cut(g, rect(0, 36, 68, 16, 1019, 0.2), '#7a523e', { depth: 2 });
    line(g, 'M0 36 H68', '#e5be6a', 1.8, 0.9);
  } else if (itemId.startsWith('shelf_')) {
    g.translate(-10, -46);
    g.scale(0.74, 0.74);
    drawShelf(g, itemId);
  } else if (itemId.startsWith('desk_')) {
    g.translate(-4, -92);
    g.scale(0.50, 0.50);
    drawDesk(g, itemId);
  } else if (itemId.startsWith('corner_')) {
    g.translate(-122, -104);
    g.scale(0.55, 0.55);
    drawCorner(g, itemId);
  } else if (itemId.startsWith('lamp_')) {
    if (itemId === 'lamp_spirit' || itemId === 'lamp_candle') {
      g.translate(-148, -26);
      g.scale(0.64, 0.64);
    } else {
      g.translate(-74, -6);
      g.scale(0.60, 0.60);
    }
    drawLamp(g, itemId);
  }
  g.restore();
  const url = c.toDataURL();
  thumbUrlCache.set(itemId, url);
  return url;
}

// ---- 9. DIEGETIC SKILL CHARM ITEMS (Overlay sprites for .mroom-stage + skill icons) ----
const SKILL_AURA_RGB = Object.freeze({
  golden_bell: '255,214,102',
  spook_aura: '185,130,255',
  ghost_tea: '126,240,196',
  eagle_eye: '116,216,255',
  master_builder: '255,166,82',
  warp: '255,226,140',
});

function drawFourStar(g, cx, cy, sz, color = '#fff9e6', seed = 1100) {
  cut(g, cutPoly([
    [cx, cy - sz],
    [cx + sz * 0.34, cy - sz * 0.34],
    [cx + sz, cy],
    [cx + sz * 0.34, cy + sz * 0.34],
    [cx, cy + sz],
    [cx - sz * 0.34, cy + sz * 0.34],
    [cx - sz, cy],
    [cx - sz * 0.34, cy - sz * 0.34],
  ], seed, 0.05), color, { depth: 0, rim: 0, wash: 0, grain: 0 });
}

function drawSkillCharmObject(g, skillId, level = 1) {
  if (skillId === 'golden_bell') {
    // Brass front-desk service bell with burgundy ribbon bow
    cut(g, round(15, 41, 34, 7, 2.5), '#5a2e38', { depth: 2.5, to: '#341923', seed: 1111 });
    cut(g, path('M18 41 Q19 20 32 20 Q45 20 46 41 Z', 18, 20, 28, 21), '#e8b954', { depth: 3, to: '#a56e1e', seed: 1112 });
    line(g, 'M23 36 Q24 26 30 24', '#fff5d4', 2.4, 0.72);
    cut(g, rect(29.5, 14, 5, 6, 1113), PAL.brass, { depth: 1 });
    cut(g, oval(32, 14, 6.5, 2.6), '#f7d87c', { depth: 1.2, to: '#b37b24' });
    // Tiny burgundy paper bow on the base
    cut(g, cutPoly([[32, 43], [24, 39], [24, 46]], 1114, 0.2), '#9c2d48', { depth: 1 });
    cut(g, cutPoly([[32, 43], [40, 39], [40, 46]], 1115, 0.2), '#9c2d48', { depth: 1 });
    dot(g, 32, 43, 2.5, '#d65370');
    drawFourStar(g, 45, 19, level >= 3 ? 5.2 : 4.0, '#fff7d6', 1116);
  } else if (skillId === 'spook_aura') {
    // Twilight violet crystal orb on ornate brass claw pedestal
    cut(g, path('M22 47 L26 39 H38 L42 47 Z', 22, 39, 20, 8), PAL.brass, { depth: 2.5, to: '#8f5f1e', seed: 1121 });
    cut(g, oval(32, 28, 13.5, 13.5), '#8c5ad6', { depth: 3.5, to: '#40266e', seed: 1122 });
    // Swirling mist inside orb
    line(g, 'M23 30 Q29 22 36 25 Q40 27 37 33', '#e5caff', 2.6, 0.65);
    cut(g, oval(27.5, 23, 3.6, 2.4, -0.4), '#fff8ff', { depth: 0, rim: 0, wash: 0.2 });
    dot(g, 36.5, 31.5, 1.8, '#ffe6ff', 0.85);
    // Brass claw prongs embracing the orb
    line(g, 'M24 40 Q22 34 24 31 M40 40 Q42 34 40 31 M32 41 V37', '#f0c766', 1.8);
    drawFourStar(g, 19, 17, level >= 3 ? 4.8 : 3.6, '#efd9ff', 1123);
  } else if (skillId === 'ghost_tea') {
    // Cream porcelain teacup & saucer with glowing mint tea + rising steam curls
    cut(g, oval(32, 45, 17, 4.4), '#e8dcc4', { depth: 2.5, to: '#b8a586', seed: 1131 });
    line(g, 'M18 45 Q32 48 46 45', PAL.brass, 1.1, 0.7);
    // Cup handle
    line(g, 'M43 32 Q51 33 49 39 Q47 43 41 42', '#f4ead8', 3.4);
    line(g, 'M43 32 Q51 33 49 39 Q47 43 41 42', PAL.brass, 1.0, 0.55);
    // Cup body
    cut(g, path('M19 29 H45 L42 42 Q32 46 22 42 Z', 19, 29, 26, 17), '#f7efe0', { depth: 3, to: '#d4c3a5', seed: 1132 });
    cut(g, oval(32, 29.5, 12.5, 3.2), '#7ef0c4', { depth: 0, rim: 0.6, to: '#3d9e82' });
    line(g, 'M21 35 Q32 38 43 35', PAL.brass, 1.3, 0.75);
    // Delicate mint-cream steam curls
    line(g, 'M27 24 Q24 19 28 15 Q31 12 28 9', '#c8ffea', 2.0, 0.85);
    line(g, 'M36 23 Q39 18 35 14 Q33 11 36 8', '#fff8ee', 1.8, 0.78);
    drawFourStar(g, 45, 16, level >= 3 ? 4.4 : 3.4, '#d6fff0', 1133);
  } else if (skillId === 'eagle_eye') {
    // Antique brass magnifying glass / monocle with sky-blue faceted lens
    line(g, 'M38 35 L47 46', '#693c38', 5.2);
    line(g, 'M38 35 L47 46', PAL.brass, 1.4, 0.7);
    cut(g, oval(29, 26, 13.5, 13.5), PAL.brass, { depth: 3.5, to: '#946220', seed: 1141 });
    cut(g, oval(29, 26, 10.2, 10.2), '#8adfff', { depth: 0, rim: 0.6, to: '#3e7da8' });
    line(g, 'M23 22 L32 18 M22 27 L35 21', '#ffffff', 2.0, 0.58);
    drawFourStar(g, 28, 25, level >= 3 ? 5.6 : 4.4, '#fff9de', 1142);
  } else if (skillId === 'master_builder') {
    // Rolled teal-indigo blueprint scroll with amber-gold ribbon + brass divider
    cut(g, path('M17 38 L39 18 Q44 16 47 20 Q49 24 46 28 L25 46 Q20 48 17 44 Q15 41 17 38 Z', 15, 16, 34, 32), '#3d6f8a', { depth: 3.5, to: '#23425c', seed: 1151 });
    cut(g, oval(42.5, 22.5, 4.2, 5.4, -0.7), '#d9eef7', { depth: 1, to: '#94b8cc' });
    dot(g, 42.5, 22.5, 1.8, '#2b4a63');
    // Subtle architectural grid lines on scroll
    line(g, 'M24 34 L36 24 M27 39 L39 29', '#c2e6f7', 1.1, 0.52);
    // Warm amber-gold ribbon wrap
    line(g, 'M28 28 L35 37', '#ffa652', 5.2);
    line(g, 'M28 28 L35 37', '#fff2d6', 1.3, 0.72);
    // Tiny brass compass divider beside scroll
    line(g, 'M18 22 L13 38 M18 22 L23 36', PAL.brass, 2.0);
    dot(g, 18, 21, 2.4, '#ffe182');
    drawFourStar(g, 46, 36, level >= 3 ? 4.6 : 3.6, '#ffe8b8', 1152);
  } else if (skillId === 'warp') {
    // Wall-hung Golden Star Skeleton Key (NG+ Warp charm)
    // Brass wall peg & burgundy silk cord
    cut(g, oval(32, 9, 4.2, 4.2), PAL.brass, { depth: 1.5, to: '#8c5d1d' });
    dot(g, 31, 8, 1.3, '#fff3c4');
    line(g, 'M32 11 L26 20 M32 11 L38 20', '#9c2d48', 1.7, 0.9);
    // Ornate golden star bow & key shaft
    cut(g, oval(32, 23, 9.5, 9.5), '#f3c75a', { depth: 3, to: '#a8701d', seed: 1161 });
    cut(g, oval(32, 23, 5.4, 5.4), '#3b2854', { depth: 0, rim: 0.45 });
    drawFourStar(g, 32, 23, 4.6, '#fff7d4', 1162);
    cut(g, round(29.8, 31, 4.4, 21, 2), '#f3c75a', { depth: 2.5, to: '#a8701d', seed: 1163 });
    cut(g, round(33, 42, 7.5, 3.2, 1.2), '#f3c75a', { depth: 1.5, to: '#a8701d' });
    cut(g, round(33, 47, 5.5, 3.0, 1.2), '#f3c75a', { depth: 1.5, to: '#a8701d' });
    drawFourStar(g, 45, 22, 4.2, '#fff9e0', 1164);
    drawFourStar(g, 19, 36, 3.2, '#ffe8a8', 1165);
  }
}

/** Transparent 64x64 diegetic charm sprite (mounted on mini wall sconce / peg) for .mroom-stage overlay. */
export function managerSkillCharmUrl(skillId, level = 1) {
  const lv = Math.max(1, Math.min(3, Number(level) || 1));
  const key = `${skillId}|${lv}`;
  if (skillCharmCache.has(key)) return skillCharmCache.get(key);
  const [c, g] = canvas(64, 64);
  const rgb = SKILL_AURA_RGB[skillId] || '255,214,102';
  const auraR = skillId === 'warp' ? 27 : 22 + lv * 3.5;
  const auraA = skillId === 'warp' ? 0.44 : 0.24 + lv * 0.08;
  halo(g, 32, 31, auraR, rgb, auraA);

  if (skillId !== 'warp') {
    // Mini dark-walnut & brass wall sconce shelf beneath the skill charm
    cut(g, round(10, 47, 44, 6, 2.5), '#6b423c', { depth: 3, to: '#422526', seed: 1105 });
    line(g, 'M12 47.8 H52', PAL.brass, 1.2, 0.8);
    line(g, 'M18 53 v6 M46 53 v6', PAL.brass, 2.0);
    // Tiny brass level pips embedded on the sconce front (Lv.1-3)
    const pips = lv === 1 ? [32] : lv === 2 ? [27, 37] : [23, 32, 41];
    for (const px of pips) dot(g, px, 50.2, 1.7, '#ffe699', 0.95);
  }

  drawSkillCharmObject(g, skillId, lv);
  const url = c.toDataURL();
  skillCharmCache.set(key, url);
  return url;
}

/** Compact 48x48 rounded paper-cut icon tile for the skill switcher bar & picker cards. */
export function managerSkillIconUrl(skillId) {
  if (skillIconCache.has(skillId)) return skillIconCache.get(skillId);
  const [c, g] = canvas(48, 48);
  const rgb = SKILL_AURA_RGB[skillId] || '255,214,102';
  cut(g, round(2, 2, 44, 44, 10), '#352b4f', { depth: 0, rim: 0.55, to: '#211936' });
  g.save();
  g.clip(round(2, 2, 44, 44, 10).path);
  halo(g, 24, 24, 22, rgb, 0.34);
  g.translate(1, 2);
  g.scale(0.72, 0.72);
  drawSkillCharmObject(g, skillId, 3);
  g.restore();
  const url = c.toDataURL();
  skillIconCache.set(skillId, url);
  return url;
}
