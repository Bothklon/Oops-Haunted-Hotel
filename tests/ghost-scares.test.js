import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { newGame, nightResult, evalGhostScareSkill } from '../src/logic/economy.js';

const cfg = JSON.parse(fs.readFileSync(new URL('../data/balance.json', import.meta.url), 'utf8'));

test('all 10 ghosts define data-driven scareAnim with unique style and Thai skillTag', () => {
  const ids = Object.keys(cfg.ghosts);
  assert.equal(ids.length, 10);
  const styles = new Set();
  for (const id of ids) {
    const anim = cfg.ghosts[id].scareAnim;
    assert.ok(anim && typeof anim === 'object', `${id} missing scareAnim`);
    assert.ok(typeof anim.style === 'string' && anim.style.length > 0, `${id} missing scareAnim.style`);
    assert.ok(typeof anim.fx === 'string' && anim.fx.length > 0, `${id} missing scareAnim.fx`);
    assert.ok(typeof anim.skillTag === 'string' && anim.skillTag.length > 0, `${id} missing scareAnim.skillTag`);
    styles.add(anim.style);
  }
  assert.equal(styles.size, 10, 'each ghost should have its own unique scareAnim.style');
});

test('evalGhostScareSkill triggers deterministically for each ghost passive condition', () => {
  // Billy (ghost_basic): first hit of night
  assert.equal(evalGhostScareSkill(cfg, 'ghost_basic', { hitIndex: 0 }).skillTriggered, true);
  assert.equal(evalGhostScareSkill(cfg, 'ghost_basic', { hitIndex: 1 }).skillTriggered, false);
  // Midnight (ghost_cat): high fear ratio tips
  assert.equal(evalGhostScareSkill(cfg, 'ghost_cat', { ratio: 0.7 }).skillTriggered, true);
  assert.equal(evalGhostScareSkill(cfg, 'ghost_cat', { ratio: 0.2 }).skillTriggered, false);
  // Melody (ghost_musicbox): phobia match
  assert.equal(evalGhostScareSkill(cfg, 'ghost_musicbox', { matched: true }).skillTriggered, true);
  assert.equal(evalGhostScareSkill(cfg, 'ghost_musicbox', { matched: false }).skillTriggered, false);
  // Madame Velvet (ghost_mid): floor assigned match
  assert.equal(evalGhostScareSkill(cfg, 'ghost_mid', { floorMatch: true }).skillTriggered, true);
  assert.equal(evalGhostScareSkill(cfg, 'ghost_mid', { floorMatch: false }).skillTriggered, false);
  // Dolly (ghost_doll): sturdy guest or solid scare
  assert.equal(evalGhostScareSkill(cfg, 'ghost_doll', { nerve: 300, ratio: 0.2 }).skillTriggered, true);
  assert.equal(evalGhostScareSkill(cfg, 'ghost_doll', { nerve: 80, ratio: 0.2 }).skillTriggered, false);
  // Mr. Bell (ghost_bellboy): first hit
  assert.equal(evalGhostScareSkill(cfg, 'ghost_bellboy', { hitIndex: 0 }).skillTriggered, true);
  assert.equal(evalGhostScareSkill(cfg, 'ghost_bellboy', { hitIndex: 2 }).skillTriggered, false);
  // Mira (ghost_mirror): theme matched room
  assert.equal(evalGhostScareSkill(cfg, 'ghost_mirror', { themeMatched: true }).skillTriggered, true);
  assert.equal(evalGhostScareSkill(cfg, 'ghost_mirror', { themeMatched: false }).skillTriggered, false);
  // Mrs. Dusty (ghost_maid): bonus extra room hit
  assert.equal(evalGhostScareSkill(cfg, 'ghost_maid', { hitIndex: 5, baseTargets: 5 }).skillTriggered, true);
  assert.equal(evalGhostScareSkill(cfg, 'ghost_maid', { hitIndex: 2, baseTargets: 5 }).skillTriggered, false);
  // Lord Grave (ghost_boss): combo active
  assert.equal(evalGhostScareSkill(cfg, 'ghost_boss', { combo: true }).skillTriggered, true);
  assert.equal(evalGhostScareSkill(cfg, 'ghost_boss', { combo: false }).skillTriggered, false);
  // Count Debit (ghost_devil): always debt-collecting
  assert.equal(evalGhostScareSkill(cfg, 'ghost_devil', {}).skillTriggered, true);
});

test('nightResult attaches ghostType, scareStyle, skillTriggered, and skillTag without NaN', () => {
  const s = newGame(cfg);
  s.seals = 2; // unlocks combo2 so Lord Grave's combo passive triggers
  s.rooms = 4;
  s.ghostRoster = [
    { uid: 'g1', type: 'ghost_basic', level: 2, stamina: 100, floor: 0, resting: false },
    { uid: 'g2', type: 'ghost_boss', level: 2, stamina: 100, floor: -1, resting: false },
  ];
  const r = nightResult(cfg, s);
  assert.ok(r.scares.length > 0);
  assert.ok(Number.isFinite(r.money) && Number.isFinite(r.fear));
  for (const sc of r.scares) {
    assert.ok(typeof sc.ghostType === 'string' && sc.ghostType.length > 0);
    assert.ok(typeof sc.scareStyle === 'string' && sc.scareStyle.length > 0);
    assert.equal(typeof sc.skillTriggered, 'boolean');
    assert.equal(typeof sc.skillTag, 'string');
    if (sc.skillTriggered) assert.ok(sc.skillTag.length > 0);
    else assert.equal(sc.skillTag, '');
  }
  const bossScares = r.scares.filter((x) => x.ghostType === 'ghost_boss');
  assert.ok(bossScares.length > 0 && bossScares.every((x) => x.skillTriggered === true));
});
