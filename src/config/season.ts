import type { CourseId } from '../engine/types';

export type RaceKind = 'debut' | 'maiden' | 'trial' | 'g1';

export interface Race {
  id: string;
  kind: RaceKind;
  name: string;
  distance: number;
  course: CourseId;
  /** 頭数 */
  size: number;
  /** トライアルとG1の組(1始まり)。新馬戦と未勝利戦は0 */
  round: number;
}

export const HORSE_COUNT = 36;

/** 着順ごとのポイント(1着から) */
export const POINTS: Record<RaceKind, number[]> = {
  g1: [25, 18, 15, 12, 10, 8, 6, 4, 2, 1],
  trial: [12, 9, 7, 5, 4, 3, 2, 1],
  debut: [5, 2, 1],
  maiden: [3, 1],
};

export const KIND_LABEL: Record<RaceKind, string> = { debut: '新馬', maiden: '未勝利', trial: 'トライアル', g1: 'G1' };

/** 馬券を発売するレース */
export const BETTABLE: Record<RaceKind, boolean> = { debut: false, maiden: false, trial: true, g1: true };

/** 各トライアルで優先出走権が与えられる着順 */
export const PRIORITY_PLACES = 3;

const SIZE: Record<RaceKind, number> = { debut: 6, maiden: 6, trial: 12, g1: 18 };

type Row = [name: string, distance: number, course: CourseId];

const debuts: Row[] = [
  ['新馬戦 1000m', 1000, 'C'], ['新馬戦 1200m', 1200, 'C'], ['新馬戦 1400m', 1400, 'A'],
  ['新馬戦 1600m', 1600, 'A'], ['新馬戦 1800m', 1800, 'B'], ['新馬戦 2000m', 2000, 'B'],
];
const maidens: Row[] = [
  ['未勝利戦 1200m', 1200, 'C'], ['未勝利戦 1400m', 1400, 'A'], ['未勝利戦 1600m', 1600, 'A'],
  ['未勝利戦 1800m', 1800, 'B'], ['未勝利戦 2000m', 2000, 'B'],
];
const rounds: { trials: Row[]; g1: Row }[] = [
  { trials: [['霧笛ステークス', 1400, 'C'], ['硝子坂ステークス', 1600, 'A'], ['灯台岬ステークス', 1800, 'B']], g1: ['蒼穹マイル', 1600, 'A'] },
  { trials: [['琥珀川ステークス', 1800, 'A'], ['風見鶏ステークス', 2000, 'B'], ['雲海ステークス', 2200, 'D']], g1: ['翠嶺杯', 2000, 'B'] },
  { trials: [['銀砂ステークス', 2000, 'B'], ['月虹ステークス', 2200, 'D'], ['水鏡ステークス', 2400, 'A']], g1: ['大樹グランプリ', 2400, 'A'] },
  { trials: [['火花ステークス', 1000, 'B'], ['紙飛行機ステークス', 1200, 'C'], ['流線ステークス', 1400, 'A']], g1: ['閃光スプリント', 1200, 'C'] },
  { trials: [['石畳ステークス', 2200, 'B'], ['夜汽車ステークス', 2400, 'A'], ['天文台ステークス', 2600, 'D']], g1: ['悠久カップ', 3000, 'D'] },
];

const race = (id: string, kind: RaceKind, [name, distance, course]: Row, round = 0): Race =>
  ({ id, kind, name, distance, course, size: SIZE[kind], round });

/** 全レースを開催順に並べたもの */
export const CALENDAR: Race[] = [
  ...debuts.map((r, i) => race(`debut-${i + 1}`, 'debut', r)),
  ...maidens.map((r, i) => race(`maiden-${i + 1}`, 'maiden', r)),
  ...rounds.flatMap(({ trials, g1 }, r) => [
    ...trials.map((t, i) => race(`trial-${r + 1}-${i + 1}`, 'trial', t, r + 1)),
    race(`g1-${r + 1}`, 'g1', g1, r + 1),
  ]),
];

const byId = new Map(CALENDAR.map(r => [r.id, r]));
export const raceById = (id: string): Race | undefined => byId.get(id);
export function getRace(id: string): Race {
  const r = byId.get(id);
  if (!r) throw new Error(`レースが見つかりません: ${id}`);
  return r;
}
