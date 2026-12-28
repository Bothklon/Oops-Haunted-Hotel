// Scene 8 & Global UI — Watercolor Shadow-Box Paper-Cut Devil Creditor
// Matches the exact hand-cut paper, warm rim (#fff8ee), grainy watercolor wash, and Nosy-Landlord
// bust proportions of manager.js and counter-portraits.js (zero flat vector look, zero runtime filters).
import { INK, RIM, bake, cut, line, dot, halo, rect, round, oval, path, mix } from './paint.js';
import { PAL } from './pieces.js';

export const DEVIL_PORTRAIT_SIZE = Object.freeze({ w: 120, h: 132 });
export const DEVIL_PARLOR_SIZE = Object.freeze({ w: 360, h: 240 });

// ---------------- 120x132 Watercolor Paper-Cut Devil Bust ----------------
// staff = null draws the creditor. staff = { v, m } draws him as a hired ghost: suit colour v, mood m, hotel badge.
export function drawDevilBust(g, staff = null) {
  const mood = staff?.m ?? 'sassy';
  // Warm, bright storybook watercolor-paper coral-rose (matches the rest of the paper-cut cast)
  const skin = '#dc7c7c';
  const skinDeep = '#c26068';
  const skinShade = mix(skin, '#7b3848', 0.24);
  const [suit, suitDark, vest] = [
    ['#362a4d', '#241c38', '#a33852'],
    ['#2c4259', '#1d2d40', '#bd863c'],
    ['#2b4d47', '#1c3531', '#845491'],
  ][staff?.v ?? 0];
  const horn = '#f4e6ca';
  const hornDeep = '#d7bc92';

  // Soft warm paper glow behind the Devil Creditor
  halo(g, 60, 62, 52, '255,210,152', 0.24);

  // Curved ivory paper-cut horns tucked behind the upper head
  cut(g, path('M37 37 Q22 25 26 9 Q36 20 46 27 Z', 22, 9, 25, 29), horn, { depth: 3, to: hornDeep, seed: 901 });
  cut(g, path('M83 37 Q98 25 94 9 Q84 20 74 27 Z', 74, 9, 25, 29), horn, { depth: 3, to: hornDeep, seed: 902 });
  line(g, 'M30 16 Q31 23 39 29', '#b89668', 1.2, 0.45);
  line(g, 'M90 16 Q89 23 81 29', '#b89668', 1.2, 0.45);

  // Tailored Victorian Hell-Landlord Suit (clean paper-cut layers matching counter-portraits.js)
  cut(g, path('M36 93 C22 97 15 111 13 132 H31 L37 107 Z', 13, 93, 24, 39), suitDark, { depth: 3, seed: 903 });
  cut(g, path('M84 93 C98 97 105 111 107 132 H89 L83 107 Z', 83, 93, 24, 39), suitDark, { depth: 3, seed: 904 });
  cut(g, path('M36 92 Q60 84 84 92 L90 132 H30 Z', 30, 86, 60, 46), suit, { depth: 4, to: suitDark, seed: 905 });
  // High velvet collar behind neck
  cut(g, path('M39 87 L47 78 L60 88 L73 78 L81 87 L76 99 H44 Z', 39, 78, 42, 21), vest, { depth: 2.5, to: '#75253c', seed: 906 });

  // Neck + soft chin shade
  cut(g, round(51.5, 79, 17, 17, 6), skin, { depth: 2, wash: 0.4, grain: 0.28, seed: 907 });
  cut(g, path('M51.5 81 Q60 89 68.5 81 L68.5 86 Q60 91 51.5 86 Z', 51, 81, 18, 10), skinShade, { depth: 0, rim: 0, wash: 0.24 });

  // Crisp cream shirt V + silk cravat (tinted to suit variant) + golden tie pin + matching lapels
  const lapel = mix(suit, RIM, 0.12);
  const vestDeep = mix(vest, INK, 0.28);
  cut(g, path('M48 91 L60 120 L72 91 Z', 48, 91, 24, 29), '#f6ecda', { depth: 1, wash: 0.35 });
  cut(g, path('M56 96 L64 96 L67 123 L60 129 L53 123 Z', 53, 96, 14, 33), vest, { depth: 2, to: vestDeep, seed: 908 });
  cut(g, oval(60, 97, 5.2, 4.0), mix(vest, RIM, 0.14), { depth: 1.5 });
  dot(g, 60, 107, 2.5, '#f4c752');
  dot(g, 59.3, 106.2, 0.9, '#fff9df');
  // Suit lapels matching current suit variant with subtle gold trim
  cut(g, path('M43 92 L56 118 L48 121 L38 96 Z', 38, 92, 18, 29), lapel, { depth: 2.5, to: suitDark });
  cut(g, path('M77 92 L64 118 L72 121 L82 96 Z', 64, 92, 18, 29), lapel, { depth: 2.5, to: suitDark });
  line(g, 'M44 93 L55 116 M76 93 L65 116', PAL.brass, 1.15, 0.78);
  // Brass-rimmed Haunted Hotel staff nameplate when hired, else gold pocket square
  if (staff) {
    cut(g, round(68.5, 102.5, 22, 15.5, 3.5), PAL.brass, { depth: 2.2, to: '#9b6c26' });
    cut(g, round(70.2, 104.2, 18.6, 12.1, 2.2), '#faf1df', { depth: 0, rim: 0.5, wash: 0.25 });
    // Miniature brass hotel bell emblem + crisp nameplate lines
    cut(g, path('M72.6 112.4 Q73 107.2 76.4 107.2 Q79.8 107.2 80.2 112.4 Z', 72.5, 107, 8, 5.5), PAL.brass, { depth: 0.8 });
    dot(g, 76.4, 113.5, 1.0, INK);
    line(g, 'M82 108.5 H86.8 M82 111.5 H85.8', INK, 1.25, 0.82);
    dot(g, 71.8, 105.8, 0.9, '#fff9e6', 0.9);
  } else cut(g, path('M70 111 L79 107 L78 113 Z', 70, 107, 9, 6), '#f4c752', { depth: 1 });

  // Pointed paper-cut devil ears
  cut(g, path('M36 53 L23 47 L29 63 Q34 65 37 61 Z', 23, 47, 14, 18), skin, { depth: 2, to: skinDeep, seed: 909 });
  cut(g, path('M84 53 L97 47 L91 63 Q86 65 83 61 Z', 83, 47, 14, 18), skin, { depth: 2, to: skinDeep, seed: 910 });

  // Storybook paper-cut head silhouette (cohesive with counter-portraits.js)
  const head = path('M34 47 Q34 21 60 21 Q86 21 86 47 L84.5 63 Q80 86 60 88 Q40 86 35.5 63 Z', 34, 21, 52, 67);
  cut(g, head, skin, { depth: 4, to: skinDeep, wash: 0.45, grain: 0.36, seed: 911 });

  // Slick dark-ink Victorian widow's peak hair (flat paper-cut layer)
  cut(g, path('M33 50 Q32 16 60 15 Q88 16 87 50 L82 37 Q71 26 60 39 Q49 26 38 37 Z', 32, 15, 56, 35), '#2e2445', { depth: 3, to: '#1e1633', seed: 912 });
  line(g, 'M43 24 Q52 21 59 26', '#56457a', 1.5, 0.45);

  // Rosy watercolor cheeks & gentle paper-cut nose
  dot(g, 41, 65.5, 5.8, '#f09494', 0.42, 3.4);
  dot(g, 79, 65.5, 5.8, '#f09494', 0.42, 3.4);
  cut(g, path('M60 56 L62.8 63 Q60 64.8 57.2 63 Z', 57, 56, 6, 9.5), skinShade, { depth: 0, rim: 0, wash: 0.3 });

  // Building-matched storybook eyes (compact warm-cream sclera + dark ink pupil + warm catchlight dot)
  for (const [ex, dir] of [[47, -1], [73, 1]]) {
    if (mood === 'happy') {
      line(g, `M${ex - 6.2} 57 Q${ex} 50 ${ex + 6.2} 57`, INK, 2.7);
      continue;
    }
    if (mood === 'tired') {
      cut(g, oval(ex, 56, 4.6, 4.4), '#fff8ee', { depth: 0, rim: 0, wash: 0.1 });
      dot(g, ex, 56.4, 2.7, INK);
      dot(g, ex - 0.9, 55.4, 1.0, RIM);
      cut(g, rect(ex - 5.8, 50.5, 11.6, 5.4, 914, 0.15), skin, { depth: 0, rim: 0, wash: 0.15 });
      line(g, `M${ex - 5.5} 55.9 H${ex + 5.5}`, INK, 2.0);
      line(g, `M${ex - 4.5} 62 Q${ex} 64 ${ex + 4.5} 62`, skinShade, 1.5, 0.7);
      continue;
    }
    if (mood === 'hyped') {
      cut(g, oval(ex, 55.5, 5.8, 6.0), '#fff8ee', { depth: 0, rim: 0, wash: 0.12 });
      dot(g, ex, 55.8, 2.8, INK);
      dot(g, ex - 1.0, 54.7, 1.1, RIM);
      continue;
    }
    if (mood === 'calm') {
      cut(g, oval(ex, 55.5, 4.8, 4.8), '#fff8ee', { depth: 0, rim: 0, wash: 0.1 });
      dot(g, ex, 55.6, 3.0, INK);
      dot(g, ex - 1.0, 54.4, 1.15, RIM);
      continue;
    }
    // Default 'sassy' — warm-cream sclera + sly glancing ink pupil + warm catchlight + angled paper lid
    cut(g, oval(ex, 55.8, 4.9, 4.7), '#fff8ee', { depth: 0, rim: 0, wash: 0.1 });
    dot(g, ex + 0.8, 56.1, 3.0, INK);
    dot(g, ex - 0.2, 55.0, 1.1, RIM);
    cut(g, path(`M${ex - 6} ${50.2 - dir * 1.0} H${ex + 6} L${ex + 6} ${54.5 + dir * 0.8} L${ex - 6} ${54.5 - dir * 0.8} Z`, ex - 6, 49, 12, 7), skin, { depth: 0, rim: 0, wash: 0.15 });
    line(g, `M${ex - 5.8} ${54.5 - dir * 0.8} L${ex + 5.8} ${54.5 + dir * 0.8}`, INK, 1.9, 0.94);
  }

  // Clean slim hand-drawn storybook brows
  const brow = (d) => line(g, d, INK, 2.2, 0.92);
  if (mood === 'tired') { brow('M40 48.5 Q47 45 54 46.5'); brow('M66 46.5 Q73 45 80 48.5'); }
  else if (mood === 'happy') { brow('M40 45 Q47 41 54 44.5'); brow('M66 44.5 Q73 41 80 45'); }
  else if (mood === 'hyped') { brow('M39 43 L54 48.5'); brow('M81 43 L66 48.5'); }
  else if (mood === 'calm') { brow('M40 46 Q47 43.5 54 45.5'); brow('M66 45.5 Q73 43.5 80 46'); }
  else {
    brow('M39.5 46.5 Q47 47.5 54.5 50');
    brow('M65.5 49 Q73 43 81 44.5');
  }
  if (mood === 'tired') cut(g, path('M91 38 Q97 47 91 52 Q85 47 91 38 Z', 85, 38, 12, 14), '#74cae8', { depth: 1, wash: 0.3 });

  // Expressive mouth per mood (all keep his signature peeking ivory fang)
  if (mood === 'tired') {
    line(g, 'M51 74.5 Q60 72.2 69.5 74.5', INK, 2.0, 0.9);
    cut(g, path('M65.5 73.5 L67.2 76.8 L68.8 73.6 Z', 65, 73, 4, 4), '#fffdf8', { depth: 0, rim: 0 });
  } else if (mood === 'happy') {
    cut(g, path('M47.5 71 Q60 79.5 72.5 71 Q68 80 60 80 Q52 80 47.5 71 Z', 47, 71, 26, 10), '#5c1d2e', { depth: 0, rim: 0 });
    line(g, 'M47 71 Q60 79.5 73 71', INK, 2.1, 0.92);
    cut(g, path('M66.5 73 L68.6 77.2 L70.6 72.2 Z', 66, 72, 4.6, 5.4), '#fffdf8', { depth: 0, rim: 0 });
  } else if (mood === 'hyped') {
    cut(g, path('M48 70.5 Q60 74 73.5 68.5 Q71 80.5 59.5 80.5 Q50 80.5 48 70.5 Z', 48, 68.5, 26, 12.5), '#5c1d2e', { depth: 0, rim: 0 });
    line(g, 'M47.5 70.5 Q60 74.5 74 68', INK, 2.1, 0.92);
    cut(g, path('M67 71.2 L69.5 76.2 L71.6 70.2 Z', 67, 70, 4.8, 6.2), '#fffdf8', { depth: 0, rim: 0 });
  } else {
    // Cheeky lopsided smirk ('sassy' / 'calm') + single tiny peeking ivory fang
    cut(g, path('M49 73.5 Q61 76.5 74.5 68.5 Q70.5 78 58.5 78 Q51.5 78 49 73.5 Z', 49, 68.5, 26, 10), '#5c1d2e', { depth: 0, rim: 0 });
    line(g, 'M48.5 73.5 Q61 77 75 68', INK, 2.0, 0.92);
    cut(g, path('M68 71.2 L70.4 75.6 L72.4 70.2 Z', 68, 70, 4.5, 5.8), '#fffdf8', { depth: 0, rim: 0 });
  }

  // Neat little paper-cut chin goatee
  cut(g, path('M56 84.5 Q60 86 64 84.5 L60 91.5 Z', 56, 84.5, 8, 7), '#2e2445', { depth: 1, to: '#1e1633' });
}

export function devilPortrait() {
  return bake('devil-bust-wc', DEVIL_PORTRAIT_SIZE.w, DEVIL_PORTRAIT_SIZE.h, drawDevilBust);
}

let cachedDevilBustUrl = null;
export function devilPortraitUrl() {
  if (!cachedDevilBustUrl) cachedDevilBustUrl = devilPortrait().canvas.toDataURL();
  return cachedDevilBustUrl;
}

// ---------------- 360x240 Scene 8: Watercolor Shadow-Box Devil Parlor ----------------
function drawDevilParlorBg(g) {
  const { w, h } = DEVIL_PARLOR_SIZE;

  // 1. Deep wine-plum Victorian parlor wallpaper with soft watercolor stripes
  cut(g, rect(0, 0, w, h, 921, 0.2), '#3b1e38', { depth: 0, rim: 0, to: '#1b1128' });
  for (let x = 16; x < w - 12; x += 24) {
    line(g, `M${x} 16 V206`, '#56294b', 7, 0.22);
    line(g, `M${x + 12} 16 V206`, PAL.brass, 0.7, 0.16);
  }
  // Lower wainscot paneling
  cut(g, rect(0, 160, w, 48, 922, 0.25), '#2b152b', { depth: 2, to: '#190d1f' });
  line(g, `M0 160 H${w}`, PAL.brass, 1.3, 0.55);

  // 2. Warm infernal-amber hearth backlight behind the central parlor arch
  halo(g, w / 2, 122, 138, '255,184,116', 0.36);

  // 3. Cathedral Timber Ceiling Arch + Corner Cobweb Filigree (matches Scenes 1-6)
  cut(g, rect(-4, -2, w + 8, 15, 923, 0.3), '#381e30', { depth: 4, to: '#211120' });
  cut(g, path('M-4 12 H364 V46 Q332 22 282 18 H78 Q28 22 -4 46 Z', -4, 12, w + 8, 36), '#4c2838', { depth: 5, to: '#2f1727', seed: 924 });
  line(g, 'M0 43 Q30 20 78 16 H282 Q330 20 360 43', PAL.brass, 1.3, 0.68);
  line(g, 'M14 15 L36 15 M14 15 L32 32 M14 15 L20 38 M18 25 Q25 24 28 15', RIM, 0.85, 0.18);
  line(g, 'M346 15 L324 15 M346 15 L328 32 M346 15 L340 38 M342 25 Q335 24 332 15', RIM, 0.85, 0.18);

  // 4. Twin Gothic Arched Wall Sconces with warm candle glow flanking the Devil (x=66, x=294)
  for (const sx of [66, 294]) {
    halo(g, sx, 102, 46, '255,198,118', 0.44);
    cut(g, round(sx - 8, 108, 16, 32, 5), '#492534', { depth: 3, to: '#2b1420', seed: 930 + sx });
    line(g, `M${sx - 5} 112 H${sx + 5} M${sx - 5} 136 H${sx + 5}`, PAL.brass, 1.0, 0.55);
    cut(g, rect(sx - 2, 108, 4, 18, sx), PAL.brass, { depth: 1.5 });
    cut(g, oval(sx, 108, 7.5, 2.8), PAL.brass, { depth: 1 });
    // Taper candle + golden flame
    cut(g, rect(sx - 2.6, 94, 5.2, 14, sx + 1), '#f6ead4', { depth: 1 });
    cut(g, path(`M${sx} 84 Q${sx + 4.5} 90 ${sx} 94 Q${sx - 4.5} 90 ${sx} 84 Z`, sx - 4.5, 84, 9, 10), '#f7c54e', { depth: 0, rim: 0 });
    dot(g, sx, 90.5, 2.2, '#fff9df', 0.95);
  }

  // 5. Lush Draped Crimson Velvet Curtains framing left & right edges with gold tie-backs
  for (const [cx, k] of [[0, 1], [w, -1]]) {
    const xMin = Math.min(cx, cx + 44 * k);
    cut(g, path(`M${cx} 14 H${cx + 44 * k} Q${cx + 38 * k} 94 ${cx + 24 * k} 152 Q${cx + 34 * k} 184 ${cx + 26 * k} 206 H${cx} Z`, xMin, 14, 44, 192), '#78223a', { depth: 5, to: '#421122', seed: 935 + cx });
    line(g, `M${cx + 14 * k} 20 Q${cx + 16 * k} 100 ${cx + 11 * k} 200`, '#a23452', 2.6, 0.30);
    line(g, `M${cx + 26 * k} 20 Q${cx + 25 * k} 96 ${cx + 18 * k} 148`, '#2e0b18', 1.8, 0.35);
    line(g, `M${cx} 153 Q${cx + 14 * k} 157 ${cx + 25 * k} 150`, PAL.brass, 2.2, 0.9);
    dot(g, cx + 24 * k, 151, 2.8, '#f4c752');
  }

  // 6. Central Arched Brass Parlor Alcove framing the Devil Creditor (x=102..258, y=30..204)
  cut(g, oval(180, 22, 16, 6.5), PAL.brass, { depth: 2.5, to: '#9b6924' });
  dot(g, 180, 21, 2.4, '#fff4cf', 0.92);
  cut(g, path('M96 206 V98 Q96 26 180 26 Q264 26 264 98 V206 Z', 96, 26, 168, 180), PAL.trim, { depth: 6, to: '#c7a97c', seed: 940 });
  line(g, 'M100 204 V98 Q100 30 180 30 Q260 30 260 98 V204', PAL.brass, 2.0, 0.85);
  // Inner warm-ember gothic recess behind the Devil
  cut(g, path('M106 204 V99 Q106 36 180 36 Q254 36 254 99 V204 Z', 106, 36, 148, 168), '#4c223c', { depth: 0, rim: 0, to: '#24132b', wash: 0.65, seed: 941 });
  halo(g, 180, 126, 76, '255,196,128', 0.32);
  // Subtle cathedral lancet lines inside alcove
  line(g, 'M144 46 V200 M216 46 V200', PAL.brass, 1.0, 0.22);

  // 7. Mahogany Contract Desk in foreground (y=200..240) with soul scrolls & wax seal
  cut(g, rect(-4, 206, w + 8, 36, 945, 0.3), '#4e2732', { depth: 5, to: '#29121d' });
  cut(g, rect(-4, 200, w + 8, 8, 946, 0.3), '#8a4f44', { depth: 3.5, to: '#5e332e' });
  line(g, `M0 202 H${w}`, RIM, 1.2, 0.65);
  line(g, `M14 217 H${w - 14}`, PAL.brass, 1.0, 0.42);
  // Left desk prop: rolled crimson-ribboned contracts + golden quill
  cut(g, round(36, 191, 30, 9, 3), '#f2e4c9', { depth: 1.5, to: '#d7c39f' });
  cut(g, rect(48, 191, 5, 9, 947), '#9b2c46', { depth: 0, rim: 0 });
  line(g, 'M72 199 Q80 183 89 175', '#f6edd9', 2.2, 0.92);
  // Right desk prop: crimson wax seal stamp + tiny glowing amber inkpot
  cut(g, oval(286, 199, 8, 3.4), '#9b2c46', { depth: 1.2 });
  cut(g, rect(284, 189, 4, 10, 948), PAL.brass, { depth: 1 });
  dot(g, 286, 188, 2.8, '#4e2732');
  cut(g, round(306, 189, 14, 11, 3), '#302242', { depth: 1.5 });
  cut(g, rect(309, 186, 8, 3.5, 949), PAL.brass, { depth: 1 });

  // 8. Foreground Shadow-Box Side Pillars & Bottom Lip
  for (const px of [-2, w - 12]) {
    cut(g, rect(px, 0, 14, h, 950 + px, 0.35), '#261836', { depth: 5, rim: 0.45 });
  }
  cut(g, rect(-4, h - 8, w + 8, 10, 951, 0.25), '#26162e', { depth: 3 });
  line(g, `M12 ${h - 8} H${w - 12}`, RIM, 0.9, 0.45);
}

export function devilParlorBackdrop() {
  return bake('devil-parlor-bg', DEVIL_PARLOR_SIZE.w, DEVIL_PARLOR_SIZE.h, drawDevilParlorBg);
}

let cachedParlorUrl = null;
export function devilParlorUrl() {
  if (!cachedParlorUrl) cachedParlorUrl = devilParlorBackdrop().canvas.toDataURL();
  return cachedParlorUrl;
}
