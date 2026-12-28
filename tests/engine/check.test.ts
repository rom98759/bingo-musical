import assert from "node:assert/strict";
import { test } from "node:test";
import { generateCards } from "../../src/engine/cards.ts";
import { checkCard, claimLines as claimFor, overview, unclaim } from "../../src/engine/check.ts";
import { markPlayed, newGame, restart, toggleOut } from "../../src/engine/game.ts";
import { maxCount } from "../../src/engine/goals.ts";
import type { GameState, Goal, LineRef } from "../../src/pack/types.ts";
import { seeded } from "./random.ts";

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
const ANY: Goal = { kind: "any", count: 1 };
const play = (songs: string[], ...goals: Goal[]): GameState => ({ ...songs.reduce(markPlayed, newGame(ids, 3)), goals: goals.length ? goals : [ANY] });
/** Validates for the only goal of the game. */
const claimLines = (deck: typeof cards, g: GameState, card: number, lines: LineRef[]) => claimFor(deck, g, card, g.goals[0]!, lines);
const row = (index: number) => ({ kind: "row" as const, index });
const column = (index: number) => ({ kind: "column" as const, index });

test("a complete line is OK, with the song that completed it", () => {
  const c = checkCard(cards, play(["a", "d", "e", "x"]), 0);
  assert.deepEqual([c.ok, c.at, c.lastSong, c.missing], [true, 3, "e", []]);
});

test("a false shout is not OK and the missing songs are named", () => {
  const c = checkCard(cards, play(["a", "b"]), 0);
  assert.deepEqual([c.ok, c.at, c.lastSong, c.missing], [false, null, null, ["c"]]);
});

test("every complete line is listed and dated, whatever the goal", () => {
  const c = checkCard(cards, play(["a", "b", "c", "h", "d", "f"], { kind: "full", count: 1 }), 0);
  assert.equal(c.ok, false);
  assert.deepEqual(c.lines.map(l => [l.kind, l.index, l.at]),
    [["row", 0, 3], ["column", 0, 6], ["diagonal", 0, 4], ["diagonal", 1, 6]]);
  assert.deepEqual(c.full, { done: 6, total: 8, claimed: null });
  assert.deepEqual(c.heardAt, [1, 2, 3, 5, 0, null, 6, null, 4]);
});

test("a validated line cannot be validated again by the same card", () => {
  const before = play(["a", "d", "e"]);
  const after = claimLines(cards, before, 0, [row(1)]);
  assert.deepEqual(after.claims, [{ card: 0, goal: ANY, lines: [row(1)], at: 3 }]);
  const c = checkCard(cards, after, 0);
  assert.equal(c.ok, false);
  assert.equal(c.lines[0]?.claimed?.at, 3);
  assert.equal(claimLines(cards, after, 0, [row(1)]), after);
});

test("another line of the same card can still be validated", () => {
  const g = claimLines(cards, play(["d", "e", "b", "g"]), 0, [row(1)]);
  assert.equal(checkCard(cards, g, 0).ok, true);
  assert.equal(claimLines(cards, g, 0, [column(1)]).claims.length, 2);
});

test("a line validated alone still counts for the two-line round, once", () => {
  const two: Goal = { kind: "any", count: 2 };
  let g = { ...claimLines(cards, play(["d", "e", "b", "g"]), 0, [row(1)]), goals: [two] };
  assert.equal(checkCard(cards, g, 0).ok, true);
  g = claimLines(cards, g, 0, [row(1), column(1)]);
  assert.equal(g.claims.length, 2);
  assert.equal(checkCard(cards, g, 0).ok, false);
});

test("a full card is validated once", () => {
  const g = claimLines(cards, play(["a", "b", "c", "d", "e", "f", "g", "h"], { kind: "full", count: 1 }), 0, []);
  const c = checkCard(cards, g, 0);
  assert.deepEqual([c.ok, c.full.claimed?.at], [false, 8]);
  assert.equal(claimLines(cards, g, 0, []), g);
});

test("only what is complete and asked for can be validated", () => {
  const g = play(["d", "e"], { kind: "row", count: 1 });
  assert.equal(claimLines(cards, g, 0, [row(0)]), g, "incomplete line");
  assert.equal(claimLines(cards, { ...g, goals: [{ kind: "column", count: 1 }] }, 0, [row(1)]).claims.length, 0, "wrong kind");
  assert.equal(claimLines(cards, g, 0, []), g, "nothing chosen");
  assert.equal(claimLines(cards, { ...g, goals: [{ kind: "row", count: 2 }] }, 0, [row(1), row(1)]).claims.length, 0, "same line twice");
});

test("a validation made by mistake can be taken back", () => {
  const g = claimLines(cards, play(["a", "d", "e"]), 0, [row(1)]);
  assert.equal(checkCard(cards, unclaim(g, 0), 0).ok, true);
});

test("the overview tells who is complete, who is next and who is one song away", () => {
  // Playing on in order: card 1 d*e done; next songs are a, b, c, f...
  const o = overview(cards, play(["d", "e"]));
  assert.deepEqual(o.ready, [{ card: 0, at: 2 }]);
  // then a, b: card 3 has d * b at song 4; card 2 has e * c at song 5
  assert.deepEqual(o.next, [{ card: 2, at: 4, songsLeft: 2 }, { card: 1, at: 5, songsLeft: 3 }]);
  assert.deepEqual(o.near, [1, 2]);
});

test("once validated, a card goes back to waiting for its next line", () => {
  const o = overview(cards, claimLines(cards, play(["d", "e"]), 0, [row(1)]));
  assert.deepEqual(o.ready, []);
  assert.ok(o.next.some(n => n.card === 0 && n.at > 2));
});

test("a card nobody holds is never announced", () => {
  const o = overview(cards, toggleOut(play(["d", "e"]), 0));
  assert.deepEqual([o.ready, o.next.map(n => n.card)], [[], [2, 1]]);
});

/** Written on purpose without the engine: ticks a paper card and counts its lines. */
function wonOnPaper(card: (string | null)[], heard: Set<string>, { kind, count }: Goal): boolean {
  const n = Math.sqrt(card.length);
  const ticked = (r: number, c: number) => { const id = card[r * n + c]!; return id === null || heard.has(id); };
  let rows = 0, columns = 0, down = true, up = true;
  for (let i = 0; i < n; i++) {
    let r = true, c = true;
    for (let j = 0; j < n; j++) {
      if (!ticked(i, j)) r = false;
      if (!ticked(j, i)) c = false;
    }
    if (r) rows++;
    if (c) columns++;
    if (!ticked(i, i)) down = false;
    if (!ticked(i, n - 1 - i)) up = false;
  }
  const diagonals = Number(down) + Number(up);
  if (kind === "full") return rows === n;
  return { row: rows, column: columns, diagonal: diagonals, any: rows + columns + diagonals }[kind] >= count;
}

test("results match games replayed song by song on paper, for every grid and goal", () => {
  let compared = 0;
  for (const [size, free] of [[3, true], [4, false], [5, true]] as const) {
    for (const kind of ["any", "row", "column", "diagonal", "full"] as const) {
      for (let count = 1; count <= maxCount(kind, size); count++) {
        for (let seed = 1; seed <= 6; seed++) {
          const random = seeded(seed);
          const songs = Array.from({ length: 40 }, (_, i) => `s${i}`);
          const deck = generateCards(songs, { size, free, count: 10 }, random);
          const { order } = restart(newGame(songs, 10), random);
          const heard = new Set<string>();
          const wonAt = new Map<number, number>();
          order.forEach((id, k) => {
            heard.add(id);
            deck.forEach((card, i) => { if (!wonAt.has(i) && wonOnPaper(card, heard, { kind, count })) wonAt.set(i, k + 1); });
          });
          for (const turn of [10, 25, 39]) {
            const game = { ...newGame(songs, 10), order, goals: [{ kind, count }], played: order.slice(0, turn) };
            const { ready, next } = overview(deck, game);
            deck.forEach((_, i) => {
              const at = wonAt.get(i)!;
              const where = `${size}x${size} ${count} ${kind} seed ${seed} card ${i} after ${turn}`;
              assert.equal(checkCard(deck, game, i).at, at > turn ? null : at, where);
              assert.equal((at > turn ? next : ready).find(x => x.card === i)?.at, at, where);
              compared++;
            });
          }
        }
      }
    }
  }
  assert.ok(compared > 5000, String(compared));
});

const ROW: Goal = { kind: "row", count: 1 }, COLUMN: Goal = { kind: "column", count: 1 };
const TWO: Goal = { kind: "any", count: 2 }, FULL: Goal = { kind: "full", count: 1 };

test("with several goals on, every way the card wins is offered, earliest first", () => {
  // d e completes row 1 at 2, b g completes column 1 at 4, which also makes two lines
  const c = checkCard(cards, play(["d", "e", "b", "g"], ROW, COLUMN, TWO, FULL), 0);
  assert.deepEqual(c.wins.map(w => [w.goal, w.lines.map(l => `${l.kind} ${l.index}`), w.at]),
    [[ROW, ["row 1"], 2], [COLUMN, ["column 1"], 4], [TWO, ["row 1", "column 1"], 4]]);
  assert.deepEqual([c.ok, c.at], [true, 2]);
});

test("the nearest goal is the one that names what is missing", () => {
  const c = checkCard(cards, play(["b", "f"], ROW, COLUMN, FULL), 0);
  assert.deepEqual([c.ok, c.goal, c.missing], [false, COLUMN, ["g"]]);
});

test("validating one goal leaves the others open", () => {
  const before = play(["d", "e", "b", "g"], ROW, COLUMN, TWO);
  const g = claimFor(cards, before, 0, ROW, [row(1)]);
  assert.deepEqual(checkCard(cards, g, 0).wins.map(w => w.goal), [COLUMN, TWO]);
  assert.equal(claimFor(cards, g, 0, ROW, [row(1)]), g);
  assert.equal(claimFor(cards, g, 0, FULL, []), g, "a goal that is not on");
});

test("a card is announced for whichever goal comes first, and nothing is when no goal is on", () => {
  const o = overview(cards, play(["d", "e"], COLUMN, FULL, ROW));
  assert.deepEqual(o.ready, [{ card: 0, at: 2 }]);
  const none = { ...play(["d", "e"]), goals: [] };
  assert.deepEqual(overview(cards, none), { ready: [], next: [], near: [] });
  assert.deepEqual([checkCard(cards, none, 0).ok, checkCard(cards, none, 0).goal], [false, null]);
});
