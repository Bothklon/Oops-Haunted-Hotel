// Expressive Watercolor Shadow-Box Bust Portraits for Front-Desk Counter & Ghost Desk.
// Proportions inspired by chunky paper-cut bust silhouettes (big sculpted head, ears, neck, broad shoulders/arms)
// with exaggerated comedic expressions, rendered 100% in Oops! Haunted Hotel's watercolor paper-cut style via paint.js.
import { INK, RIM, SHADOW, bake, cut, line, dot, halo, rect, round, oval, path, cutPoly, mix } from './paint.js';
import { PAL, GUEST_VARIANTS, GHOST_VARIANTS } from './pieces.js';
import { drawDevilBust } from './devil.js';

export const PORTRAIT_SIZE = { w: 120, h: 132 };
export const GUEST_MOODS = Object.freeze(['calm', 'nervous', 'smug', 'shock', 'happy', 'suspicious']);
export const GHOST_MOODS = Object.freeze(['sassy', 'tired', 'hyped', 'happy', 'calm']);

const normVar = (v, n) => (((v | 0) % n) + n) % n;

// Same 20 guest identities as pieces.js, enriched with head shape & hair silhouette for close-up busts.
const GUEST_LOOKS = {
  guest_normal: [
    { coat: '#5f86ad', hair: '#4a3346', skin: '#f2cfae', head: 'oval', hat: 'cap', hatColor: '#5f86ad', body: 'straps', gender: 'm' },
    { coat: '#4e8a7d', hair: '#3d2b3c', skin: '#e4b991', head: 'round', hairStyle: 'bob', glasses: 'round', body: 'scarf_bag', accent: '#f4ead8', gender: 'f' },
    { coat: '#c9964a', hair: '#6c4338', skin: '#f7d9be', head: 'oval', hat: 'beret', hatColor: '#8b3450', hairStyle: 'side', body: 'stripes_tea', accent: '#f4ead8', gender: 'm' },
    { coat: '#b5665a', hair: '#2e2a48', skin: '#d9a57d', head: 'slim', hairStyle: 'bun', bow: '#e8d6b4', body: 'collar_umbrella', accent: '#f4ead8', gender: 'f' },
  ],
  guest_timid: [
    { coat: '#c9809c', hair: '#7b4b3a', skin: '#f7d8bd', head: 'round', hairStyle: 'fringe', body: 'pillow', gender: 'f' },
    { coat: '#9686b8', hair: '#3b2e4a', skin: '#f0caa6', head: 'round', hat: 'beanie', hatColor: '#c9809c', hairStyle: 'pigtails', body: 'blanket', gender: 'f' },
    { coat: '#d8b878', hair: '#8c4a3c', skin: '#f9dfc7', head: 'oval', hairStyle: 'wavy', glasses: 'round', body: 'scarf_lantern', accent: '#8b3450', gender: 'f' },
    { coat: '#7fa69a', hair: '#2b2640', skin: '#e2b792', head: 'round', hairStyle: 'bob', headband: '#e8a0b0', body: 'plushie', gender: 'f' },
  ],
  guest_youtuber: [
    { coat: '#d9853f', hair: '#2f2a48', skin: '#e9bd96', head: 'square', hairStyle: 'spiky', headphones: PAL.teal, body: 'phone', gender: 'm' },
    { coat: '#3f8282', hair: '#5a3b34', skin: '#f2cfae', head: 'oval', hat: 'cap_back', hatColor: '#8b3450', body: 'ringlight', accent: '#f4ead8', gender: 'm' },
    { coat: '#b84d62', hair: '#785da8', skin: '#f7d8bd', head: 'slim', hairStyle: 'wavy', headphones: PAL.brass, body: 'mic_lanyard', accent: '#f4ead8', gender: 'f' },
    { coat: '#3b426b', hair: '#28233d', skin: '#d8a47c', head: 'square', hat: 'beanie', hatColor: '#d9853f', shades: PAL.teal, body: 'camcorder', accent: '#d99a2b', gender: 'm' },
  ],
  guest_vip: [
    { coat: '#7a5aa8', hair: '#d6c7a8', skin: '#f2cfae', head: 'slim', hairStyle: 'side', shades: INK, body: 'stole', accent: '#f4ead8', gender: 'f' },
    { coat: '#8e3a58', hair: '#2a233d', skin: '#f7d9be', head: 'slim', hat: 'wide', hatColor: '#6f3550', hairStyle: 'wavy', shades: INK, body: 'pearls_clutch', accent: PAL.brass, gender: 'f' },
    { coat: '#3d7d76', hair: '#6b4238', skin: '#e6ba94', head: 'oval', hairStyle: 'wavy', headband: PAL.brass, shades: INK, body: 'brooch_cup', accent: PAL.brass, gender: 'f' },
    { coat: '#c9a05c', hair: '#b9aec9', skin: '#f2cfae', head: 'oval', hairStyle: 'bob', shades: '#4a2c48', body: 'stole', accent: '#8b3450', gender: 'f' },
  ],
  guest_tycoon: [
    { coat: '#2f3558', hair: '#8e8791', skin: '#eabf9d', head: 'square', hat: 'tophat', hatColor: INK, band: PAL.plum, mustache: true, monocle: true, body: 'tux', gender: 'm' },
    { coat: '#6e2c44', hair: '#dcd6d0', skin: '#f2cfae', head: 'round', hat: 'bowler', hatColor: INK, band: PAL.brass, mustache: true, monocle: true, body: 'vest_cane', gender: 'm' },
    { coat: '#2e4e4d', hair: '#c8c4cc', skin: '#dba880', head: 'square', hat: 'fedora', hatColor: '#4a3b52', band: PAL.brass, mustache: true, glasses: 'gold', body: 'double_coat', gender: 'm' },
    { coat: '#3e3152', hair: '#4a3846', skin: '#f5d5b8', head: 'square', hat: 'tophat', hatColor: '#e8d6b4', band: '#8b3450', mustache: true, monocle: true, body: 'scarf_briefcase', gender: 'm' },
  ],
  // Phase A: 4 new unlockable guest archetypes (16 looks)
  guest_reviewer: [
    { coat: '#8a6b52', hair: '#3b2b3e', skin: '#f3d2b3', head: 'slim', hat: 'beret', hatColor: '#2f3558', glasses: 'round', body: 'notebook_pen', accent: '#f4ead8', gender: 'f' },
    { coat: '#465a73', hair: '#52342f', skin: '#e7bc96', head: 'square', hairStyle: 'side', glasses: 'gold', body: 'star_clipboard', accent: '#d9a94a', gender: 'm' },
    { coat: '#6b495f', hair: '#2c253d', skin: '#f7d8bd', head: 'oval', hat: 'fedora', hatColor: '#8b3450', band: '#e8d6b4', body: 'vintage_cam', accent: '#e8d6b4', gender: 'f' },
    { coat: '#4b6b5c', hair: '#6a4638', skin: '#dca982', head: 'slim', hairStyle: 'bob', glasses: 'round', body: 'espresso_scarf', accent: '#c9804a', gender: 'f' },
  ],
  guest_occult: [
    { coat: '#c9883e', hair: '#2d243b', skin: '#edd0b0', head: 'round', hairStyle: 'bun', headband: '#c2405a', body: 'amulet_incense', accent: '#f6dfa4', gender: 'f' },
    { coat: '#7e4a76', hair: '#3d2838', skin: '#e5b992', head: 'oval', hairStyle: 'wavy', bow: '#d9a94a', body: 'charm_pouch', accent: '#e8565f', gender: 'f' },
    { coat: '#3d746e', hair: '#28233a', skin: '#f4d3b6', head: 'oval', hairStyle: 'side', body: 'lotus_shawl', accent: '#f3c75a', gender: 'm' },
    { coat: '#a64d5b', hair: '#4a3038', skin: '#dfac85', head: 'round', hairStyle: 'pigtails', headband: '#d9a94a', body: 'beads_talisman', accent: '#f6dfa4', gender: 'f' },
  ],
  guest_exorcist: [
    { coat: '#323c63', hair: '#2a243b', skin: '#e7bc96', head: 'square', hat: 'talisman_hat', hatColor: '#2a2b4a', band: '#f3c75a', mustache: true, body: 'talisman_bell', accent: '#f3c75a', gender: 'm' },
    { coat: '#7a3342', hair: '#4a3644', skin: '#f2cfae', head: 'oval', hat: 'headband_charm', hatColor: '#f3c75a', hairStyle: 'spiky', body: 'wooden_sword', accent: '#e8d6b4', gender: 'm' },
    { coat: '#4b5a46', hair: '#6b6374', skin: '#dda982', head: 'square', hat: 'talisman_hat', hatColor: '#4c3448', band: '#e8565f', glasses: 'round', body: 'mirror_charm', accent: '#d9a94a', gender: 'm' },
    { coat: '#3d2f52', hair: '#262138', skin: '#f6d7bc', head: 'slim', hat: 'headband_charm', hatColor: '#e8565f', hairStyle: 'bun', body: 'occult_scroll', accent: '#f3c75a', gender: 'f' },
  ],
  guest_heir: [
    { coat: '#3a2b4f', hair: '#d8d0df', skin: '#f6dfd0', head: 'slim', hairStyle: 'wavy', body: 'skeleton_key', accent: '#d9a94a', gender: 'f' },
    { coat: '#5c283e', hair: '#292238', skin: '#f0ccb0', head: 'slim', hat: 'tophat', hatColor: '#2f2642', band: '#d9a94a', monocle: true, body: 'pocket_watch', accent: '#f4ead8', gender: 'm' },
    { coat: '#2b4a52', hair: '#9a8ca8', skin: '#f5d9c6', head: 'oval', hat: 'wide', hatColor: '#2b2440', hairStyle: 'side', body: 'locket_cape', accent: '#d9a94a', gender: 'f' },
    { coat: '#463759', hair: '#4a323e', skin: '#ecd0b8', head: 'slim', hairStyle: 'bun', bow: '#8b3450', body: 'lace_parasol', accent: '#f4ead8', gender: 'f' },
  ],
};

function guestLook(id, variant = 0) {
  const list = GUEST_LOOKS[id] ?? GUEST_LOOKS.guest_normal;
  return list[normVar(variant, list.length)];
}

// Sculpted paper-cut head shapes centered at x=60, y=54
const HEAD_SHAPE = {
  oval: () => path('M35 46 Q35 20 60 20 Q85 20 85 46 L86.5 58 Q83 86 60 87 Q37 86 33.5 58 Z', 33, 20, 54, 67),
  round: () => path('M33 49 Q33 21 60 21 Q87 21 87 49 L88 59 Q84 86 60 87 Q36 86 32 59 Z', 32, 21, 56, 66),
  square: () => path('M35 44 Q35 21 60 21 Q85 21 85 44 L86 68 Q84 85 60 86 Q36 85 34 68 Z', 34, 21, 52, 65),
  slim: () => path('M36 46 Q36 20 60 20 Q84 20 84 46 L84.5 57 Q80 83 60 88 Q40 83 35.5 57 Z', 35, 20, 50, 68),
};

function drawGuestBackHair(g, k, seed) {
  if (k.hairStyle === 'bob') {
    cut(g, path('M29 44 Q20 76 34 89 L86 89 Q100 76 91 44 L85 27 Q60 6 35 27 Z', 22, 12, 76, 78), k.hair, { depth: 3, seed });
  } else if (k.hairStyle === 'wavy') {
    cut(g, path('M27 42 Q14 58 21 74 Q14 90 28 108 L92 108 Q106 90 99 74 Q106 58 93 42 L85 25 Q60 4 35 25 Z', 15, 10, 90, 98), k.hair, { depth: 3, seed });
  } else if (k.hairStyle === 'pigtails') {
    cut(g, oval(24, 68, 10, 18, 0.24), k.hair, { depth: 3, seed: seed + 1 });
    cut(g, oval(96, 68, 10, 18, -0.24), k.hair, { depth: 3, seed: seed + 2 });
    cut(g, oval(29, 54, 4, 4), k.hatColor ?? '#c9809c', { depth: 1 });
    cut(g, oval(91, 54, 4, 4), k.hatColor ?? '#c9809c', { depth: 1 });
  } else if (k.hairStyle === 'bun') {
    cut(g, oval(60, 14, 15, 11), k.hair, { depth: 3, seed });
  }
}

function drawGuestBody(g, k, seed) {
  const skinShade = mix(k.skin, '#7b493e', 0.24);
  const armCol = mix(k.coat, '#1a1c3a', 0.14);

  // Arms behind torso (chunky angled shoulders like Full House / Doc)
  cut(g, path('M37 92 C24 96 17 110 15 132 H32 L38 106 Z', 15, 92, 23, 40), armCol, { depth: 3, seed: seed + 3 });
  cut(g, path('M83 92 C96 96 103 110 105 132 H88 L82 106 Z', 82, 92, 23, 40), armCol, { depth: 3, seed: seed + 4 });

  // Main trapezoidal torso
  cut(g, path('M37 92 Q60 84 83 92 L89 132 H31 Z', 31, 86, 58, 46), k.coat, { depth: 4, seed: seed + 5 });

  // Neck + soft chin shadow
  cut(g, round(51.5, 79, 17, 17, 6), k.skin, { depth: 2, wash: 0.45, grain: 0.3, seed: seed + 6 });
  cut(g, path('M51.5 81 Q60 90 68.5 81 L68.5 87 Q60 93 51.5 87 Z', 51, 81, 18, 12), skinShade, { depth: 0, rim: 0, wash: 0.3 });

  // Outfit details & signature props (matching pieces.js identities)
  switch (k.body) {
    case 'straps':
      cut(g, path('M46 92 L60 106 L74 92 Z', 46, 92, 28, 14), '#f4ead8', { depth: 1, wash: 0.4 });
      line(g, 'M45 94 V132 M75 94 V132', RIM, 2.4, 0.72);
      break;
    case 'scarf_bag':
      cut(g, round(41, 89, 38, 11, 5), k.accent, { depth: 2, wash: 0.4 });
      cut(g, round(65, 97, 10, 24, 3), k.accent, { depth: 2, wash: 0.4 });
      cut(g, round(86, 110, 18, 19, 3), '#8a5a44', { depth: 3 });
      line(g, 'M91 110 v-5 h8 v5', PAL.brass, 2);
      break;
    case 'stripes_tea':
      line(g, 'M37 104 H83 M35 114 H85 M34 124 H86', k.accent, 2.4, 0.55);
      cut(g, round(85, 106, 15, 20, 3), '#f4ead8', { depth: 2, wash: 0.35 });
      cut(g, rect(84, 104, 17, 4, 21), PAL.teal, { depth: 1 });
      line(g, 'M93 96 V104', PAL.teal, 2.2);
      break;
    case 'collar_umbrella':
      cut(g, path('M44 91 L60 107 L76 91 L70 89 L60 98 L50 89 Z', 44, 89, 32, 18), k.accent, { depth: 1 });
      line(g, 'M20 96 V132', '#5a4158', 3.4);
      line(g, 'M20 96 q-4 -6 -9 0', PAL.brass, 2.6);
      break;
    case 'pillow':
      cut(g, oval(60, 117, 25, 15, 0.08), '#f4ead8', { depth: 3, wash: 0.5 });
      line(g, 'M46 112 L74 122 M48 122 L72 112', PAL.plum, 1.4, 0.45);
      // Little clutching hands on pillow
      cut(g, oval(37, 117, 6.5, 5.5), k.skin, { depth: 2, wash: 0.3 });
      cut(g, oval(83, 117, 6.5, 5.5), k.skin, { depth: 2, wash: 0.3 });
      break;
    case 'blanket':
      cut(g, path('M30 96 Q60 110 90 96 L94 132 H26 Z', 26, 96, 68, 36), '#ede2cc', { depth: 3, wash: 0.5 });
      line(g, 'M32 112 Q60 120 88 112 M30 123 Q60 130 90 123', '#c9809c', 2.2, 0.55);
      break;
    case 'scarf_lantern':
      cut(g, round(40, 90, 40, 12, 5), k.accent, { depth: 2 });
      halo(g, 95, 114, 16, '255,220,140', 0.48);
      cut(g, round(86, 104, 18, 22, 5), '#f3c75a', { depth: 2, wash: 0.35 });
      cut(g, rect(88, 100, 14, 4, 33), PAL.brass, { depth: 1 });
      break;
    case 'plushie':
      cut(g, oval(60, 117, 16, 14), '#cfa682', { depth: 3 });
      cut(g, oval(48, 105, 5.5, 5.5), '#cfa682', { depth: 2 });
      cut(g, oval(72, 105, 5.5, 5.5), '#cfa682', { depth: 2 });
      dot(g, 55, 115, 2, INK); dot(g, 65, 115, 2, INK);
      dot(g, 60, 119, 2.2, '#7a4b3a');
      break;
    case 'phone':
      cut(g, path('M46 92 L60 107 L74 92 Z', 46, 92, 28, 15), '#f4ead8', { depth: 1 });
      cut(g, round(84, 96, 17, 27, 3), INK, { depth: 3 });
      cut(g, round(86.5, 99, 12, 20, 1.5), '#9ad3cc', { depth: 0, rim: 0 });
      dot(g, 92.5, 104, 2.6, '#e8565f');
      break;
    case 'ringlight':
      line(g, 'M44 106 H76', k.accent, 3.2, 0.7);
      line(g, 'M95 106 V132', INK, 3);
      cut(g, oval(95, 97, 10.5, 10.5), '#fff4d4', { depth: 2, wash: 0.2 });
      dot(g, 95, 97, 5, '#3b345c');
      break;
    case 'mic_lanyard':
      line(g, 'M48 92 L60 112 L72 92', k.accent, 2.2);
      cut(g, round(54, 110, 12, 15, 2), '#f4ead8', { depth: 1 });
      line(g, 'M88 122 L97 104', INK, 3);
      cut(g, oval(98, 101, 6, 6), '#4a4366', { depth: 2 });
      break;
    case 'camcorder':
      cut(g, path('M48 92 L60 112 L72 92 Z', 48, 92, 24, 20), k.accent, { depth: 1 });
      cut(g, round(78, 102, 24, 16, 3), INK, { depth: 3 });
      dot(g, 85, 109, 2.5, '#e8565f');
      break;
    case 'stole':
      cut(g, path('M31 94 Q45 108 60 101 Q75 108 89 94 Q92 114 60 113 Q28 114 31 94 Z', 30, 94, 60, 20), k.accent, { depth: 2, wash: 0.45 });
      break;
    case 'pearls_clutch':
      for (const [px, py] of [[45, 96], [51, 100], [57, 102], [63, 102], [69, 100], [75, 96]]) dot(g, px, py, 2.6, RIM);
      cut(g, round(78, 112, 22, 14, 3), k.accent, { depth: 2 });
      break;
    case 'brooch_cup':
      cut(g, oval(60, 101, 5.5, 5.5), k.accent, { depth: 2 });
      dot(g, 60, 101, 2.4, PAL.plum);
      cut(g, path('M85 108 H100 L97 123 H88 Z', 85, 108, 15, 15), '#f4ead8', { depth: 2, wash: 0.35 });
      break;
    case 'tux':
      cut(g, path('M48 91 L60 118 L72 91 Z', 48, 91, 24, 27), '#f4ead8', { depth: 1 });
      cut(g, path('M54 96 L60 100 L66 96 L66 103 L60 99.5 L54 103 Z', 54, 96, 12, 7), PAL.plum, { depth: 1 });
      line(g, 'M45 122 Q60 130 75 122', PAL.brass, 2.2);
      break;
    case 'vest_cane':
      cut(g, path('M46 92 H74 L77 128 H43 Z', 43, 92, 34, 36), '#e8d6b4', { depth: 1 });
      cut(g, path('M53 96 L60 100 L67 96 L67 103 L60 99.5 L53 103 Z', 53, 96, 14, 7), PAL.brass, { depth: 1 });
      line(g, 'M95 102 V132', PAL.brass, 3.6);
      line(g, 'M95 102 q4 -6 9 0', PAL.brass, 3.2);
      break;
    case 'double_coat':
      for (const y of [104, 114, 124]) { dot(g, 52, y, 2.2, PAL.brass); dot(g, 68, y, 2.2, PAL.brass); }
      cut(g, path('M68 98 L77 94 L78 103 Z', 68, 94, 10, 9), PAL.plum, { depth: 1 });
      break;
    case 'scarf_briefcase':
      cut(g, round(44, 90, 32, 10, 4), '#f4ead8', { depth: 2, wash: 0.4 });
      cut(g, round(78, 108, 24, 18, 3), PAL.brass, { depth: 2 });
      line(g, 'M86 108 v-4 h8 v4', INK, 2);
      break;
    // Phase A: guest_reviewer
    case 'notebook_pen':
      cut(g, path('M46 92 L60 108 L74 92 Z', 46, 92, 28, 16), k.accent, { depth: 1 });
      cut(g, round(78, 102, 22, 24, 2.5), '#f4e8d0', { depth: 3, wash: 0.35 });
      line(g, 'M82 108 H96 M82 114 H95 M82 120 H92', INK, 1.5, 0.55);
      line(g, 'M98 98 L87 115', PAL.plum, 2.8);
      break;
    case 'star_clipboard':
      cut(g, path('M47 92 L60 110 L73 92 Z', 47, 92, 26, 18), '#f4ead8', { depth: 1 });
      cut(g, round(78, 100, 23, 27, 3), '#7a5146', { depth: 3 });
      cut(g, rect(81, 104, 17, 20, 41), '#f7efe0', { depth: 1, wash: 0.25 });
      dot(g, 85, 110, 2.2, PAL.brass); dot(g, 90, 110, 2.2, PAL.brass); dot(g, 95, 110, 2.2, PAL.brass);
      break;
    case 'vintage_cam':
      line(g, 'M45 92 L60 114 L75 92', INK, 2.2);
      cut(g, round(46, 108, 28, 18, 3), '#36324d', { depth: 3 });
      cut(g, oval(60, 117, 6.8, 6.8), PAL.brass, { depth: 2 });
      dot(g, 60, 117, 3.6, '#232038');
      break;
    case 'espresso_scarf':
      cut(g, round(40, 89, 40, 11, 5), k.accent, { depth: 2, wash: 0.4 });
      cut(g, round(83, 109, 16, 16, 3), '#f4ead8', { depth: 2, wash: 0.3 });
      line(g, 'M99 113 q5 2 0 7', '#f4ead8', 2.4);
      line(g, 'M88 103 q2 -4 0 -7 M93 102 q2 -4 0 -7', RIM, 1.6, 0.65);
      break;
    // Phase A: guest_occult
    case 'amulet_incense':
      line(g, 'M47 92 Q60 118 73 92', PAL.brass, 2);
      cut(g, oval(60, 113, 5.5, 7.5), k.accent, { depth: 2 });
      dot(g, 60, 113, 2.4, PAL.plum);
      line(g, 'M88 128 L94 98 M92 128 L99 100', '#c9964a', 2);
      dot(g, 94, 98, 2.4, '#e8565f'); dot(g, 99, 100, 2.2, '#e8565f');
      break;
    case 'charm_pouch':
      cut(g, path('M44 91 Q60 105 76 91 Z', 44, 91, 32, 14), k.accent, { depth: 1 });
      cut(g, round(80, 106, 18, 20, 4), '#c2405a', { depth: 3 });
      line(g, 'M80 111 H98', PAL.brass, 2.2);
      dot(g, 89, 118, 3, PAL.brass);
      break;
    case 'lotus_shawl':
      cut(g, path('M31 94 Q60 112 89 94 L84 114 Q60 123 36 114 Z', 31, 94, 58, 28), k.accent, { depth: 2, wash: 0.45 });
      cut(g, oval(89, 114, 9, 6.5), '#e88aa0', { depth: 2 });
      cut(g, oval(89, 111, 5, 7), '#f4b6c4', { depth: 2 });
      break;
    case 'beads_talisman':
      for (const [bx, by] of [[44, 96], [50, 101], [56, 104], [64, 104], [70, 101], [76, 96]]) dot(g, bx, by, 3.2, '#7a4838');
      cut(g, rect(82, 102, 16, 24, 44), '#f3c75a', { depth: 2, wash: 0.35 });
      line(g, 'M86 107 h8 M90 107 v14 M86 114 h8', '#b53445', 2);
      break;
    // Phase A: guest_exorcist
    case 'talisman_bell':
      cut(g, path('M43 91 L60 116 L77 91 L71 89 L60 103 L49 89 Z', 43, 89, 34, 27), k.accent, { depth: 2 });
      cut(g, rect(81, 100, 15, 24, 47), '#f3c75a', { depth: 3, wash: 0.3 });
      line(g, 'M85 106 h7 M88.5 106 v12 M85 113 h7', '#b53445', 2);
      cut(g, path('M22 106 L27 120 H17 Z', 17, 106, 10, 14), PAL.brass, { depth: 2 });
      break;
    case 'wooden_sword':
      cut(g, path('M44 92 L60 114 L76 92 Z', 44, 92, 32, 22), k.accent, { depth: 1 });
      line(g, 'M89 130 L96 92', '#b88454', 5);
      line(g, 'M84 118 H98', PAL.brass, 3.4);
      break;
    case 'mirror_charm':
      cut(g, round(44, 91, 32, 10, 4), k.accent, { depth: 2 });
      cut(g, oval(89, 112, 11, 11), PAL.brass, { depth: 3 });
      cut(g, oval(89, 112, 7.5, 7.5), '#d4e2ea', { depth: 1, wash: 0.2 });
      line(g, 'M85 108 L93 116', RIM, 1.8, 0.7);
      break;
    case 'occult_scroll':
      cut(g, path('M44 92 L60 112 L76 92 Z', 44, 92, 32, 20), k.accent, { depth: 1 });
      cut(g, round(76, 106, 26, 12, 4), '#f4e4c1', { depth: 3 });
      line(g, 'M76 106 V118 M102 106 V118', PAL.plum, 3.6);
      line(g, 'M89 106 V118', '#b53445', 2.4);
      break;
    // Phase A: guest_heir
    case 'skeleton_key':
      cut(g, path('M48 90 L60 114 L72 90 Z', 48, 90, 24, 24), '#f4ead8', { depth: 2 });
      cut(g, oval(60, 102, 5, 5), PAL.plum, { depth: 1 });
      cut(g, oval(90, 104, 7.5, 7.5), PAL.brass, { depth: 2 });
      dot(g, 90, 104, 3.5, '#3a2b4f');
      line(g, 'M90 111 V129 M90 122 h6 M90 127 h5', PAL.brass, 3);
      break;
    case 'pocket_watch':
      cut(g, path('M47 90 L60 114 L73 90 Z', 47, 90, 26, 24), k.accent, { depth: 1 });
      line(g, 'M60 112 Q74 122 86 112', PAL.brass, 2.2);
      cut(g, oval(90, 114, 9.5, 9.5), PAL.brass, { depth: 3 });
      cut(g, oval(90, 114, 6.8, 6.8), '#f7efe0', { depth: 0, rim: 0 });
      line(g, 'M90 114 V110 M90 114 L94 116', INK, 1.6);
      break;
    case 'locket_cape':
      cut(g, path('M28 93 Q60 110 92 93 L95 114 Q60 124 25 114 Z', 25, 93, 70, 30), mix(k.coat, '#1a1c3a', 0.2), { depth: 3 });
      cut(g, oval(60, 105, 6.5, 8), k.accent, { depth: 2 });
      dot(g, 60, 105, 3, '#c2405a');
      break;
    case 'lace_parasol':
      cut(g, path('M46 91 L60 111 L74 91 Z', 46, 91, 28, 20), k.accent, { depth: 1 });
      line(g, 'M93 94 V132', '#5c3c4c', 3);
      cut(g, path('M76 104 Q93 88 110 104 Q102 100 93 104 Q84 100 76 104 Z', 76, 90, 34, 15), '#f4e8d8', { depth: 2, wash: 0.35 });
      break;
  }
}

function drawGuestHairAndHat(g, k, seed) {
  // Sculpted front hair bangs
  if (k.hat === 'cap') {
    cut(g, path('M34 45 Q36 16 64 18 Q87 20 96 44 L85 48 Q80 34 64 34 Q46 31 34 45 Z', 34, 16, 62, 32), k.hatColor, { depth: 3, seed });
    line(g, 'M44 26 Q60 20 76 26', RIM, 1.5, 0.5);
  } else if (k.hat === 'cap_back') {
    cut(g, path('M33 49 Q31 20 60 20 Q89 20 87 49 Q78 35 60 35 Q42 35 33 49 Z', 31, 20, 58, 29), k.hair, { depth: 2, seed });
    cut(g, path('M35 35 Q38 14 62 15 Q84 15 86 35 L23 39 Z', 23, 14, 63, 25), k.hatColor, { depth: 3, seed: seed + 1 });
  } else if (k.hat === 'tophat') {
    cut(g, path('M34 48 Q33 22 60 22 Q87 22 86 48 Q78 35 60 35 Q42 35 34 48 Z', 33, 22, 54, 26), k.hair, { depth: 2, seed });
    cut(g, rect(43, 2, 34, 26, seed + 2), k.hatColor, { depth: 3 });
    cut(g, round(32, 25, 56, 7.5, 3), k.hatColor, { depth: 3 });
    line(g, 'M44 23 H76', k.band ?? PAL.plum, 4.5);
  } else if (k.hat === 'bowler') {
    cut(g, path('M34 48 Q33 22 60 22 Q87 22 86 48 Q78 35 60 35 Q42 35 34 48 Z', 33, 22, 54, 26), k.hair, { depth: 2, seed });
    cut(g, path('M39 30 Q39 6 60 6 Q81 6 81 30 Z', 39, 6, 42, 24), k.hatColor, { depth: 3, seed: seed + 2 });
    cut(g, round(31, 27, 58, 7, 3.5), k.hatColor, { depth: 3 });
    line(g, 'M41 26 H79', k.band ?? PAL.brass, 3.5);
  } else if (k.hat === 'fedora') {
    cut(g, path('M34 48 Q33 22 60 22 Q87 22 86 48 Q78 35 60 35 Q42 35 34 48 Z', 33, 22, 54, 26), k.hair, { depth: 2, seed });
    cut(g, path('M41 30 L45 10 Q60 15 75 10 L79 30 Z', 41, 10, 38, 20), k.hatColor, { depth: 3, seed: seed + 2 });
    cut(g, round(30, 27, 60, 7, 3.5), k.hatColor, { depth: 3 });
    line(g, 'M43 26 H77', k.band ?? PAL.brass, 3.2);
  } else if (k.hat === 'beret') {
    cut(g, path('M33 52 Q29 20 60 20 Q91 20 87 52 Q77 35 60 35 Q43 37 33 52 Z', 30, 20, 60, 32), k.hair, { depth: 2, seed });
    cut(g, oval(63, 21, 27, 12, -0.16), k.hatColor, { depth: 3, seed: seed + 2 });
    dot(g, 66, 9, 3, k.hatColor);
  } else if (k.hat === 'beanie') {
    cut(g, path('M33 50 Q31 21 60 21 Q89 21 87 50 Q78 35 60 36 Q42 36 33 50 Z', 31, 21, 58, 29), k.hair, { depth: 2, seed });
    cut(g, path('M35 36 Q37 9 60 9 Q83 9 85 36 Z', 35, 9, 50, 27), k.hatColor, { depth: 3, seed: seed + 2 });
    cut(g, round(32, 29, 56, 9, 4), mix(k.hatColor, RIM, 0.25), { depth: 2, wash: 0.35 });
  } else if (k.hat === 'wide') {
    cut(g, path('M33 52 Q31 21 60 21 Q89 21 87 52 Q78 36 60 36 Q42 36 33 52 Z', 31, 21, 58, 31), k.hair, { depth: 2, seed });
    cut(g, oval(60, 29, 38, 9, -0.07), k.hatColor, { depth: 3, seed: seed + 2 });
    cut(g, path('M43 29 Q45 11 60 11 Q75 11 77 29 Z', 43, 11, 34, 18), k.hatColor, { depth: 2 });
    line(g, 'M44 25 H76', PAL.brass, 3);
  } else if (k.hat === 'talisman_hat') {
    cut(g, path('M34 48 Q33 22 60 22 Q87 22 86 48 Q78 35 60 35 Q42 35 34 48 Z', 33, 22, 54, 26), k.hair, { depth: 2, seed });
    cut(g, path('M38 30 Q40 10 60 10 Q80 10 82 30 Z', 38, 10, 44, 20), k.hatColor, { depth: 3, seed: seed + 2 });
    cut(g, round(30, 27, 60, 7, 3), k.hatColor, { depth: 3 });
    line(g, 'M40 26 H80', k.band ?? '#f3c75a', 3);
    // Iconic hanging yellow paper talisman on hat front
    cut(g, rect(54, 18, 12, 22, seed + 5), '#f3c75a', { depth: 3, wash: 0.3 });
    line(g, 'M57 22 h6 M60 22 v13 M57 29 h6', '#b53445', 1.8);
  } else if (k.hat === 'headband_charm') {
    cut(g, path('M34 49 L27 32 L38 25 L41 12 L52 17 L60 8 L69 16 L80 12 L82 24 L93 30 L86 49 L81 36 Q60 30 39 36 Z', 27, 8, 66, 41), k.hair, { depth: 3, seed });
    cut(g, round(34, 27, 52, 8.5, 4), k.hatColor ?? '#f3c75a', { depth: 2 });
    cut(g, oval(60, 31, 6, 6), '#b53445', { depth: 2 });
    dot(g, 60, 31, 2.5, '#f6dfa4');
  } else if (k.hairStyle === 'spiky') {
    cut(g, path('M34 49 L25 32 L37 26 L36 12 L50 16 L58 6 L68 15 L81 9 L82 22 L95 27 L86 49 L81 36 L68 31 L59 38 L47 32 L38 38 Z', 25, 6, 70, 43), k.hair, { depth: 3, seed });
  } else if (k.hairStyle === 'fringe') {
    cut(g, path('M32 52 Q28 16 60 15 Q92 16 88 52 L83 39 L72 41 L68 33 L62 41 L50 41 L46 33 L37 41 Z', 29, 15, 62, 37), k.hair, { depth: 3, seed });
  } else if (k.hairStyle === 'side') {
    cut(g, path('M32 53 Q28 16 60 15 Q92 16 88 53 L83 37 Q73 32 68 23 Q57 37 37 38 Z', 29, 15, 62, 38), k.hair, { depth: 3, seed });
  } else {
    cut(g, path('M32 52 Q28 16 60 15 Q92 16 88 52 L83 37 Q72 29 60 38 Q48 29 37 37 Z', 29, 15, 62, 37), k.hair, { depth: 3, seed });
  }

  if (k.bow) {
    cut(g, path('M48 22 L60 27 L72 22 L72 33 L60 28 L48 33 Z', 48, 22, 24, 11), k.bow, { depth: 2 });
    dot(g, 60, 27.5, 3.2, PAL.plum);
  }
  if (k.headband) line(g, 'M36 33 Q60 20 84 33', k.headband, 5);
  if (k.headphones) {
    line(g, 'M32 52 Q33 14 60 14 Q87 14 88 52', k.headphones, 4.8);
    cut(g, oval(31, 54, 6.5, 10.5), k.headphones, { depth: 3 });
    cut(g, oval(89, 54, 6.5, 10.5), k.headphones, { depth: 3 });
  }
}

// Exaggerated, comedic, super-readable facial expressions (inspired by Full House / Doc energy, painted in watercolor ink)
function drawGuestExpression(g, k, mood) {
  const skinShade = mix(k.skin, '#8c4e40', 0.28);
  const blushAlpha = mood === 'happy' || mood === 'nervous' ? 0.62 : (mood === 'shock' ? 0.35 : (k.gender === 'f' ? 0.5 : 0.38));

  // Rosy watercolor cheeks
  dot(g, 41.5, 64.5, 6.2, '#e87888', blushAlpha, 3.6);
  dot(g, 78.5, 64.5, 6.2, '#e87888', blushAlpha, 3.6);

  // Cute shaded paper nose
  cut(g, path('M60 56 L63 63.5 Q60 65.5 57 63.5 Z', 57, 56, 6, 10), skinShade, { depth: 0, rim: 0, wash: 0.35 });

  // Clean hand-drawn storybook ink brows (no chunky double-stroke halo)
  const brow = (d) => line(g, d, INK, 2.1, 0.88);

  // Building-matched storybook eyes (pieces.js recipe): compact warm-cream sclera + ink pupil + warm catchlight dot
  const drawEye = (cx, cy, { rx = 4.9, ry = 4.8, px = 0, py = 0, pr = 3.1, lid = 0, wide = false } = {}) => {
    if (wide) {
      cut(g, oval(cx, cy, rx, ry), '#fff8ee', { depth: 0, rim: 0, wash: 0.1 });
      dot(g, cx + px, cy + py, 2.0, INK);
      dot(g, cx + px - 0.7, cy + py - 0.8, 0.75, '#fff8ee');
      return;
    }
    // Compact warm-cream paper sclera
    cut(g, oval(cx, cy, rx, ry), '#fff8ee', { depth: 0, rim: 0, wash: 0.1 });
    // Proportional dark ink pupil + subtle warm paper catchlight (matches building miniature depth)
    dot(g, cx + px, cy + py, pr, INK);
    dot(g, cx + px - pr * 0.34, cy + py - pr * 0.36, Math.max(1.0, pr * 0.38), '#fff8ee');
    // Optional flat paper-cut upper eyelid (smug / suspicious)
    if (lid > 0) {
      const lidY = cy - ry + ry * 2 * lid;
      cut(g, rect(cx - rx - 1.5, cy - ry - 1.2, rx * 2 + 3, lidY - (cy - ry - 1.2), 81, 0.15), k.skin, { depth: 0, rim: 0, wash: 0.18 });
      line(g, `M${cx - rx - 0.8} ${lidY} H${cx + rx + 0.8}`, INK, 1.9);
    }
    // Delicate lash tick for feminine looks
    if (k.gender === 'f' && mood !== 'shock') {
      const dir = cx < 60 ? -1 : 1;
      line(g, `M${cx + dir * (rx - 0.4)} ${cy - 1.8} l${dir * 2.4} -1.6`, INK, 1.5, 0.86);
    }
  };

  // Eyes + Brows + Mouth per mood
  if (mood === 'shock') {
    brow('M40 42.5 Q47 37 54 41.5');
    brow('M66 41.5 Q73 37 80 42.5');
    drawEye(47, 54, { rx: 6.2, ry: 6.6, px: 0.3, py: 0.3, wide: true });
    drawEye(73, 54, { rx: 6.2, ry: 6.6, px: -0.3, py: 0.3, wide: true });
    cut(g, path('M50 71 Q60 66 70 71 Q73 82 60 83 Q47 82 50 71 Z', 48, 67, 24, 16), '#5e2336', { depth: 1, rim: 0, wash: 0.4 });
    cut(g, path('M52 71.5 Q60 69.5 68 71.5 V74.5 Q60 73 52 74.5 Z', 52, 70, 16, 5), '#fffdf8', { depth: 0, rim: 0, wash: 0.1 });
    cut(g, path('M88 34 Q95 45 88 51 Q81 45 88 34 Z', 81, 34, 14, 17), '#74cae8', { depth: 1, wash: 0.3 });
    cut(g, path('M30 40 Q34 47 30 51 Q26 47 30 40 Z', 26, 40, 8, 11), '#74cae8', { depth: 1, wash: 0.3 });
  } else if (mood === 'nervous') {
    brow('M40 46.5 L53 42.5');
    brow('M67 42.5 L80 46.5');
    drawEye(47, 54.5, { rx: 5.1, ry: 5.1, px: 1.0, py: 0.2, pr: 3.1 });
    drawEye(73, 54.5, { rx: 5.1, ry: 5.1, px: 1.0, py: 0.2, pr: 3.1 });
    line(g, 'M50 74 q3.5 -3.5 7 0 t7 0 t6 -1', '#9c3c4e', 2.6);
    cut(g, path('M86 38 Q92 47 86 52 Q80 47 86 38 Z', 80, 38, 12, 14), '#74cae8', { depth: 1, wash: 0.3 });
  } else if (mood === 'smug') {
    brow('M40 43.5 Q46.5 39 54 43');
    brow('M66 45 L80 43.5');
    drawEye(47, 54.5, { rx: 5.0, ry: 4.5, px: 0.9, py: 0.5, pr: 3.0, lid: 0.42 });
    drawEye(73, 54.5, { rx: 5.0, ry: 4.5, px: 0.9, py: 0.5, pr: 3.0, lid: 0.42 });
    cut(g, path('M50 73 Q63 79 74 69 Q70 79 58 79 Q51 78 50 73 Z', 50, 69, 24, 10), '#a84452', { depth: 0, rim: 0, wash: 0.3 });
    line(g, 'M49 73 Q63 78 75 69', INK, 2.0);
  } else if (mood === 'happy') {
    brow('M40 43.5 Q47 39.5 54 42.5');
    brow('M66 42.5 Q73 39.5 80 43.5');
    line(g, 'M41 55.5 Q47 48.5 53 55.5', INK, 2.8);
    line(g, 'M67 55.5 Q73 48.5 79 55.5', INK, 2.8);
    cut(g, path('M48 70 Q60 73 72 70 Q71 83 60 83 Q49 83 48 70 Z', 48, 70, 24, 13), '#c24a60', { depth: 1, rim: 0, wash: 0.35 });
    cut(g, path('M50 71 Q60 73 70 71 V74.5 Q60 76 50 74.5 Z', 50, 71, 20, 5), '#fffdf8', { depth: 0, rim: 0, wash: 0.1 });
  } else if (mood === 'suspicious') {
    brow('M40 46 L54 45');
    brow('M66 43.5 Q73.5 39 80 43.5');
    drawEye(47, 54.5, { rx: 5.0, ry: 4.3, px: 1.3, py: 0.3, pr: 2.8, lid: 0.48 });
    drawEye(73, 54.5, { rx: 5.0, ry: 4.3, px: 1.3, py: 0.3, pr: 2.8, lid: 0.48 });
    line(g, 'M51 74 Q60 72 69 75', '#8c3b4c', 2.5);
  } else {
    // 'calm' — matches building miniature eyes directly (compact cream sclera + ink pupil + warm catchlight)
    brow('M41 45 Q47 43 53 44.5');
    brow('M67 44.5 Q73 43 79 45');
    drawEye(47, 54.5, { rx: 4.9, ry: 4.8, px: 0.2, py: 0.2, pr: 3.1 });
    drawEye(73, 54.5, { rx: 4.9, ry: 4.8, px: 0.2, py: 0.2, pr: 3.1 });
    line(g, 'M51 73 Q60 78.5 69 73', '#9c3f50', 2.6);
  }

  // Eyewear & Mustache overlays (if not overridden by shock)
  if (k.shades && mood !== 'shock') {
    cut(g, round(37, 47.5, 20, 12.5, 5), k.shades, { depth: 1, wash: 0.3 });
    cut(g, round(63, 47.5, 20, 12.5, 5), k.shades, { depth: 1, wash: 0.3 });
    line(g, 'M57 52 H63', k.shades, 2.6);
    line(g, 'M41 51 H47 M67 51 H73', RIM, 1.6, 0.55);
  } else if (k.glasses) {
    const gc = k.glasses === 'gold' ? PAL.brass : INK;
    line(g, 'M38.5 54 a8.5 8.5 0 1 1 17 0 a8.5 8.5 0 1 1 -17 0 M64.5 54 a8.5 8.5 0 1 1 17 0 a8.5 8.5 0 1 1 -17 0 M55.5 54 h9', gc, 2.2);
  }

  if (k.mustache) {
    cut(g, path('M60 67 Q49 65 46 72 Q53 75 60 71 Q67 75 74 72 Q71 65 60 67 Z', 46, 65, 28, 10), k.hair, { depth: 1 });
    if (k.monocle && mood !== 'shock') {
      line(g, 'M64.5 54 a8.5 8.5 0 1 1 17 0 a8.5 8.5 0 1 1 -17 0 M81.5 58 q4 12 0 20', PAL.brass, 1.8);
    }
  }
}

export function guestPortrait(id, variant = 0, mood = 'calm') {
  const v = normVar(variant, GUEST_VARIANTS);
  const m = GUEST_MOODS.includes(mood) ? mood : 'calm';
  const k = guestLook(id, v);
  const seed = 900 + v * 31 + m.charCodeAt(0);
  if (id === 'guest_occult') {
    // Special 2-person couple bust! Left & right partners leaning together with lucky charms & fate heart.
    const partnerLooks = [
      { coat: '#3d746e', hair: '#28233a', skin: '#e6be98', head: 'square', hairStyle: 'side', body: 'amulet_incense', accent: '#f6dfa4', gender: 'm' },
      { coat: '#c9883e', hair: '#2e2438', skin: '#e8c19c', head: 'oval', hat: 'beanie', hatColor: '#8b3450', body: 'beads_talisman', accent: '#f6dfa4', gender: 'm' },
      { coat: '#a64d5b', hair: '#3b2838', skin: '#f5d7bc', head: 'round', hairStyle: 'bob', headband: '#d9a94a', body: 'charm_pouch', accent: '#f3c75a', gender: 'f' },
      { coat: '#4e6f8c', hair: '#2b243b', skin: '#e2b690', head: 'square', hairStyle: 'spiky', body: 'lotus_shawl', accent: '#f6dfa4', gender: 'm' },
    ];
    const p2 = partnerLooks[v];
    const drawMiniBust = (g, look, cx, cy, sc, s) => {
      g.save();
      g.translate(cx, cy);
      g.scale(sc, sc);
      g.translate(-60, -66);
      const skinShade = mix(look.skin, '#7b493e', 0.22);
      drawGuestBackHair(g, look, s);
      drawGuestBody(g, look, s);
      cut(g, oval(34, 57, 5.5, 7.5), look.skin, { depth: 2, wash: 0.4, seed: s + 7 });
      cut(g, oval(86, 57, 5.5, 7.5), look.skin, { depth: 2, wash: 0.4, seed: s + 8 });
      dot(g, 34, 57.5, 2.4, skinShade, 0.55);
      dot(g, 86, 57.5, 2.4, skinShade, 0.55);
      cut(g, (HEAD_SHAPE[look.head] ?? HEAD_SHAPE.oval)(), look.skin, { depth: 4, wash: 0.52, grain: 0.35, seed: s + 9 });
      cut(g, path('M36 39 Q60 32 84 39 L84 44 Q60 38 36 44 Z', 36, 33, 48, 11), skinShade, { depth: 0, rim: 0, wash: 0.25 });
      drawGuestExpression(g, look, m);
      drawGuestHairAndHat(g, look, s + 10);
      g.restore();
    };
    return bake(`portrait-guest-${id}-${v}-${m}`, PORTRAIT_SIZE.w, PORTRAIT_SIZE.h, (g) => {
      // Back partner slightly higher-right, front partner leaning in on left
      drawMiniBust(g, p2, 83, 75, 0.66, seed + 50);
      drawMiniBust(g, k, 38, 82, 0.66, seed);
      // Cute red-gold paper-cut fate heart floating between the couple
      const heartCol = m === 'shock' ? '#74cae8' : '#e05368';
      cut(g, path('M60 36 C55 28 45 31 47 39 C49 45 60 51 60 51 C60 51 71 45 73 39 C75 31 65 28 60 36 Z', 46, 29, 28, 22), heartCol, { depth: 2, wash: 0.3 });
    });
  }
  return bake(`portrait-guest-${id}-${v}-${m}`, PORTRAIT_SIZE.w, PORTRAIT_SIZE.h, (g) => {
    const skinShade = mix(k.skin, '#7b493e', 0.22);
    drawGuestBackHair(g, k, seed);
    drawGuestBody(g, k, seed);

    // Ears flanking the sculpted head
    cut(g, oval(34, 57, 5.5, 7.5), k.skin, { depth: 2, wash: 0.4, seed: seed + 7 });
    cut(g, oval(86, 57, 5.5, 7.5), k.skin, { depth: 2, wash: 0.4, seed: seed + 8 });
    dot(g, 34, 57.5, 2.4, skinShade, 0.55);
    dot(g, 86, 57.5, 2.4, skinShade, 0.55);

    // Sculpted paper-cut head
    const headShape = (HEAD_SHAPE[k.head] ?? HEAD_SHAPE.oval)();
    cut(g, headShape, k.skin, { depth: 4, wash: 0.52, grain: 0.35, seed: seed + 9 });

    // Subtle bangs cast shadow on upper forehead
    cut(g, path('M36 39 Q60 32 84 39 L84 44 Q60 38 36 44 Z', 36, 33, 48, 11), skinShade, { depth: 0, rim: 0, wash: 0.25 });

    // Facial expression + accessories
    drawGuestExpression(g, k, m);

    // Front hair & hat on top
    drawGuestHairAndHat(g, k, seed + 10);
  });
}

// ---------------- Expressive Ghost Bust Portraits ----------------
// Uses the same charming solid ink-oval storybook eyes as the dollhouse miniatures (zero glossy AI sheen).
function drawGhostFace(g, mood, { cx = 60, cy = 54, fang = false, cheekCol = '#c9668a', lidCol = '#e4efe6' } = {}) {
  dot(g, cx - 18, cy + 10, 5.8, cheekCol, 0.48, 3.4);
  dot(g, cx + 18, cy + 10, 5.8, cheekCol, 0.48, 3.4);

  const brow = (d) => line(g, d, INK, 2.1, 0.88);

  const drawGhostEye = (ex, ey, rx = 4.3, ry = 5.2, ox = 0) => {
    // Exact building-Billy recipe (pieces.js): plump dark ink oval + twin warm-cream catchlight dots!
    cut(g, oval(ex + ox, ey, rx, ry), INK, { depth: 0, rim: 0 });
    dot(g, ex + ox - rx * 0.28, ey - ry * 0.34, Math.max(1.2, rx * 0.34), RIM);
    dot(g, ex + ox + rx * 0.32, ey + ry * 0.34, Math.max(0.65, rx * 0.17), RIM);
  };

  if (mood === 'tired') {
    brow(`M${cx - 19} ${cy - 10} L${cx - 7} ${cy - 12.5}`);
    brow(`M${cx + 7} ${cy - 12.5} L${cx + 19} ${cy - 10}`);
    for (const ex of [cx - 12, cx + 12]) {
      line(g, `M${ex - 5} ${cy + 5.8} Q${ex} ${cy + 8.3} ${ex + 5} ${cy + 5.8}`, '#7c6da3', 1.8, 0.65);
      drawGhostEye(ex, cy + 0.8, 4.1, 4.6, 0);
      cut(g, rect(ex - 6, cy - 5.2, 12, 5.6, 92, 0.15), lidCol, { depth: 0, rim: 0, wash: 0.18 });
      line(g, `M${ex - 5.8} ${cy + 0.4} H${ex + 5.8}`, INK, 2.0);
    }
    cut(g, oval(cx, cy + 18, 5.8, 6.8), '#5e2336', { depth: 0, rim: 0, wash: 0.35 });
    cut(g, path(`M${cx + 25} ${cy - 16} Q${cx + 31} ${cy - 7} ${cx + 25} ${cy - 2} Q${cx + 19} ${cy - 7} ${cx + 25} ${cy - 16} Z`, cx + 19, cy - 16, 12, 14), '#74cae8', { depth: 1, wash: 0.3 });
  } else if (mood === 'hyped') {
    brow(`M${cx - 20} ${cy - 14} L${cx - 6} ${cy - 8.5}`);
    brow(`M${cx + 20} ${cy - 14} L${cx + 6} ${cy - 8.5}`);
    for (const ex of [cx - 12, cx + 12]) {
      cut(g, oval(ex, cy, 5.8, 6.2), '#fff8ee', { depth: 0, rim: 0, wash: 0.12 });
      dot(g, ex, cy + 0.3, 3.0, INK);
      dot(g, ex - 1.0, cy - 1.0, 1.15, RIM);
    }
    cut(g, path(`M${cx - 13} ${cy + 14} Q${cx} ${cy + 19} ${cx + 13} ${cy + 14} Q${cx + 12} ${cy + 27} ${cx} ${cy + 27} Q${cx - 12} ${cy + 27} ${cx - 13} ${cy + 14} Z`, cx - 13, cy + 14, 26, 14), '#5e2336', { depth: 1, rim: 0 });
    cut(g, path(`M${cx - 9} ${cy + 15.5} L${cx - 6} ${cy + 21} L${cx - 3} ${cy + 16.5} Z`, cx - 9, cy + 15, 6, 6), '#fffdf8', { depth: 0, rim: 0 });
    cut(g, path(`M${cx + 9} ${cy + 15.5} L${cx + 6} ${cy + 21} L${cx + 3} ${cy + 16.5} Z`, cx + 3, cy + 15, 6, 6), '#fffdf8', { depth: 0, rim: 0 });
  } else if (mood === 'happy') {
    brow(`M${cx - 18} ${cy - 11.5} Q${cx - 12} ${cy - 15.5} ${cx - 6} ${cy - 11.5}`);
    brow(`M${cx + 6} ${cy - 11.5} Q${cx + 12} ${cy - 15.5} ${cx + 18} ${cy - 11.5}`);
    line(g, `M${cx - 17.5} ${cy + 1} Q${cx - 12} ${cy - 6.5} ${cx - 6.5} ${cy + 1}`, INK, 2.8);
    line(g, `M${cx + 6.5} ${cy + 1} Q${cx + 12} ${cy - 6.5} ${cx + 17.5} ${cy + 1}`, INK, 2.8);
    cut(g, path(`M${cx - 11} ${cy + 15} Q${cx} ${cy + 18} ${cx + 11} ${cy + 15} Q${cx + 10} ${cy + 25} ${cx} ${cy + 25} Q${cx - 10} ${cy + 25} ${cx - 11} ${cy + 15} Z`, cx - 11, cy + 15, 22, 10), '#a83c54', { depth: 0, rim: 0 });
  } else if (mood === 'calm') {
    brow(`M${cx - 18} ${cy - 11.5} Q${cx - 12} ${cy - 13.5} ${cx - 6} ${cy - 11.5}`);
    brow(`M${cx + 6} ${cy - 11.5} Q${cx + 12} ${cy - 13.5} ${cx + 18} ${cy - 11.5}`);
    for (const ex of [cx - 12, cx + 12]) drawGhostEye(ex, cy + 0.5, 4.3, 5.2, 0);
    line(g, `M${cx - 9} ${cy + 17} Q${cx} ${cy + 22.5} ${cx + 9} ${cy + 17}`, PAL.plum, 2.6);
  } else {
    brow(`M${cx - 19} ${cy - 13} Q${cx - 12} ${cy - 17} ${cx - 6} ${cy - 11.5}`);
    brow(`M${cx + 6} ${cy - 10.5} L${cx + 19} ${cy - 12}`);
    for (const ex of [cx - 12, cx + 12]) {
      drawGhostEye(ex, cy + 0.5, 4.3, 5.1, 0.8);
      line(g, `M${ex - 4.8} ${cy - 4.2} H${ex + 5.8}`, INK, 1.8, 0.85);
    }
    line(g, `M${cx - 9} ${cy + 18} Q${cx + 3} ${cy + 21.5} ${cx + 12} ${cy + 14.5}`, PAL.plum, 2.7);
    if (fang) cut(g, path(`M${cx + 5} ${cy + 17.5} L${cx + 7.5} ${cy + 22} L${cx + 9.5} ${cy + 16.5} Z`, cx + 5, cy + 16, 5, 6), '#fffdf8', { depth: 0, rim: 0 });
  }
}

// bare = true leaves out the built-in headwear so ghost-gear.js can put a hat there.
export function ghostPortrait(id, variant = 0, mood = 'sassy', bare = false) {
  const v = normVar(variant, GHOST_VARIANTS);
  const m = GHOST_MOODS.includes(mood) ? mood : 'sassy';
  const seed = 950 + v * 29 + m.charCodeAt(0);
  return bake(`portrait-ghost-${id}-${v}-${m}${bare ? '-bare' : ''}`, PORTRAIT_SIZE.w, PORTRAIT_SIZE.h, (g) => {
    if (id === 'ghost_mid') {
      // Hallway Auntie bust: big flowing hair, sculpted pale face, dramatic sassy/tired expressions + floating hand!
      const hair = ['#342c55', '#2d284d', '#3a335c'][v];
      const gown = ['#b9ddd2', '#d8b4cc', '#b9c7e6'][v];
      if (v === 2 && !bare) {
        cut(g, oval(60, 14, 17, 12), hair, { depth: 3, seed });
        line(g, 'M36 10 L84 18 M38 20 L82 9', PAL.brass, 2.8);
      }
      cut(g, path('M22 50 Q16 14 60 12 Q104 14 98 50 Q108 86 98 118 L22 118 Q12 86 22 50 Z', 14, 12, 92, 108), hair, { depth: 4, seed: seed + 1 });
      // Flowing ghostly dress & arms
      cut(g, path('M32 88 Q60 78 88 88 L98 132 H22 Z', 22, 82, 76, 50), gown, { depth: 3, seed: seed + 2 });
      cut(g, round(52, 78, 16, 15, 6), '#e4efe6', { depth: 2, wash: 0.4 });
      // Sculpted pale face
      cut(g, HEAD_SHAPE.slim(), '#e4efe6', { depth: 4, wash: 0.55, grain: 0.35, seed: seed + 3 });
      // Side bangs
      cut(g, path('M34 50 Q34 18 60 18 Q86 18 86 50 Q74 36 66 28 Q54 42 34 50 Z', 34, 18, 52, 32), hair, { depth: 2, seed: seed + 4 });
      if (v === 1) {
        cut(g, oval(82, 29, 8.5, 8.5), '#c24a64', { depth: 2 });
        dot(g, 82, 29, 3, PAL.brass);
      } else if (v === 2) {
        halo(g, 20, 106, 16, '255,214,140', 0.48);
        cut(g, oval(20, 106, 9, 10), '#f3c75a', { depth: 2, wash: 0.35 });
      }
      drawGhostFace(g, m, { cx: 60, cy: 55 });
      // Expressive floating pale hand raised near cheek/desk
      cut(g, oval(28, 106, 8, 13, 0.55), '#e4efe6', { depth: 3, wash: 0.4 });
      cut(g, oval(92, 108, 8, 13, -0.55), '#e4efe6', { depth: 3, wash: 0.4 });
    } else if (id === 'ghost_devil') { // the creditor himself, now on staff
      drawDevilBust(g, { v, m });
    } else if (id === 'ghost_boss') {
      // Basement Lord bust: grand horns, crimson/indigo nobleman cloak, crown, fanged grin!
      const cloak = ['#8e4668', '#3f437a', '#3d7672'][v];
      const horn = ['#e8d6b4', '#d9a94a', '#efe3cd'][v];
      cut(g, path('M34 46 Q8 24 22 6 Q30 28 48 32 Z', 12, 6, 36, 40), horn, { depth: 4, seed });
      cut(g, path('M86 46 Q112 24 98 6 Q90 28 72 32 Z', 72, 6, 36, 40), horn, { depth: 4, seed: seed + 1 });
      cut(g, path('M20 90 Q60 76 100 90 L108 132 H12 Z', 12, 80, 96, 52), cloak, { depth: 4, seed: seed + 2 });
      // High Dracula collar
      cut(g, path('M28 96 L38 66 L82 66 L92 96 L76 106 L44 106 Z', 28, 66, 64, 40), '#8c2f45', { depth: 3 });
      line(g, 'M31 93 L40 69 M89 93 L80 69', PAL.brass, 2.4);
      cut(g, HEAD_SHAPE.square(), '#f0dcd4', { depth: 4, wash: 0.55, grain: 0.35, seed: seed + 3 });
      // Brass crown (or plain slicked hair under equipped headwear)
      if (bare) {
        cut(g, path('M32 46 Q32 16 60 16 Q88 16 88 46 Q76 32 60 33 Q44 32 32 46 Z', 32, 16, 56, 30), '#3a2f4e', { depth: 2 });
      } else {
        cut(g, path('M40 27 L45 9 L53 20 L60 4 L67 20 L75 9 L80 27 Z', 40, 4, 40, 23), PAL.brass, { depth: 3 });
        dot(g, 60, 20, 3.2, '#c2405a');
      }
      drawGhostFace(g, m, { cx: 60, cy: 55, fang: true, lidCol: '#f0dcd4' });
    } else if (id === 'ghost_musicbox') {
      // Phase A: Musicbox Spirit — porcelain ballerina with brass wind-up key & floating notes!
      const dress = ['#e6b6c2', '#a8c6dc', '#c9b8df'][v];
      const ribbon = ['#b54866', '#4c6d96', '#7d5aa8'][v];
      // Brass wind-up key behind/above head
      line(g, 'M60 10 V28', PAL.brass, 4.5);
      cut(g, oval(51, 11, 8, 6.5), PAL.brass, { depth: 3 });
      cut(g, oval(69, 11, 8, 6.5), PAL.brass, { depth: 3 });
      dot(g, 51, 11, 3.4, '#362e54'); dot(g, 69, 11, 3.4, '#362e54');
      // Scalloped porcelain tutu bodice & ribbon
      cut(g, path('M26 92 Q60 80 94 92 L102 132 H18 Z', 18, 84, 84, 48), dress, { depth: 4, seed: seed + 1 });
      cut(g, path('M34 92 Q47 104 60 95 Q73 104 86 92 L82 106 Q60 112 38 106 Z', 34, 92, 52, 20), '#f7efe2', { depth: 2, wash: 0.35 });
      cut(g, round(52, 79, 16, 15, 6), '#f4ece8', { depth: 2, wash: 0.35 });
      // Porcelain head + ballerina bun + ribbon bow
      cut(g, oval(60, 22, 16, 12), '#52405e', { depth: 3, seed: seed + 2 });
      cut(g, HEAD_SHAPE.round(), '#f4ece8', { depth: 4, wash: 0.45, grain: 0.3, seed: seed + 3 });
      cut(g, path('M34 50 Q33 20 60 20 Q87 20 86 50 Q76 35 60 36 Q44 35 34 50 Z', 33, 20, 54, 30), '#52405e', { depth: 2 });
      cut(g, path('M44 23 L60 29 L76 23 L74 35 L60 30 L46 35 Z', 44, 23, 32, 12), ribbon, { depth: 3 });
      dot(g, 60, 29, 3.2, PAL.brass);
      drawGhostFace(g, m, { cx: 60, cy: 56, cheekCol: '#e4889e', lidCol: '#f4ece8' });
      // Floating golden music note
      dot(g, 97, 94, 4.5, PAL.brass);
      line(g, 'M101 94 V76 L109 79', PAL.brass, 2.6);
    } else if (id === 'ghost_doll') {
      // Phase A: Deadpan Antique Doll — Victorian twin bows, porcelain crack, eerie button-eye accent!
      const gown = ['#8c3b4c', '#3c4368', '#527062'][v];
      const hair = ['#4a3136', '#282238', '#7d5a42'][v];
      // Twin antique hair curls + oversized ribbons
      cut(g, oval(24, 68, 12, 22, 0.16), hair, { depth: 3, seed: seed + 1 });
      cut(g, oval(96, 68, 12, 22, -0.16), hair, { depth: 3, seed: seed + 2 });
      cut(g, path('M24 90 Q60 80 96 90 L102 132 H18 Z', 18, 84, 84, 48), gown, { depth: 4, seed: seed + 3 });
      // Ruffled Victorian lace collar
      cut(g, path('M36 91 Q48 106 60 98 Q72 106 84 91 L80 105 Q60 113 40 105 Z', 36, 91, 48, 22), '#f4ead8', { depth: 2, wash: 0.35 });
      cut(g, round(52, 79, 16, 15, 6), '#f2e8df', { depth: 2, wash: 0.35 });
      // Porcelain round doll head
      cut(g, HEAD_SHAPE.round(), '#f2e8df', { depth: 4, wash: 0.48, grain: 0.32, seed: seed + 4 });
      // Straight heavy doll bangs
      cut(g, path('M32 50 Q31 18 60 17 Q89 18 88 50 L83 37 H37 Z', 31, 17, 58, 33), hair, { depth: 3 });
      // Twin big bows
      cut(g, path('M22 25 L36 32 L24 41 Z M46 25 L36 32 L44 41 Z', 22, 25, 24, 16), '#c94c66', { depth: 3 });
      cut(g, path('M98 25 L84 32 L96 41 Z M74 25 L84 32 L76 41 Z', 74, 25, 24, 16), '#c94c66', { depth: 3 });
      drawGhostFace(g, m, { cx: 60, cy: 56, cheekCol: '#d97088', lidCol: '#f2e8df' });
      // Delicate porcelain hairline crack on right cheek + subtle stitch on left
      line(g, 'M74 63 l4 5 l-2 5 l5 4', '#5c4b66', 1.6, 0.78);
      if (v === 1) { // antique stitched button eye overlay
        cut(g, oval(48, 56, 6.2, 6.2), '#332b4a', { depth: 1 });
        line(g, 'M45 53 L51 59 M51 53 L45 59', '#f4ead8', 1.8);
      }
    } else if (id === 'ghost_mirror') {
      // Phase A: Mirror Reflection Spirit — ornate cracked brass mirror frame halo + silver-indigo wisp!
      const glass = ['#9db4d8', '#c6a8d6', '#94c4c4'][v];
      const cloak = ['#46507d', '#624878', '#3c666e'][v];
      // Ornate floating brass mirror frame behind head
      cut(g, oval(60, 56, 44, 48), PAL.brass, { depth: 4, seed: seed + 1 });
      cut(g, oval(60, 56, 38, 42), '#2b3158', { depth: 0, rim: 0 });
      line(g, 'M30 34 L50 54 L36 74 M86 30 L74 52 L90 70', '#e6f4ff', 1.6, 0.55);
      // Translucent mist shoulders & spectral face
      cut(g, path('M24 90 Q60 78 96 90 L104 132 H16 Z', 16, 82, 88, 50), cloak, { depth: 4, seed: seed + 2 });
      cut(g, HEAD_SHAPE.slim(), glass, { depth: 3, wash: 0.6, grain: 0.35, seed: seed + 3 });
      // Swirling misty hair
      cut(g, path('M33 52 Q30 18 60 18 Q90 18 87 52 Q76 34 60 36 Q44 34 33 52 Z', 30, 18, 60, 34), '#2d3156', { depth: 2 });
      drawGhostFace(g, m, { cx: 60, cy: 56, fang: true, cheekCol: '#8894d8', lidCol: glass });
      // Floating mirror glass shards
      cut(g, path('M14 96 L24 84 L28 102 Z', 14, 84, 14, 18), '#dceeff', { depth: 2, wash: 0.25 });
      cut(g, path('M106 94 L94 82 L92 100 Z', 92, 82, 14, 18), '#dceeff', { depth: 2, wash: 0.25 });
    } else if (id === 'ghost_cat') {
      // Nine-Lives Black Hotel Cat bust: tall pointed ears, curled ghostly tail, glowing eyes, velvet collar & brass bell
      const fur = ['#27233c', '#322c4a', '#2b2138'][v];
      const earIn = ['#64486d', '#585075', '#764968'][v];
      const collar = ['#9e324a', '#3d7e7a', '#7d4b88'][v];
      const eyeL = ['#ffe066', '#8cf2c2', '#ffe066'][v];
      const eyeR = ['#ffe066', '#8cf2c2', '#84e6d8'][v];
      const haloL = v === 1 ? '140,242,194' : '255,224,102';
      const haloR = v === 2 ? '132,230,216' : haloL;
      // Curled spectral S-tail rising behind right shoulder
      cut(g, path('M84 114 Q112 108 112 80 Q112 58 96 58 Q86 58 88 68 Q98 68 98 80 Q98 98 78 102 Z', 78, 58, 35, 58), fur, { depth: 3, seed: seed + 1 });
      // Broad furry cat shoulders/chest
      cut(g, path('M26 92 Q60 80 94 92 L100 132 H20 Z', 20, 82, 80, 50), fur, { depth: 4, seed: seed + 2 });
      if (v === 1) { // tuxedo cream chest bib
        cut(g, path('M44 92 Q60 100 76 92 L71 124 Q60 130 49 124 Z', 44, 92, 32, 38), '#f0e8da', { depth: 2, wash: 0.35 });
      }
      // Velvet collar + brass bell (+ bow on v2)
      cut(g, round(35, 84, 50, 11, 5), collar, { depth: 3 });
      if (v === 2) {
        cut(g, path('M43 93 L60 99 L77 93 L74 106 L60 100 L46 106 Z', 43, 93, 34, 13), collar, { depth: 2 });
      }
      cut(g, oval(60, 100, 8, 8), PAL.brass, { depth: 3 });
      dot(g, 60, 102.5, 2.2, INK);
      line(g, 'M55 102.5 H65', INK, 1.5, 0.7);
      dot(g, 57.5, 97.2, 2, '#fff7dc');
      // Raised little paw ready to swipe for tips!
      cut(g, oval(28, 116, 10.5, 9, -0.25), v === 1 ? '#f0e8da' : mix(fur, RIM, 0.14), { depth: 3, wash: 0.3 });
      dot(g, 28, 117.5, 3.2, '#d9889e', 0.75);
      dot(g, 23.5, 113, 1.7, '#d9889e', 0.75); dot(g, 28, 111.5, 1.7, '#d9889e', 0.75); dot(g, 32.5, 113, 1.7, '#d9889e', 0.75);
      // Tall pointed cat ears
      cut(g, path('M32 45 L25 10 L52 29 Z', 25, 10, 27, 35), fur, { depth: 3, seed: seed + 3 });
      cut(g, path('M88 45 L95 10 L68 29 Z', 68, 10, 27, 35), fur, { depth: 3, seed: seed + 4 });
      cut(g, path('M34 40 L30 20 L47 31 Z', 30, 20, 17, 20), earIn, { depth: 0, rim: 0 });
      cut(g, path('M86 40 L90 20 L73 31 Z', 73, 20, 17, 20), earIn, { depth: 0, rim: 0 });
      // Sculpted big round-cheeked cat head
      cut(g, path('M28 54 Q28 26 60 26 Q92 26 92 54 Q94 82 60 85 Q26 82 28 54 Z', 26, 26, 68, 59), fur, { depth: 4, wash: 0.45, grain: 0.35, seed: seed + 5 });
      if (v === 2) { // silver-lilac crescent moon on forehead
        cut(g, path('M62.5 31 a6.5 6.5 0 1 0 4.5 11 a5 5 0 0 1 -4.5 -11 Z', 52, 30, 16, 13), '#e8dff4', { depth: 0, rim: 0 });
      }
      // Expressive feline face supporting all 5 moods (calm, happy, hyped, tired, sassy)
      const cx = 60, cy = 57;
      dot(g, cx - 22, cy + 9, 5.5, '#d97896', 0.35, 3.2);
      dot(g, cx + 22, cy + 9, 5.5, '#d97896', 0.35, 3.2);
      if (m === 'happy') {
        line(g, `M${cx - 21} ${cy + 1} Q${cx - 13} ${cy - 9} ${cx - 5} ${cy + 1}`, eyeL, 3.6);
        line(g, `M${cx + 5} ${cy + 1} Q${cx + 13} ${cy - 9} ${cx + 21} ${cy + 1}`, eyeR, 3.6);
        cut(g, path(`M${cx - 8} ${cy + 14} Q${cx} ${cy + 18} ${cx + 8} ${cy + 14} Q${cx + 6} ${cy + 23} ${cx} ${cy + 23} Q${cx - 6} ${cy + 23} ${cx - 8} ${cy + 14} Z`, cx - 8, cy + 14, 16, 9), '#c2546c', { depth: 0, rim: 0 });
      } else if (m === 'tired') {
        for (const [ex, col] of [[cx - 13, eyeL], [cx + 13, eyeR]]) {
          cut(g, oval(ex, cy + 1, 7.2, 5.5), col, { depth: 0, rim: 0, wash: 0.15 });
          cut(g, oval(ex, cy + 2, 2.2, 3.6), INK, { depth: 0, rim: 0 });
          cut(g, rect(ex - 8.5, cy - 6, 17, 6.8, 92, 0.2), fur, { depth: 0, rim: 0 });
          line(g, `M${ex - 8} ${cy + 0.8} H${ex + 8}`, RIM, 1.8, 0.7);
        }
        cut(g, oval(cx, cy + 17, 5, 5.6), '#8c3b50', { depth: 0, rim: 0 });
        cut(g, path(`M${cx + 28} ${cy - 18} Q${cx + 34} ${cy - 9} ${cx + 28} ${cy - 4} Q${cx + 22} ${cy - 9} ${cx + 28} ${cy - 18} Z`, cx + 22, cy - 18, 12, 14), '#74cae8', { depth: 1, wash: 0.3 });
      } else if (m === 'hyped') {
        // Huge dilated "zoomies" glowing eyes + playful fanged meow!
        halo(g, cx - 13, cy, 12, haloL, 0.5);
        halo(g, cx + 13, cy, 12, haloR, 0.5);
        for (const [ex, col] of [[cx - 13, eyeL], [cx + 13, eyeR]]) {
          cut(g, oval(ex, cy, 8.2, 8.2), col, { depth: 0, rim: 0, wash: 0.1 });
          dot(g, ex, cy, 5.2, INK);
          dot(g, ex - 2, cy - 2.4, 2, '#fffdf8');
          dot(g, ex + 2.2, cy + 2, 1, '#fffdf8');
        }
        cut(g, path(`M${cx - 9} ${cy + 13} Q${cx} ${cy + 16} ${cx + 9} ${cy + 13} Q${cx + 8} ${cy + 24} ${cx} ${cy + 24} Q${cx - 8} ${cy + 24} ${cx - 9} ${cy + 13} Z`, cx - 9, cy + 13, 18, 11), '#8c2f45', { depth: 0, rim: 0 });
        cut(g, path(`M${cx - 6} ${cy + 14} L${cx - 4} ${cy + 18.5} L${cx - 2} ${cy + 14.5} Z`, cx - 6, cy + 14, 4, 5), '#fffdf8', { depth: 0, rim: 0 });
        cut(g, path(`M${cx + 6} ${cy + 14} L${cx + 4} ${cy + 18.5} L${cx + 2} ${cy + 14.5} Z`, cx + 2, cy + 14, 4, 5), '#fffdf8', { depth: 0, rim: 0 });
      } else if (m === 'calm') {
        halo(g, cx - 13, cy, 10, haloL, 0.38);
        halo(g, cx + 13, cy, 10, haloR, 0.38);
        for (const [ex, col] of [[cx - 13, eyeL], [cx + 13, eyeR]]) {
          cut(g, oval(ex, cy, 7.6, 6.8), col, { depth: 0, rim: 0, wash: 0.12 });
          cut(g, oval(ex, cy, 2.2, 5.2), INK, { depth: 0, rim: 0 });
          dot(g, ex - 2.2, cy - 2, 1.5, '#fffdf8');
        }
        line(g, `M${cx - 7} ${cy + 15} q3.5 3.6 7 0 q3.5 3.6 7 0`, RIM, 2.2, 0.88);
      } else {
        // 'sassy' — arrogant half-lidded judgey cat eyes + smug :3 smirk
        halo(g, cx - 13, cy, 10, haloL, 0.42);
        halo(g, cx + 13, cy, 10, haloR, 0.42);
        for (const [ex, col] of [[cx - 13, eyeL], [cx + 13, eyeR]]) {
          cut(g, oval(ex, cy, 7.6, 6.2), col, { depth: 0, rim: 0, wash: 0.12 });
          cut(g, oval(ex + 1.4, cy + 0.5, 2.1, 4.8), INK, { depth: 0, rim: 0 });
          dot(g, ex - 1.5, cy - 1.2, 1.3, '#fffdf8');
          cut(g, rect(ex - 8.5, cy - 7, 17, 5.2, 93, 0.2), fur, { depth: 0, rim: 0 });
          line(g, `M${ex - 8} ${cy - 1.8} H${ex + 8}`, RIM, 1.6, 0.65);
        }
        line(g, `M${cx - 8} ${cy + 15} q4 4 8 0 q4 3.5 9 -2`, RIM, 2.4, 0.9);
      }
      // Cute pink nose & crisp cream whiskers
      cut(g, path(`M${cx - 3.5} ${cy + 8.5} H${cx + 3.5} L${cx} ${cy + 12.2} Z`, cx - 4, cy + 8, 8, 5), '#e48ba4', { depth: 0, rim: 0 });
      line(g, `M${cx - 24} ${cy + 8} L${cx - 42} ${cy + 4} M${cx - 24} ${cy + 13} L${cx - 43} ${cy + 14} M${cx + 24} ${cy + 8} L${cx + 42} ${cy + 4} M${cx + 24} ${cy + 13} L${cx + 43} ${cy + 14}`, RIM, 1.8, 0.65);
    } else if (id === 'ghost_bellboy') {
      // Headless Bellboy bust: wine-red brass uniform on left with mist rising from empty collar, holding his smiling capped head on a serving tray!
      const coat = ['#8c2e44', '#692c4e', '#7e2d3b'][v];
      const capCol = ['#752438', '#54213e', '#6b2232'][v];
      const trayCol = v === 1 ? PAL.brass : '#d6dfe8';
      const hair = ['#2f2948', '#5a587a', '#4c3846'][v];
      // Ghostly mist wisps curling out of his empty neck collar!
      cut(g, path('M26 78 Q22 58 34 55 Q30 42 39 39 Q45 50 48 62 Q46 74 44 79 Z', 22, 39, 27, 40), '#d8eee8', { depth: 2, wash: 0.45, rim: 0.5 });
      // Bellboy uniform torso on left-center
      cut(g, path('M10 86 Q36 74 62 86 L68 132 H4 Z', 4, 76, 64, 56), coat, { depth: 4, seed: seed + 1 });
      // Standing collar + hollow dark rim + brass epaulettes
      cut(g, round(23, 73, 26, 13, 4), v === 2 ? '#3e7a76' : mix(coat, INK, 0.2), { depth: 3 });
      cut(g, oval(36, 74.5, 11, 3.8), '#1c1b33', { depth: 0, rim: 0 });
      line(g, 'M24 79 H48', PAL.brass, 2.4);
      cut(g, round(8, 84, 15, 7, 3), PAL.brass, { depth: 2 });
      cut(g, round(49, 84, 15, 7, 3), PAL.brass, { depth: 2 });
      if (v === 1) line(g, 'M18 92 Q36 106 54 92', PAL.brass, 2.8);
      for (const by of [98, 111, 124]) { dot(g, 28, by, 2.8, PAL.brass); dot(g, 44, by, 2.8, PAL.brass); }
      // Serving arm + optional white napkin (v2) + gloved hand holding platter
      if (v === 2) cut(g, path('M54 96 H68 L70 124 L56 126 Z', 54, 96, 16, 30), '#f4ead8', { depth: 2, wash: 0.35 });
      cut(g, oval(75, 96, 10, 7.5), '#f4ead8', { depth: 3, wash: 0.25 });
      // Gleaming serving tray
      cut(g, oval(75, 88, 34, 9.5), trayCol, { depth: 4, seed: seed + 2 });
      line(g, 'M49 88 Q75 94 101 88', RIM, 2, 0.72);
      // His own sculpted smiling head sitting proudly on the tray!
      g.save();
      g.translate(75, 53);
      g.scale(0.74, 0.74);
      g.translate(-60, -54);
      cut(g, oval(34, 57, 5, 7), '#e8ede8', { depth: 2, wash: 0.4 });
      cut(g, oval(86, 57, 5, 7), '#e8ede8', { depth: 2, wash: 0.4 });
      cut(g, HEAD_SHAPE.oval(), '#e8ede8', { depth: 4, wash: 0.55, grain: 0.35, seed: seed + 3 });
      // Neat parted hair
      cut(g, path('M32 49 Q31 18 60 18 Q89 18 88 49 Q76 34 60 36 Q44 34 32 49 Z', 31, 18, 58, 31), hair, { depth: 2 });
      // Iconic tilted pillbox bellboy cap
      if (!bare) {
        cut(g, path('M38 25 L42 6 Q60 1 78 6 L82 25 Z', 38, 2, 44, 23), capCol, { depth: 3 });
        line(g, 'M39 22.5 H81', PAL.brass, 4);
        dot(g, 60, 14, v === 2 ? 4 : 3, PAL.brass);
      }
      drawGhostFace(g, m, { cx: 60, cy: 55, cheekCol: '#d9788e', lidCol: '#e8ede8' });
      if (v === 1) { // dapper thin mustache
        cut(g, path('M60 66 Q49 63 45 70 Q53 72 60 69 Q67 72 75 70 Q71 63 60 66 Z', 45, 63, 30, 9), hair, { depth: 1 });
      }
      g.restore();
    } else if (id === 'ghost_maid') {
      // Invisible Auntie Maid bust: floating lace maid cap, crisp empty head space with floating spectacles & brows, hollow collar & ruffled apron, broom/feather duster!
      const dress = ['#3a3c5c', '#4d3654', '#344f52'][v];
      const apron = ['#f4ece0', '#f2e6d4', '#eef2ec'][v];
      const ribbon = ['#6b4a70', '#8c3b54', '#4e786c'][v];
      // Floating diagonal feather duster (v1) or straw broom (v0, v2) on the right
      if (v === 1) {
        line(g, 'M86 130 L102 44', '#7a5146', 5.2);
        cut(g, oval(102, 36, 14, 17, 0.22), '#6fa8a2', { depth: 3, seed: seed + 1 });
        cut(g, oval(96, 30, 9, 11, -0.2), '#f4ead8', { depth: 2, wash: 0.3 });
        line(g, 'M93 48 l15 3', PAL.brass, 3);
      } else {
        line(g, 'M89 130 L103 24', '#7a5146', 5.2);
        // Broom head upright at top-right so silhouette reads clearly in 120x132 bust!
        cut(g, path('M92 38 L108 40 L114 14 Q103 9 93 13 Z', 92, 10, 22, 30), '#c99c58', { depth: 3, seed: seed + 1 });
        line(g, 'M93 34 L109 36', v === 2 ? '#b84558' : '#7a5146', 3.6);
        line(g, 'M96 31 L98 15 M102 32 L104 14 M107 33 L110 16', '#8c6230', 1.6, 0.65);
      }
      // Maid uniform shoulders & puff sleeves
      cut(g, path('M18 92 Q54 78 90 92 L96 132 H12 Z', 12, 82, 84, 50), dress, { depth: 4, seed: seed + 2 });
      // Open hollow collar cavity (proves she is invisible inside!)
      cut(g, oval(54, 87, 17, 7), '#181a30', { depth: 0, rim: 0 });
      cut(g, path('M32 88 Q42 102 54 94 Q66 102 76 88 L71 99 Q54 106 37 99 Z', 32, 88, 44, 18), apron, { depth: 2, wash: 0.35 });
      // Crisp ruffled white apron bib + straps + waist bow
      cut(g, path('M34 96 H74 L78 132 H30 Z', 30, 96, 48, 36), apron, { depth: 3, wash: 0.35, seed: seed + 3 });
      line(g, 'M36 96 V132 M72 96 V132', RIM, 2.2, 0.65);
      line(g, 'M30 116 H78', ribbon, 3.6);
      cut(g, path('M43 113 L54 119 L65 113 L63 125 L54 120 L45 125 Z', 43, 113, 22, 12), ribbon, { depth: 2 });
      if (v === 2) { // brass housekeeper key ring clipped to apron
        line(g, 'M72 121 a5 5 0 1 1 -.1 0 M74 126 v7', PAL.brass, 2.4);
      }
      // Floating lace cuff gripping the broom/duster handle
      cut(g, oval(92, 92, 9, 7, -0.35), apron, { depth: 3, wash: 0.3 });
      // Floating spectacles + mood-reactive brows & glinting eyes hovering in empty head space!
      const cx = 54, cy = 54;
      const brow = (d) => line(g, d, INK, 2.1, 0.9);
      if (m === 'tired') {
        brow(`M${cx - 21} ${cy - 12} L${cx - 7} ${cy - 15}`);
        brow(`M${cx + 7} ${cy - 15} L${cx + 21} ${cy - 12}`);
        line(g, `M${cx - 19} ${cy + 1} H${cx - 7} M${cx + 7} ${cy + 1} H${cx + 19}`, INK, 2.8);
        cut(g, path(`M${cx + 25} ${cy - 14} Q${cx + 31} ${cy - 5} ${cx + 25} ${cy} Q${cx + 19} ${cy - 5} ${cx + 25} ${cy - 14} Z`, cx + 19, cy - 14, 12, 14), '#74cae8', { depth: 1, wash: 0.3 });
      } else if (m === 'hyped') {
        brow(`M${cx - 22} ${cy - 16} L${cx - 6} ${cy - 9}`);
        brow(`M${cx + 22} ${cy - 16} L${cx + 6} ${cy - 9}`);
        dot(g, cx - 13, cy, 3.6, '#ffe699'); dot(g, cx + 13, cy, 3.6, '#ffe699');
        dot(g, cx - 13, cy, 1.8, INK); dot(g, cx + 13, cy, 1.8, INK);
      } else if (m === 'happy') {
        brow(`M${cx - 20} ${cy - 13} Q${cx - 13} ${cy - 18} ${cx - 6} ${cy - 13}`);
        brow(`M${cx + 6} ${cy - 13} Q${cx + 13} ${cy - 18} ${cx + 20} ${cy - 13}`);
        line(g, `M${cx - 19} ${cy + 2} Q${cx - 13} ${cy - 6} ${cx - 7} ${cy + 2}`, INK, 3);
        line(g, `M${cx + 7} ${cy + 2} Q${cx + 13} ${cy - 6} ${cx + 19} ${cy + 2}`, INK, 3);
      } else if (m === 'calm') {
        brow(`M${cx - 20} ${cy - 13} Q${cx - 13} ${cy - 16} ${cx - 6} ${cy - 13}`);
        brow(`M${cx + 6} ${cy - 13} Q${cx + 13} ${cy - 16} ${cx + 20} ${cy - 13}`);
        dot(g, cx - 13, cy, 2.8, '#ffe699'); dot(g, cx + 13, cy, 2.8, '#ffe699');
        dot(g, cx - 13, cy, 1.4, INK); dot(g, cx + 13, cy, 1.4, INK);
      } else {
        // 'sassy' — strict auntie raised eyebrow + glinting spectacles!
        brow(`M${cx - 21} ${cy - 15} Q${cx - 13} ${cy - 20} ${cx - 6} ${cy - 12}`);
        brow(`M${cx + 6} ${cy - 11} L${cx + 21} ${cy - 14}`);
        dot(g, cx - 12, cy, 3.1, '#ffe699'); dot(g, cx + 14, cy, 3.1, '#ffe699');
        dot(g, cx - 11.5, cy, 1.5, INK); dot(g, cx + 14.5, cy, 1.5, INK);
      }
      // Floating spectacles frame (v0 round brass, v1 half-moon pearl, v2 cat-eye brass)
      const frameCol = v === 1 ? '#e8e2d8' : PAL.brass;
      if (v === 1) {
        line(g, `M${cx - 22} ${cy - 1} H${cx - 4} Q${cx - 4} ${cy + 10} ${cx - 13} ${cy + 10} Q${cx - 22} ${cy + 10} ${cx - 22} ${cy - 1} Z`, frameCol, 2.6);
        line(g, `M${cx + 4} ${cy - 1} H${cx + 22} Q${cx + 22} ${cy + 10} ${cx + 13} ${cy + 10} Q${cx + 4} ${cy + 10} ${cx + 4} ${cy - 1} Z`, frameCol, 2.6);
        line(g, `M${cx - 4} ${cy} H${cx + 4}`, frameCol, 2.4);
      } else if (v === 2) {
        line(g, `M${cx - 24} ${cy - 5} L${cx - 5} ${cy - 1} Q${cx - 6} ${cy + 10} ${cx - 14} ${cy + 9} Q${cx - 22} ${cy + 8} ${cx - 24} ${cy - 5} Z`, frameCol, 2.6);
        line(g, `M${cx + 24} ${cy - 5} L${cx + 5} ${cy - 1} Q${cx + 6} ${cy + 10} ${cx + 14} ${cy + 9} Q${cx + 22} ${cy + 8} ${cx + 24} ${cy - 5} Z`, frameCol, 2.6);
        line(g, `M${cx - 5} ${cy} H${cx + 5}`, frameCol, 2.4);
      } else {
        line(g, `M${cx - 22} ${cy} a9 9 0 1 1 18 0 a9 9 0 1 1 -18 0 M${cx + 4} ${cy} a9 9 0 1 1 18 0 a9 9 0 1 1 -18 0 M${cx - 4} ${cy} h8`, frameCol, 2.6);
      }
      // Subtle lens glint lines
      line(g, `M${cx - 17} ${cy - 4} l3 3 M${cx + 9} ${cy - 4} l3 3`, RIM, 1.4, 0.7);
      // Floating frilly Victorian maid cap hovering cleanly above!
      if (!bare) {
        cut(g, path('M22 27 Q26 8 40 16 Q54 3 68 16 Q82 8 86 27 Q54 20 22 27 Z', 22, 4, 64, 24), apron, { depth: 4, wash: 0.35, seed: seed + 4 });
        line(g, 'M27 25 Q54 19 81 25', ribbon, 3.2);
        cut(g, path('M46 19 L54 23 L62 19 L61 27 L54 24 L47 27 Z', 46, 19, 16, 8), ribbon, { depth: 2 });
      }
    } else {
      // Trainee Bedsheet Ghost bust: chunky cozy sheet silhouette + oversized hilarious face + patch!
      const sheet = [PAL.ghost, '#e8e4f6', '#e2f4ec'][v];
      cut(g, path('M26 62 Q26 16 60 16 Q94 16 94 62 Q96 98 104 132 H16 Q24 98 26 62 Z', 16, 16, 88, 116), sheet, { depth: 4, wash: 0.65, grain: 0.4, seed });
      if (v === 1 && !bare) {
        cut(g, path('M34 32 Q48 6 86 16 Q95 26 88 38 Q62 28 34 32 Z', 34, 8, 60, 30), '#7a5aa8', { depth: 3 });
        cut(g, oval(92, 34, 7, 7), '#f4ead8', { depth: 2 });
      } else if (v === 2 && !bare) {
        cut(g, path('M44 14 L60 22 L76 14 L74 28 L60 23 L46 28 Z', 44, 14, 32, 14), '#c2546c', { depth: 2 });
        dot(g, 60, 22, 3.2, PAL.brass);
      }
      // Cute stitched patch on chest
      cut(g, rect(70, 96, 16, 16, seed + 5), ['#d9b98a', '#8ab8b0', '#d88ca4'][v], { depth: 1 });
      line(g, 'M68 101 h4 M84 108 h4 M76 94 v4 M79 110 v4', INK, 1.4, 0.6);
      drawGhostFace(g, m, { cx: 60, cy: 56, cheekCol: '#e08a9c', lidCol: sheet });
    }
  });
}

const urlCache = new Map();
export function guestPortraitUrl(id, variant = 0, mood = 'calm') {
  const key = `g-${id}-${variant}-${mood}`;
  if (!urlCache.has(key)) urlCache.set(key, guestPortrait(id, variant, mood).canvas.toDataURL());
  return urlCache.get(key);
}
export function ghostPortraitUrl(id, variant = 0, mood = 'sassy') {
  const key = `h-${id}-${variant}-${mood}`;
  if (!urlCache.has(key)) urlCache.set(key, ghostPortrait(id, variant, mood).canvas.toDataURL());
  return urlCache.get(key);
}

// Phase A: Paper-Cut Silhouette ('???') Portrait for locked Guestbook / Ghost Codex entries.
// Reuses the exact baked character outline so every hat, horn, wind-up key, and prop reads cleanly as a mystery cutout.
function silhouetteFrom(baked, key) {
  return bake(key, PORTRAIT_SIZE.w, PORTRAIT_SIZE.h, (g) => {
    const src = baked.canvas;
    // Soft shadow-box drop behind the paper cutout
    g.save();
    g.translate(2, 4);
    g.globalAlpha = 0.28;
    g.drawImage(src, 0, 0, PORTRAIT_SIZE.w, PORTRAIT_SIZE.h);
    g.restore();

    // Exact silhouette mask filled with deep watercolor indigo gradient
    g.save();
    g.drawImage(src, 0, 0, PORTRAIT_SIZE.w, PORTRAIT_SIZE.h);
    g.globalCompositeOperation = 'source-in';
    const gr = g.createLinearGradient(0, 0, 0, PORTRAIT_SIZE.h);
    gr.addColorStop(0, '#2a284c');
    gr.addColorStop(0.55, '#1d1c38');
    gr.addColorStop(1, '#14152b');
    g.fillStyle = gr;
    g.fillRect(0, 0, PORTRAIT_SIZE.w, PORTRAIT_SIZE.h);

    // Faint warm paper edge rim at top-left so silhouette feels like cut cardstock
    g.globalCompositeOperation = 'source-atop';
    const rim = g.createLinearGradient(0, 0, PORTRAIT_SIZE.w * 0.7, PORTRAIT_SIZE.h * 0.6);
    rim.addColorStop(0, 'rgba(255,248,238,0.18)');
    rim.addColorStop(0.45, 'rgba(255,248,238,0.03)');
    rim.addColorStop(1, 'rgba(22,27,51,0.22)');
    g.fillStyle = rim;
    g.fillRect(0, 0, PORTRAIT_SIZE.w, PORTRAIT_SIZE.h);
    g.restore();
  });
}

export function guestSilhouetteUrl(id, variant = 0) {
  const v = normVar(variant, GUEST_VARIANTS);
  const key = `gsil-${id}-${v}`;
  if (!urlCache.has(key)) urlCache.set(key, silhouetteFrom(guestPortrait(id, v, 'calm'), `portrait-sil-g-${id}-${v}`).canvas.toDataURL());
  return urlCache.get(key);
}

export function ghostSilhouetteUrl(id, variant = 0) {
  const v = normVar(variant, GHOST_VARIANTS);
  const key = `hsil-${id}-${v}`;
  if (!urlCache.has(key)) urlCache.set(key, silhouetteFrom(ghostPortrait(id, v, 'sassy'), `portrait-sil-h-${id}-${v}`).canvas.toDataURL());
  return urlCache.get(key);
}
