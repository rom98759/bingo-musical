import type { Card, Claim, GameState, Goal, LineRef } from "../pack/types.ts";
import { closest, lineKey, linesOf, sameGoal, winAt, type Line, type Win } from "./goals.ts";

/**
 * Lines the card can no longer use for this goal. A line counts once per number of lines asked:
 * validated alone, it still counts towards two lines.
 */
function usedLines(game: GameState, card: number, goal: Goal): Set<string> {
  return new Set(game.claims
    .filter(c => c.card === card && c.goal.count === goal.count)
    .flatMap(c => c.lines.map(lineKey)));
}

const fullClaim = (game: GameState, card: number): Claim | null =>
  game.claims.find(c => c.card === card && c.goal.kind === "full") ?? null;

/** The goals this card may still win, with the lines that no longer count. */
const openGoals = (game: GameState, card: number) => game.goals
  .filter(goal => goal.kind !== "full" || !fullClaim(game, card))
  .map(goal => ({ goal, used: usedLines(game, card, goal) }));

/** One way the card wins now, for the host to validate. */
export interface CardWin extends Win {
  goal: Goal;
}

export interface CompleteLine extends Line {
  /** Song count at which the line was completed. */
  at: number;
  claimed: Claim | null;
}

/** Facts for the host, who decides: nothing here says who should get the prize. */
export interface CardCheck {
  /** A goal is reached with lines not validated yet. */
  ok: boolean;
  at: number | null;
  /** The song that completed the first goal reached. */
  lastSong: string | null;
  /** Every goal reached and not validated, earliest first. A single line is listed as often as the card has one. */
  wins: CardWin[];
  /** The goal closest to being reached when none is, null when nothing is left to win. */
  goal: Goal | null;
  target: Line[];
  cells: number[];
  missing: string[];
  /** Every complete line, whatever the goals. */
  lines: CompleteLine[];
  full: { done: number; total: number; claimed: Claim | null };
  /** Per cell: the turn its song was played, 0 = free cell, null = not heard yet. */
  heardAt: (number | null)[];
}

export function checkCard(cards: readonly Card[], game: GameState, index: number): CardCheck {
  const card = cards[index];
  if (!card) throw new RangeError(`No card at position ${index}`);
  const { played } = game;
  const turn = new Map(played.map((id, i) => [id, i + 1]));
  const heardAt = card.map(id => (id === null ? 0 : turn.get(id) ?? null));
  const lines = linesOf(Math.sqrt(card.length))
    .filter(l => l.cells.every(c => heardAt[c] !== null))
    .map(l => ({
      ...l,
      at: Math.max(...l.cells.map(c => heardAt[c]!)),
      claimed: game.claims.find(c => c.card === index && c.lines.some(x => lineKey(x) === lineKey(l))) ?? null,
    }));
  const goals = openGoals(game, index);
  const wins = goals.flatMap(({ goal, used }): CardWin[] => {
    if (goal.kind !== "full" && goal.count === 1) {
      return lines.filter(l => (goal.kind === "any" || l.kind === goal.kind) && !used.has(lineKey(l)))
        .map(({ kind, index: i, cells, at }) => ({ goal, at, cells, lines: [{ kind, index: i, cells }] }));
    }
    const win = winAt(card, played, goal, used);
    return win ? [{ goal, ...win }] : [];
  }).sort((a, b) => a.at - b.at);
  const first = wins[0];
  const near = first ? undefined : goals
    .flatMap(({ goal, used }) => { const n = closest(card, played, goal, used); return n ? [{ goal, ...n }] : []; })
    .sort((a, b) => a.missing.length - b.missing.length)[0];
  const songs = heardAt.filter(t => t !== 0);
  return {
    ok: first !== undefined,
    at: first?.at ?? null,
    lastSong: first ? played[first.at - 1] ?? null : null,
    wins,
    goal: (first ?? near)?.goal ?? null,
    target: (first ?? near)?.lines ?? [],
    cells: (first ?? near)?.cells ?? [],
    missing: near?.missing ?? [],
    lines,
    full: { done: songs.filter(t => t !== null).length, total: songs.length, claimed: fullClaim(game, index) },
    heardAt,
  };
}

/**
 * Records that the host accepted a win, so that the same lines cannot win twice.
 * `lines` are the ones the player showed, empty for a full card. Returns the same game if they do
 * not reach this goal or if it is not switched on.
 */
export function claimLines(cards: readonly Card[], game: GameState, card: number, goal: Goal, lines: readonly LineRef[]): GameState {
  const accept = (): GameState => ({
    ...game,
    claims: [...game.claims, { card, goal, lines: lines.map(({ kind, index }) => ({ kind, index })), at: game.played.length }],
  });
  if (!game.goals.some(g => sameGoal(g, goal))) return game;
  const check = checkCard(cards, game, card);
  if (goal.kind === "full") return check.wins.some(w => w.goal.kind === "full") && !lines.length ? accept() : game;
  const keys = new Set(lines.map(lineKey));
  const complete = new Set(check.lines.map(lineKey));
  const used = usedLines(game, card, goal);
  const valid = lines.length === goal.count && keys.size === lines.length
    && lines.every(l => (goal.kind === "any" || l.kind === goal.kind) && complete.has(lineKey(l)) && !used.has(lineKey(l)));
  return valid ? accept() : game;
}

export function unclaim(game: GameState, position: number): GameState {
  return { ...game, claims: game.claims.filter((_, i) => i !== position) };
}

export interface Overview {
  /** Cards that reach a goal now and are not validated, earliest first. */
  ready: { card: number; at: number }[];
  /** Cards that will reach it if the songs go on in the planned order, earliest first. */
  next: { card: number; at: number; songsLeft: number }[];
  /** Cards one song away. */
  near: number[];
}

export function overview(cards: readonly Card[], game: GameState): Overview {
  const { played } = game;
  const done = new Set(played);
  const planned = [...played, ...game.order.filter(id => !done.has(id))];
  const result: Overview = { ready: [], next: [], near: [] };
  cards.forEach((card, i) => {
    if (game.out.includes(i)) return;
    const goals = openGoals(game, i);
    const win = goals.map(({ goal, used }) => winAt(card, planned, goal, used))
      .filter(w => w !== null).sort((a, b) => a.at - b.at)[0];
    if (!win) return;
    if (win.at <= played.length) {
      result.ready.push({ card: i, at: win.at });
      return;
    }
    result.next.push({ card: i, at: win.at, songsLeft: win.at - played.length });
    if (goals.some(({ goal, used }) => closest(card, played, goal, used)?.missing.length === 1)) result.near.push(i);
  });
  result.ready.sort((a, b) => a.at - b.at);
  result.next.sort((a, b) => a.at - b.at);
  return result;
}
