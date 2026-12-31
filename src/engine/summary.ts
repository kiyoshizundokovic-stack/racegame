import { BET_CFG } from '../config/betting';
import { totalAmount, type Bet } from './betting';

export interface BetSummary {
  balance: number;
  profit: number;
  spent: number;
  /** 回収率。馬券を買っていなければ null */
  returnRate: number | null;
  /** 的中率(的中したレース ÷ 購入したレース) */
  hitRate: number | null;
  racesBought: number;
  racesHit: number;
  /** 1つの買い目で受け取った最高の払戻 */
  best: Bet | null;
}

export function summarizeBets(bets: readonly Bet[]): BetSummary {
  const spent = totalAmount(bets), back = bets.reduce((a, b) => a + b.payout, 0);
  const hits = bets.filter(b => b.payout > 0);
  const racesBought = new Set(bets.map(b => b.raceId)).size, racesHit = new Set(hits.map(b => b.raceId)).size;
  return {
    balance: BET_CFG.initialBalance + back - spent, profit: back - spent, spent, racesBought, racesHit,
    returnRate: spent ? back / spent : null,
    hitRate: racesBought ? racesHit / racesBought : null,
    best: hits.reduce<Bet | null>((a, b) => (!a || b.payout > a.payout ? b : a), null),
  };
}
