import type { RoomView } from '@tarot/protocol';
import ui from '../design/ui.module.css';
import type { CatVisit } from '../hooks/useTableFun';
import { seatName } from '../lib/names';
import { useStill } from '../lib/theme';
import type { Send } from '../net/connection';
import { fr } from '../strings/fr';
import styles from './Cat.module.css';

const INK = '#2B2A3A';
const LINE = {
  stroke: INK,
  strokeWidth: 2,
  strokeLinejoin: 'round',
  strokeLinecap: 'round',
} as const;

function CatDrawing({ happy }: { happy: boolean }) {
  return (
    <svg viewBox="0 0 80 80" aria-hidden="true">
      <path
        className={styles.tail}
        d="M60 68 C76 68 78 52 70 46"
        fill="none"
        stroke={INK}
        strokeWidth="10"
        strokeLinecap="round"
      />
      <path
        className={styles.tail}
        d="M60 68 C76 68 78 52 70 46"
        fill="none"
        stroke="#E59A4C"
        strokeWidth="6"
        strokeLinecap="round"
      />
      <path d="M18 74 C14 52 24 42 38 42 C54 42 64 54 60 74 Z" fill="#E59A4C" {...LINE} />
      <path d="M30 74 C28 60 32 54 38 54 C46 54 50 60 48 74 Z" fill="#FBE7CC" {...LINE} />
      <path
        d="M16 34 L15 12 L27 20 C33 17 43 17 49 20 L61 12 L60 34 C60 46 50 52 38 52 C26 52 16 46 16 34 Z"
        fill="#E59A4C"
        {...LINE}
      />
      <path d="M34 19 V25 M38 18 V26 M42 19 V25" fill="none" {...LINE} stroke="#B9692A" />
      {happy ? (
        <path d="M25 34 Q29 29 33 34 M43 34 Q47 29 51 34" fill="none" {...LINE} />
      ) : (
        <>
          <ellipse cx="29" cy="33" rx="3" ry="4" fill={INK} />
          <ellipse cx="47" cy="33" rx="3" ry="4" fill={INK} />
        </>
      )}
      <path d="M36 39 L40 39 L38 41.5 Z" fill="#D9647A" {...LINE} strokeWidth={1} />
      <path d="M38 42 Q34 46 31 43 M38 42 Q42 46 45 43" fill="none" {...LINE} strokeWidth={1.5} />
      <path d="M22 40 L10 37 M22 43 L11 45 M54 40 L66 37 M54 43 L65 45" {...LINE} strokeWidth={1} />
    </svg>
  );
}

/**
 * The cat come to sit on the mat (AGENTS.md §6), beside the cards: a click strokes it, « Ouste »
 * sends it away; it leaves by itself anyway.
 */
export function Cat({ view, cat, send }: { view: RoomView; cat: CatVisit | null; send: Send }) {
  const still = useStill();
  const said =
    cat === null
      ? ''
      : cat.mood === 'purring' && cat.seat !== null
        ? fr.cat.purrs(seatName(view, cat.seat))
        : cat.mood === 'leaving'
          ? cat.seat === null
            ? fr.cat.leaves
            : fr.cat.shooed(seatName(view, cat.seat))
          : fr.cat.comes;
  const playing = view.you.seat !== null && cat?.mood !== 'leaving';
  return (
    <>
      <p className={ui.visuallyHidden} role="status">
        {said}
      </p>
      {cat && (
        <div
          className={`${styles.cat} ${cat.mood === 'leaving' ? styles.leaving : ''} ${still ? styles.still : ''}`}
          data-cat={cat.mood}
        >
          <button
            type="button"
            className={styles.body}
            aria-label={fr.cat.pet}
            title={fr.cat.pet}
            disabled={!playing}
            onClick={() => send({ type: 'cat', act: 'pet' })}
          >
            <CatDrawing happy={cat.mood === 'purring'} />
          </button>
          {cat.mood === 'purring' && (
            // Each stroke its own heart.
            <span key={cat.strokes} className={styles.heart} aria-hidden="true">
              <svg viewBox="0 0 24 24">
                <path
                  d="M12 21 C4 15 2 11 2 8 C2 5 4.5 3 7 3 C9 3 11 4.5 12 6 C13 4.5 15 3 17 3 C19.5 3 22 5 22 8 C22 11 20 15 12 21 Z"
                  fill="#FF4D7D"
                  {...LINE}
                />
              </svg>
            </span>
          )}
          {playing && (
            <button
              type="button"
              className={styles.shoo}
              title={fr.cat.shooTitle}
              onClick={() => send({ type: 'cat', act: 'shoo' })}
            >
              {fr.cat.shoo}
            </button>
          )}
        </div>
      )}
    </>
  );
}
