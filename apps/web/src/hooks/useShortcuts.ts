import { useEffect, useRef, useState } from 'react';

export interface Shortcuts {
  readonly onKnock: () => void;
  readonly onSnail: () => void;
  readonly onBet: () => void;
  readonly onHelp: () => void;
}

/** Whether a key pressed there is being typed, not a shortcut. */
const typing = (target: EventTarget | null) =>
  target instanceof HTMLElement &&
  (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName));

/**
 * The table's keys (AGENTS.md §6): T, E, P and ?, and C while it is held (the answer). None
 * while typing, with a modifier, or when `enabled` is false (no seat at the table).
 */
export function useShortcuts(enabled: boolean, shortcuts: Shortcuts): boolean {
  const [chalkHeld, setChalkHeld] = useState(false);
  const latest = useRef(shortcuts);
  useEffect(() => {
    latest.current = shortcuts;
  });
  useEffect(() => {
    if (!enabled) return;
    const down = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey || event.repeat || typing(event.target))
        return;
      const key = event.key.toLowerCase();
      if (key === 't') latest.current.onKnock();
      else if (key === 'e') latest.current.onSnail();
      else if (key === 'p') latest.current.onBet();
      else if (key === '?') latest.current.onHelp();
      else if (key === 'c') setChalkHeld(true);
    };
    const up = (event: KeyboardEvent) => {
      if (event.key.toLowerCase() === 'c') setChalkHeld(false);
    };
    const release = () => setChalkHeld(false);
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    window.addEventListener('blur', release);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
      window.removeEventListener('blur', release);
    };
  }, [enabled]);
  return enabled && chalkHeld;
}
