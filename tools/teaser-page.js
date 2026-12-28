// Injected before the game loads (teaser capture only): virtual clock, seeded randomness, rich save, directed clips.
(() => {
  const realRaf = window.requestAnimationFrame.bind(window);
  let now = 1000, nextId = 1;
  const epoch = 1767225600000;
  let rafs = [], timers = [];
  let live = true; // boot on real time, then freeze
  const realNow = performance.now.bind(performance);
  performance.now = () => (live ? realNow() : now);
  const RealDate = Date;
  Date.now = () => epoch + (live ? realNow() : now);
  const rST = window.setTimeout.bind(window), rCT = window.clearTimeout.bind(window), rSI = window.setInterval.bind(window), rCI = window.clearInterval.bind(window);
  window.requestAnimationFrame = (fn) => { rafs.push({ id: ++nextId, fn }); if (live) realRaf(() => live && flushRaf()); return nextId; };
  window.cancelAnimationFrame = (id) => { rafs = rafs.filter((r) => r.id !== id); };
  const flushRaf = () => { const q = rafs; rafs = []; const t = performance.now(); for (const r of q) try { r.fn(t); } catch (e) { console.error(e); } };
  window.setTimeout = (fn, ms = 0, ...a) => { if (live) return rST(fn, ms, ...a); timers.push({ id: 1e9 + ++nextId, at: now + ms, fn: () => fn(...a) }); return 1e9 + nextId; };
  window.clearTimeout = (id) => { if (id > 1e9) timers = timers.filter((t) => t.id !== id); else rCT(id); };
  window.setInterval = (fn, ms, ...a) => (live ? rSI(fn, ms, ...a) : 0);
  let seed = 20261;
  Math.random = () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

  const clocks = new WeakMap();
  function stepAnims(ms) {
    for (const a of document.getAnimations()) {
      const end = a.effect?.getComputedTiming().endTime ?? 0;
      if (!clocks.has(a)) { a.pause(); clocks.set(a, 0); a.currentTime = 0; continue; }
      const t = clocks.get(a) + ms;
      clocks.set(a, t);
      if (Number.isFinite(end) && t >= end) a.finish(); else a.currentTime = t;
    }
  }
  const step = (ms) => {
    now += ms;
    const due = timers.filter((t) => t.at <= now).sort((a, b) => a.at - b.at);
    timers = timers.filter((t) => t.at > now);
    for (const t of due) try { t.fn(); } catch (e) { console.error(e); }
    flushRaf();
    stepAnims(ms);
  };
  const imgsReady = async () => { await Promise.all([...document.images].filter((i) => i.src && i.offsetParent).map((i) => i.decode().catch(() => {}))); };
  const settle = async () => { const cap = (p, ms) => Promise.race([p, new Promise((r) => rST(r, ms))]); // headless can skip a real frame when nothing changed
    await cap(imgsReady(), 1500); await cap(new Promise((r) => realRaf(() => realRaf(r))), 250); };

  // ---- rich save ----
  const SETS = {
    cozy: { wall: 'rwall_stripe', bed: 'rbed_wood', lamp: 'rlamp_fabric', window: 'rwin_arch', side: 'rside_bookshelf', decor: 'rdecor_persian' },
    moon: { wall: 'rwall_wine', bed: 'rbed_canopy', lamp: 'rlamp_spirit', window: 'rwin_velvet', side: 'rside_vanity', decor: 'rdecor_mirror' },
    goth: { wall: 'rwall_gothic', bed: 'rbed_coffin', lamp: 'rlamp_candelabra', window: 'rwin_stained', side: 'rside_curio', decor: 'rdecor_portrait' },
    grand: { wall: 'rwall_gold', bed: 'rbed_princess', lamp: 'rlamp_crystal', window: 'rwin_grand', side: 'rside_tub', decor: 'rdecor_fur' },
  };
  const order = ['cozy', 'moon', 'goth', 'grand', 'moon', 'cozy', 'grand', 'goth', 'goth', 'grand', 'cozy', 'moon', 'grand', 'goth', 'moon', 'cozy', 'cozy', 'grand', 'moon', 'goth'];
  const theme = { cozy: 'classic', moon: 'mirror_hall', goth: 'candle', grand: 'musicbox' };
  const tiers = ['guest_reviewer', 'guest_vip', 'guest_occult', 'guest_heir', 'guest_youtuber', 'guest_timid', 'guest_tycoon', 'guest_exorcist'];
  const all = [...new Set(Object.values(SETS).flatMap(Object.values))];
  const save = {
    night: 47, wallet: { money: 684200, fear: 591300 }, lifetime: { money: 1720000, fear: 1690000 }, luxury: 6, rooms: 20, decorLevel: 5,
    furniture: { bed: 6, lamp: 6, comfort: 6, decor: 6 },
    ownedFurniture: all, ownedThemes: ['classic', 'candle', 'musicbox', 'dollhouse', 'mirror_hall'],
    roomThemes: order.map((k) => theme[k]), roomDecor: order.map((k) => SETS[k]),
    roomStays: order.map((_, i) => ({ stayLeft: 4, guestTier: tiers[i % tiers.length], variant: i % 3 })),
    counterQueue: [{ roomIndex: 1, kind: 'regular', guestTier: 'guest_timid', variant: 1 }, { roomIndex: 2, kind: 'regular', guestTier: 'guest_vip', variant: 0 }],
    ghostRoster: ['ghost_basic', 'ghost_cat', 'ghost_musicbox', 'ghost_mid', 'ghost_doll', 'ghost_bellboy', 'ghost_mirror', 'ghost_maid', 'ghost_boss']
      .map((type, i) => ({ uid: `g${i + 1}`, type, level: 5, stamina: 100, resting: false, floor: -1, look: i % 3 })),
    playerAvatar: { created: true, name: 'ผู้จัดการ', gender: 'f' },
  };
  if (location.pathname === '/' || location.pathname === '/index.html') {
    localStorage.clear();
    localStorage.setItem('papercut:oops-haunted-hotel', JSON.stringify({ v: 6, game: 'oops-haunted-hotel', data: save }));
    localStorage.setItem('oopsHotel.intro.seen', '1');
    localStorage.setItem('oopsHotel.guide.done', '1');
  }

  const css = `
    .dock-v2,.corner-ctrl,#devilToast,#eventRibbon,#chaosAlertBtn,#lateBountyPill,.imbalance-dot,#settingsBtn,#guideLayer{display:none!important}
    #game,#stage{height:100vh!important;max-height:none!important;min-height:0!important;max-width:none!important;width:100vw!important;margin:0!important;border-radius:0!important;box-shadow:none!important}
    body{overflow:hidden!important}
    body[data-hud="0"] .hud-v2{display:none!important}`;

  const lerp = (a, b, t) => a + (b - a) * t;
  const cl = (t) => Math.max(0, Math.min(1, t));
  const ease = (t) => { t = cl(t); return t * t * (3 - 2 * t); };
  const T = () => window.__T;
  const hud = (on) => { document.body.dataset.hud = on ? '1' : '0'; };
  const cam = (a, b, k) => T().scene.camSet(lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k));
  const once = new Set();
  const at = (t, when, key, fn) => { if (t >= when - 1e-6 && !once.has(key)) { once.add(key); fn(); } };
  const X = [-131, 45, -225, 139], FY = [392, 298, 204, 110, 590];
  const rc = (i, z = 1.9, dy = 34) => [X[i % 4] + 41, FY[Math.floor(i / 4)] + dy, z];
  const boo = (room, g, label, tag = '', matched = true) => T().scene.scare(room, `g${g}`, label, matched, { ghostType: save.ghostRoster[g - 1].type, skillTriggered: Boolean(tag), skillTag: tag });
  const reset = (event = null, time = 0.45) => {
    T().closeOverlays(false); T().closeRoomInspect(); once.clear();
    T().scene.setNightEvent(null); T().scene.setNightEvent(event); T().scene.setTime(time); hud(false);
  };
  const warm = (sec) => { for (let i = 0; i < sec * 30; i++) step(1000 / 30); };
  const click = (sel) => { const el = document.querySelector(sel); if (!el) throw new Error(`no ${sel}`); el.click(); };

  window.__clips = {
    // roof -> lobby crane with guests walking in
    building: { dur: 4.4, setup() { reset(null, 0.4); cam([0, 130, 0.72], [0, 130, 0.72], 0); warm(1.5); T().scene.startNightWalk?.(); },
      frame(t) { const k = ease((t - 0.9) / 3.0); cam([0, 215, 0.66], [-40, 500, 1.28], k); } },
    counter: { dur: 3.4, vp: [360, 640, 3.3], setup() { reset(); T().openOverlay('counter'); warm(0.9); },
      frame(t) { at(t, 1.5, 'c', () => click('[data-guest-choice="1"]')); } },
    decor: { dur: 3.2, vp: [432, 768, 2.75], setup() { reset(); T().room = 0; T().slot = 'bed'; dress(0, SETS.cozy, 'classic'); T().openOverlay('showroom'); warm(0.9); },
      frame(t) {
        at(t, 0.75, 1, () => { dress(0, { ...SETS.cozy, wall: 'rwall_wine', bed: 'rbed_canopy' }, 'classic'); T().renderShowroom(true); });
        at(t, 1.5, 2, () => { T().slot = 'lamp'; dress(0, SETS.moon, 'mirror_hall'); T().renderShowroom(true); });
        at(t, 2.25, 3, () => { T().slot = 'window'; dress(0, SETS.goth, 'candle'); T().renderShowroom(true); });
      } },
    decorB: { dur: 1.7, setup() { reset(); dress(0, SETS.cozy, 'classic'); cam(rc(6, 1.75), rc(6, 1.75), 0); warm(1); },
      frame(t) { if (t < 0.75) cam(rc(6, 2.3), rc(6, 2.5), t / 0.75); else cam(rc(4, 2.5), rc(4, 2.3), (t - 0.75) / 0.75); } },
    scareA: { dur: 1.7, setup() { reset(null, 0.5); cam(rc(5, 1.8), rc(5, 1.8), 0); warm(2); },
      frame(t) { cam(rc(5, 2.1), rc(5, 2.6), ease(t / 1.5)); at(t, 0.4, 1, () => boo(5, 5, '+12,400', 'สะกดจิต')); } },
    storm: { dur: 1.7, setup() { reset('thunderstorm', 0.5); cam([0, 250, 0.8], [0, 250, 0.8], 0); warm(2); },
      frame(t) { cam([-15, 215, 0.86], [15, 230, 0.95], t / 1.5); at(t, 0.1, 1, () => T().scene.flashNow(0.55)); at(t, 0.75, 2, () => T().scene.flashNow(0.4)); at(t, 0.3, 3, () => boo(9, 1, '+8,900')); at(t, 0.7, 4, () => boo(5, 9, '+15,200')); at(t, 1.0, 5, () => boo(12, 2, '+7,300')); } },
    blackout: { dur: 1.7, setup() { reset('power_outage', 0.5); cam(rc(8, 1.7), rc(8, 1.7), 0); warm(2); },
      frame(t) { cam(rc(8, 2.1), rc(8, 2.55), ease(t / 1.4)); at(t, 0.0, 1, () => boo(8, 8, '+18,600', 'ข่วนประตู')); } },
    moon: { dur: 1.7, setup() { reset('full_moon', 0.5); cam([40, 95, 1.0], [40, 95, 1.0], 0); warm(2); },
      frame(t) { cam([70, 60, 0.95], [40, 110, 1.05], t / 1.5); at(t, 0.1, 1, () => boo(13, 2, '+9,800')); at(t, 0.5, 2, () => boo(15, 6, '+11,100')); } },
    scareC: { dur: 2.1, setup() { reset(null, 0.5); cam(rc(1, 1.8), rc(1, 1.8), 0); warm(2); },
      frame(t) { cam(rc(1, 2.2), rc(1, 2.7), ease(t / 1.6)); at(t, 0.0, 1, () => boo(1, 7, '+24,800', 'เงากระจก')); } },
    combo: { dur: 7.7, setup() { reset(null, 0.55); hud(true); cam([0, 300, 1.05], [0, 300, 1.05], 0); warm(1.5); },
      frame(t, i) {
        const beats = [0, 0.75, 1.5, 2.25, 3.0, 3.75, 4.5, 5.25, 6.0];
        if (t < 2.25) cam([-137, 372, 1.62], [-137, 362, 1.78], t / 2.25);
        else if (t < 4.5) cam([133, 290, 1.78], [133, 280, 1.62], (t - 2.25) / 2.25);
        else cam([0, 300, 0.9], [0, 285, 0.74], ease((t - 4.5) / 2.6));
        const R = [[4, 4], [2, 1], [0, 3], [7, 8], [9, 9], [5, 7]];
        R.forEach(([r, g], k) => at(t, beats[k], `r${k}`, () => boo(r, g, `+${(9 + k * 3)},${200 + k * 90}`)));
        [[0, 1], [6, 2], [13, 5], [3, 3], [9, 9], [15, 6], [4, 8], [11, 7], [1, 4]].forEach(([r, g], k) => at(t, 4.5 + k * 0.14, `x${k}`, () => boo(r, g, `+${14 + k},${300 + k * 41}`)));
        at(t, 6.0, 'pay', () => T().scene.payday('+184,500 ฿'));
        // the counters in the real HUD climb with each scare
        const s = T().state, k = ease((t - 0.1) / 7), pay = ease((t - 6.0) / 0.7);
        T().state = { ...s, wallet: { money: Math.round(684200 + 90000 * k + 184500 * pay), fear: Math.round(591300 + 208000 * k) } };
        T().renderHud();
      } },
  };
  function dress(i, set, th) {
    const s = T().state;
    const roomDecor = [...s.roomDecor], roomThemes = [...s.roomThemes];
    roomDecor[i] = set; roomThemes[i] = th;
    T().state = { ...s, roomDecor, roomThemes };
  }
  window.__rig = {
    async boot() {
      for (let i = 0; i < 400 && !window.__T; i++) await new Promise((r) => rST(r, 100));
      if (!window.__T) throw new Error('game did not boot');
      await document.fonts.ready;
      const st = document.createElement('style'); st.textContent = css; document.head.append(st);
      T().paused = true;
      await new Promise((r) => rST(r, 1200));
      live = false; now = realNow(); T().app.ticker.lastTime = now;
      warm(0.5); await settle();
      return { rooms: T().state.rooms, seals: T().state.seals, w: T().app.renderer.width, h: T().app.renderer.height, res: T().app.renderer.resolution };
    },
    vp: (name) => __clips[name].vp ?? [360, 640, 3],
    async setup(name) { __clips[name].setup(); await settle(); return Math.round(__clips[name].dur * 30); },
    async frame(name, i, capture = true) { __clips[name].frame(i / 30, i); step(1000 / 30); T().app.renderer.render(T().app.stage); if (capture) await settle(); },
  };
})();
