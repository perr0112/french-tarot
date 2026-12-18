import { getLegalActions, type LegalAction } from './actions';
import { isTrump, type Card } from './cards';
import { chienIsRevealed, type Contract } from './contracts';
import {
  handOf,
  partnersFrom,
  playedCards,
  type Bid,
  type CancelReason,
  type DealState,
  type Phase,
  type Seat,
} from './deal';
import type { CurrentTrick, Trick } from './play';
import type { Poignee } from './poignee';
import type { Breakdown } from './scoring';
import { variantFor, type PlayerCount } from './variant';

/**
 * What one seat may know about a deal (AGENTS.md §2): its own hand and what the rules reveal.
 * Never other hands, the écart (except shown trumps), a hidden chien, or older tricks.
 */
export interface PlayerView {
  readonly seat: Seat;
  readonly players: PlayerCount;
  readonly dealer: Seat;
  readonly phase: Phase;
  readonly turn: Seat | null;
  readonly hand: readonly Card[];
  readonly handSizes: readonly number[];
  readonly legalActions: readonly LegalAction[];
  readonly bids: readonly Bid[];
  readonly taker: Seat | null;
  readonly contract: Contract | null;
  /** The cards the taker called (from 5 players), in order. */
  readonly calledCards: readonly Card[];
  /** The partners this seat knows of, in seat order. */
  readonly knownPartners: readonly Seat[];
  /**
   * Whether this seat knows every partner there is: with none, the taker plays alone. Always
   * true in 3 and 4 players.
   */
  readonly partnersSettled: boolean;
  /** The chien, once revealed in petite or garde; null otherwise. */
  readonly chien: readonly Card[] | null;
  readonly shownEcartTrumps: readonly Card[];
  /** The whole écart, for the taker only. */
  readonly ownEcart: readonly Card[] | null;
  readonly chelemAnnounced: boolean;
  readonly poignees: readonly Poignee[];
  readonly currentTrick: CurrentTrick | null;
  readonly lastTrick: Trick | null;
  /** Tricks won by each seat. */
  readonly tricksWon: readonly number[];
  readonly result: Breakdown | null;
  readonly cancelled: CancelReason | null;
}

/**
 * The chien is shown once the contract is known and, from 5 players, the King called; and to
 * everyone once the deal is over — played out (a garde sans or contre too, whose chien was set
 * aside unseen) or passed by everyone (AGENTS.md §3.3).
 */
const chienRevealed = (state: DealState) =>
  state.phase === 'finished' ||
  state.cancelled?.reason === 'allPassed' ||
  (state.phase !== 'bidding' &&
    state.phase !== 'kingCall' &&
    state.contract !== null &&
    chienIsRevealed(state.contract));

/**
 * What a seat knows of the partners (AGENTS.md §3.5): each stays secret until the called card
 * that makes them one is seen.
 */
function partnerKnowledge(
  state: DealState,
  seat: Seat,
): Pick<PlayerView, 'knownPartners' | 'partnersSettled'> {
  const played = playedCards(state);
  const located = (called: Card) =>
    state.phase === 'finished' ||
    played.some((p) => p.card === called) ||
    handOf(state, seat).includes(called) ||
    (seat === state.taker && state.ecart.includes(called)) ||
    (chienRevealed(state) && state.chien.includes(called));
  const holder = (called: Card): Seat | null =>
    played.find((p) => p.card === called)?.seat ??
    state.partners.find((s) => handOf(state, s).includes(called)) ??
    null;
  return {
    knownPartners:
      state.taker === null
        ? []
        : partnersFrom(state.calledCards.filter(located), state.taker, holder),
    partnersSettled:
      state.calledCards.length === variantFor(state.players).calls &&
      state.calledCards.every(located),
  };
}

export function getPlayerView(state: DealState, seat: Seat): PlayerView {
  return {
    seat,
    players: state.players,
    dealer: state.dealer,
    phase: state.phase,
    turn: state.turn,
    hand: handOf(state, seat),
    handSizes: state.hands.map((hand) => hand.length),
    legalActions: getLegalActions(state, seat),
    bids: state.bids,
    taker: state.taker,
    contract: state.contract,
    calledCards: state.calledCards,
    ...partnerKnowledge(state, seat),
    chien: chienRevealed(state) ? state.chien : null,
    shownEcartTrumps: state.ecart.filter(isTrump),
    ownEcart: seat === state.taker && state.ecart.length > 0 ? state.ecart : null,
    chelemAnnounced: state.chelemAnnounced,
    poignees: state.poignees,
    currentTrick: state.currentTrick,
    lastTrick: state.tricks.at(-1) ?? null,
    tricksWon: state.hands.map((_, s) => state.tricks.filter((t) => t.winner === s).length),
    result: state.result,
    cancelled: state.cancelled,
  };
}
