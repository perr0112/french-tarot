import {
  ALL_CARDS,
  applyAction,
  createDeal,
  createDealFromHands,
  type DealState,
  type PlayerCount,
} from '@tarot/engine';
import { playRandomly } from '@tarot/engine/testing';
import { describe, expect, it } from 'vitest';
import { gestureAt, IMPATIENCE_MS, MOOD_GAP_MS, moodOf, MOODS, type Mood } from './moods';
import { RoomHarness } from './testing/harness';

/** Plays a deal at random, giving each state at which a trick was just completed. */
function tricksOf(players: PlayerCount, seed: number): [DealState, DealState][] {
  const states = Array.from({ length: 100 }, (_, steps) =>
    playRandomly(createDeal({ players, dealer: 0, seed }), seed + 1, steps, true),
  );
  return states.flatMap((after, i) => {
    const before = states[i - 1];
    return before && after.tricks.length > before.tricks.length
      ? [[before, after] as [DealState, DealState]]
      : [];
  });
}
const samples = (players: PlayerCount) =>
  Array.from({ length: 60 }, (_, seed) => tricksOf(players, seed)).flat();

describe('the characters', () => {
  it('differ between the bots of a table, and from one table to another', () => {
    const table = [1, 2, 3, 4].map((n) => moodOf('ABCDEF', n));
    expect(new Set(table).size).toBe(4);
    const first = ['ABCDEF', 'GHJKMN', 'PQRSTU', 'VWXYZ2', '345678'].map((c) => moodOf(c, 1));
    expect(new Set(first).size).toBeGreaterThan(1);
  });

  it('throw a tomato only at the other side, for one’s own Petit', () => {
    const throws = samples(4).flatMap(([before, after]) =>
      [0, 1, 2, 3].flatMap((seat) => {
        const gesture = gestureAt('soreLoser', seat, before, after);
        return gesture?.type === 'throw' ? [{ gesture, seat, after }] : [];
      }),
    );
    expect(throws.length).toBeGreaterThan(0);
    for (const { gesture, seat, after } of throws) {
      const trick = after.tricks.at(-1);
      expect(trick?.cards).toContainEqual({ seat, card: 'T01' });
      expect(gesture).toMatchObject({ from: seat, to: trick?.winner, item: 'tomato' });
      expect(trick?.winner === after.taker).not.toBe(seat === after.taker);
    }
  });

  it('never tell a partner still secret: hidden cards change no gesture', () => {
    let compared = 0;
    const deals = [...samples(5), ...samples(7)];
    for (const [before, after] of deals) {
      if (after.phase !== 'playing') continue;
      const played = after.tricks.flatMap((t) => t.cards.map((p) => p.card));
      if (after.calledCards.every((card) => played.includes(card))) continue;
      compared++;
      for (const mood of MOODS)
        for (const seat of after.hands.keys()) {
          const others = [...after.hands.keys()].map((partner) =>
            gestureAt(
              mood,
              seat,
              { ...before, partners: [partner] },
              { ...after, partners: [partner] },
            ),
          );
          expect(new Set(others.map((g) => JSON.stringify(g))).size).toBe(1);
        }
    }
    expect(compared).toBeGreaterThan(20);
  });

  it('answer the score: a heart for a taker who fails, never for oneself', () => {
    const ends = samples(4).filter(([, after]) => after.phase === 'finished');
    const failed = ends.find(([, after]) => after.result?.made === false);
    const made = ends.find(([, after]) => after.result?.made === true);
    if (!failed || !made) throw new Error('both outcomes are needed');
    const taker = failed[1].taker as number;
    const kind = (seat: number, [before, after]: [DealState, DealState]) =>
      gestureAt('kind', seat, before, after);
    expect(kind((taker + 1) % 4, failed)).toMatchObject({
      type: 'throw',
      to: taker,
      item: 'heart',
    });
    expect(kind(taker, failed)).toBeNull();
    expect(kind(((made[1].taker as number) + 1) % 4, made)).toMatchObject({ emoji: '👏' });
    expect(gestureAt('showOff', taker, ...failed)).toBeNull();
    expect(gestureAt('soreLoser', taker, ...failed)).toMatchObject({ emoji: '😡' });
  });
});

/** A room whose code gives `mood` to one of its three bots, the player at seat 0. */
function tableWith(mood: Mood) {
  const codes = ['ABCDEF', 'GHJKMN', 'PQRSTU', 'VWXYZ2', '345678', 'ABCDEG', 'ABCDEH', 'ABCDEJ'];
  const code = codes.find((c) => [1, 2, 3].some((n) => moodOf(c, n) === mood));
  if (!code) throw new Error(`no code for ${mood}`);
  const h = new RoomHarness(code);
  h.join('c0', 'Alice');
  h.send('c0', { type: 'configure', options: { botSpeed: 'fast' } });
  [1, 2, 3].forEach((seat) => h.send('c0', { type: 'setBot', seat, level: 'easy' }));
  h.send('c0', { type: 'start' });
  return h;
}
const gestures = (h: RoomHarness) =>
  h.messages('c0').filter((m) => ['reaction', 'throw', 'knock', 'snail'].includes(m.type));

/** Puts the player on lead in a deal under way. */
function thinking(h: RoomHarness): void {
  const hands = [0, 1, 2, 3].map((s) => ALL_CARDS.slice(s * 18, s * 18 + 18));
  let deal = createDealFromHands({ hands, chien: ALL_CARDS.slice(72), dealer: 3 });
  for (const action of [
    { type: 'bid', contract: 'gardeContre' },
    { type: 'decideChelem', announce: false },
  ] as const) {
    const result = applyAction(deal, 0, action);
    if (!result.ok) throw new Error(result.error.code);
    deal = result.state;
  }
  const session = h.room.session;
  if (!session) throw new Error('no session');
  h.room = { ...h.room, session: { ...session, deal }, currentDeal: deal, turnSince: h.now };
  // Any command makes the room set its alarm again.
  h.send('c0', { type: 'hacker' });
}

describe('the impatient one', () => {
  it('strikes the table, then sends a snail, and leaves it there for this turn', () => {
    const h = tableWith('impatient');
    thinking(h);
    h.advance((IMPATIENCE_MS[0] ?? 0) - 1);
    expect(gestures(h)).toEqual([]);
    h.advance(1);
    expect(gestures(h)).toMatchObject([{ type: 'knock', power: 1 }]);
    h.advance(10 * 60_000);
    expect(gestures(h)).toMatchObject([{ type: 'knock' }, { type: 'snail', target: 0 }]);
    expect(h.lastPersist).toBe(true);
  });

  it('presses nobody once the player has played in time, or is away', () => {
    const h = tableWith('impatient');
    thinking(h);
    h.disconnect('c0');
    h.advance(60_000);
    expect(gestures(h)).toEqual([]);
  });
});

describe('a table of bots with characters', () => {
  it('keeps its gestures apart within a deal, and lets the bots play on', () => {
    const h = tableWith('showOff');
    h.send('c0', { type: 'autoplay', on: true });
    const times: { at: number; phase: string | undefined }[] = [];
    let seen = 0;
    for (let step = 0; step < 4000 && h.view('c0').phase === 'playing'; step++) {
      h.advance(300);
      const now = gestures(h).length;
      if (now > seen) times.push({ at: h.now, phase: h.view('c0').deal?.phase });
      seen = now;
    }
    expect(h.view('c0').phase).toBe('finished');
    expect(times.length).toBeGreaterThan(3);
    times.forEach(({ at, phase }, i) => {
      const before = times[i - 1];
      if (before && phase === 'playing')
        expect(at - before.at).toBeGreaterThanOrEqual(MOOD_GAP_MS - 300);
    });
  });
});
