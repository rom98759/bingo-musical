import type { Card, Goal, GoalKind, LineRef } from "../pack/types.ts";

export interface Line extends LineRef {
  cells: number[];
}

/** The goals a host can switch on, in the order shown. */
export const CHOICES: readonly Goal[] = [
  { kind: "row", count: 1 }, { kind: "column", count: 1 }, { kind: "diagonal", count: 1 },
  { kind: "any", count: 2 }, { kind: "any", count: 3 }, { kind: "any", count: 4 }, { kind: "full", count: 1 },
];

export const sameGoal = (a: Goal, b: Goal): boolean => a.kind === b.kind && a.count === b.count;

export function toggleGoal(goals: readonly Goal[], goal: Goal): Goal[] {
  return CHOICES.filter(c => goals.some(g => sameGoal(g, c)) !== sameGoal(c, goal));
}

const cache = new Map<number, Line[]>();

/** Rows, then columns, then the two diagonals. */
export function linesOf(size: number): Line[] {
  let lines = cache.get(size);
  if (!lines) {
    const n = Array.from({ length: size }, (_, i) => i);
    lines = [
      ...n.map((r): Line => ({ kind: "row", index: r, cells: n.map(c => r * size + c) })),
      ...n.map((c): Line => ({ kind: "column", index: c, cells: n.map(r => r * size + c) })),
      { kind: "diagonal", index: 0, cells: n.map(k => k * (size + 1)) },
      { kind: "diagonal", index: 1, cells: n.map(k => (k + 1) * (size - 1)) },
    ];
    cache.set(size, lines);
  }
  return lines;
}

/** The most lines a goal may ask for: all the rows or all the columns would be a full card. */
export function maxCount(kind: GoalKind, size: number): number {
  return kind === "full" ? 1 : kind === "diagonal" ? 2 : kind === "any" ? 4 : size - 1;
}

export const lineKey = (line: LineRef): string => `${line.kind} ${line.index}`;

const NONE: ReadonlySet<string> = new Set();
const everyCell = (card: Card) => card.map((_, i) => i);
const cellsOf = (lines: Line[]) => [...new Set(lines.flatMap(l => l.cells))];

function usable(card: Card, kind: GoalKind, used: ReadonlySet<string>): Line[] {
  return linesOf(Math.sqrt(card.length)).filter(l => (kind === "any" || l.kind === kind) && !used.has(lineKey(l)));
}

export interface Win {
  /** Song count at which the goal was reached. */
  at: number;
  lines: Line[];
  cells: number[];
}

/** When the card wins if songs are played in this order, or null. Lines in `used` do not count. */
export function winAt(card: Card, played: readonly string[], goal: Goal, used = NONE): Win | null {
  const turn = new Map(played.map((id, i) => [id, i + 1]));
  const heard = card.map(id => (id === null ? 0 : turn.get(id) ?? Infinity));
  if (goal.kind === "full") {
    const at = Math.max(...heard);
    return at === Infinity ? null : { at, lines: [], cells: everyCell(card) };
  }
  const first = usable(card, goal.kind, used)
    .map(line => ({ line, at: Math.max(...line.cells.map(c => heard[c]!)) }))
    .sort((a, b) => a.at - b.at)
    .slice(0, goal.count);
  const at = first.at(-1)?.at ?? Infinity;
  if (first.length < goal.count || at === Infinity) return null;
  const lines = first.map(f => f.line);
  return { at, lines, cells: cellsOf(lines) };
}

export interface Near {
  lines: Line[];
  cells: number[];
  missing: string[];
}

/** The way to win needing the fewest songs, or null when no line is left to use. */
export function closest(card: Card, played: readonly string[], goal: Goal, used = NONE): Near | null {
  const done = new Set(played);
  const missingIn = (cells: number[]) => cells.map(c => card[c]!).filter(id => id !== null && !done.has(id));
  if (goal.kind === "full") {
    const cells = everyCell(card);
    return { lines: [], cells, missing: missingIn(cells) };
  }
  const lines = usable(card, goal.kind, used);
  let best: Near | null = null;
  // Lines share cells, so the best pair is not always made of the two best lines: try them all.
  const choose = (from: number, chosen: Line[]) => {
    if (chosen.length === goal.count) {
      const cells = cellsOf(chosen);
      const missing = missingIn(cells);
      if (!best || missing.length < best.missing.length) best = { lines: chosen, cells, missing };
      return;
    }
    for (let i = from; i < lines.length; i++) choose(i + 1, [...chosen, lines[i]!]);
  };
  choose(0, []);
  return best;
}
