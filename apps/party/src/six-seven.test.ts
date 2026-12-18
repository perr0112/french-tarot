import type { PlayerCount } from '@tarot/engine';
import { describe, expect, it } from 'vitest';
import type { RoomState } from './room';
import { RoomHarness } from './testing/harness';
import { upgradeRoom } from './upgrade';

function table(players: PlayerCount, deals = 2): RoomHarness {
  const h = new RoomHarness();
  h.join('c0', 'Alice');
  h.send('c0', { type: 'configure', options: { players, deals, botSpeed: 'fast' } });
  for (let seat = 1; seat < players; seat++)
    h.send('c0', { type: 'setBot', seat, level: seat % 2 ? 'medium' : 'hard' });
  h.send('c0', { type: 'start' });
  return h;
}

function playOn(h: RoomHarness, until: () => boolean): void {
  h.send('c0', { type: 'autoplay', on: true });
  for (let i = 0; i < 4000 && !until(); i++) h.advance(500);
  expect(until()).toBe(true);
}

describe.each([6, 7] as const)('a table of %i', (players) => {
  it('seats everyone and plays a session to its end', () => {
    const h = table(players);
    expect(h.view('c0').seats).toHaveLength(players);
    playOn(h, () => h.view('c0').phase === 'finished');
    const { session } = h.view('c0');
    expect(session?.totals).toHaveLength(players);
    expect(session?.totals.reduce((a, b) => a + b, 0)).toBe(0);
    expect(session?.played).toBe(2);
  });
});

/** The room as the server saved it when a deal had one called card and one partner at most. */
function asSavedBefore(room: RoomState): RoomState {
  const text = JSON.stringify(room, (key, value: unknown) => {
    if (value === null || typeof value !== 'object' || !('partners' in value)) return value;
    const { partners, calledCards, ...rest } = value as Record<string, unknown[]>;
    return {
      ...rest,
      partner: partners?.[0] ?? null,
      ...(calledCards ? { calledCard: calledCards[0] ?? null } : {}),
    };
  });
  return JSON.parse(text) as RoomState;
}

describe('a room saved by an earlier version', () => {
  it('goes on where it was', () => {
    const h = table(5);
    playOn(
      h,
      () => (h.view('c0').session?.played ?? 0) === 1 && h.view('c0').deal?.phase === 'playing',
    );
    const old = asSavedBefore(h.room);
    expect(JSON.stringify(old)).not.toContain('partners');
    const upgraded = upgradeRoom(old);
    expect(upgraded).toEqual(h.room);
    expect(upgradeRoom(upgraded)).toEqual(upgraded);
    h.room = upgraded;
    playOn(h, () => h.view('c0').phase === 'finished');
  });

  it('may be a lobby, with nothing to bring up to date', () => {
    const { room } = new RoomHarness();
    expect(upgradeRoom(room)).toEqual(room);
  });
});
