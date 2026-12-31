export type GateColor = 'white' | 'black' | 'red' | 'blue' | 'yellow' | 'green' | 'orange' | 'pink';

const ORDER: GateColor[] = ['white', 'black', 'red', 'blue', 'yellow', 'green', 'orange', 'pink'];

/** 頭数ごとに、白から順に何頭ずつ割り当てるか */
export const GATE_COLOR_COUNTS: Record<number, number[]> = {
  18: [2, 2, 2, 2, 2, 2, 3, 3],
  12: [1, 1, 1, 1, 2, 2, 2, 2],
  6: [1, 1, 1, 1, 1, 1],
  5: [1, 1, 1, 1, 1],
};

export function gateColor(size: number, gate: number): GateColor {
  // 表にない頭数は、それ以上で最も近い頭数の定義を使う
  const key = GATE_COLOR_COUNTS[size] ? size
    : Math.min(...Object.keys(GATE_COLOR_COUNTS).map(Number).filter(n => n >= size));
  let rest = gate;
  const i = (GATE_COLOR_COUNTS[key] ?? []).findIndex(c => (rest -= c) <= 0);
  if (i < 0) throw new Error(`馬番の色が未定義です: ${size}頭立て ${gate}番`);
  return ORDER[i];
}

export const MARKS = ['', '◎', '○', '▲', '△'] as const;
export type Mark = (typeof MARKS)[number];
export const MEMO_MAX = 40;

/** 通過順を記録する地点(ゴールから何ハロン手前か) */
export const PASSING_POINTS = [8, 6, 4, 3, 2];

/** 出馬表に出す直近の戦績の数 */
export const RECENT_RUNS = 3;

/** 出馬表の基準ラップは、この能力値の馬を目安にする */
export const REFERENCE_STAT = 10;
