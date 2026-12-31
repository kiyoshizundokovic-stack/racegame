import { useState } from 'react';
import { CALENDAR } from '../../config/season';
import { Dialog, KindTag, raceSpec, SkipPrelims } from '../parts';
import { useGame } from '../store';

export function NewSeasonButton() {
  const { startNew } = useGame();
  const [asking, setAsking] = useState(false);
  return (
    <>
      <button type="button" className="btn" onClick={() => setAsking(true)}>新しいシーズンを始める</button>
      {asking && (
        <Dialog title="新しいシーズンを始めますか？" ok="消して始める" danger onOk={() => startNew()} onClose={() => setAsking(false)}>
          <p>今のシーズンの戦績、馬券、印とメモはすべて消えます。元に戻せません。</p>
        </Dialog>
      )}
    </>
  );
}

export function Calendar() {
  const { season, results, horse } = useGame();
  return (
    <main>
      <h1>カレンダー</h1>
      <p className="muted">全{CALENDAR.length}レース中 {results.length}レース終了</p>
      <p className="skip"><SkipPrelims /></p>
      <ol className="calendar">
        {CALENDAR.map((race, i) => {
          const done = results[i], next = i === results.length;
          const body = (
            <>
              <span className="cal-no">{i + 1}</span>
              <span className="cal-main">
                <span className="cal-title"><KindTag race={race} /><strong>{race.name}</strong></span>
                <span className="muted">{raceSpec(race)} {race.size}頭</span>
                {done && <span className="muted">1着 {horse(done.runs[0].horseId).name}</span>}
              </span>
              <span className="cal-state">{done ? '結果' : next ? (season.pendingRaceId ? 'レース中' : '次走') : '未開催'}</span>
            </>
          );
          return (
            <li key={race.id} className={`cal ${done ? 'done' : next ? 'next' : 'future'} cal-${race.kind}`}>
              {done ? <a href={`#result-${race.id}`}>{body}</a> : next ? <a href="#next">{body}</a> : <div>{body}</div>}
            </li>
          );
        })}
      </ol>
      <p><NewSeasonButton /></p>
    </main>
  );
}
