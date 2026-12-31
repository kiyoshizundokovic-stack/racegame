import { BET_CFG } from '../config/betting';
import type { Odds, Training } from './types';

export interface OddsEntry {
  history: { distance: number; points: number }[];
  training: Training;
}

/** 公開情報(戦績と調教評価)だけから勝率を求める */
export function winProbabilities(entries: readonly OddsEntry[], distance: number): number[] {
  const { scoreBase, scorePower, distanceRange, trainingLevel } = BET_CFG;
  const v = entries.map(e => {
    const score = e.history.reduce(
      (a, r) => a + r.points * Math.max(0, 1 - Math.abs(r.distance - distance) / distanceRange), 0);
    return (score + scoreBase) ** scorePower * Math.exp(trainingLevel[e.training]);
  });
  const sum = v.reduce((a, b) => a + b, 0);
  return v.map(x => x / sum);
}

/** 勝率から3券種のオッズを求める(Harvilleの式)。添字は p の並び順 */
export function calcOdds(p: readonly number[]): Odds {
  const { returnRate, minOdds, maxOdds } = BET_CFG;
  const n = p.length, top3 = p.slice(), quinella: Odds['quinella'] = [];
  const odds = (prob: number, max: number) =>
    Math.max(minOdds, Math.min(max, Math.floor((returnRate / prob) * 10) / 10));
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) if (i !== j) {
    const ij = (p[i] * p[j]) / (1 - p[i]);
    top3[j] += ij;
    for (let k = 0; k < n; k++) if (k !== i && k !== j) top3[k] += (ij * p[k]) / (1 - p[i] - p[j]);
    if (i < j) quinella.push({ pair: [i, j], odds: odds(ij + (p[i] * p[j]) / (1 - p[j]), maxOdds.quinella) });
  }
  return { win: p.map(x => odds(x, maxOdds.win)), place: top3.map(x => odds(x, maxOdds.place)), quinella };
}

/** 人気順(1始まり)。同率は並び順の早い方を上位とする */
export function popularityRanks(p: readonly number[]): number[] {
  const ranks = new Array<number>(p.length);
  p.map((_, i) => i).sort((a, b) => p[b] - p[a] || a - b).forEach((i, r) => { ranks[i] = r + 1; });
  return ranks;
}
