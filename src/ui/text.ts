import type { Claim, Goal, LineRef } from "../pack/types.ts";

const KIND = { row: "ligne", column: "colonne", diagonal: "diagonale" } as const;

export const nth = (n: number): string => (n === 1 ? "1er" : `${n}e`);
export const plural = (n: number, word: string): string => `${n} ${word}${n > 1 ? "s" : ""}`;
export const lineName = (l: LineRef): string => `${KIND[l.kind]} ${l.index + 1}`;
export const goalName = ({ kind, count }: Goal): string =>
  kind === "full" ? "carte pleine" : kind === "any" ? (count === 1 ? "ligne" : `${count} lignes`) : count === 1 ? KIND[kind] : `${count} ${KIND[kind]}s`;
export const capital = (t: string): string => t.charAt(0).toUpperCase() + t.slice(1);
export const clock = (s: number): string => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
export const claimName = (c: Claim): string => (c.goal.kind === "full" ? "carte pleine" : joined(c.lines.map(lineName)));

export function joined(items: readonly (string | number)[], last = "et"): string {
  return items.length < 2 ? String(items[0] ?? "") : `${items.slice(0, -1).join(", ")} ${last} ${items.at(-1)}`;
}

/** "1:05" or "65" to seconds, null if it is neither. */
export function parseClock(text: string): number | null {
  const m = /^(?:(\d+):)?(\d+)$/.exec(text.trim());
  return m ? Number(m[1] ?? 0) * 60 + Number(m[2]) : null;
}
