import { CHOICES, maxCount, sameGoal } from "../engine/goals.ts";
import type { Card, Claim, Custom, GameState, Goal, GoalKind, Grid, GridSize, LineRef, Pack, Song } from "./types.ts";

const FORMAT = "bingo-musical";
const VERSION = 2;

export const LIMITS = {
  file: 2_000_000, text: 120, ref: 300, id: 40, name: 30,
  songs: 500, cards: 500, claims: 5000, start: 6 * 3600, clipMin: 3, clipMax: 600, errors: 10,
};
export const SIZES: readonly GridSize[] = [3, 4, 5];
export const GOAL_KINDS: readonly GoalKind[] = ["any", "row", "column", "diagonal", "full"];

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
  check(isNumber(raw.clip, LIMITS.clipMin, LIMITS.clipMax), "Durée des extraits invalide (3 à 600 secondes).");
  check(raw.whole === undefined || typeof raw.whole === "boolean", "Durée des chansons entières invalide.");
  const custom = readCustom(raw.custom);
  check(custom !== null, "Personnalisation des cartes invalide.");
  const grid = readGrid(raw.grid);
  check(grid !== null, "Grille invalide.");
  const songs = readSongs(raw.songs, check);
  const ids = new Set(songs.map(s => s.id));
  // Cards and game refer to songs: checking them against a broken list would only repeat its errors.
  const usable = errors.length === 0 && grid !== null;
  const cards = usable ? readCards(raw.cards, grid, ids, check) : [];
  const game = usable && raw.game !== undefined ? readGame(raw.game, ids, cards.length, grid.size) : undefined;
  check(game !== null, "Partie en cours invalide.");

  if (errors.length || !grid || !custom) return { ok: false, errors: errors.slice(0, LIMITS.errors) };
  const pack: Pack = {
    title: raw.title as string, theme: raw.theme as string, custom, grid, clip: raw.clip as number, whole: raw.whole === true, songs, cards,
  };
  if (game) pack.game = game;
  return { ok: true, pack };
}

type Check = (ok: boolean, message: string) => boolean;

function readCustom(v: unknown): Custom | null {
  if (v === undefined) return { word: "", free: "", color: "" };
  if (!isObject(v)) return null;
  const { word, free, color } = v;
  // The colour ends up in a style, so nothing but a plain hex value may pass
  if (!isText(word, LIMITS.name) || !isText(free, LIMITS.name) || typeof color !== "string") return null;
  return /^(#[0-9a-f]{6})?$/i.test(color) ? { word, free, color } : null;
}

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

const isIndex = (v: unknown, length: number): v is number => Number.isInteger(v) && (v as number) >= 0 && (v as number) < length;

function readGoal(v: unknown, size: GridSize): Goal | null {
  if (!isObject(v)) return null;
  const kind = GOAL_KINDS.find(k => k === v.kind);
  if (!kind || !isIndex(v.count, maxCount(kind, size) + 1) || v.count === 0) return null;
  return { kind, count: v.count };
}

/** The first version had one goal, where "any" with one line meant a row, a column or a diagonal. */
function fromSingle(goal: Goal | null): Goal[] | null {
  if (!goal) return null;
  if (goal.kind === "full" || (goal.count === 1 && goal.kind !== "any")) return [goal];
  return CHOICES.filter(c => c.kind !== "full" && c.count === goal.count);
}

function readGoals(v: unknown, size: GridSize): Goal[] | null {
  if (!Array.isArray(v) || v.length > CHOICES.length) return null;
  const goals = v.map(g => readGoal(g, size));
  const on = CHOICES.filter(c => goals.some(g => g && sameGoal(g, c)));
  return on.length === v.length ? on : null;
}

function readClaim(v: unknown, cardCount: number, songCount: number, size: GridSize): Claim | null {
  if (!isObject(v) || !isIndex(v.card, cardCount) || !isIndex(v.at, songCount + 1) || !Array.isArray(v.lines)) return null;
  const goal = readGoal(v.goal, size);
  if (!goal || v.lines.length !== (goal.kind === "full" ? 0 : goal.count)) return null;
  const lines = v.lines.flatMap((l: unknown): LineRef[] => {
    const kind = isObject(l) ? (["row", "column", "diagonal"] as const).find(k => k === l.kind) : undefined;
    return isObject(l) && kind && isIndex(l.index, kind === "diagonal" ? 2 : size) ? [{ kind, index: l.index }] : [];
  });
  return lines.length === v.lines.length ? { card: v.card, goal, lines, at: v.at } : null;
}

function readGame(v: unknown, ids: Set<string>, cardCount: number, size: GridSize): GameState | null {
  if (!isObject(v)) return null;
  const { order, played, names, out } = v;
  const songList = (l: unknown): l is string[] =>
    Array.isArray(l) && new Set(l).size === l.length && l.every(id => ids.has(id));
  const goals = v.goals === undefined ? fromSingle(readGoal(v.goal, size)) : readGoals(v.goals, size);
  if (!goals || !songList(order) || order.length !== ids.size || !songList(played)) return null;
  if (!Array.isArray(names) || names.length !== cardCount || !names.every(n => isText(n, LIMITS.name))) return null;
  if (!Array.isArray(out) || new Set(out).size !== out.length || !out.every(i => isIndex(i, cardCount))) return null;
  if (!Array.isArray(v.claims) || v.claims.length > LIMITS.claims) return null;
  const claims = v.claims.flatMap(c => readClaim(c, cardCount, ids.size, size) ?? []);
  if (claims.length !== v.claims.length) return null;
  return { order: [...order], played: [...played], goals, claims, names: [...names], out: [...out] };
}
