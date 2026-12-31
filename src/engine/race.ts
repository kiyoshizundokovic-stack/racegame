import { CFG } from '../config/sim';
import { gauss } from './rng';
import type { CourseId, RaceEvent, Rng, SimEntry, SimRun } from './types';

/** スタート直後の1ハロンを除いた、その距離で実際に通るコーナーと坂 */
export function activeSections(distance: number, courseId: CourseId): { corners: number[]; slopes: number[] } {
  const last = distance / 200 - 1;
  const { corners, slopes } = CFG.courses[courseId];
  return { corners: corners.filter(x => x <= last), slopes: slopes.filter(x => x <= last) };
}

/** 検証用の内訳。flats は坂・コーナー・乱数などを加える前の基礎ラップ、costs はハロンごとのスタミナ消費 */
export type SimRunDetail = SimRun & { flats: number[]; costs: number[] };

/**
 * 1レースを計算し、着順に並べて返す。
 * 計算内容と乱数の消費順は、仕様書の参照実装と同じにしてある(tests/engine.test.ts で照合)。
 */
export function simulateRace(entries: readonly SimEntry[], distance: number, courseId: CourseId, rng: Rng): SimRunDetail[] {
  const C = CFG, n = distance / 200, base = C.baseLap[distance];
  const { corners, slopes } = activeSections(distance, courseId);
  const firstCorner = Math.max(...corners);
  const spurtFrom = C.spurt.fromByDistance[distance] ?? C.spurt.from;

  const field = entries.map(e => ({
    gate: e.gate, s: e.stats, total: 0,
    laps: [] as number[], cum: [] as number[], flats: [] as number[], costs: [] as number[], events: [] as RaceEvent[],
    tank: C.stamina.base + C.stamina.perPoint * e.stats.stamina,
    emptyAt: null as number | null, flat: 0, pulled: 0,
    // 参照実装と同じ乱数の使い方(0.5未満なら遅い番号=早い仕掛け)
    spurtAt: spurtFrom[spurtFrom.length - 1 - Math.floor(rng() * spurtFrom.length)],
    day: C.training.offsets[e.training] + gauss(rng) * C.noise.hiddenDay,
  }));

  for (let i = 0; i < n; i++) {
    const left = n - i;
    const before = field.map(h => h.total); // 前ハロン終了時の累計
    const lead = Math.min(...before);
    const isSlope = i > 0 && slopes.includes(left);
    const isCorner = i > 0 && corners.includes(left);

    field.forEach((h, idx) => {
      const s = h.s;
      let lap: number, over = 0;
      if (i === 0) {
        lap = C.start.base - C.start.perPoint * s.start;
      } else if (left > h.spurtAt) { // 道中
        const own = C.cruise.base - C.cruise.perPoint * s.cruise - (C.cruise.refBase - base) * C.cruise.distFactor;
        lap = own >= base ? own : base - Math.max(0, base - own - C.cruise.controlPerPoint * s.control);
        over = Math.max(0, base - lap);
        h.pulled += over;
        h.flat = lap;
      } else if (left === h.spurtAt) { // スパート最初の1ハロン
        const limit = C.spurt.limitBase - C.spurt.limitPerPoint * s.speed;
        lap = h.flat = Math.max(limit, h.flat - (C.spurt.gainBase + C.spurt.gainPerPoint * s.burst));
      } else { // 以降は減速のみ
        const late = h.spurtAt - left >= 2 ? C.spurt.lateFadeFactor : 1; // スパート3ハロン目以降
        lap = h.flat = h.flat + (C.spurt.fadeBase - C.spurt.fadePerPoint * s.sustain) * late;
      }
      h.flats.push(lap);

      const empty = h.tank <= 0;
      if (empty) {
        if (h.emptyAt === null) h.emptyAt = left;
        lap = Math.max(lap, C.stamina.emptyBase - C.stamina.emptyPerPoint * s.endurance);
      }
      const costLap = i === 0 || empty ? C.stamina.startLap : lap;
      let cost = C.stamina.cost * Math.exp((C.stamina.refLap - costLap) * C.stamina.k) + C.stamina.overPacePenalty * over;
      if (isSlope) cost *= C.slope.costBase - C.slope.costPerPoint * s.power;
      if (isCorner) cost *= C.corner.costBase - C.corner.costPerPoint * s.cornering;
      if (i > 0 && before[idx] === lead) cost *= C.stamina.leaderFactor; // 前ハロン終了時に先頭
      h.costs.push(cost);
      h.tank -= cost;

      // ここから先はタイムだけに加算し、次ハロンの基礎ラップ(flat)には影響させない
      if (isSlope) lap += C.slope.base - C.slope.perPoint * s.power;
      if (isCorner) lap += C.corner.base - C.corner.perPoint * s.cornering;
      if (left === firstCorner) lap += C.corner.outerPerGate * (h.gate - 1);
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
      h.laps.push(lap);
      h.total += lap;
      h.cum.push(h.total);
    });
  }

  return field
    .map(h => ({
      gate: h.gate, time: h.total, laps: h.laps, cum: h.cum, flats: h.flats, costs: h.costs,
      events: h.events, emptyAt: h.emptyAt, pulled: h.pulled, spurtAt: h.spurtAt,
    }))
    .sort((a, b) => a.time - b.time);
}
