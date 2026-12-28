import type { Card, Claim, GameState, LineRef } from "../pack/types.ts";
import { closest, lineKey, linesOf, winAt, type Line } from "./goals.ts";

/**
 * Lines the card can no longer use. A line counts once per number of lines asked: validated alone,
 * it still counts in the two-line round.
 */
function usedLines(game: GameState, card: number): Set<string> {
  return new Set(game.claims
    .filter(c => c.card === card && c.goal.count === game.goal.count)
    .flatMap(c => c.lines.map(lineKey)));
}

const fullClaim = (game: GameState, card: number): Claim | null =>
  game.claims.find(c => c.card === card && c.goal.kind === "full") ?? null;

export interface CompleteLine extends Line {
  /** Song count at which the line was completed. */
  at: number;
  claimed: Claim | null;
}

/** Facts for the host, who decides: nothing here says who should get the prize. */
export interface CardCheck {
  /** The current goal is reached with lines not validated yet. */
  ok: boolean;
  at: number | null;
  /** The song that completed the goal. */
  lastSong: string | null;
  /** The lines that reach the goal, or the ones closest to it. */
  target: Line[];
  cells: number[];
  missing: string[];
  /** Every complete line, whatever the goal. */
  lines: CompleteLine[];
  full: { done: number; total: number; claimed: Claim | null };
  /** Per cell: the turn its song was played, 0 = free cell, null = not heard yet. */
  heardAt: (number | null)[];
}

export function checkCard(cards: readonly Card[], game: GameState, index: number): CardCheck {
  const card = cards[index];
  if (!card) throw new RangeError(`No card at position ${index}`);
  const { played, goal } = game;
  const turn = new Map(played.map((id, i) => [id, i + 1]));
  const heardAt = card.map(id => (id === null ? 0 : turn.get(id) ?? null));
  const used = usedLines(game, index);
  const claimed = fullClaim(game, index);
  const spent = goal.kind === "full" && claimed !== null;
  const win = spent ? null : winAt(card, played, goal, used);
  const near = spent ? null : closest(card, played, goal, used);
  const songs = heardAt.filter(t => t !== 0);
  return {
    ok: win !== null,
    at: win?.at ?? null,
    lastSong: win ? played[win.at - 1] ?? null : null,
    target: win?.lines ?? near?.lines ?? [],
    cells: win?.cells ?? near?.cells ?? [],
    missing: win ? [] : near?.missing ?? [],
    lines: linesOf(Math.sqrt(card.length))
      .filter(l => l.cells.every(c => heardAt[c] !== null))
      .map(l => ({
        ...l,
        at: Math.max(...l.cells.map(c => heardAt[c]!)),
        claimed: game.claims.find(c => c.card === index && c.lines.some(x => lineKey(x) === lineKey(l))) ?? null,
      })),
    full: { done: songs.filter(t => t !== null).length, total: songs.length, claimed },
    heardAt,
  };
}

/**
 * Records that the host accepted a win, so that the same lines cannot win twice.
 * `lines` are the ones the player showed, empty for a full card. Returns the same game if they do
 * not reach the current goal.
 */
export function claimLines(cards: readonly Card[], game: GameState, card: number, lines: readonly LineRef[]): GameState {
  const { goal, played } = game;
  const accept = (): GameState => ({
    ...game,
    claims: [...game.claims, { card, goal, lines: lines.map(({ kind, index }) => ({ kind, index })), at: played.length }],
  });
  const check = checkCard(cards, game, card);
  if (goal.kind === "full") return check.ok && !lines.length ? accept() : game;
  const keys = new Set(lines.map(lineKey));
  const complete = new Set(check.lines.map(lineKey));
  const used = usedLines(game, card);
  const valid = lines.length === goal.count && keys.size === lines.length
    && lines.every(l => (goal.kind === "any" || l.kind === goal.kind) && complete.has(lineKey(l)) && !used.has(lineKey(l)));
  return valid ? accept() : game;
}

export function unclaim(game: GameState, position: number): GameState {
  return { ...game, claims: game.claims.filter((_, i) => i !== position) };
}

export interface Overview {
  /** Cards that reach the goal now and are not validated, earliest first. */
  ready: { card: number; at: number }[];
  /** Cards that will reach it if the songs go on in the planned order, earliest first. */
  next: { card: number; at: number; songsLeft: number }[];
  /** Cards one song away. */
  near: number[];
}

export function overview(cards: readonly Card[], game: GameState): Overview {
  const { played, goal } = game;
  const done = new Set(played);
  const planned = [...played, ...game.order.filter(id => !done.has(id))];
  const result: Overview = { ready: [], next: [], near: [] };
  cards.forEach((card, i) => {
    if (game.out.includes(i) || (goal.kind === "full" && fullClaim(game, i))) return;
    const used = usedLines(game, i);
    const win = winAt(card, planned, goal, used);
    if (!win) return;
    if (win.at <= played.length) {
      result.ready.push({ card: i, at: win.at });
      return;
    }
    result.next.push({ card: i, at: win.at, songsLeft: win.at - played.length });
    if (closest(card, played, goal, used)?.missing.length === 1) result.near.push(i);
  });
  result.ready.sort((a, b) => a.at - b.at);
  result.next.sort((a, b) => a.at - b.at);
  return result;
}
