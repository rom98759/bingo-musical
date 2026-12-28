import type { GameState, Goal } from "../pack/types.ts";
import { shuffled } from "./cards.ts";
import { CHOICES } from "./goals.ts";

/** One line, whichever way it goes. */
export const FIRST_GOALS: Goal[] = CHOICES.filter(g => g.kind !== "full" && g.count === 1);

export function newGame(songIds: readonly string[], cardCount: number): GameState {
  return { order: [...songIds], played: [], goals: FIRST_GOALS, claims: [], names: Array(cardCount).fill(""), out: [] };
}

export function markPlayed(game: GameState, id: string): GameState {
  return game.played.includes(id) ? game : { ...game, played: [...game.played, id] };
}

export function unmark(game: GameState, id: string): GameState {
  return { ...game, played: game.played.filter(p => p !== id) };
}

/** `skipped` holds songs that could not play: passed over, yet not played. */
export function nextSong(game: GameState, skipped: ReadonlySet<string> = new Set()): string | null {
  return game.order.find(id => !game.played.includes(id) && !skipped.has(id)) ?? null;
}

/** Same players, no song played, nothing won. The order is drawn again only when a random source is given. */
export function restart(game: GameState, random?: () => number): GameState {
  return { ...game, order: random ? shuffled(game.order, random) : game.order, played: [], goals: FIRST_GOALS, claims: [] };
}

export function toggleOut(game: GameState, card: number): GameState {
  return { ...game, out: game.out.includes(card) ? game.out.filter(c => c !== card) : [...game.out, card] };
}

/** Follows a change in the song list or in the number of cards. */
export function syncGame(game: GameState, songIds: readonly string[], cardCount: number): GameState {
  const known = new Set(songIds);
  const kept = game.order.filter(id => known.has(id));
  const added = songIds.filter(id => !game.order.includes(id));
  return {
    ...game,
    order: [...kept, ...added],
    played: game.played.filter(id => known.has(id)),
    names: Array.from({ length: cardCount }, (_, i) => game.names[i] ?? ""),
    out: game.out.filter(c => c < cardCount),
    claims: game.claims.filter(c => c.card < cardCount),
  };
}
