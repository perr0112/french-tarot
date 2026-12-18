import { ALL_CARDS } from '@tarot/engine';
import { CAT_STAY_MS, CHALK_INTERVAL_MS } from '@tarot/protocol';
import type { RoomView } from '@tarot/protocol';
import { act, fireEvent, render, renderHook, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { FaceIcon, FacePicker } from '../components/Face';
import { storage } from '../net/storage';
import { DOUBLE_PRESS_MS } from '../hooks/useShortcuts';
import { CAT_LEAVE_MS, CAT_PURR_MS, NO_FUN, useTableFun } from '../hooks/useTableFun';
import { dealWith, roomView, takes, playOut } from '../testing/views';
import { Table } from './Table';

const hand = ALL_CARDS.slice(0, 18);
const playing = () =>
  playOut(takes(dealWith(hand), 'gardeContre'), [[0, { type: 'decideChelem', announce: false }]]);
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
});

describe('R twice', () => {
  const alone = () => roomView(playing(), 0, { canAbandonDeal: true });

  it('abandons the deal at once, for a player alone with bots', () => {
    const { send } = show(alone());
    press('r');
    expect(send).not.toHaveBeenCalled();
    press('R');
    expect(send.mock.calls).toEqual([[{ type: 'abandonDeal' }]]);
    press('r');
    expect(send).toHaveBeenCalledOnce();
  });

  it('does nothing when too slow, held down, or with another key between', () => {
    vi.useFakeTimers();
    const { send } = show(alone());
    press('r');
    vi.advanceTimersByTime(DOUBLE_PRESS_MS + 1);
    press('r');
    fireEvent.keyDown(window, { key: 'r', repeat: true });
    press('x');
    press('r');
    expect(send).not.toHaveBeenCalled();
  });

  it('is neither heard nor listed with another player at the table', () => {
    const { send } = show();
    press('r');
    press('r');
    expect(send).not.toHaveBeenCalled();
    press('?');
    expect(screen.queryByText('Appuyer deux fois pour redonner')).toBeNull();
  });

  it('is listed when allowed', () => {
    show(alone());
    press('?');
    expect(screen.getByText('Appuyer deux fois pour redonner')).toBeTruthy();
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
          snails: [{ id: 1, target: 0 }],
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

describe('the cat', () => {
  const withCat = (mood: 'sitting' | 'purring' | 'leaving') => {
    const send = vi.fn();
    render(
      <Table
        view={roomView(playing())}
        send={send}
        fun={{ ...NO_FUN, cat: { mood, seat: mood === 'sitting' ? null : 2, strokes: 1 } }}
      />,
    );
    return send;
  };

  it('is stroked by a click, sent away by « Ouste »', () => {
    const send = withCat('sitting');
    fireEvent.click(screen.getByRole('button', { name: 'Caresser le chat' }));
    fireEvent.click(screen.getByRole('button', { name: 'Ouste' }));
    expect(send.mock.calls).toEqual([
      [{ type: 'cat', act: 'pet' }],
      [{ type: 'cat', act: 'shoo' }],
    ]);
  });

  it('says who strokes it, and is let go when it leaves', () => {
    withCat('purring');
    expect(screen.getByText('Bob caresse le chat : il ronronne')).toBeTruthy();
    withCat('leaving');
    expect(screen.getByText('Bob chasse le chat')).toBeTruthy();
  });
});

describe('the cat as the room tells of it', () => {
  it('comes, purrs a moment, and goes by itself', () => {
    vi.useFakeTimers();
    const { result } = renderHook(() => useTableFun());
    act(() => result.current.onCat('purrs', 1));
    expect(result.current.fun.cat).toBeNull();
    act(() => result.current.onCat('comes', null));
    act(() => result.current.onCat('purrs', 1));
    expect(result.current.fun.cat?.mood).toBe('purring');
    act(() => void vi.advanceTimersByTime(CAT_PURR_MS));
    expect(result.current.fun.cat?.mood).toBe('sitting');
    act(() => void vi.advanceTimersByTime(CAT_STAY_MS));
    expect(result.current.fun.cat?.mood).toBe('leaving');
    act(() => void vi.advanceTimersByTime(CAT_LEAVE_MS));
    expect(result.current.fun.cat).toBeNull();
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

describe('the legendary face', () => {
  it('is drawn apart, and never among the faces to choose', () => {
    const { container } = render(<FaceIcon face="legendary" />);
    expect(container.querySelector('[data-face="legendary"]')).toBeTruthy();
    render(<FacePicker value="legendary" onChange={vi.fn()} />);
    expect(screen.getAllByRole('button')).toHaveLength(4);
  });

  it('is put on and taken off, the face chosen before coming back', () => {
    storage.saveFace('girlLong');
    expect(storage.toggleLegendary()).toBe('legendary');
    expect(storage.face()).toBe('legendary');
    expect(storage.toggleLegendary()).toBe('girlLong');
    // Choosing a plain face takes it off too.
    storage.toggleLegendary();
    storage.saveFace('boyCurly');
    expect(storage.face()).toBe('boyCurly');
    localStorage.clear();
  });
});
