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
    // Which key holds the chalk: with a modifier, its release may carry another character.
    let chalkCode: string | null = null;
    const release = () => {
      chalkCode = null;
      setChalkHeld(false);
    };
    const down = (event: KeyboardEvent) => {
      // With Cmd down, macOS never tells that C is released.
      if (event.ctrlKey || event.metaKey || event.altKey) release();
      if (event.ctrlKey || event.metaKey || event.altKey || event.repeat || typing(event.target))
        return;
      const key = event.key.toLowerCase();
      if (key === 't') latest.current.onKnock();
      else if (key === 'e') latest.current.onSnail();
      else if (key === 'p') latest.current.onBet();
      else if (key === '?') latest.current.onHelp();
      else if (key === 'c') {
        chalkCode = event.code;
        setChalkHeld(true);
      }
    };
    const up = (event: KeyboardEvent) => {
      if (event.key.toLowerCase() === 'c' || event.code === chalkCode) release();
    };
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
