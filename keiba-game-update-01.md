# 競馬予想ゲーム 変更指示書 01

## 0. 進め方

- `keiba-game-spec.md`（初版）に対する変更である。食い違う箇所は、この文書を優先する。
- 着手前に現在の実装を確認し、下の順で段階ごとに実装、動作確認、コミットを行う。
  1. 計算部分（1章、2章、7章のコード）とテスト
  2. 馬券（3章）
  3. 画面（4章、5章）
  4. 保存データ（6章）
- 完了後、`keiba-game-spec.md` の該当箇所も新しい仕様に書き換え、食い違いを残さない。
- ここに書かれていない既存の機能は変えない。

## 1. コースとカレンダー

### 1.1 コース（旧A〜Dは廃止）

番号は、ゴールから遡って何ハロン目かを表す。レースでは、ゴール側から距離の分だけ切り出して使う。ゴール側の2ハロンにはコーナーを置かない。

| 競馬場 | コーナー | 坂 | 特徴 |
|---|---|---|---|
| East | 4・5・9・10・14・15 | 2 | 直線が長く、終盤に坂 |
| West | 3・4・8・9・13・14 | なし | 平坦 |
| South | 3・4・6・7・10・11・13・14 | 1 | コーナーが多く、ゴール前に坂 |
| North | 4・5・11・12 | 7・8 | 大回りで、道中に長い坂 |
| Center | 3・4・8・9・13・14 | 4・14 | コーナーの途中に坂 |

スタート直後の1ハロンにコーナーと坂を適用しない点は、初版と同じ。

### 1.2 新馬戦と未勝利戦

| 距離 | 新馬戦 | 未勝利戦 |
|---|---|---|
| 1000m | West | − |
| 1200m | North | South |
| 1400m | South | Center |
| 1600m | Center | West |
| 1800m | East | Center |
| 2000m | North | East |

### 1.3 トライアルとG1

2000mのG1のトライアルは、1600m、1800m、2000mに変更する。

| 順 | G1 | トライアル1 | トライアル2 | トライアル3 |
|---|---|---|---|---|
| 1 | 1600m East | 1400m West | 1600m East | 1800m North |
| 2 | 2000m South | 1600m Center | 1800m East | 2000m South |
| 3 | 2400m North | 2000m West | 2200m Center | 2400m North |
| 4 | 1200m West | 1000m South | 1200m West | 1400m East |
| 5 | 3000m Center | 2200m South | 2400m North | 2600m Center |

31レースの内訳は、Centerが7、他の4場が各6。G1は各場1つ、トライアルは各場3つ。

## 2. レース計算

- **スパート後の減速**: スパート開始から3ハロン目以降は、減速量を1.4倍にする（残り3ハロンでスパートした場合の、最後の1ハロンにあたる）。3000mで残り4ハロンからスパートした場合は、3ハロン目と4ハロン目に適用する。持続力20の馬は、これまでどおり減速しない。
- **先頭の負担**: 前のハロン終了時点で先頭の馬は、そのハロンのスタミナ消費を1.1倍にする。2ハロン目からゴールまで適用する。

## 3. 馬券

### 3.1 券種

| 券種 | 的中条件 |
|---|---|
| 単勝 | 1着 |
| 複勝 | 3着以内 |
| 馬連 | 1着と2着の組み合わせ（順不同） |
| 馬単 | 1着と2着を着順どおり |
| ワイド | 3着以内に入る2頭の組み合わせ（順不同） |
| 3連複 | 1着から3着の3頭の組み合わせ（順不同） |
| 3連単 | 1着から3着を着順どおり |

### 3.2 買い方

- **通常**: 組み合わせを1点ずつ選ぶ。
- **ボックス**: 選んだ馬の全組み合わせ。馬単と3連単は、全着順を含む。
- **フォーメーション**: 列ごとに複数の馬を選ぶ。
  - 馬単: 1着、2着
  - 3連単: 1着、2着、3着
  - 馬連、ワイド: 1頭目、2頭目
  - 3連複: 1頭目、2頭目、3頭目
- 単勝と複勝は、複数の馬をまとめて選べるようにする。
- 同じ馬を2回含む組み合わせは除く。順不同の券種では、同じ組み合わせを1点にまとめる。
- 購入前に、点数、1点あたりの金額、合計金額、各組み合わせのオッズを表示する。点数が多いときは折りたたむ。
- 金額は1点100円単位で、全点に同額を入れる。合計が残高を超える場合は購入できない。
- 購入前の買い目を一覧で確認し、個別に削除できるようにする。

例: 3連複で1頭目「1」、2頭目「2・3」、3頭目「2・3・4」なら、1-2-3、1-2-4、1-3-4の3点になる。

### 3.3 オッズ計算の変更

従来の式のまま券種を増やすと、中穴の3連複を機械的に買うだけで回収率が200%を超えた。そのため、次のように変更する。

- 強さ ＝（評価点＋2）の **1.85乗** × 調教補正（従来は2乗）
- 2着の確率には勝率を **0.75乗**、3着の確率には勝率を **0.6乗** した値を使う（従来は1乗）
- 払戻率は全券種80%、下限は1.1倍
- 上限は、単勝300、複勝100、馬連2000、馬単4000、ワイド500、3連複10000、3連単50000倍

`calcOdds` の戻り値の形が変わっているので、呼び出し側も直すこと。

## 4. レース描写

進行方向を縦から**横（右向き）**に変更する。

- **左右がタイム差**を表す。先頭の馬を右端に置き、差が大きい馬ほど左に置く。
- 累計タイムが同じ馬は、縦一列に並ぶ。
- **上下はレース内容と関係しない。** 縦位置は馬番ごとの固定の行とし、上から1番、2番…と並べる。
- 注記を「上下の位置は順位に関係しません」に変える。
- 差1.5秒までは等間隔、それより大きい差は縮めて画面内に収める点と、1.5秒の目安線は残す（線は縦線になる）。
- スマホ縦画面の横幅360pxで、18頭が縦スクロールなしに見える行の高さにする。
- 色、再生、倍速、スキップなどはこれまでどおり。

## 5. 画面

### 5.1 新馬戦と未勝利戦のスキップ

- 「新馬戦・未勝利戦をまとめてスキップ」ボタンを、カレンダーと次のレースの画面に置く。
- 押すと、残っている新馬戦と未勝利戦をすべて計算して保存し、最初のトライアルの前まで進む。途中のレースからでも使える。
- スキップしたレースの結果と戦績も、通常どおり見られる。

### 5.2 着差

- すべての画面で、着差は**1つ前の着順の馬との差**とする。
- 表記は次のとおり。1馬身は0.17秒とし、丸める前のタイム差から決める（7章の `marginLabel`）。
  - ハナ、アタマ、クビ、1/2、3/4、1、1 1/4、1 1/2、1 3/4、2、2 1/2、3、3 1/2、4、5〜10、大差
- 着順表の1着は「−」とする。
- 馬の個別戦績で1着のときは、2着馬との差を「クビ差勝ち」のように表示する。
- 初版の「表示上の差が0なら同タイム」という規則は廃止する。レース描写中の差は、これまでどおり秒で示す。

### 5.3 印

- ◎○▲△に、**☆** と **消** を加える。
- 印は**レースごとにリセット**し、新しい出馬表では全馬が無印から始まる。メモは馬ごとに引き続き残す。
- 「消」を付けた馬の行は薄く表示する。馬券の選択は禁止しない。

### 5.4 出馬表の戦績表示

- 画面を移動せず、出馬表を**横にスクロールすると各馬の戦績が見られる**ようにする。
- 馬番、印、馬名の列は左に固定する。スマホでは固定列が画面幅の4割を超えないようにする。
- 右へ向かって、調教評価、人気、単勝・複勝オッズ、累計ポイント、前走、2走前、3走前…と全戦績を並べる。
- 1走分の枠には、レース名、競馬場と距離、着順／頭数、着差、タイム、上がり3F、通過順、調教評価、短評を小さくまとめる。
- 縦と横のスクロール位置は、他の画面から戻ったときに復元する。

### 5.5 画面の戻り方

- 過去のレース結果から馬の詳細を開いた場合、**「レース結果に戻る」で元のレース結果に戻れる**ようにする。
- 馬の一覧や出馬表から開いた場合も、それぞれ元の画面に戻る。
- 馬の詳細、レース結果、別の馬の詳細と続けて移動しても、1つずつ順に戻れること。
- ブラウザやスマホの「戻る」操作でも同じ動きにし、戻った先のスクロール位置を復元する。

## 6. 保存データ

- コースと計算式が変わるので、保存データの版番号を上げる。
- 旧版のデータを見つけたら、続きからは遊べないことを伝え、確認してから新しいシーズンを始める。確認前に消さない。

## 7. 参照実装（検証済み）

初版の10章のコードを、次のコードに置き換える。計算内容を変えずに移植し、本文と食い違う場合はこのコードを優先する。

```js
// 設定値はすべてここに集約する
export const CFG = {
  baseLap: { 1000: 11.5, 1200: 11.6, 1400: 11.75, 1600: 11.9, 1800: 12.0, 2000: 12.1, 2200: 12.2, 2400: 12.3, 2600: 12.35, 3000: 12.5 },
  courses: { // ゴールから数えたハロン番号
    East:   { corners: [4, 5, 9, 10, 14, 15], slopes: [2] },
    West:   { corners: [3, 4, 8, 9, 13, 14], slopes: [] },
    South:  { corners: [3, 4, 6, 7, 10, 11, 13, 14], slopes: [1] },
    North:  { corners: [4, 5, 11, 12], slopes: [7, 8] },
    Center: { corners: [3, 4, 8, 9, 13, 14], slopes: [4, 14] },
  },
  start: { base: 13.0, perPoint: 0.035, sd: 0.1, lateProb: 0.04, lateMin: 0.3, lateMax: 0.6 },
  cruise: { base: 12.4, perPoint: 0.03, distFactor: 0.4, controlPerPoint: 0.025 },
  spurt: { limitBase: 11.7, limitPerPoint: 0.05, gainBase: 0.2, gainPerPoint: 0.09, fadeBase: 0.7, fadePerPoint: 0.035, lateFadeFactor: 1.4 },
  slope: { base: 1.0, perPoint: 0.05, costBase: 1.2, costPerPoint: 0.02 },
  corner: { base: 0.7, perPoint: 0.035, costBase: 1.1, costPerPoint: 0.01, outerPerGate: 0.01 },
  stamina: { base: 60, perPoint: 4.5, cost: 10, refLap: 12, k: 0.8, startLap: 12.3, overPacePenalty: 30, emptyBase: 13.4, emptyPerPoint: 0.04, leaderFactor: 1.1 },
  trouble: { fromLeft: 4, gap: 0.2, minAhead: 2, prob: 0.08, min: 0.1, max: 0.3 },
  noise: { lap: 0.08, hiddenDay: 0.04 },
  training: { offsets: { A: -0.12, B: -0.06, C: 0, D: 0.06, E: 0.12 }, weights: { A: 10, B: 20, C: 40, D: 20, E: 10 } },
};

export function generateStats(rng) {
  const keys = ['speed', 'stamina', 'power', 'cornering', 'start', 'cruise', 'control', 'burst', 'sustain', 'endurance'];
  for (;;) {
    const s = Object.fromEntries(keys.map(k => [k, 1 + Math.floor(rng() * 20)]));
    const total = keys.reduce((a, k) => a + s[k], 0);
    if (s.burst + s.sustain <= 30 && s.stamina + s.cruise <= 30 && s.speed + s.cornering <= 30 &&
        s.speed + s.cruise <= 30 && total >= 100) return s;
  }
}

const gauss = rng => Math.sqrt(-2 * Math.log(1 - rng())) * Math.cos(2 * Math.PI * rng());

// entries: [{ stats, gate(1始まりの馬番), training('A'〜'E') }]
export function simulateRace(entries, distance, courseId, rng) {
  const C = CFG, n = distance / 200, course = C.courses[courseId], base = C.baseLap[distance];
  // スタートの1ハロンにはコーナーと坂を適用しない
  const firstCorner = Math.max(...course.corners.filter(x => x <= n - 1));
  const st = entries.map(e => ({
    e, s: e.stats, total: 0, laps: [], cum: [], events: [],
    tank: C.stamina.base + C.stamina.perPoint * e.stats.stamina, emptyAt: null, flat: 0, pulled: 0,
    spurtAt: (distance === 3000 ? 3 : 2) + (rng() < 0.5 ? 1 : 0),
    day: C.training.offsets[e.training] + gauss(rng) * C.noise.hiddenDay,
  }));
  for (let i = 0; i < n; i++) {
    const left = n - i;                       // このハロンの番号(ゴールから数える)
    const before = st.map(h => h.total);      // 前ハロン終了時の累計
    const lead = Math.min(...before);
    st.forEach((h, idx) => {
      const s = h.s;
      let lap, over = 0;
      if (i === 0) {
        lap = C.start.base - C.start.perPoint * s.start;
      } else if (left > h.spurtAt) {          // 道中
        const own = C.cruise.base - C.cruise.perPoint * s.cruise - (12.5 - base) * C.cruise.distFactor;
        lap = own >= base ? own : base - Math.max(0, base - own - C.cruise.controlPerPoint * s.control);
        over = Math.max(0, base - lap);
        h.pulled += over; h.flat = lap;
      } else if (left === h.spurtAt) {        // スパート最初の1ハロン
        const limit = C.spurt.limitBase - C.spurt.limitPerPoint * s.speed;
        lap = h.flat = Math.max(limit, h.flat - (C.spurt.gainBase + C.spurt.gainPerPoint * s.burst));
      } else {                                // 以降は減速のみ
        const late = h.spurtAt - left >= 2 ? C.spurt.lateFadeFactor : 1; // スパート3ハロン目以降
        lap = h.flat = h.flat + (C.spurt.fadeBase - C.spurt.fadePerPoint * s.sustain) * late;
      }
      const empty = h.tank <= 0;
      if (empty) {
        if (h.emptyAt === null) h.emptyAt = left;
        lap = Math.max(lap, C.stamina.emptyBase - C.stamina.emptyPerPoint * s.endurance);
      }
      const isSlope = i > 0 && course.slopes.includes(left), isCorner = i > 0 && course.corners.includes(left);
      const costLap = i === 0 || empty ? C.stamina.startLap : lap;
      let cost = C.stamina.cost * Math.exp((C.stamina.refLap - costLap) * C.stamina.k) + C.stamina.overPacePenalty * over;
      if (isSlope) cost *= C.slope.costBase - C.slope.costPerPoint * s.power;
      if (isCorner) cost *= C.corner.costBase - C.corner.costPerPoint * s.cornering;
      if (i > 0 && before[idx] === lead) cost *= C.stamina.leaderFactor; // 前ハロン終了時に先頭
      h.tank -= cost;
      // ここから先はタイムだけに加算し、次ハロンの基礎ラップ(flat)には影響させない
      if (isSlope) lap += C.slope.base - C.slope.perPoint * s.power;
      if (isCorner) lap += C.corner.base - C.corner.perPoint * s.cornering;
      if (left === firstCorner) lap += C.corner.outerPerGate * (h.e.gate - 1);
      if (i === 0) {
        lap += gauss(rng) * C.start.sd;
        if (rng() < C.start.lateProb) {
          lap += C.start.lateMin + rng() * (C.start.lateMax - C.start.lateMin);
          h.events.push({ type: 'late', left });
        }
      } else if (left <= C.trouble.fromLeft) { // 位置取りの不利
        const ahead = before.filter((t, j) => j !== idx && t <= before[idx] && before[idx] - t <= C.trouble.gap).length;
        if (ahead >= C.trouble.minAhead && rng() < C.trouble.prob) {
          lap += C.trouble.min + rng() * (C.trouble.max - C.trouble.min);
          h.events.push({ type: 'blocked', left });
        }
      }
      lap += h.day + gauss(rng) * C.noise.lap;
      h.laps.push(lap); h.total += lap; h.cum.push(h.total);
    });
  }
  return st.map(h => ({ gate: h.e.gate, time: h.total, laps: h.laps, cum: h.cum, events: h.events, emptyAt: h.emptyAt, pulled: h.pulled, spurtAt: h.spurtAt }))
    .sort((a, b) => a.time - b.time);
}

// history: [{ distance, points }]
export function winProbabilities(entries, distance) {
  const lv = { A: 2, B: 1, C: 0, D: -1, E: -2 };
  const v = entries.map(e => {
    const score = e.history.reduce((a, r) => a + r.points * Math.max(0, 1 - Math.abs(r.distance - distance) / 1000), 0);
    return (score + 2) ** ODDS.strengthPower * Math.exp(lv[e.training]);
  });
  const sum = v.reduce((a, b) => a + b, 0);
  return v.map(x => x / sum);
}

// 2着、3着の確率では、勝率を LAMBDA2、LAMBDA3 乗して強弱の差を縮める
export const ODDS = { payout: 0.8, min: 1.1, lambda2: 0.75, lambda3: 0.6, strengthPower: 1.85,
  max: { win: 300, place: 100, quinella: 2000, exacta: 4000, wide: 500, trio: 10000, trifecta: 50000 } };

// 添字は出馬表の並び(馬番−1)。順不同の券種のキーは小さい順、着順のある券種は着順の順
export function calcOdds(p) {
  const n = p.length, q2 = p.map(x => x ** ODDS.lambda2), q3 = p.map(x => x ** ODDS.lambda3);
  const s2 = q2.reduce((a, b) => a + b, 0), s3 = q3.reduce((a, b) => a + b, 0);
  const prob = { win: {}, place: {}, quinella: {}, exacta: {}, wide: {}, trio: {}, trifecta: {} };
  const add = (type, key, x) => { prob[type][key] = (prob[type][key] ?? 0) + x; };
  const asc = (...a) => a.sort((x, y) => x - y).join('-');
  for (let i = 0; i < n; i++) {
    add('win', i, p[i]); add('place', i, p[i]);
    for (let j = 0; j < n; j++) if (j !== i) {
      const ij = p[i] * q2[j] / (s2 - q2[i]);
      add('exacta', `${i}-${j}`, ij); add('quinella', asc(i, j), ij); add('place', j, ij);
      for (let k = 0; k < n; k++) if (k !== i && k !== j) {
        const ijk = ij * q3[k] / (s3 - q3[i] - q3[j]);
        add('trifecta', `${i}-${j}-${k}`, ijk); add('trio', asc(i, j, k), ijk); add('place', k, ijk);
        add('wide', asc(i, j), ijk); add('wide', asc(i, k), ijk); add('wide', asc(j, k), ijk);
      }
    }
  }
  const out = {};
  for (const type of Object.keys(prob)) {
    out[type] = {};
    for (const [key, x] of Object.entries(prob[type]))
      out[type][key] = Math.max(ODDS.min, Math.min(ODDS.max[type], Math.floor((ODDS.payout / x) * 10) / 10));
  }
  return out;
}

// 1つ前の馬とのタイム差(秒、丸める前)を着差表記にする
export function marginLabel(diff) {
  const L = diff / 0.17; // 1馬身 = 0.17秒
  const table = [[0.1, 'ハナ'], [0.2, 'アタマ'], [0.4, 'クビ'], [0.625, '1/2'], [0.875, '3/4'], [1.125, '1'], [1.375, '1 1/4'],
    [1.625, '1 1/2'], [1.875, '1 3/4'], [2.25, '2'], [2.75, '2 1/2'], [3.25, '3'], [3.75, '3 1/2'], [4.5, '4']];
  for (const [max, label] of table) if (L < max) return label;
  return L < 10.5 ? String(Math.round(L)) : '大差';
}
```

### 7.1 バランスの目安

`npm run balance` を新しい仕様に合わせ、次の値に近いことを確認する。測り方は初版の10.1と同じ。

| 指標 | 参照値 |
|---|---|
| 1200m上位の馬が3000mでスタミナ切れする割合 | 96% |
| 1600m上位かつ操縦性10以下の馬が、2400mでスタミナ切れする割合 | 79% |
| 1600m上位かつ操縦性15以上の馬が、2400mでスタミナ切れする割合 | 40% |
| 1番人気の勝率（トライアル / G1） | 42% / 32% |
| 3ハロン目の終了時に先頭の馬の勝率（G1の1200 / 1600 / 2000 / 2400 / 3000m） | 31 / 21 / 16 / 11 / 9% |

スタミナの3つの値は1頭ずつ走らせて測るため、常に先頭の負担がかかった状態の値である。

機械的に買い続けたときの回収率も、券種ごとに集計する。オッズの低い順に並べ、1番人気、上位10%、上位10〜40%、残りに分ける。参照値は0.50〜0.91で、**1.0を超える区分があれば式の見直しが必要**である。

### 7.2 追加するテスト

- 全競馬場で、ゴール側の2ハロンにコーナーがない
- スパート3ハロン目以降の減速量が、2ハロン目の1.4倍になる（スタミナ切れを除く）
- 先頭の馬だけ、スタミナ消費が1.1倍になる
- 7券種それぞれの的中判定と払戻額が正しい
- ボックスとフォーメーションの点数が正しく、重複や同じ馬の組み合わせを含まない
- 18頭立てのオッズの数が、馬連153、馬単306、ワイド153、3連複816、3連単4896になる
- 着差の表記が、境界の値で正しく切り替わる
- 印が次のレースに引き継がれない
- まとめてスキップしても、1レースずつ進めた場合と同じ結果になる（同じシード）
