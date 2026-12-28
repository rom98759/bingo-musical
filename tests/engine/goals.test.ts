import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { CHOICES, closest, linesOf, toggleGoal, maxCount, winAt } from "../../src/engine/goals.ts";
import type { Goal } from "../../src/pack/types.ts";
import { parsePack } from "../../src/pack/pack.ts";

const goal = (kind: Goal["kind"], count = 1): Goal => ({ kind, count });
const BINGO_PY = { line: goal("any"), two: goal("any", 2), full: goal("full") };
const read = (path: string) => readFileSync(new URL(path, import.meta.url), "utf8");

test("same results as the original bingo.py on the ten Christmas cards", () => {
  const parsed = parsePack(read("../../src/examples/noel.json"));
  assert.ok(parsed.ok);
  const { cards } = parsed.pack;
  type Reference = { order: string[]; results: { goal: "line" | "two" | "full"; count: number; cards: { at: number | null; missing: number }[] }[] };
  const reference: Reference[] = JSON.parse(read("../fixtures/noel-reference.json"));
  assert.equal(reference.length, 25);
  for (const { order, results } of reference) {
    for (const { goal: name, count, cards: expected } of results) {
      const played = order.slice(0, count);
      assert.deepEqual(cards.map(c => ({
        at: winAt(c, played, BINGO_PY[name])?.at ?? null,
        missing: closest(c, played, BINGO_PY[name])?.missing.length,
      })), expected);
    }
  }
});

// a b c
// d * e
// f g h
const card = ["a", "b", "c", "d", null, "e", "f", "g", "h"];

const at = (played: string[], g: Goal, used?: Set<string>) => winAt(card, played, g, used)?.at ?? null;

test("each kind accepts only its own lines, and any accepts all", () => {
  assert.equal(at(["a", "b", "c"], goal("row")), 3);
  assert.equal(at(["a", "b", "c"], goal("column")), null);
  assert.equal(at(["a", "d", "f"], goal("column")), 3);
  assert.equal(at(["a", "h"], goal("diagonal")), 2);
  assert.equal(at(["d", "e"], goal("diagonal")), null);
  assert.equal(at(["d", "e"], goal("any")), 2);
});

test("several lines are won with the last of them", () => {
  // rows: a b c at 3, d * e at 5, f g h at 8
  const all = ["a", "b", "c", "d", "e", "f", "g", "h"];
  assert.deepEqual([at(all, goal("row")), at(all, goal("row", 2))], [3, 5]);
  assert.equal(at(all.slice(0, 4), goal("row", 2)), null);
  assert.equal(at(["d", "e", "b", "g"], goal("any", 2)), 4);
  assert.equal(at(all, goal("full")), 8);
  assert.equal(at(all.slice(0, 7), goal("full")), null);
});

test("the win is dated by its last song, not by the songs played since", () => {
  const win = winAt(card, ["x", "d", "e", "y", "z"], goal("any"));
  assert.equal(win?.at, 3);
  assert.deepEqual(win?.lines, [{ kind: "row", index: 1, cells: [3, 4, 5] }]);
});

test("used lines no longer count", () => {
  assert.equal(at(["d", "e"], goal("any"), new Set(["row 1"])), null);
  assert.equal(at(["d", "e", "b", "g"], goal("any"), new Set(["row 1"])), 4);
  assert.deepEqual(closest(card, ["d", "e", "b"], goal("any"), new Set(["row 1"]))?.missing, ["g"]);
  assert.equal(closest(card, [], goal("diagonal"), new Set(["diagonal 0", "diagonal 1"])), null);
});

test("closest names the missing songs, counting a shared cell once", () => {
  assert.deepEqual(closest(card, ["a", "b"], goal("row"))?.missing, ["c"]);
  assert.deepEqual(closest(card, ["d", "e"], goal("row"))?.missing, []);
  assert.deepEqual(closest(card, ["b", "c", "d"], goal("any", 2))?.missing.length, 2);
});

test("the number of lines offered fits the grid", () => {
  assert.deepEqual([maxCount("row", 5), maxCount("column", 4), maxCount("row", 3)], [4, 3, 2]);
  assert.deepEqual([maxCount("diagonal", 5), maxCount("any", 5), maxCount("full", 5)], [2, 4, 1]);
});

test("a 4x4 card has 10 lines", () => assert.equal(linesOf(4).length, 10));

test("goals are switched on and off one by one, and stay in the order shown", () => {
  const on = toggleGoal(toggleGoal([goal("row")], goal("full")), goal("column"));
  assert.deepEqual(on, [goal("row"), goal("column"), goal("full")]);
  assert.deepEqual(toggleGoal(on, goal("column")), [goal("row"), goal("full")]);
  assert.equal(CHOICES.length, 7);
});
