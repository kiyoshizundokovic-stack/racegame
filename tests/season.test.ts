import { describe, expect, it } from 'vitest';
import { CALENDAR, POINTS, getRace } from '../src/config/season';
import { box, combine, isHit, payoutOf, validateBets, type BetLine } from '../src/engine/betting';
import { calcOdds } from '../src/engine/odds';
import { createRng } from '../src/engine/rng';
import {
  assignTrials, balanceOf, isFinished, newSeason, publicResults, revealRace, runRace, selectG1Field, skipToBetting, standingsOf, type Season,
} from '../src/engine/season';

type Buyer = (s: Season) => BetLine[];
const play = (seed: string, buy: Buyer = () => []) => {
  let s = newSeason(seed);
  while (s.card) s = revealRace(runRace(s, buy(s)));
  return s;
};
const seasons = Array.from({ length: 30 }, (_, i) => play(`t${i}`));
const ids = (s: Season, raceId: string) => s.results.find(r => r.raceId === raceId)!.runs.map(r => r.horseId);

describe('シーズン進行', () => {
  it('31レースで、頭数が仕様どおり', () => {
    expect(CALENDAR).toHaveLength(31);
    for (const s of seasons) {
      expect(isFinished(s)).toBe(true);
      expect(s.results.map(r => r.raceId)).toEqual(CALENDAR.map(r => r.id));
      for (const r of s.results) {
        expect(new Set(r.runs.map(x => x.horseId)).size).toBe(getRace(r.raceId).size);
        expect(r.runs.map(x => x.gate).sort((a, b) => a - b)).toEqual(r.runs.map((_, i) => i + 1));
      }
    }
  });

  it('全馬が新馬戦に1回、負けた30頭が未勝利戦に1回出る', () => {
    for (const s of seasons) {
      const of = (kind: string) => CALENDAR.filter(r => r.kind === kind).map(r => ids(s, r.id));
      expect(new Set(of('debut').flat()).size).toBe(36);
      const winners = of('debut').map(x => x[0]), maidens = of('maiden').flat();
      expect(maidens).toHaveLength(30);
      expect(new Set(maidens).size).toBe(30);
      expect(maidens.some(h => winners.includes(h))).toBe(false);
    }
  });

  it('全馬が各G1の前にトライアルへ1回ずつ出る', () => {
    for (const s of seasons) for (let r = 1; r <= 5; r++) {
      const all = [1, 2, 3].flatMap(i => ids(s, `trial-${r}-${i}`));
      expect(all).toHaveLength(36);
      expect(new Set(all).size).toBe(36);
    }
  });

  it('G1の18頭に重複がなく、優先出走権の9頭を含む', () => {
    for (const s of seasons) for (let r = 1; r <= 5; r++) {
      const g1 = ids(s, `g1-${r}`);
      expect(new Set(g1).size).toBe(18);
      for (let i = 1; i <= 3; i++) for (const h of ids(s, `trial-${r}-${i}`).slice(0, 3)) expect(g1).toContain(h);
    }
  });

  it('トライアルは、ポイント順に3頭ずつ区切った組が別々のレースに入る', () => {
    const st = Array.from({ length: 36 }, (_, i) => ({ horseId: i, points: 100 - i }));
    const f = assignTrials(st, ['a', 'b', 'c'], createRng('x'));
    for (const k of ['a', 'b', 'c']) expect(f[k].map(h => Math.floor(h / 3))).toEqual([...Array(12).keys()]);
  });

  it('G1の残り枠は、ポイント順、同点なら直前のトライアルの着順で選ぶ', () => {
    const orders = [0, 1, 2].map(t => Array.from({ length: 12 }, (_, i) => t * 12 + i));
    const points = (h: number) => (h === 11 ? 50 : h % 12 < 7 ? 5 : 0);
    const st = Array.from({ length: 36 }, (_, h) => ({ horseId: h, points: points(h) }));
    const { priority, byPoints } = selectG1Field(st, orders, 18, createRng('y'));
    expect(priority).toEqual([0, 1, 2, 12, 13, 14, 24, 25, 26]);
    expect(byPoints[0]).toBe(11);
    // 4〜7着の12頭が同点。着順の良い8頭が入る
    expect(new Set(byPoints.slice(1).map(h => (h % 12) + 1))).toEqual(new Set([4, 5, 6]));
    expect(byPoints.slice(1, 7).every(h => h % 12 <= 4)).toBe(true);
  });

  it('ポイントは着順どおりに付く', () => {
    for (const s of seasons.slice(0, 5)) {
      for (const r of s.results) for (const x of r.runs) expect(x.points).toBe(POINTS[getRace(r.raceId).kind][x.finish - 1] ?? 0);
      const total = standingsOf(s.horses, s.results).reduce((a, x) => a + x.points, 0);
      expect(total).toBe(6 * 8 + 5 * 4 + 15 * 43 + 5 * 101);
    }
  });

  it('同じシードなら、馬券の買い方に関係なく同じ結果になる', () => {
    const bettor = play('t0', s => (s.card!.prob ? [{ type: 'win', gates: [1], amount: 100 }] : []));
    expect(bettor.results).toEqual(seasons[0].results);
    expect(play('t0')).toEqual(seasons[0]);
    expect(seasons[1].results).not.toEqual(seasons[0].results);
  });

  it('まとめてスキップしても、1レースずつ進めた場合と同じ結果になる', () => {
    let step = newSeason('t0');
    for (let done = 0; done <= 11; done++) {
      const skipped = skipToBetting(step);
      expect(skipped.results).toEqual(seasons[0].results.slice(0, 11));
      expect(getRace(skipped.card!.raceId).kind).toBe('trial');
      expect(skipToBetting(runRace(step)).results.length).toBe(done < 11 ? 11 : 12);
      if (done === 11) expect(skipped).toEqual(step);
      step = revealRace(runRace(step));
    }
  });

  it('カレンダーの競馬場の内訳', () => {
    const count = (kind?: string) => Object.fromEntries(['East', 'West', 'South', 'North', 'Center'].map(c =>
      [c, CALENDAR.filter(r => r.course === c && (!kind || r.kind === kind)).length]));
    expect(count()).toEqual({ East: 6, West: 6, South: 6, North: 6, Center: 7 });
    expect(count('g1')).toEqual({ East: 1, West: 1, South: 1, North: 1, Center: 1 });
    expect(count('trial')).toEqual({ East: 3, West: 3, South: 3, North: 3, Center: 3 });
  });

  it('保存を挟んでも同じ続きになる', () => {
    let s = newSeason('t0');
    while (s.card) {
      s = JSON.parse(JSON.stringify(runRace(s)));
      s = JSON.parse(JSON.stringify(revealRace(s)));
    }
    expect(s).toEqual(seasons[0]);
  });
});

describe('馬券', () => {
  const line = (type: BetLine['type'], gates: number[], amount = 100): BetLine => ({ type, gates, amount });

  it('7券種の的中の判定', () => {
    const order = [5, 2, 9, 1];
    const hit = (type: BetLine['type'], ...gates: number[]) => isHit({ type, gates }, order);
    expect([hit('win', 5), hit('win', 2)]).toEqual([true, false]);
    expect([hit('place', 9), hit('place', 1)]).toEqual([true, false]);
    expect([hit('quinella', 2, 5), hit('quinella', 5, 9)]).toEqual([true, false]);
    expect([hit('exacta', 5, 2), hit('exacta', 2, 5)]).toEqual([true, false]);
    expect([hit('wide', 2, 9), hit('wide', 5, 9), hit('wide', 1, 5)]).toEqual([true, true, false]);
    expect([hit('trio', 2, 5, 9), hit('trio', 1, 2, 5)]).toEqual([true, false]);
    expect([hit('trifecta', 5, 2, 9), hit('trifecta', 5, 9, 2), hit('trifecta', 2, 5, 9)]).toEqual([true, false, false]);
  });

  it('ボックスの点数', () => {
    const g = [3, 1, 7, 5];
    const count = (t: BetLine['type'], x = g) => box(t, x).length;
    expect([count('win'), count('place'), count('quinella'), count('wide'), count('exacta'), count('trio'), count('trifecta')])
      .toEqual([4, 4, 6, 6, 12, 4, 24]);
    const all = Array.from({ length: 18 }, (_, i) => i + 1);
    expect([count('quinella', all), count('exacta', all), count('trio', all), count('trifecta', all)]).toEqual([153, 306, 816, 4896]);
    expect(box('trio', [1, 2])).toEqual([]);
  });

  it('フォーメーションの点数。同じ馬を含まず、順不同の券種は重複をまとめる', () => {
    expect(combine('trio', [[1], [2, 3], [2, 3, 4]])).toEqual([[1, 2, 3], [1, 2, 4], [1, 3, 4]]);
    expect(combine('trifecta', [[1], [2, 3], [2, 3, 4]])).toEqual([[1, 2, 3], [1, 2, 4], [1, 3, 2], [1, 3, 4]]);
    expect(combine('exacta', [[1, 2], [1, 2, 3]])).toEqual([[1, 2], [1, 3], [2, 1], [2, 3]]);
    expect(combine('quinella', [[1, 2], [1, 2, 3]])).toEqual([[1, 2], [1, 3], [2, 3]]);
    expect(combine('wide', [[4], [4]])).toEqual([]);
    expect(combine('trio', [[1], [2], []])).toEqual([]);
  });

  it('7券種の払戻額が、的中した買い目のオッズどおりになる', () => {
    let s = skipToBetting(newSeason('t0')), n = 0;
    while (s.card) {
      const order = seasons[0].results[s.results.length].runs.map(r => r.gate);
      const o = calcOdds(s.card.prob!), key = (...g: number[]) => g.map(x => x - 1).join('-');
      const [a, b, c] = order, asc = (...g: number[]) => g.sort((x, y) => x - y);
      const buy = [line('win', [a]), line('place', [c]), line('quinella', asc(a, b)), line('exacta', [a, b]), line('wide', asc(b, c)), line('trio', asc(a, b, c)), line('trifecta', [a, b, c])];
      const lose = [line('exacta', [b, a]), line('trifecta', [a, c, b])];
      s = runRace(s, [...buy, ...lose]);
      const bets = s.bets.slice(-9);
      buy.forEach((l, i) => expect(bets[i].payout).toBe(Math.round(100 * o[l.type][key(...l.gates)])));
      expect(bets.slice(7).map(x => x.payout)).toEqual([0, 0]);
      const d = s.results.at(-1)!.dividends!;
      expect(d.map(x => x.type)).toEqual(['win', 'place', 'place', 'place', 'quinella', 'exacta', 'wide', 'wide', 'wide', 'trio', 'trifecta']);
      for (const l of buy) expect(d.some(x => x.type === l.type && x.gates.join() === l.gates.join())).toBe(true);
      s = revealRace(s);
      n++;
    }
    expect(n).toBe(20);
  });

  it('払戻額は誤差なく計算される', () => {
    expect(payoutOf(100, 1.1)).toBe(110);
    expect(payoutOf(300, 4.1)).toBe(1230);
    expect(payoutOf(100_000, 1999.9)).toBe(199_990_000);
    for (let o = 11; o <= 20000; o++) expect(payoutOf(700, o / 10)).toBe(70 * o);
  });

  it('不正な購入と残高を超える購入を断る', () => {
    expect(validateBets([line('win', [1], 150)], 12, 1000)).toMatch('100円単位');
    expect(validateBets([line('win', [1], 0)], 12, 1000)).not.toBeNull();
    expect(validateBets([line('win', [1], -100)], 12, 1000)).not.toBeNull();
    expect(validateBets([line('win', [13])], 12, 1000)).not.toBeNull();
    expect(validateBets([line('quinella', [3, 3])], 12, 1000)).not.toBeNull();
    expect(validateBets([line('win', [1], 600), line('place', [2], 500)], 12, 1000)).toMatch('残高');
    expect(validateBets([line('win', [1], 1000)], 12, 1000)).toBeNull();
    const debut = newSeason('a');
    expect(() => runRace(debut, [line('win', [1])])).toThrow();
  });

  it('残高は、購入額を引いて払戻を足したものになり、未公開の間は払戻を含まない', () => {
    let s = newSeason('t0');
    while (!s.card!.prob) s = revealRace(runRace(s));
    let expected = 100_000, hits = 0;
    while (s.card) {
      const order = seasons[0].results[s.results.length].runs.map(r => r.gate);
      const q = [order[0], order[1]].sort((a, b) => a - b);
      const odds = calcOdds(s.card.prob!);
      const buy = [line('win', [order[0]], 200), line('place', [order[2]]), line('quinella', q), line('win', [order[1]], 300)];
      s = runRace(s, buy);
      expected -= 700;
      expect(balanceOf(s)).toBe(expected);
      expect(publicResults(s)).toHaveLength(s.results.length - 1);
      expect(() => runRace(s)).toThrow();
      s = revealRace(s);
      const quin = odds.quinella[`${q[0] - 1}-${q[1] - 1}`];
      expected += Math.round(200 * odds.win[order[0] - 1] + 100 * odds.place[order[2] - 1] + 100 * quin);
      expect(balanceOf(s)).toBe(expected);
      hits++;
    }
    expect(hits).toBe(20);
  });

  it('残高がなくなっても最後まで進められる', () => {
    let first = true;
    const s = play('t1', x => {
      if (!x.card!.prob || !first) return [];
      first = false;
      const loser = seasons[1].results[x.results.length].runs.at(-1)!.gate;
      return [line('win', [loser], 100_000)];
    });
    expect(balanceOf(s)).toBe(0);
    expect(isFinished(s)).toBe(true);
  });
});
