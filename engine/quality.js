// Automatic picture quality: when frames stay slow, draw fewer pixels. Never touches game rules.
const FULL_GAP = 9.5; // ms: 60 and 90 Hz screens draw every frame, 120 Hz screens every second one
export const LEVELS = [
  { resolution: 2, grain: true, gap: FULL_GAP },
  { resolution: 1.5, grain: false, gap: FULL_GAP },
  { resolution: 1.25, grain: false, gap: FULL_GAP },
  { resolution: 1.25, grain: false, gap: 30 }, // steady ~30 fps feels better than an uneven 35
];
// Picture modes the player can pick. 'auto' measures; the others stay on one level.
export const MODES = { auto: null, sharp: 0, smooth: 2 };
const SLOW_MS = 22;     // a median frame above this is under ~45 fps
const WINDOW_MS = 1500;
const MIN_FRAMES = 12;
const SETTLE_MS = 1000; // ignore frames right after a change, a page or the first load
const HITCH_MS = 400;   // one long stop (tab switch, saving) says nothing about drawing speed
const GAIN = 0.9;       // lower quality must be at least 10% faster, or it is not worth it

// saved = { mode, index, done } from an earlier visit, so a slow phone starts smooth.
export function createQuality(apply, saved = null, levels = LEVELS) {
  let mode = Object.hasOwn(MODES, saved?.mode) ? saved.mode : 'auto';
  let index = MODES[mode] ?? Math.min(levels.length - 1, Math.max(0, saved?.index | 0)), done = mode !== 'auto' || Boolean(saved?.done);
  let first = 0, last = 0, from = null, frames = [];
  const go = (i, now) => {
    index = i;
    from = now + SETTLE_MS;
    frames = [];
    apply(levels[i], { mode, index, done });
  };
  return {
    get level() { return levels[index]; },
    get mode() { return mode; },
    setMode(next, now) {
      if (!Object.hasOwn(MODES, next) || next === mode) return;
      mode = next;
      done = mode !== 'auto';
      first = 0;
      last = now;
      go(MODES[mode] ?? 0, now);
    },
    sample(now, covered) {
      if (done) return;
      const gap = now - last;
      last = now;
      from ??= now + SETTLE_MS;
      if (covered || gap > HITCH_MS) { frames = []; from = now + SETTLE_MS; return; }
      if (now < from) return;
      frames.push(gap);
      if (now - from < WINDOW_MS || frames.length < MIN_FRAMES) return;
      const median = frames.sort((a, b) => a - b)[frames.length >> 1];
      frames = [];
      from = now;
      if (median <= SLOW_MS) return;
      first ||= median;
      const lowest = levels.length - 2;
      if (index < lowest) { go(index + 1, now); return; }
      // Still slow at the smallest picture: keep it if it helped, else the picture was not the cause.
      done = true;
      go(median < first * GAIN ? levels.length - 1 : 0, now);
    },
  };
}
