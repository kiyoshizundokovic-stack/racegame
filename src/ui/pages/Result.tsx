import type { Race } from '../../config/season';
import { comments, first3F, formatSec, formatTime, furlongs, last3F, marginOf, passing, raceLaps, runLaps, tenths } from '../../engine/present';
import { BET_RULES } from '../../config/betting';
import { totalAmount, type Bet } from '../../engine/betting';
import type { RaceResult } from '../../engine/season';
import { BackLink, GateBadge, HorseLink, KindTag, raceSpec, SectionMarks, signedYen, yen } from '../parts';
import { useGame } from '../store';
import { BetGates, Fold } from './BetPanel';

function LapHeads({ race }: { race: Race }) {
  return furlongs(race).map((f, i) => (
    <th key={f.left} scope="col">{(i + 1) * 200}<SectionMarks corner={f.corner} slope={f.slope} /></th>
  ));
}

function Payouts({ race, result }: { race: Race; result: RaceResult }) {
  const { season } = useGame();
  if (!result.dividends) return null;
  const bets = season.bets.filter(b => b.raceId === race.id);
  const spent = totalAmount(bets), back = bets.reduce((a, b) => a + b.payout, 0);
  const hits = bets.filter(b => b.payout > 0), misses = bets.filter(b => b.payout === 0);
  const row = (x: Bet) => (
    <li key={`${x.type}${x.gates.join('-')}`} className={x.payout > 0 ? 'hit' : 'miss'}>
      <span className="slip-type">{BET_RULES[x.type].label}</span><BetGates size={race.size} line={x} />
      <span className="muted">{x.odds.toFixed(1)}倍 × {yen(x.amount)}</span>
      <span className="slip-amount">{x.payout > 0 ? <b>的中 {yen(x.payout)}</b> : 'はずれ'}</span>
    </li>
  );
  return (
    <>
      <h2>払戻</h2>
      {bets.length === 0 ? <p className="muted">このレースの馬券は買っていません。</p> : (
        <>
          {hits.length > 0 && <ul className="slip">{hits.map(row)}</ul>}
          {misses.length > 0 && (
            <Fold count={misses.length} label={`はずれ ${misses.length.toLocaleString()}点を見る`}>{() => <ul className="slip">{misses.map(row)}</ul>}</Fold>
          )}
          <p className="settle">購入 {yen(spent)} 払戻 {yen(back)} <b className={back >= spent ? 'plus' : 'minus'}>収支 {signedYen(back - spent)}</b></p>
        </>
      )}
      <h3>確定オッズ</h3>
      <ul className="dividends">
        {result.dividends.map(d => (
          <li key={`${d.type}${d.gates.join('-')}`}>
            <span className="slip-type">{BET_RULES[d.type].label}</span><BetGates size={race.size} line={d} /><b>{d.odds.toFixed(1)}倍</b>
          </li>
        ))}
      </ul>
    </>
  );
}

export function Result({ race, result, from }: { race: Race; result: RaceResult; from: string | null }) {
  const { results, finished } = useGame();
  const isLatest = results.at(-1) === result;
  return (
    <main>
      <BackLink from={from} fallback="calendar" />
      <p className="race-head"><KindTag race={race} /> <span className="muted">{raceSpec(race)} {race.size}頭</span></p>
      <h1>{race.name} 結果</h1>

      <div className="scroll" data-keep-x>
        <table className="order">
          <thead><tr>
            <th scope="col">着</th><th scope="col" className="stick">馬名</th><th scope="col">タイム</th><th scope="col">着差</th>
            <th scope="col">通過順</th><th scope="col">前半3F</th><th scope="col">上がり3F</th><th scope="col">人気</th><th scope="col" className="left">短評</th>
            {finished && <><th scope="col">スパート開始</th><th scope="col">スタミナ切れ</th></>}
          </tr></thead>
          <tbody>
            {result.runs.map(r => (
              <tr key={r.gate}>
                <td className="num"><b>{r.finish}</b></td>
                <th scope="row" className="stick"><GateBadge size={race.size} gate={r.gate} /><HorseLink id={r.horseId} /></th>
                <td>{formatTime(tenths(r.time))}</td><td>{marginOf(result, r)}</td>
                <td>{passing(result, r).join('-')}</td><td>{formatSec(first3F(r))}</td><td>{formatSec(last3F(r))}</td>
                <td>{r.popularity ?? '−'}</td><td className="left">{comments(result, r).join('、')}</td>
                {finished && <><td>残り{r.spurtAt}F</td><td>{r.emptyAt === null ? 'なし' : `残り${r.emptyAt}F`}</td></>}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Payouts race={race} result={result} />

      <h2>レースラップ</h2>
      <p className="muted small">各地点で先頭にいた馬のタイムから計算</p>
      <div className="scroll">
        <table className="laps">
          <thead><tr><LapHeads race={race} /></tr></thead>
          <tbody><tr>{raceLaps(result).map((t, i) => <td key={i}>{formatSec(t)}</td>)}</tr></tbody>
        </table>
      </div>

      <h2>個別ラップ</h2>
      <div className="scroll">
        <table className="laps">
          <thead><tr><th scope="col" className="stick">馬名</th><LapHeads race={race} /></tr></thead>
          <tbody>
            {result.runs.map(r => (
              <tr key={r.gate}>
                <th scope="row" className="stick"><GateBadge size={race.size} gate={r.gate} /><HorseLink id={r.horseId} /></th>
                {runLaps(r).map((t, i) => <td key={i}>{formatSec(t)}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <p className="actions">
        <a className="btn" href={`#race-${race.id}`}>レースをもう一度見る</a>
        {isLatest && <a className="btn primary" href={finished ? '#summary' : '#next'}>{finished ? 'シーズン総括へ' : '次のレースへ'}</a>}
      </p>
    </main>
  );
}
