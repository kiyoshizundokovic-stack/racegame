import { useState } from 'react';
import { CALENDAR, getRace } from '../../config/season';
import { BET_RULES } from '../../config/betting';
import { summarizeBets } from '../../engine/summary';
import { STAT_KEYS, type StatKey } from '../../engine/types';
import { GateBadge, HorseLink, raceSpec, recordLabel, runsOf, signedYen, STAT_LABEL, yen } from '../parts';
import { useGame } from '../store';
import { NewSeasonButton } from './Calendar';

const pct = (x: number | null) => (x === null ? '−' : `${(x * 100).toFixed(1)}%`);

function StatsTable() {
  const { season, points, results } = useGame();
  const [key, setKey] = useState<StatKey | 'points'>('points');
  const value = (id: number, stats: Record<StatKey, number>) => (key === 'points' ? points.get(id)! : stats[key]);
  const rows = season.horses.slice().sort((a, b) =>
    value(b.id, b.stats) - value(a.id, a.stats) || points.get(b.id)! - points.get(a.id)! || a.id - b.id);
  const head = (k: StatKey | 'points', label: string) => (
    <th key={k} scope="col" aria-sort={key === k ? 'descending' : undefined}>
      <button type="button" className="sort" onClick={() => setKey(k)}>{label}{key === k && '▼'}</button>
    </th>
  );
  return (
    <div className="scroll">
      <table className="stats">
        <thead><tr><th scope="col" className="stick">馬名</th>{head('points', 'pt')}<th scope="col">戦績</th>{STAT_KEYS.map(k => head(k, STAT_LABEL[k]))}</tr></thead>
        <tbody>
          {rows.map(h => (
            <tr key={h.id}>
              <th scope="row" className="stick"><HorseLink id={h.id} /></th>
              <td>{points.get(h.id)}</td><td>{recordLabel(runsOf(results, h.id))}</td>
              {STAT_KEYS.map(k => <td key={k} className={h.stats[k] >= 16 ? 'stat-high' : h.stats[k] <= 5 ? 'stat-low' : ''}>{h.stats[k]}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function Summary() {
  const { season, results } = useGame();
  const s = summarizeBets(season.bets);
  return (
    <main>
      <h1>シーズン総括</h1>
      <p className="score"><span className="muted">最終残高</span><b>{yen(s.balance)}</b></p>
      <dl className="totals">
        <div><dt>収支</dt><dd className={s.profit >= 0 ? 'plus' : 'minus'}>{signedYen(s.profit)}</dd></div>
        <div><dt>回収率</dt><dd>{pct(s.returnRate)}</dd></div>
        <div><dt>的中率</dt><dd>{pct(s.hitRate)}<small> {s.racesBought}レース中{s.racesHit}</small></dd></div>
        <div><dt>最高払戻</dt><dd>{s.best ? yen(s.best.payout) : '−'}
          {s.best && <small> {getRace(s.best.raceId).name} {BET_RULES[s.best.type].label} {s.best.gates.join('−')} {s.best.odds.toFixed(1)}倍</small>}</dd></div>
      </dl>

      <h2>G1の勝ち馬</h2>
      <ul className="g1-winners">
        {CALENDAR.filter(r => r.kind === 'g1').map(race => {
          const win = results.find(r => r.raceId === race.id)!.runs[0];
          return (
            <li key={race.id}>
              <span><a href={`#result-${race.id}`}>{race.name}</a> <span className="muted">{raceSpec(race)}</span></span>
              <span><GateBadge size={race.size} gate={win.gate} /> <HorseLink id={win.horseId} /> <span className="muted">{win.popularity}番人気</span></span>
            </li>
          );
        })}
      </ul>

      <h2>全馬の能力</h2>
      <p className="muted small">見出しを押すと並べ替えます。馬名から戦績と見比べられます。</p>
      <StatsTable />

      <p className="muted small">このシーズンのシード: {season.seed}</p>
      <p className="actions"><NewSeasonButton /></p>
    </main>
  );
}
