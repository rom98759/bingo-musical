import assert from "node:assert/strict";
import { test } from "node:test";
import { matchInput, sourceOf } from "../../src/sources/index.ts";
import { link } from "../../src/sources/link.ts";
import { Mp3Library } from "../../src/sources/mp3.ts";
import { youtube, youtubeError } from "../../src/sources/youtube.ts";

const ID = "T0T9GyM28tg";
for (const [input, start] of [
  [`https://www.youtube.com/watch?v=${ID}`, 0],
  [`https://music.youtube.com/watch?v=${ID}&t=17`, 17],
  [`https://www.youtube.com/watch?list=PL1&v=${ID}&t=1m5s`, 65],
  [`https://youtu.be/${ID}?si=abc&t=43s`, 43],
  [`youtu.be/${ID}`, 0],
  [`https://m.youtube.com/shorts/${ID}`, 0],
  [`  https://www.youtube.com/embed/${ID}?start=12 `, 12],
] as const) {
  test(`YouTube link: ${input.trim()}`, () => {
    assert.deepEqual(matchInput(input), { source: "youtube", ref: ID, start });
  });
}

test("other links and plain titles are not mistaken for music", () => {
  for (const input of ["Last Christmas", "https://example.com/watch?v=" + ID, "https://youtube.com.evil.test/watch?v=" + ID,
    "https://www.youtube.com/watch?v=short", "https://www.youtube.com/@channel", "javascript:alert(1)", ""]) {
    assert.equal(matchInput(input), null, input);
  }
});

test("audio file names are recognised", () => {
  assert.deepEqual(matchInput("Wham - Last Christmas.MP3"), { source: "mp3", ref: "Wham - Last Christmas.MP3", start: 0 });
  assert.equal(matchInput("photo.jpg"), null);
});

test("YouTube says why it cannot work from a double-clicked file or offline", () => {
  assert.match(youtube.unavailable({ protocol: "file:", hostname: "", online: true }) ?? "", /double-clic/);
  assert.match(youtube.unavailable({ protocol: "https:", hostname: "bingo.example", online: false }) ?? "", /Internet/);
  assert.equal(youtube.unavailable({ protocol: "https:", hostname: "bingo.example", online: true }), null);
  // Seen in a real browser: every video answers error 150 on this address, and plays on localhost
  assert.match(youtube.unavailable({ protocol: "http:", hostname: "127.0.0.1", online: true }) ?? "", /localhost/);
  assert.equal(youtube.unavailable({ protocol: "http:", hostname: "localhost", online: true }), null);
  assert.equal(sourceOf("mp3")?.unavailable({ protocol: "file:", hostname: "", online: false }), null);
  assert.equal(sourceOf("future-source"), undefined);
});

test("YouTube errors are explained", () => {
  // YouTube gives the same code for a forbidden video and for one that does not exist
  for (const code of [101, 150]) assert.match(youtubeError(code), /n'existe plus.*interdite/);
  assert.match(youtubeError(100), /supprimée|privée/);
  assert.match(youtubeError(999), /999/);
});

test("files are found whatever the case or the accent encoding", () => {
  const lib = new Mp3Library();
  const added = lib.add([new File(["x"], "Noe\u0308l blanc.mp3"), new File(["x"], "cover.jpg")]);
  assert.equal(added, 1);
  assert.ok(lib.find("no\u00ebl blanc.MP3"));
  assert.equal(lib.find("cover.jpg"), undefined);
  assert.match(lib.missing("absent.mp3") ?? "", /absent\.mp3/);
  assert.equal(lib.missing("Noël blanc.mp3"), null);
});

test("files next to the page need no picking, until one turns out to be absent", () => {
  const lib = new Mp3Library();
  assert.equal(lib.beside("a.mp3"), null);
  lib.folder = "";
  assert.equal(lib.missing("50% #1 ? é.mp3"), null);
  assert.equal(lib.beside("50% #1 ? é.mp3"), "50%25%20%231%20%3F%20%C3%A9.mp3");
  lib.lost("a.mp3");
  assert.match(lib.missing("a.mp3") ?? "", /introuvable/);
  assert.equal(lib.missing("b.mp3"), null);
  lib.add([new File(["x"], "a.mp3")]);
  assert.equal(lib.missing("a.mp3"), null);
});

test("a direct link to a sound file is music, and nothing else is", () => {
  const url = "https://example.com/a%20b/Wham!%20-%20Last%20Christmas.mp3?dl=1";
  assert.deepEqual(matchInput(` ${url} `), { source: "link", ref: url, start: 0 });
  for (const input of ["http://example.com/a.mp3", "https://example.com/a.html", "https://example.com/?f=a.mp3", "javascript:alert(1)//.mp3",
    "data:audio/mp3,a.mp3", "https://user:pw@example.com/a.mp3"]) assert.notEqual(matchInput(input)?.source, "link", input);
});

test("a link from a file is checked again before the browser opens it", () => {
  assert.equal(link.missing?.("https://example.com/a.ogg"), null);
  assert.match(link.missing?.("javascript:alert(1)") ?? "", /lien/i);
  assert.match(link.unavailable({ protocol: "https:", hostname: "bingo.example", online: false }) ?? "", /Internet/);
});
