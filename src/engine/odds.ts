import { BET_CFG } from '../config/betting';
import { BET_TYPES, type BetType, type Odds, type Training } from './types';

export interface OddsEntry {
  history: { distance: number; points: number }[];
  training: Training;
}

/** 公開情報(戦績と調教評価)だけから勝率を求める */
export function winProbabilities(entries: readonly OddsEntry[], distance: number): number[] {
  const { scoreBase, strengthPower, distanceRange, trainingLevel } = BET_CFG;
  const v = entries.map(e => {
    const score = e.history.reduce(
      (a, r) => a + r.points * Math.max(0, 1 - Math.abs(r.distance - distance) / distanceRange), 0);
    return (score + scoreBase) ** strengthPower * Math.exp(trainingLevel[e.training]);
  });
  const sum = v.reduce((a, b) => a + b, 0);
  return v.map(x => x / sum);
}

/** 勝率から全券種のオッズを求める。1着、2着、3着を順に決めていく方式 */
export function calcOdds(p: readonly number[]): Odds {
  const { returnRate, minOdds, maxOdds, lambda2, lambda3 } = BET_CFG;
  const n = p.length, q2 = p.map(x => x ** lambda2), q3 = p.map(x => x ** lambda3);
  const s2 = q2.reduce((a, b) => a + b, 0), s3 = q3.reduce((a, b) => a + b, 0);
  const table = Object.fromEntries(BET_TYPES.map(t => [t, {}])) as Odds; // まず確率を入れ、最後にオッズへ変える
  const add = (type: BetType, key: string | number, x: number) => { table[type][key] = (table[type][key] ?? 0) + x; };
  const asc2 = (a: number, b: number) => (a < b ? `${a}-${b}` : `${b}-${a}`);
  const asc3 = (...a: number[]) => a.sort((x, y) => x - y).join('-');
  for (let i = 0; i < n; i++) {
    add('win', i, p[i]);
    add('place', i, p[i]);
    for (let j = 0; j < n; j++) if (j !== i) {
      const ij = p[i] * q2[j] / (s2 - q2[i]);
      add('exacta', `${i}-${j}`, ij);
      add('quinella', asc2(i, j), ij);
      add('place', j, ij);
      for (let k = 0; k < n; k++) if (k !== i && k !== j) {
        const ijk = ij * q3[k] / (s3 - q3[i] - q3[j]);
        add('trifecta', `${i}-${j}-${k}`, ijk);
        add('trio', asc3(i, j, k), ijk);
        add('place', k, ijk);
        add('wide', asc2(i, j), ijk);
        add('wide', asc2(i, k), ijk);
        add('wide', asc2(j, k), ijk);
      }
    }
  }
  for (const type of BET_TYPES) for (const key in table[type]) {
    table[type][key] = Math.max(minOdds, Math.min(maxOdds[type], Math.floor((returnRate / table[type][key]) * 10) / 10));
  }
  return table;
}

const cache = new WeakMap<readonly number[], Odds>();
/** 組み合わせが多く、保存すると大きくなるので、保存した勝率からそのつど求める(同じ配列なら使い回す) */
export function oddsFromProb(p: readonly number[]): Odds {
  let o = cache.get(p);
  if (!o) cache.set(p, (o = calcOdds(p)));
  return o;
}

/** 人気順(1始まり)。同率は並び順の早い方を上位とする */
export function popularityRanks(p: readonly number[]): number[] {
  const ranks = new Array<number>(p.length);
  p.map((_, i) => i).sort((a, b) => p[b] - p[a] || a - b).forEach((i, r) => { ranks[i] = r + 1; });
  return ranks;
}
