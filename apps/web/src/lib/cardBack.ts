import { useSyncExternalStore } from 'react';
import { CARD_BACKS, type CardBackName } from '../cards/backs';

const KEY = 'tarot.back';

function stored(): CardBackName {
  try {
    return CARD_BACKS.find((back) => back === localStorage.getItem(KEY)) ?? 'grimaud';
  } catch {
    return 'grimaud';
  }
}

let current = stored();
const listeners = new Set<() => void>();

/** The back this browser shows on every hidden card (the room never knows it). */
export function setCardBack(next: CardBackName): void {
  current = next;
  try {
    localStorage.setItem(KEY, next);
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
const snapshot = () => current;

export const useCardBack = (): CardBackName => useSyncExternalStore(subscribe, snapshot, snapshot);
