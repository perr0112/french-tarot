import { ALL_CARDS } from '@tarot/engine';
import { CHALK_INTERVAL_MS } from '@tarot/protocol';
import type { RoomView } from '@tarot/protocol';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { FacePicker } from '../components/Face';
import { NO_FUN } from '../hooks/useTableFun';
import { dealWith, roomView, takes, playOut } from '../testing/views';
import { Table } from './Table';

const hand = ALL_CARDS.slice(0, 18);
const playing = () =>
  playOut(takes(dealWith(hand), 'gardeContre'), [[0, { type: 'decideChelem', announce: false }]]);
const bets = (change: Partial<RoomView['bets']>): Partial<RoomView> => ({
  bets: { open: false, placed: [], mine: null, revealed: null, ...change },
});

function show(view: RoomView = roomView(playing())) {
  const send = vi.fn();
  const { container } = render(<Table view={view} send={send} />);
  return { send, container };
}
const press = (key: string) => fireEvent.keyDown(window, { key });

afterEach(() => vi.useRealTimers());

describe("the table's keys", () => {
  it('strike the table and send a snail', () => {
    const { send } = show();
    press('t');
    press('E');
    expect(send.mock.calls).toEqual([[{ type: 'knock' }], [{ type: 'snail' }]]);
  });

  it('do nothing with a modifier, held down, or while typing', () => {
    const { send } = show();
    fireEvent.keyDown(window, { key: 't', ctrlKey: true });
    fireEvent.keyDown(window, { key: 't', repeat: true });
    const input = document.body.appendChild(document.createElement('input'));
    fireEvent.keyDown(input, { key: 't' });
    input.remove();
    expect(send).not.toHaveBeenCalled();
  });

  it('list themselves with ?, closed by Escape', () => {
    show();
    press('?');
    const list = screen.getByRole('region', { name: 'Raccourcis clavier' });
    fireEvent.keyDown(list, { key: 'Escape' });
    expect(screen.queryByRole('region', { name: 'Raccourcis clavier' })).toBeNull();
  });

  it('bet in secret, then say the bet is placed', () => {
    const { send } = show(roomView(playing(), 0, bets({ open: true })));
    press('p');
    fireEvent.click(screen.getByRole('button', { name: 'Chuté' }));
    expect(send).toHaveBeenCalledWith({ type: 'bet', made: false });
  });

  it('say when the bets are closed', () => {
    show();
    press('p');
    expect(screen.getByText(/trois premiers plis/)).toBeTruthy();
  });

  it('crown the right bets once revealed', () => {
    show(roomView(playing(), 0, bets({ revealed: [{ seat: 2, made: true, right: true }] })));
    expect(screen.getByRole('img', { name: 'Pari gagné' })).toBeTruthy();
  });
});

describe('chalk', () => {
  it('draws only while C is held, in batches', () => {
    vi.useFakeTimers();
    const { send, container } = show();
    const mat = () => container.querySelector('[data-chalk]') as SVGSVGElement;
    expect(mat().dataset.chalk).toBe('off');
    press('c');
    expect(mat().dataset.chalk).toBe('on');
    vi.spyOn(mat(), 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 100, 100));
    fireEvent.pointerDown(mat(), { clientX: 10, clientY: 10 });
    fireEvent.pointerMove(mat(), { clientX: 20, clientY: 30 });
    act(() => void vi.advanceTimersByTime(CHALK_INTERVAL_MS));
    expect(send).toHaveBeenCalledOnce();
    expect(send.mock.calls[0]?.[0]).toMatchObject({ type: 'chalk' });
    fireEvent.keyUp(window, { key: 'c' });
    expect(mat().dataset.chalk).toBe('off');
  });

  it('is never offered during the bidding', () => {
    const { container } = show(roomView(dealWith(hand)));
    press('c');
    expect(container.querySelector('[data-chalk="on"]')).toBeNull();
  });
});

describe('what the others do', () => {
  it('shows the fist, the snail and the chalk', () => {
    const { container } = render(
      <Table
        view={roomView(playing())}
        send={vi.fn()}
        fun={{
          ...NO_FUN,
          knocks: [{ id: 1, seat: 2, power: 1 }],
          snails: [{ id: 1, from: 2, target: 0 }],
          chalk: [
            {
              id: 1,
              seat: 2,
              points: [
                [0, 0],
                [10, 10],
              ],
            },
          ],
        }}
      />,
    );
    expect(screen.getByText('Bob tape du poing sur la table')).toBeTruthy();
    expect(container.querySelector('[data-snail]')?.textContent).toBe('Alice');
    expect(container.querySelectorAll('[data-chalk] polyline')).toHaveLength(1);
  });
});

describe('the faces', () => {
  it('are four, the chosen one pressed', () => {
    const onChange = vi.fn();
    render(<FacePicker value="girlBun" onChange={onChange} />);
    expect(screen.getAllByRole('button')).toHaveLength(4);
    expect(
      screen.getByRole('button', { name: 'Fille au chignon' }).getAttribute('aria-pressed'),
    ).toBe('true');
    fireEvent.click(screen.getByRole('button', { name: 'Garçon aux cheveux bouclés' }));
    expect(onChange).toHaveBeenCalledWith('boyCurly');
  });
});
