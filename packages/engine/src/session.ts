import { createFavouredDeal } from './favoured';
import { applyAction, type Action } from './actions';
import {
  DEFAULT_DEAL_OPTIONS,
  createDeal,
  nextSeat,
  type CancelReason,
  type DealOptions,
  type DealState,
  type Seat,
} from './deal';
import { failure, type EngineError } from './result';
import { isReplayable, restartDeal } from './review';
import type { Breakdown } from './scoring';
import type { PlayerCount } from './variant';

/** One line of the score sheet: a played deal, or a cancelled one (ADR-0002). */
export interface SessionDealRecord {
  readonly dealer: Seat;
  readonly result: Breakdown | null;
  readonly cancelled: CancelReason | null;
}

/** A series of N played deals at one room, with a cumulative score sheet. */
export interface SessionState {
  readonly players: PlayerCount;
  readonly options: DealOptions;
  /** Number of played deals the session lasts. */
  readonly deals: number;
  readonly phase: 'waitingForDeal' | 'dealing' | 'finished';
  readonly dealer: Seat;
  readonly deal: DealState | null;
  readonly played: number;
  readonly history: readonly SessionDealRecord[];
  readonly totals: readonly number[];
}

export type SessionAction =
  /** `favoured`: the seat dealt an exceptional hand (createFavouredDeal), if any. */
  | {
      readonly type: 'deal';
      readonly seed: number;
      readonly favoured?: Seat;
      /** How many trumps that hand holds exactly, if chosen. */
      readonly favouredTrumps?: number | undefined;
    }
  | { readonly type: 'play'; readonly seat: Seat; readonly action: Action }
  /** Abandons the deal in progress, unrecorded, for a new one from the same dealer (the room's
   * « Redonner », a lone player among bots; CONTEXT.md, Abandoned deal). */
  | { readonly type: 'abandon'; readonly seed: number }
  /** Plays `deal`, the one in progress or the last one over, again from its first bid; once
   * over, its line leaves the score sheet (CONTEXT.md, Replayed deal). */
  | { readonly type: 'replay'; readonly deal: DealState };

export type SessionErrorCode =
  'NO_DEAL_IN_PROGRESS' | 'DEAL_IN_PROGRESS' | 'SESSION_OVER' | 'NOTHING_TO_REPLAY';

export type SessionResult =
  | { readonly ok: true; readonly session: SessionState }
  | { readonly ok: false; readonly error: EngineError | { readonly code: SessionErrorCode } };

export interface CreateSessionInput {
  readonly players: PlayerCount;
  readonly deals: number;
  readonly dealer: Seat;
  readonly options?: DealOptions;
}

export function createSession({
  players,
  deals,
  dealer,
  options,
}: CreateSessionInput): SessionState {
  return {
    players,
    options: options ?? DEFAULT_DEAL_OPTIONS,
    deals,
    phase: 'waitingForDeal',
    dealer,
    deal: null,
    played: 0,
    history: [],
    totals: Array.from({ length: players }, () => 0),
  };
}

const failWith = (code: SessionErrorCode): SessionResult => failure(code);

export function applySessionAction(session: SessionState, action: SessionAction): SessionResult {
  if (action.type === 'replay') return replay(session, action.deal);
  if (session.phase === 'finished') return failWith('SESSION_OVER');
  switch (action.type) {
    case 'deal': {
      if (session.deal !== null) return failWith('DEAL_IN_PROGRESS');
      const input = {
        players: session.players,
        dealer: session.dealer,
        seed: action.seed,
        options: session.options,
      };
      const deal =
        action.favoured === undefined
          ? createDeal(input)
          : createFavouredDeal({
              ...input,
              seat: action.favoured,
              trumps: action.favouredTrumps,
            });
      return { ok: true, session: settle({ ...session, phase: 'dealing', deal }) };
    }
    case 'abandon': {
      if (session.deal === null) return failWith('NO_DEAL_IN_PROGRESS');
      const deal = createDeal({
        players: session.players,
        dealer: session.dealer,
        seed: action.seed,
        options: session.options,
      });
      return { ok: true, session: settle({ ...session, deal }) };
    }
    case 'play': {
      if (session.deal === null) return failWith('NO_DEAL_IN_PROGRESS');
      const result = applyAction(session.deal, action.seat, action.action);
      if (!result.ok) return result;
      return { ok: true, session: settle({ ...session, deal: result.state }) };
    }
  }
}

/** The same deal again, even the last one of a session that is over. */
function replay(session: SessionState, deal: DealState): SessionResult {
  if (!isReplayable(deal.cancelled)) return failWith('NOTHING_TO_REPLAY');
  const again = { ...session, phase: 'dealing', deal: restartDeal(deal) } as const;
  if (session.deal !== null) return { ok: true, session: again };
  const last = session.history.at(-1);
  if (last === undefined) return failWith('NOTHING_TO_REPLAY');
  return {
    ok: true,
    session: {
      ...again,
      dealer: last.dealer,
      played: session.played - (last.result === null ? 0 : 1),
      history: session.history.slice(0, -1),
      totals: session.totals.map((total, seat) => total - (last.result?.perSeat[seat] ?? 0)),
    },
  };
}

/** Closes the current deal if it is over: records it, updates totals, moves the dealer on. */
function settle(session: SessionState): SessionState {
  const deal = session.deal;
  if (deal === null || (deal.phase !== 'finished' && deal.phase !== 'cancelled')) return session;

  const record: SessionDealRecord = {
    dealer: deal.dealer,
    result: deal.result,
    cancelled: deal.cancelled,
  };
  const counted = deal.result !== null;
  const played = session.played + (counted ? 1 : 0);
  const totals = session.totals.map((total, seat) => total + (deal.result?.perSeat[seat] ?? 0));
  return {
    ...session,
    deal: null,
    phase: played >= session.deals ? 'finished' : 'waitingForDeal',
    dealer: nextSeat(session.dealer, session.players),
    played,
    history: [...session.history, record],
    totals,
  };
}
