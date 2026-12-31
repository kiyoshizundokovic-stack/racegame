import { revealRace, runRace } from '../engine/season';
import type { SaveData } from './storage';

/** 買い目を確定してレースを計算する。連打しても二重に進まない */
export const startRace = (d: SaveData): SaveData =>
  d.season.pendingRaceId ? d : { ...d, season: runRace(d.season, d.slip), slip: [] };

/** 結果を公開して次の出馬表へ進む。印はレースごとなので、ここで消す */
export const revealAndReset = (d: SaveData): SaveData =>
  d.season.pendingRaceId ? { ...d, season: revealRace(d.season), marks: {} } : d;
