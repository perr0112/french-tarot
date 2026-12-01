/**
 * Pause after a completed trick, so everyone sees it before the next card. The room waits this
 * long before the next move; the table keeps the last trick of a deal shown as long before the
 * deal result (DESIGN.md §3.6).
 */
export const TRICK_PAUSE_MS = 1500;

/**
 * Pause once the chien is turned over (petite, garde), so everyone sees it before the taker's
 * écart: the room waits this long before a bot taker discards (DESIGN.md §3.6).
 */
export const CHIEN_PAUSE_MS = 4000;

/**
 * How long a poignée is shown to the whole table once declared: the room holds the game, for
 * the players as for the bots, until it is over (DESIGN.md §3.6).
 */
export const POIGNEE_PAUSE_MS = 5000;
