import { FACES, type Face } from '@tarot/protocol';
import type { RoomView } from '@tarot/protocol';
import type { Seat } from '@tarot/engine';
import { fr } from '../strings/fr';
import styles from './Face.module.css';

const INK = '#2B2A3A';
const LINE = { stroke: INK, strokeWidth: 2, strokeLinejoin: 'round' as const };

/** Each face's skin, hair and collar, its hair behind and in front of the head. */
const LOOKS: Readonly<
  Record<Face, { skin: string; hair: string; shirt: string; back?: string; front: string }>
> = {
  boyShort: {
    skin: '#F3C9A5',
    hair: '#5B3A24',
    shirt: '#4F86C6',
    front: 'M12 21 C11 10 17 7 25 7 C33 7 37 12 36 21 C33 17 30 15 25 16 C20 17 15 16 12 21 Z',
  },
  boyCurly: {
    skin: '#B77B52',
    hair: '#2E2320',
    shirt: '#E0843D',
    front:
      'M12 22 C8 19 9 14 12 13 C11 8 17 5 20 7 C23 3 29 4 30 7 C35 6 38 11 36 14 C40 16 39 20 36 22 C35 17 30 15 24 15 C18 15 13 17 12 22 Z',
  },
  girlLong: {
    skin: '#F6D5B8',
    hair: '#D9A441',
    shirt: '#C8577E',
    back: 'M10 40 C7 24 9 6 24 6 C39 6 41 24 38 40 Z',
    front: 'M12 22 C11 11 17 8 24 8 C31 8 37 11 36 22 C33 18 29 15 26 11 C24 15 17 18 12 22 Z',
  },
  girlBun: {
    skin: '#8D5A3B',
    hair: '#1F1A1E',
    shirt: '#5AA17F',
    back: 'M24 1 C29 1 31 4 31 7 C31 10 28 12 24 12 C20 12 17 10 17 7 C17 4 19 1 24 1 Z',
    front: 'M12 22 C11 12 16 8 24 8 C32 8 37 12 36 22 C34 16 30 13 24 13 C18 13 14 16 12 22 Z',
  },
};

/** A very simple face (AGENTS.md §6), or a bot's: decoration beside a name that says who it is. */
export function FaceIcon({
  face,
  className,
}: {
  face: Face | 'bot';
  className?: string | undefined;
}) {
  const look = face === 'bot' ? null : LOOKS[face];
  return (
    <svg
      className={`${styles.face} ${className ?? ''}`}
      viewBox="0 0 48 48"
      aria-hidden="true"
      data-face={face}
    >
      {look ? (
        <>
          {look.back && <path d={look.back} fill={look.hair} {...LINE} />}
          <path d="M7 47 C8 38 15 36 24 36 C33 36 40 38 41 47 Z" fill={look.shirt} {...LINE} />
          <ellipse cx="24" cy="24" rx="12" ry="14" fill={look.skin} {...LINE} />
          <path d={look.front} fill={look.hair} {...LINE} />
          <circle cx="19.5" cy="25" r="1.6" fill={INK} />
          <circle cx="28.5" cy="25" r="1.6" fill={INK} />
          <path d="M20 31 Q24 34 28 31" fill="none" {...LINE} strokeLinecap="round" />
        </>
      ) : (
        <>
          <path d="M24 11 V5" {...LINE} />
          <circle cx="24" cy="5" r="2.5" fill="#E2B04A" {...LINE} />
          <rect x="9" y="11" width="30" height="26" rx="7" fill="#C9CED6" {...LINE} />
          <circle cx="18" cy="23" r="2.5" fill={INK} />
          <circle cx="30" cy="23" r="2.5" fill={INK} />
          <path d="M18 31 H30" {...LINE} strokeLinecap="round" />
          <path d="M13 47 C14 40 18 40 24 40 C30 40 34 40 35 47 Z" fill="#9AA3AF" {...LINE} />
        </>
      )}
    </svg>
  );
}

/** The face at a seat: its player's, a bot's, or none while it is empty. */
export function SeatFace({
  view,
  seat,
  className,
}: {
  view: RoomView;
  seat: Seat;
  className?: string | undefined;
}) {
  const occupant = view.seats[seat];
  if (!occupant || occupant.kind === 'empty') return null;
  return <FaceIcon face={occupant.kind === 'bot' ? 'bot' : occupant.face} className={className} />;
}

/** The four faces to choose one's own from. */
export function FacePicker({
  value,
  onChange,
}: {
  value: Face | null;
  onChange: (face: Face) => void;
}) {
  return (
    <div className={styles.picker} role="group" aria-label={fr.faces.label}>
      {FACES.map((face) => (
        <button
          key={face}
          type="button"
          className={styles.choice}
          aria-pressed={face === value}
          aria-label={fr.faces.names[face]}
          title={fr.faces.names[face]}
          onClick={() => onChange(face)}
        >
          <FaceIcon face={face} />
        </button>
      ))}
    </div>
  );
}

/** On who bet right. */
export function CrownIcon() {
  return (
    <svg className={styles.icon} viewBox="0 0 24 24" aria-hidden="true">
      <path d="M3 19 L2 7 L8 12 L12 4 L16 12 L22 7 L21 19 Z" fill="#E2B04A" {...LINE} />
    </svg>
  );
}

/** Beside who strikes the table. */
export function FistIcon() {
  return (
    <svg className={styles.icon} viewBox="0 0 24 24" aria-hidden="true">
      <path
        d="M4 9 Q4 5 7 6 Q8 3 11 5 Q13 3 15 5 Q19 4 20 8 V14 Q20 20 13 20 Q4 20 4 14 Z"
        fill="#F3C9A5"
        {...LINE}
      />
      <path d="M8 6 V11 M11.5 5.5 V11 M15 6 V11 M5 13 H13" fill="none" {...LINE} />
    </svg>
  );
}
