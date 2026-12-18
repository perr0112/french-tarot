import {
  EXCUSE,
  PETIT,
  cardHalfPoints,
  isTakerSide,
  playedCards,
  type DealState,
  type Seat,
  type Trick,
} from '@tarot/engine';
import type { ServerMessage } from '@tarot/protocol';
import { seedFrom } from './daily';

/**
 * The bots' characters (AGENTS.md §6), for fun: each reacts in its own way to what everyone at
 * the table has just seen. Nothing here reads a hand, so nothing can tell one.
 */
export const MOODS = ['soreLoser', 'showOff', 'kind', 'impatient'] as const;
export type Mood = (typeof MOODS)[number];

/** What a bot may do: what players do too, sent the same way. */
export type Gesture = Extract<
  ServerMessage,
  { readonly type: 'reaction' | 'throw' | 'knock' | 'snail' }
>;

/** During a deal, the table rests at least this long between two gestures of its bots. */
export const MOOD_GAP_MS = 15_000;
/** How long a player thinks before the impatient one strikes the table, then sends a snail. */
export const IMPATIENCE_MS: readonly number[] = [20_000, 40_000];
/** A trick worth showing off: 8 points. */
const FINE_TRICK_HALF_POINTS = 16;

/** The character of bot `number` at a table: up to four bots differ, tables differ too. */
export const moodOf = (code: string, number: number): Mood =>
  MOODS[(seedFrom(code) + number) % MOODS.length] ?? 'kind';

/** Whether the whole table knows the sides: from 5 players, once every called card is seen. */
function sidesKnown(deal: DealState): boolean {
  const played = playedCards(deal).map((p) => p.card);
  return deal.calledCards.every((card) => played.includes(card));
}

/** The bot at `seat` sees a trick go: hers, or one of her cards taken by the other side. */
function atTrick(mood: Mood, seat: Seat, deal: DealState, trick: Trick): Gesture | null {
  const mine = trick.cards.find((p) => p.seat === seat)?.card;
  const { winner } = trick;
  if (mood === 'showOff' && winner === seat) {
    const worth = trick.cards.reduce((sum, p) => sum + cardHalfPoints(p.card), 0);
    return worth >= FINE_TRICK_HALF_POINTS ? { type: 'reaction', seat, emoji: '👏' } : null;
  }
  if (mood !== 'soreLoser' || mine === undefined || mine === EXCUSE || !sidesKnown(deal))
    return null;
  if (isTakerSide(deal, winner) === isTakerSide(deal, seat)) return null;
  if (mine === PETIT) return { type: 'throw', from: seat, to: winner, item: 'tomato' };
  // A King or another oudler.
  return cardHalfPoints(mine) === 9 ? { type: 'reaction', seat, emoji: '😡' } : null;
}

/** The deal is scored: who won and who lost is on the table. */
function atEnd(mood: Mood, seat: Seat, deal: DealState): Gesture | null {
  const { result, taker } = deal;
  if (!result || taker === null) return null;
  const won = (result.perSeat[seat] ?? 0) > 0;
  switch (mood) {
    case 'soreLoser':
      return won ? null : { type: 'reaction', seat, emoji: '😡' };
    case 'showOff':
      return won ? { type: 'reaction', seat, emoji: '🎉' } : null;
    case 'kind':
      if (taker === seat) return null;
      return result.made
        ? { type: 'reaction', seat, emoji: '👏' }
        : { type: 'throw', from: seat, to: taker, item: 'heart' };
    case 'impatient':
      return null;
  }
}

/** What the bot at `seat` does as the deal goes from `before` to `after`, if anything. */
export function gestureAt(
  mood: Mood,
  seat: Seat,
  before: DealState,
  after: DealState,
): Gesture | null {
  const trick = after.tricks.at(-1);
  if (trick === undefined || after.tricks.length !== before.tricks.length + 1) return null;
  return after.phase === 'finished' ? atEnd(mood, seat, after) : atTrick(mood, seat, after, trick);
}
