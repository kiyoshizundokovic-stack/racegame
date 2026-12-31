import type { BetType, Training } from '../engine/types';

const trainingLevel: Record<Training, number> = { A: 2, B: 1, C: 0, D: -1, E: -2 };

const maxOdds: Record<BetType, number> = {
  win: 300, place: 100, quinella: 2000, exacta: 4000, wide: 500, trio: 10000, trifecta: 50000,
};

export const BET_CFG = {
  initialBalance: 100_000,
  unit: 100,
  /** 払戻率 */
  returnRate: 0.8,
  minOdds: 1.1,
  maxOdds,
  /** 強さ = (評価点 + scoreBase) ^ strengthPower × exp(調教の段階) */
  scoreBase: 2,
  strengthPower: 1.85,
  /** 2着、3着の確率では、勝率をこの値で累乗して強弱の差を縮める */
  lambda2: 0.75,
  lambda3: 0.6,
  distanceRange: 1000,
  trainingLevel,
};

/** 券種の決まり。horses は選ぶ頭数、ordered は着順どおりが条件か、within は何着までを対象にするか */
export const BET_RULES: Record<BetType, { label: string; horses: number; ordered: boolean; within: number }> = {
  win: { label: '単勝', horses: 1, ordered: false, within: 1 },
  place: { label: '複勝', horses: 1, ordered: false, within: 3 },
  quinella: { label: '馬連', horses: 2, ordered: false, within: 2 },
  exacta: { label: '馬単', horses: 2, ordered: true, within: 2 },
  wide: { label: 'ワイド', horses: 2, ordered: false, within: 3 },
  trio: { label: '3連複', horses: 3, ordered: false, within: 3 },
  trifecta: { label: '3連単', horses: 3, ordered: true, within: 3 },
};
