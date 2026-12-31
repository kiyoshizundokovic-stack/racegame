import { useEffect, useMemo, useState } from 'react';
import type { Race } from '../../config/season';
import { FOLD_LINES, gateColor, RACE_VIEW } from '../../config/ui';
import { BET_RULES } from '../../config/betting';
import { formatSec, furlongs, gapsByPoint, gapToShare, raceLaps } from '../../engine/present';
import type { RaceResult } from '../../engine/season';
import { CourseStrip, GateBadge, KindTag, raceSpec } from '../parts';
import { goBack, redirect } from '../router';
import { useGame } from '../store';

/** 途中でほかの画面を開いて戻ったときに、続きから見られるように覚えておく */
let progress = { raceId: '', at: 0 };

function useReducedMotion(): boolean {
  const query = useMemo(() => window.matchMedia('(prefers-reduced-motion: reduce)'), []);
  const [reduced, setReduced] = useState(query.matches);
  useEffect(() => {
    const f = () => setReduced(query.matches);
    query.addEventListener('change', f);
    return () => query.removeEventListener('change', f);
  }, [query]);
  return reduced;
}

export function RaceView({ race, result, from }: { race: Race; result: RaceResult; from: string | null }) {
  const { season, reveal, horse } = useGame();
  const n = race.distance / 200;
  const isLive = season.pendingRaceId === race.id;
  const [at, setAt] = useState(() => (isLive && progress.raceId === race.id ? progress.at : 0));
  const [playing, setPlaying] = useState(true);
  const [speed, setSpeed] = useState(RACE_VIEW.speeds[0]);
  const reduced = useReducedMotion();
  const ended = at >= n;

  // 終わったレースの出馬表には戻れないので、出馬表の履歴をこの画面で置き換える。
  // 「次のレース」から来た場合も専用のURLへ移す。ゴール後に次の出馬表へ切り替わるのを防ぐ
  useEffect(() => { redirect(`race-${race.id}`); }, [race.id]);
  useEffect(() => { progress = { raceId: race.id, at }; }, [race.id, at]);

  useEffect(() => {
    if (!playing || ended) return;
    let last = performance.now(), id = requestAnimationFrame(function tick(now) {
      // 裏に回っていた間の分は進めない
      const dt = Math.min(Math.max(now - last, 0), 100) / 1000;
      last = now;
      setAt(a => Math.min(n, a + (dt * speed) / RACE_VIEW.secondsPerFurlong));
      id = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(id);
  }, [playing, ended, speed, n]);

  useEffect(() => { if (ended && isLive) reveal(); }, [ended, isLive, reveal]);

  const gaps = useMemo(() => gapsByPoint(result), [result]);
  const laps = useMemo(() => raceLaps(result), [result]);
  const sections = useMemo(() => furlongs(race), [race]);

  /** 最後に通過した地点 */
  const point = Math.floor(at);
  const part = reduced ? 0 : at - point;
  const now = sections[Math.min(point, n - 1)];
  const leaders = useMemo(() => {
    if (point === 0) return [];
    return result.runs.slice().sort((a, b) => a.cum[point - 1] - b.cum[point - 1]).slice(0, RACE_VIEW.leaders);
  }, [result, point]);
  const row = (RACE_VIEW.rowHeights.find(([max]) => race.size <= max) ?? RACE_VIEW.rowHeights.at(-1)!)[1];
  const bets = season.bets.filter(b => b.raceId === race.id);

  /** 戻る操作で描写の画面に戻らないように、結果で置き換える。結果画面から見直しているときは、そこへ戻る */
  const showResult = () => (from === `result-${race.id}` ? goBack() : redirect(`result-${race.id}`));
  const skip = () => {
    setPlaying(false);
    reveal();
    showResult();
  };

  return (
    <main className="race">
      <div className="race-title">
        <KindTag race={race} /><h1>{race.name}</h1><span className="muted">{raceSpec(race)}</span>
      </div>
      <CourseStrip race={race} current={ended ? undefined : point} />

      <div className="race-now" aria-live="off">
        <span className="race-left">{ended ? 'ゴール' : <>残り<b>{(n - point) * 200}</b>m</>}</span>
        <span className="race-section">
          {ended ? '' : point === 0 ? 'スタート' : now.corner && now.slope ? 'コーナー・坂' : now.corner ? 'コーナー' : now.slope ? '坂' : '直線'}
        </span>
        <span>直前のラップ <b>{point > 0 ? formatSec(laps[point - 1]) : '−'}</b></span>
      </div>

      <div className="field" style={{ '--marker': `${row - RACE_VIEW.markerGap}px`, '--row': `${row}px`, height: row * race.size } as React.CSSProperties}>
        <div className="field-inner">
          <div className="gap-line" style={{ right: `${gapToShare(RACE_VIEW.linearGap) * 100}%` }} />
          {result.runs.map((r, i) => {
            const from = gaps[Math.min(point, n)][i], to = gaps[Math.min(point + 1, n)][i];
            const share = gapToShare((from + (to - from) * part) / 10);
            return (
              <span key={r.gate} className={`marker gate gate-${gateColor(race.size, r.gate)}`}
                style={{ top: (r.gate - 0.5) * row, right: `${share * 100}%` }}>{r.gate}</span>
            );
          })}
        </div>
      </div>
      <p className="muted small">右ほど前。点線は{RACE_VIEW.linearGap}秒差。上下の位置は順位に関係しません</p>

      <div className="race-controls">
        {ended ? <button type="button" className="btn primary" onClick={showResult}>結果を見る</button> : (
          <>
            <button type="button" className="btn" onClick={() => setPlaying(p => !p)}>{playing ? '一時停止' : '再生'}</button>
            <button type="button" className="btn" aria-label={`速さ ${speed}倍(押すと切り替え)`}
              onClick={() => setSpeed(s => RACE_VIEW.speeds[(RACE_VIEW.speeds.indexOf(s) + 1) % RACE_VIEW.speeds.length])}>{speed}倍速</button>
            <button type="button" className="btn" onClick={skip}>結果へ</button>
          </>
        )}
      </div>

      <ol className="leaders" aria-label={`上位${RACE_VIEW.leaders}頭`}>
        {leaders.map((r, i) => (
          <li key={r.gate}><span className="muted">{i + 1}</span><GateBadge size={race.size} gate={r.gate} />{horse(r.horseId).name}</li>
        ))}
      </ol>
      {bets.length > 0 && (
        <p className="small my-bets">買い目: {bets.slice(0, FOLD_LINES).map((b, i) => <span key={i}>{BET_RULES[b.type].label} {b.gates.join('−')}</span>)}{bets.length > FOLD_LINES && `ほか${bets.length - FOLD_LINES}点`}</p>
      )}
    </main>
  );
}
