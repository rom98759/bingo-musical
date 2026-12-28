import assert from "node:assert/strict";
import { test } from "node:test";
import { checkCard } from "../../src/engine/check.ts";
import { markPlayed, newGame, restart, toggleOut, unmark } from "../../src/engine/game.ts";
import { generateCards } from "../../src/engine/cards.ts";
import { GOALS } from "../../src/pack/pack.ts";
import { seeded } from "./random.ts";
import type { GoalId } from "../../src/pack/types.ts";

// Card 1    Card 2    Card 3
// a b c     d x e     e f d
// d * e     a * h     g * x
// f g h     c b g     b a c
const cards = [
  ["a", "b", "c", "d", null, "e", "f", "g", "h"],
  ["d", "x", "e", "a", null, "h", "c", "b", "g"],
  ["e", "f", "d", "g", null, "x", "b", "a", "c"],
];
const ids = ["a", "b", "c", "d", "e", "f", "g", "h", "x"];
const play = (songs: string[], goal: GoalId = "line") =>
  ({ ...songs.reduce(markPlayed, newGame(ids, 3)), goal });

test("the first card to win is confirmed, with the song that completed it", () => {
  const c = checkCard(cards, play(["a", "d", "e"]), 0);
  assert.equal(c.verdict, "first");
  assert.equal(c.at, 3);
  assert.equal(c.lastSong, "e");
  assert.equal(c.songsSince, 0);
});

test("a real line is not enough when another card had won before", () => {
  // Card 1 wins at song 2 (d * e), card 2 at song 4 (a * h)
  const game = play(["d", "e", "a", "h"]);
  const c = checkCard(cards, game, 1);
  assert.deepEqual([c.verdict, c.at, c.ahead], ["later", 4, [{ card: 0, at: 2 }]]);
  assert.equal(checkCard(cards, game, 0).verdict, "first");
  assert.equal(checkCard(cards, game, 0).songsSince, 2);
});

test("cards completed by the same song are a tie, and each one names the other", () => {
  const game = play(["e", "b", "d"]);
  assert.deepEqual([checkCard(cards, game, 0).verdict, checkCard(cards, game, 0).tiedWith], ["tie", [2]]);
  assert.deepEqual([checkCard(cards, game, 2).verdict, checkCard(cards, game, 2).tiedWith], ["tie", [0]]);
});

test("a false shout is refused and the missing songs are named", () => {
  const c = checkCard(cards, play(["a", "b"]), 0);
  assert.deepEqual([c.verdict, c.at, c.lastSong, c.missing], ["no", null, null, ["c"]]);
});

test("rows, columns, diagonals and the full card are all checked at once, whatever the goal", () => {
  const c = checkCard(cards, play(["a", "b", "c", "h", "d", "f"], "full"), 0);
  assert.equal(c.verdict, "no");
  assert.deepEqual(c.rows.map(l => l.index), [0]);
  assert.deepEqual(c.columns.map(l => l.index), [0]);
  assert.deepEqual(c.diagonals.map(l => l.index), [0, 1]);
  assert.deepEqual(c.full, { done: 6, total: 8 });
  assert.deepEqual(c.missing, ["e", "g"]);
});

test("each completed line is dated, so that the order can be proved", () => {
  const c = checkCard(cards, play(["a", "b", "c", "h", "d", "f"]), 0);
  assert.deepEqual([c.rows[0]?.at, c.columns[0]?.at, c.diagonals[0]?.at], [3, 6, 4]);
  // a b c / d * e / f g h: when each cell was heard, 0 = free, null = not heard
  assert.deepEqual(c.heardAt, [1, 2, 3, 5, 0, null, 6, null, 4]);
});

test("a card nobody holds does not take the win from a real player", () => {
  const game = toggleOut(play(["d", "e", "a", "h"]), 0);
  assert.equal(checkCard(cards, game, 1).verdict, "first");
  assert.equal(checkCard(cards, game, 0).verdict, "absent");
});

test("taking back a song played by mistake takes back the win", () => {
  assert.equal(checkCard(cards, unmark(play(["a", "d", "e"]), "e"), 0).verdict, "no");
});

/** Written on purpose without the engine: ticks a paper card and looks at it. */
function wonOnPaper(card: (string | null)[], heard: Set<string>, goal: GoalId): boolean {
  const n = Math.sqrt(card.length);
  const ticked = (r: number, c: number) => { const id = card[r * n + c]!; return id === null || heard.has(id); };
  let rows = 0, columns = 0, down = true, up = true, all = true;
  for (let i = 0; i < n; i++) {
    let row = true, column = true;
    for (let j = 0; j < n; j++) {
      if (!ticked(i, j)) row = all = false;
      if (!ticked(j, i)) column = false;
    }
    if (row) rows++;
    if (column) columns++;
    if (!ticked(i, i)) down = false;
    if (!ticked(i, n - 1 - i)) up = false;
  }
  const diagonals = Number(down) + Number(up);
  return { row: rows > 0, column: columns > 0, diagonal: diagonals > 0,
    line: rows + columns + diagonals > 0, two: rows + columns + diagonals > 1, full: all }[goal];
}

test("verdicts match games replayed song by song on paper, for every grid and goal", () => {
  let first = 0, tie = 0, later = 0;
  for (const [size, free] of [[3, true], [4, false], [5, true]] as const) {
    for (const goal of GOALS) {
      for (let seed = 1; seed <= 15; seed++) {
        const random = seeded(seed);
        const songs = Array.from({ length: 40 }, (_, i) => `s${i}`);
        const deck = generateCards(songs, { size, free, count: 12 }, random);
        const order = restart(newGame(songs, 12), random).order;
        const heard = new Set<string>();
        const wonAt = new Map<number, number>();
        order.forEach((id, k) => {
          heard.add(id);
          deck.forEach((card, i) => { if (!wonAt.has(i) && wonOnPaper(card, heard, goal)) wonAt.set(i, k + 1); });
        });
        const best = Math.min(...wonAt.values());
        const winners = [...wonAt].filter(([, at]) => at === best).length;
        for (const count of [best - 1, best, best + 3]) {
          const game = { ...newGame(songs, 12), order, goal, played: order.slice(0, count) };
          deck.forEach((_, i) => {
            const at = wonAt.get(i)!;
            const expected = at > count ? "no" : at > best ? "later" : winners > 1 ? "tie" : "first";
            const c = checkCard(deck, game, i);
            assert.equal(c.verdict, expected, `${size}x${size} ${goal} seed ${seed} card ${i} after ${count}`);
            assert.equal(c.at, at > count ? null : at);
            if (expected === "first") first++; else if (expected === "tie") tie++; else if (expected === "later") later++;
          });
        }
      }
    }
  }
  // Otherwise the comparison proves nothing
  assert.ok(first > 100 && tie > 100 && later > 100, `${first} ${tie} ${later}`);
});
