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

export const MARKS = ['', '◎', '○', '▲', '△', '☆', '消'] as const;
export type Mark = (typeof MARKS)[number];
export const MEMO_MAX = 40;

/** 通過順を記録する地点(ゴールから何ハロン手前か) */
export const PASSING_POINTS = [8, 6, 4, 3, 2];

/** 出馬表に出す直近の戦績の数 */
export const RECENT_RUNS = 3;

/** 出馬表の基準ラップは、この能力値の馬を目安にする */
export const REFERENCE_STAT = 10;

/** レース描写 */
export const RACE_VIEW = {
  secondsPerFurlong: 1,
  speeds: [1, 2, 4],
  /** この差(秒)までは等間隔で表す */
  linearGap: 1.5,
  /** linearGap の位置(表示領域の高さに対する割合) */
  linearShare: 0.62,
  /** linearGap を超えた差の縮め方。大きいほどゆるやか */
  tailScale: 4,
  /** マーカーの直径(px)。頭数がこの値以下のとき */
  markerSizes: [[6, 28], [12, 24], [18, 18]] as [maxSize: number, px: number][],
  leaders: 5,
};

/** 短評の条件 */
export const COMMENT_CFG = {
  max: 2,
  /** 残りこのハロン以内の不利は「直線で詰まる」、それより前は「コーナーで包まれる」 */
  straightLeft: 2,
  cornerLeft: 4,
  pulled: 0.5,
  fastestButFinish: 4,
  fadeLeft: 3,
  fadeRank: 3,
};

/** 着差の表記。table は「馬身がこの値未満なら、この表記」。それ以上は整数の馬身で表す */
export const MARGIN_CFG = {
  secondsPerLength: 0.17,
  table: [
    [0.1, 'ハナ'], [0.2, 'アタマ'], [0.4, 'クビ'], [0.625, '1/2'], [0.875, '3/4'], [1.125, '1'], [1.375, '1 1/4'],
    [1.625, '1 1/2'], [1.875, '1 3/4'], [2.25, '2'], [2.75, '2 1/2'], [3.25, '3'], [3.75, '3 1/2'], [4.5, '4'],
  ] as [number, string][],
  /** これ以上は「大差」 */
  far: 10.5,
};

/** 買い目がこの数を超えたら、一覧を折りたたむ */
export const FOLD_LINES = 10;
