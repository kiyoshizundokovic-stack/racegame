import { useEffect, useRef, type ReactNode } from 'react';
import { BETTABLE, CALENDAR, KIND_LABEL, type Race } from '../config/season';
import { gateColor, MARKS, MEMO_MAX, type Mark } from '../config/ui';
import { furlongs } from '../engine/present';
import type { RaceResult, Run } from '../engine/season';
import type { StatKey } from '../engine/types';
import { goBack, parsePath } from './router';
import { useGame } from './store';

export const yen = (n: number) => `${n.toLocaleString('ja-JP')}円`;
export const signedYen = (n: number) => `${n > 0 ? '+' : n < 0 ? '−' : ''}${yen(Math.abs(n))}`;

export function GateBadge({ size, gate }: { size: number; gate: number }) {
  return <span className={`gate gate-${gateColor(size, gate)}`}>{gate}</span>;
}

export const HorseLink = ({ id }: { id: number }) => {
  const { horse } = useGame();
  return <a className="horse-link" href={`#horse-${id}`}>{horse(id).name}</a>;
};

export const KindTag = ({ race }: { race: Race }) => <span className={`kind kind-${race.kind}`}>{KIND_LABEL[race.kind]}</span>;

export const raceSpec = (race: Race) => `${race.course} ${race.distance}m`;

/** ハロンごとの坂とコーナーの帯。current は現在走っているハロンの添字 */
export function CourseStrip({ race, showBase, current }: { race: Race; showBase?: boolean; current?: number }) {
  return (
    <ol className="strip" aria-label="スタートからゴールまでの坂とコーナー">
      {furlongs(race).map((f, i) => (
        <li key={f.left} className={i === current ? 'now' : undefined} aria-current={i === current || undefined}>
          <span className="strip-no">{f.left}</span>
          <SectionMarks corner={f.corner} slope={f.slope} />
          {showBase && <span className="strip-base">{f.base === null ? '−' : f.base.toFixed(2)}</span>}
        </li>
      ))}
    </ol>
  );
}

export const SectionMarks = ({ corner, slope }: { corner: boolean; slope: boolean }) => (
  <span className="sections">
    {corner && <span className="sec sec-corner">角</span>}
    {slope && <span className="sec sec-slope">坂</span>}
  </span>
);

/** 印は今の出馬表の馬にだけ付けられる */
export function MarkSelect({ id }: { id: number }) {
  const { mark, setMark, horse } = useGame();
  return (
    <select className="mark" value={mark(id)} aria-label={`${horse(id).name}の印`} onChange={e => setMark(id, e.target.value as Mark)}>
      {MARKS.map(m => <option key={m} value={m}>{m || '−'}</option>)}
    </select>
  );
}

export function MemoInput({ id }: { id: number }) {
  const { memo, setMemo, horse } = useGame();
  return (
    <input className="memo" value={memo(id)} maxLength={MEMO_MAX} placeholder="メモ"
      aria-label={`${horse(id).name}のメモ`} onChange={e => setMemo(id, e.target.value)} />
  );
}

/** 1つ前の画面へ戻る。ブラウザの「戻る」と同じ動き */
export function BackLink({ from, fallback }: { from: string | null; fallback: 'horses' | 'calendar' }) {
  const { horse, finished } = useGame();
  const { page, arg } = parsePath(from ?? fallback);
  const names: Record<string, string> = {
    calendar: 'カレンダー', horses: '馬の一覧', next: finished ? 'シーズン総括' : '出馬表', summary: 'シーズン総括', result: 'レース結果', race: 'レース',
    horse: page === 'horse' ? horse(Number(arg))?.name : '',
  };
  return (
    <a className="back" href={`#${from ?? fallback}`} onClick={e => { if (from !== null) { e.preventDefault(); goBack(); } }}>
      ← {names[page] ?? '前の画面'}に戻る
    </a>
  );
}

export function SkipPrelims() {
  const { season, results, skipPrelims } = useGame();
  const left = CALENDAR.slice(results.length).filter(r => !BETTABLE[r.kind]).length;
  if (left === 0 || season.pendingRaceId) return null;
  return <button type="button" className="btn" onClick={skipPrelims}>新馬戦・未勝利戦をまとめてスキップ</button>;
}

export interface HorseRun { result: RaceResult; run: Run }

/** ある馬の戦績。古い順 */
export const runsOf = (results: readonly RaceResult[], id: number): HorseRun[] =>
  results.flatMap(result => {
    const run = result.runs.find(r => r.horseId === id);
    return run ? [{ result, run }] : [];
  });

export const recordLabel = (runs: readonly HorseRun[]) => `${runs.length}戦${runs.filter(r => r.run.finish === 1).length}勝`;

export function Dialog({ title, children, ok, onOk, onClose, danger }: {
  title: string; children: ReactNode; ok: string; onOk: () => void; onClose: () => void; danger?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { if (!ref.current!.open) ref.current!.showModal(); }, []);
  return (
    <dialog ref={ref} onClose={onClose} aria-label={title}>
      <h2>{title}</h2>
      {children}
      <div className="dialog-actions">
        <button type="button" className="btn" onClick={() => ref.current!.close()}>やめる</button>
        <button type="button" className={`btn ${danger ? 'danger' : 'primary'}`} onClick={() => { ref.current!.close(); onOk(); }}>{ok}</button>
      </div>
    </dialog>
  );
}

export const STAT_LABEL: Record<StatKey, string> = {
  speed: 'スピード', stamina: 'スタミナ', power: 'パワー', cornering: 'コーナリング', start: 'スタート',
  cruise: '追走力', control: '操縦性', burst: '瞬発力', sustain: '持続力', endurance: '持久力',
};
