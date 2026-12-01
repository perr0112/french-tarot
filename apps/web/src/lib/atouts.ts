import { variantFor, type PlayerCount } from '@tarot/engine';
import { fr } from '../strings/fr';

/**
 * Why `tarot.atouts(count, code)` cannot be sent, or null: told here, as the room answers a wrong
 * code and a number too high the same way. `players` is null until the room is known.
 */
export function atoutsProblem(
  count: number,
  code: unknown,
  players: PlayerCount | null,
): string | null {
  if (!Number.isInteger(count) || count < 0 || !code) return fr.code.trumpsUsage;
  const max = players === null ? 21 : Math.min(21, variantFor(players).cardsPerPlayer);
  return count > max ? fr.code.tooManyTrumps(max, players) : null;
}
