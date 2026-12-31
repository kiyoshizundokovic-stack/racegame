import type { CourseId, Training } from '../engine/types';

export interface Course {
  /** ゴールから数えたハロン番号 */
  corners: number[];
  slopes: number[];
  feature: string;
}

const courses: Record<CourseId, Course> = {
  A: { corners: [4, 5, 9, 10], slopes: [2], feature: '直線が長い' },
  B: { corners: [2, 3, 6, 7, 10, 11], slopes: [1, 9], feature: '小回り、急坂' },
  C: { corners: [3, 4, 8, 9], slopes: [], feature: '平坦' },
  D: { corners: [3, 4, 8, 9, 13, 14], slopes: [4, 14], feature: '坂越え' },
};

const baseLap: Record<number, number> = {
  1000: 11.5, 1200: 11.6, 1400: 11.75, 1600: 11.9, 1800: 12.0,
  2000: 12.1, 2200: 12.2, 2400: 12.3, 2600: 12.35, 3000: 12.5,
};

const training: { offsets: Record<Training, number>; weights: Record<Training, number> } = {
  offsets: { A: -0.12, B: -0.06, C: 0, D: 0.06, E: 0.12 },
  weights: { A: 10, B: 20, C: 40, D: 20, E: 10 },
};

/** レース計算の係数。バランス調整はここだけを変更し、npm run balance で確認する */
export const CFG = {
  baseLap,
  courses,
  start: { base: 13.0, perPoint: 0.035, sd: 0.1, lateProb: 0.04, lateMin: 0.3, lateMax: 0.6 },
  cruise: { base: 12.4, perPoint: 0.03, distFactor: 0.4, controlPerPoint: 0.025, refBase: 12.5 },
  spurt: {
    limitBase: 11.7, limitPerPoint: 0.05, gainBase: 0.2, gainPerPoint: 0.09, fadeBase: 0.7, fadePerPoint: 0.035,
    /** スパート開始の候補(残りハロン数)。等確率で抽選する */
    from: [2, 3],
    fromByDistance: { 3000: [3, 4] } as Record<number, number[]>,
  },
  slope: { base: 1.0, perPoint: 0.05, costBase: 1.2, costPerPoint: 0.02 },
  corner: { base: 0.7, perPoint: 0.035, costBase: 1.1, costPerPoint: 0.01, outerPerGate: 0.01 },
  stamina: { base: 60, perPoint: 4.5, cost: 10, refLap: 12, k: 0.8, startLap: 12.3, overPacePenalty: 30, emptyBase: 13.4, emptyPerPoint: 0.04 },
  trouble: { fromLeft: 4, gap: 0.2, minAhead: 2, prob: 0.08, min: 0.1, max: 0.3 },
  noise: { lap: 0.08, hiddenDay: 0.04 },
  training,
};

/** 競走馬の生成条件 */
export const HORSE_CFG = {
  statMax: 20,
  pairMax: 30,
  totalMin: 100,
};
