import { useState } from 'react';
import { raceById } from '../config/season';
import { BET_CFG } from '../config/betting';
import { Dialog, yen } from './parts';
import { Calendar } from './pages/Calendar';
import { Card } from './pages/Card';
import { HorsePage } from './pages/HorsePage';
import { Horses } from './pages/Horses';
import { RaceView } from './pages/RaceView';
import { Result } from './pages/Result';
import { Summary } from './pages/Summary';
import { parsePath, useRoute } from './router';
import { GameProvider, useGame } from './store';
import type { LoadResult } from './storage';

function Page({ path, from }: { path: string; from: string | null }) {
  const { season, results, finished } = useGame();
  const { page, arg } = parsePath(path);
  // 結果を見せていないレースは、「次のレース」からも描写の続きへ戻る
  const raceId = page === 'race' ? arg : page === 'next' ? season.pendingRaceId : null;
  if (raceId) {
    const race = raceById(raceId), result = season.results.find(r => r.raceId === raceId);
    if (race && result) return <RaceView key={race.id} race={race} result={result} from={from} />;
  }
  switch (page) {
    case 'next':
      return season.card ? <Card key={season.card.raceId} card={season.card} /> : <Summary />;
    case 'horses':
      return <Horses />;
    case 'horse': {
      const h = season.horses.find(x => String(x.id) === arg);
      return h ? <HorsePage key={h.id} id={h.id} from={from} /> : <Horses />;
    }
    case 'result': {
      const race = raceById(arg), result = results.find(r => r.raceId === arg);
      return race && result ? <Result key={race.id} race={race} result={result} from={from} /> : <Calendar />;
    }
    case 'summary':
      return finished ? <Summary /> : <Calendar />;
    default:
      return <Calendar />;
  }
}

function Shell({ saveFailed }: { saveFailed: boolean }) {
  const { balance, season, finished } = useGame();
  const { path, from } = useRoute(), { page } = parsePath(path);
  const nav: [string, string, string[]][] = [
    ['calendar', 'カレンダー', ['calendar', 'result']],
    finished ? ['summary', '総括', ['summary', 'next']]
      : ['next', season.pendingRaceId ? 'レース中' : '次のレース', ['next', 'race']],
    ['horses', '馬の一覧', ['horses', 'horse']],
  ];
  return (
    <>
      <header className="top">
        <span className="top-title">競馬予想ゲーム</span>
        <span className="balance"><small>残高</small> {yen(balance)}</span>
      </header>
      {saveFailed && <p className="warning" role="alert">この端末に保存できませんでした。ページを閉じると、ここまでの内容が消えます。</p>}
      <Page path={path} from={from} />
      <nav className="bottom" aria-label="メイン">
        {nav.map(([to, label, pages]) => (
          <a key={to} href={`#${to}`} aria-current={pages.includes(page) ? 'page' : undefined}>{label}</a>
        ))}
      </nav>
    </>
  );
}

function Welcome({ startNew }: { startNew: (seed?: string) => void }) {
  const [seed, setSeed] = useState('');
  return (
    <main className="welcome">
      <h1>競馬予想ゲーム</h1>
      <p>36頭の1シーズン、全31レースを追いかけます。能力は見えません。戦績とラップから読み取り、馬券を買ってください。</p>
      <ul>
        <li>最初の11レースは観戦だけです。まとめてスキップもできます。</li>
        <li>続く20レースで、単勝から3連単まで7種類の馬券を買えます。</li>
        <li>{yen(BET_CFG.initialBalance)}から始め、最終戦後の残高がスコアになります。</li>
      </ul>
      <button type="button" className="btn primary big" onClick={() => startNew(seed)}>シーズンを始める</button>
      <details>
        <summary>シードを指定する</summary>
        <label>同じシードなら、同じ馬と同じ結果になります。
          <input value={seed} onChange={e => setSeed(e.target.value)} placeholder="空欄ならおまかせ" maxLength={40} />
        </label>
      </details>
    </main>
  );
}

/** 続きから遊べない保存データがあるとき。確認するまで消さない */
function Unplayable({ load, startNew }: { load: Extract<LoadResult, { status: 'broken' | 'outdated' }>; startNew: () => void }) {
  const [asking, setAsking] = useState(false);
  const old = load.status === 'outdated';
  return (
    <main className="welcome">
      <h1>{old ? '前の版の保存データがあります' : '保存データを読み込めません'}</h1>
      <p>{old
        ? 'ゲームの更新でコースとレースの計算が変わったため、このシーズンの続きは遊べません。新しいシーズンから始めてください。'
        : `${load.reason}。`}データはまだ消していません。</p>
      <details><summary>保存データの中身を表示する</summary><textarea readOnly value={load.raw} rows={8} aria-label="保存データ" /></details>
      <p className="actions">
        {!old && <button type="button" className="btn" onClick={() => window.location.reload()}>もう一度読み込む</button>}
        <button type="button" className={`btn ${old ? 'primary' : 'danger'}`} onClick={() => setAsking(true)}>新しいシーズンを始める</button>
      </p>
      {asking && (
        <Dialog title="今の保存データを消しますか？" ok="消して始める" danger onOk={startNew} onClose={() => setAsking(false)}>
          <p>{old ? '前の版の' : '読み込めなかった'}データを消し、新しいシーズンを始めます。元に戻せません。</p>
        </Dialog>
      )}
    </main>
  );
}

export const App = () => (
  <GameProvider fallback={(load, startNew) => load.status === 'broken' || load.status === 'outdated'
    ? <Unplayable load={load} startNew={() => startNew()} /> : <Welcome startNew={startNew} />}>
    {saveFailed => <Shell saveFailed={saveFailed} />}
  </GameProvider>
);
