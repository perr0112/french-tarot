import type { Card, Seat } from '@tarot/engine';
import type { RoomView } from '@tarot/protocol';
import { TRICK_PAUSE_MS } from '@tarot/protocol';
import { useCallback, useEffect, useState } from 'react';
import { Cat } from '../components/Cat';
import { Chalk } from '../components/Chalk';
import { Chien } from '../components/Chien';
import { DealResult } from '../components/DealResult';
import { Hand } from '../components/Hand';
import { InfoBar } from '../components/InfoBar';
import { Mat } from '../components/Mat';
import { ScoreCorner } from '../components/ScoreCorner';
import { SeatBadge } from '../components/SeatBadge';
import { ShortcutCorner } from '../components/ShortcutCorner';
import { Knocks, Snails } from '../components/TableFun';
import { useShortcuts } from '../hooks/useShortcuts';
import { NO_FUN, type TableFun } from '../hooks/useTableFun';
import { Trick } from '../components/Trick';
import { cardName } from '../lib/cards';
import { chienLeavesTo, chienOnTable } from '../lib/chien';
import { usePreselection } from '../hooks/usePreselection';
import type { ShownReaction } from '../hooks/useReactions';
import type { Throw } from '../hooks/useThrows';
import { ThrowLayer } from '../components/Throws';
import { PoigneeModal } from '../components/PoigneeModal';
import { ReactionPicker } from '../components/ReactionPicker';
import { seatName } from '../lib/names';
import { poigneeStatus } from '../lib/selection';
import { seatPositions } from '../lib/seats';
import type { Send } from '../net/connection';
import { DecisionPanel } from '../panels/DecisionPanel';
import { fr } from '../strings/fr';
import styles from './Table.module.css';

interface Selection {
  readonly key: string;
  readonly ecart: readonly Card[];
  readonly poignee: readonly Card[] | null;
}

const emptySelection = (key: string): Selection => ({ key, ecart: [], poignee: null });

/** The game table: opponents around, the trick in the centre, the local hand at the bottom. */
export function Table({
  view,
  send,
  dealtBeforeJoining = null,
  onLeave,
  reactions = new Map(),
  throws = [],
  fun = NO_FUN,
}: {
  view: RoomView;
  send: Send;
  /** The reactions shown at the seats (hooks/useReactions.ts). */
  reactions?: ReadonlyMap<Seat, ShownReaction>;
  /** Things thrown across the table (hooks/useThrows.ts). */
  throws?: readonly Throw[];
  /** What the table's keys bring (hooks/useTableFun.ts). */
  fun?: TableFun;
  /** The deal already dealt when this page joined the table: it is shown, not dealt in again. */
  dealtBeforeJoining?: number | null;
  /** Leaves the table for good (a bot takes the seat). */
  onLeave?: (() => void) | undefined;
}) {
  const deal = view.deal;
  const me = view.you.seat ?? 0;
  const positions = seatPositions(view.options.players, me);
  // While a poignée is shown to the table, the room holds the game: nothing to decide yet.
  const held = view.poigneeShown !== null;
  const template = held ? undefined : deal?.legalActions[0];

  // Selections belong to one decision of one deal: a new deal, decision or hand starts afresh.
  const dealNumber = view.session?.history.length ?? 0;
  const decisionKey = `${dealNumber}:${template?.type ?? 'none'}:${deal?.hand.length ?? 0}`;
  const [selection, setSelection] = useState<Selection>(() => emptySelection(decisionKey));
  const { ecart, poignee } =
    selection.key === decisionKey ? selection : emptySelection(decisionKey);
  const update = (change: Partial<Omit<Selection, 'key'>>) =>
    setSelection({ ecart, poignee, ...change, key: decisionKey });

  // Reviewing the last trick lasts until the next card is played.
  const cardsPlayed =
    (deal?.tricksWon.reduce((a, b) => a + b, 0) ?? 0) * view.options.players +
    (deal?.currentTrick?.cards.length ?? 0);
  const [reviewingAt, setReviewingAt] = useState<number | null>(null);
  const reviewLastTrick = reviewingAt === cardsPlayed;

  // A poignée being chosen must make a level before any card goes (it leaves with the card).
  const shownPoignee =
    template?.type === 'playCard' && template.poignee && poignee ? poignee : null;
  const poigneeReady =
    template?.type !== 'playCard' ||
    !template.poignee ||
    poignee === null ||
    poigneeStatus(template.poignee, poignee).level !== null;

  const betweenDeals = view.session?.continued != null;
  // A card picked ahead of the turn (played then if the rules allow it).
  const preselection = usePreselection({
    deal: deal ?? null,
    dealNumber,
    me,
    send,
    paused: betweenDeals || held,
  });

  // Only cards that can be picked now are lit; the hand stays plain during other decisions.
  // While another player is to play, any card may be preselected.
  const active = preselection.available
    ? (deal?.hand ?? [])
    : template?.type === 'playCard'
      ? poigneeReady
        ? template.cards
        : []
      : template?.type === 'ecart'
        ? template.eligible
        : null;

  const pick = (card: Card) => {
    if (preselection.available) {
      preselection.toggle(card);
    } else if (template?.type === 'ecart') {
      update({ ecart: ecart.includes(card) ? ecart.filter((c) => c !== card) : [...ecart, card] });
    } else if (template?.type === 'playCard' && poigneeReady) {
      send({
        type: 'action',
        action: {
          type: 'playCard',
          card,
          ...(shownPoignee ? { poignee: [...shownPoignee] } : {}),
        },
      });
    }
  };

  // A fresh deal: nobody has spoken yet, the hand is dealt in from the dealer's seat.
  const dealing =
    deal?.phase === 'bidding' && deal.bids.length === 0 && dealNumber !== dealtBeforeJoining
      ? // The hand too: a deal dealt after an abandoned one has the same number.
        { key: `${dealNumber}:${deal.hand.join()}`, from: deal.dealer }
      : null;
  // A deal played to its end keeps its last trick shown for the usual pause, so its last card
  // lands and is seen, before the result (shown at once when the page opens on it).
  const lastTrickPause = betweenDeals && deal?.phase === 'finished' && deal.lastTrick !== null;
  const [resultFor, setResultFor] = useState<number | null>(() =>
    betweenDeals ? dealNumber : null,
  );
  // The result is for one playing of the deal: played again, its last trick is seen again.
  if (!betweenDeals && resultFor !== null) setResultFor(null);
  const showsResult = betweenDeals && (!lastTrickPause || resultFor === dealNumber);
  useEffect(() => {
    if (!betweenDeals || resultFor === dealNumber) return;
    const timer = setTimeout(() => setResultFor(dealNumber), TRICK_PAUSE_MS);
    return () => clearTimeout(timer);
  }, [betweenDeals, resultFor, dealNumber]);
  // After a trick, its cards stay in the centre until the next card is played.
  const showsLastTrick = reviewLastTrick || !deal?.currentTrick?.cards.length;
  const trick = showsLastTrick ? deal?.lastTrick : deal?.currentTrick;
  // The taker's own chien cards stay marked in the hand while the écart is chosen.
  const fromChien = deal?.phase === 'ecart' && deal.taker === me ? (deal.chien ?? []) : [];
  // The table's keys (AGENTS.md §6). No chalk while a drawing could tell a hand.
  // A decision opening closes the panel: the decision comes first.
  const step = template?.type ?? 'none';
  const [opened, setOpened] = useState({ panel: false, step });
  // A card to play covers nothing; only a decision's panel does.
  const panel = opened.panel && (opened.step === step || step === 'none' || step === 'playCard');
  const openPanel = useCallback((next: boolean) => setOpened({ panel: next, step }), [step]);
  const knock = () => send({ type: 'knock' });
  const snail = () => send({ type: 'snail' });
  // A deal begun again has the number of the one it replaces: nothing picked in that one may stay.
  const startOver = (type: 'abandonDeal' | 'replayDeal') => () => {
    preselection.clear();
    setSelection(emptySelection(''));
    setReviewingAt(null);
    send({ type });
  };
  const abandonDeal = view.canAbandonDeal ? startOver('abandonDeal') : undefined;
  const replayDeal = view.canReplayDeal ? startOver('replayDeal') : undefined;
  const chalkHeld = useShortcuts(view.you.seat !== null, {
    onKnock: knock,
    onSnail: snail,
    onHelp: () => openPanel(!panel),
    onRedeal: abandonDeal,
  });
  const chalkAllowed =
    deal !== null && deal.phase !== 'bidding' && deal.phase !== 'kingCall' && !showsResult;
  const turnName =
    !held && deal?.turn != null && deal.turn !== me ? seatName(view, deal.turn) : null;

  return (
    <div className={styles.table} data-board="">
      <ThrowLayer throws={throws} />
      <PoigneeModal view={view} />
      <Knocks view={view} knocks={fun.knocks} />
      <InfoBar
        view={view}
        showingLastTrick={reviewLastTrick}
        onToggleLastTrick={() => setReviewingAt(reviewLastTrick ? null : cardsPlayed)}
        onLeave={onLeave}
        onAutoplay={view.you.seat === null ? undefined : (on) => send({ type: 'autoplay', on })}
        onAbandonDeal={abandonDeal}
        onReplayDeal={replayDeal}
      />
      <div className={styles.felt} data-players={view.options.players}>
        {view.seats.map((_, seat) =>
          seat === me ? null : (
            <SeatBadge
              key={seat}
              view={view}
              seat={seat}
              className={styles[positions[seat] ?? 'top']}
              reaction={reactions.get(seat)}
              knocking={fun.knocks.some((k) => k.seat === seat)}
              bubbleOnLeft={['right', 'topRight', 'innerRight'].includes(positions[seat] ?? '')}
              onThrow={
                view.you.seat === null
                  ? undefined
                  : (item) => send({ type: 'throw', target: seat, item })
              }
            />
          ),
        )}
        <Mat
          className={styles.centre}
          overlay={
            <>
              <Snails view={view} snails={fun.snails} />
              {deal?.phase === 'playing' && <Cat view={view} cat={fun.cat} send={send} />}
              <Chalk fun={fun} me={me} allowed={chalkAllowed} held={chalkHeld} send={send} />
            </>
          }
        >
          {showsResult ? (
            <DealResult view={view} send={send} onReplay={replayDeal} />
          ) : (
            deal && (
              <>
                <Chien chien={chienOnTable(deal)} leavesTo={chienLeavesTo(deal)} />
                <Trick
                  cards={trick?.cards ?? []}
                  winner={showsLastTrick ? (deal.lastTrick?.winner ?? null) : null}
                  positions={positions}
                  me={me}
                  label={showsLastTrick && trick ? fr.table.lastTrick : fr.table.trick}
                  caption={
                    showsLastTrick && deal?.lastTrick
                      ? fr.table.lastTrickWonBy(seatName(view, deal.lastTrick.winner))
                      : undefined
                  }
                  muted={reviewLastTrick}
                  animated={!reviewLastTrick}
                />
              </>
            )
          )}
        </Mat>
      </div>
      <div className={styles.bottom}>
        <div className={styles.decision}>
          {!betweenDeals && template && (
            <DecisionPanel
              // Each decision enters afresh (DESIGN.md §3.6: panel open).
              key={template.type}
              view={view}
              send={send}
              ecart={ecart}
              poignee={poignee}
              onPoigneeChange={(cards) => update({ poignee: cards })}
            />
          )}
          {!betweenDeals && !template && turnName && (
            <p className={styles.waiting}>{fr.table.waitingFor(turnName)}</p>
          )}
          <p
            className={`${styles.preselection} ${template ? styles.underPanel : ''}`}
            role="status"
          >
            {preselection.card
              ? fr.table.preselected(cardName(preselection.card))
              : preselection.dropped
                ? fr.table.preselectionDropped
                : null}
          </p>
        </div>
        <SeatBadge
          view={view}
          seat={me}
          className={styles.me}
          reaction={reactions.get(me)}
          knocking={fun.knocks.some((k) => k.seat === me)}
        />
        {view.you.seat !== null && (
          <div className={styles.react}>
            <ShortcutCorner
              open={panel}
              onOpen={openPanel}
              onKnock={knock}
              onSnail={snail}
              mayRedeal={view.canAbandonDeal}
            />
            <ReactionPicker
              // A decision opening closes the row: the decision comes first.
              key={`reactions-${template?.type ?? 'none'}`}
              onReact={(emoji) => send({ type: 'react', emoji })}
            />
          </div>
        )}
        {/* By the local player's right hand: it takes no room from the seats, trick or hand. */}
        <ScoreCorner
          // A decision opening folds the sheet: the choice comes first.
          key={`scores-${template?.type ?? 'none'}`}
          view={view}
          className={styles.scores}
        />
        {deal && deal.phase !== 'finished' && (
          <div className={styles.hand}>
            <Hand
              cards={deal.hand}
              active={betweenDeals ? null : active}
              selected={ecart}
              preselected={preselection.card}
              toggles={preselection.available || template?.type === 'ecart'}
              onPick={pick}
              marked={fromChien}
              dealing={dealing}
            />
          </div>
        )}
      </div>
    </div>
  );
}
