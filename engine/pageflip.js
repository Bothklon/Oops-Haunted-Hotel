// PaperCut Core — Reusable 3-Tier Interruptible Book Page-Flip Controller (GPU transform/opacity only).
// Pure helpers (flipDirection, flipTierFor) run in Node tests with zero DOM dependencies.

export const PAGE_ORDER = Object.freeze(['building', 'counter', 'office', 'showroom', 'ghost', 'ledger', 'creator']);

export const FLIP_DURATIONS = Object.freeze({
  full: 460, // Building <-> Office / Ledger / Creator (unhurried 300gsm turn masking stealth hydration)
  card: 320, // Counter / Ghost Chat / Showroom pop-up page fold (kept snappy)
  tab: 220,  // Inner bookmark tabs (kept snappy)
});

export const CURTAIN_TIMING = Object.freeze({
  cover: 220,  // Paper sheet sweeps in to cover viewport
  hold: 70,    // Brief opaque pause while onMidFlip stealth-rebuilds behind the sheet
  reveal: 340, // Paper sheet sweeps out to reveal freshly built scene
});

export const FLIP_OUT_DURATIONS = Object.freeze({
  full: 290,
  card: 240,
  tab: 180,
});

export function flipDirection(fromKey, toKey, order = PAGE_ORDER) {
  const fromIdx = order.indexOf(fromKey ?? 'building');
  const toIdx = order.indexOf(toKey ?? 'building');
  if (fromIdx === -1 || toIdx === -1 || toIdx >= fromIdx) return 'forward';
  return 'back';
}

export function flipTierFor(key) {
  if (key === 'ledger' || key === 'creator' || key === 'office') return 'full';
  if (key === 'tab') return 'tab';
  return 'card';
}

export function createPageFlip({ reducedMotion } = {}) {
  const timers = new Map();
  let batchToken = 0;
  let curtainToken = 0;
  const scheduleFrame = (fn) => (
    typeof globalThis.requestAnimationFrame === 'function'
      ? globalThis.requestAnimationFrame(fn)
      : setTimeout(fn, 0)
  );
  const isReduced = () => {
    if (typeof reducedMotion === 'function') return Boolean(reducedMotion());
    return globalThis.document?.documentElement?.dataset?.reduceMotion === '1';
  };

  function clearEl(el) {
    if (!el) return;
    const prev = timers.get(el);
    if (prev) {
      clearTimeout(prev);
      timers.delete(el);
    }
    el.removeAttribute('data-flip-state');
    el.removeAttribute('data-flip-tier');
    el.removeAttribute('data-flip-dir');
  }

  function flipIn(el, { tier = 'card', dir = 'forward' } = {}) {
    if (!el) return;
    clearEl(el);
    const dur = isReduced() ? 100 : (FLIP_DURATIONS[tier] ?? FLIP_DURATIONS.card);
    el.dataset.flipTier = tier;
    el.dataset.flipDir = dir;
    // Force single style flush so rapid re-triggers restart cleanly
    void el.offsetWidth;
    el.dataset.flipState = 'in';
    timers.set(el, setTimeout(() => {
      timers.delete(el);
      el.removeAttribute('data-flip-state');
      el.removeAttribute('data-flip-tier');
      el.removeAttribute('data-flip-dir');
    }, dur + 30));
  }

  function flipOut(modalEl, cardEl, { tier = 'card', dir = 'back', onDone } = {}) {
    if (!modalEl) { onDone?.(); return; }
    if (!cardEl || modalEl.hidden) {
      modalEl.hidden = true;
      onDone?.();
      return;
    }
    clearEl(cardEl);
    const dur = isReduced() ? 90 : (FLIP_OUT_DURATIONS[tier] ?? FLIP_OUT_DURATIONS.card);
    cardEl.dataset.flipTier = tier;
    cardEl.dataset.flipDir = dir;
    void cardEl.offsetWidth;
    cardEl.dataset.flipState = 'out';
    timers.set(cardEl, setTimeout(() => {
      timers.delete(cardEl);
      modalEl.hidden = true;
      cardEl.removeAttribute('data-flip-state');
      cardEl.removeAttribute('data-flip-tier');
      cardEl.removeAttribute('data-flip-dir');
      onDone?.();
    }, dur + 16));
  }

  function sweepCurtain(curtainEl, sheetEl, opts = {}) {
    const cfg = typeof opts === 'number'
      ? { coverMs: 0, holdMs: 0, revealMs: opts }
      : (opts && typeof opts === 'object' ? opts : {});
    const onMidFlip = typeof cfg.onMidFlip === 'function' ? cfg.onMidFlip : null;
    const onDone = typeof cfg.onDone === 'function' ? cfg.onDone : null;

    if (!curtainEl || !sheetEl || isReduced()) {
      onMidFlip?.();
      onDone?.();
      return;
    }

    const token = ++curtainToken;
    const prev = timers.get(curtainEl);
    if (prev) {
      clearTimeout(prev);
      timers.delete(curtainEl);
    }

    const coverMs = Number.isFinite(cfg.coverMs) ? cfg.coverMs : CURTAIN_TIMING.cover;
    const holdMs = Number.isFinite(cfg.holdMs) ? cfg.holdMs : CURTAIN_TIMING.hold;
    const revealMs = Number.isFinite(cfg.revealMs) ? cfg.revealMs : CURTAIN_TIMING.reveal;

    const startReveal = () => {
      if (token !== curtainToken) return;
      sheetEl.classList.remove('is-sweeping');
      sheetEl.dataset.curtainPhase = 'reveal';
      void sheetEl.offsetWidth;
      timers.set(curtainEl, setTimeout(() => {
        if (token !== curtainToken) return;
        timers.delete(curtainEl);
        sheetEl.removeAttribute('data-curtain-phase');
        sheetEl.classList.remove('is-sweeping');
        curtainEl.hidden = true;
        onDone?.();
      }, revealMs + 16));
    };

    curtainEl.hidden = false;
    sheetEl.classList.remove('is-sweeping');
    if (coverMs > 0) {
      sheetEl.dataset.curtainPhase = 'cover';
      void sheetEl.offsetWidth;
      timers.set(curtainEl, setTimeout(() => {
        if (token !== curtainToken) return;
        onMidFlip?.();
        timers.set(curtainEl, setTimeout(startReveal, holdMs));
      }, coverMs));
    } else {
      onMidFlip?.();
      startReveal();
    }
  }

  // Runs small UI hydration tasks (1-2 thumbnails/items per frame) during a page turn.
  // Aborts immediately if cancelStealth() or cancelAll() is called mid-flip.
  function cancelStealth() {
    batchToken++;
  }

  function runStealthBatch(tasks, { perFrame = 2, onDone } = {}) {
    const token = ++batchToken;
    if (!Array.isArray(tasks) || !tasks.length) {
      onDone?.();
      return token;
    }
    const step = Math.max(1, perFrame | 0);
    let idx = 0;
    const pump = () => {
      if (token !== batchToken) return;
      const end = Math.min(tasks.length, idx + step);
      for (; idx < end; idx++) {
        if (token !== batchToken) return;
        try { tasks[idx]?.(); } catch {}
      }
      if (idx < tasks.length) {
        scheduleFrame(pump);
      } else if (token === batchToken) {
        onDone?.();
      }
    };
    scheduleFrame(pump);
    return token;
  }

  function cancelAll() {
    batchToken++;
    curtainToken++;
    for (const [el, t] of timers.entries()) {
      clearTimeout(t);
      el.removeAttribute('data-flip-state');
      el.removeAttribute('data-flip-tier');
      el.removeAttribute('data-flip-dir');
      el.removeAttribute('data-curtain-phase');
      el.classList?.remove('is-sweeping');
    }
    timers.clear();
  }

  return { flipIn, flipOut, sweepCurtain, runStealthBatch, cancelStealth, clearEl, cancelAll };
}
