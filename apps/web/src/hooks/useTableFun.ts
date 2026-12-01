import type { Seat } from '@tarot/engine';
import { CAT_STAY_MS } from '@tarot/protocol';
import { useCallback, useEffect, useRef, useState } from 'react';

/** How long each passing thing stays on screen. */
export const KNOCK_SHOWN_MS = 1200;
export const SNAIL_SHOWN_MS = 7000;
export const CHALK_SHOWN_MS = 5000;

export type ChalkPoint = readonly [number, number];

export interface Knock {
  readonly id: number;
  readonly seat: Seat;
  readonly power: number;
}
export interface Snail {
  readonly id: number;
  readonly target: Seat;
}
/** A piece of a chalk line, as it was sent: each fades by itself. */
export interface ChalkPiece {
  readonly id: number;
  readonly seat: Seat;
  readonly points: readonly ChalkPoint[];
}

/** Things shown for `ms` each, then forgotten. */
function useTimed<T>(ms: number): {
  readonly shown: readonly (T & { readonly id: number })[];
  readonly add: (item: T) => void;
} {
  const [shown, setShown] = useState<readonly (T & { readonly id: number })[]>([]);
  const next = useRef(0);
  const timers = useRef(new Set<ReturnType<typeof setTimeout>>());
  const add = useCallback(
    (item: T) => {
      const id = ++next.current;
      setShown((current) => [...current, { ...item, id }]);
      const timer = setTimeout(() => {
        timers.current.delete(timer);
        setShown((current) => current.filter((other) => other.id !== id));
      }, ms);
      timers.current.add(timer);
    },
    [ms],
  );
  useEffect(() => {
    const pending = timers.current;
    return () => pending.forEach(clearTimeout);
  }, []);
  return { shown, add };
}

/** How long the cat takes to walk off. */
export const CAT_LEAVE_MS = 400;
/** How long it purrs for one stroke. */
export const CAT_PURR_MS = 1500;

/** The cat on the mat. */
export interface CatVisit {
  readonly mood: 'sitting' | 'purring' | 'leaving';
  /** Who stroked it or sent it away. */
  readonly seat: Seat | null;
  readonly strokes: number;
}

/** The cat as the room tells of it: it goes by itself once its time is over. */
function useCat() {
  const [cat, setCat] = useState<CatVisit | null>(null);
  const mood = cat?.mood ?? null;
  const strokes = cat?.strokes ?? 0;
  const here = mood !== null && mood !== 'leaving';
  useEffect(() => {
    if (!here) return;
    const timer = setTimeout(
      () => setCat((c) => c && { ...c, mood: 'leaving', seat: null }),
      CAT_STAY_MS,
    );
    return () => clearTimeout(timer);
  }, [here]);
  useEffect(() => {
    if (mood === null || mood === 'sitting') return;
    const timer =
      mood === 'leaving'
        ? setTimeout(() => setCat(null), CAT_LEAVE_MS)
        : setTimeout(() => setCat((c) => c && { ...c, mood: 'sitting' }), CAT_PURR_MS);
    return () => clearTimeout(timer);
  }, [mood, strokes]);
  const onCat = useCallback((event: 'comes' | 'purrs' | 'leaves', seat: Seat | null) => {
    setCat((c) =>
      event === 'comes'
        ? { mood: 'sitting', seat: null, strokes: 0 }
        : // A page opened since it came never saw it.
          c === null || c.mood === 'leaving'
          ? c
          : event === 'purrs'
            ? { mood: 'purring', seat, strokes: c.strokes + 1 }
            : { ...c, mood: 'leaving', seat },
    );
  }, []);
  return { cat, onCat };
}

/** What the shortcuts bring to the table (AGENTS.md §6), as the room sends it. */
export interface TableFun {
  readonly knocks: readonly Knock[];
  readonly snails: readonly Snail[];
  readonly chalk: readonly ChalkPiece[];
  readonly cat: CatVisit | null;
  readonly addChalk: (piece: Omit<ChalkPiece, 'id'>) => void;
}

export const NO_FUN: TableFun = {
  knocks: [],
  snails: [],
  chalk: [],
  cat: null,
  addChalk: () => undefined,
};

export function useTableFun() {
  const knocks = useTimed<Omit<Knock, 'id'>>(KNOCK_SHOWN_MS);
  const snails = useTimed<Omit<Snail, 'id'>>(SNAIL_SHOWN_MS);
  const chalk = useTimed<Omit<ChalkPiece, 'id'>>(CHALK_SHOWN_MS);
  const { cat, onCat } = useCat();
  const fun: TableFun = {
    cat,
    knocks: knocks.shown,
    snails: snails.shown,
    chalk: chalk.shown,
    addChalk: chalk.add,
  };
  return { fun, addKnock: knocks.add, addSnail: snails.add, addChalk: chalk.add, onCat };
}
