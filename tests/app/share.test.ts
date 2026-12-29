import assert from "node:assert/strict";
import { test } from "node:test";
import { fromEmbedded, toEmbedded } from "../../src/app/share.ts";
import { addSongs, emptyState } from "../../src/app/state.ts";
import { markPlayed } from "../../src/engine/game.ts";

test("a list put inside the page comes back identical, whatever its titles", () => {
  const state = addSongs(emptyState(), [{ title: "</script><!-- $& é", artist: "", source: "mp3", ref: "a.mp3", start: 3 }]);
  const text = toEmbedded(state);
  assert.ok(!text.includes("<"), "nothing may close the script element");
  assert.deepEqual(fromEmbedded(text), state);
});

test("a shared page starts a new game", () => {
  const state = addSongs(emptyState(), [{ title: "A", artist: "", source: "mp3", ref: "a.mp3", start: 0 }]);
  assert.deepEqual(fromEmbedded(toEmbedded({ ...state, game: markPlayed(state.game, "s1") }))?.game.played, []);
});

test("a page without a list, or with a broken one, opens empty", () => {
  for (const text of ["", "  ", "{", "{}"]) assert.equal(fromEmbedded(text), null);
});
