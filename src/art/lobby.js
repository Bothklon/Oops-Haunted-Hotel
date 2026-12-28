// Floor G (Grand Lobby / Reception Floor) modular watercolor shadow-box pieces.
// Exact building geometry match with src/art/elevator.js:
//   Left wing (Reception Counter): 192x94 at x = -231
//   Center (Grand Arch + Shaft):    78x94 at x = -39
//   Right wing (Lounge + Trolley): 192x94 at x = +39
// Zero runtime filters; all textures <= 192px for iOS Safari VRAM safety (~0.35 MB total).
import { INK, RIM, bake, cut, line, dot, halo, rect, round, oval, path, cutPoly } from './paint.js';
import { PAL } from './pieces.js';

export const LOBBY = {
  wingW: 192,
  centerW: 78,
  h: 94,
  leftX: -231,
  centerX: -39,
  rightX: 39,
  // Suggested diegetic tap hitboxes relative to (0, LOBBY_Y)
  hitboxes: {
    counter: { x: -225, y: 8, w: 132, h: 80 },
    managerDoor: { x: -145, y: 18, w: 46, h: 46 },
    ghostLounge: { x: 45, y: 8, w: 180, h: 80 },
  },
};

const clampTier = (t) => Math.max(0, Math.min(2, t | 0));

function drawLobbyWallBase(g, w, h, tier, seed) {
  const wallTop = ['#4a3e60', '#58446c', '#644468'][tier];
  const wallBot = ['#312846', '#3a2c4f', '#3d2747'][tier];
  cut(g, rect(0, 0, w, h, seed), wallTop, { depth: 2, to: wallBot });

  // Vertical watercolor wallpaper stripes (tier 1+)
  if (tier >= 1) {
    const stripeCol = tier === 2 ? '#805278' : '#6c5686';
    for (let x = 12; x < w; x += 20) {
      line(g, `M${x} 4 V${h - 24}`, stripeCol, 6, 0.22);
    }
  }

  // Lower wooden wainscot paneling
  const wood = ['#513a42', '#644244', '#703d42'][tier];
  cut(g, rect(0, h - 34, w, 24, seed + 1), wood, { depth: 1.5, to: '#3a2630' });
  line(g, `M0 ${h - 34} H${w}`, tier === 2 ? PAL.brass : PAL.trim, 1.6, 0.75);

  // Crown molding & floor sill
  cut(g, rect(0, 0, w, 7, seed + 2), tier === 2 ? '#6e3a48' : '#4a3548', { depth: 2 });
  if (tier >= 1) line(g, `M0 7 H${w}`, PAL.brass, 1.2, 0.7);
  cut(g, rect(0, h - 10, w, 10, seed + 3), PAL.trim, { depth: 2, to: '#cdb58f' });

  // Cracks & cobweb for starter tier 0
  if (tier === 0) {
    line(g, 'M16 14 L24 26 L20 34 M162 20 L156 32', '#261f38', 1.2, 0.55);
    line(g, 'M2 7 L18 7 M2 7 L14 19 M2 7 L6 22', '#d8d2e6', 0.8, 0.45);
  }
}

// Left Wing (192x94): Reception Counter, Key Rack, Brass Bell, Warm Lamps & Guest Queue Rug
export function lobbyLeft(tier = 0) {
  const t = clampTier(tier);
  return bake(`lobby-left-t${t}`, LOBBY.wingW, LOBBY.h, (g) => {
    const w = LOBBY.wingW, h = LOBBY.h;
    drawLobbyWallBase(g, w, h, t, 810 + t * 20);

    // Warm overhead lobby lighting
    halo(g, 62, 26, 32, '255,214,138', 0.28 + t * 0.08);
    halo(g, 146, 28, 28, '255,214,138', 0.22 + t * 0.08);

    // Ceiling fixture (bare bulb -> glass globe -> mini brass chandelier)
    for (const lx of [62, 146]) {
      line(g, `M${lx} 7 V18`, PAL.brass, 1.4);
      if (t === 0) {
        cut(g, oval(lx, 20, 4, 4.5), '#ffe7a8', { depth: 0, rim: 0.7 });
      } else if (t === 1) {
        cut(g, oval(lx, 21, 7, 5.5), '#fff1c4', { depth: 1.5, to: '#f2c46d' });
        line(g, `M${lx - 7} 18 H${lx + 7}`, PAL.brass, 1.6);
      } else {
        line(g, `M${lx - 12} 22 Q${lx} 16 ${lx + 12} 22`, PAL.brass, 1.8);
        for (const ox of [-11, 0, 11]) {
          cut(g, oval(lx + ox, 19, 3.2, 4.5), '#fff4cf', { depth: 0, rim: 0.9 });
        }
      }
    }

    // Wall Key-Rack Board behind the reception desk (x=22..76, y=28..58)
    cut(g, round(20, 26, 56, 32, 4), '#6b4542', { depth: 3, seed: 820 + t });
    cut(g, round(24, 30, 48, 24, 2), '#2b2240', { depth: 0, rim: 0 });
    for (let r = 0; r < 2; r++) {
      const ry = 37 + r * 11;
      line(g, `M27 ${ry} H69`, '#875c4e', 1.4);
      for (let c = 0; c < 4; c++) {
        const kx = 32 + c * 11;
        dot(g, kx, ry, 1.1, PAL.brass);
        if ((r + c) % 3 !== 0) {
          line(g, `M${kx} ${ry + 1} v4`, PAL.brass, 1.0);
          dot(g, kx, ry + 6, 1.6, r === 0 && c === 3 ? '#c94c66' : '#ebd8b5');
        }
      }
    }

    // Miniature Arched Manager's Private Door behind reception counter (x=88..118, y=22..56)
    halo(g, 103, 40, 22, '255,214,138', 0.26);
    cut(g, path('M88 56 V35 A15 13 0 0 1 118 35 V56 Z', 88, 22, 30, 34), '#5d3b42', { depth: 2.5, seed: 825 });
    cut(g, path('M91 55 V36 A12 10 0 0 1 115 36 V55 Z', 91, 26, 24, 29), '#452836', { depth: 1, to: '#2c1926' });
    cut(g, round(96, 33, 14, 5, 1.5), PAL.brass, { depth: 0.8 });
    dot(g, 94, 44, 1.6, PAL.brass);
    dot(g, 94, 47, 1.0, '#ffe8aa', 0.9);

    // Reception Front Desk (x=14..116, y=54..84)
    const deskCol = ['#7a5146', '#6b3e44', '#4d2b3b'][t];
    const deskTop = ['#d6be96', '#e8d5b3', '#f4ead8'][t];
    cut(g, rect(14, 57, 98, 27, 830 + t), deskCol, { depth: 4, to: '#3b242c' });
    // Recessed brass/wood panels on desk front
    for (const px of [20, 52, 84]) {
      cut(g, round(px, 62, 24, 17, 2), '#4a2c38', { depth: 0, rim: 0.4 });
      if (t >= 1) line(g, `M${px + 2} 64 H${px + 22} V77 H${px + 2} Z`, PAL.brass, 0.9, 0.65);
    }
    // Desk counter slab top
    cut(g, round(11, 53, 104, 6, 3), deskTop, { depth: 2.5, seed: 835 });
    // Brass service bell + ledger book on counter
    cut(g, path('M88 53 Q93 45 98 53 Z', 88, 45, 10, 8), PAL.brass, { depth: 1.5 });
    dot(g, 93, 45, 1.4, RIM);
    cut(g, rect(34, 49, 20, 4, 836), '#8c2f45', { depth: 1 });
    line(g, 'M36 51 H52', '#f4ead8', 1.0, 0.8);

    // Guest Queue Carpet Runner on right half (x=120..186) leading from center door to desk
    const rugCol = ['#7b5664', '#9c364c', '#a82c48'][t];
    cut(g, rect(120, 81, 68, 4, 838), rugCol, { depth: 0, rim: 0.5 });
    if (t === 2) {
      // Velvet queue stanchion posts (gold!)
      for (const sx of [136, 174]) {
        line(g, `M${sx} 64 V82`, PAL.brass, 2.2);
        dot(g, sx, 63, 2.5, PAL.brass);
      }
      line(g, 'M136 68 Q155 75 174 68', '#c23a56', 2.0);
    }
  });
}

// Center Shaft Lobby Base (78x94): Grand Double Entrance Doors + Brass Elevator Base + Stairs Start
export function lobbyCenter(tier = 0) {
  const t = clampTier(tier);
  return bake(`lobby-center-t${t}`, LOBBY.centerW, LOBBY.h, (g) => {
    const w = LOBBY.centerW, h = LOBBY.h;
    cut(g, rect(2, 0, w - 4, h, 840 + t), '#3a2e54', { depth: 0, rim: 0, to: '#241c38' });

    // Left lane: Elevator base pit + brass arch gate (x=4..40)
    line(g, 'M8 0 V84 M36 0 V84', '#7a6342', 1.6, 0.7);
    line(g, 'M22 0 V84', '#b89552', 1.0, 0.45);
    halo(g, 22, 36, 18, '255,214,136', 0.35 + t * 0.1);
    line(g, 'M7 22 Q22 10 37 22', PAL.brass, 2.2, 0.9);
    // Decorative brass elevator floor indicator dial
    cut(g, oval(22, 13, 6, 4), '#2a2142', { depth: 1 });
    line(g, 'M18 13 Q22 10 26 13', PAL.brass, 1.2);

    // Center divider pillar
    cut(g, rect(39, 0, 5, h - 10, 842), PAL.wall, { depth: 2, to: '#42355c' });

    // Right lane: Clean wooden staircase landing down to Floor G (cutaway dollhouse style)
    for (let i = 0; i < 6; i++) {
      const sy = 10 + i * 12;
      cut(g, rect(46 + (i % 2) * 3, sy, 23, 5, 845 + i), PAL.wood, { depth: 1.5, wash: 0.4 });
    }
    line(g, 'M47 12 L71 80', PAL.brass, 1.8, 0.85);

    // Floor sill
    cut(g, rect(0, h - 10, w, 10, 849), PAL.trim, { depth: 2, to: '#cdb58f' });
  });
}

// Right Wing (192x94): Guest Waiting Sofa, Brass Luggage Trolley & Ghost Lounge Corner
export function lobbyRight(tier = 0) {
  const t = clampTier(tier);
  return bake(`lobby-right-t${t}`, LOBBY.wingW, LOBBY.h, (g) => {
    const w = LOBBY.wingW, h = LOBBY.h;
    drawLobbyWallBase(g, w, h, t, 860 + t * 20);

    // Warm waiting-area glow + cool ectoplasm glow on Ghost Lounge side
    halo(g, 56, 42, 30, '255,212,138', 0.24 + t * 0.08);
    halo(g, 148, 46, 30, '156,120,235', 0.26 + t * 0.06);

    // Crooked Haunted Hotel Portrait above sofa (x=36..78, y=18..48)
    cut(g, rect(38, 18, 38, 28, 870 + t, 0.6), t >= 1 ? PAL.brass : '#6b4e44', { depth: 3 });
    cut(g, rect(42, 22, 30, 20, 871, 0.2), '#2b2648', { depth: 0, rim: 0, to: '#4a3d6c' });
    dot(g, 57, 30, 4.5, '#f4dfa4', 0.85); // tiny glowing moon in painting
    if (t >= 1) {
      dot(g, 51, 34, 1.3, '#ff90a8'); // tiny spooky eyes!
      dot(g, 55, 34, 1.3, '#ff90a8');
    }

    // Waiting Sofa (x=22..90, y=54..84)
    const sofaCol = ['#6f6278', '#8c3b52', '#9c2d4a'][t];
    cut(g, round(24, 54, 62, 20, 7), sofaCol, { depth: 3.5, seed: 874 + t });
    cut(g, round(20, 64, 12, 18, 4), sofaCol, { depth: 2.5 });
    cut(g, round(78, 64, 12, 18, 4), sofaCol, { depth: 2.5 });
    cut(g, round(26, 68, 58, 12, 4), t === 0 ? '#84748c' : '#b84c66', { depth: 2 });
    // Gold tufting dots on Tier 2
    if (t === 2) {
      for (const dx of [38, 55, 72]) dot(g, dx, 62, 1.5, PAL.brass);
    }

    // Potted Lobby Plant (tier 1+) next to sofa
    if (t >= 1) {
      cut(g, cutPoly([[96, 84], [108, 84], [110, 70], [94, 70]], 877, 0.3), '#a65c48', { depth: 2 });
      cut(g, oval(102, 60, 10, 12), '#3e7a66', { depth: 2, to: '#285247' });
      cut(g, oval(96, 63, 7, 8), '#4d8f78', { depth: 1.5 });
    }

    // Right Corner: Ghost Lounge Table & Ectoplasm Lantern (x=122..178)
    cut(g, round(130, 62, 42, 6, 3), '#4b365e', { depth: 2 });
    line(g, 'M136 68 V84 M166 68 V84', '#38284a', 3);
    // Glowing ghost-tea lantern on table
    cut(g, round(146, 48, 10, 14, 4), '#a88ce8', { depth: 2, to: '#6f52b8' });
    dot(g, 151, 54, 3, '#f6efff', 0.9);
    // Tiny vintage luggage trolley silhouette (tier 1+)
    if (t >= 1) {
      line(g, 'M116 82 V50 Q122 44 128 50 V82', PAL.brass, 1.8);
      cut(g, rect(117, 68, 10, 12, 879), '#b87a48', { depth: 1.5 });
    }
  });
}

// Holiday Rush Festive Bunting Overlay for Floor G wings (192x22, tucked cleanly along top ceiling)
export function lobbyHolidayBunting() {
  return bake('lobby-holiday-bunting', LOBBY.wingW, 22, (g) => {
    const w = LOBBY.wingW;
    line(g, `M4 4 Q${w * 0.25} 14 ${w * 0.5} 5 Q${w * 0.75} 14 ${w - 4} 4`, '#f6dfa4', 1.3, 0.9);
    const cols = ['#c23a56', '#e6a83a', '#4f8f8a', '#9c6ade'];
    for (let i = 0; i < 9; i++) {
      const px = 14 + i * 20;
      const py = i % 4 === 1 || i % 4 === 2 ? 10 : 7;
      cut(g, cutPoly([[px - 4.5, py], [px + 4.5, py], [px, py + 7.5]], 890 + i, 0.25), cols[i % cols.length], { depth: 1 });
    }
  });
}

// Data URL helpers for HTML previews / thumbnails
const urlCache = new Map();
export function lobbyPieceUrls(tier = 0) {
  const t = clampTier(tier);
  if (!urlCache.has(t)) {
    urlCache.set(t, {
      left: lobbyLeft(t).canvas.toDataURL(),
      center: lobbyCenter(t).canvas.toDataURL(),
      right: lobbyRight(t).canvas.toDataURL(),
      bunting: lobbyHolidayBunting().canvas.toDataURL(),
    });
  }
  return urlCache.get(t);
}

export async function warmLobbyTextures(renderer, tier = 0) {
  const entries = [lobbyLeft(tier), lobbyCenter(tier), lobbyRight(tier), lobbyHolidayBunting()];
  if (renderer?.prepare?.upload) {
    for (const e of entries) await renderer.prepare.upload(e.texture);
  }
  return entries.length;
}
