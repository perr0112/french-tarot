import type { Card, DealReview as Review, Seat } from '@tarot/engine';
import type { RoomView } from '@tarot/protocol';
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import ui from '../design/ui.module.css';
import { sortHand } from '../lib/hand';
import { seatName } from '../lib/names';
import { fr } from '../strings/fr';
import { CardFace } from './Card';
import { CardStrip } from './CardStrip';
import styles from './DealReview.module.css';

/** How long each trick stays when they follow one another by themselves. */
export const REVIEW_STEP_MS = 1800;

/**
 * A deal played out, laid open over the page (AGENTS.md §6): every hand as dealt with the chien
 * and the écart, then trick by trick, by hand (buttons, arrow keys) or by itself.
 */
export function DealReview({
  view,
  review,
  onClose,
}: {
  view: RoomView;
  review: Review;
  onClose: () => void;
}) {
  const last = review.tricks.length;
  // 0: the hands as dealt; n: the nth trick.
  const [step, setStep] = useState(0);
  const [playing, setPlaying] = useState(false);
  const running = playing && step < last;
  useEffect(() => {
    if (!running) return;
    const timer = setTimeout(() => setStep(step + 1), REVIEW_STEP_MS);
    return () => clearTimeout(timer);
  }, [running, step]);

  // The page behind takes no input, and gets the focus back once this is closed.
  const dialog = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const before = document.activeElement;
    const page = document.getElementById('root');
    dialog.current?.focus();
    page?.setAttribute('inert', '');
    return () => {
      page?.removeAttribute('inert');
      if (before instanceof HTMLElement) before.focus();
    };
  }, []);

  const go = (next: number) => {
    setPlaying(false);
    setStep(Math.min(last, Math.max(0, next)));
  };
  const trick = review.tricks[step - 1];
  const playedAt = new Map<Card, number>(
    review.tricks.flatMap((t, i) => t.cards.map(({ card }) => [card, i + 1] as const)),
  );
  const handOf = (seat: Seat): readonly Card[] =>
    // Once the cards are played, the taker's hand is the one kept after the écart.
    trick
      ? review.tricks.flatMap((t) => t.cards.filter((p) => p.seat === seat).map((p) => p.card))
      : (review.hands[seat] ?? []);
  const role = (seat: Seat) =>
    seat === view.deal?.taker
      ? fr.table.taker
      : view.deal?.knownPartners.includes(seat)
        ? fr.table.partner
        : null;
  const me = view.you.seat ?? 0;
  const seats = review.hands.map((_, i) => (me + i) % review.hands.length);

  return createPortal(
    <div className={styles.veil}>
      <div
        ref={dialog}
        role="dialog"
        aria-modal="true"
        aria-label={fr.review.title}
        tabIndex={-1}
        className={`${ui.panel} ${styles.review} ${review.hands.length > 5 ? styles.crowded : ''}`}
        onKeyDown={(event) => {
          // Nothing pressed here is one of the table's keys.
          event.stopPropagation();
          if (event.key === 'Escape') onClose();
          else if (event.key === 'ArrowLeft') go(step - 1);
          else if (event.key === 'ArrowRight') go(step + 1);
        }}
      >
        <header className={styles.head}>
          <h2 className={styles.title}>{fr.review.title}</h2>
          <button type="button" className={ui.button} onClick={onClose}>
            {fr.review.close}
          </button>
        </header>
        <div className={styles.body}>
          <ul className={styles.hands}>
            {seats.map((seat) => (
              <li key={seat}>
                <span className={styles.name}>
                  {seatName(view, seat)}
                  {role(seat) && <span className={ui.label}> · {role(seat)}</span>}
                </span>
                <span className={styles.cards}>
                  {sortHand(handOf(seat)).map((card) => {
                    const at = playedAt.get(card) ?? Infinity;
                    const state = !trick || at > step ? '' : at === step ? styles.now : styles.gone;
                    return (
                      <span key={card} className={`${styles.card} ${state}`}>
                        <CardFace card={card} size="mini" />
                      </span>
                    );
                  })}
                </span>
              </li>
            ))}
          </ul>
          <div className={styles.centre}>
            {trick ? (
              <ol className={styles.trick} aria-label={fr.review.trick(step, last)}>
                {trick.cards.map(({ seat, card }) => (
                  <li key={card} className={seat === trick.winner ? styles.winner : ''}>
                    <span className={styles.played}>
                      <CardFace card={card} />
                    </span>
                    <span className={styles.by}>{seatName(view, seat)}</span>
                  </li>
                ))}
              </ol>
            ) : (
              <>
                <CardStrip label={fr.table.chien} cards={sortHand(review.chien)} />
                {review.ecart.length > 0 && (
                  <CardStrip label={fr.review.ecart} cards={sortHand(review.ecart)} />
                )}
              </>
            )}
          </div>
        </div>
        <footer className={styles.foot}>
          <p className={styles.step} role="status">
            {trick
              ? `${fr.review.trick(step, last)} — ${fr.review.wonBy(seatName(view, trick.winner))}`
              : fr.review.dealt}
          </p>
          <div className={ui.row}>
            <button
              type="button"
              className={ui.button}
              aria-disabled={step === 0}
              onClick={() => go(step - 1)}
            >
              {fr.review.previous}
            </button>
            <button
              type="button"
              className={`${ui.button} ${styles.play}`}
              onClick={() => {
                if (!running && step === last) setStep(0);
                setPlaying(!running);
              }}
            >
              {running ? fr.review.pause : fr.review.play}
            </button>
            <button
              type="button"
              className={ui.button}
              aria-disabled={step === last}
              onClick={() => go(step + 1)}
            >
              {fr.review.next}
            </button>
          </div>
        </footer>
      </div>
    </div>,
    document.body,
  );
}
