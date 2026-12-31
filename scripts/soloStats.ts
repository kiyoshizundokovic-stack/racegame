import { generateStats } from '../src/engine/horse';
import { simulateRace } from '../src/engine/race';
import { createRng } from '../src/engine/rng';
import { STAT_KEYS, type CourseId, type Rng, type StatKey, type Stats } from '../src/engine/types';

const HORSES = 3000, RUNS = 4, TOP = 0.05;

const solo = (stats: Stats, distance: number, course: CourseId, rng: Rng) =>
  simulateRace([{ stats, gate: 1, training: 'C' }], distance, course, rng)[0];

const meanTime = (stats: Stats, distance: number, course: CourseId, rng: Rng) => {
  let t = 0;
  for (let i = 0; i < RUNS; i++) t += solo(stats, distance, course, rng).time;
  return t / RUNS;
};

/** 連立一次方程式(正規方程式)を解く */
function solve(a: number[][], b: number[]): number[] {
  const n = b.length, m = a.map((r, i) => [...r, b[i]]);
  for (let c = 0; c < n; c++) {
    let p = c;
    for (let r = c + 1; r < n; r++) if (Math.abs(m[r][c]) > Math.abs(m[p][c])) p = r;
    [m[c], m[p]] = [m[p], m[c]];
    for (let r = 0; r < n; r++) if (r !== c) {
      const f = m[r][c] / m[c][c];
      for (let k = c; k <= n; k++) m[r][k] -= f * m[c][k];
    }
  }
  return m.map((r, i) => r[n] / r[i]);
}

/** 重回帰で「能力が1上がると何秒速くなるか」を求める */
function effects(pop: Stats[], times: number[]): Record<StatKey, number> {
  const avg = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
  const means = STAT_KEYS.map(k => avg(pop.map(s => s[k]))), mt = avg(times);
  const x = pop.map(s => STAT_KEYS.map((k, i) => s[k] - means[i]));
  const xtx = STAT_KEYS.map((_, i) => STAT_KEYS.map((_, j) => x.reduce((a, r) => a + r[i] * r[j], 0)));
  const xty = STAT_KEYS.map((_, i) => x.reduce((a, r, n) => a + r[i] * (times[n] - mt), 0));
  const beta = solve(xtx, xty);
  return Object.fromEntries(STAT_KEYS.map((k, i) => [k, -beta[i]])) as Record<StatKey, number>;
}

export interface SoloReport {
  sprintAt3000: number;
  milerLowControl: number;
  milerHighControl: number;
  effects: { distance: number; course: CourseId; effect: Record<StatKey, number> }[];
}

export function soloReport(g1s: { distance: number; course: CourseId }[], batches: number): SoloReport {
  const tally = { sprint: [0, 0], low: [0, 0], high: [0, 0] };
  let effectTable: SoloReport['effects'] = [];
  const courseOf = (d: number) => g1s.find(g => g.distance === d)!.course;

  for (let b = 0; b < batches; b++) {
    const rng = createRng(`balance-solo-${b}`);
    const pop = Array.from({ length: HORSES }, () => generateStats(rng));
    const topOf = (times: number[]) =>
      pop.map((s, i) => ({ s, t: times[i] })).sort((x, y) => x.t - y.t).slice(0, HORSES * TOP).map(x => x.s);
    const timesAt = new Map(g1s.map(g => [g.distance, pop.map(s => meanTime(s, g.distance, g.course, rng))]));
    if (b === 0) effectTable = g1s.map(g => ({ ...g, effect: effects(pop, timesAt.get(g.distance)!) }));

    const count = (group: Stats[], distance: number, into: number[]) => {
      for (const s of group) for (let i = 0; i < RUNS; i++) {
        into[1]++;
        if (solo(s, distance, courseOf(distance), rng).emptyAt !== null) into[0]++;
      }
    };
    const milers = topOf(timesAt.get(1600)!);
    count(topOf(timesAt.get(1200)!), 3000, tally.sprint);
    count(milers.filter(s => s.control <= 10), 2400, tally.low);
    count(milers.filter(s => s.control >= 15), 2400, tally.high);
  }
  const rate = ([a, n]: number[]) => a / n;
  return {
    sprintAt3000: rate(tally.sprint), milerLowControl: rate(tally.low), milerHighControl: rate(tally.high),
    effects: effectTable.sort((a, b) => a.distance - b.distance),
  };
}
