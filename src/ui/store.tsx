import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from 'react';
import type { Mark } from '../config/ui';
import type { BetLine } from '../engine/betting';
import { balanceOf, isFinished, newSeason, publicResults, revealRace, runRace, standingsOf, type RaceResult, type Season } from '../engine/season';
import type { BetType, Horse } from '../engine/types';
import { forgetScrolls, navigate } from './router';
import { loadSave, SAVE_VERSION, writeSave, type HorseNote, type LoadResult, type SaveData } from './storage';

/** 買い目の入力途中の状態。画面を移動しても消えないように、画面の外側で持つ */
export type BetMethod = 'single' | 'box' | 'formation';
export interface BetInput {
  type: BetType;
  method: BetMethod;
  /** 通常とボックスで選んだ馬番(選んだ順) */
  picks: number[];
  /** フォーメーションの列ごとの馬番 */
  columns: number[][];
  amount: string;
}
const EMPTY_INPUT: BetInput = { type: 'win', method: 'single', picks: [], columns: [[], [], []], amount: '100' };

export type HorseSort = 'points' | 'wins' | 'name';

export interface Game {
  season: Season;
  /** 画面に出してよい結果だけ */
  results: RaceResult[];
  balance: number;
  finished: boolean;
  points: Map<number, number>;
  horse(id: number): Horse;
  note(id: number): HorseNote;
  mark(id: number): Mark;
  setNote(id: number, patch: Partial<HorseNote>): void;
  slip: BetLine[];
  setSlip(lines: BetLine[]): void;
  input: BetInput;
  setInput(patch: Partial<BetInput>): void;
  sort: HorseSort;
  setSort(s: HorseSort): void;
  /** 購入を確定して結果を計算し、保存する */
  start(): void;
  reveal(): void;
  startNew(seed?: string): void;
}

const GameContext = createContext<Game | null>(null);
export function useGame(): Game {
  const g = useContext(GameContext);
  if (!g) throw new Error('GameProvider の外で使われています');
  return g;
}

const randomSeed = () => Array.from(crypto.getRandomValues(new Uint32Array(2)), x => x.toString(36)).join('');

export function GameProvider({ children, fallback }: {
  children: (saveFailed: boolean) => ReactNode;
  fallback: (load: LoadResult, startNew: (seed?: string) => void) => ReactNode;
}) {
  const [load] = useState(loadSave);
  const [data, setData] = useState<SaveData | null>(load.status === 'ok' ? load.data : null);
  const latest = useRef(data);
  const [saveFailed, setSaveFailed] = useState(false);
  const [input, setInputState] = useState(EMPTY_INPUT);
  const [sort, setSort] = useState<HorseSort>('points');

  /** 必ず保存してから画面に反映する */
  const commit = useCallback((next: SaveData) => {
    latest.current = next;
    setSaveFailed(!writeSave(next));
    setData(next);
  }, []);
  const update = useCallback((f: (d: SaveData) => SaveData) => {
    const next = f(latest.current!);
    if (next !== latest.current) commit(next);
  }, [commit]);

  const startNew = useCallback((seed?: string) => {
    commit({ version: SAVE_VERSION, season: newSeason(seed?.trim() || randomSeed()), notes: {}, slip: [] });
    setInputState(EMPTY_INPUT);
    forgetScrolls();
    navigate('calendar');
  }, [commit]);

  const game = useMemo<Game | null>(() => {
    if (!data) return null;
    const { season } = data, results = publicResults(season);
    const horses = new Map(season.horses.map(h => [h.id, h]));
    return {
      season, results, balance: balanceOf(season), finished: isFinished(season),
      points: new Map(standingsOf(season.horses, results).map(s => [s.horseId, s.points])),
      horse: id => horses.get(id)!,
      note: id => data.notes[id] ?? { mark: '', memo: '' },
      mark: id => data.notes[id]?.mark ?? '',
      setNote: (id, patch) => update(d => ({ ...d, notes: { ...d.notes, [id]: { ...(d.notes[id] ?? { mark: '', memo: '' }), ...patch } } })),
      slip: data.slip,
      setSlip: slip => update(d => ({ ...d, slip })),
      input,
      setInput: patch => setInputState(i => ({ ...i, ...patch })),
      sort, setSort,
      start: () => {
        // 連打しても二重に進まないようにする
        update(d => (d.season.pendingRaceId ? d : { ...d, season: runRace(d.season, d.slip), slip: [] }));
        forgetScrolls('next');
        setInputState(EMPTY_INPUT);
      },
      reveal: () => update(d => (d.season.pendingRaceId ? { ...d, season: revealRace(d.season) } : d)),
      startNew,
    };
  }, [data, input, sort, update, startNew]);

  if (!game) return fallback(load, startNew);
  return <GameContext value={game}>{children(saveFailed)}</GameContext>;
}
