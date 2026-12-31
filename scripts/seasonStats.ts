import { CALENDAR, getRace } from '../src/config/season';
import { dividendsOf } from '../src/engine/betting';
import { oddsFromProb } from '../src/engine/odds';
import { newSeason, revealRace, runRace } from '../src/engine/season';
import { BET_TYPES, type BetType } from '../src/engine/types';

/** 機械的に買ったときの区分。オッズの低い順に並べて分ける(1番人気は上位10%に含めない) */
export const BANDS = ['1番人気', '上位10%', '上位10〜40%', '残り'] as const;
const bandOf = (rank: number, n: number) => (rank === 0 ? 0 : rank < n * 0.1 ? 1 : rank < n * 0.4 ? 2 : 3);

/** [合計, 件数]。並列に計算した結果を足し合わせられる形で持つ */
type Tally = [sum: number, count: number];
type Kind = 'trial' | 'g1';
export interface SeasonTotals {
  favWin: Record<Kind, Tally>;
  favBack: Record<Kind, Tally>;
  blocked: Record<Kind, Tally>;
  /** 距離ごと(G1) */
  leaderWin: Record<string, Tally>;
  second: Record<string, number[]>;
  last: Record<string, number[]>;
  back: Record<BetType, Tally[]>;
}

const byKind = (): Record<Kind, Tally> => ({ trial: [0, 0], g1: [0, 0] });
const g1Distances = CALENDAR.filter(r => r.kind === 'g1').map(r => r.distance);
const emptyTotals = (): SeasonTotals => ({
  favWin: byKind(), favBack: byKind(), blocked: byKind(),
  leaderWin: Object.fromEntries(g1Distances.map(d => [d, [0, 0]])),
  second: Object.fromEntries(g1Distances.map(d => [d, []])),
  last: Object.fromEntries(g1Distances.map(d => [d, []])),
  back: Object.fromEntries(BET_TYPES.map(t => [t, BANDS.map(() => [0, 0])])) as unknown as SeasonTotals['back'],
});
const count = (t: Tally, x: number) => { t[0] += x; t[1]++; };

export function collectSeasons(from: number, to: number): SeasonTotals {
  const T = emptyTotals();
  for (let i = from; i < to; i++) {
    let s = newSeason(`balance-${i}`);
    while (s.card) {
      const { prob, raceId } = s.card;
      s = revealRace(runRace(s));
      const race = getRace(raceId);
      if (!prob || (race.kind !== 'trial' && race.kind !== 'g1')) continue;
      const { runs } = s.results.at(-1)!, order = runs.map(r => r.gate), table = oddsFromProb(prob);
      const won = runs[0].popularity === 1;
      count(T.favWin[race.kind], won ? 1 : 0);
      count(T.favBack[race.kind], won ? table.win[order[0] - 1] : 0);
      count(T.blocked[race.kind], runs.filter(r => r.events.some(e => e.type === 'blocked')).length);

      const hits = new Set(dividendsOf(table, order).map(d => `${d.type}:${d.gates.map(g => g - 1).join('-')}`));
      for (const type of BET_TYPES) {
        const all = Object.entries(table[type]).sort((a, b) => a[1] - b[1]);
        all.forEach(([key, odds], rank) => count(T.back[type][bandOf(rank, all.length)], hits.has(`${type}:${key}`) ? odds : 0));
      }
      if (race.kind === 'g1') {
        const lead = runs.reduce((a, b) => (b.cum[2] < a.cum[2] ? b : a));
        count(T.leaderWin[race.distance], lead.finish === 1 ? 1 : 0);
        T.second[race.distance].push(runs[1].time - runs[0].time);
        T.last[race.distance].push(runs.at(-1)!.time - runs[0].time);
      }
    }
  }
  return T;
}

/** 同じ形のデータを足し合わせる。[合計, 件数] は加算、測定値の一覧は連結 */
export function mergeTotals(parts: SeasonTotals[]): SeasonTotals {
  const T = emptyTotals();
  const add = (a: Tally, b: Tally) => { a[0] += b[0]; a[1] += b[1]; };
  for (const p of parts) {
    for (const k of ['trial', 'g1'] as const) for (const m of ['favWin', 'favBack', 'blocked'] as const) add(T[m][k], p[m][k]);
    for (const d of g1Distances) {
      add(T.leaderWin[d], p.leaderWin[d]);
      T.second[d] = T.second[d].concat(p.second[d]);
      T.last[d] = T.last[d].concat(p.last[d]);
    }
    for (const t of BET_TYPES) BANDS.forEach((_, i) => add(T.back[t][i], p.back[t][i]));
  }
  return T;
}

export const mean = ([sum, n]: Tally): number => sum / n;
export const median = (xs: number[]): number => {
  const s = xs.slice().sort((a, b) => a - b), m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};
