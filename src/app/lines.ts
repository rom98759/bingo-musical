import { LIMITS } from "../pack/pack.ts";
import type { Song } from "../pack/types.ts";
import { matchInput } from "../sources/index.ts";

export type SongDraft = Omit<Song, "id">;

export const UNTITLED = "Titre à compléter";
const SEPARATOR = /\s+[-–—·]\s+|\t+/;
const LINK = /(?:https?:\/\/|(?:www\.|music\.|m\.)?youtu(?:\.be|be\.com)\/)\S+/i;

const cut = (text: string) => text.trim().slice(0, LIMITS.text);

/** Files are usually named "Artist - Title", the other way round from what people type. */
export function songFromFile(name: string): SongDraft {
  const bare = name.replace(/\.[^.]+$/, "").replace(/^\d{1,3}\s*[-._)]\s*/, "");
  const parts = bare.split(SEPARATOR);
  const title = parts.length > 1 ? parts.slice(1).join(" - ") : bare;
  return { title: cut(title) || UNTITLED, artist: parts.length > 1 ? cut(parts[0]!) : "", source: "mp3", ref: name, start: 0 };
}

function lastPart(url: string): string {
  const name = new URL(url).pathname.split("/").at(-1)!;
  try {
    return decodeURIComponent(name);
  } catch {
    return name;
  }
}

/** One song per line: "Title - Artist", then a link if there is one. */
export function parseLines(text: string): SongDraft[] {
  return text.split(/\r?\n/).map(l => l.trim()).filter(Boolean).map(line => {
    const whole = matchInput(line);
    if (whole?.source === "mp3") return songFromFile(whole.ref);
    if (whole?.source === "link") return { ...songFromFile(lastPart(whole.ref)), ...whole };
    const link = LINK.exec(line)?.[0];
    const music = link ? matchInput(link) : null;
    const [title = "", ...artist] = (link ? line.replace(link, "") : line).split(SEPARATOR).map(p => p.trim()).filter(Boolean);
    return {
      title: cut(title) || UNTITLED,
      artist: cut(artist.join(", ")),
      source: music?.source ?? "youtube",
      ref: music?.ref ?? "",
      start: music?.start ?? 0,
    };
  });
}
