import type { Seat } from '@tarot/engine';
import type { RoomView } from '@tarot/protocol';
import { useEffect, useState, type CSSProperties } from 'react';
import { seatName } from '../lib/names';
import { useStill } from '../lib/theme';
import styles from './SeatName.module.css';

/** How often a hacker's name changes its letters. */
export const HACKER_TICK_MS = 60;

// ASCII only: one character's width each, so the name never changes size.
const GLYPHS = '01#%&@$*+=<>/\\|{}[]?!';

/** One letter of a hacker's name: what it shows, and its hue in degrees. */
interface Letter {
  readonly glyph: string;
  readonly hue: number;
}

/** Where the gradient stands: the hue of its first letter, and how much each next one turns. */
interface Gradient {
  readonly hue: number;
  readonly spread: number;
}

const between = (low: number, high: number) => low + Math.random() * (high - low);
const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));

/** The gradient wanders from tick to tick: drifting, opening and closing, never planned. */
const wander = ({ hue, spread }: Gradient): Gradient => ({
  hue: hue + between(-4, 14),
  spread: clamp(spread + between(-4, 4), 14, 60),
});

/** Every letter another glyph, its hue along the gradient, give or take. */
const scramble = (name: string, { hue, spread }: Gradient): readonly Letter[] =>
  [...name].map((_, i) => ({
    glyph: GLYPHS[Math.floor(Math.random() * GLYPHS.length)] ?? '#',
    hue: Math.round(hue + i * spread + between(-10, 10)),
  }));

/**
 * A hacker's name: all its letters change without end, in a gradient that wanders at random.
 * Still, with less motion: the name itself, in one gradient.
 */
function HackerName({ name }: { name: string }) {
  const still = useStill();
  const [letters, setLetters] = useState<readonly Letter[]>(() =>
    [...name].map((glyph, i) => ({ glyph, hue: 140 + i * 30 })),
  );
  useEffect(() => {
    if (still) return;
    let gradient: Gradient = { hue: between(0, 360), spread: between(20, 45) };
    const timer = setInterval(() => {
      gradient = wander(gradient);
      setLetters(scramble(name, gradient));
    }, HACKER_TICK_MS);
    return () => clearInterval(timer);
  }, [name, still]);
  return (
    // Read as the name itself, whatever the letters show.
    <span
      className={styles.hacker}
      role="img"
      aria-label={name}
      style={{ width: `${[...name].length}ch` }}
    >
      {[...name].map((letter, i) => (
        <span key={i} style={{ '--hue': letters[i]?.hue ?? 140 } as CSSProperties}>
          {still ? letter : (letters[i]?.glyph ?? letter)}
        </span>
      ))}
    </span>
  );
}

/**
 * A seat's name on screen (lib/names.ts): a hacker's scrambles in a wandering gradient, the player
 * having typed `tarot.hacker()` in the console (AGENTS.md §6).
 */
export function SeatName({ view, seat }: { view: RoomView; seat: Seat }) {
  const occupant = view.seats[seat];
  const name = seatName(view, seat);
  return occupant?.kind === 'human' && occupant.hacker ? <HackerName name={name} /> : <>{name}</>;
}
