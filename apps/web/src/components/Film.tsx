import type { RoomView } from '@tarot/protocol';
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import ui from '../design/ui.module.css';
import { formatScore } from '../lib/cards';
import type { FilmScript } from '../lib/film';
import { seatName } from '../lib/names';
import { madeTone } from '../lib/score';
import { useStill } from '../lib/theme';
import { fr } from '../strings/fr';
import { SeatFace } from './Face';
import styles from './Film.module.css';

const SCENES = ['opening', 'race', 'highlight', 'awards'] as const;
type Scene = (typeof SCENES)[number];

/** How long each scene lasts: about twenty seconds in all. */
export const SCENE_MS: Readonly<Record<Scene, number>> = {
  opening: 3000,
  race: 7000,
  highlight: 4500,
  awards: 6500,
};
/** The race's last positions are read for a while before the next scene. */
const RACE_REST_MS = 1500;
/** However few the deals, a step never drags. */
const RACE_STEP_MAX_MS = 1400;

/** The race: each seat's face runs along its lane, deal after deal. */
function Race({ view, script }: { view: RoomView; script: FilmScript }) {
  const { race } = script;
  const [step, setStep] = useState(0);
  const stepMs = Math.min(RACE_STEP_MAX_MS, (SCENE_MS.race - RACE_REST_MS) / race.length);
  useEffect(() => {
    if (step >= race.length - 1) return;
    const timer = setTimeout(() => setStep(step + 1), stepMs);
    return () => clearTimeout(timer);
  }, [step, race.length, stepMs]);
  const all = race.flat();
  const low = Math.min(...all);
  const span = Math.max(1, Math.max(...all) - low);
  const totals = race[step] ?? [];
  return (
    <ol className={styles.race} style={{ '--step': `${stepMs}ms` } as CSSProperties}>
      {totals.map((total, seat) => (
        <li key={seat} className={styles.lane}>
          <span className={styles.runner} style={{ '--at': (total - low) / span } as CSSProperties}>
            <SeatFace view={view} seat={seat} />
            <span className={styles.tag}>
              {seatName(view, seat)} <strong>{formatScore(total)}</strong>
            </span>
          </span>
        </li>
      ))}
    </ol>
  );
}

function Highlight({ view, script }: { view: RoomView; script: FilmScript }) {
  const { highlight: deal } = script;
  return (
    <div className={styles.highlight}>
      <SeatFace view={view} seat={deal.taker} className={styles.star} />
      <p className={styles.big}>
        {fr.table.contract(fr.bid[deal.contract], seatName(view, deal.taker))}
      </p>
      <p className={`${styles.slip} ${madeTone(deal.made)}`}>
        {deal.made ? fr.result.made(deal.gap) : fr.result.failed(deal.gap)}
        {' · '}
        {formatScore(deal.perSeat[deal.taker] ?? 0)}
      </p>
    </div>
  );
}

function Awards({ view, script }: { view: RoomView; script: FilmScript }) {
  return (
    <ul className={styles.awards}>
      {script.awards.map(({ seat, title, value }, i) => (
        <li key={seat} style={{ '--i': i } as CSSProperties}>
          <SeatFace view={view} seat={seat} className={styles.portrait} />
          <span>{seatName(view, seat)}</span>
          <strong className={styles.award}>{fr.film.titles[title]}</strong>
          <span className={styles.why}>{fr.film.why[title](value)}</span>
        </li>
      ))}
    </ul>
  );
}

/**
 * The end-of-session film (AGENTS.md §6): the curtain, the race, the great deal, the titles. It
 * ends by itself or is passed at any time; with less motion it is one still page, left by hand.
 */
export function Film({
  view,
  script,
  onEnd,
}: {
  view: RoomView;
  script: FilmScript;
  onEnd: () => void;
}) {
  const still = useStill();
  const [scene, setScene] = useState<Scene>('opening');
  const skip = useRef<HTMLButtonElement>(null);
  const end = useRef(onEnd);
  useEffect(() => {
    end.current = onEnd;
  });
  useEffect(() => skip.current?.focus(), []);
  useEffect(() => {
    const pressed = (event: KeyboardEvent) => {
      if (event.key === 'Escape') end.current();
    };
    window.addEventListener('keydown', pressed);
    return () => window.removeEventListener('keydown', pressed);
  }, []);
  useEffect(() => {
    if (still) return;
    const timer = setTimeout(() => {
      const next = SCENES[SCENES.indexOf(scene) + 1];
      if (next) setScene(next);
      else end.current();
    }, SCENE_MS[scene]);
    return () => clearTimeout(timer);
  }, [scene, still]);

  const shown: readonly Scene[] = still ? ['highlight', 'awards'] : [scene];
  return (
    <main className={styles.film} aria-label={fr.film.label} data-still={still ? '' : undefined}>
      {shown.map((name) => (
        <section key={name} className={styles.scene} data-scene-name={name}>
          <h1 className={styles.title}>{fr.film.scenes[name]}</h1>
          {name === 'opening' && (
            <ul className={styles.cast}>
              {view.seats.map((_, seat) => (
                <li key={seat} style={{ '--i': seat } as CSSProperties}>
                  <SeatFace view={view} seat={seat} className={styles.portrait} />
                  {seatName(view, seat)}
                </li>
              ))}
            </ul>
          )}
          {name === 'race' && <Race view={view} script={script} />}
          {name === 'highlight' && <Highlight view={view} script={script} />}
          {name === 'awards' && <Awards view={view} script={script} />}
        </section>
      ))}
      {!still && (
        <div aria-hidden="true">
          <div className={`${styles.curtain} ${styles.curtainLeft}`} />
          <div className={`${styles.curtain} ${styles.curtainRight}`} />
        </div>
      )}
      <button ref={skip} type="button" className={`${ui.button} ${styles.skip}`} onClick={onEnd}>
        {still ? fr.film.end : fr.film.skip}
      </button>
    </main>
  );
}

const CONFETTI = 36;

/** Confetti over the podium, once, for the winner. */
export function Confetti() {
  const still = useStill();
  if (still) return null;
  return (
    <div className={styles.confetti} aria-hidden="true">
      {Array.from({ length: CONFETTI }, (_, i) => (
        <span
          key={i}
          style={
            {
              '--x': `${(i * 37) % 100}%`,
              '--late': `${(i * 53) % 900}ms`,
              background: `var(--color-chalk-${i % 5})`,
            } as CSSProperties
          }
        />
      ))}
    </div>
  );
}
