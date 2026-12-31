import { describe, expect, it } from 'vitest';
import { CFG } from '../src/config/sim';
import { NAME_CFG } from '../src/config/names';
import { drawTraining, generateHorses, generateStats, isValidStats } from '../src/engine/horse';
import { calcOdds, popularityRanks, winProbabilities } from '../src/engine/odds';
import { simulateRace } from '../src/engine/race';
import { createRng } from '../src/engine/rng';
import { BET_TYPES, STAT_KEYS, type CourseId, type Training } from '../src/engine/types';
// @ts-ignore 仕様書から抜き出したJavaScript
import * as ref from './reference.js';

const makeField = (seed: string, size: number) => {
  const rng = createRng(seed);
  return Array.from({ length: size }, (_, i) => ({ stats: generateStats(rng), gate: i + 1, training: drawTraining(rng) }));
};
const distances = Object.keys(CFG.baseLap).map(Number);
const courses = Object.keys(CFG.courses) as CourseId[];

describe('馬の生成', () => {
  it('4.2の制限をすべて満たす', () => {
    const rng = createRng('stats');
    for (let i = 0; i < 5000; i++) {
      const s = generateStats(rng);
      for (const k of STAT_KEYS) {
        expect(Number.isInteger(s[k])).toBe(true);
        expect(s[k]).toBeGreaterThanOrEqual(1);
        expect(s[k]).toBeLessThanOrEqual(20);
      }
      expect(s.burst + s.sustain).toBeLessThanOrEqual(30);
      expect(s.stamina + s.cruise).toBeLessThanOrEqual(30);
      expect(s.speed + s.cornering).toBeLessThanOrEqual(30);
      expect(s.speed + s.cruise).toBeLessThanOrEqual(30);
      expect(STAT_KEYS.reduce((a, k) => a + s[k], 0)).toBeGreaterThanOrEqual(100);
      expect(isValidStats(s)).toBe(true);
    }
  });

  it('馬名はカタカナ2〜9文字で、世代内で重複しない', () => {
    for (let i = 0; i < 100; i++) {
      const names = generateHorses(36, createRng(`names${i}`)).map(h => h.name);
      expect(new Set(names).size).toBe(36);
      for (const n of names) {
        expect(n).toMatch(/^[ァ-ヶー]{2,9}$/);
        expect(NAME_CFG.blocked).not.toContain(n);
      }
    }
  });

  it('調教評価の出現率が設定に近い', () => {
    const rng = createRng('training'), n = 50000;
    const count: Record<Training, number> = { A: 0, B: 0, C: 0, D: 0, E: 0 };
    for (let i = 0; i < n; i++) count[drawTraining(rng)]++;
    for (const t of Object.keys(count) as Training[]) expect(count[t] / n).toBeCloseTo(CFG.training.weights[t] / 100, 1);
  });
});

describe('レース計算', () => {
  it('参照実装と完全に同じ結果になる(全距離×全コース)', () => {
    for (const d of distances) for (const c of courses) for (const size of [6, 12, 18]) {
      const seed = `${d}${c}${size}`, field = makeField(seed, size);
      const mine = simulateRace(field, d, c, createRng(seed)).map(({ flats: _f, costs: _c, ...r }) => r);
      expect(mine).toEqual(ref.simulateRace(field, d, c, createRng(seed)));
    }
  });

  it('馬の生成も参照実装と一致する', () => {
    const a = createRng('g'), b = createRng('g');
    for (let i = 0; i < 200; i++) expect(generateStats(a)).toEqual(ref.generateStats(b));
  });

  it('スパート2ハロン目以降の基礎ラップは、前のハロンより速くならない', () => {
    for (const d of distances) for (const c of courses) for (let k = 0; k < 20; k++) {
      for (const r of simulateRace(makeField(`${d}${c}${k}`, 18), d, c, createRng(`f${k}`))) {
        const first = r.flats.length - r.spurtAt;
        for (let i = first + 1; i < r.flats.length; i++) expect(r.flats[i]).toBeGreaterThanOrEqual(r.flats[i - 1]);
      }
    }
  });

  it('全競馬場で、ゴール側の2ハロンにコーナーがない', () => {
    expect(courses).toHaveLength(5);
    for (const c of courses) expect(CFG.courses[c].corners.filter(x => x <= 2)).toEqual([]);
  });

  it('スパート3ハロン目以降の減速量は、2ハロン目の1.4倍', () => {
    let checked = 0;
    for (const d of [1600, 3000]) for (const r of simulateRace(makeField(`late${d}`, 18), d, 'East', createRng('late'))) {
      const at = r.flats.length - r.spurtAt, second = r.flats[at + 1] - r.flats[at];
      for (let i = at + 2; i < r.flats.length; i++) { expect(r.flats[i] - r.flats[i - 1]).toBeCloseTo(second * 1.4, 8); checked++; }
    }
    expect(checked).toBeGreaterThan(10);
  });

  it('持続力20の馬は減速しない', () => {
    const f = makeField('sustain', 6).map(e => ({ ...e, stats: { ...e.stats, sustain: 20 } }));
    for (const r of simulateRace(f, 3000, 'Center', createRng('s'))) {
      const at = r.flats.length - r.spurtAt;
      for (let i = at + 1; i < r.flats.length; i++) expect(r.flats[i]).toBeCloseTo(r.flats[at], 10);
    }
  });

  it('前のハロン終了時に先頭の馬だけ、2ハロン目からスタミナ消費が1.1倍になる', () => {
    const f = makeField('leader', 12), run = () => simulateRace(f, 1600, 'East', createRng('l')).sort((a, b) => a.gate - b.gate);
    const on = run(), factor = CFG.stamina.leaderFactor;
    CFG.stamina.leaderFactor = 1;
    const off = run();
    CFG.stamina.leaderFactor = factor;
    // スタミナ切れが起きるまでは、倍率以外の計算は同じ
    const until = 8 - Math.max(0, ...on.map(r => r.emptyAt ?? 0), ...off.map(r => r.emptyAt ?? 0));
    expect(until).toBeGreaterThan(3);
    for (let i = 0; i < until; i++) {
      const lead = i === 0 ? -1 : Math.min(...on.map(r => r.cum[i - 1]));
      on.forEach((r, h) => expect(r.costs[i] / off[h].costs[i]).toBeCloseTo(i > 0 && r.cum[i - 1] === lead ? 1.1 : 1, 10));
    }
  });

  it('同じシードなら同じ結果、違うシードなら違う結果になる', () => {
    const f = makeField('same', 12);
    const run = (seed: string) => simulateRace(f, 1600, 'East', createRng(seed));
    expect(run('x')).toEqual(run('x'));
    expect(run('x')).not.toEqual(run('y'));
  });
});

describe('オッズ', () => {
  const field = Array.from({ length: 18 }, (_, i) => ({
    history: [{ distance: 1200 + i * 100, points: i }, { distance: 1600, points: (i * 7) % 6 }],
    training: 'ABCDE'[i % 5] as Training,
  }));

  it('参照実装と一致する', () => {
    const p = winProbabilities(field, 2000);
    expect(p).toEqual(ref.winProbabilities(field, 2000));
    expect(calcOdds(p)).toEqual(ref.calcOdds(p));
  });

  it('勝率の合計は1、オッズは上限と下限に収まる', () => {
    const p = winProbabilities(field, 2000), o = calcOdds(p);
    expect(p.reduce((a, b) => a + b)).toBeCloseTo(1, 10);
    for (const [t, n] of [['quinella', 153], ['exacta', 306], ['wide', 153], ['trio', 816], ['trifecta', 4896]] as const) expect(Object.keys(o[t])).toHaveLength(n);
    const max = { win: 300, place: 100, quinella: 2000, exacta: 4000, wide: 500, trio: 10000, trifecta: 50000 };
    for (const t of BET_TYPES) for (const x of Object.values(o[t])) if (!(x >= 1.1 && x <= max[t])) throw new Error(`${t} ${x}`);
  });

  it('人気は勝率の高い順', () => {
    expect(popularityRanks([0.2, 0.5, 0.2, 0.1])).toEqual([2, 1, 3, 4]);
  });
});
