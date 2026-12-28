import assert from "node:assert/strict";
import { test } from "node:test";
import { FIRST_GOALS, markPlayed, newGame, nextSong, restart, syncGame, toggleOut, unmark } from "../../src/engine/game.ts";
import { seeded } from "./random.ts";

const ids = ["a", "b", "c", "d", "e", "f", "g", "h", "x"];
const claim = (card: number) => ({ card, goal: { kind: "any" as const, count: 1 }, lines: [{ kind: "row" as const, index: 0 }], at: 1 });
const start = () => newGame(ids, 3);
const playAll = (songs: string[]) => songs.reduce(markPlayed, start());

test("songs are played in order, each one once", () => {
  let g = start();
  assert.equal(nextSong(g), "a");
  g = markPlayed(markPlayed(g, "a"), "a");
  assert.deepEqual(g.played, ["a"]);
  assert.equal(nextSong(g), "b");
  assert.equal(nextSong(playAll(ids)), null);
});

test("unmark takes a song back so that it comes again", () => {
  assert.equal(nextSong(unmark(playAll(["a", "b"]), "a")), "a");
});

test("restart clears the songs but keeps players and absent cards", () => {
  const before = { ...toggleOut(playAll(["a"]), 1), goals: [{ kind: "full" as const, count: 1 }], claims: [claim(0)], names: ["Zoé", "", ""] };
  const kept = restart(before);
  assert.deepEqual([kept.played, kept.goals, kept.claims, kept.names, kept.out], [[], FIRST_GOALS, [], ["Zoé", "", ""], [1]]);
  assert.deepEqual(kept.order, ids);
  const mixed = restart(before, seeded(3));
  assert.notDeepEqual(mixed.order, ids);
  assert.deepEqual([...mixed.order].sort(), [...ids].sort());
});

test("an absent card can come back", () => {
  assert.deepEqual(toggleOut(start(), 1).out, [1]);
  assert.deepEqual(toggleOut(toggleOut(start(), 1), 1).out, []);
});

test("changing the list keeps the game in step", () => {
  const g = { ...playAll(["a", "b"]), names: ["Zoé", "", ""], out: [2], claims: [claim(0), claim(2)] };
  const s = syncGame(g, ["b", "c", "new"], 2);
  assert.deepEqual(s.order, ["b", "c", "new"]);
  assert.deepEqual(s.played, ["b"]);
  assert.deepEqual([s.names, s.out], [["Zoé", ""], []]);
  assert.deepEqual(s.claims, [claim(0)]);
});

test("songs that cannot play are passed over without counting as played", () => {
  const g = markPlayed(start(), "a");
  assert.equal(nextSong(g, new Set(["b", "c"])), "d");
  assert.deepEqual(g.played, ["a"]);
});
