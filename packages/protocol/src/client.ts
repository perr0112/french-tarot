import { ALL_CARDS, CONTRACTS, PLAYER_COUNTS, type Action, type Card } from '@tarot/engine';
import { z } from 'zod';
import {
  BOT_LEVELS,
  BOT_SPEEDS,
  MAX_DEALS,
  MAX_CODE_LENGTH,
  MAX_NICKNAME_LENGTH,
  CHALK_SPAN,
  WORN_FACES,
  MAX_CHALK_POINTS,
  REACTIONS,
  THROW_ITEMS,
  type RoomOptions,
} from './options';

/** Drops keys whose value is undefined, as `exactOptionalPropertyTypes` requires. */
function defined<T extends object>(value: T): { [K in keyof T]: Exclude<T[K], undefined> } {
  return Object.fromEntries(Object.entries(value).filter(([, v]) => v !== undefined)) as {
    [K in keyof T]: Exclude<T[K], undefined>;
  };
}

const card = z.enum(ALL_CARDS as [Card, ...Card[]]);
const cards = z.array(card).max(ALL_CARDS.length);

const action = z
  .discriminatedUnion('type', [
    z.object({ type: z.literal('bid'), contract: z.enum(['pass', ...CONTRACTS]) }),
    z.object({ type: z.literal('callKing'), card }),
    z.object({ type: z.literal('ecart'), cards }),
    z.object({ type: z.literal('decideChelem'), announce: z.boolean() }),
    z.object({ type: z.literal('playCard'), card, poignee: cards.optional() }),
  ])
  .transform((value): Action => defined(value) as Action);

const options = z
  .object({
    players: z.literal(PLAYER_COUNTS).optional(),
    deals: z.int().min(1).max(MAX_DEALS).optional(),
    chelemAnnouncements: z.boolean().optional(),
    botSpeed: z.enum(BOT_SPEEDS).optional(),
  })
  .transform((value): Partial<RoomOptions> => defined(value));

const clientMessage = z.union([
  z
    .object({
      type: z.literal('join'),
      nickname: z.string().trim().min(1).max(MAX_NICKNAME_LENGTH),
      token: z.string().min(1).max(100).optional(),
      face: z.enum(WORN_FACES).optional(),
      /** Opening a room for the deal of the day: it starts at once, against bots. */
      daily: z.boolean().optional(),
    })
    .transform(defined),
  z.object({ type: z.literal('configure'), options }),
  z.object({
    type: z.literal('setBot'),
    seat: z.int().min(0),
    level: z.enum(BOT_LEVELS).nullable(),
  }),
  z.object({ type: z.literal('start') }),
  z.object({ type: z.literal('action'), action }),
  z.object({ type: z.literal('continue') }),
  z.object({ type: z.literal('newSession') }),
  z.object({ type: z.literal('backToLobby') }),
  /** Leaves the table for good: a bot takes the seat during a session. */
  z.object({ type: z.literal('leave') }),
  /** Lets a bot (Facile) play every decision of one's seat, or takes them back. */
  z.object({ type: z.literal('autoplay'), on: z.boolean() }),
  /** A lone player among bots: the deal in progress is dropped for a new one. */
  z.object({ type: z.literal('abandonDeal') }),
  /** A lone player among bots: the deal in progress, or the last one, again with the same cards. */
  z.object({ type: z.literal('replayDeal') }),
  /** Something thrown at another player, seen by everyone (seat: the target). */
  z.object({ type: z.literal('throw'), target: z.int().min(0), item: z.enum(THROW_ITEMS) }),
  /** The face one wears at the table. */
  z.object({ type: z.literal('face'), face: z.enum(WORN_FACES) }),
  /** A fist on the table (key T). */
  z.object({ type: z.literal('knock') }),
  /** A snail for the player who is thinking (key E). */
  z.object({ type: z.literal('snail') }),
  /** Points just drawn on the mat in chalk (key C), x then y. */
  z.object({
    type: z.literal('chalk'),
    points: z
      .array(z.tuple([z.int().min(0).max(CHALK_SPAN), z.int().min(0).max(CHALK_SPAN)]))
      .min(1)
      .max(MAX_CHALK_POINTS),
  }),
  /** The cat on the mat: stroked, or sent away. */
  z.object({ type: z.literal('cat'), act: z.enum(['pet', 'shoo']) }),
  /** One's own name scrambling like a hacker's, on or off (typed in the console). */
  z.object({ type: z.literal('hacker') }),
  /** A reaction shown at one's seat for a moment, to everyone at the table. */
  z.object({ type: z.literal('react'), emoji: z.enum(REACTIONS) }),
  /** The host code (typed in the browser console): an exceptional hand next deal. */
  z
    .object({
      type: z.literal('code'),
      code: z.string().min(1).max(MAX_CODE_LENGTH),
      /** That many trumps exactly, at random, rather than the exceptional hand. */
      trumps: z.int().min(0).max(21).optional(),
    })
    .transform(defined),
]);

/** Messages a client may send to its room: what the schema accepts, once validated. */
export type ClientMessage = z.output<typeof clientMessage>;

export type ParseResult =
  | { readonly ok: true; readonly message: ClientMessage }
  | { readonly ok: false; readonly error: { readonly code: 'INVALID_MESSAGE' } };

const invalid: ParseResult = { ok: false, error: { code: 'INVALID_MESSAGE' } };

/** Validates a message received from a client: a JSON string or an already parsed value. */
export function parseClientMessage(raw: unknown): ParseResult {
  let value = raw;
  if (typeof raw === 'string') {
    try {
      value = JSON.parse(raw);
    } catch {
      return invalid;
    }
  }
  const parsed = clientMessage.safeParse(value);
  return parsed.success ? { ok: true, message: parsed.data } : invalid;
}
