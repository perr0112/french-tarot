import type { Seat } from '@tarot/engine';
import { CHALK_INTERVAL_MS, CHALK_SPAN, MAX_CHALK_POINTS } from '@tarot/protocol';
import { useEffect, useRef, useState, type PointerEvent } from 'react';
import type { ChalkPoint, TableFun } from '../hooks/useTableFun';
import type { Send } from '../net/connection';
import styles from './TableFun.module.css';

const path = (points: readonly ChalkPoint[]) => points.map((p) => p.join(',')).join(' ');

/**
 * Chalk on the mat (key C held): the local player draws with the pointer, everyone's lines fade.
 * Points leave in batches, so a drawing costs the room few messages.
 */
export function Chalk({
  fun,
  me,
  active,
  send,
}: {
  fun: TableFun;
  me: Seat;
  active: boolean;
  send: Send;
}) {
  const [live, setLive] = useState<readonly ChalkPoint[]>([]);
  const batch = useRef<ChalkPoint[]>([]);
  const stroke = useRef(0);
  const drawing = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (timer.current !== null) clearTimeout(timer.current);
    },
    [],
  );

  const flush = () => {
    timer.current = null;
    const points = batch.current;
    const last = points.at(-1);
    // The next piece starts where this one ends.
    batch.current = drawing.current && last ? [last] : [];
    setLive(batch.current);
    if (points.length < 2) return;
    fun.addChalk({ seat: me, points });
    send({ type: 'chalk', stroke: stroke.current, points: points.map(([x, y]) => [x, y]) });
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
        if (batch.current.length > 1) flush();
        timer.current = null;
        batch.current = [];
        stroke.current += 1;
        drawing.current = true;
        add(event);
      }}
      onPointerMove={(event) => {
        if (drawing.current && active) add(event);
      }}
      onPointerUp={stop}
      onPointerCancel={stop}
    >
      {fun.chalk.map((piece) => (
        <polyline
          key={piece.id}
          className={styles.line}
          style={{ stroke: `var(--color-chalk-${piece.seat})` }}
          points={path(piece.points)}
        />
      ))}
      {live.length > 1 && (
        <polyline
          className={styles.live}
          style={{ stroke: `var(--color-chalk-${me})` }}
          points={path(live)}
        />
      )}
    </svg>
  );
}
