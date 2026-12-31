import assert from "node:assert/strict";
import { test } from "node:test";
import { parseLines, songFromFile } from "../../src/app/lines.ts";

const YT = "https://www.youtube.com/watch?v=T0T9GyM28tg&t=17";

test("one song per line, with or without artist and link", () => {
  assert.deepEqual(parseLines(`Last Christmas - Wham! ${YT}\n\nPetit Papa Noël\nThriller · Michael Jackson\n`), [
    { title: "Last Christmas", artist: "Wham!", source: "youtube", ref: "T0T9GyM28tg", start: 17 },
    { title: "Petit Papa Noël", artist: "", source: "youtube", ref: "", start: 0 },
    { title: "Thriller", artist: "Michael Jackson", source: "youtube", ref: "", start: 0 },
  ]);
});

test("a hyphen inside a word is not a separator", () => {
  assert.equal(parseLines("Rudolph the Red-Nosed Reindeer")[0]?.title, "Rudolph the Red-Nosed Reindeer");
});

test("lines copied from a spreadsheet are understood", () => {
  assert.deepEqual(parseLines(`Bad\tMichael Jackson\t${YT}`)[0],
    { title: "Bad", artist: "Michael Jackson", source: "youtube", ref: "T0T9GyM28tg", start: 17 });
});

test("a link alone gets a title to complete", () => {
  assert.equal(parseLines(YT)[0]?.title, "Titre à compléter");
});

test("a file name gives its title and artist", () => {
  const { title, artist, source, ref } = songFromFile("01 - Wham! - Last Christmas.mp3");
  assert.deepEqual([title, artist, source, ref], ["Last Christmas", "Wham!", "mp3", "01 - Wham! - Last Christmas.mp3"]);
  assert.deepEqual([songFromFile("Thriller.mp3").title, songFromFile("Thriller.mp3").artist], ["Thriller", ""]);
  assert.equal(songFromFile("99 Luftballons.mp3").title, "99 Luftballons");
  assert.equal(parseLines("Wham! - Last Christmas.mp3")[0]?.ref, "Wham! - Last Christmas.mp3");
});

test("a direct link alone takes its title from the file name", () => {
  const ref = "https://example.com/m/01%20-%20Wham!%20-%20Last%20Christmas.mp3";
  assert.deepEqual(parseLines(ref)[0], { title: "Last Christmas", artist: "Wham!", source: "link", ref, start: 0 });
  assert.deepEqual(parseLines(`Bad - Michael Jackson ${ref}`)[0], { title: "Bad", artist: "Michael Jackson", source: "link", ref, start: 0 });
  assert.equal(parseLines("https://example.com/%E0%A4%A.mp3")[0]?.source, "link");
});
