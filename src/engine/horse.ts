import { NAME_CFG } from '../config/names';
import { CFG, HORSE_CFG } from '../config/sim';
import { pick } from './rng';
import { STAT_KEYS, TRAININGS, type Horse, type Rng, type Stats, type Training } from './types';

export function isValidStats(s: Stats): boolean {
  const { pairMax, totalMin } = HORSE_CFG;
  return s.burst + s.sustain <= pairMax && s.stamina + s.cruise <= pairMax &&
    s.speed + s.cornering <= pairMax && s.speed + s.cruise <= pairMax &&
    STAT_KEYS.reduce((a, k) => a + s[k], 0) >= totalMin;
}

export function generateStats(rng: Rng): Stats {
  for (;;) {
    const s = Object.fromEntries(STAT_KEYS.map(k => [k, 1 + Math.floor(rng() * HORSE_CFG.statMax)])) as Stats;
    if (isValidStats(s)) return s;
  }
}

export function generateName(rng: Rng, used: ReadonlySet<string>): string {
  for (;;) {
    const name = pick(NAME_CFG.heads, rng) + pick(NAME_CFG.tails, rng);
    if (name.length >= 2 && name.length <= 9 && !used.has(name) && !NAME_CFG.blocked.includes(name)) return name;
  }
}

export function generateHorses(count: number, rng: Rng): Horse[] {
  const used = new Set<string>();
  return Array.from({ length: count }, (_, id) => {
    const name = generateName(rng, used);
    used.add(name);
    return { id, name, stats: generateStats(rng) };
  });
}

export function drawTraining(rng: Rng): Training {
  const { weights } = CFG.training;
  let x = rng() * TRAININGS.reduce((a, t) => a + weights[t], 0);
  for (const t of TRAININGS) if ((x -= weights[t]) < 0) return t;
  return 'E';
}
