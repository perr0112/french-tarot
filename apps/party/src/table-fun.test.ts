import { KNOCK_INTERVAL_MS, SNAIL_INTERVAL_MS, type ServerMessage } from '@tarot/protocol';
import { describe, expect, it } from 'vitest';
import { RoomHarness } from './testing/harness';

function table(): RoomHarness {
  const h = new RoomHarness();
  h.join('c0', 'Alice');
  h.join('c1', 'Bob');
  [2, 3].forEach((seat) => h.send('c0', { type: 'setBot', seat, level: 'medium' }));
  h.send('c0', { type: 'start' });
  return h;
}

const of = (h: RoomHarness, connection: string, type: ServerMessage['type']) =>
  h.messages(connection).filter((m) => m.type === type);

/** Everyone plays simply, Alice taking, until `done`. */
function playUntil(h: RoomHarness, done: () => boolean): void {
  for (let step = 0; step < 4000 && !done(); step++) {
    let acted = false;
    for (const c of ['c0', 'c1']) {
      const view = h.view(c);
      const seat = view.you.seat;
      const template = view.deal?.turn === seat ? view.deal?.legalActions[0] : undefined;
      if (!template || view.poigneeShown !== null) continue;
      acted = true;
      if (template.type === 'bid') {
        const contract = c === 'c0' ? 'gardeContre' : 'pass';
        h.send(c, { type: 'action', action: { type: 'bid', contract } });
      } else if (template.type === 'decideChelem')
        h.send(c, { type: 'action', action: { type: 'decideChelem', announce: false } });
      else if (template.type === 'playCard')
        h.send(c, {
          type: 'action',
          action: { type: 'playCard', card: template.cards[0] ?? 'EXC' },
        });
      else throw new Error(`unexpected ${template.type}`);
    }
    if (!acted) h.advance(1000);
  }
  expect(done()).toBe(true);
}

describe('faces', () => {
  it('are kept from the join, given when none was chosen, and changed at will', () => {
    const h = new RoomHarness();
    h.send('c0', { type: 'join', nickname: 'Alice', face: 'girlBun' });
    h.join('c1', 'Bob');
    expect(h.view('c0').seats[0]).toMatchObject({ face: 'girlBun' });
    expect(h.view('c0').seats[1]).toMatchObject({ face: 'boyShort' });
    h.send('c1', { type: 'face', face: 'boyCurly' });
    expect(h.view('c0').seats[1]).toMatchObject({ face: 'boyCurly' });
  });
});

describe('a fist on the table', () => {
  it('shakes it for all, the more so as players strike together', () => {
    const h = table();
    h.send('c0', { type: 'knock' });
    h.send('c0', { type: 'knock' });
    h.send('c1', { type: 'knock' });
    expect(of(h, 'c1', 'knock')).toEqual([
      { type: 'knock', seat: 0, power: 1 },
      { type: 'knock', seat: 1, power: 2 },
    ]);
    expect(h.lastPersist).toBe(false);
    h.advance(KNOCK_INTERVAL_MS);
    h.send('c0', { type: 'knock' });
    expect(of(h, 'c1', 'knock')).toHaveLength(3);
  });
});

describe('a snail', () => {
  it('crosses for the player who is thinking, never oneself, one at a time', () => {
    const h = table();
    playUntil(h, () => h.view('c0').deal?.turn === 0 || h.view('c0').deal?.turn === 1);
    const turn = h.view('c0').deal?.turn ?? 0;
    const [thinker, other] = turn === 0 ? ['c0', 'c1'] : ['c1', 'c0'];
    h.send(thinker, { type: 'snail' });
    expect(of(h, 'c0', 'snail')).toHaveLength(0);
    h.send(other, { type: 'snail' });
    h.send(other, { type: 'snail' });
    expect(of(h, 'c0', 'snail')).toEqual([{ type: 'snail', from: 1 - turn, target: turn }]);
    h.advance(SNAIL_INTERVAL_MS);
    h.send(other, { type: 'snail' });
    expect(of(h, 'c0', 'snail')).toHaveLength(2);
  });
});

describe('chalk', () => {
  const line = { type: 'chalk', stroke: 1, points: [[10, 20]] } as const;

  it('goes to the others once the cards are played, never during the bidding', () => {
    const h = table();
    h.send('c0', { ...line, points: [[10, 20]] });
    expect(of(h, 'c1', 'chalk')).toHaveLength(0);
    playUntil(h, () => h.view('c0').deal?.phase === 'playing');
    h.send('c0', { ...line, points: [[10, 20]] });
    expect(of(h, 'c1', 'chalk')).toEqual([
      { type: 'chalk', seat: 0, stroke: 1, points: [[10, 20]] },
    ]);
    expect(of(h, 'c0', 'chalk')).toHaveLength(0);
    expect(h.lastPersist).toBe(false);
  });
});

describe('bets on the contract', () => {
  it('stay secret until the deal is over, then say who was right', () => {
    const h = table();
    h.send('c1', { type: 'bet', made: false });
    expect(h.lastError('c1')).toBe('BET_CLOSED');
    playUntil(h, () => h.view('c0').deal?.phase === 'playing');
    h.send('c1', { type: 'bet', made: false });
    expect(h.view('c0').bets).toEqual({ open: true, placed: [1], mine: null, revealed: null });
    expect(h.view('c1').bets).toEqual({ open: false, placed: [1], mine: false, revealed: null });
    // One bet a deal.
    h.send('c1', { type: 'bet', made: true });
    expect(h.lastError('c1')).toBe('BET_CLOSED');
    // Too late after three tricks.
    const tricks = () => h.view('c0').deal?.tricksWon.reduce((a, b) => a + b, 0) ?? 0;
    playUntil(h, () => tricks() === 3);
    expect(h.view('c0').bets.open).toBe(false);
    playUntil(h, () => h.view('c0').deal?.phase === 'finished');
    const made = h.view('c0').session?.history.at(-1)?.result?.made;
    expect(h.view('c0').bets.revealed).toEqual([{ seat: 1, made: false, right: made === false }]);
    // The next deal starts afresh.
    ['c0', 'c1'].forEach((c) => h.send(c, { type: 'continue' }));
    expect(h.view('c0').bets.placed).toEqual([]);
  });
});
