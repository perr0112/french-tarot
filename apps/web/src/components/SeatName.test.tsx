import { act, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { roomView } from '../testing/views';
import { HACKER_TICK_MS, SeatName } from './SeatName';

describe('SeatName', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  const view = (hacker: boolean) =>
    roomView(null, 0, {
      seats: [
        {
          kind: 'human',
          face: 'boyShort',
          nickname: 'Alice',
          connected: true,
          replacedByBot: false,
          autoplay: false,
          hacker,
        },
        { kind: 'bot', level: 'medium', number: 1 },
        { kind: 'bot', level: 'medium', number: 2 },
        { kind: 'bot', level: 'easy', number: 3 },
      ],
    });

  it('shows the name as it is, usually', () => {
    render(<SeatName view={view(false)} seat={0} />);
    expect(screen.getByText('Alice')).toBeTruthy();
  });

  it('scrambles every letter of a hacker’s name, in a wandering gradient, yet reads it whole', () => {
    render(<SeatName view={view(true)} seat={0} />);
    const name = screen.getByRole('img', { name: 'Alice' });
    act(() => vi.advanceTimersByTime(HACKER_TICK_MS));
    const scrambled = name.textContent ?? '';
    expect(scrambled).toHaveLength(5);
    expect(scrambled).not.toBe('Alice');
    // Without end and without a pause: every letter changes, and so does the gradient.
    const glyphs = Array.from({ length: 5 }, () => new Set<string>());
    const gradients = new Set<string>();
    const hues = () =>
      [...name.children].map((el) => Number((el as HTMLElement).style.getPropertyValue('--hue')));
    for (let i = 0; i < 100; i++) {
      act(() => vi.advanceTimersByTime(HACKER_TICK_MS));
      [...(name.textContent ?? '')].forEach((glyph, at) => glyphs[at]?.add(glyph));
      gradients.add(hues().join());
      // A gradient, if a loose one: each letter's hue turns on from the last one's.
      hues().forEach((hue, at, all) => {
        const turn = hue - (all[at - 1] ?? hue);
        if (at > 0) expect(turn >= -7 && turn <= 81).toBe(true);
      });
    }
    expect(glyphs.every((seen) => seen.size > 10)).toBe(true);
    expect(gradients.size).toBeGreaterThan(50);
  });
});
