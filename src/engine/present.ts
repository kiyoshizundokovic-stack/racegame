import { CFG } from '../config/sim';
import type { Race } from '../config/season';
import { PASSING_POINTS, RACE_VIEW, REFERENCE_STAT } from '../config/ui';
import { activeSections } from './race';
import type { RaceResult, Run } from './season';

/**
 * 表示用の計算。タイムはすべて「0.1秒単位の整数」に丸めてから差を取るので、
 * 画面上のラップの合計とタイム、着差が必ず一致する。
 */
export const tenths = (sec: number): number => Math.round(sec * 10);

export const formatSec = (t: number): string => (t / 10).toFixed(1);

export function formatTime(t: number): string {
  const min = Math.floor(t / 600), rest = t - min * 600;
  return min > 0 ? `${min}:${(rest / 10).toFixed(1).padStart(4, '0')}` : formatSec(rest);
}

const diffs = (cum: number[]): number[] => cum.map((t, i) => t - (i ? cum[i - 1] : 0));

export const runLaps = (run: Run): number[] => diffs(run.cum.map(tenths));

export const first3F = (run: Run): number => tenths(run.cum[2]);
export const last3F = (run: Run): number => tenths(run.time) - tenths(run.cum[run.cum.length - 4]);

/** 各ハロン終了時点の先頭のタイムから求めたレースラップ */
export const raceLaps = (result: RaceResult): number[] =>
  diffs(result.runs[0].cum.map((_, i) => Math.min(...result.runs.map(r => tenths(r.cum[i])))));

/** 残り left ハロンの地点での順位 */
export function rankAt(result: RaceResult, run: Run, left: number): number {
  const i = run.cum.length - left - 1;
  return 1 + result.runs.filter(r => r.cum[i] < run.cum[i]).length;
}

export const passing = (result: RaceResult, run: Run): number[] =>
  PASSING_POINTS.filter(left => left < run.cum.length).map(left => rankAt(result, run, left));

/** 着差。1着馬は2着馬との差をマイナスで示す */
export function marginLabel(result: RaceResult, run: Run): string {
  const [first, second] = result.runs;
  const d = run.finish === 1 ? tenths(first.time) - tenths(second.time) : tenths(run.time) - tenths(first.time);
  if (d === 0) return '同タイム';
  return d < 0 ? `−${formatSec(-d)}` : `+${formatSec(d)}`;
}

export interface Furlong {
  /** ゴールから数えた番号 */
  left: number;
  corner: boolean;
  slope: boolean;
  /** 基準ラップ(0.01秒単位まで)。スタートの1ハロンは null */
  base: number | null;
}

/** スタートから順に並べたハロンの一覧 */
export function furlongs(race: Pick<Race, 'distance' | 'course'>): Furlong[] {
  const n = race.distance / 200, { corners, slopes } = activeSections(race.distance, race.course);
  const add = (c: { base: number; perPoint: number }) => c.base - c.perPoint * REFERENCE_STAT;
  return Array.from({ length: n }, (_, i) => {
    const left = n - i, corner = corners.includes(left), slope = slopes.includes(left);
    const base = i === 0 ? null : CFG.baseLap[race.distance] + (corner ? add(CFG.corner) : 0) + (slope ? add(CFG.slope) : 0);
    return { left, corner, slope, base };
  });
}

/** 各地点での先頭との差(0.1秒単位)。添字は [スタートを0とした地点][result.runs の並び] */
export function gapsByPoint(result: RaceResult): number[][] {
  const n = result.runs[0].cum.length;
  return Array.from({ length: n + 1 }, (_, i) => {
    if (i === 0) return result.runs.map(() => 0);
    const t = result.runs.map(r => tenths(r.cum[i - 1])), lead = Math.min(...t);
    return t.map(x => x - lead);
  });
}

/** 先頭との差(秒)を、表示領域の上端からの割合(0〜1)に変える */
export function gapToShare(sec: number): number {
  const { linearGap, linearShare, tailScale } = RACE_VIEW;
  if (sec <= linearGap) return (sec / linearGap) * linearShare;
  return linearShare + (1 - linearShare) * (1 - Math.exp(-(sec - linearGap) / tailScale));
}
