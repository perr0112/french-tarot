import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { setAnimations } from '../lib/theme';
import { Final } from '../screens/Final';
import { roomView } from '../testing/views';
import { SCENE_MS } from './Film';

const view = roomView(null, 0, {
  phase: 'finished',
  session: {
    deals: 1,
    played: 1,
    dealer: 0,
    totals: [-756, 252, 252, 252],
    continued: null,
    history: [
      {
        dealer: 3,
        cancelled: null,
        result: {
          contract: 'gardeContre',
          taker: 0,
          partner: null,
          multiplier: 6,
          points: 39,
          oudlers: 0,
          needed: 56,
          made: false,
          gap: 17,
          contractScore: -252,
          petitAuBout: 0,
          poignee: 0,
          chelem: 0,
          dealScore: -252,
          perSeat: [-756, 252, 252, 252],
        },
      },
    ],
  },
});
const scene = (name: string) => screen.queryByRole('heading', { name });

describe('the end-of-session film', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => {
    vi.useRealTimers();
    setAnimations(true);
  });
  const pass = (ms: number) => act(() => void vi.advanceTimersByTime(ms));

  it('plays its four scenes, then leaves the place to the ranking', () => {
    render(<Final view={view} send={vi.fn()} film />);
    expect(scene('Le film de la partie')).toBeTruthy();
    pass(SCENE_MS.opening);
    expect(scene('La course')).toBeTruthy();
    pass(SCENE_MS.race);
    expect(scene('Le moment fort')).toBeTruthy();
    expect(screen.getByText(/Garde contre — Alice/)).toBeTruthy();
    pass(SCENE_MS.highlight);
    expect(screen.getByText('Le Kamikaze')).toBeTruthy();
    pass(SCENE_MS.awards);
    expect(screen.getByRole('list', { name: 'Classement' })).toBeTruthy();
  });

  it('can be passed, and seen again', () => {
    render(<Final view={view} send={vi.fn()} film />);
    fireEvent.click(screen.getByRole('button', { name: 'Passer' }));
    expect(screen.getByRole('list', { name: 'Classement' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Revoir le film' }));
    expect(scene('Le film de la partie')).toBeTruthy();
    fireEvent.keyDown(screen.getByRole('main'), { key: 'Escape' });
    expect(screen.getByRole('list', { name: 'Classement' })).toBeTruthy();
  });

  it('does not play when the page opens on a session already over', () => {
    render(<Final view={view} send={vi.fn()} />);
    expect(screen.getByRole('list', { name: 'Classement' })).toBeTruthy();
  });

  it('is one still page with the animations off, left by hand', () => {
    setAnimations(false);
    render(<Final view={view} send={vi.fn()} film />);
    expect(scene('Le moment fort')).toBeTruthy();
    expect(scene('Les titres')).toBeTruthy();
    pass(60_000);
    expect(scene('Les titres')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Voir le classement' }));
    expect(screen.getByRole('list', { name: 'Classement' })).toBeTruthy();
  });

  it('is kept as a photo, shown on demand', () => {
    render(<Final view={view} send={vi.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: 'Photo souvenir' }));
    const photo = screen.getByRole('img', { name: /^Photo souvenir, .*Alice/ });
    expect(photo.textContent).toContain('Alice');
    expect(photo.textContent).toContain('Le Kamikaze');
    expect(screen.getByRole('button', { name: 'Télécharger la photo' })).toBeTruthy();
  });
});
