import type { Card, GoalId } from "../pack/types.ts";
import { shuffled } from "./cards.ts";
import { winAt } from "./goals.ts";

/** Song counts at which the first card wins: 90% of games fall between `early` and `late`. */
export interface Forecast {
  early: number;
  median: number;
  late: number;
  /** Share of games (0 to 1) where several cards win with the same song. */
  tie: number;
}

export function simulate(
  cards: readonly Card[], songIds: readonly string[], goal: GoalId, runs = 300, random: () => number = Math.random,
): Forecast {
  const firsts: number[] = [];
  let ties = 0;
  for (let i = 0; i < runs; i++) {
    const order = shuffled(songIds, random);
    const wins = cards.map(card => winAt(card, order, goal)?.at ?? Infinity);
    const first = Math.min(...wins);
    firsts.push(first);
    if (wins.filter(at => at === first).length > 1) ties++;
  }
  firsts.sort((a, b) => a - b);
  const at = (share: number) => firsts[Math.floor((runs - 1) * share)]!;
  return { early: at(0.05), median: at(0.5), late: at(0.95), tie: ties / runs };
}
