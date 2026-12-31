import { CALENDAR, HORSE_COUNT } from '../config/season';
import { MARKS, type Mark } from '../config/ui';
import type { BetLine } from '../engine/betting';
import type { Season } from '../engine/season';

const KEY = 'keiba-game/save';
export const SAVE_VERSION = 1;

export interface SaveData {
  version: typeof SAVE_VERSION;
  season: Season;
  /** 馬ごとのメモ。シーズン中は残る */
  memos: Record<number, string>;
  /** 今の出馬表に付けた印。レースごとに消える */
  marks: Record<number, Mark>;
  /** 次のレースの、まだ購入を確定していない買い目 */
  slip: BetLine[];
}

export type LoadResult =
  | { status: 'empty' }
  | { status: 'ok'; data: SaveData }
  | { status: 'broken'; raw: string; reason: string };

const isRecord = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x);

/** 保存データとして最低限の形になっているか。問題があれば理由を返す */
function problemOf(d: any): string | null {
  if (typeof d !== 'object' || d === null) return 'データの形式が正しくありません';
  if (d.version !== SAVE_VERSION) return `データの版(${String(d.version)})に対応していません`;
  const s = d.season;
  const ok = s && typeof s.seed === 'string' && Array.isArray(s.horses) && s.horses.length === HORSE_COUNT &&
    Array.isArray(s.results) && s.results.length <= CALENDAR.length && Array.isArray(s.bets) &&
    s.results.every((r: any, i: number) => r?.raceId === CALENDAR[i].id && Array.isArray(r.runs) && r.runs.length === CALENDAR[i].size) &&
    (s.pendingRaceId === null || s.pendingRaceId === s.results.at(-1)?.raceId) &&
    (s.card ? Array.isArray(s.card.entries) : s.results.length === CALENDAR.length) &&
    Array.isArray(d.slip) && isRecord(d.memos) && isRecord(d.marks) &&
    Object.values(d.memos).every(x => typeof x === 'string') && Object.values(d.marks).every(x => MARKS.includes(x as Mark));
  return ok ? null : 'データが壊れています';
}

export function parseSave(raw: string): LoadResult {
  try {
    const data = JSON.parse(raw);
    const reason = problemOf(data);
    return reason ? { status: 'broken', raw, reason } : { status: 'ok', data };
  } catch {
    return { status: 'broken', raw, reason: 'データを読み取れません' };
  }
}

export function loadSave(): LoadResult {
  let raw: string | null = null;
  try { raw = localStorage.getItem(KEY); } catch { /* 保存できない環境。書き込み時に知らせる */ }
  return raw === null ? { status: 'empty' } : parseSave(raw);
}

/** 保存できたら true */
export function writeSave(data: SaveData): boolean {
  try {
    localStorage.setItem(KEY, JSON.stringify(data));
    return true;
  } catch {
    return false;
  }
}
