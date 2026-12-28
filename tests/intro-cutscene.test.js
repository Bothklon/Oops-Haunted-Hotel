import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  INTRO_SEEN_KEY,
  normalizeIntroConfig,
  hasSeenIntro,
  markIntroSeen,
  clearIntroSeen,
  shouldAutoPlayIntro,
  createIntroState,
  startIntro,
  openIntroCover,
  currentIntroSlide,
  nextIntroSceneKey,
  isLastIntroSlide,
  nextIntroSlide,
  prevIntroSlide,
  skipIntro,
} from '../src/logic/intro-cutscene.js';

const rawJson = JSON.parse(fs.readFileSync(new URL('../data/intro_cutscene_th.json', import.meta.url), 'utf8'));

function memBackend() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
  };
}

test('intro_cutscene_th.json normalizes cleanly with 4 slides, exact sceneKeys, and juice cues', () => {
  const cfg = normalizeIntroConfig(rawJson);
  assert.equal(cfg.schemaVersion, 1);
  assert.equal(cfg.skipLabel, 'ข้าม');
  assert.equal(cfg.replayLabel, 'ดูคัทซีนเปิดเกมอีกครั้ง');
  assert.equal(cfg.slides.length, 4);
  assert.deepEqual(
    cfg.slides.map((s) => s.sceneKey),
    ['hotel_exterior', 'lobby_ghosts', 'devil_contract', 'contract_stamp'],
  );
  for (const s of cfg.slides) {
    assert.ok(s.id.length > 0);
    assert.ok(s.text.length > 0);
    assert.ok(s.nextLabel.length > 0);
    assert.ok(s.juice.anim.length > 0);
    assert.ok(s.juice.sfx.length > 0);
  }
});

test('intro state machine advances across all 4 slides and completes on final slide', () => {
  const cfg = normalizeIntroConfig(rawJson);
  let st = createIntroState(cfg.slides, false);
  assert.equal(st.active, false);
  assert.equal(currentIntroSlide(st), null);

  st = startIntro(st, 'onboarding');
  assert.equal(st.active, true);
  assert.equal(st.coverOpen, false);
  assert.equal(st.index, 0);
  assert.equal(isLastIntroSlide(st), false);
  assert.equal(currentIntroSlide(st).sceneKey, 'hotel_exterior');
  assert.equal(nextIntroSceneKey(st), 'lobby_ghosts');

  // Cannot flip backwards before cover opens or on page 0
  assert.equal(prevIntroSlide(st), st);

  st = openIntroCover(st);
  assert.equal(st.coverOpen, true);
  assert.equal(prevIntroSlide(st), st);

  st = nextIntroSlide(st);
  assert.equal(st.index, 1);
  assert.equal(currentIntroSlide(st).sceneKey, 'lobby_ghosts');
  assert.equal(nextIntroSceneKey(st), 'devil_contract');

  // Flipping back returns to page 0 cleanly
  const back = prevIntroSlide(st);
  assert.equal(back.index, 0);
  assert.equal(currentIntroSlide(back).sceneKey, 'hotel_exterior');

  st = nextIntroSlide(st);
  assert.equal(st.index, 2);
  assert.equal(currentIntroSlide(st).sceneKey, 'devil_contract');

  st = nextIntroSlide(st);
  assert.equal(st.index, 3);
  assert.equal(isLastIntroSlide(st), true);
  assert.equal(currentIntroSlide(st).sceneKey, 'contract_stamp');
  assert.equal(nextIntroSceneKey(st), null);

  st = nextIntroSlide(st);
  assert.equal(st.active, false);
  assert.equal(st.completed, true);
  assert.equal(st.skipped, false);
});

test('skipIntro ends cutscene immediately and replay mode preserves mode flag', () => {
  const cfg = normalizeIntroConfig(rawJson);
  let st = startIntro(createIntroState(cfg.slides), 'replay');
  assert.equal(st.mode, 'replay');
  assert.equal(st.active, true);

  st = skipIntro(st);
  assert.equal(st.active, false);
  assert.equal(st.completed, true);
  assert.equal(st.skipped, true);
});

test('shouldAutoPlayIntro plays on new/uncreated save, stops after markIntroSeen, and resets after clearIntroSeen', () => {
  const backend = memBackend();
  assert.equal(shouldAutoPlayIntro(null, { playerAvatar: { created: false } }, backend), true);
  assert.equal(shouldAutoPlayIntro({ version: 6 }, { playerAvatar: { created: false } }, backend), true);
  assert.equal(shouldAutoPlayIntro({ version: 6 }, { playerAvatar: { created: true } }, backend), false);

  markIntroSeen(backend);
  assert.equal(hasSeenIntro(backend), true);
  assert.equal(backend.getItem(INTRO_SEEN_KEY), '1');
  assert.equal(shouldAutoPlayIntro(null, { playerAvatar: { created: false } }, backend), false);

  clearIntroSeen(backend);
  assert.equal(hasSeenIntro(backend), false);
  assert.equal(shouldAutoPlayIntro(null, { playerAvatar: { created: false } }, backend), true);
});
