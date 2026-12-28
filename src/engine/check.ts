import type { Card, GameState } from "../pack/types.ts";
import { closest, fullLines, winAt, type Line, type Target } from "./goals.ts";

export interface DatedLine extends Line {
  /** Song count at which the line was completed. */
  at: number;
}

/**
 * first: wins, nobody was faster. tie: wins with the same song as another card.
 * later: complete, but another card had won before. no: not complete.
 * absent: nobody is supposed to hold this card.
 */
export type Verdict = "first" | "tie" | "later" | "no" | "absent";

/** Everything the host needs to judge a shout and to prove the answer. */
export interface CardCheck {
  verdict: Verdict;
  /** Song count at which the card reached the goal, null if it has not. */
  at: number | null;
  /** The song that completed the goal. */
  lastSong: string | null;
  /** Songs played since then: more than 0 means a late shout. */
  songsSince: number;
  /** The winning cells, or the ones closest to winning. */
  target: Target;
  missing: string[];
  /** Cards that won before this one, first one first. */
  ahead: { card: number; at: number }[];
  tiedWith: number[];
  rows: DatedLine[];
  columns: DatedLine[];
  diagonals: DatedLine[];
  full: { done: number; total: number };
  /** Per cell: the turn its song was played, 0 = free cell, null = not heard yet. */
  heardAt: (number | null)[];
}

export function checkCard(cards: readonly Card[], game: GameState, index: number): CardCheck {
  const card = cards[index];
  if (!card) throw new RangeError(`No card at position ${index}`);
  const { played, goal } = game;
  const turn = new Map(played.map((id, i) => [id, i + 1]));
  const heardAt = card.map(id => (id === null ? 0 : turn.get(id) ?? null));
  const win = winAt(card, played, goal);
  const near = closest(card, played, goal);
  const at = win?.at ?? null;

  const others = cards.flatMap((other, i) => {
    const otherAt = i === index || game.out.includes(i) ? null : winAt(other, played, goal)?.at ?? null;
    return otherAt === null ? [] : [{ card: i, at: otherAt }];
  });
  const ahead = at === null ? [] : others.filter(o => o.at < at).sort((a, b) => a.at - b.at);
  const tiedWith = others.filter(o => o.at === at).map(o => o.card);

  const lines = fullLines(card, played)
    .map((line): DatedLine => ({ ...line, at: Math.max(...line.cells.map(c => heardAt[c] ?? 0)) }));
  const songs = heardAt.filter(t => t !== 0);

  return {
    verdict: game.out.includes(index) ? "absent" : at === null ? "no" : ahead.length ? "later" : tiedWith.length ? "tie" : "first",
    at,
    lastSong: at === null ? null : played[at - 1] ?? null,
    songsSince: at === null ? 0 : played.length - at,
    target: win?.target ?? near.target,
    missing: near.missing,
    ahead,
    tiedWith,
    rows: lines.filter(l => l.kind === "row"),
    columns: lines.filter(l => l.kind === "column"),
    diagonals: lines.filter(l => l.kind === "diagonal"),
    full: { done: songs.filter(t => t !== null).length, total: songs.length },
    heardAt,
  };
}
