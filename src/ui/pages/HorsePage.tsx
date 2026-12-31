import { getRace } from '../../config/season';
import { comments, first3F, formatSec, formatTime, last3F, marginOrWin, passing, tenths } from '../../engine/present';
import { STAT_KEYS } from '../../engine/types';
import { GateBadge, KindTag, BackLink, MemoInput, raceSpec, recordLabel, runsOf, STAT_LABEL, type HorseRun } from '../parts';
import { useGame } from '../store';

function RunCard({ result, run }: HorseRun) {
  const race = getRace(result.raceId), notes = comments(result, run);
  const items: [string, React.ReactNode][] = [
    ['馬番', <GateBadge size={race.size} gate={run.gate} />],
    ['人気', run.popularity ?? '−'],
    ['着差', marginOrWin(result, run)],
    ['タイム', formatTime(tenths(run.time))],
    ['前半3F', formatSec(first3F(run))],
    ['上がり3F', formatSec(last3F(run))],
    ['通過順', passing(result, run).join('-')],
    ['調教', run.training],
    ['獲得', `${run.points}pt`],
  ];
  return (
    <li>
      <a className="run-card" href={`#result-${race.id}`}>
        <span className="run-head">
          <span className={`finish ${run.finish <= 3 ? 'finish-top' : ''}`}><b>{run.finish}</b>着</span>
          <span>
            <span className="cal-title"><KindTag race={race} /><strong>{race.name}</strong></span>
            <span className="muted">{raceSpec(race)} {race.size}頭</span>
          </span>
        </span>
        <dl>{items.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
        {notes.length > 0 && <span className="comment">{notes.join('、')}</span>}
      </a>
    </li>
  );
}

export function HorsePage({ id, from }: { id: number; from: string | null }) {
  const { results, points, horse, finished } = useGame();
  const runs = runsOf(results, id);
  return (
    <main>
      <BackLink from={from} fallback="horses" />
      <h1>{horse(id).name}</h1>
      <p className="horse-summary"><b>{recordLabel(runs)}</b> 累計 <b>{points.get(id)}</b>pt</p>
      <div className="note-row"><MemoInput id={id} /></div>
      {finished && (
        <>
          <h2>能力</h2>
          <dl className="ability">
            {STAT_KEYS.map(k => (
              <div key={k}><dt>{STAT_LABEL[k]}</dt><dd><span style={{ width: `${horse(id).stats[k] * 5}%` }} />{horse(id).stats[k]}</dd></div>
            ))}
          </dl>
        </>
      )}
      <h2>戦績</h2>
      {runs.length === 0 ? <p className="muted">まだ出走していません。</p>
        : <ul className="run-cards">{runs.slice().reverse().map(r => <RunCard key={r.result.raceId} {...r} />)}</ul>}
    </main>
  );
}
