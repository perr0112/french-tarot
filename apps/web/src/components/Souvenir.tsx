import type { RoomView } from '@tarot/protocol';
import { useRef, useState } from 'react';
import ui from '../design/ui.module.css';
import { tokens } from '../design/tokens';
import { formatScore } from '../lib/cards';
import type { FilmScript } from '../lib/film';
import { seatName } from '../lib/names';
import { rankSeats } from '../lib/ranking';
import { download, SOUVENIR_H, SOUVENIR_W, svgToPng } from '../lib/souvenir';
import { useSeason } from '../lib/theme';
import { fr } from '../strings/fr';
import { Landscape } from '../themes/scenery/scenes';
import { SEASON_THEMES } from '../themes/seasons';
import { SeatFace } from './Face';
import styles from './Souvenir.module.css';

const FONT = 'system-ui, sans-serif';
const { color } = tokens;
/** Long names keep inside their column. */
const NAME_LETTERS = 14;
/** The narrowest column all sizes are drawn for (5 players); six or seven shrink to fit. */
const COLUMN = (SOUVENIR_W - 120) / 5;
const short = (name: string) =>
  [...name].length > NAME_LETTERS ? `${[...name].slice(0, NAME_LETTERS - 1).join('')}…` : name;

/**
 * The postcard: the season's landscape, the players by rank and their titles. Every colour and
 * size is written in it, no stylesheet: it is turned into an image by itself.
 */
function Postcard({
  view,
  script,
  svg,
  date,
}: {
  view: RoomView;
  script: FilmScript | null;
  svg: React.Ref<SVGSVGElement>;
  date: Date;
}) {
  const season = useSeason();
  const { sky, colors } = SEASON_THEMES[season];
  const ranking = rankSeats(view.session?.totals ?? []);
  const column = (SOUVENIR_W - 120) / Math.max(1, ranking.length);
  const fit = Math.min(1, column / COLUMN);
  return (
    <svg
      ref={svg}
      xmlns="http://www.w3.org/2000/svg"
      viewBox={`0 0 ${SOUVENIR_W} ${SOUVENIR_H}`}
      width={SOUVENIR_W}
      height={SOUVENIR_H}
      className={styles.postcard}
      role="img"
      aria-label={[
        fr.souvenir.label,
        ...ranking.map(({ seat, total, rank }) => {
          const award = script?.awards.find((a) => a.seat === seat);
          const words = [fr.final.rank(rank), seatName(view, seat), formatScore(total)];
          return [...words, ...(award ? [fr.film.titles[award.title]] : [])].join(' ');
        }),
      ].join(', ')}
      fontFamily={FONT}
      textAnchor="middle"
    >
      <defs>
        <linearGradient id="souvenir-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={sky.top} />
          <stop offset="1" stopColor={sky.horizon} />
        </linearGradient>
        <clipPath id="souvenir-face">
          <circle cx="24" cy="24" r="24" />
        </clipPath>
      </defs>
      <rect width={SOUVENIR_W} height={SOUVENIR_H} fill="url(#souvenir-sky)" />
      <svg width={SOUVENIR_W} height={SOUVENIR_H}>
        <Landscape season={season} />
      </svg>
      <rect
        x="50"
        y="60"
        width={SOUVENIR_W - 100}
        height="430"
        rx="28"
        fill={colors.table ?? color.table}
        stroke={colors.rim ?? color.rim}
        strokeWidth="14"
      />
      <text x={SOUVENIR_W / 2} y="130" fontSize="44" fontWeight="600" fill={color['ink-on-table']}>
        {fr.souvenir.title}
      </text>
      <text x={SOUVENIR_W / 2} y="168" fontSize="22" fill={color['ink-on-table-muted']}>
        {fr.souvenir.date(date)}
      </text>
      {ranking.map(({ seat, total, rank }, i) => {
        const x = 60 + column * (i + 0.5);
        const award = script?.awards.find((a) => a.seat === seat);
        const size = (rank === 1 ? 130 : 104) * fit;
        return (
          <g key={seat}>
            <svg x={x - size / 2} y={320 - size} width={size} height={size} viewBox="0 0 48 48">
              <circle cx="24" cy="24" r="24" fill={color['surface-muted']} />
              <g clipPath="url(#souvenir-face)">
                <SeatFace view={view} seat={seat} />
              </g>
              {rank === 1 && (
                <circle cx="24" cy="24" r="23" fill="none" stroke={color.accent} strokeWidth="2" />
              )}
            </svg>
            <text x={x} y="358" fontSize={24 * fit} fontWeight="600" fill={color['ink-on-table']}>
              {short(seatName(view, seat))}
            </text>
            <text x={x} y="390" fontSize={22 * fit} fill={color['ink-on-table']}>
              {fr.final.rank(rank)} · {formatScore(total)}
            </text>
            {award && (
              <text x={x} y="430" fontSize={22 * fit} fontWeight="600" fill={color.accent}>
                {fr.film.titles[award.title]}
              </text>
            )}
          </g>
        );
      })}
    </svg>
  );
}

/** The souvenir photo (AGENTS.md §6): shown on demand, then saved as an image by the browser. */
export function Souvenir({ view, script }: { view: RoomView; script: FilmScript | null }) {
  const [open, setOpen] = useState(false);
  const [failed, setFailed] = useState(false);
  const [date] = useState(() => new Date());
  const svg = useRef<SVGSVGElement>(null);
  const save = () => {
    if (!svg.current) return;
    setFailed(false);
    svgToPng(svg.current).then(
      (blob) => download(blob, fr.souvenir.file(date)),
      () => setFailed(true),
    );
  };
  return (
    <section className={styles.souvenir} aria-label={fr.souvenir.label}>
      <button
        type="button"
        className={`${ui.button} ${ui.quiet}`}
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        {open ? fr.souvenir.close : fr.souvenir.open}
      </button>
      {open && (
        <>
          <Postcard view={view} script={script} svg={svg} date={date} />
          <button type="button" className={ui.button} onClick={save}>
            {fr.souvenir.save}
          </button>
          {failed && <p role="alert">{fr.souvenir.failed}</p>}
        </>
      )}
    </section>
  );
}
