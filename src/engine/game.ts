import type { Card, GameState } from "../pack/types.ts";
import { shuffled } from "./cards.ts";
import { closest, winAt } from "./goals.ts";

export interface Standings {
  /** Song count at which the first card won, null while nobody has. */
  at: number | null;
  /** Cards that won with that same song: more than one is a tie. */
  winners: number[];
  later: { card: number; at: number }[];
  /** Cards one song away from winning. */
  near: number[];
}

export function newGame(songIds: readonly string[], cardCount: number): GameState {
  return { order: [...songIds], played: [], goal: "line", names: Array(cardCount).fill(""), out: [] };
}

export function markPlayed(game: GameState, id: string): GameState {
  return game.played.includes(id) ? game : { ...game, played: [...game.played, id] };
}

export function unmark(game: GameState, id: string): GameState {
  return { ...game, played: game.played.filter(p => p !== id) };
}

export function nextSong(game: GameState): string | null {
  return game.order.find(id => !game.played.includes(id)) ?? null;
}

/** Same players, no song played. The order is drawn again only when a random source is given. */
export function restart(game: GameState, random?: () => number): GameState {
  return { ...game, order: random ? shuffled(game.order, random) : game.order, played: [], goal: "line" };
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
  };
}

export function standings(cards: readonly Card[], game: GameState): Standings {
  const won: { card: number; at: number }[] = [];
  const near: number[] = [];
  cards.forEach((card, i) => {
    if (game.out.includes(i)) return;
    const win = winAt(card, game.played, game.goal);
    if (win) won.push({ card: i, at: win.at });
    else if (closest(card, game.played, game.goal).missing.length === 1) near.push(i);
  });
  won.sort((a, b) => a.at - b.at);
  const at = won[0]?.at ?? null;
  return { at, winners: won.filter(w => w.at === at).map(w => w.card), later: won.filter(w => w.at !== at), near };
}
