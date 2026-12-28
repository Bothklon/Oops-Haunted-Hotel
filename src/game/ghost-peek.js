// Pixi side of the ghost hiding places. src/logic/ghost-peek.js decides who and when; this file only draws it.
// Order inside the layer: ghosts, then front covers. A cover shows only while a ghost stands behind it.
import { Container, Sprite, Texture, Rectangle } from '../../vendor/pixi.min.mjs';
import { bake, sprite, cut, oval } from '../art/paint.js';
import { GHOST_SIZE } from '../art/pieces.js';
import { dressedGhostSprites } from '../art/ghost-gear.js';
import { restRibbon } from '../art/themes.js';
import { LOBBY, lobbyLeft, lobbyRight } from '../art/lobby.js';
import { ROOF_HIDEOUTS, HIDE_W, dormerBack, dormerFront, chimneyFront } from '../art/roof-hideouts.js';
import { createPeekDirector, peekPose } from '../logic/ghost-peek.js';
import { ghostLook } from '../logic/ghost-gear.js';
import { ghostScarePose } from '../art/ghost-scares.js';

const DESK_HIDDEN = 20; // px of a lobby ghost that stay behind the desk or sofa
// How far a finger may drift and still count as a tap: a thumb on a phone easily rolls 10 px.
export const TAP_SLOP = 18;

export const reducedMotion = () => globalThis.document?.documentElement?.dataset?.reduceMotion === '1'
  || Boolean(globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches);

const peekEyes = () => bake('peek-eyes', 26, 12, (g) => {
  for (const x of [7, 19]) {
    cut(g, oval(x, 6, 4.6, 4.2), '#fff4cf', { depth: 0, rim: 0, wash: 0.2 });
    cut(g, oval(x + 1, 6.4, 1.8, 2.4), '#2a2142', { depth: 0, rim: 0, wash: 0 });
  }
});

/** Dormers and chimneys as part of the baked building. */
export function roofHideoutSprites() {
  return ROOF_HIDEOUTS.flatMap((h) => (h.kind === 'dormer'
    ? [sprite(dormerBack(), h.x, h.y, 0.5, 1), sprite(dormerFront(), h.x, h.y, 0.5, 1)]
    : [sprite(chimneyFront(), h.x, h.y, 0.5, 1)]));
}

export function createGhostPeek(layer, { lobbyY, onGhostTap, options } = {}) {
  const dolls = layer.addChild(new Container());
  const covers = layer.addChild(new Container());
  covers.eventMode = 'none';
  const eyes = layer.addChild(sprite(peekEyes(), 0, 0, 0.5, 0.5));
  eyes.eventMode = 'none';
  eyes.visible = false;

  const director = createPeekDirector(options);
  const byUid = new Map(), coverOf = new Map(), scareMeta = new Map();
  const fixed = [
    ...ROOF_HIDEOUTS.map((h, i) => ({ id: `roof${i}`, kind: h.kind, x: h.x, y: h.y, up: h.up })),
    { id: 'counter', kind: 'counter', x: -162, y: lobbyY + 84, up: -11 },
    { id: 'sofa', kind: 'sofa', x: 98, y: lobbyY + 84, up: -10 },
  ];
  ROOF_HIDEOUTS.forEach((h, i) => coverOf.set(`roof${i}`, covers.addChild(sprite(h.kind === 'dormer' ? dormerFront() : chimneyFront(), h.x, h.y, 0.5, 1))));

  // The desk and sofa fronts are windows onto the lobby texture that is already in memory.
  let coverTier = null;
  function lobbyCovers(tier) {
    if (tier === coverTier) return;
    coverTier = tier;
    const add = (id, entry, ox, x, y, w, h) => {
      const old = coverOf.get(id);
      if (old) { const t = old.texture; old.destroy(); t.destroy(false); }
      const s = covers.addChild(new Sprite(new Texture({ source: entry.texture.source, frame: new Rectangle(x, y, w, h) })));
      s.position.set(ox + x, lobbyY + y);
      s.visible = false;
      coverOf.set(id, s);
    };
    add('counter', lobbyLeft(tier), LOBBY.leftX, 11, 53, 104, 31);
    add('sofa', lobbyRight(tier), LOBBY.rightX, 20, 54, 70, 30);
  }

  /** rooms: [{ id, x, y, floor }] top-left of each open room; closed: the same for boarded rooms. */
  function build({ roster, floors, rooms, closed, tier }) {
    dolls.removeChildren().forEach((c) => c.destroy({ children: true }));
    byUid.clear();
    lobbyCovers(tier);
    const ghosts = roster.map((raw, i) => {
      const member = typeof raw === 'string' ? { type: raw, uid: `g${i + 1}` } : raw;
      const resting = Boolean(member.resting), look = ghostLook(member, i);
      const [w, h] = GHOST_SIZE[member.type] ?? GHOST_SIZE.ghost_basic;
      const c = dolls.addChild(new Container()); // origin: feet
      const parts = dressedGhostSprites(member.type, look, member.gear);
      for (const part of [parts.body, parts.head, parts.charm]) {
        if (!part) continue;
        part.y -= h / 2;
        part.alpha = resting ? 0.6 : 1;
        c.addChild(part);
      }
      if (resting) c.addChild(sprite(restRibbon(), 0, -h / 2 - 28, 0.5, 0.5));
      c.visible = false;
      if (typeof onGhostTap === 'function') {
        c.eventMode = 'static';
        c.cursor = 'pointer';
        let down = null;
        c.on('pointerdown', (e) => { down = { x: e.global.x, y: e.global.y }; director.hold(member.uid); });
        c.on('pointertap', (e) => {
          if (down && Math.hypot(e.global.x - down.x, e.global.y - down.y) > TAP_SLOP) return;
          onGhostTap(member.uid);
        });
      }
      byUid.set(member.uid, { c, h, type: member.type, k: Math.min(1, HIDE_W / w) });
      const floor = Number.isInteger(member.floor) && member.floor >= 0 && floors[member.floor] ? member.floor : -1;
      return { uid: member.uid, floor, resting, key: `${look}|${member.gear?.head ?? ''}|${member.gear?.charm ?? ''}` };
    });
    director.sync(ghosts, [
      ...fixed,
      ...rooms.map((r) => ({ id: `room${r.id}`, kind: 'ceiling', x: r.x + 25, y: r.y + 1, floor: r.floor })),
      ...closed.map((r) => ({ id: `dark${r.id}`, kind: 'eyes', x: r.x + 41, y: r.y + 41 })),
    ]);
    draw();
  }

  function draw() {
    const reduced = reducedMotion();
    for (const d of byUid.values()) d.c.visible = false;
    for (const s of coverOf.values()) s.visible = false;
    eyes.visible = false;
    for (const a of director.list()) {
      const { spot } = a, p = peekPose(a.age, a.show, { scare: a.scare, reduced });
      if (spot.kind === 'eyes') {
        const blink = !reduced && Math.abs((a.age % 1.3) - 1.1) < 0.07 ? 0.12 : 1;
        eyes.visible = true;
        eyes.position.set(spot.x, spot.y);
        eyes.scale.set(1, blink);
        eyes.alpha = Math.max(0, Math.min(1, a.age / 0.5, (a.show - a.age) / 0.4)) * 0.9;
        continue;
      }
      const d = byUid.get(a.uid);
      if (!d || (p.up <= 0 && !reduced)) continue;
      const { c } = d;
      c.visible = true;
      c.alpha = p.alpha;
      const sway = reduced ? 0 : Math.sin(a.age * 2.6) * 0.06;
      if (spot.kind === 'ceiling') { // unfolds upside down from the ceiling
        const k = d.k * 0.92;
        if (a.scare) {
          const meta = scareMeta.get(a.uid);
          const sp = ghostScarePose(d.type, a.age, a.show, { reduced, skillTriggered: Boolean(meta?.skillTriggered) });
          c.position.set(spot.x + (sp.dx ?? 0), spot.y + (sp.dy ?? 0));
          c.scale.set(k * (sp.sx ?? 1), k * Math.max(0.02, p.up * p.peek) * (sp.sy ?? 1));
          c.rotation = Math.PI + sway + (sp.rot ?? 0);
          c.alpha = p.alpha * (sp.alpha ?? 1);
        } else {
          c.position.set(spot.x, spot.y);
          c.scale.set(k, k * Math.max(0.02, p.up * p.peek));
          c.rotation = Math.PI + sway;
        }
        c.hitArea = null;
        continue;
      }
      const lobby = spot.kind === 'counter' || spot.kind === 'sofa';
      c.position.set(spot.x, spot.y + spot.up * p.up * p.peek);
      c.scale.set(d.k, d.k * (0.45 + 0.55 * p.up * (lobby ? p.peek : 1)));
      c.rotation = sway;
      // The desk keeps its own tap below the counter top.
      c.hitArea = lobby ? new Rectangle(-25, -d.h - 8, 50, d.h + 8 - DESK_HIDDEN) : null;
      const cover = coverOf.get(spot.id);
      if (cover) cover.visible = true;
    }
  }

  return {
    build,
    update(dt, inView) { director.step(dt, inView); draw(); },
    scare: (uid, roomIndex, meta = null) => {
      scareMeta.set(uid, { skillTriggered: Boolean(meta?.skillTriggered) });
      director.scare(uid, `room${roomIndex}`);
    },
    at: (spotId) => director.list().find((a) => a.spot.id === spotId)?.uid ?? null,
    list: () => director.list(),
  };
}
