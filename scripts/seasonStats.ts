import { CALENDAR, getRace } from '../src/config/season';
import { newSeason, revealRace, runRace } from '../src/engine/season';

export const median = (xs: number[]): number => {
  const s = xs.slice().sort((a, b) => a - b), m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};
const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;

export function seasonReport(seasons: number) {
  const fav = { trial: { win: [] as number[], back: [] as number[] }, g1: { win: [] as number[], back: [] as number[] } };
  const blocked = { trial: [] as number[], g1: [] as number[] };
  const gaps = new Map(CALENDAR.filter(r => r.kind === 'g1').map(r => [r.distance, { second: [] as number[], last: [] as number[] }]));

  for (let i = 0; i < seasons; i++) {
    let s = newSeason(`balance-${i}`);
    while (s.card) s = revealRace(runRace(s));
    for (const { raceId, runs, odds } of s.results) {
      const race = getRace(raceId);
      if (race.kind !== 'trial' && race.kind !== 'g1') continue;
      const won = runs[0].popularity === 1;
      fav[race.kind].win.push(won ? 1 : 0);
      fav[race.kind].back.push(won ? odds!.win[runs[0].gate - 1] : 0);
      blocked[race.kind].push(runs.filter(r => r.events.some(e => e.type === 'blocked')).length);
      if (race.kind === 'g1') {
        const g = gaps.get(race.distance)!;
        g.second.push(runs[1].time - runs[0].time);
        g.last.push(runs.at(-1)!.time - runs[0].time);
      }
    }
  }
  return {
    favWin: [mean(fav.trial.win), mean(fav.g1.win)], favBack: [mean(fav.trial.back), mean(fav.g1.back)],
    blocked: [mean(blocked.trial), mean(blocked.g1)],
    gaps: [...gaps].sort((a, b) => a[0] - b[0]).map(([distance, g]) => ({ distance, second: median(g.second), last: median(g.last) })),
  };
}
