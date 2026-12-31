export const STAT_KEYS = [
  'speed', 'stamina', 'power', 'cornering', 'start', 'cruise', 'control', 'burst', 'sustain', 'endurance',
] as const;
export type StatKey = (typeof STAT_KEYS)[number];
export type Stats = Record<StatKey, number>;

export type CourseId = 'A' | 'B' | 'C' | 'D';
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

export interface Odds {
  win: number[];
  place: number[];
  quinella: { pair: [number, number]; odds: number }[];
}
