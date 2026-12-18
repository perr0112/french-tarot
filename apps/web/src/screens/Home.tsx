import { dayOf, MAX_NICKNAME_LENGTH } from '@tarot/protocol';
import { useState, type FormEvent } from 'react';
import { FacePicker } from '../components/Face';
import { ShareDaily } from '../components/ShareDaily';
import ui from '../design/ui.module.css';
import { formatScore } from '../lib/cards';
import { navigate, roomPath, type RouteState } from '../net/routing';
import { newRoomCode, normaliseRoomCode, ROOM_CODE_LENGTH, storage } from '../net/storage';
import { fr } from '../strings/fr';
import styles from './Home.module.css';

/** Pick a nickname, then create a table or join one with its code (AGENTS.md §5). */
export function Home() {
  const [nickname, setNickname] = useState(() => storage.nickname() ?? '');
  const [face, setFace] = useState(storage.face);
  const [code, setCode] = useState('');
  const [missingNickname, setMissingNickname] = useState(false);

  const [played] = useState(() => storage.daily(dayOf(Date.now())));

  const go = (roomCode: string, state?: RouteState) => {
    const name = nickname.trim();
    if (!name) return setMissingNickname(true);
    storage.saveNickname(name);
    navigate(roomPath(roomCode), state);
  };
  const join = (event: FormEvent) => {
    event.preventDefault();
    if (code.length === ROOM_CODE_LENGTH) go(code);
  };

  return (
    <main className={styles.home}>
      <h1 className={styles.title}>{fr.app.title}</h1>
      <p className={styles.tagline}>{fr.app.tagline}</p>
      <div className={`${ui.panel} ${styles.form}`}>
        <label className={styles.field}>
          <span className={ui.label}>{fr.home.nickname}</span>
          <input
            className={ui.field}
            value={nickname}
            maxLength={MAX_NICKNAME_LENGTH}
            autoComplete="nickname"
            onChange={(e) => {
              setNickname(e.target.value);
              setMissingNickname(false);
            }}
          />
        </label>
        <div className={styles.field}>
          <span className={ui.label}>{fr.faces.label}</span>
          <FacePicker
            value={face}
            onChange={(next) => {
              setFace(next);
              storage.saveFace(next);
            }}
          />
        </div>
        {missingNickname && <p className={styles.error}>{fr.home.nicknameRequired}</p>}
        <button
          type="button"
          className={`${ui.button} ${ui.primary}`}
          onClick={() => go(newRoomCode())}
        >
          {fr.home.create}
        </button>
        <div className={styles.daily}>
          <button
            type="button"
            className={ui.button}
            onClick={() => go(newRoomCode(), { daily: true })}
          >
            {played ? fr.daily.again : fr.daily.title}
          </button>
          <span className={ui.label}>
            {played ? fr.daily.kept(formatScore(played.score)) : fr.daily.hint}
          </span>
          {played && <ShareDaily daily={played} />}
        </div>
        <form className={styles.join} onSubmit={join}>
          <label className={styles.field}>
            <span className={ui.label}>{fr.home.code}</span>
            <input
              className={`${ui.field} ${styles.code}`}
              value={code}
              inputMode="text"
              autoCapitalize="characters"
              onChange={(e) => setCode(normaliseRoomCode(e.target.value))}
            />
          </label>
          <button type="submit" className={ui.button} disabled={code.length !== ROOM_CODE_LENGTH}>
            {fr.home.join}
          </button>
        </form>
      </div>
      <p className={styles.credit}>{fr.app.cardCredit}</p>
    </main>
  );
}
