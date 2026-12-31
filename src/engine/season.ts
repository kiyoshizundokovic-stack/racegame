import { BET_CFG } from '../config/betting';
import { BETTABLE, CALENDAR, HORSE_COUNT, POINTS, PRIORITY_PLACES, getRace, type Race } from '../config/season';
import { dividendsOf, isHit, oddsOf, payoutOf, validateBets, type Bet, type BetLine, type Dividend } from './betting';
import { drawTraining, generateHorses } from './horse';
import { oddsFromProb, popularityRanks, winProbabilities } from './odds';
import { simulateRace } from './race';
import { rngFor, shuffle } from './rng';
import type { Horse, Rng, SimRun, Training } from './types';

export interface CardEntry {
  horseId: number;
  gate: number;
  training: Training;
  /** 馬券のないレースは null */
  popularity: number | null;
}

/** 発走前の出馬表。entries は馬番順 */
export interface RaceCard {
  raceId: string;
  entries: CardEntry[];
  /** 馬番順の勝率。オッズはここから求める。馬券のないレースは null */
  prob: number[] | null;
}

export interface Run extends SimRun, CardEntry {
  finish: number;
  points: number;
}

/** runs は着順 */
export interface RaceResult {
  raceId: string;
  runs: Run[];
  /** 的中となる買い目とオッズ。馬券のないレースは null */
  dividends: Dividend[] | null;
}

export interface Season {
  seed: string;
  horses: Horse[];
  /** レースごとの出走馬(抽選済みのもの) */
  fields: Record<string, number[]>;
  /** 次のレース。全レース終了後は null */
  card: RaceCard | null;
  results: RaceResult[];
  bets: Bet[];
  /** 計算と保存は済んだが、まだ画面で結果を見せていないレース */
  pendingRaceId: string | null;
}

export type Standing = { horseId: number; points: number };

/** 乱数を先に引いて同点の抽選に使い、比較関数を安定させる */
const withLottery = <T>(items: readonly T[], rng: Rng) => items.map(item => ({ item, lot: rng() }));

/** 全馬をランダムに同じ頭数ずつへ分ける */
export function splitRandomly(horseIds: readonly number[], raceIds: readonly string[], rng: Rng): Record<string, number[]> {
  const s = shuffle(horseIds, rng), size = s.length / raceIds.length;
  return Object.fromEntries(raceIds.map((id, i) => [id, s.slice(i * size, (i + 1) * size)]));
}

/** 3.3 トライアルの振り分け。ポイント順に区切り、各組を別々のトライアルへ1頭ずつ入れる */
export function assignTrials(standings: readonly Standing[], raceIds: readonly string[], rng: Rng): Record<string, number[]> {
  const order = withLottery(standings, rng)
    .sort((a, b) => b.item.points - a.item.points || a.lot - b.lot).map(x => x.item.horseId);
  const fields: Record<string, number[]> = Object.fromEntries(raceIds.map(id => [id, []]));
  for (let i = 0; i < order.length; i += raceIds.length) {
    shuffle(order.slice(i, i + raceIds.length), rng).forEach((h, k) => fields[raceIds[k]].push(h));
  }
  return fields;
}

/** 3.4 G1の出走馬。trialOrders は各トライアルの着順(馬ID) */
export function selectG1Field(
  standings: readonly Standing[], trialOrders: readonly number[][], size: number, rng: Rng,
): { priority: number[]; byPoints: number[] } {
  const priority = trialOrders.flatMap(o => o.slice(0, PRIORITY_PLACES));
  const lastFinish = new Map(trialOrders.flatMap(o => o.map((h, i) => [h, i + 1] as const)));
  const finish = (h: number) => lastFinish.get(h) ?? Infinity;
  const byPoints = withLottery(standings.filter(s => !priority.includes(s.horseId)), rng)
    .sort((a, b) => b.item.points - a.item.points ||
      (finish(a.item.horseId) === finish(b.item.horseId) ? 0 : finish(a.item.horseId) - finish(b.item.horseId)) ||
      a.lot - b.lot)
    .slice(0, size - priority.length).map(x => x.item.horseId);
  return { priority, byPoints };
}

export function standingsOf(horses: readonly Horse[], results: readonly RaceResult[]): Standing[] {
  const points = new Map(horses.map(h => [h.id, 0]));
  for (const r of results) for (const x of r.runs) points.set(x.horseId, points.get(x.horseId)! + x.points);
  return horses.map(h => ({ horseId: h.id, points: points.get(h.id)! }));
}

/** まだ出走馬が決まっていなければ、同じ組のレースをまとめて抽選する */
function drawFields(s: Season, race: Race): Record<string, number[]> {
  if (s.fields[race.id]) return s.fields;
  const group = CALENDAR.filter(r => r.kind === race.kind && r.round === race.round).map(r => r.id);
  const rng = rngFor(s.seed, `fields/${race.kind}/${race.round}`);
  const standings = () => standingsOf(s.horses, s.results);
  let drawn: Record<string, number[]>;
  switch (race.kind) {
    case 'debut':
      drawn = splitRandomly(s.horses.map(h => h.id), group, rng);
      break;
    case 'maiden': {
      const winners = new Set(s.results.map(r => r.runs[0].horseId));
      drawn = splitRandomly(s.horses.map(h => h.id).filter(id => !winners.has(id)), group, rng);
      break;
    }
    case 'trial':
      drawn = assignTrials(standings(), group, rng);
      break;
    case 'g1': {
      const orders = s.results.filter(r => { const x = getRace(r.raceId); return x.kind === 'trial' && x.round === race.round; })
        .map(r => r.runs.map(x => x.horseId));
      const { priority, byPoints } = selectG1Field(standings(), orders, race.size, rng);
      drawn = { [race.id]: [...priority, ...byPoints] };
      break;
    }
  }
  return { ...s.fields, ...drawn };
}

/** 次のレースの出馬表を用意する */
function prepareCard(s: Season): Season {
  const race = CALENDAR[s.results.length];
  if (!race) return { ...s, card: null };
  const fields = drawFields(s, race);
  const rng = rngFor(s.seed, `card/${race.id}`);
  const entries: CardEntry[] = shuffle(fields[race.id], rng)
    .map((horseId, i) => ({ horseId, gate: i + 1, training: drawTraining(rng), popularity: null }));
  let prob: number[] | null = null;
  if (BETTABLE[race.kind]) {
    prob = winProbabilities(entries.map(e => ({ training: e.training, history: historyOf(s.results, e.horseId) })), race.distance);
    const ranks = popularityRanks(prob);
    entries.forEach((e, i) => { e.popularity = ranks[i]; });
  }
  return { ...s, fields, card: { raceId: race.id, entries, prob } };
}

function historyOf(results: readonly RaceResult[], horseId: number): { distance: number; points: number }[] {
  return results.flatMap(r => {
    const run = r.runs.find(x => x.horseId === horseId);
    return run ? [{ distance: getRace(r.raceId).distance, points: run.points }] : [];
  });
}

export function newSeason(seed: string): Season {
  return prepareCard({
    seed, horses: generateHorses(HORSE_COUNT, rngFor(seed, 'horses')),
    fields: {}, card: null, results: [], bets: [], pendingRaceId: null,
  });
}

/** 購入を確定してレースを計算する。結果は revealRace を呼ぶまで「未公開」扱いになる */
export function runRace(s: Season, lines: readonly BetLine[] = []): Season {
  if (s.pendingRaceId) throw new Error('結果を表示していないレースがあります');
  if (!s.card) throw new Error('シーズンは終了しています');
  const { card } = s, race = getRace(card.raceId);
  if (lines.length > 0 && !card.prob) throw new Error('このレースの馬券は発売していません');
  const problem = validateBets(lines, card.entries.length, balanceOf(s));
  if (problem) throw new Error(problem);

  const stats = new Map(s.horses.map(h => [h.id, h.stats]));
  const sim = simulateRace(
    card.entries.map(e => ({ stats: stats.get(e.horseId)!, gate: e.gate, training: e.training })),
    race.distance, race.course, rngFor(s.seed, `race/${race.id}`));
  const runs: Run[] = sim.map(({ flats: _f, costs: _c, ...run }, i) => ({
    ...card.entries[run.gate - 1], ...run, finish: i + 1, points: POINTS[race.kind][i] ?? 0,
  }));
  const order = runs.map(r => r.gate);
  const table = card.prob && oddsFromProb(card.prob);
  const bets: Bet[] = lines.map(b => {
    const odds = oddsOf(table!, b.type, b.gates);
    return { ...b, raceId: race.id, odds, payout: isHit(b, order) ? payoutOf(b.amount, odds) : 0 };
  });
  return {
    ...s, results: [...s.results, { raceId: race.id, runs, dividends: table && dividendsOf(table, order) }],
    bets: [...s.bets, ...bets], pendingRaceId: race.id,
  };
}

/** 結果を公開し、次のレースの出馬表を用意する */
export function revealRace(s: Season): Season {
  return s.pendingRaceId ? prepareCard({ ...s, pendingRaceId: null }) : s;
}

/** 残っている新馬戦と未勝利戦をすべて計算し、最初の馬券発売レースの前まで進める */
export function skipToBetting(s: Season): Season {
  let x = revealRace(s);
  while (x.card && !BETTABLE[getRace(x.card.raceId).kind]) x = revealRace(runRace(x));
  return x;
}

/** 画面に出してよい結果だけを返す */
export const publicResults = (s: Season): RaceResult[] =>
  s.pendingRaceId ? s.results.filter(r => r.raceId !== s.pendingRaceId) : s.results;

/** 残高。未公開のレースの払戻は、結果がわかってしまうので含めない */
export const balanceOf = (s: Season): number =>
  s.bets.reduce((a, b) => a - b.amount + (b.raceId === s.pendingRaceId ? 0 : b.payout), BET_CFG.initialBalance);

export const isFinished = (s: Season): boolean => s.results.length === CALENDAR.length && !s.pendingRaceId;
