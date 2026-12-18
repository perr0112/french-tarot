import { applyAction, createDeal, variantFor, type DealState, type Seat } from '@tarot/engine';
import { DEFAULT_ROOM_OPTIONS, type RoomView } from '@tarot/protocol';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { seatFacts } from '../lib/seatFacts';
import { roomView } from '../testing/views';
import { Lobby } from './Lobby';
import { Table } from './Table';

type Act = Parameters<typeof applyAction>[2];
const act = (deal: DealState, seat: Seat, action: Act): DealState => {
  const result = applyAction(deal, seat, action);
  if (!result.ok) throw new Error(result.error.code);
  return result.state;
};

/** A deal of seven where seat 0 took a garde sans and is to call. */
function calling(): DealState {
  let deal = createDeal({ players: 7, dealer: 6, seed: 3 });
  for (let seat = 0; seat < 7; seat++)
    deal = act(deal, seat, { type: 'bid', contract: seat === 0 ? 'gardeSans' : 'pass' });
  return deal;
}

const seven = (deal: DealState): RoomView => {
  const view = roomView(deal);
  const [me] = view.seats;
  if (!me) throw new Error('no seat');
  return {
    ...view,
    options: { ...DEFAULT_ROOM_OPTIONS, players: 7 },
    seats: [
      me,
      ...[1, 2, 3, 4, 5, 6].map((number) => ({ kind: 'bot', level: 'easy', number }) as const),
    ],
    session: view.session && { ...view.session, totals: Array(7).fill(0) as number[] },
  };
};

describe('a table of seven', () => {
  it('calls two cards one after the other, the first staying in place, disabled', () => {
    const send = vi.fn();
    const deal = calling();
    const { rerender } = render(<Table view={seven(deal)} send={send} />);
    const panel = () => within(screen.getByRole('region', { name: /^Appelez/ }));
    const names = () =>
      panel()
        .getAllByRole('button')
        .map((b) => b.textContent);
    const before = names();
    expect(before).toHaveLength(8);
    expect(before.slice(0, 4).every((name) => name?.startsWith('Roi'))).toBe(true);
    expect(before.slice(4).every((name) => name?.startsWith('Dame'))).toBe(true);
    fireEvent.click(panel().getByRole('button', { name: 'Roi de cœur' }));
    expect(send).toHaveBeenCalledWith({
      type: 'action',
      action: { type: 'callKing', card: 'H14' },
    });

    rerender(<Table view={seven(act(deal, 0, { type: 'callKing', card: 'H14' }))} send={send} />);
    expect(screen.getByRole('region', { name: 'Appelez la deuxième carte' })).toBeTruthy();
    expect(names()).toEqual(before);
    expect(panel().getByRole('button', { name: 'Roi de cœur' })).toHaveProperty('disabled', true);
    expect(panel().getByRole('button', { name: 'Dame de cœur' })).toHaveProperty('disabled', false);
  });

  it('shows both called cards at the taker, and no partner before they are seen', () => {
    const deal = act(act(calling(), 0, { type: 'callKing', card: 'H14' }), 0, {
      type: 'callKing',
      card: 'D13',
    });
    const view = seven({ ...deal, hands: deal.hands.map((h, s) => (s === 0 ? [] : h)) });
    expect(seatFacts(view, 0)).toMatchObject({ calledCards: ['H14', 'D13'], alone: false });
    render(<Table view={view} send={vi.fn()} />);
    expect(screen.getByRole('group', { name: /Roi de cœur et Dame de carreau/ })).toBeTruthy();
    expect(screen.queryByText(/Partenaire/)).toBeNull();
  });
});

describe('the lobby', () => {
  it('offers three to seven players, with the sides when there are partners', () => {
    const send = vi.fn();
    render(<Lobby view={roomView(null, 0, { phase: 'lobby', session: null })} send={send} />);
    const players = screen.getByRole('combobox', { name: 'Joueurs' });
    expect(
      within(players)
        .getAllByRole('option')
        .map((o) => o.textContent),
    ).toEqual(['3', '4', '5 (2 contre 3)', '6 (2 contre 4)', '7 (3 contre 4)']);
    fireEvent.change(players, { target: { value: '7' } });
    expect(send).toHaveBeenCalledWith({ type: 'configure', options: { players: 7 } });
    expect(variantFor(7).chienSize).toBe(1);
  });
});
