import { createBot, emptyMemory } from '@tarot/bots';
import {
  applyAction,
  createDeal,
  createRng,
  getPlayerView,
  type DealState,
  type Seat,
} from '@tarot/engine';
import type { RoomOptions, SeatBotLevel } from '@tarot/protocol';

/** The deal of the day's table: one deal, the player at seat 0 against three of these bots. */
export const DAILY_OPTIONS: RoomOptions = {
  players: 4,
  deals: 1,
  chelemAnnouncements: true,
  botSpeed: 'normal',
};
export const DAILY_BOTS: readonly (SeatBotLevel | null)[] = [null, 'hard', 'hard', 'hard'];

/** Days whose first seeds all give a deal nobody would take do not happen; a bound all the same. */
const ATTEMPTS = 100;

/** FNV-1a: a seed from a text, the same everywhere. */
export function seedFrom(text: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

/** Whether someone takes when four bots bid: a day's deal should not be passed by all. */
function isTaken(start: DealState): boolean {
  let deal = start;
  while (deal.phase === 'bidding' && deal.turn !== null) {
    const seat = deal.turn;
    const view = getPlayerView(deal, seat);
    const { action } = createBot('medium').decide(view, emptyMemory(), createRng(0));
    const result = applyAction(deal, seat, action);
    if (!result.ok) return false;
    deal = result.state;
    if (deal.taker !== null) return true;
  }
  return false;
}

/** The dealer and the seed of `day`'s deal, the same for everyone. */
export function dailyDeal(day: string): { readonly dealer: Seat; readonly seed: number } {
  const dealer = seedFrom(`${day}/dealer`) % DAILY_OPTIONS.players;
  for (let attempt = 0; attempt < ATTEMPTS; attempt++) {
    const seed = seedFrom(`${day}/${attempt}`);
    if (isTaken(createDeal({ players: DAILY_OPTIONS.players, dealer, seed }))) {
      return { dealer, seed };
    }
  }
  return { dealer, seed: seedFrom(day) };
}

/** What a bot draws from on the deal of the day: the same play, met with the same bots' play. */
export function dailyBotSeed(day: string, deal: DealState, seat: Seat): number {
  const moves =
    deal.bids.length + deal.tricks.length * deal.players + (deal.currentTrick?.cards.length ?? 0);
  return seedFrom(`${day}/${deal.phase}/${seat}/${moves}`);
}
