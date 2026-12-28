export type GridSize = 3 | 4 | 5;

export interface Grid {
  size: GridSize;
  /** Centre cell offered to everyone. Only possible on odd sizes. */
  free: boolean;
}

export interface Song {
  id: string;
  title: string;
  artist: string;
  /** Id of a music source. Unknown ids are kept: the file may come from a newer version. */
  source: string;
  /** What the source needs to find the song (YouTube id, file name…). Empty = not chosen yet. */
  ref: string;
  /** Clip start, in seconds. */
  start: number;
}

/** Song ids read row by row, null = free cell. A card's number is its position in the list + 1. */
export type Card = (string | null)[];

/** "any" accepts rows, columns and diagonals alike. */
export type GoalKind = "any" | "row" | "column" | "diagonal" | "full";

/** What a card needs to win: `count` lines of a kind. */
export interface Goal {
  kind: GoalKind;
  count: number;
}

export interface LineRef {
  kind: "row" | "column" | "diagonal";
  /** From 0. For diagonals: 0 goes down to the right, 1 down to the left. */
  index: number;
}

/** A win accepted by the host. */
export interface Claim {
  card: number;
  goal: Goal;
  /** Empty for a full card. */
  lines: LineRef[];
  /** Song count when the host accepted it. */
  at: number;
}

export interface GameState {
  order: string[];
  played: string[];
  /** What wins in this round: any of them is enough. */
  goals: Goal[];
  claims: Claim[];
  /** One player name per card, "" = unknown. */
  names: string[];
  /** Positions of the cards nobody holds. */
  out: number[];
}

/** Personal touches over the theme, "" = keep the theme's own. */
export interface Custom {
  /** Letters above the columns, used when there is one per column. */
  word: string;
  /** Text of the free cell. */
  free: string;
  /** #rrggbb */
  color: string;
}

export interface Pack {
  title: string;
  theme: string;
  custom: Custom;
  grid: Grid;
  /** Clip length, in seconds. */
  clip: number;
  /** Songs play to their end, whatever `clip` says. */
  whole: boolean;
  songs: Song[];
  cards: Card[];
  game?: GameState;
}
