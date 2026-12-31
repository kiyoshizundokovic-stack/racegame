// @ts-nocheck
// keiba-game-spec.md「10. 参照実装」をそのまま抜き出したもの。移植の照合用なので編集しない。
// 設定値はすべてここに集約する
export const CFG = {
  baseLap: { 1000: 11.5, 1200: 11.6, 1400: 11.75, 1600: 11.9, 1800: 12.0, 2000: 12.1, 2200: 12.2, 2400: 12.3, 2600: 12.35, 3000: 12.5 },
  courses: { // ゴールから数えたハロン番号
    A: { corners: [4, 5, 9, 10], slopes: [2] },
    B: { corners: [2, 3, 6, 7, 10, 11], slopes: [1, 9] },
    C: { corners: [3, 4, 8, 9], slopes: [] },
    D: { corners: [3, 4, 8, 9, 13, 14], slopes: [4, 14] },
  },
  start: { base: 13.0, perPoint: 0.035, sd: 0.1, lateProb: 0.04, lateMin: 0.3, lateMax: 0.6 },
  cruise: { base: 12.4, perPoint: 0.03, distFactor: 0.4, controlPerPoint: 0.025 },
  spurt: { limitBase: 11.7, limitPerPoint: 0.05, gainBase: 0.2, gainPerPoint: 0.09, fadeBase: 0.7, fadePerPoint: 0.035 },
  slope: { base: 1.0, perPoint: 0.05, costBase: 1.2, costPerPoint: 0.02 },
  corner: { base: 0.7, perPoint: 0.035, costBase: 1.1, costPerPoint: 0.01, outerPerGate: 0.01 },
  stamina: { base: 60, perPoint: 4.5, cost: 10, refLap: 12, k: 0.8, startLap: 12.3, overPacePenalty: 30, emptyBase: 13.4, emptyPerPoint: 0.04 },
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
        lap = h.flat = h.flat + (C.spurt.fadeBase - C.spurt.fadePerPoint * s.sustain);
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
    return (score + 2) ** 2 * Math.exp(lv[e.training]);
  });
  const sum = v.reduce((a, b) => a + b, 0);
  return v.map(x => x / sum);
}

export function calcOdds(p) {
  const n = p.length, top3 = p.slice(), quinella = [];
  const odds = (prob, max) => Math.max(1.1, Math.min(max, Math.floor((0.8 / prob) * 10) / 10));
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) if (i !== j) {
    const ij = p[i] * p[j] / (1 - p[i]);
    top3[j] += ij;
    for (let k = 0; k < n; k++) if (k !== i && k !== j) top3[k] += ij * p[k] / (1 - p[i] - p[j]);
    if (i < j) quinella.push({ pair: [i, j], odds: odds(ij + p[i] * p[j] / (1 - p[j]), 2000) });
  }
  return { win: p.map(x => odds(x, 300)), place: top3.map(x => odds(x, 100)), quinella };
}
