import type { DailyScore } from '../lib/daily';
import { FACES, LEGENDARY_FACE, type Face } from '@tarot/protocol';

/** Per-viewer conveniences kept in localStorage; every access may fail (private mode). */
const safe = <T>(read: () => T, fallback: T): T => {
  try {
    return read();
  } catch {
    return fallback;
  }
};

const tokenKey = (code: string) => `tarot:token:${code}`;
const NICKNAME_KEY = 'tarot:nickname';
const FACE_KEY = 'tarot:face';
const LEGENDARY_KEY = 'tarot:legendary';
const DAILY_KEY = 'tarot:daily';

const plainFace = (): Face | null =>
  FACES.find((face) => face === safe(() => localStorage.getItem(FACE_KEY), null)) ?? null;

export const storage = {
  token: (code: string) => safe(() => localStorage.getItem(tokenKey(code)), null),
  saveToken: (code: string, token: string) =>
    safe(() => localStorage.setItem(tokenKey(code), token), undefined),
  forgetToken: (code: string) => safe(() => localStorage.removeItem(tokenKey(code)), undefined),
  nickname: () => safe(() => localStorage.getItem(NICKNAME_KEY), null),
  saveNickname: (nickname: string) =>
    safe(() => localStorage.setItem(NICKNAME_KEY, nickname), undefined),
  face: (): Face | null =>
    safe(() => localStorage.getItem(LEGENDARY_KEY), null) !== null ? LEGENDARY_FACE : plainFace(),
  /** The first score on `day`'s deal, if it has been played in this browser. */
  daily: (day: string): DailyScore | null =>
    safe(() => {
      const saved = JSON.parse(localStorage.getItem(DAILY_KEY) ?? 'null') as DailyScore | null;
      return saved?.day === day ? saved : null;
    }, null),
  /** Keeps the day's score, unless there is one already: the first one counts. Gives the one kept. */
  keepDaily: (score: DailyScore): DailyScore => {
    const first = storage.daily(score.day);
    if (first) return first;
    safe(() => localStorage.setItem(DAILY_KEY, JSON.stringify(score)), undefined);
    return score;
  },
  /** A plain face chosen: the legendary one, if worn, is taken off. */
  saveFace: (face: Face) =>
    safe(() => {
      localStorage.removeItem(LEGENDARY_KEY);
      localStorage.setItem(FACE_KEY, face);
    }, undefined),
  /** Puts the legendary face on, or takes it off for the plain one chosen before. */
  toggleLegendary: (): Face => {
    const on = storage.face() !== LEGENDARY_FACE;
    safe(() => {
      if (on) localStorage.setItem(LEGENDARY_KEY, '1');
      else localStorage.removeItem(LEGENDARY_KEY);
    }, undefined);
    return on ? LEGENDARY_FACE : (plainFace() ?? FACES[0]);
  },
};

/** Room codes avoid look-alike characters (0/O, 1/I/L). */
const CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const ROOM_CODE_LENGTH = 6;

export function newRoomCode(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(ROOM_CODE_LENGTH));
  return Array.from(bytes, (b) => CODE_ALPHABET[b % CODE_ALPHABET.length]).join('');
}

export const normaliseRoomCode = (input: string) =>
  input
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, ROOM_CODE_LENGTH);
