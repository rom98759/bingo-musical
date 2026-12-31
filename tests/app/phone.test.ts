import assert from "node:assert/strict";
import { test } from "node:test";
import { cardLink, completed, pageAddress, phoneCard, readCardLink, SITE, squeeze } from "../../src/app/phone.ts";
import { examples } from "../../src/examples/index.ts";
import type { Pack } from "../../src/pack/types.ts";

const pack: Pack = {
  title: "Soirée <b> & Noël", theme: "fete", custom: { word: "BAL", free: "SANTÉ !", color: "#112233" }, grid: { size: 3, free: true },
  clip: 15, whole: false, cards: [["s1", "s2", "s3", "s4", null, "s5", "s6", "s7", "s8"], ["s8", "s7", "s6", "s5", null, "s4", "s3", "s2", "s1"]],
  songs: Array.from({ length: 8 }, (_, i) => ({ id: `s${i + 1}`, title: `Été ${i + 1} 🎵`, artist: "", source: "youtube", ref: "", start: 0 })),
};
const hashOf = (link: string) => new URL(link).hash;

test("a card travels in its link and comes back identical", async () => {
  const card = phoneCard(pack, 1);
  assert.equal(card.number, 2);
  assert.deepEqual(card.cells.slice(3, 6), ["Été 5 🎵", null, "Été 4 🎵"]);
  const link = await cardLink(card, SITE);
  assert.match(link, /^https:\/\/[\w./-]+#carte=[\w-]+$/);
  assert.deepEqual(await readCardLink(hashOf(link)), card);
});

test("the biggest cards still fit in a code a phone can read", async () => {
  const songs = Array.from({ length: 25 }, (_, i) => ({ ...pack.songs[0]!, id: `s${i}`, title: `${i} ${"Une chanson au titre vraiment interminable ".repeat(3)}`.slice(0, 120) }));
  const big = phoneCard({ ...pack, grid: { size: 5, free: false }, songs, cards: [songs.map(s => s.id)] }, 0);
  assert.ok(big.cells.every(c => c!.length <= 60 && c!.endsWith("…")));
  assert.ok((await cardLink(big, SITE)).length < 2000);
});

test("an ordinary hash is not a card, a damaged link says so", async () => {
  for (const hash of ["", "#partie", "#liste"]) assert.equal(await readCardLink(hash), null, hash);
  const good = hashOf(await cardLink(phoneCard(pack, 0), SITE));
  for (const hash of ["#carte=", "#carte=%%%", "#carte=AAAA", good.slice(0, -9), `#carte=${"A".repeat(9000)}`]) {
    assert.equal(await readCardLink(hash), "broken", hash.slice(0, 40));
  }
});

const forged = async (edit: (raw: unknown[]) => unknown) => {
  const raw = ["T", 1, "fete", 3, 1, "", "", "", "a", "b", "c", "d", "e", "f", "g", "h"];
  return readCardLink(`#carte=${await squeeze(JSON.stringify(edit(raw)))}`);
};
test("a link made by a stranger is checked field by field", async () => {
  assert.equal(typeof await forged(r => r), "object");
  const put = (i: number, v: unknown) => (r: unknown[]) => r.with(i, v);
  for (const edit of [put(0, 5), put(1, 0), put(1, 1.5), put(3, 6), put(3, 5), put(4, 2), put(7, "red;}"), put(9, ""), put(9, { a: 1 }),
    put(9, "x".repeat(61)), (r: unknown[]) => r.slice(1), () => null, () => ({})]) assert.equal(await forged(edit), "broken", String(edit));
});

test("a tiny link cannot unfold into a huge text", async () => {
  assert.equal(await forged(r => r.with(0, "x".repeat(200_000))), "broken");
});

test("the link leads to the page itself when it is online, to the public site otherwise", () => {
  const at = (url: string) => pageAddress(new URL(url));
  assert.equal(at("https://bingo.example/jeu/?a=1#partie"), "https://bingo.example/jeu/");
  assert.equal(at("file:///home/me/bingo.html"), SITE);
  assert.equal(at("http://localhost:5173/"), SITE);
});

test("the phone counts the lines ticked on it, the free cell included", () => {
  const { grid } = pack;
  assert.deepEqual(completed(grid, new Set([0, 1])), { lines: 0, full: false });
  assert.deepEqual(completed(grid, new Set([3, 5])), { lines: 1, full: false });
  assert.deepEqual(completed(grid, new Set([0, 8, 2, 6])), { lines: 2, full: false });
  assert.deepEqual(completed(grid, new Set([0, 1, 2, 3, 5, 6, 7, 8])), { lines: 8, full: true });
  assert.deepEqual(completed({ size: 3, free: false }, new Set([3, 5])), { lines: 0, full: false });
});

test("the Christmas cards give light codes", async () => {
  for (const [i] of examples[0]!.cards.entries()) assert.ok((await cardLink(phoneCard(examples[0]!, i), SITE)).length < 650);
});
