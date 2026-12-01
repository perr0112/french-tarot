import type { PlayerCount } from '@tarot/engine';

/** Bot levels a host may seat: Facile, Moyen, Difficile. */
export const BOT_LEVELS = ['easy', 'medium', 'hard'] as const;
export type SeatBotLevel = (typeof BOT_LEVELS)[number];

export const BOT_SPEEDS = ['fast', 'normal', 'slow'] as const;

/** The reactions a player may send to the table (AGENTS.md §6). */
export const REACTIONS = ['😂', '👏', '😮', '😅', '🎉', '😡'] as const;
export type Reaction = (typeof REACTIONS)[number];

/** A player may react once every this many milliseconds. */
export const REACTION_INTERVAL_MS = 2000;

/** What a player may throw at another (AGENTS.md §6): for fun, it changes nothing in the game. */
export const THROW_ITEMS = ['cake', 'tomato', 'balloon', 'snowball', 'heart', 'fish'] as const;
export type ThrowItem = (typeof THROW_ITEMS)[number];

/** A player may throw something once every this many milliseconds. */
export const THROW_INTERVAL_MS = 3000;

/** The faces a player may wear at the table (AGENTS.md §6). */
export const FACES = ['boyShort', 'boyCurly', 'girlLong', 'girlBun'] as const;
/** Those, and the legendary one: never offered, only worn by its console command. */
export const LEGENDARY_FACE = 'legendary';
export const WORN_FACES = [...FACES, LEGENDARY_FACE] as const;
export type Face = (typeof WORN_FACES)[number];

/** A player changes face at most this often. */
export const FACE_INTERVAL_MS = 300;

/** A fist on the table (key T): once every this many milliseconds per player. */
export const KNOCK_INTERVAL_MS = 1000;
/** Fists that fall within this long of one another shake the table together. */
export const KNOCK_TOGETHER_MS = 2000;
/** A snail crosses the mat (key E) once every this many milliseconds, whoever sends it. */
export const SNAIL_INTERVAL_MS = 8000;
/** The cat leaves the table at least this long between two visits. */
export const CAT_GAP_MS = 120_000;
/** Past the gap, one card played in this many brings it. */
export const CAT_ODDS = 8;
/** How long it stays, unless shooed. */
export const CAT_STAY_MS = 15_000;
/** The cat is stroked at most this often by a player. */
export const CAT_PET_INTERVAL_MS = 800;
/** Chalk (key C): the points drawn are sent together this often. */
export const CHALK_INTERVAL_MS = 100;
export const MAX_CHALK_POINTS = 40;
/** Chalk points lie on the mat, from 0 to this on both axes. */
export const CHALK_SPAN = 1000;
export type BotSpeed = (typeof BOT_SPEEDS)[number];

/** Room options set by the host before a session starts (AGENTS.md §5). */
export interface RoomOptions {
  readonly players: PlayerCount;
  /** Number of played deals in a session. */
  readonly deals: number;
  readonly chelemAnnouncements: boolean;
  readonly botSpeed: BotSpeed;
}

export const DEFAULT_ROOM_OPTIONS: RoomOptions = {
  players: 4,
  deals: 8,
  chelemAnnouncements: true,
  botSpeed: 'normal',
};

export const MAX_DEALS = 99;
export const MAX_NICKNAME_LENGTH = 20;
/** Longest code a client may send (the host code, AGENTS.md §5). */
export const MAX_CODE_LENGTH = 200;
