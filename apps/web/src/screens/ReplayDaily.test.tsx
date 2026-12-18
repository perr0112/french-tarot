import { ALL_CARDS, applyAction, getLegalActions, type DealState } from '@tarot/engine';
import { dayOf, type RoomView } from '@tarot/protocol';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { REVIEW_STEP_MS } from '../components/DealReview';
import { storage } from '../net/storage';
import { dealWith, playOut, roomView, takes } from '../testing/views';
import { Final } from './Final';
import { Home } from './Home';
import { Table } from './Table';

/** A garde sans of seat 0, played out with the first legal card each time. */
function finished(): DealState {
  let deal = playOut(takes(dealWith(ALL_CARDS.slice(0, 18)), 'gardeSans'), [
    [0, { type: 'decideChelem', announce: false }],
  ]);
  while (deal.turn !== null) {
    const [template] = getLegalActions(deal, deal.turn);
    if (template?.type !== 'playCard') throw new Error('not playing');
    const result = applyAction(deal, deal.turn, {
      type: 'playCard',
      card: template.cards[0] ?? 'EXC',
    });
    if (!result.ok) throw new Error(result.error.code);
    deal = result.state;
  }
  return deal;
}
const over = finished();
const score = over.result?.perSeat[0] ?? 0;

const after = (overrides: Partial<RoomView> = {}) =>
  roomView(over, 0, {
    session: {
      deals: 8,
      played: 1,
      dealer: 0,
      totals: [...(over.result?.perSeat ?? [])],
      history: [{ dealer: 3, result: over.result, cancelled: null }],
      continued: [],
    },
    ...overrides,
  });
const click = (name: string) => fireEvent.click(screen.getByRole('button', { name }));

beforeEach(() => localStorage.clear());
afterEach(() => vi.useRealTimers());

describe('looking back at the deal', () => {
  const open = () => {
    render(<Table view={after()} send={vi.fn()} />);
    click('Revoir la donne');
    return screen.getByRole('dialog', { name: 'La donne, cartes sur table' });
  };

  it('shows every hand as dealt, then the tricks one by one', () => {
    const dialog = open();
    const rows = within(dialog).getAllByRole('list')[0] as HTMLElement;
    expect(within(rows).getAllByRole('img')).toHaveLength(72);
    expect(within(dialog).getByText('Les mains distribuées')).toBeTruthy();
    fireEvent.keyDown(dialog, { key: 'ArrowRight' });
    const trick = within(dialog).getByRole('list', { name: 'Pli 1 sur 18' });
    expect(within(trick).getAllByRole('listitem')).toHaveLength(4);
    fireEvent.keyDown(dialog, { key: 'ArrowLeft' });
    expect(within(dialog).getByText('Les mains distribuées')).toBeTruthy();
  });

  it('plays by itself, and stops on the last trick', () => {
    vi.useFakeTimers();
    const dialog = open();
    click('Lecture');
    for (let i = 0; i < 20; i++) act(() => void vi.advanceTimersByTime(REVIEW_STEP_MS));
    expect(within(dialog).getByRole('list', { name: 'Pli 18 sur 18' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Lecture' })).toBeTruthy();
  });

  it('closes with Escape, the table’s keys unheard meanwhile', () => {
    const send = vi.fn();
    render(<Table view={after()} send={send} />);
    click('Revoir la donne');
    const dialog = screen.getByRole('dialog');
    fireEvent.keyDown(dialog, { key: 't' });
    expect(send).not.toHaveBeenCalled();
    fireEvent.keyDown(dialog, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});

describe('playing the same deal again', () => {
  it('is offered after the score, which it asks to erase', () => {
    const send = vi.fn();
    render(<Table view={after({ canReplayDeal: true })} send={send} />);
    click('Rejouer la donne');
    expect(send).not.toHaveBeenCalled();
    click('Rejouer');
    expect(send).toHaveBeenCalledWith({ type: 'replayDeal' });
  });

  it('is offered beside « Redonner » during the deal', () => {
    const send = vi.fn();
    const deal = dealWith(ALL_CARDS.slice(0, 18));
    const view = roomView(deal, 0, { canAbandonDeal: true, canReplayDeal: true });
    render(<Table view={view} send={send} />);
    click('Redonner');
    click('Rejouer la même');
    expect(send.mock.calls).toEqual([[{ type: 'replayDeal' }]]);
  });

  it('is not offered with another player', () => {
    render(<Table view={after()} send={vi.fn()} />);
    expect(screen.queryByRole('button', { name: 'Rejouer la donne' })).toBeNull();
  });
});

describe('the deal of the day', () => {
  const today = dayOf(Date.now());
  const ended = (day = today) => after({ phase: 'finished', daily: day, canReplayDeal: true });

  it('gives the score, to copy, and plays again without asking', async () => {
    const writeText = vi.fn(() => Promise.resolve());
    vi.stubGlobal('navigator', { ...navigator, clipboard: { writeText } });
    const send = vi.fn();
    render(<Final view={ended('2026-12-18')} send={send} />);
    expect(screen.getByText('Donne du jour — 18 décembre')).toBeTruthy();
    expect(screen.getByRole('heading', { name: /^Votre score : / })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Retour au salon' })).toBeNull();
    await act(async () => click('Copier mon score'));
    expect(writeText).toHaveBeenCalledWith(expect.stringContaining('Garde sans — Alice'));
    expect(screen.getByRole('button', { name: 'Score copié' })).toBeTruthy();
    click('Rejouer la donne');
    expect(send).toHaveBeenCalledWith({ type: 'replayDeal' });
    vi.unstubAllGlobals();
  });

  it('keeps the first score only', () => {
    storage.keepDaily({ day: today, score: 1234, summary: 'Petite' });
    render(<Final view={ended()} send={vi.fn()} />);
    expect(storage.daily(today)?.score).toBe(1234);
    expect(score).not.toBe(1234);
    expect(screen.getByText('Score retenu, au premier essai : +1234')).toBeTruthy();
  });

  it('opens a table from home, which then shows the score kept', () => {
    storage.saveNickname('Alice');
    const { unmount } = render(<Home />);
    click('Donne du jour');
    expect(window.location.pathname).toMatch(/^\/salle\//);
    expect(window.history.state).toEqual({ daily: true });
    unmount();
    storage.keepDaily({ day: today, score: -56, summary: 'Petite' });
    render(<Home />);
    expect(screen.getByRole('button', { name: 'Rejouer la donne du jour' })).toBeTruthy();
    expect(screen.getByText('Score retenu, au premier essai : −56')).toBeTruthy();
    window.history.replaceState(null, '', '/');
  });
});
