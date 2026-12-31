import type { Race } from '../../config/season';
import { first3F, formatSec, formatTime, furlongs, last3F, marginLabel, passing, raceLaps, runLaps, tenths } from '../../engine/present';
import type { RaceResult } from '../../engine/season';
import { GateBadge, HorseLink, KindTag, raceSpec, SectionMarks } from '../parts';
import { useGame } from '../store';

function LapHeads({ race }: { race: Race }) {
  return furlongs(race).map((f, i) => (
    <th key={f.left} scope="col">{(i + 1) * 200}<SectionMarks corner={f.corner} slope={f.slope} /></th>
  ));
}

export function Result({ race, result }: { race: Race; result: RaceResult }) {
  const { results, finished } = useGame();
  const isLatest = results.at(-1) === result;
  return (
    <main>
      <p className="race-head"><KindTag race={race} /> <span className="muted">{raceSpec(race)} {race.size}頭</span></p>
      <h1>{race.name} 結果</h1>

      <div className="scroll">
        <table className="order">
          <thead><tr>
            <th scope="col">着</th><th scope="col" className="stick">馬名</th><th scope="col">タイム</th><th scope="col">着差</th>
            <th scope="col">通過順</th><th scope="col">前半3F</th><th scope="col">上がり3F</th><th scope="col">人気</th>
          </tr></thead>
          <tbody>
            {result.runs.map(r => (
              <tr key={r.gate}>
                <td className="num"><b>{r.finish}</b></td>
                <th scope="row" className="stick"><GateBadge size={race.size} gate={r.gate} /><HorseLink id={r.horseId} /></th>
                <td>{formatTime(tenths(r.time))}</td><td>{marginLabel(result, r)}</td>
                <td>{passing(result, r).join('-')}</td><td>{formatSec(first3F(r))}</td><td>{formatSec(last3F(r))}</td>
                <td>{r.popularity ?? '−'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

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

      {isLatest && <p className="actions"><a className="btn primary" href={finished ? '#/summary' : '#/next'}>{finished ? 'シーズン総括へ' : '次のレースへ'}</a></p>}
    </main>
  );
}
