import assert from "node:assert/strict";
import { test } from "node:test";
import { simulate } from "../../src/engine/simulate.ts";
import { examples } from "../../src/examples/index.ts";
import { seeded } from "./random.ts";

const near = (value: number, expected: number, margin: number) =>
  assert.ok(Math.abs(value - expected) <= margin, `${value} is not within ${margin} of ${expected}`);

test("the Christmas example is a valid pack with 40 songs and 10 cards", () => {
  const noel = examples.find(e => e.theme === "noel");
  assert.ok(noel);
  assert.deepEqual([noel.songs.length, noel.cards.length], [40, 10]);
});

test("predicts the first winner of the Christmas game", () => {
  const { cards, songs } = examples.find(e => e.theme === "noel")!;
  const ids = songs.map(s => s.id);
  const line = simulate(cards, ids, { kind: "any", count: 1 }, 1000, seeded(1));
  near(line.median, 14, 1);
  near(line.early, 9, 1);
  near(line.late, 19, 1);
  near(line.tie, 0.12, 0.05);
  const full = simulate(cards, ids, { kind: "full", count: 1 }, 1000, seeded(1));
  near(full.median, 38, 1);
  near(full.tie, 0.34, 0.07);
});

test("a single card always wins alone and full needs all its songs", () => {
  const card = ["a", "b", "c", "d", null, "e", "f", "g", "h"];
  const r = simulate([card], [...card.filter(c => c !== null)], { kind: "full", count: 1 }, 50, seeded(1));
  assert.deepEqual(r, { early: 8, median: 8, late: 8, tie: 0 });
});
