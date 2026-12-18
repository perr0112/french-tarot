import type { Card } from './cards';
import {
  createDealFromHands,
  handOf,
  playedCards,
  type CancelReason,
  type DealState,
  type Seat,
} from './deal';
import type { Trick } from './play';

/** A deal that is over, laid open: every hand as dealt, the écart, every trick. */
export interface DealReview {
  readonly hands: readonly (readonly Card[])[];
  readonly chien: readonly Card[];
  readonly ecart: readonly Card[];
  readonly tricks: readonly Trick[];
}

/**
 * Each hand as it was dealt, worked out from where the cards went: those still held, played or
 * set aside in the écart, without the chien the taker took.
 */
export function dealtHands(state: DealState): readonly (readonly Card[])[] {
  const played = playedCards(state);
  return state.hands.map((_, seat: Seat) => {
    const held = [
      ...handOf(state, seat),
      ...played.filter((p) => p.seat === seat).map((p) => p.card),
      ...(seat === state.taker ? state.ecart : []),
    ];
    return held.filter((card) => !state.chien.includes(card));
  });
}

/** The whole deal once played out, for everyone to look back at; null before (AGENTS.md §6). */
export function getDealReview(state: DealState): DealReview | null {
  if (state.phase !== 'finished') return null;
  return {
    hands: dealtHands(state),
    chien: state.chien,
    ecart: state.ecart,
    tricks: state.tricks,
  };
}

/** The same cards to the same seats, from the first bid. */
export function restartDeal(state: DealState): DealState {
  return createDealFromHands({
    hands: dealtHands(state),
    chien: state.chien,
    dealer: state.dealer,
    options: state.options,
  });
}

/** Whether playing a deal again makes sense: a petit sec would only cancel it again. */
export const isReplayable = (cancelled: CancelReason | null): boolean =>
  cancelled?.reason !== 'petitSec';
