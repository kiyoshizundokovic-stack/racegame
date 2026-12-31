import { BET_CFG } from '../config/betting';
import type { Odds } from './types';

export type BetType = 'win' | 'place' | 'quinella';
export const BET_LABEL: Record<BetType, string> = { win: '単勝', place: '複勝', quinella: '馬連' };

/** gates は馬番。馬連は小さい順の2頭 */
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

/** odds の並びは馬番順(gate-1)であること */
export function oddsOf(odds: Odds, type: BetType, gates: readonly number[]): number {
  if (type !== 'quinella') return odds[type][gates[0] - 1];
  return odds.quinella.find(q => q.pair[0] === gates[0] - 1 && q.pair[1] === gates[1] - 1)!.odds;
}

export function isHit(line: BetLine, orderedGates: readonly number[]): boolean {
  switch (line.type) {
    case 'win': return orderedGates[0] === line.gates[0];
    case 'place': return orderedGates.slice(0, 3).includes(line.gates[0]);
    case 'quinella': return line.gates.every(g => orderedGates.slice(0, 2).includes(g));
  }
}

/** オッズは0.1倍単位、購入は100円単位なので、整数で計算して誤差を避ける */
export const payoutOf = (amount: number, odds: number): number => (amount / 10) * Math.round(odds * 10);

export const totalAmount = (lines: readonly BetLine[]): number => lines.reduce((a, b) => a + b.amount, 0);

/** 購入できない理由。問題がなければ null */
export function validateBets(lines: readonly BetLine[], size: number, balance: number): string | null {
  for (const b of lines) {
    if (!Number.isSafeInteger(b.amount) || b.amount <= 0 || b.amount % BET_CFG.unit !== 0) return `購入金額は${BET_CFG.unit}円単位で入力してください`;
    if (b.gates.length !== (b.type === 'quinella' ? 2 : 1)) return '買い目の頭数が正しくありません';
    if (b.gates.some(g => !Number.isInteger(g) || g < 1 || g > size)) return '馬番が正しくありません';
    if (b.type === 'quinella' && b.gates[0] >= b.gates[1]) return '馬連は異なる2頭を選んでください';
  }
  return totalAmount(lines) > balance ? '残高が足りません' : null;
}
