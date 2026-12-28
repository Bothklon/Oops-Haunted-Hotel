// Phase B — Customizable Player Manager Avatar (Paper-Doll Watercolor Shadow-Box).
// Renders BOTH the 120x132 expressive bust (Creator / Contract / HUD) and the 34x34 in-building
// Paper-Doll body + head (with 4 live hotel actions: idle, counter, inspect, ghost) from one compact spec.
import { INK, RIM, bake, cut, line, dot, halo, rect, round, oval, path, mix } from './paint.js';
import { PAL } from './pieces.js';

export const MANAGER_PORTRAIT_SIZE = { w: 120, h: 132 };
export const MANAGER_SPRITE_SIZE = { w: 34, h: 34 };
export const CREATOR_BG_SIZE = Object.freeze({ w: 360, h: 224 });
export const MANAGER_ACTIONS = Object.freeze(['idle', 'counter', 'inspect', 'ghost']);
export const MANAGER_MOODS = Object.freeze(['calm', 'happy', 'shock']);

export const MANAGER_OPTIONS = Object.freeze({
  gender: [
    { id: 'm', label: 'ชาย' },
    { id: 'f', label: 'หญิง' },
  ],
  skin: [
    { id: 'ivory', label: 'ผิวขาวอมชมพู', color: '#f7d9be' },
    { id: 'warm', label: 'ผิวครีมอุ่น', color: '#f2cfae' },
    { id: 'honey', label: 'ผิวน้ำผึ้ง', color: '#e4b991' },
    { id: 'caramel', label: 'ผิวแทนคาราเมล', color: '#d49d72' },
    { id: 'cocoa', label: 'ผิวเข้มอบอุ่น', color: '#b37b56' },
  ],
  hair: [
    { id: 'side', label: 'แสกข้าง' },
    { id: 'spiky', label: 'ผมตั้งเท่' },
    { id: 'bob', label: 'บ๊อบสั้น' },
    { id: 'wavy', label: 'ลอนยาว' },
    { id: 'bun', label: 'มวยผม' },
    { id: 'curly', label: 'หยิกฟู' },
  ],
  hairColor: [
    { id: 'ink', label: 'ดำหมึก', color: '#2d2642' },
    { id: 'chestnut', label: 'น้ำตาลอุ่น', color: '#5c3a32' },
    { id: 'amber', label: 'ทองหม่น', color: '#c49854' },
    { id: 'burgundy', label: 'แดงไวน์', color: '#8b3450' },
    { id: 'silver', label: 'เงินหมอก', color: '#b9b4c8' },
    { id: 'pine', label: 'เขียวสน', color: '#395e5c' },
  ],
  outfit: [
    { id: 'suit', label: 'สูทผู้จัดการ' },
    { id: 'vest', label: 'เสื้อกั๊กทอง' },
    { id: 'cardigan', label: 'คาร์ดิแกน' },
    { id: 'bellhop', label: 'สูทนายท่า' },
  ],
  outfitColor: [
    { id: 'plum', label: 'แดงกำมะหยี่', color: '#7d2f48' },
    { id: 'navy', label: 'กรมท่าหรู', color: '#2f3a5c' },
    { id: 'emerald', label: 'เขียวมรกต', color: '#376b64' },
    { id: 'walnut', label: 'น้ำตาลคลาสสิก', color: '#6e4c41' },
    { id: 'violet', label: 'ม่วงราตรี', color: '#523e73' },
  ],
  accessory: [
    { id: 'none', label: 'ไม่มี' },
    { id: 'glasses', label: 'แว่นกลม' },
    { id: 'monocle', label: 'แว่นตาเดียว' },
    { id: 'beret', label: 'หมวกเบเร่ต์' },
    { id: 'bellpin', label: 'เข็มกลัดกระดิ่ง' },
  ],
});

export const DEFAULT_MANAGER = Object.freeze({
  name: 'ผู้จัดการ',
  gender: 'm',
  skin: 'warm',
  hair: 'side',
  hairColor: 'ink',
  outfit: 'suit',
  outfitColor: 'plum',
  accessory: 'bellpin',
});

const pickId = (list, value, fallback) => {
  if (typeof value === 'string' && list.some((x) => x.id === value)) return value;
  return fallback;
};

const pickColor = (list, id) => (list.find((x) => x.id === id) ?? list[0]).color;

export function normalizeManagerSpec(raw = {}) {
  const s = raw && typeof raw === 'object' ? raw : {};
  const gender = pickId(MANAGER_OPTIONS.gender, s.gender, DEFAULT_MANAGER.gender);
  return {
    name: typeof s.name === 'string' && s.name.trim() ? s.name.trim().slice(0, 18) : DEFAULT_MANAGER.name,
    gender,
    skin: pickId(MANAGER_OPTIONS.skin, s.skin, DEFAULT_MANAGER.skin),
    hair: pickId(MANAGER_OPTIONS.hair, s.hair, gender === 'f' ? 'bob' : DEFAULT_MANAGER.hair),
    hairColor: pickId(MANAGER_OPTIONS.hairColor, s.hairColor, DEFAULT_MANAGER.hairColor),
    outfit: pickId(MANAGER_OPTIONS.outfit, s.outfit, DEFAULT_MANAGER.outfit),
    outfitColor: pickId(MANAGER_OPTIONS.outfitColor, s.outfitColor, DEFAULT_MANAGER.outfitColor),
    accessory: pickId(MANAGER_OPTIONS.accessory, s.accessory, DEFAULT_MANAGER.accessory),
  };
}

export function managerSpecKey(spec) {
  const s = normalizeManagerSpec(spec);
  return `${s.gender}-${s.skin}-${s.hair}-${s.hairColor}-${s.outfit}-${s.outfitColor}-${s.accessory}`;
}

function resolvePalette(spec) {
  const s = normalizeManagerSpec(spec);
  return {
    ...s,
    skinHex: pickColor(MANAGER_OPTIONS.skin, s.skin),
    hairHex: pickColor(MANAGER_OPTIONS.hairColor, s.hairColor),
    coatHex: pickColor(MANAGER_OPTIONS.outfitColor, s.outfitColor),
  };
}

// ---------------- 120x132 Expressive Manager Bust (Creator / Contract / HUD) ----------------
function drawManagerBackHair(g, k, seed) {
  if (k.hair === 'bob') {
    cut(g, path('M29 44 Q20 76 34 89 L86 89 Q100 76 91 44 L85 27 Q60 6 35 27 Z', 22, 12, 76, 78), k.hairHex, { depth: 3, seed });
  } else if (k.hair === 'wavy') {
    cut(g, path('M27 42 Q14 58 21 74 Q14 90 28 108 L92 108 Q106 90 99 74 Q106 58 93 42 L85 25 Q60 4 35 25 Z', 15, 10, 90, 98), k.hairHex, { depth: 3, seed });
  } else if (k.hair === 'bun') {
    cut(g, oval(60, 14, 16, 11.5), k.hairHex, { depth: 3, seed });
    line(g, 'M44 16 Q60 11 76 16', PAL.brass, 2.2);
  } else if (k.hair === 'curly') {
    for (const [cx, cy, r] of [[28, 42, 11], [92, 42, 11], [25, 62, 10], [95, 62, 10], [34, 24, 11], [86, 24, 11], [60, 16, 13]]) {
      cut(g, oval(cx, cy, r, r), k.hairHex, { depth: 2, seed: seed + cx });
    }
  }
}

function drawManagerBustBody(g, k, seed) {
  const skinShade = mix(k.skinHex, '#7b493e', 0.24);
  const armCol = mix(k.coatHex, '#1a1c3a', 0.14);

  // Arms & main torso
  cut(g, path('M37 92 C24 96 17 110 15 132 H32 L38 106 Z', 15, 92, 23, 40), armCol, { depth: 3, seed: seed + 1 });
  cut(g, path('M83 92 C96 96 103 110 105 132 H88 L82 106 Z', 82, 92, 23, 40), armCol, { depth: 3, seed: seed + 2 });
  cut(g, path('M37 92 Q60 84 83 92 L89 132 H31 Z', 31, 86, 58, 46), k.coatHex, { depth: 4, seed: seed + 3 });

  // Neck + soft chin shade
  cut(g, round(51.5, 79, 17, 17, 6), k.skinHex, { depth: 2, wash: 0.45, grain: 0.3, seed: seed + 4 });
  cut(g, path('M51.5 81 Q60 90 68.5 81 L68.5 87 Q60 93 51.5 87 Z', 51, 81, 18, 12), skinShade, { depth: 0, rim: 0, wash: 0.3 });

  // 4 Hotel Manager Uniforms
  if (k.outfit === 'vest') {
    cut(g, path('M43 91 H77 L79 132 H41 Z', 41, 91, 38, 41), '#f4ead8', { depth: 1, wash: 0.3 });
    cut(g, path('M43 93 L56 108 V132 H41 Z M77 93 L64 108 V132 H79 Z', 41, 93, 38, 39), k.coatHex, { depth: 2 });
    cut(g, path('M54 96 L60 100 L66 96 L66 103 L60 99.5 L54 103 Z', 54, 96, 12, 7), PAL.brass, { depth: 1 });
    for (const y of [112, 122]) { dot(g, 56, y, 2, PAL.brass); dot(g, 64, y, 2, PAL.brass); }
  } else if (k.outfit === 'cardigan') {
    cut(g, path('M47 91 L60 116 L73 91 Z', 47, 91, 26, 25), '#f7efe0', { depth: 1 });
    line(g, 'M47 92 L60 116 L73 92', PAL.cream, 3, 0.75);
    cut(g, round(45, 90, 30, 8, 4), mix(k.coatHex, RIM, 0.28), { depth: 1 });
    for (const y of [118, 126]) dot(g, 60, y, 2.2, PAL.brass);
  } else if (k.outfit === 'bellhop') {
    line(g, 'M37 94 H83', PAL.brass, 3);
    cut(g, round(48, 88, 24, 9, 3), k.coatHex, { depth: 2 });
    line(g, 'M48 93 H72', PAL.brass, 2.4);
    for (const y of [104, 114, 124]) {
      dot(g, 51, y, 2.3, PAL.brass);
      dot(g, 69, y, 2.3, PAL.brass);
      line(g, `M51 ${y} H69`, PAL.brass, 1.3, 0.75);
    }
  } else {
    // Classic Hotel Manager Suit + crisp lapels + bow tie
    cut(g, path('M47 91 L60 118 L73 91 Z', 47, 91, 26, 27), '#f7efe0', { depth: 1 });
    cut(g, path('M43 92 L56 116 L49 119 L39 95 Z', 39, 92, 17, 27), mix(k.coatHex, '#1a1c3a', 0.22), { depth: 2 });
    cut(g, path('M77 92 L64 116 L71 119 L81 95 Z', 64, 92, 17, 27), mix(k.coatHex, '#1a1c3a', 0.22), { depth: 2 });
    cut(g, path('M53 96 L60 100 L67 96 L67 103 L60 99.5 L53 103 Z', 53, 96, 14, 7), '#c2405a', { depth: 2 });
    dot(g, 60, 99.5, 2, PAL.brass);
  }

  // Signature golden hotel-bell manager lapel pin
  if (k.accessory === 'bellpin') {
    halo(g, 73, 108, 9, '255,224,142', 0.45);
    cut(g, path('M68 111 Q68 103 73 103 Q78 103 78 111 Z', 68, 103, 10, 8), PAL.brass, { depth: 2 });
    line(g, 'M66.5 111 H79.5', PAL.brass, 2.2);
    dot(g, 73, 102, 1.8, '#fff3c4');
  }
}

function drawManagerFrontHair(g, k, seed) {
  if (k.hair === 'spiky') {
    cut(g, path('M34 49 L25 32 L37 26 L36 12 L50 16 L58 6 L68 15 L81 9 L82 22 L95 27 L86 49 L81 36 L68 31 L59 38 L47 32 L38 38 Z', 25, 6, 70, 43), k.hairHex, { depth: 3, seed });
  } else if (k.hair === 'curly') {
    cut(g, path('M32 50 Q28 18 60 16 Q92 18 88 50 Q81 36 73 39 Q66 32 60 39 Q54 32 47 39 Q39 36 32 50 Z', 28, 16, 64, 34), k.hairHex, { depth: 3, seed });
  } else if (k.hair === 'bob' || k.hair === 'wavy') {
    cut(g, path('M32 52 Q28 16 60 15 Q92 16 88 52 L83 37 Q72 29 60 38 Q48 29 37 37 Z', 29, 15, 62, 37), k.hairHex, { depth: 3, seed });
  } else {
    // 'side' or 'bun'
    cut(g, path('M32 53 Q28 16 60 15 Q92 16 88 53 L83 37 Q73 32 68 23 Q57 37 37 38 Z', 29, 15, 62, 38), k.hairHex, { depth: 3, seed });
  }
  if (k.accessory === 'beret') {
    cut(g, oval(63, 20, 27, 11.5, -0.15), k.coatHex, { depth: 3, seed: seed + 3 });
    dot(g, 66, 8.5, 3, PAL.brass);
    line(g, 'M40 26 Q60 20 82 25', PAL.brass, 2);
  }
}

function drawManagerBustFace(g, k, mood) {
  const skinShade = mix(k.skinHex, '#8c4e40', 0.26);
  dot(g, 41.5, 64.5, 6, '#e87888', k.gender === 'f' ? 0.52 : 0.36, 3.5);
  dot(g, 78.5, 64.5, 6, '#e87888', k.gender === 'f' ? 0.52 : 0.36, 3.5);
  cut(g, path('M60 56 L63 63.5 Q60 65.5 57 63.5 Z', 57, 56, 6, 10), skinShade, { depth: 0, rim: 0, wash: 0.35 });

  const brow = (d) => { line(g, d, RIM, 4.2, 0.42); line(g, d, INK, 3, 0.96); };
  if (mood === 'happy') {
    brow('M40 42 Q47 37 54 41');
    brow('M66 41 Q73 37 80 42');
    line(g, 'M40 55 Q47 46 54 55', INK, 3.2);
    line(g, 'M66 55 Q73 46 80 55', INK, 3.2);
    cut(g, path('M48 70 Q60 73 72 70 Q71 82 60 82 Q49 82 48 70 Z', 48, 70, 24, 12), '#c24a60', { depth: 1, rim: 0 });
    cut(g, path('M50 71 Q60 73 70 71 V74.5 Q60 76 50 74.5 Z', 50, 71, 20, 5), '#fffdf8', { depth: 0, rim: 0 });
  } else if (mood === 'shock') {
    brow('M39 42 Q47 35 54 40');
    brow('M66 40 Q73 35 81 42');
    for (const ex of [47, 73]) {
      cut(g, oval(ex, 53.5, 6.8, 7.2), '#fffdf8', { depth: 0, rim: 0 });
      dot(g, ex, 54, 2.2, INK);
      dot(g, ex + 1, 52.5, 1, '#fffdf8');
    }
    cut(g, oval(60, 75, 7, 7.5), '#5e2336', { depth: 1, rim: 0 });
  } else {
    brow('M40 44 Q47 40.5 53 43');
    brow('M67 43 Q73 40.5 80 44');
    for (const ex of [47, 73]) {
      cut(g, oval(ex, 54, 5.8, 5.4), '#fffdf8', { depth: 0, rim: 0, wash: 0.15 });
      dot(g, ex + 0.4, 54.3, 3.5, INK);
      dot(g, ex + 1.6, 52.8, 1.3, '#fffdf8');
      if (k.gender === 'f') {
        const dir = ex < 60 ? -1 : 1;
        line(g, `M${ex + dir * 5.2} 52 l${dir * 3.2} -2.2`, INK, 1.9);
      }
    }
    line(g, 'M51 73 Q60 79.5 69 73', '#9c3f50', 2.8);
  }

  if (k.accessory === 'glasses') {
    line(g, 'M38.5 54 a8.5 8.5 0 1 1 17 0 a8.5 8.5 0 1 1 -17 0 M64.5 54 a8.5 8.5 0 1 1 17 0 a8.5 8.5 0 1 1 -17 0 M55.5 54 h9', INK, 2.2);
  } else if (k.accessory === 'monocle') {
    line(g, 'M64.5 54 a8.5 8.5 0 1 1 17 0 a8.5 8.5 0 1 1 -17 0 M81.5 58 q4 12 0 20', PAL.brass, 2);
  }
}

export function managerPortrait(spec, mood = 'calm') {
  const k = resolvePalette(spec);
  const m = MANAGER_MOODS.includes(mood) ? mood : 'calm';
  const key = `mgr-bust-${managerSpecKey(k)}-${m}`;
  const seed = 700 + m.charCodeAt(0);
  return bake(key, MANAGER_PORTRAIT_SIZE.w, MANAGER_PORTRAIT_SIZE.h, (g) => {
    const skinShade = mix(k.skinHex, '#7b493e', 0.22);
    // Warm golden halo behind manager so they feel like the hotel's protagonist
    halo(g, 60, 58, 52, '255,228,162', 0.24);
    drawManagerBackHair(g, k, seed);
    drawManagerBustBody(g, k, seed);
    cut(g, oval(34, 57, 5.5, 7.5), k.skinHex, { depth: 2, wash: 0.4, seed: seed + 5 });
    cut(g, oval(86, 57, 5.5, 7.5), k.skinHex, { depth: 2, wash: 0.4, seed: seed + 6 });
    dot(g, 34, 57.5, 2.3, skinShade, 0.52);
    dot(g, 86, 57.5, 2.3, skinShade, 0.52);

    const headShape = k.gender === 'f'
      ? path('M36 46 Q36 20 60 20 Q84 20 84 46 L84.5 57 Q80 83 60 88 Q40 83 35.5 57 Z', 35, 20, 50, 68)
      : path('M35 45 Q35 20 60 20 Q85 20 85 45 L86 62 Q83 86 60 87 Q37 86 34 62 Z', 34, 20, 52, 67);
    cut(g, headShape, k.skinHex, { depth: 4, wash: 0.52, grain: 0.35, seed: seed + 7 });
    cut(g, path('M36 39 Q60 32 84 39 L84 44 Q60 38 36 44 Z', 36, 33, 48, 11), skinShade, { depth: 0, rim: 0, wash: 0.24 });
    drawManagerBustFace(g, k, m);
    drawManagerFrontHair(g, k, seed + 8);
  });
}

// ---------------- 34x34 In-Building Manager Paper-Doll (Body + Head + 4 Actions) ----------------
export function managerBody(spec, action = 'idle') {
  const k = resolvePalette(spec);
  const act = MANAGER_ACTIONS.includes(action) ? action : 'idle';
  return bake(`mgr-body-${managerSpecKey(k)}-${act}`, 34, 34, (g) => {
    // Soft golden protagonist aura so the player spots themselves instantly while zoomed out
    halo(g, 17, 19, 15, '255,228,150', 0.32);
    line(g, 'M13 26 v6 M21 26 v6', INK, 3.4);
    cut(g, path('M9 29 Q10 9 17 9 Q24 9 25 29 Q17 32 9 29 Z', 9, 9, 16, 22), k.coatHex, { depth: 2, seed: 720 });
    line(g, 'M11 16 q-4 5 -2 9', k.coatHex, 3.2);
    line(g, 'M23 16 q4 5 2 9', k.coatHex, 3.2);

    // Uniform accent
    if (k.outfit === 'bellhop') {
      line(g, 'M11 12 H23', PAL.brass, 1.4);
      dot(g, 14.5, 17, 1, PAL.brass); dot(g, 19.5, 17, 1, PAL.brass);
      dot(g, 14.5, 22, 1, PAL.brass); dot(g, 19.5, 22, 1, PAL.brass);
    } else if (k.outfit === 'vest') {
      cut(g, path('M13 10 h8 v16 h-8 Z', 13, 10, 8, 16), '#f4ead8', { depth: 0 });
      dot(g, 17, 13, 1.4, PAL.brass);
    } else {
      cut(g, path('M14 10 L17 19 L20 10 Z', 14, 10, 6, 9), '#f7efe0', { depth: 0 });
      dot(g, 17, 12.5, 1.3, '#c2405a');
    }
    if (k.accessory === 'bellpin') dot(g, 21.5, 16, 1.6, PAL.brass);

    // Action props held in hand
    if (act === 'counter') {
      // Brass reception desk bell
      cut(g, path('M23 23 Q23 17 27.5 17 Q32 17 32 23 Z', 23, 17, 9, 6), PAL.brass, { depth: 1 });
      line(g, 'M22 23.5 H33', PAL.brass, 1.5);
      dot(g, 27.5, 16, 1.2, '#fff4cc');
    } else if (act === 'inspect') {
      // Hotel feather duster / inspection clipboard
      line(g, 'M24 27 L29 14', '#7a5146', 1.8);
      cut(g, oval(29.5, 12.5, 3.6, 3.2), '#f3c75a', { depth: 1, wash: 0.3 });
    } else if (act === 'ghost') {
      // Warm brass spirit-chat lantern
      halo(g, 28, 21, 6.5, '255,220,140', 0.55);
      cut(g, round(25, 17.5, 6, 7.5, 2), '#f3c75a', { depth: 1, wash: 0.3 });
      line(g, 'M26 16.5 H30', PAL.brass, 1.4);
    }
  });
}

export function managerHead(spec, mood = 'calm') {
  const k = resolvePalette(spec);
  const m = MANAGER_MOODS.includes(mood) ? mood : 'calm';
  return bake(`mgr-head-${managerSpecKey(k)}-${m}`, 34, 34, (g) => {
    const skinShadow = mix(k.skinHex, '#8c564a', 0.28);
    if (k.hair === 'bob') cut(g, path('M6 17 Q5 28 11 29.5 L23 29.5 Q29 28 28 17 Z', 6, 17, 22, 13), k.hairHex, { depth: 1 });
    else if (k.hair === 'wavy') cut(g, path('M5 16 Q3 29 10 31.5 L24 31.5 Q31 29 29 16 Z', 4, 16, 26, 16), k.hairHex, { depth: 1 });
    else if (k.hair === 'bun') cut(g, oval(17, 6.5, 5.2, 4.2), k.hairHex, { depth: 1 });
    else if (k.hair === 'curly') {
      for (const [cx, cy] of [[8, 16], [26, 16], [10, 10], [24, 10], [17, 8]]) cut(g, oval(cx, cy, 4.2, 4.2), k.hairHex, { depth: 1 });
    }

    cut(g, rect(14.2, 27.5, 5.6, 5.5, 730), skinShadow, { depth: 0, rim: 0 });
    cut(g, oval(7.6, 21, 2.2, 3), k.skinHex, { depth: 1, wash: 0.35 });
    cut(g, oval(26.4, 21, 2.2, 3), k.skinHex, { depth: 1, wash: 0.35 });

    const headShape = k.gender === 'f'
      ? path('M8.5 18 Q8.5 10.8 17 10.8 Q25.5 10.8 25.5 18 Q25.2 26.8 17 29.5 Q8.8 26.8 8.5 18 Z', 8.5, 10.8, 17, 19)
      : oval(17, 20, 9.6, 9.4);
    cut(g, headShape, k.skinHex, { depth: 2, wash: 0.5, grain: 0.3, seed: 735 });

    if (k.hair === 'spiky') {
      cut(g, path('M7 19 L9 10 L13 13 L16.5 7.5 L20.5 12.5 L25 9.5 L27 19 Q22 14.5 17 15 Q12 14.5 7 19 Z', 7, 7.5, 20, 12), k.hairHex, { depth: 1 });
    } else {
      cut(g, path('M7 20 Q5 9 17 9 Q30 9 27 21 Q25 14.5 21 14 Q16 18 9 16.5 Q8 18 7 20 Z', 6, 9, 24, 13), k.hairHex, { depth: 1 });
    }

    if (k.accessory === 'beret') {
      cut(g, oval(18, 9, 9.5, 4.6, -0.16), k.coatHex, { depth: 2 });
      dot(g, 19, 4.5, 1.3, PAL.brass);
    }

    if (m === 'happy') {
      line(g, 'M10.5 20.5 q2.5 -2.5 5 0 M18.5 20.5 q2.5 -2.5 5 0', INK, 1.3);
      line(g, 'M14 25 q3 2.5 6 0', INK, 1.2);
    } else if (m === 'shock') {
      for (const x of [13, 21]) { cut(g, oval(x, 20.2, 2.7, 3), RIM, { depth: 0, rim: 0 }); dot(g, x, 20.4, 1.1, INK); }
      cut(g, oval(17, 25.8, 2.2, 2.4), '#5a2234', { depth: 0, rim: 0 });
    } else {
      line(g, 'M11 17.2 q2 -0.8 4 0 M19 17.2 q2 -0.8 4 0', k.hairHex, 1.1);
      for (const x of [13.2, 20.8]) {
        dot(g, x, 20.4, 2.1, RIM);
        dot(g, x, 20.5, 1.35, INK);
        dot(g, x - 0.45, 19.8, 0.55, RIM);
      }
      line(g, 'M14.8 25.2 q2.2 1.7 4.4 0', INK, 1.1);
    }

    if (k.accessory === 'glasses') {
      line(g, 'M10.2 20.4 a3 3 0 1 1 6 0 a3 3 0 1 1 -6 0 M17.8 20.4 a3 3 0 1 1 6 0 a3 3 0 1 1 -6 0 M16.2 20.4 h1.6', INK, 0.95);
    } else if (k.accessory === 'monocle') {
      line(g, 'M20.8 17 a3.6 3.6 0 1 1 -.1 0 M24 22 q2 5 0 8', PAL.brass, 0.9);
    }
    dot(g, 10.4, 23.8, 1.7, '#d9768a', 0.46);
    dot(g, 23.6, 23.8, 1.7, '#d9768a', 0.46);
  });
}

// Phase C ready: Watercolor paper-swirl puff for NG+ Warp skill
export function managerWarpPuff() {
  return bake('mgr-warp-puff', 48, 48, (g) => {
    halo(g, 24, 24, 22, '255,224,148', 0.55);
    cut(g, oval(24, 24, 15, 11, 0.35), '#8c6ab8', { depth: 2, wash: 0.65 });
    cut(g, oval(24, 24, 9, 6.5, -0.35), '#f6dfa4', { depth: 1, wash: 0.45 });
    for (const [x, y] of [[10, 14], [38, 16], [14, 36], [36, 34]]) dot(g, x, y, 2.2, '#fff4cc');
  });
}

// Bounded URL cache so rapid customization clicks never leak memory on iOS Safari
const urlCache = new Map();
const MAX_URL_CACHE = 48;
export function managerPortraitUrl(spec, mood = 'calm') {
  const key = `${managerSpecKey(spec)}-${mood}`;
  if (!urlCache.has(key)) {
    if (urlCache.size >= MAX_URL_CACHE) urlCache.delete(urlCache.keys().next().value);
    urlCache.set(key, managerPortrait(spec, mood).canvas.toDataURL());
  }
  return urlCache.get(key);
}

// ---------------- Scene 6: Watercolor Shadow-Box Dressing Mirror & Contract Desk (360x224) ----------------
function drawCreatorBg(g) {
  const { w, h } = CREATOR_BG_SIZE;

  // 1. Deep plum-indigo dressing room wallpaper with soft watercolor stripes
  cut(g, rect(0, 0, w, h, 861, 0.2), '#33274e', { depth: 0, rim: 0, to: '#1c1632' });
  for (let x = 16; x < w - 12; x += 24) {
    line(g, `M${x} 16 V196`, '#4e3d72', 7, 0.20);
    line(g, `M${x + 12} 16 V196`, PAL.brass, 0.7, 0.14);
  }
  // Subtle lower wainscot band
  cut(g, rect(0, 152, w, 46, 862, 0.25), '#291e3d', { depth: 2, to: '#1b132b' });
  line(g, `M0 152 H${w}`, PAL.brass, 1.2, 0.50);

  // 2. Warm golden vanity glow behind the central arched dressing mirror
  halo(g, w / 2, 112, 132, '255,222,164', 0.34);

  // 3. Cathedral Timber Ceiling Arch + Corner Cobweb Filigree (matches Scenes 1-4)
  cut(g, rect(-4, -2, w + 8, 15, 863, 0.3), '#3a2538', { depth: 4, to: '#24172a' });
  cut(g, path('M-4 12 H364 V44 Q332 21 282 18 H78 Q28 21 -4 44 Z', -4, 12, w + 8, 34), '#4e3342', { depth: 5, to: '#332030', seed: 864 });
  line(g, 'M0 41 Q30 20 78 16 H282 Q330 20 360 41', PAL.brass, 1.3, 0.65);
  line(g, 'M14 15 L36 15 M14 15 L32 32 M14 15 L20 38 M18 25 Q25 24 28 15', RIM, 0.85, 0.18);
  line(g, 'M346 15 L324 15 M346 15 L328 32 M346 15 L340 38 M342 25 Q335 24 332 15', RIM, 0.85, 0.18);

  // 4. Twin Ornate Brass Vanity Sconces flanking the dressing mirror (x=68, x=292)
  for (const sx of [68, 292]) {
    halo(g, sx, 98, 44, '255,214,138', 0.42);
    cut(g, round(sx - 8, 104, 16, 30, 5), '#4c2f3b', { depth: 3, to: '#2e1b26', seed: 870 + sx });
    line(g, `M${sx - 5} 108 H${sx + 5} M${sx - 5} 130 H${sx + 5}`, PAL.brass, 1.0, 0.55);
    cut(g, rect(sx - 2, 104, 4, 18, sx), PAL.brass, { depth: 1.5 });
    cut(g, oval(sx, 104, 7, 2.8), PAL.brass, { depth: 1 });
    cut(g, path(`M${sx - 9} 103 Q${sx - 7} 88 ${sx} 88 Q${sx + 7} 88 ${sx + 9} 103 Z`, sx - 9, 88, 18, 15), '#f7e4b8', { depth: 2, wash: 0.45, to: '#dfc188' });
    line(g, `M${sx - 9} 103 H${sx + 9}`, PAL.brass, 1.1, 0.75);
    dot(g, sx, 97, 3.0, '#fff9df', 0.92);
  }

  // 5. Lush Draped Velvet Curtains framing left & right edges with gold tie-backs
  for (const [cx, k] of [[0, 1], [w, -1]]) {
    const xMin = Math.min(cx, cx + 44 * k);
    cut(g, path(`M${cx} 14 H${cx + 44 * k} Q${cx + 38 * k} 88 ${cx + 24 * k} 142 Q${cx + 34 * k} 172 ${cx + 26 * k} 196 H${cx} Z`, xMin, 14, 44, 182), '#6b273f', { depth: 5, to: '#3d1527', seed: 875 + cx });
    line(g, `M${cx + 14 * k} 20 Q${cx + 16 * k} 94 ${cx + 11 * k} 190`, '#923958', 2.6, 0.28);
    line(g, `M${cx + 26 * k} 20 Q${cx + 25 * k} 92 ${cx + 18 * k} 138`, '#2b0f1e', 1.8, 0.35);
    line(g, `M${cx} 143 Q${cx + 14 * k} 147 ${cx + 25 * k} 140`, PAL.brass, 2.2, 0.9);
    dot(g, cx + 24 * k, 141, 2.8, '#f4c752');
  }

  // 6. Grand Arched Brass Dressing Mirror (centered at x=180, inner arch ~x=104..256, y=30..192)
  // Crown crest atop mirror arch
  cut(g, oval(180, 21, 16, 6.5), PAL.brass, { depth: 2.5, to: '#9b6924' });
  dot(g, 180, 20, 2.4, '#fff4cf', 0.92);
  // Outer carved brass-cream arched frame
  cut(g, path('M96 196 V94 Q96 24 180 24 Q264 24 264 94 V196 Z', 96, 24, 168, 172), PAL.trim, { depth: 6, to: '#c9ae82', seed: 880 });
  line(g, 'M100 194 V94 Q100 28 180 28 Q260 28 260 94 V194', PAL.brass, 2.0, 0.85);
  // Inner mirror glass recess (soft moonlit lavender-indigo watercolor reflection)
  cut(g, path('M106 194 V95 Q106 34 180 34 Q254 34 254 95 V194 Z', 106, 34, 148, 160), '#3b325c', { depth: 0, rim: 0, to: '#231d3d', wash: 0.65, seed: 881 });
  halo(g, 180, 118, 72, '255,232,178', 0.24);
  // Subtle diagonal glass reflection streaks (pure watercolor sheen)
  line(g, 'M122 84 L162 44', RIM, 6.5, 0.09);
  line(g, 'M118 112 L182 48', RIM, 3.0, 0.08);
  line(g, 'M216 146 L246 116', RIM, 4.0, 0.07);

  // 7. Mahogany Vanity / Contract Signing Ledge & Diegetic Props (y=190..224)
  cut(g, rect(-4, 195, w + 8, 31, 885, 0.3), '#53303a', { depth: 5, to: '#2e1925' });
  cut(g, rect(-4, 189, w + 8, 8, 886, 0.3), '#8c5a4c', { depth: 3.5, to: '#623c36' });
  line(g, `M0 191 H${w}`, RIM, 1.2, 0.65);
  line(g, `M14 205 H${w - 14}`, PAL.brass, 1.0, 0.42);
  // Left vanity prop: brass inkwell + cream quill feather + crimson wax-seal stamp
  cut(g, round(38, 179, 14, 11, 3), '#32284a', { depth: 1.5, to: '#1b152c' });
  cut(g, rect(41, 176, 8, 3.5, 887), PAL.brass, { depth: 1 });
  line(g, 'M46 177 Q54 162 64 154', '#f6edd9', 2.4, 0.92);
  line(g, 'M51 169 L60 158', '#d9c6a3', 1.2, 0.7);
  // Crimson wax seal stamp resting beside inkwell
  cut(g, oval(74, 188, 7.5, 3.2), '#8c2f45', { depth: 1.2 });
  cut(g, rect(72, 178, 4, 10, 888), PAL.brass, { depth: 1 });
  dot(g, 74, 177, 2.8, '#53303a');
  // Right vanity prop: folded hotel contract ribbon + golden reception bell
  cut(g, round(280, 181, 26, 8, 2), '#f2e4c9', { depth: 1.5, to: '#d7c39f' });
  dot(g, 293, 185, 2.8, '#9b2c46');
  cut(g, path('M312 189 Q319 179 326 189 Z', 312, 179, 14, 10), '#f4c752', { depth: 1.5 });
  dot(g, 319, 178, 1.8, RIM);

  // 8. Foreground Shadow-Box Side Pillars & Bottom Lip
  for (const px of [-2, w - 12]) {
    cut(g, rect(px, 0, 14, h, 890 + px, 0.35), '#2a2042', { depth: 5, rim: 0.45 });
  }
  cut(g, rect(-4, h - 8, w + 8, 10, 891, 0.25), '#2b1e36', { depth: 3 });
  line(g, `M12 ${h - 8} H${w - 12}`, RIM, 0.9, 0.45);
}

export function creatorBackdrop() {
  return bake('creator-bg', CREATOR_BG_SIZE.w, CREATOR_BG_SIZE.h, drawCreatorBg);
}

let cachedCreatorBgUrl = null;
export function creatorBackdropUrl() {
  if (!cachedCreatorBgUrl) cachedCreatorBgUrl = creatorBackdrop().canvas.toDataURL();
  return cachedCreatorBgUrl;
}
