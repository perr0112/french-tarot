import { describe, expect, it } from 'vitest';
import {
  applyAction,
  applySessionAction,
  createDeal,
  createSession,
  getDealReview,
  getLegalActions,
  type DealState,
  type SessionAction,
  type SessionState,
} from './index';
import { randomAction, choices } from './testing/random-player';

function apply(session: SessionState, action: SessionAction): SessionState {
  const result = applySessionAction(session, action);
  if (!result.ok) throw new Error(`${JSON.stringify(action)}: ${result.error.code}`);
  return result.session;
}

/** Plays the current deal to its end with random legal actions. */
function finishDeal(session: SessionState, seed: number): SessionState {
  const pick = choices(seed);
  let s = session;
  while (s.deal !== null) {
    const seat = s.deal.turn as number;
    const [template] = getLegalActions(s.deal, seat);
    if (!template) throw new Error('stuck');
    s = apply(s, { type: 'play', seat, action: randomAction(template, pick) });
  }
  return s;
}

const allPass = (session: SessionState): SessionState =>
  [1, 2, 3, 0]
    .map((i) => (session.dealer + i) % 4)
    .reduce(
      (s, seat) => apply(s, { type: 'play', seat, action: { type: 'bid', contract: 'pass' } }),
      session,
    );

/** A seed whose deal (dealer 0) is cancelled by a petit sec, found through the public API. */
const petitSecSeed = (() => {
  for (let seed = 0; seed < 100_000; seed++) {
    if (createDeal({ players: 4, dealer: 0, seed }).phase === 'cancelled') return seed;
  }
  throw new Error('no petit sec seed found');
})();

describe('session', () => {
  const fresh = createSession({ players: 4, deals: 2, dealer: 0 });

  it('waits for the first deal', () => {
    expect(fresh).toMatchObject({
      phase: 'waitingForDeal',
      dealer: 0,
      deal: null,
      played: 0,
      totals: [0, 0, 0, 0],
    });
    expect(
      applySessionAction(fresh, {
        type: 'play',
        seat: 1,
        action: { type: 'bid', contract: 'pass' },
      }),
    ).toEqual({
      ok: false,
      error: { code: 'NO_DEAL_IN_PROGRESS' },
    });
  });

  it('deals with the given seed and the current dealer', () => {
    const session = apply(fresh, { type: 'deal', seed: 99 });
    expect(session.deal).toEqual(createDeal({ players: 4, dealer: 0, seed: 99 }));
    expect(applySessionAction(session, { type: 'deal', seed: 1 })).toEqual({
      ok: false,
      error: { code: 'DEAL_IN_PROGRESS' },
    });
  });

  it('passes on the engine error of an illegal action, leaving the session unchanged', () => {
    const session = apply(fresh, { type: 'deal', seed: 99 });
    const outOfTurn = (session.deal?.turn ?? 0) === 2 ? 3 : 2;
    expect(
      applySessionAction(session, {
        type: 'play',
        seat: outOfTurn,
        action: { type: 'bid', contract: 'pass' },
      }),
    ).toEqual({ ok: false, error: { code: 'NOT_YOUR_TURN' } });
  });

  it('records a deal where everyone passes without counting it, and moves the dealer on', () => {
    const dealt = apply(fresh, { type: 'deal', seed: 99 });
    if (dealt.deal?.phase !== 'bidding') return;
    const session = allPass(dealt);
    expect(session).toMatchObject({
      phase: 'waitingForDeal',
      dealer: 1,
      played: 0,
      totals: [0, 0, 0, 0],
    });
    expect(session.history).toEqual([
      { dealer: 0, cancelled: { reason: 'allPassed' }, result: null },
    ]);
  });

  it('records a petit sec the same way, the next dealer redealing', () => {
    const session = apply(fresh, { type: 'deal', seed: petitSecSeed });
    expect(session).toMatchObject({ phase: 'waitingForDeal', dealer: 1, played: 0, deal: null });
    expect(session.history[0]).toMatchObject({ dealer: 0, cancelled: { reason: 'petitSec' } });
  });

  it('adds a finished deal to the totals and ends after the agreed number of played deals', () => {
    let session = fresh;
    let seed = 1;
    while (session.phase !== 'finished') {
      session = finishDeal(apply(session, { type: 'deal', seed: seed++ }), seed);
    }
    expect(session.played).toBe(2);
    const played = session.history.filter((h) => h.result !== null);
    expect(played).toHaveLength(2);
    const expected = [0, 1, 2, 3].map((seat) =>
      played.reduce((sum, h) => sum + (h.result?.perSeat[seat] ?? 0), 0),
    );
    expect(session.totals).toEqual(expected);
    expect(session.dealer).toBe(session.history.length % 4);
    expect(applySessionAction(session, { type: 'deal', seed: 5 })).toEqual({
      ok: false,
      error: { code: 'SESSION_OVER' },
    });
  });

  it('rotates the dealer and keeps zero-sum totals in 5 players', () => {
    let session = createSession({ players: 5, deals: 2, dealer: 4 });
    session = finishDeal(apply(session, { type: 'deal', seed: 3 }), 3);
    expect(session.dealer).toBe(0);
    expect(session.history[0]?.dealer).toBe(4);
    expect(session.totals).toHaveLength(5);
    expect(session.totals.reduce((a, b) => a + b, 0)).toBe(0);
  });
});

describe('abandoning the deal in progress', () => {
  const fresh = createSession({ players: 4, deals: 2, dealer: 0 });

  it('replaces it with a new one from the same dealer, leaving no trace on the score sheet', () => {
    const started = apply(apply(fresh, { type: 'deal', seed: 1 }), {
      type: 'play',
      seat: 1,
      action: { type: 'bid', contract: 'pass' },
    });
    const abandoned = apply(started, { type: 'abandon', seed: 2 });
    expect(abandoned.deal).toEqual(createDeal({ players: 4, dealer: 0, seed: 2 }));
    expect(abandoned).toMatchObject({ phase: 'dealing', dealer: 0, played: 0, history: [] });
  });

  it('records the new deal like any other when a petit sec cancels it', () => {
    const abandoned = apply(apply(fresh, { type: 'deal', seed: 1 }), {
      type: 'abandon',
      seed: petitSecSeed,
    });
    expect(abandoned).toMatchObject({ deal: null, dealer: 1, played: 0 });
    expect(abandoned.history).toEqual([
      { dealer: 0, result: null, cancelled: expect.objectContaining({ reason: 'petitSec' }) },
    ]);
  });

  it('is refused with no deal in progress', () => {
    expect(applySessionAction(fresh, { type: 'abandon', seed: 2 })).toMatchObject({
      ok: false,
      error: { code: 'NO_DEAL_IN_PROGRESS' },
    });
  });
});

describe('playing the same deal again', () => {
  const fresh = createSession({ players: 4, deals: 2, dealer: 0 });
  const dealt = apply(fresh, { type: 'deal', seed: 1 });
  const same = (session: SessionState) => session.deal?.hands.map((hand) => [...hand].sort());

  it('starts the deal in progress again', () => {
    const bid = apply(dealt, { type: 'play', seat: 1, action: { type: 'bid', contract: 'garde' } });
    const again = apply(bid, { type: 'replay', deal: bid.deal as DealState });
    expect(again.deal).toMatchObject({ phase: 'bidding', bids: [], dealer: 0, turn: 1 });
    expect(same(again)).toEqual(same(dealt));
    expect(again.history).toEqual([]);
  });

  it('takes the line of a deal played out off the score sheet, even at the session’s end', () => {
    const one = { ...dealt, deals: 1 };
    let last = one.deal as DealState;
    let s: SessionState = one;
    const pick = choices(4);
    while (s.deal !== null) {
      const seat = last.turn as number;
      const [template] = getLegalActions(last, seat);
      const contract = { type: 'bid', contract: 'garde' } as const;
      const action =
        last.phase === 'bidding' && last.bids.length === 0
          ? contract
          : last.phase === 'bidding'
            ? ({ type: 'bid', contract: 'pass' } as const)
            : randomAction(template as NonNullable<typeof template>, pick);
      const result = applyAction(last, seat, action);
      if (!result.ok) throw new Error(result.error.code);
      last = result.state;
      s = apply(s, { type: 'play', seat, action });
    }
    expect(s).toMatchObject({ phase: 'finished', played: 1 });
    expect(getDealReview(one.deal as DealState)).toBeNull();
    expect(getDealReview(last)?.tricks).toHaveLength(18);

    const again = apply(s, { type: 'replay', deal: last });
    expect(again).toMatchObject({
      phase: 'dealing',
      dealer: 0,
      played: 0,
      history: [],
      totals: [0, 0, 0, 0],
    });
    expect(same(again)).toEqual(same(dealt));
  });

  it('is refused with no deal to play again, or one a petit sec would cancel again', () => {
    const refused = { ok: false, error: { code: 'NOTHING_TO_REPLAY' } };
    const deal = dealt.deal as DealState;
    expect(applySessionAction(fresh, { type: 'replay', deal })).toEqual(refused);
    const petitSec = createDeal({ players: 4, dealer: 0, seed: petitSecSeed });
    expect(applySessionAction(dealt, { type: 'replay', deal: petitSec })).toEqual(refused);
  });
});
