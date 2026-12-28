// Guest poses: sleep, scare and walk. Extends the paper dolls from pieces.js with a few tiny shared cut-outs.
// Art and pose curves only: the scene decides who does what and when. Local units match guestDoll (feet at 0,0).
import { Container } from '../../vendor/pixi.min.mjs';
import { bake, sprite, cut, line, dot, path, oval, round, mix, INK, RIM } from './paint.js';
import { guestBody, guestHead, guestLook } from './pieces.js';

const COUPLE = 'guest_occult';
export const GUEST_SCALE = 1.22;

// Pillow point (room px), and the quilt colour of each bed. The quilt lump is baked once per bed.
export const BED_POSE = {
  rbed_futon: { x: 14, y: 61, quilt: '#8c6b78', stripe: '#f5ecdc', base: 73.5 },
  rbed_wood: { x: 16, y: 54, quilt: '#4f827c', stripe: '#f3e7cf', base: 69 },
  rbed_iron: { x: 16, y: 54, quilt: '#6e3866', stripe: '#d9a94a', base: 69.5 },
  rbed_canopy: { x: 16, y: 54, quilt: '#942e48', stripe: '#f3c75a', base: 70 },
  rbed_princess: { x: 16, y: 54, quilt: '#e089a4', stripe: '#fff4e6', base: 69 },
  rbed_coffin: { x: 16, y: 56, quilt: '#9e213e', stripe: '#c93856', base: 67 },
};

// ---- pieces ----
/** Same head with closed eyes (dark glasses become a sleep mask). */
export function guestHeadAsleep(id, variant = 0) {
  const k = guestLook(id, variant), src = guestHead(id, false, variant);
  return bake(`head-sleep-${id}-${variant}`, 34, 34, (g) => {
    g.drawImage(src.canvas, 0, 0, 34, 34);
    if (id === COUPLE) {
      const p2 = ['#e6be98', '#e8c19c', '#f5d7bc', '#e2b690'][variant];
      for (const [cx, cy, skin] of [[23.5, 20.5, p2], [10.5, 22, k.skin]]) for (const s of [-2.3, 2.3]) {
        dot(g, cx + s, cy + 0.35, 1.6, skin);
        line(g, `M${cx + s - 1.4} ${cy + 0.3} q1.4 1.3 2.8 0`, INK, 0.9);
      }
      return;
    }
    if (k.shades) {
      cut(g, round(8.6, 17.4, 16.8, 5.8, 2.8), '#6d4f94', { depth: 1, wash: 0.4 });
      line(g, 'M11.6 20 q1.7 1.5 3.4 0 M19 20 q1.7 1.5 3.4 0', RIM, 1);
      return;
    }
    for (const x of [13.2, 20.8]) {
      dot(g, x, 20.3, 2.5, k.skin, 1, 2.4);
      line(g, `M${x - 2.1} 20.3 q2.1 2 4.2 0`, INK, 1.15);
    }
  });
}

/** Body with the leg tips removed, so moving legs can sit behind it. */
const bodyNoLegs = (id, variant) => bake(`body-walk-${id}-${variant}`, 34, 34, (g) => {
  g.drawImage(guestBody(id, variant).canvas, 0, 0, 34, 34);
  const [a, b] = id === COUPLE ? [5, 30] : [10.5, 23.8];
  g.clearRect(a, 30.7, b - a, 3.4);
});
const leg = () => bake('guest-leg', 10, 13, (g) => {
  line(g, 'M4 2 V9.5', INK, 3.2);
  cut(g, oval(5.2, 10.3, 3.3, 1.8), '#4a3346', { depth: 0, rim: 0.5, wash: 0.3 });
});
const arm = (coat, skin) => bake(`guest-arm-${coat}-${skin}`, 10, 18, (g) => {
  cut(g, path('M3 16.5 L3.2 6 Q5 4.4 6.8 6 L7 16.5 Z', 3, 5, 4, 12), mix(coat, RIM, 0.1), { depth: 1 });
  cut(g, oval(5, 4.2, 2.6, 2.8), skin, { depth: 1, wash: 0.3 });
});
const quiltLump = (bedId) => {
  const b = BED_POSE[bedId], h = 17;
  return bake(`quilt-lump-${bedId}`, 32, 21, (g) => {
    cut(g, path(`M2 ${h + 1} Q1 5 8 4 Q15 1.5 20 5 Q28 6 29 ${h + 1} Q16 ${h + 3} 2 ${h + 1} Z`, 1, 2, 28, h), b.quilt, { depth: 1.5, to: mix(b.quilt, '#1a1c3a', 0.28) });
    line(g, 'M4.5 7.6 Q9 5.4 14 5.6', b.stripe, 1.8, 0.85); // folded-over edge
    line(g, 'M9 9 Q12 13 10 17 M19 8 Q22 12 20.5 17', b.stripe, 0.8, 0.4);
  });
};
const zed = () => bake('guest-z', 10, 10, (g) => {
  for (const [c, w] of [[INK, 3.4], ['#cfe6ff', 1.6]]) line(g, 'M2.6 2.6 H7.2 L2.6 7.4 H7.4', c, w);
});

// ---- sleeping, in room pixels (0,0 = top-left of the room) ----
export function createSleeper(id, variant = 0, bedId = 'rbed_futon') {
  const b = BED_POSE[bedId] ?? BED_POSE.rbed_futon, bed = BED_POSE[bedId] ? bedId : 'rbed_futon';
  const c = new Container();
  const head = c.addChild(sprite(guestHeadAsleep(id, variant), b.x, b.y, 0.5, 0.6));
  const quilt = c.addChild(sprite(quiltLump(bed), b.x + 17.5, b.base, 0.5, 0.92));
  const zs = [0, 1].map(() => c.addChild(sprite(zed(), 0, 0, 0.5, 0.5)));
  return {
    c,
    pose(t) {
      const breath = Math.sin(t * 2.1);
      head.scale.set(0.98);
      head.rotation = -0.5 + breath * 0.025;
      head.y = b.y - breath * 0.35;
      quilt.scale.set(1, 1 + breath * 0.055);
      zs.forEach((z, i) => {
        const p = ((t * 0.38 + i * 0.5) % 1 + 1) % 1;
        z.position.set(b.x + 14 + p * 9 + Math.sin(p * 7) * 1.5, b.y - 8 - p * 18);
        z.scale.set(0.55 + p * 0.5);
        z.alpha = Math.min(1, p * 5, (1 - p) * 3);
      });
    },
  };
}

// ---- standing doll: idle, walk, scare, run ----
export function createGuestActor(id, variant = 0) {
  const k = guestLook(id, variant), couple = id === COUPLE;
  const c = new Container(), doll = c.addChild(new Container());
  const legs = (couple ? [-9, -3, 3, 9] : [-3.6, 3.6]).map((x) => doll.addChild(sprite(leg(), x, -6.5, 0.4, 0.12)));
  const arms = [-1, 1].map((s) => doll.addChild(sprite(arm(k.coat, k.skin), s * (couple ? 11 : 7), -14, 0.5, 0.92)));
  const body = doll.addChild(sprite(guestBody(id, variant), 0, 2, 0.5, 1));
  const head = doll.addChild(sprite(guestHead(id, false, variant), 0, -17, 0.5, 0.82));
  const calm = guestHead(id, false, variant).texture, scared = guestHead(id, true, variant).texture;
  const stand = guestBody(id, variant).texture, stride = bodyNoLegs(id, variant).texture;

  /** mode: idle | walk | scare | run. t: seconds in this mode. dir: -1 left, 1 right. */
  function pose(mode, t, dir = 1) {
    const moving = mode === 'walk' || mode === 'run', afraid = mode === 'scare' || mode === 'run';
    body.texture = moving || mode === 'scare' ? stride : stand;
    head.texture = afraid ? scared : calm;
    legs.forEach((l) => { l.visible = moving || mode === 'scare'; l.scale.x = dir; });
    arms.forEach((a) => { a.visible = afraid; });
    let y = 0, sx = 1, sy = 1, rot = 0, headY = -17, headRot = 0;
    if (moving) {
      const w = t * (mode === 'run' ? 17 : 9.5), swing = mode === 'run' ? 0.85 : 0.6;
      legs.forEach((l, i) => { const s = Math.sin(w + i * Math.PI); l.rotation = s * swing; l.y = -6.5 - Math.max(0, Math.cos(w + i * Math.PI)) * 1.6; });
      y = -1.4 - Math.abs(Math.cos(w)) * (mode === 'run' ? 2.6 : 1.5);
      rot = dir * (mode === 'run' ? 0.17 : 0.05) + Math.sin(w) * 0.035;
      headRot = -rot * 0.5 + Math.sin(w + 0.7) * 0.05;
    } else if (mode === 'scare') { // crouch 0.1 s, leap, land, tremble
      const jump = Math.max(0, Math.min(1, (t - 0.1) / 0.42)), air = Math.sin(jump * Math.PI);
      const crouch = t < 0.1 ? t / 0.1 : 0, land = t > 0.52 ? Math.exp(-(t - 0.52) * 11) : 0;
      sy = 1 - crouch * 0.18 + air * 0.09 - land * 0.15; sx = 2 - sy;
      y = -air * 7; // tall hats must stay under the ceiling
      headY = -17 - air * 3;
      rot = t > 0.52 ? Math.sin(t * 62) * 0.035 : 0;
      legs.forEach((l, i) => { l.y = -6.5; l.rotation = (i % 2 ? -1 : 1) * air * 0.75; });
    } else {
      headRot = Math.sin(t * 1.6) * 0.05;
      headY = -17 + Math.sin(t * 2) * 0.5;
    }
    if (afraid) arms.forEach((a, i) => { const s = i ? 1 : -1; a.rotation = s * (0.62 + Math.sin(t * 24 + i * 2) * 0.24); });
    doll.position.y = y * GUEST_SCALE; doll.rotation = rot; doll.scale.set(sx * GUEST_SCALE, sy * GUEST_SCALE);
    head.y = headY; head.rotation = headRot;
  }
  pose('idle', 0);
  return { c, pose };
}
