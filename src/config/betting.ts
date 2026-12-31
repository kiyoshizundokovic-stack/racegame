import type { Training } from '../engine/types';

const trainingLevel: Record<Training, number> = { A: 2, B: 1, C: 0, D: -1, E: -2 };

export const BET_CFG = {
  initialBalance: 100_000,
  unit: 100,
  /** 払戻率 */
  returnRate: 0.8,
  minOdds: 1.1,
  maxOdds: { win: 300, place: 100, quinella: 2000 },
  /** 強さ = (評価点 + scoreBase) ^ scorePower × exp(調教の段階) */
  scoreBase: 2,
  scorePower: 2,
  distanceRange: 1000,
  trainingLevel,
};
