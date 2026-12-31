import { CFG } from '../config/sim';
import type { Race } from '../config/season';
import { COMMENT_CFG, MARGIN_CFG, PASSING_POINTS, RACE_VIEW, REFERENCE_STAT } from '../config/ui';
import { activeSections } from './race';
import type { RaceResult, Run } from './season';

/**
 * 表示用の計算。タイムはすべて「0.1秒単位の整数」に丸めてからラップを取るので、
 * 画面上のラップの合計とタイムが必ず一致する。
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

/** 1つ前の馬とのタイム差(秒、丸める前)を着差の表記にする */
export function marginLabel(diff: number): string {
  const L = diff / MARGIN_CFG.secondsPerLength;
  for (const [max, label] of MARGIN_CFG.table) if (L < max) return label;
  return L < MARGIN_CFG.far ? String(Math.round(L)) : '大差';
}

/** 着順表の着差。1つ前の着順の馬との差で、1着は「−」 */
export const marginOf = (result: RaceResult, run: Run): string =>
  run.finish === 1 ? '−' : marginLabel(run.time - result.runs[run.finish - 2].time);

/** 個別戦績の着差。1着のときは2着馬との差を「クビ差勝ち」のように示す */
export function marginOrWin(result: RaceResult, run: Run): string {
  if (run.finish > 1) return marginOf(result, run);
  const label = marginLabel(result.runs[1].time - run.time);
  return label === '大差' ? '大差勝ち' : `${label}${/\d/.test(label) ? '馬身' : ''}差勝ち`;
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

/** 先頭との差(秒)を、表示領域の右端からの割合(0〜1)に変える */
export function gapToShare(sec: number): number {
  const { linearGap, linearShare, tailScale } = RACE_VIEW;
  if (sec <= linearGap) return (sec / linearGap) * linearShare;
  return linearShare + (1 - linearShare) * (1 - Math.exp(-(sec - linearGap) / tailScale));
}

/** 7.7 短評。実際に起きたことだけから、優先順に最大2つ */
export function comments(result: RaceResult, run: Run): string[] {
  const C = COMMENT_CFG;
  const blocked = (from: number, to: number) => run.events.some(e => e.type === 'blocked' && e.left <= from && e.left >= to);
  const closing = (r: Run) => r.time - r.cum[r.cum.length - 4];
  const rules: [boolean, string][] = [
    [run.events.some(e => e.type === 'late'), '出遅れる'],
    [blocked(C.straightLeft, 1), '直線で詰まる'],
    [blocked(C.cornerLeft, C.straightLeft + 1), 'コーナーで包まれる'],
    [run.pulled >= C.pulled, '折り合いを欠く'],
    [run.finish >= C.fastestButFinish && result.runs.every(r => closing(r) >= closing(run)), '上がり最速も届かず'],
    [rankAt(result, run, C.fadeLeft) <= C.fadeRank && run.finish > result.runs.length / 2, '直線で失速'],
  ];
  return rules.filter(([hit]) => hit).slice(0, C.max).map(([, text]) => text);
}
