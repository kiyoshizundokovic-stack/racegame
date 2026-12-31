import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from 'react';
import type { Mark } from '../config/ui';
import type { BetLine } from '../engine/betting';
import { balanceOf, isFinished, newSeason, publicResults, skipToBetting, standingsOf, type RaceResult, type Season } from '../engine/season';
import type { BetType, Horse } from '../engine/types';
import { revealAndReset, startRace } from './progress';
import { forgetPositions, navigate } from './router';
import { loadSave, SAVE_VERSION, writeSave, type LoadResult, type SaveData } from './storage';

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
  memo(id: number): string;
  setMemo(id: number, memo: string): void;
  /** 今の出馬表に付けた印 */
  mark(id: number): Mark;
  setMark(id: number, mark: Mark): void;
  slip: BetLine[];
  setSlip(lines: BetLine[]): void;
  input: BetInput;
  setInput(patch: Partial<BetInput>): void;
  sort: HorseSort;
  setSort(s: HorseSort): void;
  /** 購入を確定して結果を計算し、保存する */
  start(): void;
  reveal(): void;
  /** 残っている新馬戦と未勝利戦をまとめて済ませる */
  skipPrelims(): void;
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
    commit({ version: SAVE_VERSION, season: newSeason(seed?.trim() || randomSeed()), memos: {}, marks: {}, slip: [] });
    setInputState(EMPTY_INPUT);
    forgetPositions();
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
      memo: id => data.memos[id] ?? '',
      setMemo: (id, memo) => update(d => ({ ...d, memos: { ...d.memos, [id]: memo } })),
      mark: id => data.marks[id] ?? '',
      setMark: (id, mark) => update(d => ({ ...d, marks: { ...d.marks, [id]: mark } })),
      slip: data.slip,
      setSlip: slip => update(d => ({ ...d, slip })),
      input,
      setInput: patch => setInputState(i => ({ ...i, ...patch })),
      sort, setSort,
      start: () => {
        update(startRace);
        setInputState(EMPTY_INPUT);
      },
      reveal: () => {
        if (!latest.current?.season.pendingRaceId) return;
        forgetPositions('next');
        update(revealAndReset);
      },
      skipPrelims: () => {
        forgetPositions('next');
        update(d => ({ ...d, season: skipToBetting(d.season), marks: {} }));
        navigate('next');
        window.scrollTo(0, 0);
      },
      startNew,
    };
  }, [data, input, sort, update, startNew]);

  if (!game) return fallback(load, startNew);
  return <GameContext value={game}>{children(saveFailed)}</GameContext>;
}
