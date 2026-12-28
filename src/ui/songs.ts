import type { Pack, Song } from "../pack/types.ts";
import { sourceOf } from "../sources/index.ts";
import { fill, h, icon } from "./dom.ts";
import { clock } from "./text.ts";
import { UNTITLED } from "../app/lines.ts";

/** Why the song cannot play for now, in two or three words. */
export const songProblem = (s: Song): string =>
  !s.ref ? "sans musique" : sourceOf(s.source)?.missing?.(s.ref) ? "fichier à choisir" : "";

export const clipTimes = (s: Song, { clip, whole }: Pack): string =>
  whole ? (s.start ? `${clock(s.start)} à la fin` : "en entier") : `${clock(s.start)} à ${clock(s.start + clip)}`;

export interface SongRow {
  song: Song;
  label: string;
  /** Right column. */
  time: string;
  /** Shown instead of the time, as a warning. */
  problem?: string;
  look?: string;
  pressed?: boolean;
}

/**
 * Redraws only the rows that differ and never replaces a button: leaving a field redraws the list
 * between the press and the release of a click, which would be lost.
 */
export function syncRows(list: HTMLElement, rows: readonly SongRow[], pick: (id: string) => void): void {
  while (list.children.length > rows.length) list.lastElementChild!.remove();
  rows.forEach(({ song, label, time, problem, look = "", pressed }, i) => {
    if (!list.children[i]) {
      const b = h("button", { onclick: () => pick(b.dataset.id!) });
      list.append(h("li", {}, b));
    }
    const b = list.children[i]!.firstElementChild as HTMLButtonElement;
    b.dataset.id = song.id;
    b.className = look;
    if (pressed !== undefined) b.setAttribute("aria-pressed", String(pressed));
    const content = JSON.stringify([label, song.title, song.artist, problem || time]);
    if (b.dataset.content === content) return;
    b.dataset.content = content;
    fill(b, h("b", {}, label),
      h("span", { class: song.title === UNTITLED ? "todo" : "" }, song.title, h("small", {}, song.artist)),
      problem ? h("em", {}, icon("warn"), problem) : h("time", {}, time));
  });
}
