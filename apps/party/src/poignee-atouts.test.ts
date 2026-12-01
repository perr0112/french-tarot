import { isTrump } from '@tarot/engine';
import { describe, expect, it } from 'vitest';
import { RoomHarness } from './testing/harness';
import { POIGNEE_PAUSE_MS } from '@tarot/protocol';

/** Alice and two bots, the second deal holding `trumps` trumps in Alice's hand. */
function tableWithTrumps(trumps: number): RoomHarness {
  const h = new RoomHarness();
  h.hostCode = 'secret';
  h.join('c0', 'Alice');
  h.send('c0', { type: 'configure', options: { players: 3 } });
  [1, 2].forEach((seat) => h.send('c0', { type: 'setBot', seat, level: 'easy' }));
  h.send('c0', { type: 'start' });
  h.send('c0', { type: 'code', code: 'secret', trumps });
  return h;
}

/** Plays Alice simply, and on to the next deal, until `done`. */
function playUntil(h: RoomHarness, done: () => boolean): void {
  for (let step = 0; step < 3000 && !done(); step++) {
    const view = h.view('c0');
    if (view.session?.continued && !view.session.continued.includes(0)) {
      h.send('c0', { type: 'continue' });
      continue;
    }
    const template = view.deal?.turn === 0 ? view.deal.legalActions[0] : undefined;
    if (!template || view.poigneeShown !== null) h.advance(1000);
    else if (template.type === 'bid') {
      // Alice takes the chosen deal, whatever the bots say; she passes in the others.
      const contract = view.session?.history.length === 1 ? 'gardeContre' : 'pass';
      h.send('c0', { type: 'action', action: { type: 'bid', contract } });
    } else if (template.type === 'decideChelem')
      h.send('c0', { type: 'action', action: { type: 'decideChelem', announce: false } });
    else if (template.type === 'playCard')
      h.send('c0', {
        type: 'action',
        action: { type: 'playCard', card: template.cards[0] ?? 'EXC' },
      });
    else throw new Error(`unexpected ${template.type}`);
  }
  expect(done()).toBe(true);
}

describe('the host code with a number of trumps', () => {
  it('gives exactly that many in the next deal, and tells only the sender', () => {
    const h = tableWithTrumps(17);
    expect(h.messages('c0')).toContainEqual({ type: 'code', accepted: true });
    playUntil(
      h,
      () => h.view('c0').session?.history.length === 1 && h.view('c0').session?.continued === null,
    );
    expect(h.view('c0').deal?.hand.filter(isTrump)).toHaveLength(17);
  });

  it('is refused above the size of a hand, and with a wrong code', () => {
    const h = new RoomHarness();
    h.hostCode = 'secret';
    h.join('c0', 'Alice');
    [1, 2, 3].forEach((seat) => h.send('c0', { type: 'setBot', seat, level: 'easy' }));
    h.send('c0', { type: 'start' });
    h.send('c0', { type: 'code', code: 'secret', trumps: 19 });
    h.send('c0', { type: 'code', code: 'wrong', trumps: 4 });
    expect(h.messages('c0').filter((m) => m.type === 'code')).toEqual([
      { type: 'code', accepted: false },
      { type: 'code', accepted: false },
    ]);
  });
});

describe('a poignée declared', () => {
  it('holds the game for everyone, bots too, while it is shown', () => {
    const h = tableWithTrumps(18);
    const dealt = () =>
      h.view('c0').session?.history.length === 1 && h.view('c0').session?.continued === null;
    playUntil(
      h,
      () => dealt() && h.view('c0').deal?.phase === 'playing' && h.view('c0').deal?.turn === 0,
    );
    const template = h.view('c0').deal?.legalActions[0];
    if (template?.type !== 'playCard' || !template.poignee) throw new Error('no poignée offered');
    const size = template.poignee.levels[0]?.size ?? 0;
    const shown = template.poignee.eligible.filter(isTrump).slice(0, size);
    h.send('c0', {
      type: 'action',
      action: { type: 'playCard', card: template.cards[0] ?? 'EXC', poignee: shown },
    });
    const cards = () => h.view('c0').deal?.handSizes;
    const before = cards();
    expect(h.view('c0').poigneeShown).toBe(0);
    h.send('c0', { type: 'action', action: { type: 'playCard', card: 'T01' } });
    expect(h.lastError('c0')).toBe('POIGNEE_SHOWN');
    h.advance(POIGNEE_PAUSE_MS - 1);
    expect(cards()).toEqual(before);
    expect(h.view('c0').poigneeShown).toBe(0);
    // Over: the room says so by itself, and the game goes on.
    h.advance(1);
    expect(h.view('c0').poigneeShown).toBeNull();
    h.advance(4000);
    expect(cards()).not.toEqual(before);
  });
});
