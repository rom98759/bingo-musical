import assert from "node:assert/strict";
import { test } from "node:test";
import { addSongs, editSong, emptyState, exportText, fileName, load, makeCards, openText, removeSong, save, setGrid, swapNames } from "../../src/app/state.ts";
import { markPlayed } from "../../src/engine/game.ts";
import { seeded } from "../engine/random.ts";

const drafts = (n: number) => Array.from({ length: n }, (_, i) => ({ title: `T${i + 1}`, artist: "", source: "youtube", ref: "", start: 0 }));
const ready = () => makeCards(addSongs(emptyState(), drafts(30)), 10, seeded(1));
const memory = () => {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v); }, removeItem: (k: string) => { m.delete(k); } };
};

test("added songs get new ids, even after a removal", () => {
  let s = addSongs(emptyState(), drafts(3));
  s = removeSong(s, s.pack.songs[2]!.id);
  s = addSongs(s, drafts(2));
  assert.equal(new Set(s.pack.songs.map(x => x.id)).size, 4);
  assert.deepEqual(s.game.order, s.pack.songs.map(x => x.id));
});

test("making cards starts a new game for the right number of cards", () => {
  const s = ready();
  assert.deepEqual([s.pack.cards.length, s.game.names.length, s.game.played], [10, 10, []]);
});

test("adding or editing a song leaves printed cards alone", () => {
  const before = ready();
  const s = editSong(addSongs(before, drafts(1)), before.pack.songs[0]!.id, { start: 12 });
  assert.deepEqual(s.pack.cards, before.pack.cards);
  assert.equal(s.pack.songs[0]?.start, 12);
});

test("removing a song shown on cards removes the cards, an unused one does not", () => {
  const s = ready();
  assert.equal(removeSong(s, s.pack.cards[0]!.find(c => c !== null)!).pack.cards.length, 0);
  const more = addSongs(s, drafts(1));
  assert.equal(removeSong(more, more.pack.songs.at(-1)!.id).pack.cards.length, 10);
});

test("changing the grid drops cards of the old shape and keeps what wins", () => {
  const s = ready();
  const four = { ...s, game: { ...s.game, goals: [{ kind: "any" as const, count: 4 }] } };
  const t = setGrid(four, { size: 3, free: true });
  assert.deepEqual([t.pack.cards.length, t.game.goals], [0, [{ kind: "any", count: 4 }]]);
  assert.equal(setGrid(s, { size: 4, free: true }).pack.grid.free, false);
  assert.equal(setGrid(s, s.pack.grid), s);
});

test("a game survives a reload, and a broken copy is ignored", () => {
  const box = memory();
  const s = ready();
  const playing = { ...s, game: markPlayed(s.game, s.game.order[0]!) };
  save(box, playing);
  assert.deepEqual(load(box), playing);
  box.setItem("bingo-musical", "{broken");
  assert.equal(load(box), null);
});

test("saving never fails when the browser refuses", () => {
  const full = { ...memory(), setItem: () => { throw new Error("quota"); } };
  assert.doesNotThrow(() => save(full, ready()));
});

test("the file to share has no game in progress, the backup has it", () => {
  const s = ready();
  assert.ok(!("game" in JSON.parse(exportText(s, false))));
  const back = openText(exportText(s, true));
  assert.ok(back.ok);
  assert.deepEqual(back.state, s);
  assert.equal(openText("nope").ok, false);
});

test("file names are safe on every system", () => {
  const s = emptyState();
  assert.equal(fileName({ ...s, pack: { ...s.pack, title: "Années 80 : l'été / 2027 ?" } }), "annees-80-l-ete-2027.json");
  assert.equal(fileName({ ...s, pack: { ...s.pack, title: "???" } }), "bingo.json");
});

test("titles and artists read the wrong way round are swapped, only where asked and possible", () => {
  const draft = (title: string, artist: string) => ({ title, artist, source: "mp3", ref: `${title}.mp3`, start: 0 });
  const state = addSongs(emptyState(), [draft("ABBA", "Waterloo"), draft("Seul", ""), draft("Bad", "Michael Jackson")]);
  const names = swapNames(state, ["s1", "s2"]).pack.songs.map(s => `${s.title}/${s.artist}`);
  assert.deepEqual(names, ["Waterloo/ABBA", "Seul/", "Bad/Michael Jackson"]);
});
