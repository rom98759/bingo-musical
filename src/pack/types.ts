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

export type GoalId = "line" | "row" | "column" | "diagonal" | "two" | "full";

export interface GameState {
  order: string[];
  played: string[];
  goal: GoalId;
  /** One player name per card, "" = unknown. */
  names: string[];
  /** Positions of the cards nobody holds. */
  out: number[];
}

export interface Pack {
  title: string;
  theme: string;
  grid: Grid;
  /** Clip length, in seconds. */
  clip: number;
  songs: Song[];
  cards: Card[];
  game?: GameState;
}
