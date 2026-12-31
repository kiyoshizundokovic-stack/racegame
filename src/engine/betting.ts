import { BET_CFG, BET_RULES } from '../config/betting';
import { BET_TYPES, type BetType, type Odds } from './types';

/** gates は馬番。順不同の券種は小さい順、馬単と3連単は着順 */
export interface BetLine {
  type: BetType;
  gates: number[];
  amount: number;
}

/** 購入済みの馬券。odds は購入時の確定値 */
export interface Bet extends BetLine {
  raceId: string;
  odds: number;
  payout: number;
}

/** 的中となる買い目とオッズ */
export type Dividend = Pick<Bet, 'type' | 'gates' | 'odds'>;

const oddsKey = (gates: readonly number[]): string => gates.map(g => g - 1).join('-');

export const oddsOf = (odds: Odds, type: BetType, gates: readonly number[]): number => odds[type][oddsKey(gates)];

/**
 * 列ごとに選んだ馬から買い目を作る(フォーメーション)。ボックスは全列に同じ馬を渡す。
 * 同じ馬を2回含むものは除き、順不同の券種では同じ組み合わせを1点にまとめる。
 */
export function combine(type: BetType, columns: readonly (readonly number[])[]): number[][] {
  let rows: number[][] = [[]];
  for (const col of columns.slice(0, BET_RULES[type].horses)) {
    rows = rows.flatMap(r => col.filter(g => !r.includes(g)).map(g => [...r, g]));
  }
  if (columns.length < BET_RULES[type].horses) return [];
  if (!BET_RULES[type].ordered) rows.forEach(r => r.sort((a, b) => a - b));
  const unique = new Map(rows.map(r => [r.join('-'), r]));
  return [...unique.values()].sort((a, b) => a.reduce((d, g, i) => d || g - b[i], 0));
}

export const box = (type: BetType, gates: readonly number[]): number[][] =>
  combine(type, Array.from({ length: BET_RULES[type].horses }, () => gates));

export function isHit({ type, gates }: Pick<BetLine, 'type' | 'gates'>, orderedGates: readonly number[]): boolean {
  const { ordered, within } = BET_RULES[type];
  return ordered ? gates.every((g, i) => orderedGates[i] === g) : gates.every(g => orderedGates.slice(0, within).includes(g));
}

/** 着順から、全券種の的中となる買い目を並べる */
export function dividendsOf(odds: Odds, orderedGates: readonly number[]): Dividend[] {
  return BET_TYPES.flatMap(type => {
    const { ordered, within } = BET_RULES[type];
    const hits = ordered ? [orderedGates.slice(0, within)] : box(type, orderedGates.slice(0, within));
    return hits.map(gates => ({ type, gates, odds: oddsOf(odds, type, gates) }));
  });
}

/** オッズは0.1倍単位、購入は100円単位なので、整数で計算して誤差を避ける */
export const payoutOf = (amount: number, odds: number): number => (amount / 10) * Math.round(odds * 10);

export const totalAmount = (lines: readonly BetLine[]): number => lines.reduce((a, b) => a + b.amount, 0);

/** 購入できない理由。問題がなければ null */
export function validateBets(lines: readonly BetLine[], size: number, balance: number): string | null {
  for (const b of lines) {
    if (!Number.isSafeInteger(b.amount) || b.amount <= 0 || b.amount % BET_CFG.unit !== 0) return `購入金額は${BET_CFG.unit}円単位で入力してください`;
    const { horses, ordered } = BET_RULES[b.type];
    if (b.gates.length !== horses) return '買い目の頭数が正しくありません';
    if (b.gates.some(g => !Number.isInteger(g) || g < 1 || g > size)) return '馬番が正しくありません';
    if (new Set(b.gates).size !== horses) return '同じ馬を2回選ぶことはできません';
    if (!ordered && b.gates.some((g, i) => i > 0 && g < b.gates[i - 1])) return '買い目の並びが正しくありません';
  }
  return totalAmount(lines) > balance ? '残高が足りません' : null;
}
