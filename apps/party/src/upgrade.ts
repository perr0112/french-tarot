import type { Breakdown, Card, DealState, Seat } from '@tarot/engine';
import type { RoomState } from './room';

/** A deal or a result saved before a taker could have two partners (tables of 6 and 7). */
interface Old {
  readonly calledCard?: Card | null;
  readonly partner?: Seat | null;
}

const listOf = <T>(value: T | null | undefined): readonly T[] => (value == null ? [] : [value]);

function upgradeResult(saved: (Breakdown & Old) | null): Breakdown | null {
  if (saved === null || saved.partners !== undefined) return saved;
  const { partner, ...result } = saved;
  return { ...result, partners: listOf(partner) };
}

function upgradeDeal(saved: (DealState & Old) | null): DealState | null {
  if (saved === null || saved.partners !== undefined) return saved;
  const { calledCard, partner, ...deal } = saved;
  return {
    ...deal,
    calledCards: listOf(calledCard),
    partners: listOf(partner),
    result: upgradeResult(saved.result),
  };
}

/** A room as saved, possibly by an earlier version of the server, in today's shape. */
export function upgradeRoom(saved: RoomState): RoomState {
  const { session } = saved;
  return {
    ...saved,
    currentDeal: upgradeDeal(saved.currentDeal),
    session: session && {
      ...session,
      deal: upgradeDeal(session.deal),
      history: session.history.map((line) => ({ ...line, result: upgradeResult(line.result) })),
    },
  };
}
