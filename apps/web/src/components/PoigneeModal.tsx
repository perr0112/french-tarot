import type { RoomView } from '@tarot/protocol';
import { seatName } from '../lib/names';
import { fr } from '../strings/fr';
import { CardFace } from './Card';
import styles from './PoigneeModal.module.css';

/**
 * A poignée just declared, shown to the whole table in the middle of the board while the room
 * holds the game (AGENTS.md §3.6): it comes and goes with the room's view, by itself.
 */
export function PoigneeModal({ view }: { view: RoomView }) {
  const seat = view.poigneeShown;
  const poignee = view.deal?.poignees.find((p) => p.seat === seat);
  if (seat === null || !poignee) return null;
  const label = fr.table.poignee(seatName(view, seat), fr.poigneeLevel[poignee.level]);
  return (
    <div className={styles.veil}>
      <section className={styles.modal} role="status" aria-label={label}>
        <h2 className={styles.title}>{label}</h2>
        <ul className={styles.cards}>
          {poignee.cards.map((card) => (
            <li key={card}>
              <CardFace card={card} />
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
