import type { Breakdown, SessionDealRecord } from '@tarot/engine';
import { describe, expect, it } from 'vitest';
import { filmScript } from './film';

const deal = (change: Partial<Breakdown>): SessionDealRecord => ({
  dealer: 0,
  cancelled: null,
  result: {
    contract: 'petite',
    taker: 0,
    partners: [],
    multiplier: 1,
    points: 50,
    oudlers: 1,
    needed: 51,
    made: true,
    gap: 0,
    contractScore: 25,
    petitAuBout: 0,
    poignee: 0,
    chelem: 0,
    dealScore: 25,
    perSeat: [75, -25, -25, -25],
    ...change,
  },
});
const cancelled: SessionDealRecord = {
  dealer: 0,
  result: null,
  cancelled: { reason: 'allPassed' },
};

describe('the end-of-session film', () => {
  it('has nothing to tell when no deal was played', () => {
    expect(filmScript([], 4)).toBeNull();
    expect(filmScript([cancelled], 4)).toBeNull();
  });

  it('runs the totals deal by deal, cancelled ones left out', () => {
    const script = filmScript(
      [deal({}), cancelled, deal({ taker: 1, perSeat: [-30, 90, -30, -30] })],
      4,
    );
    expect(script?.race).toEqual([
      [0, 0, 0, 0],
      [75, -25, -25, -25],
      [45, 65, -55, -55],
    ]);
  });

  it('picks the deal that moved the most, made or failed', () => {
    const big = deal({ dealScore: -400, made: false, taker: 2, perSeat: [400, 400, -1200, 400] });
    expect(filmScript([deal({}), big, deal({})], 4)?.highlight).toBe(big.result);
  });

  it('counts what changed hands, not the score per defender', () => {
    // 5 players: alone, 400 points change hands; with a partner, 360.
    const alone = deal({ dealScore: 100, perSeat: [400, -100, -100, -100, -100] });
    const paired = deal({ dealScore: 120, partners: [1], perSeat: [240, 120, -120, -120, -120] });
    expect(filmScript([paired, alone], 5)?.highlight).toBe(alone.result);
  });

  it('gives every seat one title, never the same twice', () => {
    const script = filmScript(
      [
        // 0 takes a garde contre, and fails by 17.
        deal({ multiplier: 6, made: false, gap: 17, perSeat: [-756, 252, 252, 252] }),
        // 1 takes a garde sans and makes it.
        deal({ taker: 1, multiplier: 4, perSeat: [-150, 450, -150, -150] }),
        // 2 comes a little back.
        deal({ taker: 2, perSeat: [-25, -25, 75, -25] }),
      ],
      4,
    );
    expect(script?.awards).toEqual([
      { seat: 0, title: 'kamikaze', value: 17 },
      { seat: 1, title: 'daredevil', value: 1 },
      { seat: 2, title: 'wall', value: 102 },
      { seat: 3, title: 'discreet', value: 3 },
    ]);
  });

  it('calls the one who came back from below zero the phoenix', () => {
    const script = filmScript(
      [
        deal({ taker: 1, perSeat: [-100, 300, -100, -100] }),
        deal({ taker: 0, perSeat: [600, -200, -200, -200] }),
      ],
      4,
    );
    expect(script?.awards[0]).toEqual({ seat: 0, title: 'phoenix', value: 600 });
  });

  it('calls loyal who earned nothing else', () => {
    // Four players, one deal: seat 3 lost as the others did, and never took.
    const script = filmScript([deal({}), deal({})], 4);
    expect(script?.awards).toHaveLength(4);
    const titles = script?.awards.map((a) => a.title) ?? [];
    expect(titles.filter((t) => t === 'loyal')).toHaveLength(2);
  });
});
