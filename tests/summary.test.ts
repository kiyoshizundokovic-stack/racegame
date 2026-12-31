import { describe, expect, it } from 'vitest';
import type { Bet } from '../src/engine/betting';
import { comments } from '../src/engine/present';
import { newSeason, revealRace, runRace, type RaceResult, type Run } from '../src/engine/season';
import { summarizeBets } from '../src/engine/summary';

const bet = (raceId: string, amount: number, payout: number): Bet => ({ raceId, type: 'win', gates: [1], amount, odds: 2, payout });

describe('総括', () => {
  it('収支、回収率、的中率、最高払戻', () => {
    const s = summarizeBets([bet('a', 100, 0), bet('a', 200, 400), bet('b', 300, 0), bet('c', 400, 900)]);
    expect(s).toMatchObject({ balance: 100_300, profit: 300, spent: 1000, returnRate: 1.3, racesBought: 3, racesHit: 2 });
    expect(s.hitRate).toBeCloseTo(2 / 3);
    expect(s.best!.payout).toBe(900);
  });
  it('一度も買わなければ率は出さない', () => {
    expect(summarizeBets([])).toMatchObject({ balance: 100_000, returnRate: null, hitRate: null, best: null });
  });
});

describe('短評', () => {
  /** 6頭立て1200m。cum は1ハロンごとの累計 */
  const make = (over: Partial<Run>[]): RaceResult => ({
    raceId: 'debut-2', dividends: null,
    runs: Array.from({ length: 6 }, (_, i) => {
      const cum = [13, 25, 37, 49, 61, 73].map((t, k) => t + i * 0.1 * (k + 1));
      return { finish: i + 1, gate: i + 1, events: [], pulled: 0, cum, time: cum[5], ...over[i] } as unknown as Run;
    }),
  });
  const of = (r: RaceResult, i: number) => comments(r, r.runs[i]);

  it('何も起きなければ付かない', () => expect(of(make([]), 1)).toEqual([]));
  it('優先順に最大2つ', () => {
    const r = make([{}, { events: [{ type: 'blocked', left: 4 }, { type: 'blocked', left: 1 }, { type: 'late', left: 6 }], pulled: 0.6 }]);
    expect(of(r, 1)).toEqual(['出遅れる', '直線で詰まる']);
  });
  it('不利の場所で言い方が変わる', () => {
    const at = (left: number) => of(make([{ events: [{ type: 'blocked', left }] }]), 0);
    expect([1, 2, 3, 4].map(at)).toEqual([['直線で詰まる'], ['直線で詰まる'], ['コーナーで包まれる'], ['コーナーで包まれる']]);
  });
  it('折り合いは超過0.5秒以上', () => {
    expect(of(make([{ pulled: 0.49 }]), 0)).toEqual([]);
    expect(of(make([{ pulled: 0.5 }]), 0)).toEqual(['折り合いを欠く']);
  });
  it('上がり最速で4着以下、先行して後半の着順', () => {
    const late = [15, 28, 41, 52, 63, 73.3];
    expect(of(make([{}, {}, {}, { cum: late, time: 73.3 }]), 3)).toEqual(['上がり最速も届かず']);
    const early = [12, 24, 36, 49, 62, 75];
    expect(of(make([{}, {}, {}, {}, {}, { cum: early, time: 75 }]), 5)).toEqual(['直線で失速']);
  });
  it('実際のシーズンで、どの短評も出る', () => {
    const seen = new Set<string>();
    for (let i = 0; i < 20; i++) {
      let s = newSeason(`c${i}`);
      while (s.card) s = revealRace(runRace(s));
      for (const r of s.results) for (const x of r.runs) { const c = comments(r, x); expect(c.length).toBeLessThanOrEqual(2); c.forEach(t => seen.add(t)); }
    }
    expect(seen.size).toBe(6);
  });
});
