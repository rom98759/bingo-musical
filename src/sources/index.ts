import { link } from "./link.ts";
import { mp3 } from "./mp3.ts";
import type { Source } from "./source.ts";
import { youtube } from "./youtube.ts";

export const sources: readonly Source[] = [youtube, mp3, link];

export const sourceOf = (id: string): Source | undefined => sources.find(s => s.id === id);

/** Finds which source a link or a file name belongs to. */
export function matchInput(input: string): { source: string; ref: string; start: number } | null {
  for (const source of sources) {
    const found = source.match(input);
    if (found) return { source: source.id, ...found };
  }
  return null;
}
