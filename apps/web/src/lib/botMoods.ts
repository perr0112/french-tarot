import { useSyncExternalStore } from 'react';

const KEY = 'tarot.botMoods';

function stored(): boolean {
  try {
    return localStorage.getItem(KEY) !== 'off';
  } catch {
    return true;
  }
}

let on = stored();
const listeners = new Set<() => void>();

/** Whether this browser shows what the bots do for fun (the room never knows it). */
export const botMoodsOn = (): boolean => on;

export function setBotMoods(next: boolean): void {
  on = next;
  try {
    localStorage.setItem(KEY, next ? 'on' : 'off');
  } catch {
    // Private browsing: the choice lasts this visit only.
  }
  listeners.forEach((listener) => listener());
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

export const useBotMoods = (): boolean => useSyncExternalStore(subscribe, botMoodsOn);
