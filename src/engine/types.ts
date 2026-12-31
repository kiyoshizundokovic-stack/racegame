export const STAT_KEYS = [
  'speed', 'stamina', 'power', 'cornering', 'start', 'cruise', 'control', 'burst', 'sustain', 'endurance',
] as const;
export type StatKey = (typeof STAT_KEYS)[number];
export type Stats = Record<StatKey, number>;

export type CourseId = 'East' | 'West' | 'South' | 'North' | 'Center';
export const TRAININGS = ['A', 'B', 'C', 'D', 'E'] as const;
export type Training = (typeof TRAININGS)[number];

/** 0以上1未満を返す乱数生成器 */
export type Rng = () => number;

export interface Horse {
  id: number;
  name: string;
  stats: Stats;
}

export interface RaceEvent {
  type: 'late' | 'blocked';
  /** 起きたハロンの番号(ゴールから数える) */
  left: number;
}

export interface SimEntry {
  stats: Stats;
  gate: number;
  training: Training;
}

export interface SimRun {
  gate: number;
  time: number;
  laps: number[];
  cum: number[];
  events: RaceEvent[];
  emptyAt: number | null;
  pulled: number;
  spurtAt: number;
}

export const BET_TYPES = ['win', 'place', 'quinella', 'exacta', 'wide', 'trio', 'trifecta'] as const;
export type BetType = (typeof BET_TYPES)[number];

/** 券種ごとの「組み合わせ → オッズ」。キーは馬番−1を - でつないだもの(順不同の券種は小さい順、着順のある券種は着順) */
export type Odds = Record<BetType, Record<string, number>>;
