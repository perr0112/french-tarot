import { describe, expect, it } from 'vitest';
import { getLegalActions, applyAction } from './actions';
import { ALL_CARDS, EXCUSE, isTrump, type Card } from './cards';
import { createDeal, createDealFromHands, type DealState } from './deal';
import { createFavouredDeal } from './favoured';
import { scoreDeal, type ScoreFacts } from './scoring';
import { bid, callKing, card, play } from './testing/fixtures';
import { playRandomly } from './testing/random-player';
import { PLAYER_COUNTS, variantFor, type PlayerCount } from './variant';
import { getPlayerView } from './view';

const without = (...taken: readonly (readonly Card[])[]) =>
  ALL_CARDS.filter((c) => !taken.flat().includes(c));

/** A deal where some seats' first cards are chosen, the rest filled in card order. */
function arranged(
  players: PlayerCount,
  chosen: Readonly<Record<number, readonly Card[]>>,
  chien: readonly Card[] = [],
  dealer = players - 1,
): DealState {
  const { cardsPerPlayer, chienSize } = variantFor(players);
  // Every other hand gets its share of trumps: no petit sec.
  const rest = without(...Object.values(chosen), chien);
  const hands = Array.from({ length: players }, (_, s) => [...(chosen[s] ?? [])]);
  const free = [...chien];
  while (rest.length > 0) {
    for (const hand of hands) {
      const next = hand.length < cardsPerPlayer ? rest.shift() : undefined;
      if (next) hand.push(next);
    }
    if (hands.every((h) => h.length === cardsPerPlayer)) free.push(...rest.splice(0));
  }
  expect(free).toHaveLength(chienSize);
  return createDealFromHands({ hands, chien: free, dealer });
}

/** Seat 0 bids, everyone else passes. */
const seatZeroTakes = (deal: DealState, contract: 'petite' | 'gardeSans') =>
  play(deal, [
    [0, bid(contract)],
    ...Array.from({ length: deal.players - 1 }, (_, i) => [i + 1, bid('pass')] as const),
  ] as Parameters<typeof play>[1]);

describe('dealing in 6 and 7 players', () => {
  it.each([
    [6, 12, 6],
    [7, 11, 1],
  ] as const)('gives %i players %i cards each and %i to the chien', (players, cards, chien) => {
    for (let seed = 0; seed < 50; seed++) {
      const deal = createDeal({ players, dealer: seed % players, seed });
      expect(deal.hands.map((h) => h.length)).toEqual(Array(players).fill(cards));
      expect(deal.chien).toHaveLength(chien);
      expect(new Set([...deal.hands.flat(), ...deal.chien]).size).toBe(78);
    }
  });

  it('keeps plain cards in the exceptional hand, however small', () => {
    for (const players of PLAYER_COUNTS) {
      const deal = createFavouredDeal({ players, dealer: 0, seed: 5, seat: 2 });
      const hand = deal.hands[2] ?? [];
      expect(hand).toHaveLength(variantFor(players).cardsPerPlayer);
      expect(hand).toEqual(expect.arrayContaining(['T21', 'T20', 'T19', 'T18', EXCUSE]));
      expect(hand.filter((c) => !isTrump(c) && c !== EXCUSE).length).toBeGreaterThanOrEqual(2);
    }
  });
});

describe('6 players: one King called', () => {
  it('finds one partner, the two of them against four', () => {
    const deal = seatZeroTakes(arranged(6, { 3: ['H14'] }, ['S01']), 'petite');
    expect(getLegalActions(deal, 0)).toEqual([
      { type: 'callKing', cards: ['C14', 'D14', 'H14', 'S14'] },
    ]);
    const called = play(deal, [[0, callKing('H14')]]);
    expect(called).toMatchObject({ phase: 'ecart', calledCards: ['H14'], partners: [3] });
    expect(getLegalActions(called, 0)[0]).toMatchObject({ type: 'ecart', count: 6 });
  });
});

describe('7 players: two cards called', () => {
  const start = () =>
    seatZeroTakes(arranged(7, { 0: ['S14', 'T02'], 2: ['H14'], 5: ['D13', 'C13'] }), 'gardeSans');

  it.each([
    ['a King and a Dame', 'H14', 'D13', [2, 5]],
    ['two Dames of one player, a single partner', 'D13', 'C13', [5]],
    ['one’s own King and another, a single partner', 'S14', 'H14', [2]],
  ] as const)('allows %s', (_, first, second, partners) => {
    const one = play(start(), [[0, callKing(first)]]);
    expect(one).toMatchObject({ phase: 'kingCall', turn: 0, calledCards: [first] });
    const two = play(one, [[0, callKing(second)]]);
    expect(two).toMatchObject({ phase: 'chelemDecision', calledCards: [first, second], partners });
  });

  it('offers the Kings and the Dames, never the same card twice', () => {
    const kingsAndQueens = ['C13', 'C14', 'D13', 'D14', 'H13', 'H14', 'S13', 'S14'];
    expect(getLegalActions(start(), 0)).toEqual([{ type: 'callKing', cards: kingsAndQueens }]);
    const one = play(start(), [[0, callKing('H14')]]);
    expect(getLegalActions(one, 0)).toEqual([
      { type: 'callKing', cards: kingsAndQueens.filter((c) => c !== 'H14') },
    ]);
    for (const refused of ['H14', 'C12'] as const)
      expect(applyAction(one, 0, callKing(refused))).toMatchObject({
        error: { code: 'KING_CALL_INVALID' },
      });
  });

  it('keeps each partner secret, from the other one too, until their card is played', () => {
    const called = play(start(), [
      [0, callKing('H14')],
      [0, callKing('D13')],
      [0, { type: 'decideChelem', announce: false }],
    ]);
    const known = (deal: DealState, seat: number) => {
      const { knownPartners, partnersSettled } = getPlayerView(deal, seat);
      return { knownPartners, partnersSettled };
    };
    const nobody = { knownPartners: [], partnersSettled: false };
    expect(known(called, 0)).toEqual(nobody);
    expect(known(called, 1)).toEqual(nobody);
    expect(known(called, 2)).toEqual({ knownPartners: [2], partnersSettled: false });
    expect(known(called, 5)).toEqual({ knownPartners: [5], partnersSettled: false });

    const trick = (cards: DealState['tricks'][number]['cards']) => ({
      ...called,
      hands: called.hands.map((h, s) =>
        h.filter((c) => c !== cards.find((p) => p.seat === s)?.card),
      ),
      currentTrick: { leader: 1, cards },
    });
    const one = trick([{ seat: 2, card: 'H14' }]);
    expect(known(one, 1)).toEqual({ knownPartners: [2], partnersSettled: false });
    expect(known(one, 5)).toEqual({ knownPartners: [2, 5], partnersSettled: true });
    const both = trick([
      { seat: 2, card: 'H14' },
      { seat: 5, card: 'D13' },
    ]);
    expect(known(both, 1)).toEqual({ knownPartners: [2, 5], partnersSettled: true });
  });

  it('does not say that one player holds both called cards after the first one', () => {
    const called = play(start(), [
      [0, callKing('D13')],
      [0, callKing('C13')],
    ]);
    const played = { ...called, currentTrick: { leader: 5, cards: [{ seat: 5, card: 'D13' }] } };
    expect(getPlayerView(played as DealState, 1)).toMatchObject({
      knownPartners: [5],
      partnersSettled: false,
    });
  });

  it('forbids leading either called suit first, but for the called cards', () => {
    const lead: Card[] = ['S14', 'H02', 'H13', 'D02', 'C02', EXCUSE];
    const deal = play(seatZeroTakes(arranged(7, { 0: lead }), 'gardeSans'), [
      [0, callKing('H13')],
      [0, callKing('D14')],
      [0, { type: 'decideChelem', announce: false }],
    ]);
    const [template] = getLegalActions(deal, 0);
    const cards = template?.type === 'playCard' ? template.cards : [];
    expect(cards).toEqual(expect.arrayContaining(['S14', 'H13', 'C02', EXCUSE]));
    expect(cards.filter((c) => c !== 'H13' && /^[HD]/.test(c))).toEqual([]);
    expect(play(deal, [[0, card('H13')]]).turn).toBe(1);
  });

  it('discards a single card', () => {
    const deal = play(seatZeroTakes(arranged(7, {}), 'petite'), [
      [0, callKing('H14')],
      [0, callKing('S14')],
    ]);
    expect(getLegalActions(deal, 0)[0]).toMatchObject({ type: 'ecart', count: 1 });
    expect(deal.hands[0]).toHaveLength(12);
  });
});

describe('scores in 6 and 7 players', () => {
  const S = 25; // a petite made by nothing
  const facts = (players: PlayerCount, partners: readonly number[]): ScoreFacts => ({
    players,
    taker: 0,
    partners,
    contract: 'petite',
    takerHalfPoints: 82,
    takerOudlers: 2,
    petitAuBout: null,
    poignees: [],
    chelem: { announced: false, achievedBy: null },
  });

  it.each([
    [6, [3], [3, -1, -1, 1, -1, -1]],
    [6, [], [5, -1, -1, -1, -1, -1]],
    [7, [2, 5], [2, -1, 1, -1, -1, 1, -1]],
    [7, [2], [4, -1, 1, -1, -1, -1, -1]],
    [7, [], [6, -1, -1, -1, -1, -1, -1]],
  ] as const)('%i players, partners %j: %j times S', (players, partners, shares) => {
    expect(scoreDeal(facts(players, partners)).perSeat).toEqual(shares.map((n) => n * S));
  });

  it('counts both partners’ tricks for the taker', () => {
    let seen = 0;
    for (let seed = 0; seed < 400 && seen < 20; seed++) {
      const end = playRandomly(createDeal({ players: 7, dealer: 0, seed }), seed);
      if (end.result === null || end.partners.length !== 2) continue;
      seen++;
      expect(end.result.partners).toEqual(end.partners);
      const [a, b] = end.partners as [number, number];
      expect(end.result.perSeat[a]).toBe(end.result.dealScore);
      expect(end.result.perSeat[b]).toBe(end.result.dealScore);
    }
    expect(seen).toBe(20);
  });
});
