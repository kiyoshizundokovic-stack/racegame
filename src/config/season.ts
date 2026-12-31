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
  ['新馬戦 1000m', 1000, 'West'],
  ['新馬戦 1200m', 1200, 'North'],
  ['新馬戦 1400m', 1400, 'South'],
  ['新馬戦 1600m', 1600, 'Center'],
  ['新馬戦 1800m', 1800, 'East'],
  ['新馬戦 2000m', 2000, 'North'],
];
const maidens: Row[] = [
  ['未勝利戦 1200m', 1200, 'South'],
  ['未勝利戦 1400m', 1400, 'Center'],
  ['未勝利戦 1600m', 1600, 'West'],
  ['未勝利戦 1800m', 1800, 'Center'],
  ['未勝利戦 2000m', 2000, 'East'],
];
const rounds: { trials: Row[]; g1: Row }[] = [
  { trials: [['霧笛ステークス', 1400, 'West'], ['硝子坂ステークス', 1600, 'East'], ['灯台岬ステークス', 1800, 'North']], g1: ['蒼穹マイル', 1600, 'East'] },
  { trials: [['琥珀川ステークス', 1600, 'Center'], ['風見鶏ステークス', 1800, 'East'], ['雲海ステークス', 2000, 'South']], g1: ['翠嶺杯', 2000, 'South'] },
  { trials: [['銀砂ステークス', 2000, 'West'], ['月虹ステークス', 2200, 'Center'], ['水鏡ステークス', 2400, 'North']], g1: ['大樹グランプリ', 2400, 'North'] },
  { trials: [['火花ステークス', 1000, 'South'], ['紙飛行機ステークス', 1200, 'West'], ['流線ステークス', 1400, 'East']], g1: ['閃光スプリント', 1200, 'West'] },
  { trials: [['石畳ステークス', 2200, 'South'], ['夜汽車ステークス', 2400, 'North'], ['天文台ステークス', 2600, 'Center']], g1: ['悠久カップ', 3000, 'Center'] },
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
