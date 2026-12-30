import assert from "node:assert/strict";
import { mkdtemp, readdir, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { build } from "vite";

test("the build is one self-contained index.html", async () => {
  const outDir = await mkdtemp(join(tmpdir(), "bingo-build-"));
  try {
    await build({ root: join(import.meta.dirname, ".."), logLevel: "silent", build: { outDir, emptyOutDir: true } });
    assert.deepEqual(await readdir(outDir), ["index.html"]);
    const html = await readFile(join(outDir, "index.html"), "utf8");
    assert.doesNotMatch(html, /<script[^>]+\bsrc=/);
    assert.doesNotMatch(html, /<link[^>]+\bhref=(?!"data:)/);
    assert.match(html, /<script/);
  } finally {
    await rm(outDir, { recursive: true, force: true });
  }
});
