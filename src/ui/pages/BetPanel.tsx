import { BET_CFG, BET_RULES } from '../../config/betting';
import { oddsOf, payoutOf, totalAmount, validateBets, type Bet, type BetLine } from '../../engine/betting';
import { oddsFromProb } from '../../engine/odds';
import type { BetType } from '../../engine/types';
import type { RaceCard } from '../../engine/season';
import { GateBadge, yen } from '../parts';
import { useGame } from '../store';

const TYPES: BetType[] = ['win', 'place', 'quinella'];
const STEPS = [100, 500, 1000, 5000, 10000];

/** 馬番の選び方から買い目を作る。馬連は、選んだ馬の全組み合わせ */
function combinations(type: BetType, gates: number[]): number[][] {
  const g = gates.slice().sort((a, b) => a - b);
  return type === 'quinella' ? g.flatMap((a, i) => g.slice(i + 1).map(b => [a, b])) : g.map(a => [a]);
}

const sameLine = (a: BetLine, b: BetLine) => a.type === b.type && a.gates.join() === b.gates.join();

export function BetGates({ size, line }: { size: number; line: Pick<Bet, 'gates'> }) {
  return <span className="bet-gates">{line.gates.map((g, i) => <span key={g}>{i > 0 && '−'}<GateBadge size={size} gate={g} /></span>)}</span>;
}

export function BetPanel({ card }: { card: RaceCard }) {
  const { balance, slip, setSlip, input, setInput, horse } = useGame();
  const size = card.entries.length, odds = oddsFromProb(card.prob!);
  const rest = balance - totalAmount(slip);

  if (balance < BET_CFG.unit) return <p>残高が{BET_CFG.unit}円未満のため、馬券は買えません。レースは最後まで観戦できます。</p>;

  const amount = /^\d+$/.test(input.amount) ? Number(input.amount) : 0;
  const lines: BetLine[] = combinations(input.type, input.gates).map(gates => ({ type: input.type, gates, amount }));
  const need = input.type === 'quinella' ? 2 : 1;
  const problem = input.gates.length < need
    ? `馬番を${need}頭${need > 1 ? '以上' : ''}選んでください`
    : validateBets(lines, size, rest);

  const toggle = (g: number) =>
    setInput({ gates: input.gates.includes(g) ? input.gates.filter(x => x !== g) : [...input.gates, g] });
  const add = () => {
    const next = slip.map(l => ({ ...l }));
    for (const l of lines) {
      const same = next.find(x => sameLine(x, l));
      if (same) same.amount += l.amount; else next.push(l);
    }
    setSlip(next);
    setInput({ gates: [] });
  };

  return (
    <div className="bet-panel">
      <div className="segmented" role="group" aria-label="券種">
        {TYPES.map(t => (
          <button key={t} type="button" aria-pressed={input.type === t} onClick={() => setInput({ type: t })}>{BET_RULES[t].label}</button>
        ))}
      </div>

      <div className="picks" role="group" aria-label="馬番">
        {card.entries.map(e => (
          <button key={e.gate} type="button" aria-pressed={input.gates.includes(e.gate)} aria-label={`${e.gate}番 ${horse(e.horseId).name}`} onClick={() => toggle(e.gate)}>
            <GateBadge size={size} gate={e.gate} />
            {input.type !== 'quinella' && <small>{oddsOf(odds, input.type, [e.gate]).toFixed(1)}</small>}
          </button>
        ))}
      </div>
      {input.type === 'quinella' && <p className="muted small">3頭以上選ぶと、すべての組み合わせを買います。</p>}

      <label className="amount">
        <span>1点の金額</span>
        <input inputMode="numeric" value={input.amount} onChange={e => setInput({ amount: e.target.value.replace(/[^0-9]/g, '').slice(0, 9) })} />
        <span>円</span>
      </label>
      <div className="steps">
        {STEPS.map(s => <button key={s} type="button" onClick={() => setInput({ amount: String(amount + s) })}>+{s.toLocaleString()}</button>)}
        <button type="button" onClick={() => setInput({ amount: '' })}>クリア</button>
      </div>

      {lines.length > 0 && (
        <ul className="preview">
          {lines.slice(0, 15).map(l => {
            const o = oddsOf(odds, l.type, l.gates);
            return <li key={l.gates.join()}><BetGates size={size} line={l} /> <b>{o.toFixed(1)}倍</b> {amount > 0 && amount % BET_CFG.unit === 0 && <span className="muted">的中で {yen(payoutOf(amount, o))}</span>}</li>;
          })}
          {lines.length > 15 && <li className="muted">ほか{lines.length - 15}点</li>}
        </ul>
      )}
      <button type="button" className="btn add" disabled={problem !== null} onClick={add}>
        {problem ?? `${lines.length}点 ${yen(totalAmount(lines))}を買い目に追加`}
      </button>

      <h2 id="slip">買い目</h2>
      {slip.length === 0 ? <p className="muted">まだありません。買わずに進めることもできます。</p> : (
        <ul className="slip">
          {slip.map(l => (
            <li key={`${l.type}${l.gates.join()}`}>
              <span className="slip-type">{BET_RULES[l.type].label}</span>
              <BetGates size={size} line={l} />
              <span className="muted">{oddsOf(odds, l.type, l.gates).toFixed(1)}倍</span>
              <span className="slip-amount">{yen(l.amount)}</span>
              <button type="button" aria-label={`${BET_RULES[l.type].label} ${l.gates.join('−')} を取り消す`} onClick={() => setSlip(slip.filter(x => x !== l))}>✕</button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
