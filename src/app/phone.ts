import { linesOf } from "../engine/goals.ts";
import { LIMITS, SIZES } from "../pack/pack.ts";
import type { Custom, Grid, Pack } from "../pack/types.ts";

/** Phones cannot open a file lying on the host's computer: their cards then lead to the public site. */
export const SITE = "https://rom98759.github.io/bingo-musical/";

/** A card on its own: all a player's phone knows. */
export interface PhoneCard {
  title: string;
  /** As printed: from 1. */
  number: number;
  theme: string;
  custom: Custom;
  grid: Grid;
  /** Titles row by row, null = free cell. */
  cells: (string | null)[];
}

const KEY = "#carte=";
/** Longer titles would not fit in a cell of a phone, and make the code harder to scan. */
const TITLE = 60;
const LINK = 4000;
const TEXT = 16_000;

const cut = (t: string) => ([...t].length > TITLE ? `${[...t].slice(0, TITLE - 1).join("").trimEnd()}…` : t);

export function pageAddress({ protocol, origin, pathname }: Pick<URL, "protocol" | "origin" | "pathname">): string {
  return protocol === "https:" ? origin + pathname : SITE;
}

export function phoneCard(pack: Pack, index: number): PhoneCard {
  const titles = new Map(pack.songs.map(s => [s.id, cut(s.title)]));
  return {
    title: pack.title, number: index + 1, theme: pack.theme, custom: pack.custom, grid: pack.grid,
    cells: pack.cards[index]!.map(id => (id === null ? null : titles.get(id) ?? "")),
  };
}

/** The part after "#" never reaches a server: the card goes from the code to the phone, nowhere else. */
export async function cardLink({ title, number, theme, custom, grid, cells }: PhoneCard, page: string): Promise<string> {
  const fields = [title, number, theme, grid.size, grid.free ? 1 : 0, custom.word, custom.free, custom.color, ...cells.filter(c => c !== null)];
  return `${page}${KEY}${await squeeze(JSON.stringify(fields))}`;
}

export const isCardLink = (hash: string): boolean => hash.startsWith(KEY);

/** null = the address holds no card. */
export async function readCardLink(hash: string): Promise<PhoneCard | "broken" | null> {
  if (!isCardLink(hash)) return null;
  if (hash.length > LINK) return "broken";
  try {
    return readFields(JSON.parse(await unsqueeze(hash.slice(KEY.length)))) ?? "broken";
  } catch {
    return "broken";
  }
}

function readFields(v: unknown): PhoneCard | null {
  if (!Array.isArray(v)) return null;
  const [title, number, theme, wanted, free, word, freeText, color, ...titles] = v as unknown[];
  const text = (t: unknown, max: number): t is string => typeof t === "string" && t.length <= max;
  const size = SIZES.find(s => s === wanted);
  if (!text(title, LIMITS.text) || !text(theme, LIMITS.id) || !text(word, LIMITS.name) || !text(freeText, LIMITS.name)) return null;
  if (!Number.isInteger(number) || (number as number) < 1 || (number as number) > LIMITS.cards) return null;
  if (!size || (free !== 0 && free !== 1) || (free === 1 && size % 2 === 0)) return null;
  // The colour ends up in a style, so nothing but a plain hex value may pass
  if (typeof color !== "string" || !/^(#[0-9a-f]{6})?$/i.test(color)) return null;
  if (titles.length !== size ** 2 - free || !titles.every((t): t is string => typeof t === "string" && t.trim() !== "" && [...t].length <= TITLE)) return null;
  const cells: (string | null)[] = [...titles];
  if (free) cells.splice((size ** 2 - 1) / 2, 0, null);
  return { title, number: number as number, theme, custom: { word, free: freeText, color }, grid: { size, free: free === 1 }, cells };
}

/** Compressed text, in characters an address may hold. */
export async function squeeze(text: string): Promise<string> {
  const packed = await new Response(new Blob([text]).stream().pipeThrough(new CompressionStream("deflate-raw"))).arrayBuffer();
  return btoa(String.fromCharCode(...new Uint8Array(packed))).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");
}

async function unsqueeze(text: string): Promise<string> {
  const packed = Uint8Array.from(atob(text.replaceAll("-", "+").replaceAll("_", "/")), c => c.charCodeAt(0));
  const reader = new Blob([packed]).stream().pipeThrough(new DecompressionStream("deflate-raw")).getReader();
  const decoder = new TextDecoder();
  let out = "";
  for (;;) {
    const { done, value } = await reader.read();
    if (done) return out + decoder.decode();
    out += decoder.decode(value, { stream: true });
    // A tiny link may unfold into gigabytes
    if (out.length > TEXT) {
      await reader.cancel();
      throw new RangeError("Text too long");
    }
  }
}

/** What the player ticked, `ticked` being positions in the grid. */
export function completed({ size, free }: Grid, ticked: ReadonlySet<number>): { lines: number; full: boolean } {
  const centre = free ? (size ** 2 - 1) / 2 : -1;
  const on = (i: number) => i === centre || ticked.has(i);
  return {
    lines: linesOf(size).filter(l => l.cells.every(on)).length,
    full: Array.from({ length: size ** 2 }, (_, i) => i).every(on),
  };
}
