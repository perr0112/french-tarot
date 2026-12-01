import { CAT_GAP_MS, CAT_PET_INTERVAL_MS, CAT_STAY_MS, type ServerMessage } from '@tarot/protocol';
import { describe, expect, it } from 'vitest';
import { RoomHarness } from './testing/harness';

const cats = (h: RoomHarness, connection: string) =>
  h
    .messages(connection)
    .filter((m): m is Extract<ServerMessage, { type: 'cat' }> => m.type === 'cat');

/** Two players, both on autoplay, so the deals go on by themselves. */
function table(): RoomHarness {
  const h = new RoomHarness();
  h.join('c0', 'Alice');
  h.join('c1', 'Bob');
  [2, 3].forEach((seat) => h.send('c0', { type: 'setBot', seat, level: 'easy' }));
  h.send('c0', { type: 'start' });
  ['c0', 'c1'].forEach((c) => h.send(c, { type: 'autoplay', on: true }));
  return h;
}
/** Until the cat comes; never before its time. */
function untilCat(h: RoomHarness): void {
  const seen = cats(h, 'c0').length;
  for (let i = 0; i < 4000 && cats(h, 'c0').length === seen; i++) h.advance(250);
  expect(cats(h, 'c0').length).toBe(seen + 1);
}

describe('the cat', () => {
  it('comes for the whole table, now and then, while cards are played', () => {
    const h = table();
    untilCat(h);
    expect(h.now).toBeGreaterThanOrEqual(CAT_GAP_MS);
    expect(h.room.currentDeal?.phase).toBe('playing');
    expect(cats(h, 'c1')).toEqual([{ type: 'cat', event: 'comes', seat: null }]);
    // Not again before its gap.
    h.advance(CAT_GAP_MS / 2);
    expect(cats(h, 'c0')).toHaveLength(1);
  });

  it('purrs when stroked, seen by all, not at every click', () => {
    const h = table();
    untilCat(h);
    h.send('c1', { type: 'cat', act: 'pet' });
    h.send('c1', { type: 'cat', act: 'pet' });
    expect(cats(h, 'c0').slice(1)).toEqual([{ type: 'cat', event: 'purrs', seat: 1 }]);
    expect(h.lastPersist).toBe(false);
    h.now += CAT_PET_INTERVAL_MS;
    h.send('c0', { type: 'cat', act: 'pet' });
    expect(cats(h, 'c1').at(-1)).toEqual({ type: 'cat', event: 'purrs', seat: 0 });
  });

  it('runs away when shooed, once', () => {
    const h = table();
    untilCat(h);
    h.send('c0', { type: 'cat', act: 'shoo' });
    h.send('c1', { type: 'cat', act: 'shoo' });
    h.send('c1', { type: 'cat', act: 'pet' });
    expect(cats(h, 'c1').slice(1)).toEqual([{ type: 'cat', event: 'leaves', seat: 0 }]);
  });

  it('is gone by itself after a while: nothing more to stroke', () => {
    const h = table();
    untilCat(h);
    h.now += CAT_STAY_MS;
    h.send('c0', { type: 'cat', act: 'pet' });
    expect(cats(h, 'c0')).toHaveLength(1);
  });

  it('changes nothing in the game', () => {
    const h = table();
    untilCat(h);
    const before = JSON.stringify(h.room.session);
    h.send('c0', { type: 'cat', act: 'pet' });
    h.send('c0', { type: 'cat', act: 'shoo' });
    expect(JSON.stringify(h.room.session)).toBe(before);
  });
});
