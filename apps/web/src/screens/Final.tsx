import type { RoomView } from '@tarot/protocol';
import { useEffect, useMemo, useRef, useState } from 'react';
import ui from '../design/ui.module.css';
import { CardFace } from '../components/Card';
import { DealResult } from '../components/DealResult';
import { Confetti, Film } from '../components/Film';
import { ShareDaily } from '../components/ShareDaily';
import { Souvenir } from '../components/Souvenir';
import { formatScore } from '../lib/cards';
import { dailyScoreOf, dayName } from '../lib/daily';
import { filmScript } from '../lib/film';
import { SeatFace } from '../components/Face';
import { LeaveButton } from '../components/LeaveButton';
import { ReadyButton } from '../components/ReadyButton';
import { ScoreChip } from '../components/ScoreChip';
import { ScoreSheet } from '../components/ScoreSheet';
import { SeatName } from '../components/SeatName';
import { seatName } from '../lib/names';
import { podiumCard, rankSeats } from '../lib/ranking';
import type { Send } from '../net/connection';
import { storage } from '../net/storage';
import { fr } from '../strings/fr';
import styles from './Final.module.css';

/**
 * The end of a session on the felt (AGENTS.md §5): each player receives a card by rank — the 21
 * to the winner, down to the Excuse for the last — then the score sheet, and the last deal
 * folded away. Everyone accepts to play again, or the host goes back to the lobby.
 */
export function Final({
  view,
  send,
  onLeave,
  film = false,
}: {
  view: RoomView;
  send: Send;
  onLeave?: (() => void) | undefined;
  /** The session has just ended on this page: its film plays first. */
  film?: boolean;
}) {
  const history = view.session?.history;
  const players = view.options.players;
  const script = useMemo(() => filmScript(history ?? [], players), [history, players]);
  const [playing, setPlaying] = useState(film);
  const [seen, setSeen] = useState(false);
  // The film over, the keyboard goes on from the ranking.
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (seen && !playing) heading.current?.focus();
  }, [seen, playing]);
  // Who played the session: a seat freed or taken since changes neither film nor photo.
  const [cast] = useState(view.seats);
  const session = { ...view, seats: cast };
  const ranking = rankSeats(view.session?.totals ?? []);
  const lastRank = ranking.at(-1)?.rank ?? 1;
  const winners = ranking.filter((r) => r.rank === 1).map((r) => seatName(view, r.seat));
  // The day's deal: this score, and the first one, which is the one kept to compare.
  const [daily] = useState(() => {
    const score = dailyScoreOf(view);
    return score && { score, kept: storage.keepDaily(score) };
  });
  const replayDeal = view.canReplayDeal ? () => send({ type: 'replayDeal' }) : undefined;
  if (playing && script) {
    return (
      <Film
        view={session}
        script={script}
        onEnd={() => {
          setPlaying(false);
          setSeen(true);
        }}
      />
    );
  }
  return (
    <main className={styles.final}>
      {seen && <Confetti />}
      <header className={styles.head}>
        <p className={styles.eyebrow}>
          {daily ? fr.daily.of(dayName(daily.score.day)) : fr.final.title}
        </p>
        <h1 ref={heading} tabIndex={-1} className={styles.title}>
          {daily
            ? fr.daily.score(formatScore(daily.score.score))
            : winners.length === 1
              ? fr.final.winner(winners[0] ?? '')
              : fr.final.tie(winners)}
        </h1>
        {daily && daily.kept.score !== daily.score.score && (
          <p className={styles.eyebrow}>{fr.daily.kept(formatScore(daily.kept.score))}</p>
        )}
      </header>
      <ol className={styles.podium} aria-label={fr.final.ranking}>
        {ranking.map(({ seat, total, rank }) => (
          <li key={seat} className={rank === 1 ? styles.first : ''}>
            <span className={styles.card}>
              <CardFace card={podiumCard(rank, lastRank)} />
            </span>
            <span className={styles.rank}>{fr.final.rank(rank)}</span>
            <SeatFace view={view} seat={seat} />
            <span className={styles.name}>
              <SeatName view={view} seat={seat} />
            </span>
            <ScoreChip value={total} />
          </li>
        ))}
      </ol>
      {/* Everyone at the table accepts to play again (AGENTS.md §5); the host may instead go
          back to the lobby. */}
      <div className={`${ui.row} ${styles.actions}`}>
        {daily ? (
          <>
            <ShareDaily daily={daily.kept} primary />
            {replayDeal && (
              <button type="button" className={ui.button} onClick={replayDeal}>
                {fr.replayDeal.button}
              </button>
            )}
          </>
        ) : view.seats.some((occupant) => occupant.kind === 'empty') ? (
          // A player left: the seat must be filled, in the lobby, before another session.
          <p className={styles.seatFree}>{fr.final.seatFree}</p>
        ) : (
          <ReadyButton
            view={view}
            ready={view.replayReady ?? []}
            label={fr.final.replay}
            onReady={() => send({ type: 'newSession' })}
          />
        )}
        {view.you.isHost && !daily && (
          <button type="button" className={ui.button} onClick={() => send({ type: 'backToLobby' })}>
            {fr.final.backToLobby}
          </button>
        )}
        {onLeave && <LeaveButton confirm={false} onLeave={onLeave} />}
      </div>
      <div className={styles.memories}>
        {script && (
          <button
            type="button"
            className={`${ui.button} ${ui.quiet}`}
            onClick={() => setPlaying(true)}
          >
            {fr.film.again}
          </button>
        )}
        <Souvenir view={session} script={script} />
      </div>
      <div className={`${ui.panel} ${styles.sheet}`}>
        <ScoreSheet view={view} />
      </div>
      {/* The last deal ends the session: its breakdown stays at hand (AGENTS.md §6). */}
      <details className={styles.lastDeal} open={daily !== null}>
        <summary>{fr.final.lastDeal}</summary>
        <DealResult view={view} send={send} onReplay={daily ? undefined : replayDeal} />
      </details>
    </main>
  );
}
