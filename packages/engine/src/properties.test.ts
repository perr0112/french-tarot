import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import {
  ALL_CARDS,
  PLAYER_COUNTS,
  cardHalfPoints,
  createDeal,
  dealFacts,
  dealtHands,
  restartDeal,
} from './index';
import { playRandomly } from './testing/random-player';

const seeds = (players: number) =>
  fc.tuple(
    fc.integer({ min: 0, max: 2 ** 31 - 1 }),
    fc.integer({ min: 0, max: players - 1 }),
    fc.integer(),
  );

describe.each(PLAYER_COUNTS)('random legal deals (%i players)', (players) => {
  it('always end, finished or cancelled, never refusing a legal action', () => {
    fc.assert(
      fc.property(seeds(players), ([seed, dealer, choiceSeed]) => {
        const end = playRandomly(createDeal({ players, dealer, seed }), choiceSeed);
        expect(['finished', 'cancelled']).toContain(end.phase);
      }),
      { numRuns: players === 4 ? 300 : 200 },
    );
  });

  it('can be started again as dealt, from any moment', () => {
    fc.assert(
      fc.property(
        seeds(players),
        fc.integer({ min: 0, max: 90 }),
        ([seed, dealer, choiceSeed], steps) => {
          const start = createDeal({ players, dealer, seed });
          const sorted = (hands: readonly (readonly string[])[]) => hands.map((h) => [...h].sort());
          const later = playRandomly(start, choiceSeed, steps, true);
          expect(sorted(dealtHands(later))).toEqual(sorted(start.hands));
          const again = restartDeal(later);
          expect({ ...again, hands: sorted(again.hands) }).toEqual({
            ...start,
            hands: sorted(start.hands),
          });
        },
      ),
      { numRuns: 200 },
    );
  });

  it('conserve the 78 cards, the 91 points, and score to zero', () => {
    fc.assert(
      fc.property(seeds(players), ([seed, dealer, choiceSeed]) => {
        const end = playRandomly(createDeal({ players, dealer, seed }), choiceSeed);
        if (end.phase !== 'finished' || end.result === null) return;

        const aside = end.contract === 'petite' || end.contract === 'garde' ? end.ecart : end.chien;
        const cards = [...end.tricks.flatMap((t) => t.cards.map((p) => p.card)), ...aside];
        expect([...cards].sort()).toEqual([...ALL_CARDS].sort());
        expect(cards.reduce((sum, c) => sum + cardHalfPoints(c), 0)).toBe(182);

        const facts = dealFacts(end);
        expect(facts.takerHalfPoints).toBeGreaterThanOrEqual(0);
        expect(facts.takerHalfPoints).toBeLessThanOrEqual(182);
        expect(facts.takerOudlers).toBeLessThanOrEqual(3);
        expect(end.result.perSeat.reduce((a, b) => a + b, 0)).toBe(0);
      }),
      { numRuns: players === 4 ? 300 : 200 },
    );
  });
});
