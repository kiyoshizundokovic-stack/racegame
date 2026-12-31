import { describe, expect, it } from 'vitest';
import { CALENDAR, getRace } from '../src/config/season';
import { gateColor } from '../src/config/ui';
import { formatTime, furlongs, gapsByPoint, gapToShare, marginLabel, marginOf, marginOrWin, passing, raceLaps, runLaps, tenths } from '../src/engine/present';
import { newSeason, revealRace, runRace } from '../src/engine/season';
// @ts-ignore 仕様書から抜き出したJavaScript
import * as ref from './reference.js';
import { parseSave, SAVE_VERSION, serialize, type SaveData } from '../src/ui/storage';

let s = newSeason('present');
while (s.card) s = revealRace(runRace(s));

describe('馬番の色', () => {
  const table: Record<number, Record<string, number[]>> = {
    18: { white: [1, 2], black: [3, 4], red: [5, 6], blue: [7, 8], yellow: [9, 10], green: [11, 12], orange: [13, 14, 15], pink: [16, 17, 18] },
    12: { white: [1], black: [2], red: [3], blue: [4], yellow: [5, 6], green: [7, 8], orange: [9, 10], pink: [11, 12] },
    6: { white: [1], black: [2], red: [3], blue: [4], yellow: [5], green: [6] },
    5: { white: [1], black: [2], red: [3], blue: [4], yellow: [5] },
  };
  it('8.3の表と一致する', () => {
    for (const [size, colors] of Object.entries(table)) {
      expect(Object.values(colors).flat()).toHaveLength(Number(size));
      for (const [color, gates] of Object.entries(colors)) for (const g of gates) expect(gateColor(Number(size), g)).toBe(color);
    }
  });
});

describe('表示用の計算', () => {
  it('タイムの表記', () => {
    expect(formatTime(583)).toBe('58.3');
    expect(formatTime(945)).toBe('1:34.5');
    expect(formatTime(1203)).toBe('2:00.3');
  });

  it('表示されるラップの合計がタイムと一致する', () => {
    for (const r of s.results) {
      expect(raceLaps(r).reduce((a, b) => a + b)).toBe(tenths(r.runs[0].time));
      for (const x of r.runs) expect(runLaps(x).reduce((a, b) => a + b)).toBe(tenths(x.time));
    }
  });

  it('着差の表記が境界の値で切り替わり、参照実装と一致する', () => {
    const at = (lengths: number) => marginLabel(lengths * 0.17);
    const table: [number, string, string][] = [[0.1, 'ハナ', 'アタマ'], [0.2, 'アタマ', 'クビ'], [0.4, 'クビ', '1/2'], [0.625, '1/2', '3/4'], [0.875, '3/4', '1'],
      [1.125, '1', '1 1/4'], [1.375, '1 1/4', '1 1/2'], [1.625, '1 1/2', '1 3/4'], [1.875, '1 3/4', '2'], [2.25, '2', '2 1/2'], [2.75, '2 1/2', '3'],
      [3.25, '3', '3 1/2'], [3.75, '3 1/2', '4'], [4.5, '4', '5'], [5.5, '5', '6'], [9.5, '9', '10'], [10.5, '10', '大差']];
    for (const [x, below, above] of table) expect([at(x - 1e-6), at(x + 1e-6)]).toEqual([below, above]);
    for (let d = 0; d < 3; d += 0.001) expect(marginLabel(d)).toBe(ref.marginLabel(d));
  });

  it('着差は1つ前の馬との差。1着は「−」で、個別戦績では「差勝ち」', () => {
    for (const r of s.results) {
      const [a, b, c] = r.runs;
      expect(marginOf(r, a)).toBe('−');
      expect(marginOf(r, c)).toBe(marginLabel(c.time - b.time));
      expect(marginOrWin(r, b)).toBe(marginLabel(b.time - a.time));
      expect(marginOrWin(r, a)).toContain(marginLabel(b.time - a.time));
    }
    const two = (gap: number) => { const r = { ...s.results[0], runs: s.results[0].runs.map((x, i) => ({ ...x, time: i * gap })) }; return marginOrWin(r, r.runs[0]); };
    expect([two(0.05), two(0.34), two(5)]).toEqual(['クビ差勝ち', '2馬身差勝ち', '大差勝ち']);
  });

  it('通過順は存在する地点だけを並べる', () => {
    const count = (d: number) => { const r = s.results.find(x => getRace(x.raceId).distance === d)!; return passing(r, r.runs[0]).length; };
    expect(count(1000)).toBe(3);
    expect(count(1400)).toBe(4);
    expect(count(2000)).toBe(5);
  });

  it('基準ラップはコーナー+0.35秒、坂+0.5秒で、スタートには付けない', () => {
    const f = furlongs({ distance: 2000, course: 'South' });
    expect(f[0]).toEqual({ left: 10, corner: false, slope: false, base: null });
    expect(f.find(x => x.left === 7)!.base).toBeCloseTo(12.45);
    expect(f.find(x => x.left === 1)!.base).toBeCloseTo(12.6);
    expect(f.find(x => x.left === 5)!.base).toBeCloseTo(12.1);
  });
});

describe('保存データの読み込み', () => {
  const season = { ...s, bets: [
    { raceId: 'trial-1-1', type: 'win' as const, gates: [3], amount: 200, odds: 4.5, payout: 900 },
    { raceId: 'g1-5', type: 'trifecta' as const, gates: [18, 1, 7], amount: 100, odds: 12345.6, payout: 0 },
  ] };
  const data: SaveData = { version: SAVE_VERSION, season, memos: { 3: 'メモ' }, marks: { 3: '消' }, slip: [] };
  const raw = serialize(data);
  it('保存して読み込むと、同じデータに戻る', () => {
    expect(CALENDAR).toHaveLength(s.results.length);
    expect(parseSave(raw)).toEqual({ status: 'ok', data });
  });
  it('旧版のデータは、元の文字列を残したまま旧版として知らせる', () => {
    const old = JSON.stringify({ version: 1, season: {}, notes: {}, slip: [] });
    expect(parseSave(old)).toEqual({ status: 'outdated', raw: old });
  });
  it('壊れたデータや未知の版は、元の文字列を残したまま知らせる', () => {
    for (const bad of ['{', 'null', '{}', raw.replace('"version":2', '"version":99'), raw.replace('"horses":[', '"horses":[],"x":[')]) {
      expect(parseSave(bad)).toMatchObject({ status: 'broken', raw: bad });
    }
  });
});

describe('レース描写の配置', () => {
  it('先頭は上端、1.5秒までは等間隔、それ以降は間隔が縮み、下端を超えない', () => {
    expect(gapToShare(0)).toBe(0);
    expect(gapToShare(1.5)).toBeCloseTo(gapToShare(0.5) * 3);
    let prev = -1, step = Infinity;
    for (let t = 0; t <= 30; t += 0.5) {
      const y = gapToShare(t);
      expect(y).toBeGreaterThan(prev);
      expect(y).toBeLessThanOrEqual(1);
      if (t >= 1.5) { expect(y - prev).toBeLessThanOrEqual(step + 1e-9); step = y - prev; }
      prev = y;
    }
  });
  it('各地点に差0の馬がいて、ゴールでは最終タイムの差になる', () => {
    for (const r of s.results) {
      const g = gapsByPoint(r);
      for (const x of g) expect(Math.min(...x)).toBe(0);
      expect(g.at(-1)).toEqual(r.runs.map(x => tenths(x.time) - tenths(r.runs[0].time)));
    }
  });
});
