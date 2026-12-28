// Bot player: simulates 3 strategies (balanced, money-first, fear-first) and checks 10h pacing & dead-zones.
import { readFileSync } from 'node:fs';
import { newGame, sanitizeMeta, runNight, shop, apply, buy, nightResult, toggleGhostRest } from '../src/logic/economy.js';
import { buyGear, equipGear, gearWearer, isGearOwned } from '../src/logic/ghost-gear.js';

const cfg = JSON.parse(readFileSync(new URL('../data/balance.json', import.meta.url)));
cfg.ghostGear = JSON.parse(readFileSync(new URL('../data/ghost_gear.json', import.meta.url)));
const useGear = !process.argv.includes('--no-gear');
// --cycle=2 plays round 3 (New Game+ bonus and the creditor devil); --no-devil removes him to compare.
const cycle = Number(process.argv.find((a) => a.startsWith('--cycle='))?.split('=')[1] ?? 0);
if (process.argv.includes('--no-devil')) delete cfg.ghosts.ghost_devil;

function bestItem(s, currency, weights) {
  const now = nightResult(cfg, s);
  let best = null;
  for (const item of shop(cfg, s).filter((i) => i.currency === currency)) {
    const r = nightResult(cfg, apply(cfg, s, item));
    const gain = (r.money - now.money) * weights.m + (r.fear - now.fear) * weights.f;
    const score = gain / item.cost;
    if (score > 0 && (!best || score > best.score)) best = { ...item, score };
  }
  return best;
}

// Buys the affordable gear piece that earns most tonight, on its best wearer with a free slot.
// Stamina gear shows no gain in one night, so the bot takes it once it costs less than a night's income.
function buyBestGear(s, weights) {
  const now = nightResult(cfg, s);
  let best = null;
  for (const it of cfg.ghostGear.items) {
    if (isGearOwned(s, it.id) || !s.ghostGear.unlocked.includes(it.id) || s.wallet[it.currency] < it.cost) continue;
    for (const g of s.ghostRoster.filter((x) => !x.gear?.[it.slot])) {
      const next = buyGear(cfg, s, it.id, g.uid);
      const r = nightResult(cfg, next);
      let gain = (r.money - now.money) * weights.m + (r.fear - now.fear) * weights.f;
      if (it.line === 'stamina' && it.cost <= now[it.currency]) gain = Math.max(gain, 1);
      if (gain > 0 && it.cost <= gain * 400 && (!best || gain / (it.cost + 1) > best.score)) best = { next, id: it.id, score: gain / (it.cost + 1) };
      else if (gain > 0 && it.line === 'stamina') best ??= { next, id: it.id, score: 0 };
    }
  }
  return best;
}

// Moves the gear onto the ghosts that earn most with it, like a player who re-dresses the team now and then.
function redress(s, weights) {
  const value = (x) => { const r = nightResult(cfg, x); return r.money * weights.m + r.fear * weights.f; };
  let best = value(s);
  for (const id of s.ghostGear.owned) {
    for (const g of s.ghostRoster) {
      if (gearWearer(s, id)?.uid === g.uid) continue;
      const next = equipGear(cfg, s, g.uid, id);
      const v = value(next);
      if (v > best) { best = v; s = next; }
    }
  }
  return s;
}

function runBot(name, weights, restStrategy = true) {
  let s = { ...newGame(cfg), meta: sanitizeMeta({ cycle, finished: cycle }) };
  let devilNight = null;
  let seen = 0;
  let lastSeal = 0;
  let lastBuy = 0;
  let maxGap = 0;
  const sealReport = [];
  const gearLog = {};

  while (s.seals < cfg.seals.length && s.night < 1500) {
    // Simple stamina management: if we have >=2 ghosts, rest any ghost below 25 stamina (keeping at least 1 active).
    if (restStrategy && s.ghostRoster.length >= 2) {
      const activeCount = s.ghostRoster.filter((g) => !g.resting).length;
      let canRest = activeCount - 1;
      for (const g of s.ghostRoster) {
        if (!g.resting && g.stamina < 25 && canRest > 0) {
          s = toggleGhostRest(s, g.uid);
          canRest--;
        }
      }
    }

    s = runNight(cfg, s);
    let bought = false;
    for (const currency of ['money', 'fear']) {
      for (let item = bestItem(s, currency, weights); item; item = bestItem(s, currency, weights)) {
        const next = buy(cfg, s, item);
        if (next === s) break;
        s = next;
        bought = true;
      }
    }
    if (devilNight === null && s.ghostRoster.some((g) => g.type === 'ghost_devil')) devilNight = s.night;
    for (const id of s.ghostGear.unlocked) gearLog[id] ??= { unlock: s.night, income: nightResult(cfg, s) };
    if (useGear) {
      for (let pick = buyBestGear(s, weights); pick; pick = buyBestGear(s, weights)) {
        s = pick.next;
        gearLog[pick.id].bought = s.night;
        bought = true;
      }
      if (s.night % 20 === 0) s = redress(s, weights);
    }
    if (bought) {
      maxGap = Math.max(maxGap, s.night - lastBuy);
      lastBuy = s.night;
    }

    while (seen < s.seals) {
      seen++;
      const r = nightResult(cfg, s);
      const mins = ((s.night - lastSeal) * cfg.nightSeconds / 60).toFixed(1);
      sealReport.push(`  seal${seen}: night ${s.night} (+${mins}m) rooms=${s.rooms} lux=${s.luxury} decor=${s.decorLevel} ghosts=${s.ghostRoster.length} perNight=${r.money}/${r.fear}`);
      lastSeal = s.night;
    }
  }
  const tailGap = s.night - lastBuy;
  maxGap = Math.max(maxGap, tailGap);
  const totalMin = (s.night * cfg.nightSeconds / 60).toFixed(1);
  console.log(`\n=== ${name} === total: ${s.night} nights (${totalMin} min = ${(totalMin / 60).toFixed(2)} h) | seals=${s.seals} | maxBuyGap=${(maxGap * cfg.nightSeconds / 60).toFixed(1)}m | tailGap=${(tailGap * cfg.nightSeconds / 60).toFixed(1)}m`);
  for (const line of sealReport) console.log(line);
  if (devilNight !== null) console.log(`  creditor devil hired night ${devilNight}, now Lv.${s.ghostRoster.find((g) => g.type === 'ghost_devil').level}`);
  const min = (n) => (n * cfg.nightSeconds / 60).toFixed(0).padStart(4);
  for (const it of [...cfg.ghostGear.items].sort((a, b) => (gearLog[a.id]?.unlock ?? 1e9) - (gearLog[b.id]?.unlock ?? 1e9))) {
    const g = gearLog[it.id];
    console.log(`  ${it.id.padEnd(17)} ${g ? `unlock ${min(g.unlock)}m  bought ${g.bought ? min(g.bought) + 'm' : '   -'}  cost ${it.cost} ${it.currency} = ${(it.cost / g.income[it.currency]).toFixed(1)} nights` : 'never unlocked'}`);
  }
}

runBot('Balanced', { m: 1, f: 1 });
runBot('Money-Focus', { m: 2.5, f: 0.4 });
runBot('Fear-Focus', { m: 0.4, f: 2.5 });
