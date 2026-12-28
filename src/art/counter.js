// Front-desk guest counter & ghost lounge desk in Watercolor Shadow-Box Paper-Cut style.
// Pre-baked 2x via paint.js (zero runtime filters). Layered as bg -> actor -> fg so characters stand behind the desk.
import { INK, RIM, bake, cut, line, dot, halo, rect, round, oval, path, cutPoly, mix } from './paint.js';
import { PAL } from './pieces.js';

export const COUNTER_SIZE = { w: 360, h: 330 };
// Legacy export kept for compatibility (Manager's Private Room entry moved out of Counter scene)
export const COUNTER_DOOR_RECT = Object.freeze({ x: 254, y: 158, w: 68, h: 106 });

function drawGuestBg(g, eventKind) {
  const { w, h } = COUNTER_SIZE;
  const yo = 134; // Shifts lobby & guest down to nearly mid-screen, opening a grand double-height hotel atrium above

  // 1. Deep plum-violet Grand Lobby & Upper Atrium wall (rich dreamy watercolor blooms)
  cut(g, rect(0, 0, w, h, 701, 0.2), '#33274a', { depth: 0, rim: 0, to: '#1f1833' });
  // Vertical watercolor wallpaper stripes in lower lobby
  for (let x = 16; x < w - 12; x += 24) {
    line(g, `M${x} ${18 + yo} V${122 + yo}`, '#584674', 7, 0.18);
  }

  // 2. Upper Double-Height Mezzanine Balcony & Gallery (fills y = 26..140 richly without clutter)
  // Upper dark gallery recess
  cut(g, rect(12, 24, w - 24, 96, 705, 0.2), '#261d3c', { depth: 0, rim: 0, to: '#1a142c' });
  // Twin tall arched 2nd-floor gallery windows flanking center
  for (const wx of [44, 248]) {
    const wArch = `M${wx} 102 V62 A34 26 0 0 1 ${wx + 68} 62 V102 Z`;
    cut(g, path(wArch, wx, 36, 68, 66), '#1d254c', { depth: 0, rim: 0, to: '#353e72' });
    line(g, wArch, '#583b46', 3.4);
    line(g, `M${wx + 34} 38 V102 M${wx} 70 H${wx + 68}`, '#583b46', 1.6, 0.8);
    // Warm balcony sconce beside each upper window
    const sx = wx === 44 ? 128 : 232;
    halo(g, sx, 68, 28, '255,212,134', 0.28);
    cut(g, rect(sx - 2.5, 72, 5, 11, sx), PAL.brass, { depth: 1 });
    dot(g, sx, 68, 2.5, '#fff5cc', 0.9);
  }
  // Subtle recessed Gothic wall bay in center (frames chandelier chain cleanly without slicing a portrait)
  const bayArch = 'M148 98 V60 A32 22 0 0 1 212 60 V98 Z';
  cut(g, path(bayArch, 148, 38, 64, 60), '#201836', { depth: 0, rim: 0.18, to: '#2c2246' });
  line(g, bayArch, '#4a3346', 2.2, 0.75);
  line(g, 'M154 96 V62 A26 18 0 0 1 206 62 V96', PAL.brass, 0.9, 0.32);

  // Wooden 2nd-floor Mezzanine Balustrade & Railings overlooking the lobby (y = 98..134)
  cut(g, rect(10, 98, w - 20, 7, 707, 0.3), '#633e46', { depth: 3 });
  line(g, 'M10 99 H350', PAL.brass, 1.2, 0.6);
  for (let bx = 22; bx <= 338; bx += 16) {
    cut(g, rect(bx - 2, 105, 4, 21, 708 + bx), '#4c2f3b', { depth: 1, rim: 0.25 });
  }
  // Heavy mahogany mezzanine fascia beam dividing upper atrium from ground-floor lobby
  cut(g, rect(-4, 124, w + 8, 16, 709, 0.35), '#4e323f', { depth: 5, to: '#34202d' });
  line(g, `M0 125.5 H${w}`, PAL.brass, 1.3, 0.65);
  line(g, `M0 139 H${w}`, '#241624', 2, 0.7);

  // 3. Receding Grand Lobby Floor & Symmetrical Crimson Carpet Runner
  cut(g, rect(-4, 120 + yo, w + 8, h - (120 + yo) + 4, 703, 0.25), '#3c2635', { depth: 0, rim: 0, to: '#261724' });
  line(g, `M0 ${120 + yo} H${w}`, '#6b4a56', 1.6, 0.65);
  cut(g, cutPoly([[122, 120 + yo], [238, 120 + yo], [268, 162 + yo], [92, 162 + yo]], 704, 0.3), '#6e273c', { depth: 1, rim: 0.25, to: '#4b1a2a' });
  line(g, `M130 ${121 + yo} L104 ${160 + yo} M230 ${121 + yo} L256 ${160 + yo}`, PAL.brass, 1.3, 0.65);

  // 4. Center Background: Grand Arched Glass Hotel Entrance Doors looking out to the moonlit night
  const doorArch = `M118 ${120 + yo} V${58 + yo} A62 40 0 0 1 242 ${58 + yo} V${120 + yo} Z`;
  cut(g, path(doorArch, 118, 18 + yo, 124, 102), '#1a2146', { depth: 0, rim: 0, to: '#353e72' });
  halo(g, 180, 56 + yo, 58, '182,208,255', 0.20);
  // Crescent moon placed cleanly in left upper glass pane (clear of guest's head silhouette!)
  cut(g, oval(140, 46 + yo, 9), '#f6dfa4', { depth: 1, wash: 0.45 });
  dot(g, 136, 43 + yo, 7.8, '#222b56', 0.96);
  // Faint misty hills & wrought-iron hotel gate outside
  cut(g, path(`M118 ${94 + yo} Q150 ${84 + yo} 180 ${91 + yo} Q212 ${98 + yo} 242 ${88 + yo} V${120 + yo} H118 Z`, 118, 84 + yo, 124, 36), '#2a335e', { depth: 0, rim: 0.2 });
  for (let gx = 130; gx <= 230; gx += 14) {
    line(g, `M${gx} ${96 + yo} V${120 + yo}`, '#181c38', 1.4, 0.65);
  }
  line(g, `M132 ${38 + yo} L154 ${70 + yo} M196 ${34 + yo} L222 ${70 + yo}`, '#dbe6ff', 4, 0.13);
  line(g, doorArch, '#5e3c44', 5);
  line(g, doorArch, PAL.brass, 1.1, 0.5);
  line(g, `M180 ${20 + yo} V${120 + yo}`, '#53353e', 3.4);
  line(g, `M118 ${58 + yo} H242 M118 ${88 + yo} H242`, '#53353e', 2.0, 0.85);
  dot(g, 175, 82 + yo, 2.2, PAL.brass);
  dot(g, 185, 82 + yo, 2.2, PAL.brass);

  // 5. Left Lobby Wing: Parlor Palm + Velvet Wingback Armchair
  cut(g, path(`M20 ${122 + yo} L24 ${104 + yo} H40 L44 ${122 + yo} Z`, 20, 104 + yo, 24, 18), '#7a4b44', { depth: 2, seed: 711 });
  line(g, `M23 ${106 + yo} H41`, PAL.brass, 1.4, 0.7);
  for (const [dx, dy, col] of [[-14, -22, '#2f655c'], [-5, -30, '#3e7d70'], [6, -28, '#2f655c'], [15, -18, '#468c7c']]) {
    cut(g, path(`M32 ${104 + yo} Q${32 + dx * 0.6} ${104 + yo + dy * 0.8} ${32 + dx} ${104 + yo + dy} Q${32 + dx * 0.4} ${104 + yo + dy * 0.35} 32 ${104 + yo} Z`, 16, 72 + yo, 34, 34), col, { depth: 1, wash: 0.45, rim: 0.35 });
  }
  cut(g, round(50, 82 + yo, 46, 32, 8), '#6b2c44', { depth: 3, to: '#4b1e32', seed: 712 });
  cut(g, round(46, 100 + yo, 54, 20, 6), '#7e3550', { depth: 3, to: '#5a2338', seed: 713 });
  line(g, `M54 ${100 + yo} H92`, PAL.brass, 1.1, 0.55);

  // 6. Right Lobby Wing: Tall Vintage Grandfather Clock + Velvet Ottoman
  cut(g, round(286, 40 + yo, 46, 82, 5), '#4e2f3a', { depth: 4, to: '#331e2a', seed: 720 });
  cut(g, round(283, 35 + yo, 52, 9, 4), '#633c46', { depth: 3, seed: 721 });
  line(g, `M287 ${42 + yo} H331`, PAL.brass, 1.2, 0.65);
  cut(g, oval(309, 58 + yo, 13, 13), '#f4e8d0', { depth: 2, wash: 0.4 });
  line(g, `M309 ${58 + yo} V${50 + yo} M309 ${58 + yo} L316 ${61 + yo}`, '#2a2142', 1.6);
  dot(g, 309, 58 + yo, 1.8, PAL.brass);
  cut(g, round(296, 76 + yo, 26, 38, 3), '#24182d', { depth: 0, rim: 0.35 });
  line(g, `M309 ${78 + yo} L314 ${102 + yo}`, PAL.brass, 1.4, 0.85);
  cut(g, oval(314, 104 + yo, 4.5, 4.5), PAL.brass, { depth: 1, wash: 0.35 });
  cut(g, round(258, 98 + yo, 22, 24, 4), '#6b2c44', { depth: 3, to: '#4b1e32', seed: 722 });
  line(g, `M261 ${102 + yo} H277`, PAL.brass, 1.3, 0.7);

  // 7. High Cathedral Timber Ceiling Arch + Grand Chandelier & Under-Balcony Pendant Lanterns
  cut(g, rect(-4, -2, w + 8, 22, 730, 0.35), '#3c273a', { depth: 4, to: '#26192c' });
  cut(g, path('M-4 18 H364 V64 Q330 30 278 26 H82 Q30 30 -4 64 Z', -4, 18, w + 8, 48), '#4e3342', { depth: 5, to: '#352232', seed: 731 });
  line(g, 'M0 60 Q32 28 82 24 H278 Q328 28 360 60', PAL.brass, 1.5, 0.65);
  // Subtle paper-cut cobweb filigree tucked in upper arch corners
  line(g, 'M14 22 L40 22 M14 22 L36 42 M14 22 L20 50 M18 34 Q27 32 30 22', RIM, 0.9, 0.18);
  line(g, 'M346 22 L320 22 M346 22 L324 42 M346 22 L340 50 M342 34 Q333 32 330 22', RIM, 0.9, 0.18);

  // Twin Under-Balcony Brass Pendant Lanterns mounted cleanly beneath the mezzanine beam (no cord crossing windows/railing!)
  for (const px of [68, 292]) {
    cut(g, rect(px - 6, 138, 12, 3.5, px + 3), PAL.brass, { depth: 1 });
    line(g, `M${px} 141 V148`, PAL.brass, 1.6, 0.85);
    halo(g, px, 159, 38, '255,212,134', 0.34);
    cut(g, path(`M${px - 10} 161 Q${px - 9} 148 ${px} 148 Q${px + 9} 148 ${px + 10} 161 Z`, px - 10, 148, 20, 13), '#f6e1b2', { depth: 2, wash: 0.5 });
    cut(g, rect(px - 5, 146, 10, 3.5, px), PAL.brass, { depth: 1 });
    dot(g, px, 158, 3, '#fff7d6', 0.92);
  }

  // Grand Center Wrought-Iron & Brass Chandelier anchored to a ceiling rosette at the top arch
  cut(g, oval(180, 24, 9, 4.5), PAL.brass, { depth: 2 });
  line(g, 'M180 26 V116', PAL.brass, 2.2, 0.9);
  cut(g, oval(180, 118, 6.5, 4), PAL.brass, { depth: 2 });
  line(g, 'M126 132 Q154 144 180 126 Q206 144 234 132', PAL.brass, 2.3, 0.9);
  line(g, 'M150 135 Q166 141 180 128 Q194 141 210 135', PAL.brass, 1.6, 0.82);
  for (const [cx, cy] of [[126, 130], [152, 134], [180, 125], [208, 134], [234, 130]]) {
    halo(g, cx, cy - 8, 24, '255,218,142', 0.36);
    cut(g, rect(cx - 2.2, cy - 8, 4.4, 9, cx), '#f6ebd2', { depth: 1, rim: 0.3 });
    cut(g, rect(cx - 4, cy, 8, 2.5, cx + 1), PAL.brass, { depth: 1 });
    dot(g, cx, cy - 11, 2.3, '#fff6cc', 0.95);
  }

  // Soft warm center spotlight halo behind the guest standing at the desk
  halo(g, w / 2, 110 + yo, 88, '255,222,168', 0.18);

  // Optional festive paper-cut bunting draped cleanly across the mezzanine balcony for holiday events
  if (eventKind === 'holiday') {
    line(g, 'M12 126 Q180 160 348 126', PAL.brass, 1.5, 0.85);
    const flags = ['#c24a64', '#d9a94a', '#4f8f8a', '#f4e8d0', '#8357c4', '#d9853f', '#c24a64', '#d9a94a', '#4f8f8a'];
    flags.forEach((col, i) => {
      const t = (i + 0.5) / flags.length;
      const fx = 24 + t * 312;
      const fy = 128 + Math.sin(t * Math.PI) * 18;
      cut(g, cutPoly([[fx - 10, fy], [fx + 10, fy], [fx, fy + 16]], 740 + i, 0.3), col, { depth: 2, wash: 0.5 });
    });
  }

  // Shadow-box side pilasters framing the counter view
  for (const px of [-2, w - 12]) {
    cut(g, rect(px, 0, 14, h, 750 + px, 0.4), '#2c2246', { depth: 5, rim: 0.5 });
  }
}

function drawGhostBg(g) {
  const { w, h } = COUNTER_SIZE;
  const yo = 134;

  // 1. Deep midnight indigo-plum backstage ghost lounge wall (full dreamy watercolor blooms)
  cut(g, rect(0, 0, w, h, 760, 0.2), '#1e2148', { depth: 0, rim: 0, to: '#121430' });
  // Subtle vertical dark-indigo wainscoting stripes in lower room
  for (let x = 16; x < w - 12; x += 24) {
    line(g, `M${x} ${12 + yo} V${124 + yo}`, '#353a6e', 7, 0.16);
  }

  // 2. Upper Backstage Attic Loft & Occult Archive Gallery (y = 24..140, matches Scene 1's rich upper depth)
  cut(g, rect(12, 24, w - 24, 98, 761, 0.2), '#17193a', { depth: 0, rim: 0, to: '#10122c' });

  // Twin tall arched attic windows flanking the upper loft (clean, unobstructed by any hanging wires)
  for (const wx of [38, 254]) {
    const uArch = `M${wx} 106 V62 A34 26 0 0 1 ${wx + 68} 62 V106 Z`;
    cut(g, path(uArch, wx, 36, 68, 70), '#1f2854', { depth: 0, rim: 0, to: '#3d457c' });
    line(g, uArch, '#4c3e66', 3.4);
    line(g, `M${wx + 34} 38 V106 M${wx} 72 H${wx + 68}`, '#4c3e66', 1.6, 0.8);
    // Soft moonlit mist glow inside upper windows
    halo(g, wx + 34, 72, 26, '142,216,208', 0.18);
    // Warm flickering attic wall sconce beside each window
    const sx = wx === 38 ? 118 : 242;
    halo(g, sx, 72, 26, '142,232,214', 0.28);
    cut(g, rect(sx - 2.5, 76, 5, 11, sx), PAL.brass, { depth: 1 });
    dot(g, sx, 72, 2.6, '#d8fff4', 0.92);
  }

  // Center Upper Occult Relic & Spellbook Shelf Niche (x = 132..228, y = 44..118)
  const nicheArch = 'M134 118 V66 A46 24 0 0 1 226 66 V118 Z';
  cut(g, path(nicheArch, 134, 42, 92, 76), '#141530', { depth: 0, rim: 0.2, to: '#232044' });
  line(g, nicheArch, '#4c3e66', 2.4, 0.8);
  // Two dark oak shelves inside the niche with tilted spellbooks & glowing mini-phials
  cut(g, rect(138, 84, 84, 5, 762), '#45314a', { depth: 2 });
  cut(g, rect(138, 110, 84, 5, 763), '#45314a', { depth: 2 });
  // Upper shelf: tilted occult books & tiny glowing orb
  for (const [bx, bw, bh, col] of [[144, 7, 16, '#7a334e'], [152, 6, 14, '#3d6b6e'], [159, 7, 17, '#5a4378'], [200, 7, 15, '#8c5a3c'], [208, 7, 17, '#4c3c6e']]) {
    cut(g, rect(bx, 84 - bh, bw, bh, bx), col, { depth: 1, rim: 0.3 });
  }
  halo(g, 180, 76, 16, '156,232,218', 0.30);
  cut(g, oval(180, 77, 6.5, 6.5), '#9ad8d0', { depth: 1, wash: 0.4 });
  cut(g, rect(175, 81, 10, 3, 764), PAL.brass, { depth: 1 });
  // Lower shelf: glowing jars & rolled scrolls
  for (const [jx, col] of [[148, '#b99be8'], [162, '#7fd6c2'], [198, '#f3c75a'], [212, '#7fd6c2']]) {
    cut(g, round(jx - 4, 96, 8, 14, 3), col, { depth: 1, wash: 0.45 });
    cut(g, rect(jx - 3, 93, 6, 3, jx), '#6b4744', { depth: 1 });
  }

  // Heavy dark-oak attic loft fascia beam dividing upper gallery from the ghost briefing room (y = 120..136)
  cut(g, rect(-4, 120, w + 8, 16, 765, 0.35), '#36274a', { depth: 5, to: '#221836' });
  line(g, `M0 121.5 H${w}`, '#8b7eb2', 1.3, 0.6);
  line(g, `M0 135 H${w}`, '#151026', 2, 0.75);
  // Subtle brass beam studs
  for (const sx of [32, 108, 252, 328]) dot(g, sx, 128, 2.0, PAL.brass, 0.75);

  // 3. Receding Dark-Wood Room Floor & Mystic Plum-Teal Runner (gives real 3D room depth)
  cut(g, rect(-4, 122 + yo, w + 8, h - (122 + yo) + 4, 766, 0.25), '#251d3a', { depth: 0, rim: 0, to: '#171228' });
  line(g, `M0 ${122 + yo} H${w}`, '#524472', 1.5, 0.65);
  cut(g, cutPoly([[116, 122 + yo], [244, 122 + yo], [274, 162 + yo], [86, 162 + yo]], 767, 0.3), '#3d254e', { depth: 1, rim: 0.25, to: '#261736' });
  line(g, `M124 ${123 + yo} L98 ${160 + yo} M236 ${123 + yo} L262 ${160 + yo}`, PAL.brass, 1.2, 0.55);

  // 4. Wide Center Gothic Arched Window behind the ghost (152px wide — generous breathing room around head!)
  const arch = `M104 ${122 + yo} V${58 + yo} A76 46 0 0 1 256 ${58 + yo} V${122 + yo} Z`;
  cut(g, path(arch, 104, 12 + yo, 152, 110), '#242e60', { depth: 0, rim: 0, to: '#4e427c' });
  halo(g, 180, 62 + yo, 74, '142,226,214', 0.22);
  // Crescent moon tucked cleanly in upper-right glass pane (clear of ghost head silhouette!)
  cut(g, oval(226, 44 + yo, 10), '#f6dfa4', { depth: 2, wash: 0.4 });
  dot(g, 221, 41 + yo, 8.6, '#2d3668', 0.96);
  // Misty midnight hills & distant wrought-iron roof silhouette outside
  cut(g, path(`M104 ${94 + yo} Q142 ${83 + yo} 180 ${91 + yo} Q218 ${99 + yo} 256 ${87 + yo} V${122 + yo} H104 Z`, 104, 83 + yo, 152, 39), '#3b4378', { depth: 1, wash: 0.5, rim: 0.25 });
  line(g, `M120 ${36 + yo} L142 ${68 + yo} M206 ${34 + yo} L232 ${68 + yo}`, '#c8f0eb', 3.5, 0.12);
  line(g, arch, '#5e5288', 4.6);
  line(g, arch, PAL.brass, 1.0, 0.45);
  line(g, `M180 ${14 + yo} V${122 + yo} M104 ${62 + yo} H256 M104 ${92 + yo} H256`, '#52477a', 1.9, 0.8);

  // 5. Left Wing: Wooden Apothecary Shelf with Glowing Spirit Jars + Hanging Paper Talisman Strip
  cut(g, rect(20, 82 + yo, 74, 7, 768), '#4d3646', { depth: 3 });
  for (const [jx, col] of [[34, '#7fd6c2'], [56, '#b99be8'], [78, '#f3c75a']]) {
    halo(g, jx, 70 + yo, 16, col === '#7fd6c2' ? '127,214,194' : col === '#b99be8' ? '185,155,232' : '243,199,90', 0.36);
    cut(g, round(jx - 6, 61 + yo, 12, 20, 4), col, { depth: 2, wash: 0.45 });
    cut(g, rect(jx - 4, 57 + yo, 8, 4, jx), '#7a5146', { depth: 1 });
  }
  // Cozy lower wooden crate / spellbook stack under left shelf
  cut(g, round(24, 102 + yo, 50, 20, 3), '#3d2a42', { depth: 3, to: '#281a30' });
  line(g, `M28 ${108 + yo} H70 M28 ${115 + yo} H70`, PAL.brass, 1.0, 0.45);

  // 6. Right Wing: Tall Occult Relic Cabinet with Glowing Teal Spirit Lantern on top (balances left wing!)
  cut(g, round(272, 68 + yo, 64, 54, 4), '#3d2b48', { depth: 4, to: '#261a32', seed: 769 });
  cut(g, round(269, 63 + yo, 70, 8, 3), '#4e3758', { depth: 3 });
  line(g, `M275 ${76 + yo} H333 M275 ${96 + yo} H333`, PAL.brass, 1.0, 0.5);
  dot(g, 298, 86 + yo, 1.8, PAL.brass);
  dot(g, 310, 86 + yo, 1.8, PAL.brass);
  // Glowing teal spirit lantern sitting cleanly atop the right cabinet (no long wire crossing the room!)
  halo(g, 304, 48 + yo, 38, '127,232,210', 0.36);
  cut(g, path(`M294 ${36 + yo} H314 L317 ${58 + yo} Q304 ${64 + yo} 291 ${58 + yo} Z`, 291, 36 + yo, 26, 28), '#7fd6c2', { depth: 3, wash: 0.5 });
  cut(g, rect(292, 33 + yo, 24, 4.5, 770), PAL.brass, { depth: 2 });
  cut(g, rect(293, 58 + yo, 22, 4, 771), PAL.brass, { depth: 2 });
  dot(g, 304, 47 + yo, 3.6, '#fff8dd', 0.92);

  // 7. High Vaulted Attic Timber Arch + Clean Under-Beam Spirit Lanterns & Hanging Occult Chandelier
  cut(g, rect(-4, -2, w + 8, 22, 772, 0.35), '#1c1b3a', { depth: 4, to: '#12122a' });
  cut(g, path('M-4 18 H364 V64 Q330 30 278 26 H82 Q30 30 -4 64 Z', -4, 18, w + 8, 48), '#2c274e', { depth: 5, to: '#1b1838', seed: 773 });
  line(g, 'M0 60 Q32 28 82 24 H278 Q328 28 360 60', '#8b7eb2', 1.5, 0.65);
  // Subtle paper-cut cobwebs in upper corners
  line(g, 'M14 22 L40 22 M14 22 L36 42 M14 22 L20 50 M18 34 Q27 32 30 22', RIM, 0.9, 0.18);
  line(g, 'M346 22 L320 22 M346 22 L324 42 M346 22 L340 50 M342 34 Q333 32 330 22', RIM, 0.9, 0.18);

  // Twin Under-Beam Ghost Lanterns mounted cleanly beneath the y=136 loft beam (zero cords crossing upper windows!)
  for (const px of [68, 292]) {
    cut(g, rect(px - 6, 134, 12, 3.5, px + 5), PAL.brass, { depth: 1 });
    line(g, `M${px} 137 V145`, PAL.brass, 1.5, 0.85);
    halo(g, px, 156, 36, '142,232,214', 0.34);
    cut(g, path(`M${px - 9} 159 Q${px - 8} 145 ${px} 145 Q${px + 8} 145 ${px + 9} 159 Z`, px - 9, 145, 18, 14), '#b6efe2', { depth: 2, wash: 0.45 });
    cut(g, rect(px - 5, 143, 10, 3.5, px), PAL.brass, { depth: 1 });
    dot(g, px, 155, 2.8, '#fff8e0', 0.92);
  }

  // Center Wrought-Iron & Brass Spirit Candelabra hanging cleanly from a top arch rosette (framing above the ghost)
  cut(g, oval(180, 24, 9, 4.5), PAL.brass, { depth: 2 });
  line(g, 'M180 26 V114', PAL.brass, 2.0, 0.88);
  cut(g, oval(180, 116, 6, 3.8), PAL.brass, { depth: 2 });
  line(g, 'M136 128 Q158 139 180 123 Q202 139 224 128', PAL.brass, 2.1, 0.88);
  for (const [cx, cy, glow] of [[136, 126, '142,232,214'], [180, 121, '255,220,142'], [224, 126, '142,232,214']]) {
    halo(g, cx, cy - 8, 22, glow, 0.34);
    cut(g, rect(cx - 2.2, cy - 8, 4.4, 9, cx), '#e6f4f0', { depth: 1, rim: 0.3 });
    cut(g, rect(cx - 4, cy, 8, 2.5, cx + 1), PAL.brass, { depth: 1 });
    dot(g, cx, cy - 11, 2.3, glow === '255,220,142' ? '#fff6cc' : '#dcfff6', 0.95);
  }

  // Soft ghostly teal-moonlight halo behind the ghost sitting across the table
  halo(g, w / 2, 108 + yo, 86, '156,226,216', 0.16);

  // Shadow-box side pilasters framing the ghost lounge view
  for (const px of [-2, w - 12]) {
    cut(g, rect(px, 0, 14, h, 775 + px, 0.4), '#1a1b3a', { depth: 5, rim: 0.45 });
  }
}

function drawGuestFg(g) {
  const { w, h } = COUNTER_SIZE;
  const yo = 134;
  // Manager's POV: looking down & out over OUR mahogany reception countertop toward the guest
  cut(g, rect(-4, 144 + yo, w + 8, 8, 780, 0.35), '#8c5a4c', { depth: 4, seed: 780 });
  line(g, `M0 ${145 + yo} H${w}`, RIM, 1.4, 0.72);
  cut(g, rect(-4, 151 + yo, w + 8, h - (151 + yo) + 4, 781, 0.25), '#6a403d', { depth: 0, rim: 0, to: '#42262e' });
  line(g, `M10 ${156 + yo} H${w - 10}`, '#9e6d5c', 1.1, 0.35);
  line(g, `M0 ${189 + yo} H${w}`, '#2c1822', 3, 0.65);

  // Center: Manager's dark plum leather desk blotter pad with gold corners
  cut(g, cutPoly([[124, 158 + yo], [236, 158 + yo], [244, 187 + yo], [116, 187 + yo]], 782, 0.3), '#3d2438', { depth: 2, to: '#2a1828' });
  line(g, `M128 ${161 + yo} H232 M122 ${184 + yo} H238`, PAL.brass, 1.0, 0.5);

  // Far-Left: Manager's small brass room-key tray on OUR side of the desk
  cut(g, round(12, 159 + yo, 44, 24, 5), '#4b2d34', { depth: 2, seed: 783 });
  line(g, `M15 ${162 + yo} H53 V${180 + yo} H15 Z`, PAL.brass, 1.0, 0.55);
  for (const [kx, col] of [[22, '#e8d6b4'], [34, '#c24a64'], [46, '#e8d6b4']]) {
    dot(g, kx, 167 + yo, 2.2, PAL.brass);
    line(g, `M${kx} ${169 + yo} V${176 + yo}`, PAL.brass, 1.4);
    cut(g, oval(kx, 177 + yo, 2.6, 2.2), col, { depth: 1, rim: 0.3 });
  }

  // Left-Center: Open cream guest register ledger facing US (the Manager) + brass fountain pen
  cut(g, cutPoly([[62, 168 + yo], [92, 163 + yo], [122, 168 + yo], [115, 149 + yo], [92, 146 + yo], [69, 149 + yo]], 784, 0.4), '#f4e8d0', { depth: 3, wash: 0.5 });
  line(g, `M92 ${146 + yo} V${163 + yo} M73 ${153 + yo} H87 M97 ${153 + yo} H111 M71 ${158 + yo} H87 M97 ${158 + yo} H113`, '#8c7a6b', 0.95, 0.65);
  line(g, `M116 ${164 + yo} L132 ${150 + yo}`, PAL.brass, 2.2);
  dot(g, 133, 149 + yo, 1.6, '#c24a64');

  // Right: Iconic brass reception service bell sitting near the guest's edge of the counter
  cut(g, oval(302, 149 + yo, 16, 4.5), '#5a3a2e', { depth: 2 });
  cut(g, path(`M289 ${148 + yo} Q290 ${131 + yo} 302 ${131 + yo} Q314 ${131 + yo} 315 ${148 + yo} Z`, 289, 131 + yo, 26, 17), '#e8b954', { depth: 3, wash: 0.5 });
  cut(g, oval(302, 129.5 + yo, 3.2, 2.2), PAL.brass, { depth: 1 });
  line(g, `M294 ${140 + yo} Q296 ${134 + yo} 301 ${134 + yo}`, RIM, 1.5, 0.75);
}

function drawGhostFg(g) {
  const { w, h } = COUNTER_SIZE;
  const yo = 134;

  // Manager's POV: looking down & across OUR dark occult oak briefing table toward the ghost
  cut(g, rect(-4, 144 + yo, w + 8, 8, 790, 0.35), '#5b456e', { depth: 4, seed: 790 });
  line(g, `M0 ${145 + yo} H${w}`, '#d8cee8', 1.4, 0.68);
  cut(g, rect(-4, 151 + yo, w + 8, h - (151 + yo) + 4, 791, 0.25), '#3c2d52', { depth: 0, rim: 0, to: '#211834' });
  line(g, `M10 ${156 + yo} H${w - 10}`, '#6b5684', 1.1, 0.32);
  line(g, `M0 ${189 + yo} H${w}`, '#161026', 3, 0.7);

  // Center: Manager's crimson-plum velvet occult briefing mat angled in perspective with brass seal
  cut(g, cutPoly([[128, 155 + yo], [232, 155 + yo], [242, 188 + yo], [118, 188 + yo]], 792, 0.35), '#7a2942', { depth: 2, to: '#521b30' });
  line(g, `M133 ${158 + yo} H227 M125 ${185 + yo} H235`, PAL.brass, 1.1, 0.65);
  cut(g, oval(180, 171 + yo, 8.5, 6), PAL.brass, { depth: 1, wash: 0.4 });
  dot(g, 180, 171 + yo, 3.6, '#7a2942');

  // Far-Left: Steaming ghost-tea cup & porcelain saucer on OUR side of the table
  cut(g, oval(34, 174 + yo, 16, 5.5), '#dfd8e8', { depth: 2, wash: 0.35 });
  cut(g, path(`M23 ${160 + yo} H45 L42 ${173 + yo} Q34 ${176 + yo} 26 ${173 + yo} Z`, 23, 160 + yo, 22, 16), '#f0e8dc', { depth: 2, wash: 0.4 });
  line(g, `M44 ${163 + yo} q6 2 0 7`, '#f0e8dc', 2.2);
  cut(g, oval(34, 161 + yo, 9, 2.5), '#6abca8', { depth: 0, rim: 0 });
  line(g, `M30 ${155 + yo} q-2 -5 2 -9 M37 ${154 + yo} q2 -5 -1 -9`, '#b8f0e4', 1.5, 0.58);

  // Left-Center: Unrolled parchment "Haunting Shift Roster" scroll facing US + wax seal & feather quill
  cut(g, cutPoly([[64, 174 + yo], [118, 174 + yo], [113, 151 + yo], [69, 151 + yo]], 793, 0.35), '#f2e4c6', { depth: 3, wash: 0.5 });
  cut(g, round(62, 148 + yo, 55, 5.5, 2.5), '#e4d2ad', { depth: 2, wash: 0.4 });
  line(g, `M74 ${158 + yo} H106 M73 ${163 + yo} H104 M72 ${168 + yo} H96`, '#7c6b5e', 1.0, 0.65);
  cut(g, oval(107, 169 + yo, 4.2, 3.6), '#a8324a', { depth: 1 });
  // Quill resting across scroll corner
  line(g, `M108 ${168 + yo} L126 ${149 + yo}`, '#dfd4e8', 2.4);
  line(g, `M119 ${156 + yo} L127 ${147 + yo}`, '#b99be8', 4.0, 0.7);

  // Right: Brass saucer + twin dripping stubby candles (tall + short) with warm glowing flames
  cut(g, oval(304, 162 + yo, 22, 6.5), PAL.brass, { depth: 2 });
  cut(g, rect(293, 136 + yo, 11, 25, 794), '#f4e8d0', { depth: 2, wash: 0.4 });
  cut(g, rect(307, 145 + yo, 9, 16, 795), '#ede0c4', { depth: 2, wash: 0.4 });
  halo(g, 298.5, 130 + yo, 22, '255,204,120', 0.52);
  dot(g, 298.5, 130 + yo, 2.6, '#ffae52', 1, 4.4);
  dot(g, 298.5, 131 + yo, 1.3, '#fff7d6', 1, 2.2);
  halo(g, 311.5, 140 + yo, 16, '255,204,120', 0.45);
  dot(g, 311.5, 140 + yo, 2.1, '#ffae52', 1, 3.6);
  dot(g, 311.5, 141 + yo, 1.0, '#fff7d6', 1, 1.8);
}

export function counterBackdrop(mode = 'guest', eventKind = null) {
  const key = `counter-bg-${mode}-${eventKind ?? 'std'}`;
  return bake(key, COUNTER_SIZE.w, COUNTER_SIZE.h, (g) => {
    if (mode === 'ghost') drawGhostBg(g);
    else drawGuestBg(g, eventKind);
  });
}

export function counterForeground(mode = 'guest') {
  const key = `counter-fg-${mode}`;
  return bake(key, COUNTER_SIZE.w, COUNTER_SIZE.h, (g) => {
    if (mode === 'ghost') drawGhostFg(g);
    else drawGuestFg(g);
  });
}

const urlCache = new Map();
export function counterSceneUrls(mode = 'guest', eventKind = null) {
  const key = `${mode}-${eventKind ?? 'std'}`;
  if (!urlCache.has(key)) {
    urlCache.set(key, {
      bg: counterBackdrop(mode, eventKind).canvas.toDataURL(),
      fg: counterForeground(mode).canvas.toDataURL(),
    });
  }
  return urlCache.get(key);
}

export {
  PORTRAIT_SIZE, GUEST_MOODS, GHOST_MOODS,
  guestPortrait, ghostPortrait, guestPortraitUrl, ghostPortraitUrl,
  guestSilhouetteUrl, ghostSilhouetteUrl,
} from './counter-portraits.js';

export async function warmCounterTextures(renderer) {
  const entries = [
    counterBackdrop('guest', null),
    counterForeground('guest'),
    counterBackdrop('ghost', null),
    counterForeground('ghost'),
  ];
  if (renderer?.prepare?.upload) {
    for (const e of entries) await renderer.prepare.upload(e.texture);
  }
  return entries.length;
}
