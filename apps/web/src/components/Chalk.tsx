import type { Seat } from '@tarot/engine';
import { CHALK_INTERVAL_MS, CHALK_SPAN, MAX_CHALK_POINTS } from '@tarot/protocol';
import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { CHALK_SHOWN_MS, type ChalkPoint, type TableFun } from '../hooks/useTableFun';
import type { Send } from '../net/connection';
import { useStill } from '../lib/theme';
import styles from './TableFun.module.css';

const path = (points: readonly ChalkPoint[]) => points.map((p) => p.join(',')).join(' ');

/**
 * Chalk on the mat (key C held): the local player draws with the pointer, everyone's lines fade.
 * Points leave in batches, so a drawing costs the room few messages.
 */
export function Chalk({
  fun,
  me,
  allowed,
  held,
  send,
}: {
  fun: TableFun;
  me: Seat;
  /** Not while a drawing could tell a hand: nothing is drawn, nor still shown. */
  allowed: boolean;
  /** The chalk is in hand (key C). */
  held: boolean;
  send: Send;
}) {
  const still = useStill();
  const active = allowed && held;
  const [live, setLive] = useState<readonly ChalkPoint[]>([]);
  const batch = useRef<ChalkPoint[]>([]);
  const drawing = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (timer.current !== null) clearTimeout(timer.current);
    },
    [],
  );

  // The chalk put down ends the line, even with the button still pressed.
  useEffect(() => {
    if (!active) drawing.current = false;
  }, [active]);

  const flush = () => {
    timer.current = null;
    const points = batch.current;
    const last = points.at(-1);
    // The next piece starts where this one ends.
    batch.current = drawing.current && last ? [last] : [];
    setLive(batch.current);
    if (points.length < 2 || !allowed) return;
    fun.addChalk({ seat: me, points });
    send({ type: 'chalk', points: points.map(([x, y]) => [x, y]) });
  };
  const add = (event: PointerEvent<SVGSVGElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    const at = (value: number) => Math.round(Math.min(1, Math.max(0, value)) * CHALK_SPAN);
    if (batch.current.length >= MAX_CHALK_POINTS) return;
    batch.current = [
      ...batch.current,
      [at((event.clientX - box.left) / box.width), at((event.clientY - box.top) / box.height)],
    ];
    setLive(batch.current);
    timer.current ??= setTimeout(flush, CHALK_INTERVAL_MS);
  };
  const stop = () => {
    drawing.current = false;
    if (timer.current === null) {
      batch.current = [];
      setLive([]);
    }
  };

  return (
    <svg
      className={`${styles.chalk} ${active ? styles.drawing : ''}`}
      viewBox={`0 0 ${CHALK_SPAN} ${CHALK_SPAN}`}
      preserveAspectRatio="none"
      aria-hidden="true"
      data-chalk={active ? 'on' : 'off'}
      onPointerDown={(event) => {
        event.currentTarget.setPointerCapture?.(event.pointerId);
        if (timer.current !== null) clearTimeout(timer.current);
        timer.current = null;
        batch.current = [];
        drawing.current = true;
        add(event);
      }}
      onPointerMove={(event) => {
        if (drawing.current && active) add(event);
      }}
      onPointerUp={stop}
      onPointerCancel={stop}
    >
      {(allowed ? fun.chalk : []).map((piece) => (
        <polyline
          key={piece.id}
          className={`${styles.line} ${still ? styles.lineStill : ''}`}
          style={{
            stroke: `var(--color-chalk-${piece.seat})`,
            animationDuration: `${CHALK_SHOWN_MS}ms`,
          }}
          points={path(piece.points)}
        />
      ))}
      {allowed && live.length > 1 && (
        <polyline
          className={styles.live}
          style={{ stroke: `var(--color-chalk-${me})` }}
          points={path(live)}
        />
      )}
    </svg>
  );
}
