import { useId, type ReactElement } from 'react';
import { CARD_H, CARD_W } from './geometry';

/** The card backs a player may choose: the scan, and those drawn for the app. */
export const CARD_BACKS = ['grimaud', 'stars', 'diamonds', 'waves'] as const;
export type CardBackName = (typeof CARD_BACKS)[number];
type DrawnBack = Exclude<CardBackName, 'grimaud'>;

const STAR = 'M0 -6 L1.4 -1.4 L6 0 L1.4 1.4 L0 6 L-1.4 1.4 L-6 0 L-1.4 -1.4 Z';

/** One repeated motif each, the same either way up, so no card can be told by its back. */
const TILES: Readonly<Record<DrawnBack, { size: number; ground: string; art: ReactElement }>> = {
  stars: {
    size: 20,
    ground: '#26306B',
    art: (
      <>
        <path d={STAR} transform="translate(10 10)" fill="#F2D58A" />
        {[
          [0, 0],
          [20, 0],
          [0, 20],
          [20, 20],
        ].map(([x, y]) => (
          <circle key={`${x}-${y}`} cx={x} cy={y} r="1.4" fill="#C9D4FF" />
        ))}
      </>
    ),
  },
  diamonds: {
    size: 16,
    ground: '#8E2F3C',
    art: (
      <>
        <path d="M8 0 L16 8 L8 16 L0 8 Z" fill="#B4505A" />
        <path d="M8 5 L11 8 L8 11 L5 8 Z" fill="#F3DDBB" />
      </>
    ),
  },
  waves: {
    size: 20,
    ground: '#1F6A6E',
    art: (
      <>
        {[0, 10, 20].map((y) => (
          <path
            key={y}
            d={`M0 ${y} Q5 ${y - 6} 10 ${y} T20 ${y}`}
            fill="none"
            stroke="#A9DED3"
            strokeWidth="1.6"
          />
        ))}
      </>
    ),
  },
};

/** A drawn back, inside the card's own outline, in its paper frame. */
export function BackArt({ back }: { back: DrawnBack }) {
  const id = useId();
  const { size, ground, art } = TILES[back];
  return (
    <>
      <pattern
        id={id}
        x={CARD_W / 2}
        y={CARD_H / 2}
        width={size}
        height={size}
        patternUnits="userSpaceOnUse"
      >
        <rect width={size} height={size} fill={ground} />
        {art}
      </pattern>
      <rect x="6" y="6" width={CARD_W - 12} height={CARD_H - 12} rx="4" fill={`url(#${id})`} />
    </>
  );
}
