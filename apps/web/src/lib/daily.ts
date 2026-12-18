import type { RoomView } from '@tarot/protocol';
import { fr } from '../strings/fr';
import { formatScore } from './cards';
import { seatName } from './names';

/** What a player did on a day's deal (« Donne du jour »): what they compare with friends. */
export interface DailyScore {
  readonly day: string;
  readonly score: number;
  /** The contract and how it went, in words. */
  readonly summary: string;
}

/** The score of the day's deal once it is over; null in any other room, or before. */
export function dailyScoreOf(view: RoomView): DailyScore | null {
  const record = view.session?.history.at(-1);
  if (view.daily === null || view.you.seat === null || !record) return null;
  const { result } = record;
  return {
    day: view.daily,
    score: result?.perSeat[view.you.seat] ?? 0,
    summary: result
      ? `${fr.table.contract(fr.bid[result.contract], seatName(view, result.taker))}. ${
          result.made ? fr.result.made(result.gap) : fr.result.failed(result.gap)
        }.`
      : fr.result.allPassed,
  };
}

/** The day in words (« 18 décembre »), whatever the reader's time zone. */
export const dayName = (day: string): string =>
  new Date(`${day}T12:00:00Z`).toLocaleDateString('fr-FR', {
    day: 'numeric',
    month: 'long',
    timeZone: 'UTC',
  });

/** The text to send to friends: the score, never a card, so as to spoil nothing. */
export const shareText = ({ day, score, summary }: DailyScore): string =>
  [
    fr.daily.shareTitle(dayName(day)),
    summary,
    fr.daily.yours(formatScore(score)),
    window.location.origin,
  ].join('\n');
