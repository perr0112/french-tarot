import { JACK, KING, QUEEN, SUITS, type Card } from './cards';
import { handOf, partnersFrom, type DealState, type Seat } from './deal';
import { startEcartOrChelem } from './phases';
import { fail, type ActionResult } from './result';
import { variantFor } from './variant';

const ofRank = (rank: number): Card[] => SUITS.map((suit) => `${suit}${rank}` as Card);

/**
 * Cards the taker may call (AGENTS.md §3.5). One call: the four Kings, or the four cards of the
 * highest rank of which the taker does not hold all four. Two calls (7 players): any Kings and
 * Dames, not the same card twice.
 */
export function callableCards(state: DealState, seat: Seat): Card[] {
  if (variantFor(state.players).calls === 2) {
    return [...ofRank(KING), ...ofRank(QUEEN)]
      .filter((card) => !state.calledCards.includes(card))
      .sort();
  }
  const hand = handOf(state, seat);
  for (let rank = KING; rank >= JACK; rank--) {
    const cards = ofRank(rank);
    if (!cards.every((card) => hand.includes(card))) return cards.sort();
  }
  return [];
}

/** Calls one card; the deal goes on once the taker has called as many as the variant asks. */
export function applyKingCall(state: DealState, seat: Seat, card: Card): ActionResult {
  if (!callableCards(state, seat).includes(card)) return fail('KING_CALL_INVALID');
  const calledCards = [...state.calledCards, card];
  const partners = partnersFrom(calledCards, seat, (called) => {
    const holder = state.hands.findIndex((hand) => hand.includes(called));
    return holder === -1 ? null : holder;
  });
  const next: DealState = { ...state, calledCards, partners };
  const complete = calledCards.length === variantFor(state.players).calls;
  return { ok: true, state: complete ? startEcartOrChelem(next) : next };
}
