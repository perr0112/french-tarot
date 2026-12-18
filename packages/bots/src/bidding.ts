import { variantFor, type PlayerCount } from '@tarot/engine';

/** Hands smaller than this bid like one of this size. */
const SMALLEST_HAND = 14;

/**
 * Bidding thresholds are set for 18 cards (4 players) and follow the hand's size. Not below 14
 * cards: in 6 and 7 players a plain proportion has someone take nearly every deal, where this
 * gives about 80 %, as in 5 players (measured on 1500 deals of Moyen bots).
 */
export const biddingScale = (players: PlayerCount): number =>
  Math.max(SMALLEST_HAND, variantFor(players).cardsPerPlayer) / 18;
