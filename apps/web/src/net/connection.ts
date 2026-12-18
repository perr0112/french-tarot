import type { ClientMessage, RoomView, ServerErrorCode, ServerMessage } from '@tarot/protocol';
import { LEGENDARY_FACE } from '@tarot/protocol';
import PartySocket from 'partysocket';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { Seat } from '@tarot/engine';
import { botMoodsOn } from '../lib/botMoods';
import { useReactions, type ShownReaction } from '../hooks/useReactions';
import { useThrows, type Throw } from '../hooks/useThrows';
import { useTableFun, type TableFun } from '../hooks/useTableFun';
import { atoutsProblem } from '../lib/atouts';
import { fr } from '../strings/fr';
import { storage } from './storage';

/** Sends one message to the room; panels get it injected so tests need no network. */
export type Send = (message: ClientMessage) => void;

export type ConnectionStatus =
  | 'connecting'
  | 'open'
  | 'reconnecting'
  /** The nickname is taken: the player must choose another. */
  | 'nicknameTaken'
  /** The room refused us for good (session in progress, opened elsewhere). */
  | 'refused';

const PARTY_HOST: string = import.meta.env.VITE_PARTY_HOST ?? 'localhost:8787';
const FINAL_ERRORS: ReadonlySet<ServerErrorCode> = new Set([
  'SESSION_IN_PROGRESS',
  'REPLACED_BY_NEW_CONNECTION',
]);

export interface RoomConnection {
  readonly status: ConnectionStatus;
  readonly view: RoomView | null;
  /** The last error the room answered, until dismissed. */
  readonly error: ServerErrorCode | null;
  readonly send: Send;
  readonly dismissError: () => void;
  /** Leaves the table for good: a bot takes the seat; the stored token is forgotten. */
  readonly leave: () => void;
  /** Reactions just sent at the table, by seat, while they are shown. */
  readonly reactions: ReadonlyMap<Seat, ShownReaction>;
  /** Things just thrown at players, in the air or on their target. */
  readonly throws: readonly Throw[];
  /** What the table's keys bring: fists, snails, chalk. */
  readonly fun: TableFun;
}

/** Whether a bot did this for fun: the player may choose not to see it (« Humeurs des Jade »). */
export function isFromBot(message: ServerMessage, seats: RoomView['seats']): boolean {
  const from =
    message.type === 'reaction' || message.type === 'knock'
      ? message.seat
      : message.type === 'throw' || message.type === 'snail'
        ? message.from
        : undefined;
  return from !== undefined && seats[from]?.kind === 'bot';
}

/** One attempt to sit at the table; a new object retries, even with the same nickname. */
export interface JoinRequest {
  readonly nickname: string;
  /** Opens the room on the deal of the day. */
  readonly daily: boolean;
}

/** Joins room `code` as the requested nickname (or by the stored token), keeps the latest snapshot. */
export function useRoomConnection(code: string, request: JoinRequest | null): RoomConnection {
  const [status, setStatus] = useState<ConnectionStatus>('connecting');
  const [view, setView] = useState<RoomView | null>(null);
  const [error, setError] = useState<ServerErrorCode | null>(null);
  const reactions = useReactions();
  const addReaction = reactions.add;
  const throws = useThrows();
  const addThrow = throws.add;
  const { fun, addKnock, addSnail, addChalk, onCat } = useTableFun();
  const socketRef = useRef<PartySocket | null>(null);
  /**
   * The current connection's flag, set once its socket must not reconnect (refused, left,
   * replaced): one per connection, so an old socket closing never touches the new one.
   */
  const endRef = useRef<{ final: boolean } | null>(null);

  useEffect(() => {
    if (request === null) return;
    const { nickname, daily } = request;
    const socket = new PartySocket({ host: PARTY_HOST, party: 'room', room: code });
    socketRef.current = socket;
    const end = { final: false };
    endRef.current = end;

    socket.addEventListener('open', () => {
      setStatus('open');
      const token = storage.token(code);
      const face = storage.face();
      socket.send(
        JSON.stringify({
          type: 'join',
          nickname,
          ...(token ? { token } : {}),
          ...(face ? { face } : {}),
          ...(daily ? { daily } : {}),
        } satisfies ClientMessage),
      );
    });
    socket.addEventListener('close', () => {
      if (!end.final) setStatus('reconnecting');
    });
    let seats: RoomView['seats'] = [];
    socket.addEventListener('message', (event: MessageEvent<string>) => {
      const message = JSON.parse(event.data) as ServerMessage;
      if (message.type === 'state') seats = message.view.seats;
      if (!botMoodsOn() && isFromBot(message, seats)) return;
      if (message.type === 'welcome') storage.saveToken(code, message.token);
      else if (message.type === 'state') setView(message.view);
      else if (message.type === 'reaction') addReaction(message.seat, message.emoji);
      else if (message.type === 'throw') addThrow(message.from, message.to, message.item);
      else if (message.type === 'knock') addKnock({ seat: message.seat, power: message.power });
      else if (message.type === 'snail') addSnail({ target: message.target });
      else if (message.type === 'cat') onCat(message.event, message.seat);
      else if (message.type === 'chalk') addChalk({ seat: message.seat, points: message.points });
      else if (message.type === 'code')
        console.info(fr.code[message.accepted ? 'accepted' : 'refused']);
      else if (message.code === 'NICKNAME_TAKEN') {
        end.final = true;
        setStatus('nicknameTaken');
        socket.close();
      } else {
        setError(message.code);
        if (FINAL_ERRORS.has(message.code)) {
          end.final = true;
          setStatus('refused');
          socket.close();
        }
      }
    });
    return () => {
      end.final = true;
      socket.close();
      socketRef.current = null;
    };
  }, [code, request, addReaction, addThrow, addKnock, addSnail, addChalk, onCat]);

  const send = useCallback<Send>((message) => {
    socketRef.current?.send(JSON.stringify(message));
  }, []);
  const dismissError = useCallback(() => setError(null), []);
  const leave = useCallback(() => {
    if (endRef.current) endRef.current.final = true;
    socketRef.current?.send(JSON.stringify({ type: 'leave' } satisfies ClientMessage));
    socketRef.current?.close();
    storage.forgetToken(code);
  }, [code]);
  const players = view?.options.players ?? null;
  // The host code is typed in the browser console: tarot("…") (AGENTS.md §5).
  useEffect(() => {
    // And `tarot.hacker()`: one's own name scrambling like a hacker's, for everyone, on or off.
    // And `tarot.atouts(8, "…")`: that many trumps in one's next hand, under the same code.
    const host = window as Window & {
      tarot?: ((code: string) => void) & {
        hacker: () => void;
        legende: () => void;
        atouts: (count: number, code: string) => void;
      };
    };
    host.tarot = Object.assign((secret: string) => send({ type: 'code', code: String(secret) }), {
      hacker: () => send({ type: 'hacker' }),
      // The legendary face, found nowhere else: on, or off.
      legende: () => {
        const face = storage.toggleLegendary();
        send({ type: 'face', face });
        console.info(fr.faces[face === LEGENDARY_FACE ? 'legendaryOn' : 'legendaryOff']);
      },
      atouts: (count: number, secret: string) => {
        const problem = atoutsProblem(count, secret, players);
        if (problem === null) send({ type: 'code', code: String(secret), trumps: count });
        else console.info(problem);
      },
    });
    return () => {
      delete host.tarot;
    };
  }, [send, players]);

  return {
    status,
    view,
    error,
    send,
    dismissError,
    leave,
    reactions: reactions.shown,
    throws: throws.active,
    fun,
  };
}
