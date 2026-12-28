import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  newGame, nightResult, runNight, shop, maxGhostCount, startNewGamePlus,
  furnitureUpgradeCost, buyManagerRoomItem, equipManagerRoomItem, isConditionMet,
} from '../src/logic/economy.js';
import {
  MANAGER_SKILL_IDS, defaultManagerSkills, sanitizeManagerSkills,
  managerSkillLevel, unlockedManagerSkills, syncManagerSkillAfterRoomBuy,
  equipManagerSkill, toggleManagerWarp, getManagerSkillBuffs,
  isWarpUnlocked, isWarpActive,
} from '../src/logic/manager-skills.js';
import { sanitizeState } from '../src/game/save.js';

const cfg = JSON.parse(readFileSync(new URL('../data/balance.json', import.meta.url), 'utf8'));
cfg.managerRoom = JSON.parse(readFileSync(new URL('../data/manager_room.json', import.meta.url), 'utf8'));
cfg.managerSkills = JSON.parse(readFileSync(new URL('../data/manager_skills.json', import.meta.url), 'utf8'));
const thTxt = JSON.parse(readFileSync(new URL('../data/manager_skills_th.json', import.meta.url), 'utf8'));

test('manager skills JSON maps all 5 room slots to 5 passive skills with 3 levels and Thai copy', () => {
  assert.equal(cfg.managerSkills.skills.length, 5);
  const slots = new Set();
  for (const id of MANAGER_SKILL_IDS) {
    const def = cfg.managerSkills.skills.find((x) => x.id === id);
    assert.ok(def, `missing skill def ${id}`);
    assert.equal(def.levels.length, 3);
    assert.ok(def.slot, `missing linked room slot for ${id}`);
    slots.add(def.slot);
    assert.ok(thTxt.skills[id]?.name, `missing Thai name for ${id}`);
    assert.ok(thTxt.skills[id]?.visual, `missing Thai visual desc for ${id}`);
  }
  assert.equal(slots.size, 5);
});

test('Model B: skill levels derive from owned Manager Room decor and stay active even when decorating freely', () => {
  let s = { ...newGame(cfg), wallet: { money: 200000, fear: 200000 }, seals: 3, rooms: 8 };
  assert.equal(managerSkillLevel(cfg, s, 'golden_bell'), 0);
  assert.equal(unlockedManagerSkills(cfg, s).length, 0);

  // Buy 1st desk item -> golden_bell Lv.1 unlocked & auto-equipped
  s = buyManagerRoomItem(cfg, cfg.managerRoom, s, 'desk_vintage', isConditionMet);
  s = syncManagerSkillAfterRoomBuy(cfg, s, 'desk');
  assert.equal(managerSkillLevel(cfg, s, 'golden_bell'), 1);
  assert.equal(s.managerSkills.equipped, 'golden_bell');

  // Switch displayed room desk back to starter crate for aesthetics -> skill remains Lv.1 & equipped!
  s = equipManagerRoomItem(cfg.managerRoom, s, 'desk_crate');
  assert.equal(s.managerRoom.equipped.desk, 'desk_crate');
  assert.equal(managerSkillLevel(cfg, s, 'golden_bell'), 1);
  assert.equal(getManagerSkillBuffs(cfg, s).equipped, 'golden_bell');

  // Buy 2nd & 3rd desk items -> golden_bell automatically reaches Lv.3
  s = buyManagerRoomItem(cfg, cfg.managerRoom, s, 'desk_accountant', isConditionMet);
  s = buyManagerRoomItem(cfg, cfg.managerRoom, s, 'desk_executive', isConditionMet);
  assert.equal(managerSkillLevel(cfg, s, 'golden_bell'), 3);

  // Buy lamp item -> spook_aura Lv.1 unlocked; player can switch 1/1 slot cleanly
  s = buyManagerRoomItem(cfg, cfg.managerRoom, s, 'lamp_linen', isConditionMet);
  assert.equal(managerSkillLevel(cfg, s, 'spook_aura'), 1);
  assert.equal(s.managerSkills.equipped, 'golden_bell'); // stays on current until switched
  s = equipManagerSkill(cfg, s, 'spook_aura');
  const b = getManagerSkillBuffs(cfg, s);
  assert.equal(b.equipped, 'spook_aura');
  assert.equal(b.moneyPct, 0);
  assert.ok(b.phobiaBonusPct > 0);
});

test('NG+ Warp stacks as dedicated bonus slot alongside 1 main passive skill', () => {
  let s = { ...newGame(cfg), wallet: { money: 10000, fear: 10000 }, seals: 5, endings: ['partners'] };
  s = buyManagerRoomItem(cfg, cfg.managerRoom, s, 'desk_vintage', isConditionMet);
  s = syncManagerSkillAfterRoomBuy(cfg, s, 'desk');
  assert.equal(isWarpUnlocked(s), false);

  let ng = startNewGamePlus(cfg, s);
  assert.equal(isWarpUnlocked(ng), true);
  assert.equal(isWarpActive(ng), true);
  assert.equal(ng.managerSkills.equipped, 'golden_bell');
  assert.equal(managerSkillLevel(cfg, ng, 'golden_bell'), 1);

  const b = getManagerSkillBuffs(cfg, ng);
  assert.equal(b.equipped, 'golden_bell');
  assert.equal(b.warpActive, true);
  assert.ok(b.moneyPct > 0);

  ng = toggleManagerWarp(ng);
  assert.equal(isWarpActive(ng), false);
  assert.equal(getManagerSkillBuffs(cfg, ng).equipped, 'golden_bell');
});

test('passive skills affect economy and unequipping master_builder Lv.3 at cap+1 never deletes ghosts', () => {
  const base = {
    ...newGame(cfg),
    seals: 0,
    night: 10,
    wallet: { money: 200000, fear: 200000 },
  };
  const baseReport = nightResult(cfg, base);
  const baseRoomCost = shop(cfg, base).find((i) => i.type === 'room').cost;
  const baseFurnCost = furnitureUpgradeCost(cfg, base, 'bed');
  const baseGhostCap = maxGhostCount(cfg, base);

  // golden_bell Lv.3 via owning all 3 non-starter desks
  let sMoney = {
    ...base,
    managerRoom: { ...base.managerRoom, owned: [...base.managerRoom.owned, 'desk_vintage', 'desk_accountant', 'desk_executive'] },
    managerSkills: { equipped: 'golden_bell', warpOn: true },
  };
  assert.ok(nightResult(cfg, sMoney).money > baseReport.money);

  // master_builder Lv.3 via owning all 3 non-starter walls
  let sBuild = {
    ...base,
    managerRoom: { ...base.managerRoom, owned: [...base.managerRoom.owned, 'wall_wine', 'wall_library', 'wall_mulberry'] },
    managerSkills: { equipped: 'master_builder', warpOn: true },
  };
  assert.ok(shop(cfg, sBuild).find((i) => i.type === 'room').cost < baseRoomCost);
  assert.ok(furnitureUpgradeCost(cfg, sBuild, 'bed') < baseFurnCost);
  assert.equal(maxGhostCount(cfg, sBuild), baseGhostCap + 1);

  // Fill roster to cap + 1, then unequip master_builder -> ghosts preserved, hiring blocked cleanly
  const fullRoster = Array.from({ length: baseGhostCap + 1 }, (_, i) => ({
    uid: `g${i + 1}`, type: 'ghost_basic', level: 1, trait: 'dark', stamina: 100, resting: false, floor: -1,
  }));
  const overCapState = equipManagerSkill(cfg, { ...sBuild, ghostRoster: fullRoster }, null);
  assert.equal(overCapState.ghostRoster.length, baseGhostCap + 1);
  assert.equal(maxGhostCount(cfg, overCapState), baseGhostCap);
  assert.equal(shop(cfg, overCapState).some((i) => i.type === 'hire'), false);

  // ghost_tea Lv.3 reduces stamina drain
  const sTea = {
    ...base,
    managerRoom: { ...base.managerRoom, owned: [...base.managerRoom.owned, 'corner_teapot', 'corner_velvet', 'corner_blackcat'] },
    managerSkills: { equipped: 'ghost_tea', warpOn: true },
  };
  assert.ok(runNight(cfg, sTea).ghostRoster[0].stamina > runNight(cfg, base).ghostRoster[0].stamina);
});

test('save sanitizer migrates legacy saves cleanly and clears equipped skill if required decor is not owned', () => {
  const rawUnowned = {
    ...newGame(cfg),
    managerSkills: { levels: { golden_bell: 3 }, equipped: 'golden_bell', warpOn: false },
  };
  const clean1 = sanitizeState(cfg, rawUnowned);
  assert.equal(clean1.managerSkills.equipped, null);
  assert.equal(clean1.managerSkills.warpOn, false);
  assert.equal(clean1.managerSkills.levels, undefined);

  const rawOwned = {
    ...newGame(cfg),
    managerRoom: { owned: ['wall_wood', 'desk_crate', 'desk_vintage'], equipped: { desk: 'desk_crate' } },
    managerSkills: { equipped: 'golden_bell', warpOn: true },
  };
  const clean2 = sanitizeState(cfg, rawOwned);
  assert.equal(clean2.managerSkills.equipped, 'golden_bell');
  assert.equal(managerSkillLevel(cfg, clean2, 'golden_bell'), 1);
  assert.deepEqual(sanitizeManagerSkills(null, cfg, null), defaultManagerSkills());
});
