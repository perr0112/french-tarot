import { useState } from 'react';
import ui from '../design/ui.module.css';
import { shareText, type DailyScore } from '../lib/daily';
import { fr } from '../strings/fr';

/** Copies the day's score, to paste to friends (AGENTS.md §5). */
export function ShareDaily({ daily, primary = false }: { daily: DailyScore; primary?: boolean }) {
  const [said, setSaid] = useState<string>(fr.daily.share);
  const copy = () => {
    const failed = () => setSaid(fr.daily.shareFailed);
    // No clipboard outside a secure page.
    if (!navigator.clipboard) return failed();
    navigator.clipboard.writeText(shareText(daily)).then(() => setSaid(fr.daily.shared), failed);
  };
  return (
    <button
      type="button"
      className={`${ui.button} ${primary ? ui.primary : ''}`}
      aria-live="polite"
      onClick={copy}
    >
      {said}
    </button>
  );
}
