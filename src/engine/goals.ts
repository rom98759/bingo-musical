import type { Card, GoalId } from "../pack/types.ts";

export interface Line {
  kind: "row" | "column" | "diagonal";
  /** From 0. For diagonals: 0 goes down to the right, 1 down to the left. */
  index: number;
  cells: number[];
}

/** A set of cells that wins once complete. */
export interface Target {
  lines: Line[];
  cells: number[];
}

export function linesOf(size: number): Line[] {
  const n = Array.from({ length: size }, (_, i) => i);
  return [
    ...n.map((r): Line => ({ kind: "row", index: r, cells: n.map(c => r * size + c) })),
    ...n.map((c): Line => ({ kind: "column", index: c, cells: n.map(r => r * size + c) })),
    { kind: "diagonal", index: 0, cells: n.map(k => k * (size + 1)) },
    { kind: "diagonal", index: 1, cells: n.map(k => (k + 1) * (size - 1)) },
  ];
}

function targetsOf(size: number, goal: GoalId): Target[] {
  const lines = linesOf(size);
  if (goal === "full") return [{ lines: [], cells: Array.from({ length: size * size }, (_, i) => i) }];
  if (goal === "two") {
    return lines.flatMap((a, i) => lines.slice(i + 1).map(b => ({
      lines: [a, b], cells: [...new Set([...a.cells, ...b.cells])],
    })));
  }
  return lines.filter(l => goal === "line" || l.kind === goal).map(l => ({ lines: [l], cells: l.cells }));
}

const cache = new Map<string, Target[]>();
function targets(card: Card, goal: GoalId): Target[] {
  const size = Math.sqrt(card.length);
  const key = `${size} ${goal}`;
  let found = cache.get(key);
  if (!found) cache.set(key, found = targetsOf(size, goal));
  return found;
}

/** When the card wins if songs are played in this order (`at` = song count), or null. */
export function winAt(card: Card, played: readonly string[], goal: GoalId): { at: number; target: Target } | null {
  const position = new Map(played.map((id, i) => [id, i + 1]));
  const songAt = card.map(id => (id === null ? 0 : position.get(id) ?? Infinity));
  let best: { at: number; target: Target } | null = null;
  for (const target of targets(card, goal)) {
    const at = Math.max(...target.cells.map(c => songAt[c]!));
    if (at < (best?.at ?? Infinity)) best = { at, target };
  }
  return best;
}

/** The target needing the fewest songs, and those songs. */
export function closest(card: Card, played: readonly string[], goal: GoalId): { target: Target; missing: string[] } {
  const done = new Set(played);
  return targets(card, goal)
    .map(target => ({
      target,
      missing: target.cells.map(c => card[c]!).filter(id => id !== null && !done.has(id)),
    }))
    .reduce((a, b) => (b.missing.length < a.missing.length ? b : a));
}

export function fullLines(card: Card, played: readonly string[]): Line[] {
  const done = new Set(played);
  return linesOf(Math.sqrt(card.length)).filter(l => l.cells.every(c => card[c] === null || done.has(card[c]!)));
}
