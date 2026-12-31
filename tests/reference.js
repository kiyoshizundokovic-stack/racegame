// @ts-nocheck
// keiba-game-spec.md「10. 参照実装」をそのまま抜き出したもの。移植の照合用なので編集しない。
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
