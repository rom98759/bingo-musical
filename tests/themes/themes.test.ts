import assert from "node:assert/strict";
import { test } from "node:test";
import { resolveTheme, themes } from "../../src/themes/index.ts";

const none = { word: "", free: "", color: "" };

test("every theme has a word for every grid size", () => {
  for (const t of themes) for (const size of [3, 4, 5] as const) {
    assert.equal([...resolveTheme(t.id, none, size).word].length, size, `${t.id} ${size}`);
  }
});

test("personal word, text and colour replace the theme's", () => {
  const t = resolveTheme("noel", { word: "marie", free: "30 ans", color: "#8a2be2" }, 5);
  assert.deepEqual([t.word, t.free, t.colors.main], ["MARIE", "30 ans", "#8a2be2"]);
});

test("a word that does not fit the grid leaves the theme's word", () => {
  assert.equal(resolveTheme("noel", { ...none, word: "MARIE" }, 4).word, "NOËL");
});

test("a theme from a newer version falls back on the neutral one", () => {
  assert.equal(resolveTheme("pirates", none, 5).id, "neutre");
});
