// Pixi rendering of the 2D-expandable Modular Haunted Hotel. Reads state, never changes it.
// Features: Central Elevator + Stairs, Animated Walking Paper-Doll Guests, 2D Pan + Zoom Camera, 2D Viewport Culling.
import { Container, Sprite, Texture, TilingSprite, Text, Graphics } from '../../vendor/pixi.min.mjs';
import { glowTexture } from '../../engine/textures.js';
import { createSpring } from '../../engine/spring.js';
import { createPool } from '../../engine/pool.js';
import { bake, sprite, noiseTile, canvas as makeCanvas } from '../art/paint.js';
import * as art from '../art/pieces.js';
import { ROOF_HIDEOUTS } from '../art/roof-hideouts.js';
import { createGhostPeek, roofHideoutSprites, reducedMotion, TAP_SLOP } from './ghost-peek.js';
import { createRoomGuest } from './room-guest.js';
import { SEAT_X } from '../logic/guest-routine.js';
import { themeOverlay, matchSpark } from '../art/themes.js';
import { ghostScareParticle, ghostScareFxStyle } from '../art/ghost-scares.js';
import { shaftSegment, elevatorCabin, wingSlab, roofHalf, centerGable, SHAFT } from '../art/elevator.js';
import { LOBBY, lobbyLeft, lobbyCenter, lobbyRight, lobbyHolidayBunting } from '../art/lobby.js';
import { DEFAULT_MANAGER, normalizeManagerSpec, managerBody, managerHead, managerWarpPuff } from '../art/manager.js';

export const W = 390, H = 600;
export const FONT = '"IBM Plex Sans Thai Looped", "Leelawadee UI", "Thonburi", sans-serif';
export const TITLE_FONT = '"Trirong", "Leelawadee UI", "Thonburi", serif';

// Modular 2D building coordinates (centered around world x = 0)
// 0=F1, 1=F2, 2=F3, 3=VIP, 4=Basement (below Floor G Lobby at y=486)
const FLOOR_Y = [392, 298, 204, 110, 590];
const LOBBY_Y = 486;
// Rooms expand inside-out from central elevator/stairs: innerLeft, innerRight, outerLeft, outerRight
const SLOT_X = [-131, 45, -225, 139];
const ELEV_X = -17;
const STAIRS_X = 19;
const ROOM_W = art.ROOM.w;
const ROOM_H = art.ROOM.h;

const ZOOM_MIN = 0.62;
const ZOOM_MAX = 1.45;
const ZOOM_DEFAULT = 0.92;

const THEME_GLOW = {
  classic: 0xffc978,
  candle: 0xff8b4d,
  musicbox: 0x7cb8ff,
  dollhouse: 0xff9ec6,
  mirror_hall: 0x7ff5d4,
};

export function createScene(world, { onLobbyTap, onRoomTap, onEmptyRoomTap, onGhostTap, peekOptions, guestOptions } = {}) {
  const glowTex = glowTexture();
  const MAX_ROOM_TEX_CACHE = 24;
  const roomTexCache = new Map();

  function getCachedRoomPiece(variant, decor, roomFurnCfg, roomFurnArt, fallbackFurn) {
    if (decor && typeof decor === 'object') {
      if (typeof roomFurnArt?.composeRoom === 'function') {
        const key = `${variant}|${decor.wall ?? ''}|${decor.bed ?? ''}|${decor.lamp ?? ''}|${decor.window ?? ''}|${decor.side ?? ''}|${decor.decor ?? ''}`;
        if (roomTexCache.has(key)) {
          const hit = roomTexCache.get(key);
          roomTexCache.delete(key);
          roomTexCache.set(key, hit);
          return hit;
        }
        const piece = roomFurnArt.composeRoom(decor, variant);
        if (piece) {
          roomTexCache.set(key, piece);
          while (roomTexCache.size > MAX_ROOM_TEX_CACHE) {
            const oldestKey = roomTexCache.keys().next().value;
            const evicted = roomTexCache.get(oldestKey);
            roomTexCache.delete(oldestKey);
            evicted?.texture?.destroy?.(true);
          }
          return piece;
        }
      }
      if (roomFurnCfg?.items?.length) {
        const tierOf = (id) => roomFurnCfg.items.find((it) => it.id === id)?.tier ?? 0;
        const toLv = (t) => Math.min(6, Math.round(t * 1.2));
        const perRoom = {
          bed: toLv(tierOf(decor.bed)),
          lamp: toLv(tierOf(decor.lamp)),
          comfort: toLv(Math.max(tierOf(decor.wall), tierOf(decor.window))),
          decor: toLv(Math.max(tierOf(decor.side), tierOf(decor.decor))),
        };
        return art.room(variant, perRoom);
      }
    }
    return art.room(variant, fallbackFurn);
  }
  const makeGroup = (parent) => {
    const c = parent.addChild(new Container());
    c.isRenderGroup = true;
    return c;
  };

  const bgDeep = makeGroup(world);
  const camera = makeGroup(world);
  const walls = camera.addChild(new Container());
  const lobbyHits = camera.addChild(new Container());
  const roomsLayer = makeGroup(camera);
  const lobbyQueueLayer = makeGroup(camera);
  const shaftActors = makeGroup(camera); // elevator cable + cabin + walking guests
  const ghostLayer = makeGroup(camera);
  const fx = makeGroup(camera);
  const front = makeGroup(world);

  // Diegetic tap hitboxes on Floor G (add counter first so managerDoor sits on top in PixiJS hit-testing)
  if (typeof onLobbyTap === 'function') {
    const doorBox = LOBBY.hitboxes.managerDoor ?? { x: -145, y: 18, w: 46, h: 46 };
    const counterBox = LOBBY.hitboxes.counter;
    for (const [zone, box] of [['counter', counterBox], ['office', doorBox], ['ghost', LOBBY.hitboxes.ghostLounge]]) {
      const hit = lobbyHits.addChild(new Graphics());
      hit.rect(box.x, LOBBY_Y + box.y, box.w, box.h).fill({ color: 0xffffff, alpha: 0.001 });
      hit.eventMode = 'static';
      hit.cursor = 'pointer';
      let downPos = null;
      hit.on('pointerdown', (e) => { downPos = { x: e.global.x, y: e.global.y }; });
      hit.on('pointertap', (e) => {
        if (downPos && Math.hypot(e.global.x - downPos.x, e.global.y - downPos.y) > TAP_SLOP) return;
        onLobbyTap(zone);
      });
    }
  }

  const ghostPeek = createGhostPeek(ghostLayer, { lobbyY: LOBBY_Y, onGhostTap, options: peekOptions });
  // Roof hiding places always answer a tap: the ghost that is out, or the ghost desk when nobody is.
  if (typeof onGhostTap === 'function' && typeof onLobbyTap === 'function') {
    ROOF_HIDEOUTS.forEach((h, i) => {
      const hit = lobbyHits.addChild(new Graphics());
      hit.rect(h.x - 30, h.y - 66, 60, 66).fill({ color: 0xffffff, alpha: 0.001 });
      hit.eventMode = 'static';
      hit.cursor = 'pointer';
      let downPos = null;
      hit.on('pointerdown', (e) => { downPos = { x: e.global.x, y: e.global.y }; });
      hit.on('pointertap', (e) => {
        if (downPos && Math.hypot(e.global.x - downPos.x, e.global.y - downPos.y) > TAP_SLOP) return;
        const uid = ghostPeek.at(`roof${i}`);
        if (uid) onGhostTap(uid); else onLobbyTap('ghost');
      });
    });
  }

  // Paper grain overlay pinned to viewport
  const grain = noiseTile();
  const [gc, gg] = makeCanvas(256, 256, 1);
  gg.drawImage(grain, 0, 0);
  const overlay = world.addChild(new TilingSprite({
    texture: bake('overlay', 256, 256, (g) => g.drawImage(gc, 0, 0)).texture,
    width: W + 160,
    height: H + 160,
  }));
  overlay.position.set(-80, -80);
  overlay.blendMode = 'multiply';
  overlay.alpha = 0.17;

  // ---- bgDeep: wide skies & moonlit hills ----
  const skies = ['dusk', 'night', 'dawn'].map((p) => {
    const s = bgDeep.addChild(sprite(art.sky(p), -150, -420));
    s.scale.set(1.25, 1.15);
    return s;
  });
  const moon = bgDeep.addChild(sprite(art.moon(), 320, 58, 0.5, 0.5));
  const twinkles = [[34, 24], [112, -20], [262, 12], [228, 66], [70, 92], [356, -30], [160, -60], [300, -80], [40, -70]]
    .map(([x, y], i) => bgDeep.addChild(Object.assign(sprite(art.twinkle(), x, y, 0.5, 0.5), { phase: i * 1.7 })));
  const clouds = [[58, 58, 0, 1], [302, 108, 2, 0.8], [212, -40, 1, 0.9], [44, -90, 2, 1]].map(([x, y, kind, k]) => {
    const c = sprite(art.cloud(kind), x, y, 0.5, 0.5);
    c.scale.set(k);
    c.baseX = x;
    return bgDeep.addChild(c);
  });
  const hills = bgDeep.addChild(sprite(art.hills(), -140, 440));
  hills.scale.set(1.25, 1);
  const earth = bgDeep.addChild(sprite(art.earth(), -140, 580));
  earth.scale.set(1.25, 1.35);

  // Night-event screen wash layer (tint + alpha only, zero GPU filters)
  const eventWash = new Graphics();
  eventWash.rect(-40, -40, W + 80, H + 80).fill({ color: 0xffffff, alpha: 1 });
  eventWash.alpha = 0;
  eventWash.eventMode = 'none';
  world.addChildAt(eventWash, world.getChildIndex(front));

  // Foreground shadow-box frame (living dollhouse — no floating title banner)
  const frame = front.addChild(sprite(art.frame(), art.FRAME.x, art.FRAME.y));

  // Elevator cable + brass cabin (persistent in shaftActors)
  const cable = shaftActors.addChild(new Sprite(Texture.WHITE)); // stretched, never redrawn
  cable.anchor.set(0.5, 0);
  cable.tint = 0xd9a94a;
  cable.alpha = 0.75;
  cable.position.set(ELEV_X, FLOOR_Y[3] - 4);
  const cabinContainer = shaftActors.addChild(new Container());
  cabinContainer.addChild(sprite(elevatorCabin(), 0, 0, 0.5, 0.5));
  const cabinBounce = createSpring(0, 180, 12);
  const elevator = {
    y: LOBBY_Y + 50,
    floor: -1, // -1 = Floor G Lobby
    targetFloor: -1,
    dwell: 0,
    queue: [],
  };

  let rooms = [], popping = [], particles = [], floaters = [], lamps = [];
  let lockPadlocks = [], lockHint = null;
  const MAX_LIFE_STEP = 0.05; // seconds, the same limit as one normal frame
  let time = 0, shownRooms = null, moteClock = 0, stepAccum = 0;
  let activeNightEvent = null, eventFxClock = 0, lightningTimer = 4.2, lightningFlash = 0, tourFlashTimer = 2.4, outageFlicker = 1;

  function rainDropTex() {
    return bake('event_rain_drop', 6, 16, (g) => {
      g.strokeStyle = 'rgba(210, 232, 255, 0.92)';
      g.lineWidth = 1.6;
      g.lineCap = 'round';
      g.beginPath();
      g.moveTo(4.2, 2);
      g.lineTo(1.8, 14);
      g.stroke();
    });
  }

  function setNightEvent(eventId) {
    const next = typeof eventId === 'string' && eventId ? eventId : null;
    if (next === activeNightEvent) return;
    activeNightEvent = next;
    eventFxClock = 0;
    lightningFlash = 0;
    lightningTimer = 3.2;
    tourFlashTimer = 1.8;
    outageFlicker = next === 'power_outage' ? 0.3 : 1;
    moon.scale.set(next === 'full_moon' ? 1.24 : 1);
    if (!next) {
      eventWash.alpha = 0;
      eventWash.blendMode = 'normal';
    }
  }

  function miniPadlockTex() {
    const custom = art.miniLock?.() ?? art.brassLock?.() ?? art.padlock?.();
    if (custom) return custom;
    return bake('mini_brass_padlock', 22, 26, (g) => {
      g.fillStyle = 'rgba(22,27,51,0.34)';
      g.beginPath(); g.roundRect(5, 11, 13, 12, 3); g.fill();
      g.strokeStyle = '#e7c16a';
      g.lineWidth = 2.4;
      g.beginPath(); g.arc(11, 10, 4.2, Math.PI, 0); g.stroke();
      g.strokeStyle = '#fff0be';
      g.lineWidth = 0.8;
      g.beginPath(); g.arc(11, 10, 4.2, Math.PI * 1.1, Math.PI * 1.85); g.stroke();
      g.fillStyle = '#d5a349';
      g.beginPath(); g.roundRect(4.5, 10, 13, 11.5, 2.8); g.fill();
      g.strokeStyle = '#fff0be';
      g.lineWidth = 1;
      g.stroke();
      g.fillStyle = '#3b2419';
      g.beginPath(); g.arc(11, 14.8, 1.5, 0, Math.PI * 2); g.fill();
      g.fillRect(10.2, 15.5, 1.6, 3.2);
    });
  }

  function showLockHint(label, yCenter) {
    if (lockHint?.s) {
      if (lockHint.s.parent) lockHint.s.parent.removeChild(lockHint.s);
      lockHint.s.destroy();
    }
    const s = fx.addChild(sprite(art.lockTag(label, FONT), 0, yCenter, 0.5, 0.55));
    s.alpha = 1;
    lockHint = { s, life: 2.0 };
  }
  let camX = 0, camY = 395, camTargetX = 0, camTargetY = 395;
  let camZoom = ZOOM_DEFAULT, camTargetZoom = ZOOM_DEFAULT;
  let panVelX = 0, panVelY = 0;
  let visibleRooms = 0, culledRooms = 0;
  let lastStructureKey = '';

  // Phase B/C: Fast Player Manager Agent (1.7x guest speed, 4 action props, NG+ Warp skill)
  const MANAGER_WALK_SPEED = 116;
  const MANAGER_STAIR_SPEED = 92;
  const managerLayer = makeGroup(camera);
  const mgr = {
    avatar: { ...DEFAULT_MANAGER, gender: 'f', hair: 'bob' },
    action: 'idle',
    pendingAction: 'idle',
    pendingBark: '',
    mood: 'calm',
    warpEnabled: false,
    skill: { id: null, level: 0, auraColor: 0xffdc85, fxColor: 0xffe999 },
    skillPulseClock: 0,
    doll: null,
    aura: null,
    pin: null,
    floor: -1,
    targetFloor: -1,
    x: -142,
    y: LOBBY_Y + 76,
    targetX: -142,
    state: 'idle',
    useStairs: false,
    phase: 0,
    idleTimer: 3.5,
    squash: createSpring(1, 220, 10),
  };

  function setManagerWarp(enabled) {
    mgr.warpEnabled = Boolean(enabled);
  }

  function setManagerSkillVisual(info) {
    const id = info?.id ?? null;
    const level = Number.isFinite(info?.level) ? Math.max(0, Math.floor(info.level)) : 0;
    const parseHex = (v, fb) => {
      if (typeof v === 'number' && Number.isFinite(v)) return v;
      if (typeof v === 'string') {
        const n = Number(v);
        if (Number.isFinite(n)) return n;
      }
      return fb;
    };
    mgr.skill = {
      id: level > 0 ? id : null,
      level: id ? level : 0,
      auraColor: parseHex(info?.auraColor, 0xffdc85),
      fxColor: parseHex(info?.fxColor, 0xffe999),
    };
    if (mgr.aura) {
      mgr.aura.tint = mgr.skill.id ? mgr.skill.auraColor : 0xffdc85;
      const sz = mgr.skill.id ? 54 + mgr.skill.level * 5 : 48;
      mgr.aura.setSize(sz, sz);
    }
    if (mgr.pin) {
      mgr.pin.tint = mgr.skill.id ? mgr.skill.fxColor : 0xffffff;
    }
  }

  function triggerManagerSkillFx(barkText = '', overrideSkillId = null) {
    const skId = overrideSkillId ?? mgr.skill.id;
    if (!skId || !mgr.doll) return false;
    const x = mgr.x;
    const y = mgr.y;
    const fxCol = mgr.skill.fxColor ?? 0xffe999;
    const puff = managerWarpPuff();
    if (skId === 'golden_bell') {
      mgr.squash.value = 1.36;
      burst(x, y - 20, art.slip(), 4, { spread: 85, lift: 72, gravity: 140, life: 0.8, tint: fxCol, scale: 0.95 });
      burst(x, y - 24, art.twinkle(), 5, { spread: 72, lift: 55, gravity: 90, life: 0.65, tint: fxCol });
    } else if (skId === 'spook_aura') {
      mgr.squash.value = 1.3;
      burst(x, y - 16, puff, 4, { spread: 95, lift: 48, gravity: 45, life: 0.72, tint: fxCol, scale: 0.95 });
      burst(x, y - 22, art.twinkle(), 5, { spread: 85, lift: 65, gravity: 70, life: 0.68, tint: fxCol });
    } else if (skId === 'ghost_tea') {
      mgr.squash.value = 1.28;
      burst(x, y - 18, puff, 3, { spread: 64, lift: 55, gravity: -18, life: 0.82, tint: fxCol, scale: 0.82 });
      burst(x, y - 26, art.mote(), 5, { spread: 70, lift: 65, gravity: -22, life: 0.85, tint: fxCol });
    } else if (skId === 'eagle_eye') {
      mgr.squash.value = 1.32;
      burst(x, y - 34, art.twinkle(), 6, { spread: 90, lift: 60, gravity: 55, life: 0.7, tint: fxCol, scale: 1.05 });
      burst(x, y - 22, art.mote(), 3, { spread: 60, lift: 40, gravity: 20, life: 0.65, tint: 0xffe999 });
    } else if (skId === 'master_builder') {
      mgr.squash.value = 1.44;
      burst(x, y - 16, puff, 4, { spread: 90, lift: 62, gravity: 75, life: 0.68, tint: fxCol, scale: 0.92 });
      burst(x, y - 24, art.twinkle(), 7, { spread: 105, lift: 82, gravity: 110, life: 0.75, tint: fxCol });
    }
    if (barkText) float(x, y - 50, barkText, fxCol);
    return true;
  }

  function applyManagerPose(action = mgr.action, mood = mgr.mood) {
    mgr.action = action;
    mgr.mood = mood;
    if (!mgr.doll) return;
    mgr.doll.body.texture = managerBody(mgr.avatar, action).texture;
    mgr.doll.head.texture = managerHead(mgr.avatar, mood).texture;
  }

  function setPlayerAvatar(avatar) {
    mgr.avatar = normalizeManagerSpec({ ...mgr.avatar, ...(avatar ?? {}) });
    clear(managerLayer);
    const wrap = managerLayer.addChild(new Container());
    const aura = wrap.addChild(new Sprite(glowTex));
    aura.anchor.set(0.5);
    aura.position.set(0, -14);
    const auraSz = mgr.skill.id ? 54 + mgr.skill.level * 5 : 48;
    aura.setSize(auraSz, auraSz);
    aura.tint = mgr.skill.id ? mgr.skill.auraColor : 0xffdc85;
    aura.alpha = 0.34;
    aura.blendMode = 'add';

    const c = new Container();
    const body = c.addChild(sprite(managerBody(mgr.avatar, mgr.action), 0, 2, 0.5, 1));
    const head = c.addChild(sprite(managerHead(mgr.avatar, mgr.mood), 0, -17, 0.5, 0.82));
    c.scale.set(1.28);
    wrap.addChild(c);

    const pin = wrap.addChild(sprite(art.twinkle(), 0, -44, 0.5, 0.5));
    pin.scale.set(0.85);
    pin.tint = mgr.skill.id ? mgr.skill.fxColor : 0xffffff;
    wrap.position.set(mgr.x, mgr.y);
    mgr.doll = { wrap, c, body, head };
    mgr.aura = aura;
    mgr.pin = pin;
  }

  function commandManager(task) {
    if (!task) return false;
    let nextFloor = -1;
    let nextX = -142;
    let nextAction = 'idle';
    if (task.type === 'counter') {
      nextFloor = -1;
      nextX = -142;
      nextAction = 'counter';
    } else if (task.type === 'ghost') {
      nextFloor = -1;
      nextX = 132;
      nextAction = 'ghost';
    } else if (task.type === 'floor') {
      nextFloor = task.floor === 'G' ? -1 : Number(task.floor);
      nextX = nextFloor === -1 ? -142 : 0;
      nextAction = 'idle';
    } else if (task.type === 'room') {
      const r = rooms[task.roomIndex];
      if (!r) return false;
      nextFloor = r.floor;
      nextX = r.walk.seatX - (r.guest.routine.lying ? 0 : 18); // beside the bed, not on the sleeper
      nextAction = 'inspect';
    }
    mgr.targetFloor = nextFloor;
    mgr.targetX = nextX;
    mgr.pendingAction = task.action ?? nextAction;
    mgr.pendingBark = typeof task.bark === 'string' ? task.bark : '';
    mgr.idleTimer = 6.5;
    applyManagerPose(mgr.pendingAction, mgr.pendingAction === 'counter' ? 'happy' : 'calm');

    // Phase C: NG+ Warp skill teleports across floors or long distances with paper-swirl puff
    const shouldWarp = mgr.warpEnabled && (mgr.floor !== nextFloor || Math.abs(mgr.x - nextX) > 90 || task.forceWarp);
    if (shouldWarp && mgr.doll) {
      const floorBaseY = (fl) => (fl === -1 ? LOBBY_Y + 76 : (FLOOR_Y[fl] ?? LOBBY_Y) + 77);
      const puff = managerWarpPuff();
      burst(mgr.x, mgr.y - 16, puff, 4, { spread: 75, lift: 50, gravity: 70, life: 0.55 });
      mgr.floor = nextFloor;
      mgr.x = nextX;
      mgr.y = floorBaseY(nextFloor);
      mgr.state = 'idle';
      mgr.idleTimer = 7.5;
      mgr.squash.value = 1.44;
      mgr.doll.c.rotation = 0;
      mgr.doll.wrap.position.set(mgr.x, mgr.y);
      burst(mgr.x, mgr.y - 16, puff, 5, { spread: 85, lift: 65, gravity: 70, life: 0.6 });
      burst(mgr.x, mgr.y - 22, art.twinkle(), 6, { spread: 75, lift: 60, gravity: 110, life: 0.65 });
      if (mgr.skill.id) triggerManagerSkillFx('');
      if (mgr.pendingBark) {
        float(mgr.x, mgr.y - 46, mgr.pendingBark, mgr.skill.id ? mgr.skill.fxColor : 0xffe999);
        mgr.pendingBark = '';
      }
      return true;
    }

    if (mgr.floor === nextFloor) {
      mgr.state = 'to_dest';
    } else {
      mgr.useStairs = (mgr.floor === -1 && nextFloor === 0) || (mgr.floor === 0 && nextFloor === -1);
      mgr.state = 'to_shaft';
    }
    return false;
  }

  const particlePool = createPool(() => new Sprite({ anchor: 0.5 }), 110);
  const floaterPool = createPool(() => {
    const t = new Text({
      text: '',
      style: { fontFamily: FONT, fontSize: 16, fontWeight: '600', fill: 0xffffff, stroke: { color: 0x2a2142, width: 4, join: 'round' }, padding: 6 },
    });
    t.anchor.set(0.5);
    return t;
  }, 24);

  const clear = (c) => c.removeChildren().forEach((child) => child.destroy({ children: true }));

  function guestDoll(id, variant = 0) {
    const c = new Container();
    const body = c.addChild(sprite(art.guestBody(id, variant), 0, 2, 0.5, 1));
    const head = c.addChild(sprite(art.guestHead(id, false, variant), 0, -17, 0.5, 0.82));
    c.scale.set(1.22);
    return { c, body, head };
  }

  function requestElevator(floor) {
    if (!elevator.queue.includes(floor)) elevator.queue.push(floor);
  }

  const WAIT_SLOTS = [-102, -82, -62, -46];

  function sendGuestFromLobby(entry, startX = 0) {
    const g = entry.walk;
    g.state = 'entering';
    g.x = startX;
    g.y = LOBBY_Y + 77;
    // Floor 0 (F1) can walk up stairs from Floor G or take elevator; higher/basement uses elevator
    g.useStairs = entry.floor === 0 && (entry.index % 2 === 1);
    entry.guest.leave();
    entry.guest.c.position.set(g.x, g.y);
  }

  function dispatchGuestCheckIn(roomIndices) {
    const list = Array.isArray(roomIndices) ? roomIndices : [roomIndices];
    const seen = new Set();
    let slot = 0;
    for (const rIdx of list) {
      if (!Number.isInteger(rIdx) || seen.has(rIdx) || !rooms[rIdx]) continue;
      seen.add(rIdx);
      const startX = WAIT_SLOTS[Math.min(slot, WAIT_SLOTS.length - 1)];
      sendGuestFromLobby(rooms[rIdx], startX);
      slot++;
    }
  }

  function buildStaticWalls(floors, roomCount, lobbyTier = 0, isHoliday = false) {
    walls.cacheAsTexture(false);
    clear(walls);

    // Modular pitched roof + center gable above VIP floor
    walls.addChild(sprite(roofHalf(false), -268, 46));
    walls.addChild(sprite(roofHalf(true), 0, 46));
    walls.addChild(sprite(centerGable(), -56, 32));
    walls.addChild(...roofHideoutSprites());

    // Floor G (Grand Lobby) — 3 modular pieces (462x94)
    walls.addChild(sprite(lobbyLeft(lobbyTier), LOBBY.leftX, LOBBY_Y));
    walls.addChild(sprite(lobbyCenter(lobbyTier), LOBBY.centerX, LOBBY_Y));
    walls.addChild(sprite(lobbyRight(lobbyTier), LOBBY.rightX, LOBBY_Y));
    if (isHoliday) {
      walls.addChild(sprite(lobbyHolidayBunting(), LOBBY.leftX, LOBBY_Y + 6));
      walls.addChild(sprite(lobbyHolidayBunting(), LOBBY.rightX, LOBBY_Y + 6));
    }

    let index = 0;
    FLOOR_Y.forEach((y, floor) => {
      const isBase = floor === 4;
      // Left & right wing slabs
      walls.addChild(sprite(wingSlab(isBase), -231, y));
      walls.addChild(sprite(wingSlab(isBase), 39, y));
      // Central elevator + stairs shaft segment
      walls.addChild(sprite(shaftSegment(isBase), -SHAFT.w / 2, y));

      for (let slotInFloor = 0; slotInFloor < 4; slotInFloor++) {
        const slot = index++;
        const x = SLOT_X[slotInFloor];
        const variant = (slotInFloor + floor * 3) % 4;
        const owned = floors[floor] && slot < roomCount;
        walls.addChild(sprite(art.roomFrame(isBase), x - 5, y - 5));
        if (!owned) {
          walls.addChild(sprite(floors[floor] ? art.emptyRoom(variant) : art.boarded(variant), x, y));
        }
      }
    });
    walls.cacheAsTexture(true);
  }

  // Rebuild dynamic rooms, themes, guests & ghosts. Re-bakes static walls ONLY when structure changes.
  function build({
    roomCount, open, luxury, furniture = null, lobbyTier = 0, isHoliday = false,
    counterQueue = null, counterQueueCount = 0, roomGuests = null, guestTiers = [],
    roomThemes = [], roomDecor = null, roomFurnCfg = null, roomFurnArt = null, ghostRoster = [],
  }) {
    const floors = [true, open.has('floor2'), open.has('floor3'), open.has('floor4_vip'), open.has('basement')];
    const structureKey = `${roomCount}:${floors.map(Number).join('')}:${lobbyTier}:${isHoliday ? 1 : 0}`;
    if (structureKey !== lastStructureKey) {
      buildStaticWalls(floors, roomCount, lobbyTier, isHoliday);
      lastStructureKey = structureKey;
    }

    // Preserve existing walking states if room count didn't reset
    const prevWalks = new Map(rooms.map((r) => [r.index, r.walk]));
    const prevGuests = new Map(rooms.map((r) => [r.index, r.guest]));

    clear(roomsLayer);
    clear(lobbyQueueLayer);

    // Show waiting guests queued on the Floor G lobby carpet rug (matching counterQueue 1:1)
    if (Array.isArray(counterQueue)) {
      const qVis = Math.min(WAIT_SLOTS.length, counterQueue.length);
      for (let qi = 0; qi < qVis; qi++) {
        const entry = counterQueue[qi];
        const gId = entry?.guestTier ?? guestTiers[entry?.roomIndex ?? qi] ?? 'guest_normal';
        const gVar = Number.isInteger(entry?.variant) ? entry.variant : ((qi + 1) % (art.GUEST_VARIANTS || 1));
        const doll = guestDoll(gId, gVar);
        doll.c.position.set(WAIT_SLOTS[qi], LOBBY_Y + 78);
        lobbyQueueLayer.addChild(doll.c);
      }
    } else {
      const qVis = Math.min(WAIT_SLOTS.length, counterQueueCount | 0);
      for (let qi = 0; qi < qVis; qi++) {
        const gId = guestTiers[qi % Math.max(1, guestTiers.length)] ?? 'guest_normal';
        const doll = guestDoll(gId, (qi + 1) % (art.GUEST_VARIANTS || 1));
        doll.c.position.set(WAIT_SLOTS[qi], LOBBY_Y + 78);
        lobbyQueueLayer.addChild(doll.c);
      }
    }
    // Remove only guest dolls from shaftActors (keep cable + cabinContainer)
    for (const r of rooms) {
      if (r.guest?.c?.parent) r.guest.c.parent.removeChild(r.guest.c);
      r.guest?.c?.destroy({ children: true });
    }
    rooms = []; popping = []; lamps = []; lockPadlocks = [];
    if (lockHint?.s) {
      if (lockHint.s.parent) lockHint.s.parent.removeChild(lockHint.s);
      lockHint.s.destroy();
      lockHint = null;
    }

    let index = 0;
    const openRooms = [], closedRooms = [];
    FLOOR_Y.forEach((y, floor) => {
      for (let slotInFloor = 0; slotInFloor < 4; slotInFloor++) {
        const slot = index++;
        const x = SLOT_X[slotInFloor];
        const variant = (slotInFloor + floor * 3) % 4;
        const owned = floors[floor] && slot < roomCount;
        if (!owned) {
          if (!floors[floor]) closedRooms.push({ id: slot, x, y, floor });
          else if (typeof onEmptyRoomTap === 'function') {
            const hit = roomsLayer.addChild(new Graphics());
            hit.rect(x, y, ROOM_W, ROOM_H).fill({ color: 0xffffff, alpha: 0.001 });
            hit.eventMode = 'static';
            hit.cursor = 'pointer';
            let downPos = null;
            hit.on('pointerdown', (e) => { downPos = { x: e.global.x, y: e.global.y }; });
            hit.on('pointertap', (e) => {
              if (downPos && Math.hypot(e.global.x - downPos.x, e.global.y - downPos.y) > TAP_SLOP) return;
              onEmptyRoomTap();
            });
          }
          continue;
        }

        const roomIdx = rooms.length;
        openRooms.push({ id: roomIdx, x, y, floor });
        const roomGroup = new Container();
        roomGroup.position.set(x + ROOM_W / 2, y + ROOM_H);

        const decor = Array.isArray(roomDecor) ? roomDecor[roomIdx] : null;
        const view = sprite(getCachedRoomPiece(variant, decor, roomFurnCfg, roomFurnArt, furniture ?? luxury), -ROOM_W / 2, -ROOM_H);
        roomGroup.addChild(view);

        const themeId = roomThemes[roomIdx] ?? 'classic';
        const ov = themeOverlay(themeId);
        if (ov) roomGroup.addChild(sprite(ov, -ROOM_W / 2, -ROOM_H));

        if (typeof onRoomTap === 'function') {
          const hit = new Graphics();
          hit.rect(-ROOM_W / 2, -ROOM_H, ROOM_W, ROOM_H).fill({ color: 0xffffff, alpha: 0.001 });
          hit.eventMode = 'static';
          hit.cursor = 'pointer';
          let downPos = null;
          hit.on('pointerdown', (e) => { downPos = { x: e.global.x, y: e.global.y }; });
          hit.on('pointertap', (e) => {
            if (downPos && Math.hypot(e.global.x - downPos.x, e.global.y - downPos.y) > TAP_SLOP) return;
            onRoomTap(roomIdx);
          });
          roomGroup.addChild(hit);
        }

        const bedLayer = roomGroup.addChild(new Container()); // the sleeping guest, in room pixels
        bedLayer.position.set(-ROOM_W / 2, -ROOM_H);
        bedLayer.eventMode = 'none';

        const glow = new Sprite(glowTex);
        glow.anchor.set(0.5);
        glow.position.set(3, -ROOM_H + 24);
        glow.setSize(82, 82);
        glow.tint = THEME_GLOW[themeId] ?? THEME_GLOW.classic;
        glow.blendMode = 'add';
        roomGroup.addChild(glow);
        lamps.push({ glow, base: (themeId === 'classic' ? 0.14 : 0.24) + luxury * 0.022, phase: slot * 2.1, roomIdx });

        roomsLayer.addChild(roomGroup);

        const rg = Array.isArray(roomGuests) ? roomGuests[roomIdx] : null;
        const guestId = rg?.guestTier ?? guestTiers[roomIdx] ?? 'guest_normal';
        const guestVariant = Number.isInteger(rg?.variant)
          ? rg.variant
          : ((slotInFloor + floor * 3) % (art.GUEST_VARIANTS || 1));
        const guest = createRoomGuest({
          id: guestId, variant: guestVariant, bed: decor?.bed, seed: roomIdx, roomLayer: bedLayer, options: guestOptions, keep: prevGuests.get(roomIdx),
        });
        const seatX = x + SEAT_X;
        const seatY = y + 77;
        const prev = prevWalks.get(roomIdx);
        const walk = prev && prev.floor === floor
          ? { ...prev, seatX, seatY }
          : { state: 'in_room', x: seatX, y: seatY, floor, useStairs: false, seatX, seatY };
        guest.c.position.set(walk.x, walk.y);
        shaftActors.addChild(guest.c);

        const entry = {
          index: roomIdx,
          floor,
          x: x + ROOM_W / 2,
          y: y + 40,
          worldX: x + ROOM_W / 2,
          worldY: y,
          container: roomGroup,
          guest,
          walk,
        };
        rooms.push(entry);

        if (shownRooms !== null && rooms.length > shownRooms) {
          const pop = createSpring(0, 140, 10);
          pop.target = 1;
          roomGroup.scale.y = 0;
          popping.push({ room: roomGroup, pop });
          burst(entry.x, entry.y, art.twinkle(), 12);
          sendGuestFromLobby(entry);
        }
      }
      if (!floors[floor]) {
        const label = floor === 4 ? 'ชั้นใต้ดิน เปิดเมื่อส่งงวด 4' : `ชั้น ${floor + 1} เปิดเมื่อส่งงวด ${floor}`;
        const pad = roomsLayer.addChild(sprite(miniPadlockTex(), 0, y + ROOM_H / 2 + 2, 0.5, 0.5));
        const padEntry = { s: pad, wiggle: 0 };
        lockPadlocks.push(padEntry);

        const hit = roomsLayer.addChild(new Graphics());
        hit.rect(-230, y, 460, ROOM_H).fill({ color: 0xffffff, alpha: 0.001 });
        hit.eventMode = 'static';
        hit.cursor = 'pointer';
        let downPos = null;
        hit.on('pointerdown', (e) => { downPos = { x: e.global.x, y: e.global.y }; });
        hit.on('pointertap', (e) => {
          if (downPos && Math.hypot(e.global.x - downPos.x, e.global.y - downPos.y) > TAP_SLOP) return;
          padEntry.wiggle = 0.36;
          showLockHint(label, y + ROOM_H / 2);
        });
      }
    });

    // On initial load, send up to 2 guests through the lobby/elevator/stairs so the hotel immediately comes alive!
    if (shownRooms === null && rooms.length) {
      const walkers = rooms.filter((r) => r.floor > 0).slice(0, 2);
      if (!walkers.length && rooms.length) walkers.push(rooms[0]);
      for (const w of walkers) sendGuestFromLobby(w);
    }

    // Free ghosts peek from the roof and lobby, floor ghosts from the ceilings of their floor, resting ones behind the sofa.
    ghostPeek.build({ roster: ghostRoster, floors, rooms: openRooms, closed: closedRooms, tier: lobbyTier });

    shownRooms = rooms.length;
    applyCameraAndCulling();
  }

  function startNightWalk() {
    if (!rooms.length) return;
    // Pick up to 3 rooms to arrive via lobby/elevator/stairs at night start
    const count = Math.min(3, rooms.length);
    for (let i = 0; i < count; i++) {
      const pick = rooms[(Math.floor(time) + i * 3) % rooms.length];
      if (pick.walk.state === 'in_room') sendGuestFromLobby(pick);
    }
  }

  function clampCamera() {
    camTargetZoom = Math.max(ZOOM_MIN, Math.min(ZOOM_MAX, camTargetZoom));
    const maxPanX = Math.max(0, 270 - (W / 2) / camTargetZoom);
    camTargetX = Math.max(-maxPanX, Math.min(maxPanX, camTargetX));
    camTargetY = Math.max(175, Math.min(565, camTargetY));
  }

  function applyCameraAndCulling() {
    camera.scale.set(camZoom);
    camera.position.set(W / 2 - camX * camZoom, H / 2 - camY * camZoom);

    // Subtle parallax on sky & hills
    bgDeep.x = -camX * 0.14;
    bgDeep.y = -(camY - 335) * 0.18;

    // 2D Viewport Culling (X and Y axes)
    const halfW = (W / 2) / camZoom + 55;
    const halfH = (H / 2) / camZoom + 55;
    const minX = camX - halfW, maxX = camX + halfW;
    const minY = camY - halfH, maxY = camY + halfH;

    let vis = 0, culled = 0;
    for (const r of rooms) {
      const inView = (r.worldX + ROOM_W / 2) >= minX && (r.worldX - ROOM_W / 2) <= maxX &&
                     (r.worldY + ROOM_H) >= minY && r.worldY <= maxY;
      r.container.visible = inView;
      if (inView) vis++; else culled++;
    }
    visibleRooms = vis;
    culledRooms = culled;
  }

  // True when a hiding place is really on screen, not just inside the culling margin.
  function spotInView(spot, margin = -12) {
    return Math.abs(spot.x - camX) < W / 2 / camZoom + margin && Math.abs(spot.y - camY) < H / 2 / camZoom + margin;
  }

  function panBy(dx, dy) {
    camTargetX -= dx / camZoom;
    camTargetY -= dy / camZoom;
    panVelX = (-dx / camZoom) * 0.35;
    panVelY = (-dy / camZoom) * 0.35;
    clampCamera();
  }

  function setZoom(nextZoom, anchorScreenX = W / 2, anchorScreenY = H / 2) {
    const clamped = Math.max(ZOOM_MIN, Math.min(ZOOM_MAX, nextZoom));
    // Keep world point under anchor steady when zooming
    const wx = camTargetX + (anchorScreenX - W / 2) / camTargetZoom;
    const wy = camTargetY + (anchorScreenY - H / 2) / camTargetZoom;
    camTargetZoom = clamped;
    camTargetX = wx - (anchorScreenX - W / 2) / camTargetZoom;
    camTargetY = wy - (anchorScreenY - H / 2) / camTargetZoom;
    panVelX = panVelY = 0;
    clampCamera();
  }

  function zoomBy(factor, ax = W / 2, ay = H / 2) {
    setZoom(camTargetZoom * factor, ax, ay);
  }

  function toggleOverview() {
    if (camTargetZoom > 0.78) {
      camTargetZoom = ZOOM_MIN;
      camTargetX = 0;
      camTargetY = 365;
    } else {
      camTargetZoom = ZOOM_DEFAULT;
      camTargetX = 0;
      camTargetY = 415;
    }
    panVelX = panVelY = 0;
    clampCamera();
    return camTargetZoom <= 0.78;
  }

  function focusFloor(floor) {
    if (floor === 'G' || floor === -1) {
      camTargetY = LOBBY_Y + 47;
    } else {
      const fy = FLOOR_Y[floor] ?? FLOOR_Y[0];
      camTargetY = fy + ROOM_H / 2;
    }
    panVelX = panVelY = 0;
    clampCamera();
  }

  function burst(x, y, entry, count, { spread = 120, lift = 90, gravity = 220, life = 0.8, tint = 0xffffff, scale = 1 } = {}) {
    for (let i = 0; i < count; i++) {
      const p = particlePool.take();
      if (!p) return;
      p.texture = entry.texture;
      p.position.set(x, y);
      p.rotation = Math.random() * 6;
      p.alpha = 1;
      p.tint = tint;
      p.scale.set(scale);
      fx.addChild(p);
      particles.push({ p, vx: (Math.random() - 0.5) * spread, vy: -30 - Math.random() * lift, spin: (Math.random() - 0.5) * 6, gravity, life });
    }
  }

  function float(x, y, text, color) {
    const t = floaterPool.take();
    if (!t) return;
    t.text = text;
    t.style.fill = color;
    const halfViewW = Math.max(40, (W / 2 - 26) / camZoom);
    const halfTextW = Math.min(72, (t.width || 60) * 0.5);
    const clampedX = Math.max(camX - halfViewW + halfTextW, Math.min(camX + halfViewW - halfTextW, x));
    t.position.set(clampedX, y);
    t.alpha = 1;
    fx.addChild(t);
    floaters.push({ t, life: 1.35 });
  }

  // The ghost drops from the room's ceiling with its signature pose & particle prop; off-screen rooms skip particle spawns.
  function scare(roomIndex, ghostUid, label, matched = false, meta = null) {
    const room = rooms[roomIndex];
    if (!room) return;
    const ghostType = meta?.ghostType ?? 'ghost_basic';
    const skillTriggered = Boolean(meta?.skillTriggered);
    const skillTag = meta?.skillTag ?? '';
    ghostPeek.scare(ghostUid, roomIndex, { skillTriggered });
    room.guest.scare(room.walk.state === 'in_room');
    if (room.container.visible) {
      const fxStyle = ghostScareFxStyle(ghostType, { matched, skillTriggered });
      const propEntry = ghostScareParticle(ghostType) ?? art.puff();
      burst(room.x + 14, room.y + 4, propEntry, fxStyle.count, {
        spread: fxStyle.spread,
        lift: fxStyle.lift,
        gravity: fxStyle.gravity,
        life: fxStyle.life,
        tint: fxStyle.tint,
        scale: fxStyle.scale,
      });
      if (matched) burst(room.x + 14, room.y + 4, matchSpark(), 2, { spread: 90, lift: 75, gravity: 160, life: 0.65 });
      float(room.x, room.y - 16, matched ? `${label} !` : label, matched ? 0xffe985 : (fxStyle.floatColor ?? 0xc9ffe4));
      if (skillTriggered && skillTag) {
        float(room.x, room.y - 30, skillTag, fxStyle.floatColor ?? 0xffe985);
      }
    }
    cabinBounce.kick((Math.random() - 0.5) * (matched || skillTriggered ? 0.65 : 0.45));
  }

  function payday(text) {
    for (const r of rooms) {
      if (r.container.visible) burst(r.x, r.y + 10, art.slip(), 2, { spread: 60, lift: 70, gravity: 90, life: 1.2 });
    }
    float(camX, camY - 120 / camZoom, text, 0xffe3a0);
  }

  let nightProgress = 0;
  function setTime(p) {
    nightProgress = p;
    const smooth = (a, b) => Math.max(0, Math.min(1, (p - a) / (b - a)));
    skies[0].alpha = 1;
    skies[1].alpha = smooth(0.02, 0.24);
    skies[2].alpha = smooth(0.74, 1);
    // A fully clear sky, or one behind a solid sky, still costs a whole screen of drawing.
    const solid = skies[2].alpha === 1 ? 2 : skies[1].alpha === 1 ? 1 : 0;
    skies.forEach((s, i) => { s.visible = i >= solid && s.alpha > 0; });
    moon.y = 62 - Math.sin(p * Math.PI) * 22;
  }

  function updateElevatorAndGuests(dt, steppedTick) {
    // 1. Update Elevator cabin (-1 = Floor G Lobby)
    const floorTopY = (fl) => (fl === -1 ? LOBBY_Y : (FLOOR_Y[fl] ?? LOBBY_Y));
    const targetY = floorTopY(elevator.targetFloor) + 50;
    const dy = targetY - elevator.y;
    if (Math.abs(dy) > 1.5) {
      const speed = 135;
      elevator.y += Math.sign(dy) * Math.min(Math.abs(dy), speed * dt);
      elevator.dwell = 0;
    } else {
      if (elevator.floor !== elevator.targetFloor) {
        elevator.floor = elevator.targetFloor;
        cabinBounce.kick(26);
      }
      elevator.y = targetY;
      elevator.dwell += dt;
      // Pick next queued floor after brief door pause
      if (elevator.dwell > 0.65 && elevator.queue.length) {
        elevator.targetFloor = elevator.queue.shift();
        elevator.dwell = 0;
      }
    }
    const bounce = cabinBounce.step(dt);
    cabinContainer.position.set(ELEV_X, elevator.y + bounce * 0.15);

    // Draw elevator suspension cable from top of shaft to cabin roof
    cable.setSize(1.5, Math.max(1, cabinContainer.y - 24 - cable.y));

    // 2. Update Walking Guests
    const walkSpeed = 68, reduced = reducedMotion();
    for (const r of rooms) {
      const w = r.walk;
      const g = r.guest;
      const oldX = w.x;
      let moving = false;

      if (w.state === 'entering') {
        const destX = w.useStairs ? STAIRS_X : ELEV_X;
        const dx = destX - w.x;
        if (Math.abs(dx) > 2) {
          w.x += Math.sign(dx) * Math.min(Math.abs(dx), walkSpeed * dt);
          moving = true;
        } else if (w.useStairs) {
          w.state = 'walking_stairs';
        } else {
          w.state = 'waiting_elev';
          requestElevator(-1);
        }
      } else if (w.state === 'waiting_elev') {
        if (elevator.floor === -1 && Math.abs(elevator.y - (LOBBY_Y + 50)) < 3) {
          w.state = 'riding';
          requestElevator(r.floor);
        } else {
          requestElevator(-1);
        }
      } else if (w.state === 'riding') {
        w.x = ELEV_X;
        w.y = cabinContainer.y + 22;
        if (elevator.floor === r.floor && Math.abs(elevator.y - (FLOOR_Y[r.floor] + 50)) < 3) {
          w.y = FLOOR_Y[r.floor] + 77;
          w.state = 'walking_hall';
        }
      } else if (w.state === 'walking_stairs') {
        const destY = FLOOR_Y[r.floor] + 77;
        const sdy = destY - w.y;
        if (Math.abs(sdy) > 2) {
          w.y += Math.sign(sdy) * Math.min(Math.abs(sdy), 54 * dt);
          w.x = STAIRS_X + Math.sin(w.y * 0.14) * 6;
          moving = true;
        } else {
          w.y = destY;
          w.state = 'walking_hall';
        }
      } else if (w.state === 'walking_hall') {
        const dx = w.seatX - w.x;
        if (Math.abs(dx) > 2) {
          w.x += Math.sign(dx) * Math.min(Math.abs(dx), walkSpeed * dt);
          moving = true;
        } else {
          w.x = w.seatX;
          w.y = w.seatY;
          w.state = 'in_room';
        }
      }

      // Poses change on the 14 FPS paper-doll clock, and only for guests on screen.
      const inRoom = w.state === 'in_room';
      if (Math.abs(w.x - oldX) > 0.05) w.dir = Math.sign(w.x - oldX);
      g.step(dt, nightProgress, { inRoom, moving, dir: w.dir || 1 });
      if (steppedTick || w.state === 'riding') {
        const x = inRoom ? w.seatX - SEAT_X + (reduced ? Math.min(SEAT_X, g.routine.x) : g.routine.x) : w.x;
        g.c.position.set(x, w.y);
        g.c.visible = inRoom ? r.container.visible : spotInView({ x: w.x, y: w.y - 20 }, 55);
      }
      if (steppedTick && g.c.visible) g.draw(inRoom, time, reduced);
    }

    // 3. Update Fast Player Manager Agent (1.7x guest speed + auto-patrol)
    if (mgr.doll) {
      let moving = false;
      const floorBaseY = (fl) => (fl === -1 ? LOBBY_Y + 76 : (FLOOR_Y[fl] ?? LOBBY_Y) + 77);
      if (mgr.state === 'idle') {
        mgr.idleTimer -= dt;
        if (mgr.idleTimer <= 0 && rooms.length) {
          if (mgr.floor !== -1) {
            commandManager({ type: 'counter' });
          } else {
            const pickIdx = Math.floor(time * 7) % rooms.length;
            commandManager({ type: 'room', roomIndex: pickIdx });
          }
        }
      } else if (mgr.state === 'to_shaft') {
        const destX = mgr.useStairs ? STAIRS_X : ELEV_X;
        const dx = destX - mgr.x;
        if (Math.abs(dx) > 2) {
          mgr.x += Math.sign(dx) * Math.min(Math.abs(dx), MANAGER_WALK_SPEED * dt);
          moving = true;
        } else if (mgr.useStairs) {
          mgr.state = 'walking_stairs';
        } else {
          mgr.state = 'waiting_elev';
          requestElevator(mgr.floor);
        }
      } else if (mgr.state === 'waiting_elev') {
        if (elevator.floor === mgr.floor && Math.abs(elevator.y - (floorTopY(mgr.floor) + 50)) < 3) {
          mgr.state = 'riding';
          requestElevator(mgr.targetFloor);
        } else {
          requestElevator(mgr.floor);
        }
      } else if (mgr.state === 'riding') {
        mgr.x = ELEV_X;
        mgr.y = cabinContainer.y + 22;
        if (elevator.floor === mgr.targetFloor && Math.abs(elevator.y - (floorTopY(mgr.targetFloor) + 50)) < 3) {
          mgr.floor = mgr.targetFloor;
          mgr.y = floorBaseY(mgr.floor);
          mgr.state = 'to_dest';
        }
      } else if (mgr.state === 'walking_stairs') {
        const destY = floorBaseY(mgr.targetFloor);
        const sdy = destY - mgr.y;
        if (Math.abs(sdy) > 2) {
          mgr.y += Math.sign(sdy) * Math.min(Math.abs(sdy), MANAGER_STAIR_SPEED * dt);
          mgr.x = STAIRS_X + Math.sin(mgr.y * 0.14) * 5;
          moving = true;
        } else {
          mgr.floor = mgr.targetFloor;
          mgr.y = destY;
          mgr.state = 'to_dest';
        }
      } else if (mgr.state === 'to_dest') {
        const dx = mgr.targetX - mgr.x;
        if (Math.abs(dx) > 2) {
          mgr.x += Math.sign(dx) * Math.min(Math.abs(dx), MANAGER_WALK_SPEED * dt);
          moving = true;
        } else {
          mgr.x = mgr.targetX;
          mgr.y = floorBaseY(mgr.floor);
          mgr.state = 'idle';
          mgr.idleTimer = 7.5;
          mgr.squash.value = 1.32;
          applyManagerPose(mgr.pendingAction, mgr.pendingAction === 'counter' ? 'happy' : 'calm');
          if (mgr.skill.id) {
            triggerManagerSkillFx('');
          } else {
            burst(mgr.x, mgr.y - 18, art.twinkle(), 5, { spread: 65, lift: 55, gravity: 110, life: 0.65 });
          }
          if (mgr.pendingBark) {
            float(mgr.x, mgr.y - 46, mgr.pendingBark, mgr.skill.id ? mgr.skill.fxColor : 0xffe999);
            mgr.pendingBark = '';
          }
        }
      }

      const ms = mgr.squash.step(dt);
      if (steppedTick) {
        if (moving) {
          mgr.phase += 1.05;
          mgr.doll.c.rotation = Math.sin(mgr.phase) * 0.1;
          mgr.doll.wrap.position.set(mgr.x, mgr.y - Math.abs(Math.sin(mgr.phase)) * 3.8);
        } else {
          mgr.doll.c.rotation = 0;
          mgr.doll.wrap.position.set(mgr.x, mgr.y);
        }
      } else if (mgr.state === 'riding') {
        mgr.doll.wrap.position.set(mgr.x, mgr.y);
      }
      mgr.doll.c.scale.set((2 - ms) * 1.28, ms * 1.28);
      mgr.doll.head.rotation = Math.sin(time * 2.1) * 0.05;
      if (mgr.pin) mgr.pin.y = -44 + Math.sin(time * 3.6) * 2.5;
      if (mgr.aura) {
        const baseA = mgr.skill.id ? 0.34 + mgr.skill.level * 0.04 : 0.28;
        mgr.aura.alpha = baseA + Math.sin(time * (mgr.skill.id ? 3.4 : 2.8)) * 0.08;
      }
      if (mgr.skill.id && mgr.state !== 'riding') {
        mgr.skillPulseClock += dt;
        if (mgr.skillPulseClock >= 7.5) {
          mgr.skillPulseClock = 0;
          const fxCol = mgr.skill.fxColor ?? 0xffe999;
          const entry = mgr.skill.id === 'golden_bell'
            ? art.slip()
            : (mgr.skill.id === 'spook_aura' || mgr.skill.id === 'ghost_tea' ? managerWarpPuff() : art.twinkle());
          burst(mgr.x, mgr.y - 20, entry, 2, { spread: 56, lift: 42, gravity: mgr.skill.id === 'ghost_tea' ? -15 : 55, life: 0.65, tint: fxCol, scale: 0.78 });
        }
      }
    }
  }

  // speed: how fast guests, ghosts, the manager and the elevator live. Camera, weather, particles and
  // floating numbers stay in real time, so dragging feels the same and the numbers stay readable.
  function update(dt, speed = 1) {
    time += dt;
    // Smooth 2D camera pan + inertia + zoom
    if (Math.abs(panVelX) > 0.15 || Math.abs(panVelY) > 0.15) {
      camTargetX += panVelX;
      camTargetY += panVelY;
      const damp = Math.pow(0.04, dt);
      panVelX *= damp;
      panVelY *= damp;
      clampCamera();
    } else {
      panVelX = panVelY = 0;
    }

    const lerp = Math.min(1, dt * 13);
    const moved = Math.abs(camTargetX - camX) > 0.05 || Math.abs(camTargetY - camY) > 0.05 || Math.abs(camTargetZoom - camZoom) > 0.001;
    camX += (camTargetX - camX) * lerp;
    camY += (camTargetY - camY) * lerp;
    camZoom += (camTargetZoom - camZoom) * lerp;
    if (moved) applyCameraAndCulling();

    // Stepped 14 FPS clock for paper-doll walk feel
    const lifeDt = dt * speed;
    const lifeSteps = Math.max(1, Math.ceil(lifeDt / MAX_LIFE_STEP - 0.01));
    stepAccum += lifeDt;
    const steppedTick = stepAccum >= 1 / 14;
    if (steppedTick) stepAccum %= 1 / 14;

    // Small steps keep walkers and springs exact at high speed. Poses are drawn once, on the last step.
    for (let i = 1; i <= lifeSteps; i++) updateElevatorAndGuests(lifeDt / lifeSteps, steppedTick && i === lifeSteps);

    const reduced = reducedMotion();
    if (activeNightEvent === 'power_outage') {
      outageFlicker = reduced
        ? 0.28
        : (Math.sin(time * 9.5) * Math.sin(time * 3.7) > 0.72 ? 0.12 : 0.28 + Math.sin(time * 2.4) * 0.05);
      eventWash.tint = 0x0c1026;
      eventWash.blendMode = 'normal';
      eventWash.alpha = 0.24 + (0.28 - outageFlicker) * 0.3;
    } else if (activeNightEvent === 'thunderstorm') {
      outageFlicker = 1;
      eventFxClock += dt;
      const rainStep = reduced ? 0.24 : 0.075;
      if (eventFxClock >= rainStep) {
        eventFxClock = 0;
        const halfW = (W / 2) / camZoom + 24;
        const topY = camY - (H / 2) / camZoom - 12;
        const dropCount = reduced ? 1 : (camZoom < 0.8 ? 1 : 2);
        const dropTex = rainDropTex();
        for (let i = 0; i < dropCount; i++) {
          const p = particlePool.take();
          if (!p) break;
          p.texture = dropTex.texture;
          p.position.set(camX + (Math.random() - 0.5) * halfW * 2.2, topY + Math.random() * 24);
          p.rotation = 0.22;
          p.alpha = 0.65;
          p.tint = 0xd6e9ff;
          p.scale.set(0.85 + Math.random() * 0.35);
          fx.addChild(p);
          particles.push({ p, vx: -52, vy: 220 + Math.random() * 60, spin: 0, gravity: 10, life: 1.5 });
        }
      }
      if (!reduced) {
        lightningTimer -= dt;
        if (lightningTimer <= 0) {
          lightningFlash = 0.2;
          lightningTimer = 4.6 + Math.random() * 3.4;
        }
        lightningFlash = Math.max(0, lightningFlash - dt * 0.85);
        eventWash.tint = 0xdceaff;
        eventWash.blendMode = 'screen';
        eventWash.alpha = lightningFlash;
      } else {
        eventWash.tint = 0x162040;
        eventWash.blendMode = 'normal';
        eventWash.alpha = 0.08;
      }
    } else if (activeNightEvent === 'full_moon') {
      outageFlicker = 1;
      eventWash.tint = 0x9ecbff;
      eventWash.blendMode = 'screen';
      eventWash.alpha = 0.14 + (reduced ? 0 : Math.sin(time * 1.4) * 0.025);
      eventFxClock += dt;
      if (eventFxClock >= (reduced ? 2.4 : 1.3) && rooms.length) {
        eventFxClock = 0;
        const visible = rooms.filter((r) => r.container.visible);
        if (visible.length) {
          const r = visible[Math.floor(Math.random() * visible.length)];
          burst(r.x + (Math.random() - 0.5) * 44, r.y + (Math.random() - 0.5) * 20, art.twinkle(), 1, {
            spread: 24, lift: 18, gravity: -8, life: 1.3, tint: 0xcbe6ff, scale: 0.72,
          });
        }
      }
    } else if (activeNightEvent === 'ghost_tour') {
      outageFlicker = 1;
      tourFlashTimer -= dt;
      if (tourFlashTimer <= 0 && rooms.length) {
        tourFlashTimer = reduced ? 3.8 : (1.9 + Math.random() * 1.6);
        const visible = rooms.filter((r) => r.container.visible);
        if (visible.length) {
          const r = visible[Math.floor(Math.random() * visible.length)];
          burst(r.x + (Math.random() - 0.5) * 28, r.y + 4, matchSpark(), reduced ? 1 : 3, {
            spread: 58, lift: 44, gravity: 60, life: 0.48, tint: 0xf4fbff, scale: 0.9,
          });
          if (!reduced) lightningFlash = 0.11;
        }
      }
      lightningFlash = Math.max(0, lightningFlash - dt * 0.9);
      eventWash.tint = 0xf0f8ff;
      eventWash.blendMode = 'screen';
      eventWash.alpha = reduced ? 0 : lightningFlash;
    } else if (activeNightEvent === 'long_weekend') {
      outageFlicker = 1;
      eventWash.tint = 0xffd584;
      eventWash.blendMode = 'screen';
      eventWash.alpha = 0.06;
      eventFxClock += dt;
      if (eventFxClock >= (reduced ? 1.8 : 0.85) && spotInView({ x: 0, y: LOBBY_Y + 45 }, 170)) {
        eventFxClock = 0;
        burst((Math.random() - 0.5) * 260, LOBBY_Y + 26 + Math.random() * 44, art.twinkle(), 1, {
          spread: 32, lift: 28, gravity: -10, life: 1.25, tint: 0xffe194, scale: 0.78,
        });
      }
    } else {
      outageFlicker = 1;
      eventWash.alpha = 0;
    }

    eventWash.visible = eventWash.alpha > 0;

    for (const l of lamps) {
      if (rooms[l.roomIdx]?.container.visible) {
        l.glow.alpha = (l.base + Math.sin(time * 3 + l.phase) * 0.02) * outageFlicker;
      }
    }
    popping = popping.filter(({ room, pop }) => {
      room.scale.y = pop.step(dt);
      return Math.abs(1 - pop.value) > 0.01 || Math.abs(pop.velocity) > 0.05 ? true : ((room.scale.y = 1), false);
    });
    ghostPeek.update(lifeDt, (spot) => spotInView(spot));
    twinkles.forEach((t) => { const k = 0.75 + Math.sin(time * 2 + t.phase) * 0.25; t.scale.set(k); t.alpha = k; });
    clouds.forEach((c, i) => { c.x = c.baseX + Math.sin(time * 0.11 + i * 2) * 14; });

    // Dust motes (reduced when zoomed out for mobile LOD)
    const moteInterval = camZoom < 0.8 ? 1.4 : 0.7;
    if ((moteClock += dt) > moteInterval && rooms.length) {
      moteClock = 0;
      const visible = rooms.filter((r) => r.container.visible);
      if (visible.length) {
        const r = visible[Math.floor(Math.random() * visible.length)];
        burst(r.x + 3, r.y - 8, art.mote(), 1, { spread: 30, lift: -30, gravity: -4, life: 2.2 });
      }
    }
    particles = particles.filter((q) => {
      q.life -= dt;
      q.vy += q.gravity * dt;
      q.p.x += q.vx * dt;
      q.p.y += q.vy * dt;
      q.p.rotation += q.spin * dt;
      q.p.alpha = Math.max(0, Math.min(1, q.life * 1.6));
      if (q.life > 0) return true;
      fx.removeChild(q.p); particlePool.give(q.p); return false;
    });
    floaters = floaters.filter((q) => {
      q.life -= dt;
      q.t.y -= 24 * dt;
      q.t.alpha = Math.min(1, q.life * 2);
      if (q.life > 0) return true;
      fx.removeChild(q.t); floaterPool.give(q.t); return false;
    });
    for (const p of lockPadlocks) {
      if (p.wiggle > 0) {
        p.wiggle = Math.max(0, p.wiggle - dt);
        p.s.rotation = p.wiggle > 0 ? Math.sin(p.wiggle * 44) * p.wiggle * 0.7 : 0;
      }
    }
    if (lockHint) {
      lockHint.life -= dt;
      lockHint.s.y -= 4 * dt;
      lockHint.s.alpha = Math.max(0, Math.min(1, lockHint.life / 0.75));
      if (lockHint.life <= 0) {
        if (lockHint.s.parent) lockHint.s.parent.removeChild(lockHint.s);
        lockHint.s.destroy();
        lockHint = null;
      }
    }
  }

  function parallax(nx) {
    frame.x = art.FRAME.x + nx * 5;
  }

  function kickBookBounce(dir = 1) {
    cabinBounce.kick(dir * 0.45);
  }

  function stats() {
    return {
      camX: Math.round(camX),
      camY: Math.round(camY),
      zoom: Number(camZoom.toFixed(2)),
      visibleRooms,
      culledRooms,
      totalRooms: rooms.length,
      elevatorFloor: elevator.floor,
      walkingGuests: rooms.filter((r) => r.walk.state !== 'in_room').length,
      managerFloor: mgr.floor,
      managerState: mgr.state,
      managerWarp: mgr.warpEnabled,
      managerSkill: mgr.skill.id,
      nightEvent: activeNightEvent,
      guests: rooms.map((r) => (r.walk.state === 'in_room' ? r.guest.routine.state : r.walk.state)),
      peeking: ghostPeek.list().map((a) => `${a.uid ?? 'eyes'}@${a.spot.id}${a.scare ? '!' : ''}`),
    };
  }

  setPlayerAvatar(mgr.avatar);
  setTime(0);
  return {
    build, scare, payday, setTime, setNightEvent, setGrain: (on) => { overlay.visible = on; }, update, parallax, kickBookBounce,
    panBy, setZoom, zoomBy, toggleOverview, focusFloor, startNightWalk, dispatchGuestCheckIn,
    setPlayerAvatar, setManagerWarp, setManagerSkillVisual, triggerManagerSkillFx, commandManager, stats,
  };
}
