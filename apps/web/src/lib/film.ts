import type { Breakdown, Seat, SessionDealRecord } from '@tarot/engine';

/** A title earned in the session, with what earned it. */
export const TITLES = [
  'kamikaze',
  'daredevil',
  'phoenix',
  'wall',
  'discreet',
  'greedy',
  'striker',
  'loyal',
] as const;
export type Title = (typeof TITLES)[number];

export interface Award {
  readonly seat: Seat;
  readonly title: Title;
  /** The figure behind it: a gap, a number of contracts, points won or come back. */
  readonly value: number;
}

export interface FilmScript {
  /** Every seat's running total, from zero, after each deal played. */
  readonly race: readonly (readonly number[])[];
  /** The deal that moved the most points, the first of them when several did. */
  readonly highlight: Breakdown;
  /** One title per seat, never the same twice, but « loyal » for who earned none. */
  readonly awards: readonly Award[];
}

/** What each title rewards at a seat; nothing at zero or below. */
function merits(
  results: readonly Breakdown[],
  race: FilmScript['race'],
  seat: Seat,
): Record<Exclude<Title, 'loyal'>, number> {
  const taken = results.filter((r) => r.taker === seat);
  const failed = taken.filter((r) => !r.made);
  const totals = race.map((step) => step[seat] ?? 0);
  const defended = results.filter((r) => r.taker !== seat && !r.partners.includes(seat));
  const lowest = Math.min(...totals);
  return {
    kamikaze: Math.max(0, ...failed.map((r) => r.gap)),
    daredevil: taken.filter((r) => r.multiplier >= 4).length,
    // Come back from below zero.
    phoenix: lowest < 0 ? (totals.at(-1) ?? 0) - lowest : 0,
    wall: defended.reduce((sum, r) => sum + (r.perSeat[seat] ?? 0), 0),
    discreet: taken.length === 0 ? results.length : 0,
    greedy: taken.length >= 2 ? taken.length : 0,
    striker: Math.max(0, ...results.map((r) => r.perSeat[seat] ?? 0)),
  };
}

/** The points a deal moved from some players to the others. */
const moved = (result: Breakdown) =>
  result.perSeat.reduce((sum, score) => sum + Math.max(0, score), 0);

/** The end-of-session film (AGENTS.md §6), from the score sheet alone; null if nothing was played. */
export function filmScript(
  history: readonly SessionDealRecord[],
  players: number,
): FilmScript | null {
  const results = history.flatMap((record) => (record.result ? [record.result] : []));
  const first = results[0];
  if (!first) return null;
  const race = results.reduce<number[][]>(
    (steps, result) => [
      ...steps,
      result.perSeat.map((score, seat) => (steps.at(-1)?.[seat] ?? 0) + score),
    ],
    [Array.from({ length: players }, () => 0)],
  );
  const highlight = results.reduce((best, r) => (moved(r) > moved(best) ? r : best));
  const earned = Array.from({ length: players }, (_, seat) => merits(results, race, seat));
  const awards: Award[] = [];
  const left = new Set(earned.keys());
  // The rarest first; each goes to whoever deserves it most among those still without one.
  for (const title of TITLES) {
    if (title === 'loyal') continue;
    let best: Award | null = null;
    for (const seat of left) {
      const value = earned[seat]?.[title] ?? 0;
      if (value > (best?.value ?? 0)) best = { seat, title, value };
    }
    if (best) {
      awards.push(best);
      left.delete(best.seat);
    }
  }
  for (const seat of left) awards.push({ seat, title: 'loyal', value: results.length });
  return { race, highlight, awards: awards.sort((a, b) => a.seat - b.seat) };
}
