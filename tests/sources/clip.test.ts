import assert from "node:assert/strict";
import { test } from "node:test";
import { ClipPlayer } from "../../src/sources/clip.ts";
import type { Player, PlayerEvents, Source } from "../../src/sources/source.ts";

const song = (over = {}) => ({ id: "s1", title: "T", artist: "", source: "fake", ref: "r1", start: 10, ...over });

/** A hand-driven recording: the test moves `at`. */
function setup(over: Partial<Source> = {}) {
  const log: string[] = [];
  let events!: PlayerEvents;
  const rec = { at: null as number | null, volume: 1 };
  const player: Player = {
    play: (ref, start) => { log.push(`play ${ref} ${start}`); },
    stop: () => { log.push("stop"); rec.at = null; },
    setVolume: v => { rec.volume = v; },
    position: () => rec.at,
  };
  const source: Source = {
    id: "fake", label: "Fake", match: () => null, unavailable: () => null,
    createPlayer: (_host, e) => { events = e; log.push("create"); return player; }, ...over,
  };
  const clip = new ClipPlayer({
    host: () => null as unknown as HTMLElement,
    env: () => ({ protocol: "https:", hostname: "bingo.example", online: true }),
    sourceOf: id => (id === "fake" ? source : undefined),
    onStart: s => log.push(`started ${s.id}`),
    onProgress: () => {},
    onEnd: s => log.push(`ended ${s.id}`),
    onError: (s, m) => log.push(`error ${s.id} ${m}`),
  });
  return { clip, log, rec, events: () => events };
}

test("a song counts as started only once it is heard, and the clip stops on time", () => {
  const { clip, log, rec } = setup();
  clip.play(song(), 15);
  clip.tick();
  assert.deepEqual(log, ["create", "play r1 10"]);
  rec.at = 10.1; clip.tick(); clip.tick();
  rec.at = 24.9; clip.tick();
  assert.deepEqual(log.slice(2), ["started s1"]);
  rec.at = 25; clip.tick(); clip.tick();
  assert.deepEqual(log.slice(2), ["started s1", "stop", "ended s1"]);
});

test("an ad or a slow connection does not eat the clip", () => {
  const { clip, log, rec } = setup();
  clip.play(song(), 15);
  rec.at = 12; clip.tick();
  rec.at = null; for (let i = 0; i < 500; i++) clip.tick();
  rec.at = 13; clip.tick();
  assert.deepEqual(log, ["create", "play r1 10", "started s1"]);
});

test("the volume fades at the end and is back for the next song", () => {
  const { clip, rec } = setup();
  clip.play(song(), 15);
  rec.at = 24.4; clip.tick();
  assert.ok(rec.volume > 0.4 && rec.volume < 0.6);
  clip.play(song(), 15);
  assert.equal(rec.volume, 1);
});

test("a blocked song reports an error and never counts as started", () => {
  const { clip, log, rec, events } = setup();
  clip.play(song(), 15);
  events().error("bloquée");
  rec.at = 11; clip.tick();
  assert.deepEqual(log.slice(2), ["stop", "error s1 bloquée"]);
});

test("a start beyond the end of the recording is explained", () => {
  const { clip, log, events } = setup();
  clip.play(song(), 15);
  events().ended();
  assert.match(log.at(-1) ?? "", /error s1 .*début/);
});

test("a recording shorter than the clip simply ends", () => {
  const { clip, log, rec, events } = setup();
  clip.play(song(), 15);
  rec.at = 11; clip.tick();
  events().ended();
  assert.equal(log.at(-1), "ended s1");
});

test("songs without music, of an unknown or unusable source, or with a missing file are explained", () => {
  for (const [s, over, message] of [
    [song({ ref: "" }), {}, /pas encore de musique/],
    [song({ source: "future" }), {}, /inconnue/],
    [song(), { unavailable: () => "hors ligne" }, /hors ligne/],
    [song(), { missing: () => "fichier absent" }, /fichier absent/],
  ] as const) {
    const { clip, log } = setup(over);
    clip.play(s, 15);
    assert.equal(log.length, 1);
    assert.match(log[0]!, message);
  }
});

test("changing source stops the previous player", () => {
  const { clip, log } = setup();
  clip.play(song(), 15);
  clip.play(song({ id: "s2", ref: "" }), 15);
  assert.ok(log.includes("stop"));
});
