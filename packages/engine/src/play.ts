import { EXCUSE, isTrump, rankOf, suitOf, trumpValue, type Card } from './cards';
import { handOf, handsWithout, isTakerSide, nextSeat, type DealState, type Seat } from './deal';
import { hasPlayedACard, poigneeLevel } from './poignee';
import { dealFacts, scoreDeal } from './scoring';
import { fail, type ActionResult } from './result';

export interface PlayedCard {
  readonly seat: Seat;
  readonly card: Card;
}

export interface Trick {
  readonly leader: Seat;
  readonly cards: readonly PlayedCard[];
  readonly winner: Seat;
}

export interface CurrentTrick {
  readonly leader: Seat;
  readonly cards: readonly PlayedCard[];
}

/** The card that sets the suit of a trick: the first one that is not the Excuse. */
function leadingCard(cards: readonly PlayedCard[]): Card | null {
  return cards.find(({ card }) => card !== EXCUSE)?.card ?? null;
}

function highestTrump(cards: readonly PlayedCard[]): number {
  return Math.max(0, ...cards.map(({ card }) => trumpValue(card) ?? 0));
}

/** Cards a seat may play now (AGENTS.md §3.7). */
export function playableCards(state: DealState, seat: Seat): Card[] {
  const hand = handOf(state, seat);
  const played = state.currentTrick?.cards ?? [];
  if (played.length === 0) return state.tricks.length === 0 ? firstLeads(state, hand) : [...hand];
  const led = leadingCard(played);
  if (led === null) return [...hand];

  const excuse = hand.includes(EXCUSE) ? [EXCUSE] : [];
  const ledSuit = suitOf(led);
  if (ledSuit !== null) {
    const follow = hand.filter((card) => suitOf(card) === ledSuit);
    if (follow.length > 0) return [...follow, ...excuse];
  }

  const trumps = hand.filter(isTrump);
  if (trumps.length === 0) return [...hand];
  const floor = highestTrump(played);
  const higher = trumps.filter((card) => (trumpValue(card) ?? 0) > floor);
  return [...(higher.length > 0 ? higher : trumps), ...excuse];
}

/**
 * The first trick may not be led in a called suit, except with a called card itself; a leader
 * with nothing else but the Excuse may lead those suits (AGENTS.md §3.5).
 */
function firstLeads(state: DealState, hand: readonly Card[]): Card[] {
  const calledSuits = state.calledCards.map(suitOf);
  const inCalledSuit = (card: Card) => card !== EXCUSE && calledSuits.includes(suitOf(card));
  const allowed = (card: Card) => !inCalledSuit(card) || state.calledCards.includes(card);
  const hasOther = hand.some((card) => card !== EXCUSE && !inCalledSuit(card));
  return hasOther ? hand.filter(allowed) : [...hand];
}

/** Highest trump wins, else the highest card of the led suit; the Excuse never wins here. */
export function trickWinner(cards: readonly PlayedCard[]): Seat {
  const led = leadingCard(cards);
  const contenders = cards.filter(({ card }) =>
    cards.some((p) => isTrump(p.card))
      ? isTrump(card)
      : led !== null && suitOf(card) === suitOf(led),
  );
  const strength = ({ card }: PlayedCard) => trumpValue(card) ?? rankOf(card) ?? 0;
  const best = contenders.reduce((a, b) => (strength(b) > strength(a) ? b : a));
  return best.seat;
}

export function applyPlayCard(
  state: DealState,
  seat: Seat,
  card: Card,
  poignee?: readonly Card[],
): ActionResult {
  if (!handOf(state, seat).includes(card)) return fail('CARD_NOT_IN_HAND');
  if (!playableCards(state, seat).includes(card)) return fail('CARD_NOT_PLAYABLE');

  let poignees = state.poignees;
  if (poignee !== undefined) {
    if (hasPlayedACard(state, seat)) return fail('POIGNEE_NOT_FIRST_CARD');
    const level = poigneeLevel(state, seat, poignee);
    if (level === null) return fail('POIGNEE_INVALID');
    poignees = [...poignees, { seat, level, cards: [...poignee] }];
  }

  const hands = handsWithout(state, seat, [card]);
  const current: CurrentTrick = {
    leader: state.currentTrick?.leader ?? seat,
    cards: [...(state.currentTrick?.cards ?? []), { seat, card }],
  };

  if (current.cards.length < state.players) {
    return {
      ok: true,
      state: {
        ...state,
        hands,
        poignees,
        currentTrick: current,
        turn: nextSeat(seat, state.players),
      },
    };
  }

  const done = hands.every((h) => h.length === 0);
  const winner =
    done && excuseWinsLastTrick(state, current) ? current.leader : trickWinner(current.cards);
  const next: DealState = {
    ...state,
    hands,
    poignees,
    tricks: [...state.tricks, { ...current, winner }],
    currentTrick: null,
    phase: done ? 'finished' : 'playing',
    turn: done ? null : winner,
  };
  return { ok: true, state: done ? { ...next, result: scoreDeal(dealFacts(next)) } : next };
}

/** In a chelem, the Excuse led on the last trick by the side that won every trick wins it. */
function excuseWinsLastTrick(state: DealState, last: CurrentTrick): boolean {
  if (last.cards[0]?.card !== EXCUSE) return false;
  const leaderSide = isTakerSide(state, last.leader);
  return state.tricks.every((t) => isTakerSide(state, t.winner) === leaderSide);
}
