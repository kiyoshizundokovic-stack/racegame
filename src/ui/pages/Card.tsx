import { CFG } from '../../config/sim';
import { getRace, type Race } from '../../config/season';
import { RECENT_RUNS, REFERENCE_STAT } from '../../config/ui';
import type { CardEntry, RaceCard } from '../../engine/season';
import { CourseStrip, GateBadge, HorseLink, KindTag, MarkButton, MemoInput, raceSpec, runsOf } from '../parts';
import { navigate } from '../router';
import { useGame } from '../store';

function EntryRow({ race, card, entry }: { race: Race; card: RaceCard; entry: CardEntry }) {
  const { results, points } = useGame();
  const recent = runsOf(results, entry.horseId).slice(-RECENT_RUNS).reverse();
  return (
    <li className="entry">
      <GateBadge size={race.size} gate={entry.gate} />
      <div className="entry-main">
        <div className="entry-name"><HorseLink id={entry.horseId} /></div>
        <div className="entry-info">
          <span className={`training training-${entry.training}`}>調教{entry.training}</span>
          <span>{points.get(entry.horseId)}pt</span>
        </div>
        <div className="entry-recent">
          {recent.length === 0 ? <span className="muted">初出走</span>
            : recent.map(({ result, run }) => (
              <span key={result.raceId}><b>{run.finish}</b>着<small>{getRace(result.raceId).distance}</small></span>
            ))}
        </div>
      </div>
      {card.odds && (
        <dl className="entry-odds">
          <div><dt>単</dt><dd className="odds-win">{card.odds.win[entry.gate - 1].toFixed(1)}</dd></div>
          <div><dt>複</dt><dd>{card.odds.place[entry.gate - 1].toFixed(1)}</dd></div>
          <div className={entry.popularity! <= 3 ? 'pop pop-top' : 'pop'}>{entry.popularity}番人気</div>
        </dl>
      )}
      <div className="entry-note"><MarkButton id={entry.horseId} /><MemoInput id={entry.horseId} /></div>
    </li>
  );
}

export function Card({ card }: { card: RaceCard }) {
  const { start, reveal } = useGame();
  const race = getRace(card.raceId);
  return (
    <main className="with-bar">
      <p className="race-head"><KindTag race={race} /> <span className="muted">{race.size}頭立て</span></p>
      <h1>{race.name}</h1>
      <section className="conditions">
        <p><b>{raceSpec(race)}</b> {CFG.courses[race.course].feature}</p>
        <div className="scroll"><CourseStrip race={race} showBase /></div>
        <p className="muted small">左がスタート。数字はゴールまでの残りハロンと基準ラップ(能力{REFERENCE_STAT}の馬の目安、秒)</p>
      </section>
      <h2>出馬表</h2>
      <ul className="entries">{card.entries.map(e => <EntryRow key={e.gate} race={race} card={card} entry={e} />)}</ul>
      <div className="bar">
        <button type="button" className="btn primary" onClick={() => { start(); reveal(); navigate(`result/${race.id}`); }}>発走</button>
      </div>
    </main>
  );
}
