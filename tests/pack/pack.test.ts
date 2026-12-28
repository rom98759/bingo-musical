import assert from "node:assert/strict";
import { test } from "node:test";
import { LIMITS, parsePack, serializePack } from "../../src/pack/pack.ts";
import type { Pack } from "../../src/pack/types.ts";

const songs = Array.from({ length: 9 }, (_, i) => ({
  id: `s${i + 1}`, title: `Titre ${i + 1}`, artist: "Artiste", source: "youtube", ref: `ref${i + 1}`, start: i,
}));
const pack = (over: Partial<Pack> = {}): Pack => ({
  title: "Années 80", theme: "neutre", custom: { word: "", free: "", color: "" }, grid: { size: 3, free: true }, clip: 15, whole: false, songs,
  cards: [["s1", "s2", "s3", "s4", null, "s5", "s6", "s7", "s8"]], ...over,
});
const game = { order: songs.map(s => s.id), played: ["s2"], goals: [{ kind: "row" as const, count: 1 }, { kind: "full" as const, count: 1 }], names: ["Zoé"], out: [0],
  claims: [{ card: 0, goal: { kind: "row" as const, count: 1 }, lines: [{ kind: "row" as const, index: 2 }], at: 1 }] };
const raw = (change: (o: any) => void) => {
  const o = JSON.parse(serializePack(pack({ game })));
  change(o);
  return JSON.stringify(o);
};
const errorsOf = (text: string) => {
  const r = parsePack(text);
  assert.equal(r.ok, false, "expected the file to be refused");
  return r.ok ? "" : r.errors.join("\n");
};

test("export then import gives the same content", () => {
  const p = pack({ game });
  assert.deepEqual(parsePack(serializePack(p)), { ok: true, pack: p });
});

test("a pack without a game stays without a game", () => {
  assert.deepEqual(parsePack(serializePack(pack())), { ok: true, pack: pack() });
});

test("markup in a title is kept as plain text and unknown fields are dropped", () => {
  const r = parsePack(raw(o => { o.songs[0].title = "<img src=x onerror=alert(1)>"; o.songs[0].evil = 1; o.evil = 1; }));
  assert.ok(r.ok);
  assert.equal(r.pack.songs[0]?.title, "<img src=x onerror=alert(1)>");
  assert.deepEqual(Object.keys(r.pack.songs[0] ?? {}).sort(), ["artist", "id", "ref", "source", "start", "title"]);
  assert.ok(!("evil" in r.pack));
});

test("a song may have no music yet and an unknown source is kept", () => {
  const r = parsePack(raw(o => { o.songs[0].ref = ""; o.songs[1].source = "future-source"; }));
  assert.ok(r.ok);
  assert.equal(r.pack.songs[1]?.source, "future-source");
});

test("personal touches travel with the file, and older files without them still open", () => {
  const custom = { word: "MARIE", free: "30 ans", color: "#8a2be2" };
  const r = parsePack(serializePack(pack({ custom })));
  assert.deepEqual(r.ok && r.pack.custom, custom);
  const old = parsePack(raw(o => { delete o.custom; }));
  assert.deepEqual(old.ok && old.pack.custom, { word: "", free: "", color: "" });
});

const refused: [string, string, RegExp][] = [
  ["broken JSON", "{oops", /pas un fichier JSON/],
  ["another JSON file", '{"a":1}', /pas une liste de bingo musical/],
  ["null", "null", /pas une liste de bingo musical/],
  ["newer format", raw(o => { o.version = 3; }), /version plus récente/],
  ["missing title", raw(o => { delete o.songs[2].title; }), /Chanson 3 : titre/],
  ["duplicate song id", raw(o => { o.songs[1].id = "s1"; }), /Chanson 2 : identifiant/],
  ["negative start", raw(o => { o.songs[0].start = -1; }), /Chanson 1 : début/],
  ["too long title", raw(o => { o.songs[0].title = "x".repeat(LIMITS.text + 1); }), /Chanson 1 : titre/],
  ["colour that is not a colour", raw(o => { o.custom = { word: "", free: "", color: "red;}body{display:none" }; }), /[Pp]ersonnalisation/],
  ["clip out of range", raw(o => { o.clip = 0; }), /[Dd]urée/],
  ["unknown grid size", raw(o => { o.grid.size = 7; }), /[Gg]rille/],
  ["free cell on an even grid", raw(o => { o.grid = { size: 4, free: true }; o.cards = []; delete o.game; }), /[Gg]rille/],
  ["card with an unknown song", raw(o => { o.cards[0][0] = "nope"; }), /Carte 1/],
  ["card with a repeated song", raw(o => { o.cards[0][0] = "s2"; }), /Carte 1/],
  ["card of the wrong size", raw(o => { o.cards[0].pop(); }), /Carte 1/],
  ["card without its free centre", raw(o => { o.cards[0][4] = "s9"; }), /Carte 1/],
  ["game playing an unknown song", raw(o => { o.game.played = ["nope"]; }), /[Pp]artie/],
  ["game missing a song in its order", raw(o => { o.game.order.pop(); }), /[Pp]artie/],
  ["prototype name as goal", raw(o => { o.game.goals[0].kind = "constructor"; }), /[Pp]artie/],
  ["same goal twice", raw(o => { o.game.goals[1] = o.game.goals[0]; }), /[Pp]artie/],
  ["whole songs not a yes or no", raw(o => { o.whole = 1; }), /[Dd]urée/],
  ["game asking for too many lines", raw(o => { o.game.goals[0].count = 9; }), /[Pp]artie/],
  ["claim on a card that does not exist", raw(o => { o.game.claims[0].card = 5; }), /[Pp]artie/],
  ["claim on a line outside the grid", raw(o => { o.game.claims[0].lines[0].index = 3; }), /[Pp]artie/],
  ["claim without its lines", raw(o => { o.game.claims[0].lines = []; }), /[Pp]artie/],
];
for (const [name, text, message] of refused) {
  test(`refuses: ${name}`, () => assert.match(errorsOf(text), message));
}

test("refuses a huge file before parsing it", () => {
  assert.match(errorsOf(" ".repeat(LIMITS.file + 1)), /trop gros/);
});

test("a very broken file does not flood the user with errors", () => {
  const r = parsePack(raw(o => { for (const s of o.songs) { s.title = ""; s.start = "x"; } }));
  assert.ok(!r.ok && r.errors.length <= 10);
});

test("a file from the first version keeps its game, its single goal becoming the matching ones", () => {
  const lines = ["row", "column", "diagonal"].map(kind => ({ kind, count: 1 }));
  for (const [old, goals] of [
    [{ kind: "any", count: 1 }, lines], [{ kind: "any", count: 3 }, [{ kind: "any", count: 3 }]],
    [{ kind: "row", count: 1 }, [lines[0]]], [{ kind: "column", count: 2 }, [{ kind: "any", count: 2 }]],
    [{ kind: "full", count: 1 }, [{ kind: "full", count: 1 }]],
  ] as const) {
    const r = parsePack(raw(o => { o.version = 1; delete o.whole; delete o.game.goals; o.game.goal = old; }));
    assert.ok(r.ok, JSON.stringify(old));
    assert.deepEqual([r.pack.whole, r.pack.game?.goals, r.pack.game?.played], [false, goals, ["s2"]]);
  }
});
