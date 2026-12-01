import type { RoomView } from '@tarot/protocol';
import { useEffect, useRef } from 'react';
import { SNAIL_SHOWN_MS, type Knock, type Snail } from '../hooks/useTableFun';
import { seatName } from '../lib/names';
import { useStill } from '../lib/theme';
import { breakpoints, tokens } from '../design/tokens';
import { fr } from '../strings/fr';
import ui from '../design/ui.module.css';
import styles from './TableFun.module.css';

/** How far the board shakes for one fist, in pixels, and at most. */
const SHAKE_MS = parseInt(tokens.duration.slow);
const SHAKE_PX = 4;
const SHAKE_MAX_PX = 16;

/** Fists on the table (key T): the board shakes and the trick's cards jump, the more together. */
export function Knocks({ view, knocks }: { view: RoomView; knocks: readonly Knock[] }) {
  const still = useStill();
  const root = useRef<HTMLDivElement>(null);
  const knock = knocks.at(-1);
  const id = knock?.id;
  const power = knock?.power ?? 0;
  useEffect(() => {
    const board = root.current?.closest<HTMLElement>('[data-board]');
    if (id === undefined || still || !board?.animate) return;
    const d = Math.min(power * SHAKE_PX, SHAKE_MAX_PX);
    // The individual properties: the cards' own motion is on `transform` (motion/animate.ts).
    // What is fixed inside the board (a picker, a phone's score sheet) would move with it: then
    // the mat shakes alone.
    const fixed =
      window.matchMedia?.(`(max-width: ${breakpoints.compact}px)`).matches ||
      board.querySelector('[data-throw-anchor][aria-expanded="true"]') !== null;
    const shaken = fixed ? board.querySelector<HTMLElement>('[data-mat]') : board;
    shaken?.animate(
      { translate: ['0 0', `0 ${d}px`, `${d / 2}px ${-d / 2}px`, `${-d / 3}px ${d / 4}px`, '0 0'] },
      { duration: SHAKE_MS, easing: tokens.ease.out },
    );
    board.querySelectorAll<HTMLElement>('[data-mat] li').forEach((card, i) => {
      const turn = `${(i % 2 ? 1 : -1) * d * 0.6}deg`;
      card.animate(
        { translate: ['0 0', `0 ${-d * 2.5}px`, '0 0'], rotate: ['0deg', turn, '0deg'] },
        { duration: SHAKE_MS, easing: tokens.ease.out, delay: i * 20 },
      );
    });
  }, [id, power, still]);
  return (
    <div ref={root} className={ui.visuallyHidden}>
      <p role="status">{knock ? fr.shortcuts.knocked(seatName(view, knock.seat)) : ''}</p>
    </div>
  );
}

/** The snail of the key E, crossing the mat with the name of who is thinking. */
export function Snails({ view, snails }: { view: RoomView; snails: readonly Snail[] }) {
  const still = useStill();
  return (
    <>
      <p className={ui.visuallyHidden} role="status">
        {snails[0] ? fr.shortcuts.snailFor(seatName(view, snails[0].target)) : ''}
      </p>
      {snails.map((snail) => (
        <div
          key={snail.id}
          className={`${styles.snail} ${still ? styles.still : ''}`}
          style={{ animationDuration: `${SNAIL_SHOWN_MS}ms` }}
          aria-hidden="true"
          data-snail=""
        >
          <div className={styles.snailBody}>
            <span className={styles.sign}>{seatName(view, snail.target)}</span>
            <svg viewBox="0 0 64 40">
              <path
                d="M6 36 C20 34 36 37 46 34 C52 32 52 22 52 16 C52 10 60 10 60 17 C60 28 58 37 46 37 Z"
                fill="#E8C48A"
                stroke="#2B2A3A"
                strokeWidth="2"
                strokeLinejoin="round"
              />
              <path d="M54 12 L52 4 M58 12 L61 5" stroke="#2B2A3A" strokeWidth="2" />
              <circle cx="57" cy="17" r="1.6" fill="#2B2A3A" />
              <circle cx="30" cy="21" r="14" fill="#C0724A" stroke="#2B2A3A" strokeWidth="2" />
              <path
                d="M30 21 m0 0 c4 -3 7 2 4 6 c-4 5 -12 2 -12 -5 c0 -8 10 -11 16 -5"
                fill="none"
                stroke="#2B2A3A"
                strokeWidth="2"
                strokeLinecap="round"
              />
            </svg>
          </div>
        </div>
      ))}
    </>
  );
}
