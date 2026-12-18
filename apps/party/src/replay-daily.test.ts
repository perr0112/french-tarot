import { createDeal, type Action } from '@tarot/engine';
import { dayOf } from '@tarot/protocol';
import { describe, expect, it } from 'vitest';
import { dailyDeal } from './daily';
import { RoomHarness } from './testing/harness';

/** One player and three bots, `deals` deals, started. */
function alone(deals = 2) {
  const h = new RoomHarness();
  h.join('c0', 'Alice');
  h.send('c0', { type: 'configure', options: { deals, botSpeed: 'fast' } });
  [1, 2, 3].forEach((seat) => h.send('c0', { type: 'setBot', seat, level: 'medium' }));
  h.send('c0', { type: 'start' });
  return h;
}

function daily(now = Date.UTC(2026, 11, 18, 12)) {
  const h = new RoomHarness();
  h.now = now;
  h.send('c0', { type: 'join', nickname: 'Alice', daily: true });
  return h;
}

/** Plays seat 0 with the first legal choice (`bid` when it fits) until the deal is over. */
function finish(h: RoomHarness, bid: 'pass' | 'garde' = 'garde'): void {
  for (let step = 0; step < 400; step++) {
    const view = h.view('c0');
    if (view.phase !== 'playing' || view.session?.continued != null) return;
    const template = view.deal?.legalActions[0];
    if (!template) {
      h.advance(6000);
      continue;
    }
    const action = ((): Action => {
      switch (template.type) {
        case 'bid':
          return { type: 'bid', contract: template.choices.includes(bid) ? bid : 'pass' };
        case 'callKing':
          return { type: 'callKing', card: template.cards[0] ?? 'S14' };
        case 'ecart':
          return { type: 'ecart', cards: template.eligible.slice(0, template.count) };
        case 'decideChelem':
          return { type: 'decideChelem', announce: false };
        case 'playCard':
          return { type: 'playCard', card: template.cards[0] ?? 'EXC' };
      }
    })();
    h.send('c0', { type: 'action', action });
  }
  throw new Error('the deal did not end');
}

const hand = (h: RoomHarness) => [...(h.view('c0').deal?.hand ?? [])].sort();

describe('playing the same deal again', () => {
  it('gives the same cards from the first bid, in mid-deal', () => {
    const h = alone();
    const before = hand(h);
    for (let i = 0; i < 4; i++) h.advance(400);
    h.send('c0', { type: 'replayDeal' });
    expect(hand(h)).toEqual(before);
    expect(h.view('c0').deal).toMatchObject({ phase: 'bidding', bids: [] });
  });

  it('takes the deal back off the score sheet, once the session is over too', () => {
    const h = alone(1);
    const before = hand(h);
    finish(h);
    while (h.view('c0').phase !== 'finished') {
      h.send('c0', { type: 'replayDeal' });
      finish(h);
    }
    expect(h.view('c0').session?.history).toHaveLength(1);
    h.send('c0', { type: 'replayDeal' });
    const view = h.view('c0');
    expect(view).toMatchObject({ phase: 'playing', review: null, replayReady: null });
    expect(view.session).toMatchObject({ played: 0, history: [], totals: [0, 0, 0, 0] });
    expect(hand(h)).toEqual(before);
  });

  it('is refused with another player at the table, and in the lobby', () => {
    const h = new RoomHarness();
    h.join('c0', 'Alice');
    h.send('c0', { type: 'replayDeal' });
    expect(h.lastError('c0')).toBe('REPLAY_NOT_ALLOWED');
    h.join('c1', 'Bob');
    [2, 3].forEach((seat) => h.send('c0', { type: 'setBot', seat, level: 'medium' }));
    h.send('c0', { type: 'start' });
    expect(h.view('c0').canReplayDeal).toBe(false);
    h.send('c0', { type: 'replayDeal' });
    expect(h.lastError('c0')).toBe('REPLAY_NOT_ALLOWED');
  });
});

describe('looking back at a deal', () => {
  it('shows no other hand before the deal is played out, then all of them', () => {
    const h = daily();
    finish(h);
    const views = h.messages('c0').flatMap((m) => (m.type === 'state' ? [m.view] : []));
    const during = views.filter((view) => view.phase === 'playing');
    expect(during.length).toBeGreaterThan(50);
    expect(during.every((view) => view.review === null)).toBe(true);
    const { review } = h.view('c0');
    expect(review?.hands.map((cards) => cards.length)).toEqual([18, 18, 18, 18]);
    expect(review?.tricks).toHaveLength(18);
  });
});

describe('the deal of the day', () => {
  it('changes at midnight in France', () => {
    expect(dayOf(Date.UTC(2026, 11, 18, 22, 59))).toBe('2026-12-18');
    expect(dayOf(Date.UTC(2026, 11, 18, 23, 0))).toBe('2026-12-19');
    expect(dayOf(Date.UTC(2026, 6, 14, 22, 0))).toBe('2026-07-15');
  });

  it('starts at once for who opens the room, alone with three bots', () => {
    const view = daily().view('c0');
    expect(view).toMatchObject({ phase: 'playing', daily: '2026-12-18', canAbandonDeal: false });
    expect(view.options).toMatchObject({ players: 4, deals: 1 });
    expect(view.seats.map((s) => s.kind)).toEqual(['human', 'bot', 'bot', 'bot']);
  });

  it('is not started in a room someone already opened', () => {
    const h = new RoomHarness();
    h.join('c0', 'Alice');
    h.send('c1', { type: 'join', nickname: 'Bob', daily: true });
    expect(h.view('c1')).toMatchObject({ phase: 'lobby', daily: null });
  });

  it('is the same for everyone, bots’ play included, and another the next day', () => {
    const [one, other] = [daily(), daily(Date.UTC(2026, 11, 18, 18))];
    other.send('c0', { type: 'react', emoji: '👏' });
    expect(hand(one)).toEqual(hand(other));
    expect(hand(one)).not.toEqual(hand(daily(Date.UTC(2026, 11, 19, 12))));
    finish(one);
    finish(other);
    expect(one.view('c0').review).toEqual(other.view('c0').review);
    expect(one.view('c0').session?.totals).toEqual(other.view('c0').session?.totals);
  });

  it('is played again only once over, and leads to no other deal', () => {
    const h = daily();
    h.send('c0', { type: 'replayDeal' });
    expect(h.lastError('c0')).toBe('REPLAY_NOT_ALLOWED');
    h.send('c0', { type: 'abandonDeal' });
    expect(h.lastError('c0')).toBe('ABANDON_NOT_ALLOWED');
    finish(h, 'pass');
    expect(h.view('c0').phase).toBe('finished');
    const dealt = [...(h.view('c0').review?.hands[0] ?? hand(h))].sort();
    h.send('c0', { type: 'replayDeal' });
    expect(h.view('c0')).toMatchObject({ phase: 'playing', daily: '2026-12-18' });
    expect(hand(h)).toEqual(dealt);
  });

  it('is never a deal bots would all pass, over a year', () => {
    const days = Array.from({ length: 365 }, (_, i) => dayOf(Date.UTC(2027, 0, 1 + i, 12)));
    const deals = days.map((day) => createDeal({ players: 4, ...dailyDeal(day) }));
    expect(deals.every((deal) => deal.phase === 'bidding')).toBe(true);
    expect(new Set(deals.map((deal) => deal.hands.join())).size).toBe(365);
  });
});
