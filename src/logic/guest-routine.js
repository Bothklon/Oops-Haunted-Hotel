// What a guest does inside its own room: stand, go to bed, sleep, get scared, run, catch its breath, go back to bed.
// No Pixi, no DOM: it only shapes what the player sees and never touches money, fear or the save.
//
// x is in room pixels (0 = left wall). `progress` is the night, 0 -> 1.

export const ROUTINE_DEFAULTS = Object.freeze({
  bedtime: [0.12, 0.4], wakeup: [0.86, 0.96], nightOwlEvery: 5, nightOwlBedtime: 0.62,
  settleSeconds: 2.5, calmSeconds: 6, scareSeconds: 0.85, runSeconds: 1.5, pantSeconds: 1.6,
  walkSpeed: 34, runSpeed: 78,
});
export const SEAT_X = 60, BED_X = 40, RUN_X = [48, 70];

const DROWSY = 0.25; // seconds the standing doll and the sleeping one swap places

// Same guest in the same room -> same habits, neighbours differ.
const spread = (n) => { const v = Math.sin(n * 12.9898 + 4.1) * 43758.5453; return v - Math.floor(v); };
const mix = ([a, b], k) => a + (b - a) * k;

export function guestHabits(seed, options = {}) {
  const o = { ...ROUTINE_DEFAULTS, ...options };
  const owl = o.nightOwlEvery > 0 && Math.abs(seed) % o.nightOwlEvery === o.nightOwlEvery - 1;
  return { bedtime: owl ? o.nightOwlBedtime : mix(o.bedtime, spread(seed)), wakeup: mix(o.wakeup, spread(seed + 31)) };
}

/**
 * state: awake | tobed | asleep | getup | scare | run | pant
 * list of fields the scene reads: state, t (seconds in it), x, dir (-1 | 1), lying (0 standing .. 1 in bed)
 */
export function createGuestRoutine(seed = 0, options = {}) {
  const o = { ...ROUTINE_DEFAULTS, ...options };
  const { bedtime, wakeup } = guestHabits(seed, o);
  const g = { state: 'awake', t: 0, x: SEAT_X, dir: 1, lying: 0 };
  let calm = o.settleSeconds, from = SEAT_X;
  const go = (state) => { g.state = state; g.t = 0; };
  const walkTo = (x, speed, dt) => {
    const d = x - g.x;
    if (Math.abs(d) > 0.01) g.dir = Math.sign(d);
    g.x += Math.sign(d) * Math.min(Math.abs(d), speed * dt);
    return Math.abs(x - g.x) < 0.01;
  };

  /** The guest is out of the room (just checked in): next time it stands inside, wide awake. */
  g.leave = () => { go('awake'); g.x = SEAT_X; g.dir = 1; g.lying = 0; calm = o.settleSeconds; };

  g.scare = () => { from = g.lying > 0 ? BED_X : g.x; g.x = from; g.lying = 0; go('scare'); };

  g.step = (dt, progress) => {
    g.t += dt;
    const night = progress >= bedtime && progress < wakeup;
    switch (g.state) {
      case 'awake':
        calm -= dt;
        if (night && calm <= 0) go('tobed');
        break;
      case 'tobed':
        if (!night) { go('getup'); break; }
        if (walkTo(BED_X, o.walkSpeed, dt) && (g.lying = Math.min(1, g.lying + dt / DROWSY)) === 1) go('asleep');
        break;
      case 'asleep':
        if (!night) go('getup');
        break;
      case 'getup':
        g.lying = Math.max(0, g.lying - dt / DROWSY);
        if (g.lying === 0 && walkTo(SEAT_X, o.walkSpeed, dt)) { calm = o.settleSeconds; go('awake'); }
        break;
      case 'scare': // the leap carries it clear of the bed and of the ghost above it
        g.x = from + (Math.max(from, RUN_X[0] + 4) - from) * Math.max(0, Math.min(1, (g.t - 0.1) / 0.42));
        if (g.t >= o.scareSeconds) { g.dir = 1; go('run'); }
        break;
      case 'run':
        if (walkTo(g.dir > 0 ? RUN_X[1] : RUN_X[0], o.runSpeed, dt)) g.dir = -g.dir;
        if (g.t >= o.runSeconds) go('pant');
        break;
      case 'pant':
        walkTo(SEAT_X, o.walkSpeed, dt);
        if (g.t >= o.pantSeconds) { calm = o.calmSeconds; go('awake'); }
        break;
    }
    return g;
  };
  return g;
}
