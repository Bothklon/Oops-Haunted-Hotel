// Decides which ghost shows itself, where and for how long. No Pixi, no DOM: it only shapes what the player sees
// and never touches money, fear, stamina or the save.
//
// Spot: { id, kind, x, y, floor? }. Kinds: dormer | chimney (roof), counter | sofa (lobby),
//       ceiling (a guest room; carries its floor), eyes (a closed room; nobody in particular).
// Ghost: { uid, floor (-1 = free), resting, key (look + gear; a change puts the ghost first in line) }.

export const PEEK_DEFAULTS = Object.freeze({
  maxGhosts: 3, maxRoof: 2, showSeconds: 4, restSeconds: 6, scareSeconds: 1.25, eyesSeconds: 2.6,
  gapSeconds: [0.7, 1.8], eyesGapSeconds: [3, 7], cooldownSeconds: 1.5, holdSeconds: 1.5,
});
export const PEEK_IN = 0.45, PEEK_OUT = 0.3;

const ROOF = new Set(['dormer', 'chimney']);
const FREE = new Set(['dormer', 'chimney', 'counter', 'sofa']);

export function canUseSpot(ghost, spot) {
  if (ghost.resting) return spot.kind === 'sofa';
  if (ghost.floor >= 0) return spot.kind === 'ceiling' && spot.floor === ghost.floor;
  return FREE.has(spot.kind);
}

// Small paper overshoot, 0 -> 1.
const ease = (v) => { const x = Math.max(0, Math.min(1, v)) - 1; return 1 + 2.2 * x ** 3 + 1.2 * x ** 2; };

/** How far out a ghost is at `age` seconds. `up` scales the pop, `peek` is the shy first moment (eyes, then head). */
export function peekPose(age, show, { scare = false, reduced = false } = {}) {
  if (reduced) return { up: 1, peek: 1, alpha: Math.max(0, Math.min(1, age / PEEK_IN, (show - age) / PEEK_OUT)) };
  const up = Math.max(0, Math.min(ease(age / (scare ? 0.2 : PEEK_IN)), ease((show - age) / PEEK_OUT)));
  const t = Math.max(0, Math.min(1, (age - 0.85) / 0.14));
  return { up, peek: scare ? 1 : 0.62 + 0.38 * t, alpha: 1 };
}

export function createPeekDirector(options = {}, random = Math.random) {
  const o = { ...PEEK_DEFAULTS, ...options };
  const between = ([a, b]) => a + (b - a) * random();
  let ghosts = [], spots = [], active = [], clock = 0, wait = 0.3, eyesWait = between(o.eyesGapSeconds), lastSpot = null, lastEyes = null;
  const shownAt = new Map(); // uid -> when it last hid

  const pick = (list, avoid) => {
    const other = list.filter((s) => s.id !== avoid);
    const from = other.length ? other : list;
    return from[Math.min(from.length - 1, Math.floor(random() * from.length))];
  };
  const free = (s) => !active.some((a) => a.spot.id === s.id);

  /** Call after each rebuild. Ghosts already showing stay where they are when that is still allowed. */
  function sync(nextGhosts, nextSpots) {
    const before = new Map(ghosts.map((g) => [g.uid, g]));
    for (const g of nextGhosts) {
      const old = before.get(g.uid);
      if (before.size && (!old || old.key !== g.key)) shownAt.set(g.uid, -Infinity);
    }
    ghosts = nextGhosts;
    spots = nextSpots;
    const byUid = new Map(ghosts.map((g) => [g.uid, g])), bySpot = new Map(spots.map((s) => [s.id, s]));
    for (const uid of shownAt.keys()) if (!byUid.has(uid)) shownAt.delete(uid);
    active = active.filter((a) => {
      const spot = bySpot.get(a.spot.id), g = byUid.get(a.uid);
      if (!spot) return false;
      a.spot = spot;
      return a.uid === null || Boolean(g && (a.scare || canUseSpot(g, spot)));
    });
  }

  function step(dt, inView = () => true) {
    clock += dt;
    active = active.filter((a) => {
      a.age += dt;
      if (a.age < a.show) return true;
      if (a.uid !== null) shownAt.set(a.uid, clock);
      return false;
    });

    if ((wait -= dt) <= 0) {
      const peeking = active.filter((a) => a.uid !== null && !a.scare);
      const roofFull = peeking.filter((a) => ROOF.has(a.spot.kind)).length >= o.maxRoof;
      if (peeking.length < o.maxGhosts) {
        const open = spots.filter((s) => free(s) && !(roofFull && ROOF.has(s.kind)) && inView(s));
        // Longest unseen first, so every ghost gets its turn.
        const line = ghosts
          .filter((g) => !active.some((a) => a.uid === g.uid) && clock - (shownAt.get(g.uid) ?? -Infinity) >= o.cooldownSeconds)
          .sort((a, b) => { const x = shownAt.get(a.uid) ?? -1, y = shownAt.get(b.uid) ?? -1; return x === y ? 0 : x - y; });
        for (const g of line) {
          const fit = open.filter((s) => canUseSpot(g, s));
          if (!fit.length) continue;
          const spot = pick(fit, lastSpot);
          lastSpot = spot.id;
          active.push({ uid: g.uid, spot, age: 0, show: g.resting ? o.restSeconds : o.showSeconds, scare: false });
          break;
        }
      }
      wait = between(o.gapSeconds);
    }

    if ((eyesWait -= dt) <= 0) {
      eyesWait = between(o.eyesGapSeconds);
      const dark = active.some((a) => a.uid === null) ? [] : spots.filter((s) => s.kind === 'eyes' && free(s) && inView(s));
      if (dark.length) {
        const spot = pick(dark, lastEyes);
        lastEyes = spot.id;
        active.push({ uid: null, spot, age: 0, show: o.eyesSeconds, scare: false });
      }
    }
    return active;
  }

  /** The ghost leaves its hiding place and drops from this room's ceiling at once. */
  function scare(uid, spotId) {
    const spot = spots.find((s) => s.id === spotId);
    if (!spot || !ghosts.some((g) => g.uid === uid)) return false;
    for (const a of active) if (a.uid !== null && a.uid !== uid && a.spot.id === spotId) shownAt.set(a.uid, clock);
    active = active.filter((a) => a.uid !== uid && a.spot.id !== spotId);
    active.push({ uid, spot, age: 0, show: o.scareSeconds, scare: true });
    return true;
  }

  /** A finger is on this ghost: do not let it slip away before the tap ends. */
  function hold(uid) {
    const a = active.find((x) => x.uid === uid);
    if (a) a.show = Math.max(a.show, a.age + PEEK_OUT + o.holdSeconds);
  }

  return { sync, step, scare, hold, list: () => active };
}
