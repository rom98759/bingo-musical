import { LIMITS } from "../pack/pack.ts";
import type { Card, Grid } from "../pack/types.ts";

export interface CardOptions extends Grid {
  count: number;
}

const songsPerCard = (o: Grid) => o.size ** 2 - (o.free ? 1 : 0);

/** How many cards with different songs a list allows, capped since only small values matter. */
function differentCards(songCount: number, perCard: number): number {
  let total = 1;
  const k = Math.min(perCard, songCount - perCard);
  for (let i = 1; i <= k && total <= LIMITS.cards; i++) total = (total * (songCount - k + i)) / i;
  return total;
}

/** Why these cards cannot be made, in words for the user, or null if they can. */
export function cardProblem(songCount: number, o: CardOptions): string | null {
  if (o.free && o.size % 2 === 0) return "Une grille 4×4 n'a pas de case centrale à offrir.";
  if (!Number.isInteger(o.count) || o.count < 1 || o.count > LIMITS.cards) {
    return `Choisis entre 1 et ${LIMITS.cards} cartes.`;
  }
  const need = songsPerCard(o);
  if (songCount < need) return `Cette grille demande au moins ${need} chansons : il en manque ${need - songCount}.`;
  const max = differentCards(songCount, need);
  if (o.count > max) {
    return `Avec ${songCount} chansons, on ne peut faire que ${max} ${max > 1 ? "cartes différentes" : "carte différente"} : ajoute des chansons.`;
  }
  return null;
}

export function shuffled<T>(list: readonly T[], random: () => number = Math.random): T[] {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  return a;
}

export function generateCards(songIds: readonly string[], o: CardOptions, random: () => number = Math.random): Card[] {
  const problem = cardProblem(songIds.length, o);
  if (problem) throw new RangeError(problem);
  const need = songsPerCard(o);
  const uses = new Map(songIds.map(id => [id, 0]));
  const seen = new Set<string>();
  const cards: Card[] = [];
  for (let tries = 0; cards.length < o.count; tries++) {
    const pool = shuffled(songIds, random);
    // Least used songs first keeps the spread even. On a tiny list that can keep giving the
    // same card, so after a while any combination will do.
    if (tries < 50) pool.sort((a, b) => uses.get(a)! - uses.get(b)!);
    const picked = pool.slice(0, need);
    const key = [...picked].sort().join("\n");
    if (seen.has(key)) continue;
    seen.add(key);
    for (const id of picked) uses.set(id, uses.get(id)! + 1);
    const card: Card = shuffled(picked, random);
    if (o.free) card.splice(need / 2, 0, null);
    cards.push(card);
    tries = -1;
  }
  return cards;
}

/** Positions of the cards showing this song: changing it makes them wrong once printed. */
export function cardsUsing(cards: readonly Card[], songId: string): number[] {
  return cards.flatMap((card, i) => (card.includes(songId) ? [i] : []));
}
