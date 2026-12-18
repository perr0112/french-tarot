/** Rule parameters that depend on the number of players (AGENTS.md §3). */
export interface VariantConfig {
  readonly players: number;
  readonly cardsPerPlayer: number;
  readonly chienSize: number;
  /** Cards dealt to a player in one go; fewer in the last round if none are left. */
  readonly dealBatch: number;
  /** Exact number of trumps to show for each poignée level. */
  readonly poigneeSizes: Readonly<Record<PoigneeLevel, number>>;
  /**
   * Cards the taker calls to find partners: none in 3 or 4 players, one in 5 and 6, two in 7
   * (AGENTS.md §3.5).
   */
  readonly calls: 0 | 1 | 2;
}

export type PoigneeLevel = 'simple' | 'double' | 'triple';

/** Poignée bonuses, not multiplied (AGENTS.md §3.6). */
export const POIGNEE_BONUS: Readonly<Record<PoigneeLevel, number>> = {
  simple: 20,
  double: 30,
  triple: 40,
};

export const PLAYER_COUNTS = [3, 4, 5, 6, 7] as const;
export type PlayerCount = (typeof PLAYER_COUNTS)[number];

const VARIANTS: Record<PlayerCount, VariantConfig> = {
  3: {
    players: 3,
    cardsPerPlayer: 24,
    chienSize: 6,
    dealBatch: 4,
    poigneeSizes: { simple: 13, double: 15, triple: 18 },
    calls: 0,
  },
  4: {
    players: 4,
    cardsPerPlayer: 18,
    chienSize: 6,
    dealBatch: 3,
    poigneeSizes: { simple: 10, double: 13, triple: 15 },
    calls: 0,
  },
  5: {
    players: 5,
    cardsPerPlayer: 15,
    chienSize: 3,
    dealBatch: 3,
    poigneeSizes: { simple: 8, double: 10, triple: 13 },
    calls: 1,
  },
  // 6 and 7 players: house rules, the FFT has none (AGENTS.md §3).
  6: {
    players: 6,
    cardsPerPlayer: 12,
    chienSize: 6,
    dealBatch: 3,
    poigneeSizes: { simple: 7, double: 9, triple: 11 },
    calls: 1,
  },
  7: {
    players: 7,
    cardsPerPlayer: 11,
    chienSize: 1,
    dealBatch: 3,
    poigneeSizes: { simple: 6, double: 8, triple: 10 },
    calls: 2,
  },
};

export function isPlayerCount(players: number): players is PlayerCount {
  return Object.hasOwn(VARIANTS, players);
}

export function variantFor(players: PlayerCount): VariantConfig {
  return VARIANTS[players];
}

/** Poignée levels of a variant with their exact sizes, smallest first. */
export function poigneeLevels(
  players: PlayerCount,
): readonly { readonly level: PoigneeLevel; readonly size: number }[] {
  const sizes = variantFor(players).poigneeSizes;
  return (['simple', 'double', 'triple'] as const).map((level) => ({ level, size: sizes[level] }));
}
