import type { Card, GameState, GoalId, Grid, GridSize, Pack, Song } from "./types.ts";

const FORMAT = "bingo-musical";
const VERSION = 1;

export const LIMITS = {
  file: 2_000_000, text: 120, ref: 300, id: 40, name: 30,
  songs: 500, cards: 500, start: 6 * 3600, clipMin: 3, clipMax: 60, errors: 10,
};
export const SIZES: readonly GridSize[] = [3, 4, 5];
export const GOALS: readonly GoalId[] = ["line", "row", "column", "diagonal", "two", "full"];

export type ParseResult = { ok: true; pack: Pack } | { ok: false; errors: string[] };

type Raw = Record<string, unknown>;
const isObject = (v: unknown): v is Raw => typeof v === "object" && v !== null && !Array.isArray(v);
const isText = (v: unknown, max: number, min = 0): v is string =>
  typeof v === "string" && v.length <= max && v.trim().length >= min;
const isNumber = (v: unknown, min: number, max: number): v is number =>
  typeof v === "number" && v >= min && v <= max;

export function serializePack(pack: Pack): string {
  return JSON.stringify({ format: FORMAT, version: VERSION, ...pack }, null, 2);
}

/** Only way in for a file: it may come from a stranger, so the result is rebuilt field by field. */
export function parsePack(text: string): ParseResult {
  if (text.length > LIMITS.file) return { ok: false, errors: ["Fichier trop gros (2 Mo au plus)."] };
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return { ok: false, errors: ["Ce n'est pas un fichier JSON valide."] };
  }
  if (!isObject(raw) || raw.format !== FORMAT) {
    return { ok: false, errors: ["Ce fichier n'est pas une liste de bingo musical."] };
  }
  if (typeof raw.version === "number" && raw.version > VERSION) {
    return { ok: false, errors: ["Ce fichier vient d'une version plus récente de l'outil."] };
  }

  const errors: string[] = [];
  const check = (ok: boolean, message: string) => {
    if (!ok) errors.push(message);
    return ok;
  };

  check(isText(raw.title, LIMITS.text), "Titre de la liste invalide.");
  check(isText(raw.theme, LIMITS.id), "Thème invalide.");
  check(isNumber(raw.clip, LIMITS.clipMin, LIMITS.clipMax), "Durée des extraits invalide (3 à 60 secondes).");
  const grid = readGrid(raw.grid);
  check(grid !== null, "Grille invalide.");
  const songs = readSongs(raw.songs, check);
  const ids = new Set(songs.map(s => s.id));
  // Cards and game refer to songs: checking them against a broken list would only repeat its errors.
  const usable = errors.length === 0 && grid !== null;
  const cards = usable ? readCards(raw.cards, grid, ids, check) : [];
  const game = usable && raw.game !== undefined ? readGame(raw.game, ids, cards.length) : undefined;
  check(game !== null, "Partie en cours invalide.");

  if (errors.length || !grid) return { ok: false, errors: errors.slice(0, LIMITS.errors) };
  const pack: Pack = {
    title: raw.title as string, theme: raw.theme as string, grid, clip: raw.clip as number, songs, cards,
  };
  if (game) pack.game = game;
  return { ok: true, pack };
}

type Check = (ok: boolean, message: string) => boolean;

function readGrid(v: unknown): Grid | null {
  if (!isObject(v) || typeof v.free !== "boolean") return null;
  const size = SIZES.find(s => s === v.size);
  if (!size || (v.free && size % 2 === 0)) return null;
  return { size, free: v.free };
}

function readSongs(v: unknown, check: Check): Song[] {
  if (!Array.isArray(v) || v.length > LIMITS.songs) {
    check(false, `Liste de chansons invalide (${LIMITS.songs} au plus).`);
    return [];
  }
  const seen = new Set<string>();
  return v.flatMap((s: unknown, i) => {
    const at = `Chanson ${i + 1} : `;
    if (!isObject(s)) {
      check(false, at + "illisible.");
      return [];
    }
    const { id, title, artist, source, ref, start } = s;
    const ok = [
      check(isText(id, LIMITS.id, 1) && !seen.has(id), at + "identifiant absent ou en double."),
      check(isText(title, LIMITS.text, 1), at + "titre absent ou trop long."),
      check(isText(artist, LIMITS.text), at + "artiste invalide."),
      check(isText(source, LIMITS.id) && isText(ref, LIMITS.ref), at + "musique invalide."),
      check(isNumber(start, 0, LIMITS.start), at + "début invalide."),
    ].every(Boolean);
    if (!ok) return [];
    seen.add(id as string);
    return [{ id, title, artist, source, ref, start } as Song];
  });
}

function readCards(v: unknown, grid: Grid, ids: Set<string>, check: Check): Card[] {
  if (!Array.isArray(v) || v.length > LIMITS.cards) {
    check(false, `Cartes invalides (${LIMITS.cards} au plus).`);
    return [];
  }
  const cells = grid.size ** 2;
  const centre = grid.free ? (cells - 1) / 2 : -1;
  return v.flatMap((card: unknown, i) => {
    const ok = Array.isArray(card) && card.length === cells && new Set(card).size === cells
      && card.every((c, k) => (k === centre ? c === null : typeof c === "string" && ids.has(c)));
    check(ok, `Carte ${i + 1} : elle ne correspond pas à la grille ou à la liste.`);
    return ok ? [[...card] as Card] : [];
  });
}

function readGame(v: unknown, ids: Set<string>, cardCount: number): GameState | null {
  if (!isObject(v)) return null;
  const { order, played, names, out } = v;
  const songList = (l: unknown): l is string[] =>
    Array.isArray(l) && new Set(l).size === l.length && l.every(id => ids.has(id));
  const goal = GOALS.find(g => g === v.goal);
  if (!goal || !songList(order) || order.length !== ids.size || !songList(played)) return null;
  if (!Array.isArray(names) || names.length !== cardCount || !names.every(n => isText(n, LIMITS.name))) return null;
  if (!Array.isArray(out) || new Set(out).size !== out.length
    || !out.every(i => Number.isInteger(i) && i >= 0 && i < cardCount)) return null;
  return { order: [...order], played: [...played], goal, names: [...names], out: [...out] };
}
