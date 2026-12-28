import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { closest, fullLines, linesOf, winAt } from "../../src/engine/goals.ts";
import { parsePack } from "../../src/pack/pack.ts";

const read = (path: string) => readFileSync(new URL(path, import.meta.url), "utf8");

test("same results as the original bingo.py on the ten Christmas cards", () => {
  const parsed = parsePack(read("../../src/examples/noel.json"));
  assert.ok(parsed.ok);
  const { cards } = parsed.pack;
  type Reference = { order: string[]; results: { goal: "line" | "two" | "full"; count: number; cards: { at: number | null; missing: number }[] }[] };
  const reference: Reference[] = JSON.parse(read("../fixtures/noel-reference.json"));
  assert.equal(reference.length, 25);
  for (const { order, results } of reference) {
    for (const { goal, count, cards: expected } of results) {
      const played = order.slice(0, count);
      assert.deepEqual(cards.map(c => ({
        at: winAt(c, played, goal)?.at ?? null,
        missing: closest(c, played, goal).missing.length,
      })), expected);
    }
  }
});

// a b c
// d * e
// f g h
const card = ["a", "b", "c", "d", null, "e", "f", "g", "h"];

test("each goal accepts only its own kind of line", () => {
  assert.equal(winAt(card, ["a", "b", "c"], "row")?.at, 3);
  assert.equal(winAt(card, ["a", "b", "c"], "column"), null);
  assert.equal(winAt(card, ["a", "d", "f"], "column")?.at, 3);
  assert.equal(winAt(card, ["a", "d", "f"], "row"), null);
  assert.equal(winAt(card, ["a", "h"], "diagonal")?.at, 2);
  assert.equal(winAt(card, ["d", "e"], "diagonal"), null);
  assert.equal(winAt(card, ["d", "e"], "line")?.at, 2);
});

test("two lines may share a cell and full needs every song", () => {
  assert.equal(winAt(card, ["d", "e", "b"], "two"), null);
  assert.equal(winAt(card, ["d", "e", "b", "g"], "two")?.at, 4);
  assert.equal(winAt(card, ["a", "b", "c", "d", "e", "f", "g"], "full"), null);
  assert.equal(winAt(card, ["a", "b", "c", "d", "e", "f", "g", "h"], "full")?.at, 8);
});

test("the win is dated by its last song, not by the songs played since", () => {
  const win = winAt(card, ["x", "d", "e", "y", "z"], "line");
  assert.equal(win?.at, 3);
  assert.deepEqual(win?.target.lines, [{ kind: "row", index: 1, cells: [3, 4, 5] }]);
});

test("closest names the missing songs", () => {
  assert.deepEqual(closest(card, ["a", "b"], "row").missing, ["c"]);
  assert.deepEqual(closest(card, ["d", "e"], "row").missing, []);
});

test("fullLines lists every completed line, for checking a shout", () => {
  assert.deepEqual(fullLines(card, ["a", "b", "c", "h"]).map(l => `${l.kind} ${l.index}`), ["row 0", "diagonal 0"]);
});

test("a 4x4 card has 10 lines", () => assert.equal(linesOf(4).length, 10));
