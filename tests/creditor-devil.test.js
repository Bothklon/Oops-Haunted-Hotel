import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  newGame, buy, shop, runNight, nightResult, checkSeals, claimEnding, startNewGamePlus, canStartNewGamePlus,
  isGhostUnlocked, isGhostHinted, isRoundFinished, laggingSide, newlyUnlockedCharacters,
} from '../src/logic/economy.js';
import { sanitizeState } from '../src/game/save.js';

const cfg = JSON.parse(readFileSync(new URL('../data/balance.json', import.meta.url)));
const ID = 'ghost_devil';
const save = (s) => sanitizeState(cfg, JSON.parse(JSON.stringify(s)));
const earn = (s, money, fear) => checkSeals(cfg, { ...s, lifetime: { money, fear } });
const paid = (s) => earn(s, 5e6, 5e6);
const hire = (s) => buy(cfg, { ...s, wallet: { money: 1e9, fear: 1e9 } }, { type: 'hire', id: ID });

test('a new round needs this round to be finished: old endings no longer skip rounds', () => {
  const r2 = startNewGamePlus(cfg, claimEnding(cfg, paid(newGame(cfg)), 'partners'));
  assert.equal(r2.meta.cycle, 1);
  assert.deepEqual(r2.endings, ['partners']);
  assert.equal(canStartNewGamePlus(cfg, r2), false);
  assert.equal(startNewGamePlus(cfg, r2), r2);
  assert.equal(canStartNewGamePlus(cfg, save(r2)), false);
  assert.equal(startNewGamePlus(cfg, paid(r2)).meta.cycle, 2);
});

test('unlocks at the end of round 2, at once and for good; hinted after round 1', () => {
  const r1 = newGame(cfg);
  assert.equal(isGhostHinted(cfg, r1, ID), false);
  assert.equal(isGhostHinted(cfg, r1, 'ghost_boss'), true);
  const r1done = paid(r1);
  assert.equal(isGhostHinted(cfg, r1done, ID), true);
  assert.equal(isGhostUnlocked(cfg, r1done, ID), false);
  const r2 = startNewGamePlus(cfg, r1done);
  assert.equal(isGhostUnlocked(cfg, r2, ID), false);
  const r2done = paid(r2);
  assert.deepEqual(newlyUnlockedCharacters(cfg, r2, r2done).ghosts.filter((g) => g === ID), [ID]);
  assert.equal(hire(r2done).ghostRoster.at(-1).type, ID);
  const r3 = startNewGamePlus(cfg, r2done);
  assert.equal(isGhostUnlocked(cfg, r3, ID), true);
  assert.equal(isGhostUnlocked(cfg, startNewGamePlus(cfg, paid(r3)), ID), true);
});

test('any ending finishes the round, also one collected before, and it stays finished', () => {
  const r2 = { ...startNewGamePlus(cfg, paid(newGame(cfg))), endings: ['partners', 'tycoon'] };
  const rich = earn(r2, 5e6, 1000);
  assert.equal(claimEnding(cfg, rich, 'partners'), rich);
  const closed = claimEnding(cfg, rich, 'tycoon');
  assert.ok(isRoundFinished(closed) && isGhostUnlocked(cfg, closed, ID));
  // Fear catches up later, so the ending is no longer on offer.
  const later = save(earn(closed, 5e6, 4e6));
  assert.ok(canStartNewGamePlus(cfg, later) && isGhostUnlocked(cfg, later, ID));
});

test('old saves without the finished count stay playable', () => {
  const old = (cycle, over = {}) => save({ ...newGame(cfg), meta: { cycle, perks: { warp: true } }, ...over });
  assert.equal(isGhostUnlocked(cfg, old(1), ID), false);
  assert.equal(isGhostUnlocked(cfg, old(2), ID), true);
  assert.equal(isGhostUnlocked(cfg, old(1, { lifetime: { money: 5e6, fear: 5e6 } }), ID), true);
  assert.equal(canStartNewGamePlus(cfg, old(0, { endings: ['tycoon'] })), true);
  assert.equal(canStartNewGamePlus(cfg, old(1, { endings: ['tycoon'] })), false);
  assert.equal(old(1, { meta: { cycle: 1, finished: 99 } }).meta.finished, 2);
});

test('only one can be hired, also after loading an edited save', () => {
  const s = hire(startNewGamePlus(cfg, paid(startNewGamePlus(cfg, paid(newGame(cfg))))));
  assert.equal(s.ghostRoster.filter((g) => g.type === ID).length, 1);
  assert.equal(shop(cfg, s).some((i) => i.type === 'hire' && i.id === ID), false);
  const twin = { ...s, ghostRoster: [...s.ghostRoster, { ...s.ghostRoster.at(-1), uid: 'g99' }] };
  assert.equal(save(twin).ghostRoster.filter((g) => g.type === ID).length, 1);
});

test('the skill helps the side that is behind, and costs more stamina', () => {
  const state = (money, fear) => ({ ...newGame(cfg), lifetime: { money, fear }, ghostRoster: [{ uid: 'g1', type: ID, level: 1, trait: 'dark', stamina: 100, resting: false, floor: -1 }] });
  const plain = structuredClone(cfg);
  delete plain.ghosts[ID].passive;
  const gain = (s) => { const a = nightResult(cfg, s), b = nightResult(plain, s); return { money: a.money - b.money, fear: a.fear - b.fear }; };
  const poor = state(100, 5000), calm = state(5000, 100);
  assert.equal(laggingSide(cfg, poor), 'money');
  assert.equal(laggingSide(cfg, calm), 'fear');
  assert.ok(gain(poor).money > 0 && gain(poor).fear === 0);
  assert.ok(gain(calm).fear > 0);
  assert.ok(runNight(cfg, poor).ghostRoster[0].stamina < runNight(plain, poor).ghostRoster[0].stamina);
});

test('every unlock condition in the ghost and guest lists is one the game checks', () => {
  const known = new Set(['seal', 'rooms', 'theme', 'furniture', 'collectionGhosts', 'collectionGuests', 'endings', 'ngPlusCycle', 'finishedRounds']);
  for (const entry of [...Object.values(cfg.ghosts), ...Object.values(cfg.guests)]) {
    for (const key of Object.keys(entry.unlockBy ?? {})) assert.ok(known.has(key), key);
  }
});
