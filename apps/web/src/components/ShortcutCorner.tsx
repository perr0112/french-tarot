import { useEffect, useRef } from 'react';
import ui from '../design/ui.module.css';
import { fr } from '../strings/fr';
import styles from './ShortcutCorner.module.css';

/**
 * The keys of the table (AGENTS.md §6), in its corner: the « ? » button and its list — each key a
 * button too, for who has no keyboard.
 */
export function ShortcutCorner({
  open,
  onOpen,
  onKnock,
  onSnail,
  mayRedeal,
}: {
  open: boolean;
  onOpen: (open: boolean) => void;
  onKnock: () => void;
  onSnail: () => void;
  /** Alone with bots: R twice abandons the deal. */
  mayRedeal: boolean;
}) {
  const root = useRef<HTMLDivElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLElement>(null);
  useEffect(() => {
    if (!open) return;
    // The panel itself, never a button: a key pressed at once does nothing.
    panel.current?.focus();
    const outside = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) onOpen(false);
    };
    document.addEventListener('pointerdown', outside);
    const button = toggle.current;
    const corner = root.current;
    return () => {
      document.removeEventListener('pointerdown', outside);
      // Closed by its key: the focus it held goes back to its button.
      if (document.activeElement === document.body || corner?.contains(document.activeElement))
        button?.focus();
    };
  }, [open, onOpen]);
  const close = () => {
    onOpen(false);
    toggle.current?.focus();
  };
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
        aria-expanded={open}
        onClick={() => onOpen(!open)}
      >
        ?
      </button>
      {open && (
        <section
          ref={panel}
          tabIndex={-1}
          className={`${styles.panel} ${ui.enter}`}
          aria-label={fr.shortcuts.title}
        >
          <ul className={styles.keys}>
            <li>
              <button type="button" className={styles.key} onClick={onKnock}>
                <kbd>T</kbd> {fr.shortcuts.knock}
              </button>
            </li>
            <li>
              <span className={styles.key}>
                <kbd>C</kbd> {fr.shortcuts.chalk}
              </span>
            </li>
            <li>
              <button type="button" className={styles.key} onClick={onSnail}>
                <kbd>E</kbd> {fr.shortcuts.snail}
              </button>
            </li>
            {mayRedeal && (
              <li>
                <span className={styles.key}>
                  <kbd>R</kbd> {fr.shortcuts.redeal}
                </span>
              </li>
            )}
          </ul>
        </section>
      )}
    </div>
  );
}
