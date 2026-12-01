import type { Seat } from '@tarot/engine';
import type { RoomView, ThrowItem } from '@tarot/protocol';
import { useRef, useState } from 'react';
import ui from '../design/ui.module.css';
import { cardName, formatScore } from '../lib/cards';
import type { ShownReaction } from '../hooks/useReactions';
import { seatFacts } from '../lib/seatFacts';
import { fr } from '../strings/fr';
import { CardStrip } from './CardStrip';
import { CrownIcon, FistIcon, SeatFace } from './Face';
import { ScoreChip } from './ScoreChip';
import { SeatName } from './SeatName';
import { ThrowPicker, type PickerAnchor } from './Throws';
import styles from './SeatBadge.module.css';

/**
 * A seat's name and state around the table: turn, dealer, taker, partner, last bid, cards; what
 * it called or shows (the called King, the taker's écart trumps) and what it
 * scored in the last deal.
 */
export function SeatBadge({
  view,
  seat,
  className,
  reaction = null,
  bubbleOnLeft = false,
  knocking = false,
  onThrow,
}: {
  view: RoomView;
  seat: Seat;
  className?: string | undefined;
  /** A reaction its player just sent (hooks/useReactions.ts), shown in a bubble. */
  reaction?: ShownReaction | null | undefined;
  /** The reaction bubble on the left corner: for seats on the right of the table, so it stays in. */
  bubbleOnLeft?: boolean;
  /** Its player has just struck the table (key T). */
  knocking?: boolean;
  /** Throws something at this seat's player (another one); its picker opens from the badge. */
  onThrow?: ((item: ThrowItem) => void) | undefined;
}) {
  const facts = seatFacts(view, seat);
  const [throwing, setThrowing] = useState<PickerAnchor | null>(null);
  const target = useRef<HTMLButtonElement>(null);
  const closeThrow = () => {
    setThrowing(null);
    target.current?.focus();
  };
  const { ecartTrumps, calledCard } = facts;
  const counts = [
    facts.cards === null ? null : fr.table.cards(facts.cards),
    facts.tricks === null ? null : fr.table.tricks(facts.tricks),
  ].filter((text) => text !== null);
  return (
    <div
      className={`${styles.badge} ${facts.isTurn ? styles.turn : ''} ${className ?? ''}`}
      aria-current={facts.isTurn ? 'true' : undefined}
      // Where this seat's cards come from and its tricks go (motion/animate.ts).
      data-seat={seat}
    >
      {onThrow && (
        // The whole badge: a click opens what to throw at this player.
        <button
          ref={target}
          type="button"
          className={styles.throwTarget}
          aria-label={fr.throws.open(facts.name)}
          title={fr.throws.open(facts.name)}
          aria-expanded={throwing !== null}
          data-throw-anchor=""
          onClick={(event) => {
            const box = event.currentTarget.getBoundingClientRect();
            const board = event.currentTarget.closest('[data-board]')?.getBoundingClientRect();
            setThrowing(
              throwing
                ? null
                : {
                    x: box.left + box.width / 2,
                    y: box.bottom,
                    min: board?.left ?? 0,
                    max: board?.right ?? window.innerWidth,
                  },
            );
          }}
        />
      )}
      {onThrow && throwing && (
        <ThrowPicker
          name={facts.name}
          anchor={throwing}
          onClose={closeThrow}
          onThrow={(item) => {
            closeThrow();
            onThrow(item);
          }}
        />
      )}
      {reaction && (
        <span
          // A new reaction pops anew, even the same emoji twice.
          key={reaction.id}
          className={`${styles.reaction} ${bubbleOnLeft ? styles.onLeft : ''}`}
          role="img"
          aria-label={fr.reactions.shown(facts.name, reaction.emoji)}
        >
          {reaction.emoji}
        </span>
      )}
      <span className={styles.portrait}>
        <SeatFace view={view} seat={seat} className={styles.face} />
        {knocking && (
          <span className={styles.fist}>
            <FistIcon />
          </span>
        )}
        {facts.betRight && (
          <span className={styles.crown} role="img" aria-label={fr.shortcuts.right}>
            <CrownIcon />
          </span>
        )}
      </span>
      <div className={styles.body}>
        <span className={styles.name} title={facts.name}>
          <SeatName view={view} seat={seat} />
        </span>
        {/* Always there, empty or not: the side seats' names stay level. */}
        <span className={styles.tags}>
          {[...(facts.you ? [fr.lobby.you] : []), ...facts.tags].join(' · ')}
        </span>
        {facts.bid && <span className={styles.bid}>{facts.bid}</span>}
        {counts.length > 0 && (
          <span className={styles.meta}>
            {counts.map((count, i) => (
              <span key={count} className={styles.count}>
                {i > 0 ? ` · ${count}` : count}
              </span>
            ))}
          </span>
        )}
        {facts.hasBet && <span className={styles.meta}>{fr.shortcuts.hasBet}</span>}
        {facts.status && <span className={styles.status}>{facts.status}</span>}
        {calledCard && (
          <CardStrip
            label={fr.table.called(cardName(calledCard))}
            caption={facts.alone ? fr.table.calledAloneShort : fr.table.calledShort}
            cards={[calledCard]}
          />
        )}
        {ecartTrumps.length > 0 && <CardStrip label={fr.table.ecartTrumps} cards={ecartTrumps} />}
        {facts.dealScore !== null && (
          <ScoreChip
            value={facts.dealScore}
            label={fr.table.dealScore(formatScore(facts.dealScore))}
            className={`${styles.score} ${ui.enter}`}
          />
        )}
      </div>
    </div>
  );
}
