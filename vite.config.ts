import { defineConfig } from "vite";
import { viteSingleFile } from "vite-plugin-singlefile";

// One self-contained file: the hosted site and the offline copy are the same index.html.
export default defineConfig({
  base: "./",
  plugins: [viteSingleFile()],
});
