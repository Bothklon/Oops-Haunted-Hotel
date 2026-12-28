import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createSfx } from '../src/audio/sfx.js';

const ROOT = path.resolve(import.meta.dirname, '..');

test('sfx exposes all fixed silent cues and 10 new game-juice cues', () => {
  const sfx = createSfx();
  const cues = new Set(sfx.listCues());

  const required = [
    // Fixed silent cues
    'scare_basic', 'night_payday', 'tap',
    // New ghost skill groups + combo
    'scare_skill_chime', 'scare_skill_glass', 'scare_skill_scratch', 'scare_skill_stamp', 'combo_pop',
    // New warp, charm, and event cues
    'warp_whoosh', 'charm_equip', 'event_rain', 'event_blackout', 'event_chaos',
  ];

  for (const cue of required) {
    assert.ok(cues.has(cue), `missing cue: ${cue}`);
  }
  assert.ok(cues.size >= 40, `expected >= 40 cues, got ${cues.size}`);
});

test('sfx maps all 10 ghost types to their 4 skill cue groups with safe fallback', () => {
  const sfx = createSfx();
  const expected = {
    ghost_musicbox: 'scare_skill_chime',
    ghost_bellboy: 'scare_skill_chime',
    ghost_mid: 'scare_skill_chime',
    ghost_mirror: 'scare_skill_glass',
    ghost_boss: 'scare_skill_glass',
    ghost_cat: 'scare_skill_scratch',
    ghost_basic: 'scare_skill_scratch',
    ghost_doll: 'scare_skill_scratch',
    ghost_maid: 'scare_skill_scratch',
    ghost_devil: 'scare_skill_stamp',
  };

  for (const [ghostType, cue] of Object.entries(expected)) {
    assert.equal(sfx.getGhostSkillCue(ghostType), cue);
  }
  assert.equal(sfx.getGhostSkillCue('unknown_ghost'), 'scare_match');
});

test('sfx BGM toggle, mode switcher, and headless playback calls never throw', () => {
  const sfx = createSfx();
  assert.equal(typeof sfx.isBgmEnabled(), 'boolean');

  sfx.setBgm(false);
  assert.equal(sfx.isBgmEnabled(), false);
  sfx.setBgm(true);
  assert.equal(sfx.isBgmEnabled(), true);

  for (const mode of ['lobby', 'night', 'cutscene', 'chaos', 'silent']) {
    sfx.setBgmMode(mode);
    assert.equal(sfx.getBgmMode(), mode);
  }
  sfx.setBgmMode('invalid_mode');
  assert.equal(sfx.getBgmMode(), 'lobby');

  assert.doesNotThrow(() => {
    sfx.unlock();
    sfx.play('warp_whoosh');
    sfx.playCombo(4);
    sfx.playScare({ ghostType: 'ghost_devil', matched: true, skillTriggered: true, combo: 3 });
    sfx.playJuice({ sfx: 'event_chaos' });
  });
});

test('every static sfx.play literal in main.js exists in sfx.listCues()', () => {
  const sfx = createSfx();
  const cues = new Set(sfx.listCues());
  const mainSrc = fs.readFileSync(path.join(ROOT, 'src/game/main.js'), 'utf8');

  const matches = [...mainSrc.matchAll(/sfx\.play\(\s*'([a-z0-9_]+)'\s*\)/g)];
  assert.ok(matches.length > 0, 'expected static sfx.play calls in main.js');
  for (const m of matches) {
    assert.ok(cues.has(m[1]), `main.js calls unknown cue '${m[1]}'`);
  }
});
