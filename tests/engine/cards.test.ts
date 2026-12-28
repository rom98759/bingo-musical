import assert from "node:assert/strict";
import { test } from "node:test";
import { cardProblem, cardsUsing, generateCards, type CardOptions } from "../../src/engine/cards.ts";
import { seeded } from "./random.ts";

const ids = (n: number) => Array.from({ length: n }, (_, i) => `s${i + 1}`);
const make = (n: number, o: CardOptions, seed = 1) => generateCards(ids(n), o, seeded(seed));
const songsOf = (card: (string | null)[]) => card.filter(c => c !== null);
const setKey = (card: (string | null)[]) => songsOf(card).sort().join();

test("cards have the right shape, with the free cell in the centre only", () => {
  for (const [size, free] of [[3, true], [3, false], [4, false], [5, true], [5, false]] as const) {
    for (const card of make(40, { size, free, count: 20 })) {
      assert.equal(card.length, size * size);
      assert.deepEqual(card.flatMap((c, i) => (c === null ? [i] : [])), free ? [(size * size - 1) / 2] : []);
      assert.equal(new Set(card).size, card.length, "a song appears twice");
    }
  }
});

test("no two cards hold the same songs, even when almost every combination is needed", () => {
  for (const [n, o] of [
    [40, { size: 5, free: true, count: 300 }],
    [9, { size: 3, free: true, count: 9 }],
    [10, { size: 3, free: true, count: 45 }],
  ] as [number, CardOptions][]) {
    for (let seed = 0; seed < 5; seed++) {
      const cards = make(n, o, seed);
      assert.equal(new Set(cards.map(setKey)).size, o.count);
    }
  }
});

test("songs are spread evenly over the cards", () => {
  const uses = new Map<string, number>();
  for (const id of make(40, { size: 5, free: true, count: 30 }).flatMap(songsOf)) uses.set(id, (uses.get(id) ?? 0) + 1);
  assert.equal(uses.size, 40);
  const counts = [...uses.values()];
  assert.ok(Math.max(...counts) - Math.min(...counts) <= 1);
});

test("a song is not stuck to the same place on every card", () => {
  const places = new Set(make(30, { size: 5, free: true, count: 40 }).map(c => c.indexOf("s1")));
  assert.ok(places.size > 10);
});

test("a list that is too short is refused with the number of missing songs", () => {
  assert.match(cardProblem(20, { size: 5, free: true, count: 10 }) ?? "", /24 chansons.*manque 4/);
  assert.throws(() => make(20, { size: 5, free: true, count: 10 }), RangeError);
});

test("asking for more different cards than the list allows is refused", () => {
  assert.match(cardProblem(24, { size: 5, free: true, count: 2 }) ?? "", /1 carte différente/);
  assert.match(cardProblem(9, { size: 3, free: true, count: 10 }) ?? "", /9 cartes différentes/);
  assert.equal(cardProblem(25, { size: 5, free: true, count: 25 }), null);
});

test("impossible options are refused", () => {
  assert.ok(cardProblem(40, { size: 4, free: true, count: 5 }));
  assert.ok(cardProblem(40, { size: 3, free: true, count: 0 }));
  assert.ok(cardProblem(40, { size: 3, free: true, count: 501 }));
  assert.ok(cardProblem(40, { size: 3, free: true, count: 2.5 }));
});

test("cardsUsing tells which printed cards a change to a song would break", () => {
  const cards = [["s1", "s2"], ["s3", null], ["s2", "s4"]];
  assert.deepEqual(cardsUsing(cards, "s2"), [0, 2]);
  assert.deepEqual(cardsUsing(cards, "s9"), []);
});
