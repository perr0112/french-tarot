import type { RoomView } from '@tarot/protocol';
import { useEffect, useRef } from 'react';
import ui from '../design/ui.module.css';
import { fr } from '../strings/fr';
import styles from './ShortcutCorner.module.css';

export type OpenPanel = 'help' | 'bet' | null;

/**
 * The keys of the table (AGENTS.md §6), in its corner: the « ? » button and its list — each key a
 * button too, for who has no keyboard — and the secret bet on the contract.
 */
export function ShortcutCorner({
  view,
  open,
  onOpen,
  onKnock,
  onSnail,
  onBet,
}: {
  view: RoomView;
  open: OpenPanel;
  onOpen: (panel: OpenPanel) => void;
  onKnock: () => void;
  onSnail: () => void;
  onBet: (made: boolean) => void;
}) {
  const root = useRef<HTMLDivElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);
  const first = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (open === null) return;
    first.current?.focus();
    const outside = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) onOpen(null);
    };
    document.addEventListener('pointerdown', outside);
    return () => document.removeEventListener('pointerdown', outside);
  }, [open, onOpen]);
  const close = () => {
    onOpen(null);
    toggle.current?.focus();
  };
  const { mine, open: betting } = view.bets;
  return (
    <div
      ref={root}
      className={styles.corner}
      onKeyDown={(event) => {
        if (event.key === 'Escape') close();
      }}
    >
      <button
        ref={toggle}
        type="button"
        className={styles.toggle}
        aria-label={fr.shortcuts.title}
        title={fr.shortcuts.title}
        aria-expanded={open === 'help'}
        onClick={() => onOpen(open === null ? 'help' : null)}
      >
        ?
      </button>
      {open === 'help' && (
        <section className={`${styles.panel} ${ui.enter}`} aria-label={fr.shortcuts.title}>
          <ul className={styles.keys}>
            <li>
              <button ref={first} type="button" className={styles.key} onClick={onKnock}>
                <kbd>T</kbd> {fr.shortcuts.knock}
              </button>
            </li>
            <li>
              <span className={styles.key}>
                <kbd>C</kbd> {fr.shortcuts.chalk}
              </span>
            </li>
            <li>
              <button
                type="button"
                className={styles.key}
                disabled={!betting}
                onClick={() => onOpen('bet')}
              >
                <kbd>P</kbd> {fr.shortcuts.bet}
              </button>
            </li>
            <li>
              <button type="button" className={styles.key} onClick={onSnail}>
                <kbd>E</kbd> {fr.shortcuts.snail}
              </button>
            </li>
          </ul>
        </section>
      )}
      {open === 'bet' && (
        <section className={`${styles.panel} ${ui.enter}`} aria-label={fr.shortcuts.betTitle}>
          <p className={styles.title}>{fr.shortcuts.betTitle}</p>
          {betting ? (
            <>
              <p className={ui.label}>{fr.shortcuts.betHint}</p>
              <div className={styles.choices}>
                <button
                  ref={first}
                  type="button"
                  className={ui.button}
                  onClick={() => {
                    close();
                    onBet(true);
                  }}
                >
                  {fr.shortcuts.made}
                </button>
                <button
                  type="button"
                  className={ui.button}
                  onClick={() => {
                    close();
                    onBet(false);
                  }}
                >
                  {fr.shortcuts.failed}
                </button>
              </div>
            </>
          ) : (
            <p className={ui.label}>
              {mine === null
                ? fr.shortcuts.betClosed
                : fr.shortcuts.myBet(mine ? fr.shortcuts.made : fr.shortcuts.failed)}
            </p>
          )}
        </section>
      )}
    </div>
  );
}
