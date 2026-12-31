import { recordLabel, runsOf } from '../parts';
import { useGame, type HorseSort } from '../store';

const SORTS: [HorseSort, string][] = [['points', 'ポイント順'], ['wins', '勝利数順'], ['name', '馬名順']];

export function Horses() {
  const { season, results, points, sort, setSort, note } = useGame();
  const rows = season.horses.map(h => {
    const runs = runsOf(results, h.id);
    return { ...h, runs, points: points.get(h.id)!, wins: runs.filter(r => r.run.finish === 1).length };
  });
  const byName = (a: { name: string }, b: { name: string }) => a.name.localeCompare(b.name, 'ja');
  rows.sort((a, b) =>
    sort === 'name' ? byName(a, b)
      : sort === 'wins' ? b.wins - a.wins || b.points - a.points || byName(a, b)
        : b.points - a.points || b.wins - a.wins || byName(a, b));
  return (
    <main>
      <h1>馬の一覧</h1>
      <div className="segmented" role="group" aria-label="並べ替え">
        {SORTS.map(([k, label]) => (
          <button key={k} type="button" aria-pressed={sort === k} onClick={() => setSort(k)}>{label}</button>
        ))}
      </div>
      <ul className="horses">
        {rows.map(h => (
          <li key={h.id}>
            <a href={`#/horse/${h.id}`}>
              <span className="horses-mark">{note(h.id).mark}</span>
              <span className="horses-name">{h.name}</span>
              <span className="horses-record">{recordLabel(h.runs)}</span>
              <span className="horses-points"><b>{h.points}</b>pt</span>
            </a>
          </li>
        ))}
      </ul>
    </main>
  );
}
