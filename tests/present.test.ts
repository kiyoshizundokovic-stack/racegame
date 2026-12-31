import { describe, expect, it } from 'vitest';
import { CALENDAR, getRace } from '../src/config/season';
import { gateColor } from '../src/config/ui';
import { formatTime, furlongs, gapsByPoint, gapToShare, marginLabel, passing, raceLaps, runLaps, tenths } from '../src/engine/present';
import { newSeason, revealRace, runRace } from '../src/engine/season';
import { parseSave, SAVE_VERSION } from '../src/ui/storage';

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

  it('着差は1着馬がマイナス、差がなければ同タイム', () => {
    for (const r of s.results) {
      const [a, b] = r.runs, d = tenths(b.time) - tenths(a.time);
      expect(marginLabel(r, a)).toBe(d ? `−${(d / 10).toFixed(1)}` : '同タイム');
      expect(marginLabel(r, b)).toBe(d ? `+${(d / 10).toFixed(1)}` : '同タイム');
    }
  });

  it('通過順は存在する地点だけを並べる', () => {
    const count = (d: number) => { const r = s.results.find(x => getRace(x.raceId).distance === d)!; return passing(r, r.runs[0]).length; };
    expect(count(1000)).toBe(3);
    expect(count(1400)).toBe(4);
    expect(count(2000)).toBe(5);
  });

  it('基準ラップはコーナー+0.35秒、坂+0.5秒で、スタートには付けない', () => {
    const f = furlongs({ distance: 1800, course: 'B' });
    expect(f[0]).toEqual({ left: 9, corner: false, slope: false, base: null });
    expect(f.find(x => x.left === 7)!.base).toBeCloseTo(12.35);
    expect(f.find(x => x.left === 1)!.base).toBeCloseTo(12.5);
    expect(f.find(x => x.left === 5)!.base).toBeCloseTo(12.0);
  });
});

describe('保存データの読み込み', () => {
  const raw = JSON.stringify({ version: SAVE_VERSION, season: s, notes: { 3: { mark: '◎', memo: 'メモ' } }, slip: [] });
  it('正しいデータは読み込める', () => {
    expect(CALENDAR).toHaveLength(s.results.length);
    const r = parseSave(raw);
    expect(r.status === 'ok' && r.data.season).toEqual(s);
  });
  it('壊れたデータや違う版は、元の文字列を残したまま知らせる', () => {
    for (const bad of ['{', 'null', '{}', raw.replace('"version":1', '"version":99'), raw.replace('"horses":[', '"horses":[],"x":[')]) {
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
