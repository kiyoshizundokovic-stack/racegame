import { describe, expect, it } from 'vitest';
import { newSeason, skipToBetting } from '../src/engine/season';
import { revealAndReset, startRace } from '../src/ui/progress';
import { SAVE_VERSION, type SaveData } from '../src/ui/storage';

const data: SaveData = {
  version: SAVE_VERSION, season: skipToBetting(newSeason('p')),
  memos: { 1: '先行' }, marks: { 1: '◎', 2: '消' }, slip: [{ type: 'win', gates: [1], amount: 100 }],
};

describe('レースの進行', () => {
  it('印はレース中は残り、次のレースには引き継がれない。メモは残る', () => {
    const racing = startRace(data);
    expect(racing.marks).toEqual(data.marks);
    const next = revealAndReset(racing);
    expect(next.marks).toEqual({});
    expect(next.memos).toEqual(data.memos);
    expect(next.season.card!.raceId).not.toBe(data.season.card!.raceId);
  });
  it('連打しても二重に購入や進行をしない', () => {
    const racing = startRace(data);
    expect(racing.season.bets).toHaveLength(1);
    expect(startRace(racing)).toBe(racing);
    const next = revealAndReset(racing);
    expect(revealAndReset(next)).toBe(next);
  });
});
