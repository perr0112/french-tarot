import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { botMoodsOn, setBotMoods } from '../lib/botMoods';
import { isFromBot } from '../net/connection';
import { roomView } from '../testing/views';
import { ThemeMenu } from './ThemeMenu';

afterEach(() => setBotMoods(true));

describe('the bots’ moods', () => {
  it('are turned off and on under « Thème », in this browser', () => {
    render(<ThemeMenu />);
    fireEvent.click(screen.getByRole('button', { name: 'Thème' }));
    const toggle = screen.getByRole('switch', { name: 'Humeurs des Jade' });
    expect(toggle.getAttribute('aria-checked')).toBe('true');
    fireEvent.click(toggle);
    expect(toggle.getAttribute('aria-checked')).toBe('false');
    expect(botMoodsOn()).toBe(false);
    expect(localStorage.getItem('tarot.botMoods')).toBe('off');
  });

  it('are told apart from what players do (seats 1 and 3 are bots)', () => {
    const { seats } = roomView(null);
    expect(isFromBot({ type: 'reaction', seat: 1, emoji: '👏' }, seats)).toBe(true);
    expect(isFromBot({ type: 'reaction', seat: 2, emoji: '👏' }, seats)).toBe(false);
    expect(isFromBot({ type: 'throw', from: 3, to: 0, item: 'tomato' }, seats)).toBe(true);
    expect(isFromBot({ type: 'throw', from: 0, to: 3, item: 'tomato' }, seats)).toBe(false);
    expect(isFromBot({ type: 'knock', seat: 3, power: 1 }, seats)).toBe(true);
    expect(isFromBot({ type: 'snail', target: 0, from: 1 }, seats)).toBe(true);
    expect(isFromBot({ type: 'snail', target: 1 }, seats)).toBe(false);
  });
});
