import { useState } from 'react';
import { BETTABLE, getRace, type Race } from '../../config/season';
import { CFG } from '../../config/sim';
import { REFERENCE_STAT } from '../../config/ui';
import { totalAmount } from '../../engine/betting';
import { oddsFromProb } from '../../engine/odds';
import { comments, formatSec, formatTime, last3F, marginOrWin, passing, tenths } from '../../engine/present';
import type { CardEntry, RaceCard } from '../../engine/season';
import { CourseStrip, Dialog, GateBadge, HorseLink, KindTag, MarkSelect, MemoInput, raceSpec, runsOf, SkipPrelims, yen, type HorseRun } from '../parts';
import { redirect } from '../router';
import { useGame } from '../store';
import { BetPanel } from './BetPanel';

/** 過去1走分の枠 */
function PastRun({ result, run, ago }: HorseRun & { ago: number }) {
  const race = getRace(result.raceId), notes = comments(result, run);
  return (
    <a className={`past past-${race.kind}`} href={`#result-${race.id}`}>
      <span className="past-head">{ago === 1 ? '前走' : `${ago}走前`}<KindTag race={race} /></span>
      <span className="past-name">{race.name}</span>
      <span>{raceSpec(race)} 調教{run.training}</span>
      <span className={run.finish <= 3 ? 'past-finish finish-top' : 'past-finish'}><b>{run.finish}</b>着/{race.size}頭 <small>{marginOrWin(result, run)}</small></span>
      <span>{formatTime(tenths(run.time))} 上がり{formatSec(last3F(run))}</span>
      <span>通過 {passing(result, run).join('-')}</span>
      {notes.length > 0 && <span className="past-notes">{notes.join('、')}</span>}
    </a>
  );
}

function EntryRow({ race, card, entry }: { race: Race; card: RaceCard; entry: CardEntry }) {
  const { results, points, mark } = useGame();
  const odds = card.prob && oddsFromProb(card.prob), id = entry.horseId;
  const past = runsOf(results, id).reverse();
  return (
    <li className={mark(id) === '消' ? 'row erased' : 'row'}>
      <div className="row-fixed">
        <span className="row-top"><GateBadge size={race.size} gate={entry.gate} /><MarkSelect id={id} /></span>
        <HorseLink id={id} />
      </div>
      <div className="row-info">
        <dl>
          <div><dt>調教</dt><dd className={`training-${entry.training}`}>{entry.training}</dd></div>
          <div><dt>人気</dt><dd className={entry.popularity !== null && entry.popularity <= 3 ? 'finish-top' : ''}>{entry.popularity ?? '−'}</dd></div>
          <div><dt>単勝</dt><dd>{odds ? odds.win[entry.gate - 1].toFixed(1) : '−'}</dd></div>
          <div><dt>複勝</dt><dd>{odds ? odds.place[entry.gate - 1].toFixed(1) : '−'}</dd></div>
          <div><dt>累計</dt><dd>{points.get(id)}<small>pt</small></dd></div>
        </dl>
        <MemoInput id={id} />
      </div>
      {past.length === 0 ? <span className="past muted">初出走</span>
        : past.map((r, i) => <PastRun key={r.result.raceId} {...r} ago={i + 1} />)}
    </li>
  );
}

export function Card({ card }: { card: RaceCard }) {
  const { start, slip, balance } = useGame();
  const [asking, setAsking] = useState(false);
  const race = getRace(card.raceId), total = totalAmount(slip), canBet = card.prob !== null;
  const go = () => { start(); redirect(`race-${race.id}`); };
  return (
    <main className="with-bar">
      <p className="race-head"><KindTag race={race} /> <span className="muted">{race.size}頭立て</span></p>
      <h1>{race.name}</h1>
      {!BETTABLE[race.kind] && <p className="skip"><SkipPrelims /></p>}
      <section className="conditions">
        <p><b>{raceSpec(race)}</b> {CFG.courses[race.course].feature}</p>
        <div className="scroll"><CourseStrip race={race} showBase /></div>
        <p className="muted small">左がスタート。上段は残りハロン、下段は基準ラップ(能力{REFERENCE_STAT}の馬の目安、秒)</p>
      </section>
      <h2>出馬表</h2>
      <p className="muted small">横にスクロールすると、各馬の戦績が新しい順に並びます。</p>
      <div className="scroll" data-keep-x>
        <ul className="rows">{card.entries.map(e => <EntryRow key={e.gate} race={race} card={card} entry={e} />)}</ul>
      </div>
      {canBet && <><h2 id="bet">馬券を買う</h2><BetPanel card={card} /></>}
      <div className="bar">
        {canBet ? (
          <>
            <button type="button" className="btn" onClick={() => document.getElementById('bet')!.scrollIntoView({ block: 'start' })}>馬券を選ぶ</button>
            <button type="button" className="btn primary" onClick={() => setAsking(true)}>{total > 0 ? `${yen(total)}で発走` : '買わずに発走'}</button>
          </>
        ) : <button type="button" className="btn primary" onClick={go}>発走</button>}
      </div>
      {asking && (
        <Dialog title={total > 0 ? '購入して発走しますか？' : '馬券を買わずに発走しますか？'} ok="発走" onOk={go} onClose={() => setAsking(false)}>
          {total > 0
            ? <p>{slip.length.toLocaleString()}点、合計{yen(total)}を購入します。購入後の残高は{yen(balance - total)}です。発走後は変更できません。</p>
            : <p>このレースは観戦だけになります。</p>}
        </Dialog>
      )}
    </main>
  );
}
