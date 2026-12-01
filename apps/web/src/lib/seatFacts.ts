import { CONTRACT_RULES, type Card, type Seat } from '@tarot/engine';
import type { RoomView } from '@tarot/protocol';
import { fr } from '../strings/fr';
import { seatName } from './names';

/** What the table shows about one seat (DESIGN.md §5). */
export interface SeatFacts {
  readonly name: string;
  readonly you: boolean;
  /** Donneur, Preneur, Partenaire. */
  readonly tags: readonly string[];
  /** The seat's last bid, during the bidding only. */
  readonly bid: string | null;
  /** Away or replaced by a bot. */
  readonly status: string | null;
  readonly isTurn: boolean;
  /** Cards left in an opponent's hand while the deal runs. */
  readonly cards: number | null;
  /** Tricks won, once the play has started. */
  readonly tricks: number | null;
  /** What the seat scored in the deal just over, while the table waits for the next one. */
  readonly dealScore: number | null;
  /** The trumps the taker had to show in the écart. */
  readonly ecartTrumps: readonly Card[];
  /** The card the taker called (5 players), shown at the taker's seat. */
  readonly calledCard: Card | null;
  /** The taker is known to play alone (they called their own card, or one in the chien). */
  readonly alone: boolean;
  /** Has bet on the contract, what stays secret until the deal is over. */
  readonly hasBet: boolean;
  /** Their bet was right, the deal being over. */
  readonly betRight: boolean;
}

/**
 * Whether the chien, set aside unseen, counts for this seat: the taker in a garde sans, each
 * defender in a garde contre (in 5 players, once the partner is known, so nothing leaks).
 */
function holdsChien(view: RoomView, seat: Seat): boolean {
  const deal = view.deal;
  if (!deal || deal.taker === null || deal.contract === null || deal.phase === 'finished') {
    return false;
  }
  switch (CONTRACT_RULES[deal.contract].chien) {
    case 'takerHand':
      return false;
    case 'taker':
      return seat === deal.taker;
    case 'defence':
      if (seat === deal.taker) return false;
      if (deal.players < 5) return true;
      return deal.knownPartner !== null && seat !== deal.knownPartner;
  }
}

export function seatFacts(view: RoomView, seat: Seat): SeatFacts {
  const deal = view.deal;
  const occupant = view.seats[seat];
  const you = seat === view.you.seat;
  const tags: string[] = [];
  if (deal?.dealer === seat) tags.push(fr.table.dealer);
  if (deal?.taker === seat) tags.push(fr.table.taker);
  if (deal?.knownPartner === seat) tags.push(fr.table.partner);
  if (holdsChien(view, seat)) tags.push(fr.table.withChien);
  const bid =
    deal?.phase === 'bidding' ? deal.bids.filter((b) => b.seat === seat).at(-1) : undefined;
  const human = occupant?.kind === 'human' ? occupant : null;
  // One's own autoplay is said once, by its toggle in the top bar.
  const status =
    human?.autoplay && !you
      ? fr.table.autoplayOn
      : human?.replacedByBot
        ? fr.table.replaced
        : human && !human.connected
          ? fr.table.disconnected
          : null;
  const running = deal !== null && deal.phase !== 'finished';
  // The session waits for the players to ask for the next deal: the last one is over.
  const betweenDeals = view.session?.continued != null;
  const lastResult = betweenDeals ? view.session?.history.at(-1)?.result : null;
  return {
    name: seatName(view, seat),
    you,
    tags,
    bid: bid ? fr.bidSaid[bid.contract] : null,
    status,
    isTurn: deal?.turn === seat,
    cards: running && !you ? (deal.handSizes[seat] ?? 0) : null,
    tricks:
      deal?.phase === 'playing' || deal?.phase === 'finished' ? (deal.tricksWon[seat] ?? 0) : null,
    dealScore: lastResult?.perSeat[seat] ?? null,
    ecartTrumps: deal?.taker === seat ? deal.shownEcartTrumps : [],
    calledCard: deal?.taker === seat ? deal.calledCard : null,
    hasBet: view.bets.revealed === null && view.bets.placed.includes(seat),
    betRight: view.bets.revealed?.some((b) => b.seat === seat && b.right) ?? false,
    alone: deal?.taker === seat && deal.knownPartner === 'alone',
  };
}
