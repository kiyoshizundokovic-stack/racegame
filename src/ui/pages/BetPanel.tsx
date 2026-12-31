import { useState, type ReactNode } from 'react';
import { BET_CFG, BET_RULES } from '../../config/betting';
import { FOLD_LINES } from '../../config/ui';
import { box, combine, oddsOf, payoutOf, totalAmount, validateBets, type BetLine } from '../../engine/betting';
import { oddsFromProb } from '../../engine/odds';
import type { RaceCard } from '../../engine/season';
import { BET_TYPES } from '../../engine/types';
import { GateBadge, yen } from '../parts';
import { useGame, type BetInput, type BetMethod } from '../store';

const METHODS: [BetMethod, string][] = [['single', '通常'], ['box', 'ボックス'], ['formation', 'フォーメーション']];
const STEPS = [100, 500, 1000, 5000, 10000];

const columnNames = (type: BetLine['type']) =>
  Array.from({ length: BET_RULES[type].horses }, (_, i) => `${i + 1}${BET_RULES[type].ordered ? '着' : '頭目'}`);

/** 入力内容から買い目の組み合わせを作る */
function combosOf({ type, method, picks, columns }: BetInput): number[][] {
  const { horses } = BET_RULES[type];
  if (horses === 1) return combine(type, [picks]);
  if (method === 'formation') return combine(type, columns.slice(0, horses));
  if (method === 'box') return box(type, picks);
  return combine(type, picks.slice(0, horses).map(g => [g]));
}

const lineKey = (l: Pick<BetLine, 'type' | 'gates'>) => `${l.type}:${l.gates.join('-')}`;

export function BetGates({ size, line }: { size: number; line: Pick<BetLine, 'type' | 'gates'> }) {
  const sep = BET_RULES[line.type].ordered ? '→' : '−';
  return <span className="bet-gates">{line.gates.map((g, i) => <span key={g}>{i > 0 && sep}<GateBadge size={size} gate={g} /></span>)}</span>;
}

/** 数が多いときは折りたたみ、開いたときにだけ中身を描く */
export function Fold({ count, label, children }: { count: number; label: string; children: () => ReactNode }) {
  const [open, setOpen] = useState(false);
  if (count <= FOLD_LINES) return children();
  return (
    <details className="fold" onToggle={e => setOpen(e.currentTarget.open)}>
      <summary>{label}</summary>
      {open && children()}
    </details>
  );
}

function Picks({ card, label, selected, onToggle, odds, tag }: {
  card: RaceCard; label: string; selected: number[]; onToggle: (gate: number) => void;
  odds?: (gate: number) => number; tag?: (gate: number) => string;
}) {
  const { horse, mark } = useGame();
  return (
    <div className="picks" role="group" aria-label={label}>
      {card.entries.map(e => {
        const on = selected.includes(e.gate), m = mark(e.horseId);
        return (
          <button key={e.gate} type="button" aria-pressed={on} className={m === '消' ? 'erased' : undefined}
            aria-label={`${e.gate}番 ${horse(e.horseId).name}${m && ` ${m}`}`} onClick={() => onToggle(e.gate)}>
            <span className="picks-top"><GateBadge size={card.entries.length} gate={e.gate} />{m && <span>{m}</span>}</span>
            {on && tag ? <small><b>{tag(e.gate)}</b></small> : odds && <small>{odds(e.gate).toFixed(1)}</small>}
          </button>
        );
      })}
    </div>
  );
}

export function BetPanel({ card }: { card: RaceCard }) {
  const { balance, slip, setSlip, input, setInput } = useGame();
  const size = card.entries.length, table = oddsFromProb(card.prob!);
  const { type, method } = input, rule = BET_RULES[type];
  const spent = totalAmount(slip), rest = balance - spent;

  if (balance < BET_CFG.unit) return <p>残高が{BET_CFG.unit}円未満のため、馬券は買えません。レースは最後まで観戦できます。</p>;

  const amount = Number(input.amount || 0);
  const lines: BetLine[] = combosOf(input).map(gates => ({ type, gates, amount }));
  const total = totalAmount(lines);
  const problem = lines.length === 0 ? '馬を選んでください' : validateBets(lines, size, rest);

  const flip = (list: number[], g: number) => (list.includes(g) ? list.filter(x => x !== g) : [...list, g]);
  const single = rule.horses > 1 && method === 'single';
  const togglePick = (g: number) => {
    const current = single ? input.picks.slice(0, rule.horses) : input.picks;
    // 通常で頭数を超えて選んだら、最後に選んだ馬を入れ替える
    const full = single && current.length === rule.horses && !current.includes(g);
    setInput({ picks: full ? [...current.slice(0, -1), g] : flip(current, g) });
  };
  const toggleColumn = (i: number, g: number) => setInput({ columns: input.columns.map((c, k) => (k === i ? flip(c, g) : c)) });

  const add = () => {
    const merged = new Map(slip.map(l => [lineKey(l), l]));
    for (const l of lines) {
      const same = merged.get(lineKey(l));
      merged.set(lineKey(l), same ? { ...l, amount: same.amount + l.amount } : l);
    }
    setSlip([...merged.values()]);
    setInput({ picks: [], columns: [[], [], []] });
  };

  return (
    <div className="bet-panel">
      <div className="types" role="group" aria-label="券種">
        {BET_TYPES.map(t => (
          <button key={t} type="button" aria-pressed={type === t} onClick={() => setInput({ type: t })}>{BET_RULES[t].label}</button>
        ))}
      </div>
      {rule.horses > 1 && (
        <div className="segmented" role="group" aria-label="買い方">
          {METHODS.map(([m, label]) => (
            <button key={m} type="button" aria-pressed={method === m} onClick={() => setInput({ method: m })}>{label}</button>
          ))}
        </div>
      )}

      {rule.horses > 1 && method === 'formation' ? columnNames(type).map((name, i) => (
        <div key={name} className="column">
          <p className="column-name">{name}</p>
          <Picks card={card} label={name} selected={input.columns[i]} onToggle={g => toggleColumn(i, g)} />
        </div>
      )) : (
        <>
          <p className="muted small">
            {rule.horses === 1 ? '複数の馬をまとめて選べます。'
              : method === 'box' ? `${rule.horses}頭以上選ぶと、すべての組み合わせを買います。`
                : rule.ordered ? `${columnNames(type).join('、')}の順に選んでください。` : `${rule.horses}頭選んでください。`}
          </p>
          <Picks card={card} label="馬番" selected={single ? input.picks.slice(0, rule.horses) : input.picks} onToggle={togglePick}
            odds={rule.horses === 1 ? g => oddsOf(table, type, [g]) : undefined}
            tag={single && rule.ordered ? g => columnNames(type)[input.picks.indexOf(g)] : undefined} />
        </>
      )}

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
        <>
          <p className="total"><b>{lines.length.toLocaleString()}</b>点 × {yen(amount)} ＝ <b>{yen(total)}</b></p>
          <Fold key={`${type}${method}`} count={lines.length} label="組み合わせとオッズを見る">{() => (
            <ul className="preview">
              {lines.map(l => {
                const o = oddsOf(table, type, l.gates);
                return <li key={lineKey(l)}><BetGates size={size} line={l} /> <b>{o.toFixed(1)}倍</b>{amount > 0 && amount % BET_CFG.unit === 0 && <span className="muted">的中で{yen(payoutOf(amount, o))}</span>}</li>;
              })}
            </ul>
          )}</Fold>
        </>
      )}
      <button type="button" className="btn add" disabled={problem !== null} onClick={add}>
        {problem ?? `${lines.length.toLocaleString()}点 ${yen(total)}を買い目に追加`}
      </button>

      <h2 id="slip">買い目</h2>
      {slip.length === 0 ? <p className="muted">まだありません。買わずに進めることもできます。</p> : (
        <>
          <div className="slip-total">
            <span><b>{slip.length.toLocaleString()}</b>点 合計<b>{yen(spent)}</b></span>
            <button type="button" className="link" onClick={() => setSlip([])}>すべて取り消す</button>
          </div>
          <Fold count={slip.length} label="買い目を1点ずつ見る・取り消す">{() => (
            <ul className="slip">
              {slip.map(l => (
                <li key={lineKey(l)}>
                  <span className="slip-type">{BET_RULES[l.type].label}</span>
                  <BetGates size={size} line={l} />
                  <span className="muted">{oddsOf(table, l.type, l.gates).toFixed(1)}倍</span>
                  <span className="slip-amount">{yen(l.amount)}</span>
                  <button type="button" aria-label={`${BET_RULES[l.type].label} ${l.gates.join('−')} を取り消す`} onClick={() => setSlip(slip.filter(x => x !== l))}>✕</button>
                </li>
              ))}
            </ul>
          )}</Fold>
        </>
      )}
    </div>
  );
}
