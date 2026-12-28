// Pure: which devil note fits the current state.
import { ghostPower } from '../logic/economy.js';

export function devilTrigger(cfg, s) {
  const goal = cfg.seals[Math.min(s.seals, cfg.seals.length - 1)];
  const m = Math.min(1, s.lifetime.money / goal.money);
  const f = Math.min(1, s.lifetime.fear / goal.fear);
  if (m - f > 0.3) return 'money_ahead';
  if (f - m > 0.3) return 'fear_ahead';
  const active = s.ghostRoster.filter((g) => !g.resting);
  const strongest = active.length ? Math.max(...active.map((g) => ghostPower(cfg, g))) : 0;
  const toughest = Math.max(...Object.keys(cfg.luxury.mix[s.luxury]).map((id) => cfg.guests[id].nerve));
  return strongest < toughest * 0.6 ? 'brave_guest' : 'idle';
}
