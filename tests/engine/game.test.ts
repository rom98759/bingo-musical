import assert from "node:assert/strict";
import { test } from "node:test";
import { markPlayed, newGame, nextSong, restart, standings, syncGame, toggleOut, unmark } from "../../src/engine/game.ts";
import { seeded } from "./random.ts";

const ids = ["a", "b", "c", "d", "e", "f", "g", "h", "x"];
const cards = [
  ["a", "b", "c", "d", null, "e", "f", "g", "h"],
  ["d", "x", "e", "a", null, "h", "c", "b", "g"],
  ["e", "f", "d", "g", null, "x", "b", "a", "c"],
];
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
  const before = { ...toggleOut(playAll(["a"]), 1), goal: "full" as const, names: ["Zoé", "", ""] };
  const kept = restart(before);
  assert.deepEqual([kept.played, kept.goal, kept.names, kept.out], [[], "line", ["Zoé", "", ""], [1]]);
  assert.deepEqual(kept.order, ids);
  const mixed = restart(before, seeded(3));
  assert.notDeepEqual(mixed.order, ids);
  assert.deepEqual([...mixed.order].sort(), [...ids].sort());
});

test("two cards completed by the same song are a tie", () => {
  // "d" completes d * e on card 1 and d * b on card 3, nothing on card 2
  const s = standings(cards, playAll(["e", "b", "d"]));
  assert.equal(s.at, 3);
  assert.deepEqual(s.winners, [0, 2]);
});

test("later winners are listed after the first ones, with their song", () => {
  const s = standings(cards, playAll(["d", "e", "a", "h"]));
  assert.deepEqual([s.at, s.winners, s.later], [2, [0], [{ card: 1, at: 4 }]]);
});

test("cards one song away are announced, absent cards never", () => {
  const g = playAll(["d"]);
  assert.deepEqual(standings(cards, g).near, [0, 1, 2]);
  assert.deepEqual(standings(cards, toggleOut(g, 0)).near, [1, 2]);
  assert.deepEqual(standings(cards, toggleOut(playAll(["d", "e"]), 0)).winners, []);
  assert.deepEqual(toggleOut(toggleOut(g, 0), 0).out, []);
});

test("changing the list keeps the game in step", () => {
  const g = { ...playAll(["a", "b"]), names: ["Zoé", "", ""], out: [2] };
  const s = syncGame(g, ["b", "c", "new"], 2);
  assert.deepEqual(s.order, ["b", "c", "new"]);
  assert.deepEqual(s.played, ["b"]);
  assert.deepEqual([s.names, s.out], [["Zoé", ""], []]);
});
