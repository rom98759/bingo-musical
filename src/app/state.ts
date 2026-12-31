import { cardsUsing, generateCards } from "../engine/cards.ts";
import { newGame, syncGame } from "../engine/game.ts";
import { LIMITS, parsePack, serializePack } from "../pack/pack.ts";
import type { GameState, Grid, Pack, Song } from "../pack/types.ts";
import type { SongDraft } from "./lines.ts";

/** Everything worth keeping. The pack never holds the game: it is added on export only. */
export interface AppState {
  pack: Pack;
  game: GameState;
}

const ids = (pack: Pack) => pack.songs.map(s => s.id);

export function fromPack({ game, ...pack }: Pack): AppState {
  return { pack, game: game ?? newGame(ids(pack), pack.cards.length) };
}

export function emptyState(): AppState {
  return fromPack({
    title: "Mon bingo musical", theme: "neutre", custom: { word: "", free: "", color: "" },
    grid: { size: 5, free: true }, clip: 15, whole: false, songs: [], cards: [],
  });
}

function withPack({ game }: AppState, pack: Pack): AppState {
  return { pack, game: syncGame(game, ids(pack), pack.cards.length) };
}

export function editPack(state: AppState, patch: Partial<Omit<Pack, "songs" | "cards" | "grid" | "game">>): AppState {
  return { ...state, pack: { ...state.pack, ...patch } };
}

export function addSongs(state: AppState, drafts: readonly SongDraft[]): AppState {
  const { songs } = state.pack;
  const last = Math.max(0, ...songs.map(s => Number(/^s(\d+)$/.exec(s.id)?.[1] ?? 0)));
  const added = drafts.slice(0, LIMITS.songs - songs.length).map((d, i): Song => ({ id: `s${last + 1 + i}`, ...d }));
  return withPack(state, { ...state.pack, songs: [...songs, ...added] });
}

export function editSong(state: AppState, id: string, patch: Partial<SongDraft>): AppState {
  return { ...state, pack: { ...state.pack, songs: state.pack.songs.map(s => (s.id === id ? { ...s, ...patch } : s)) } };
}

/** For files named "Title - Artist", read the other way round. */
export function swapNames(state: AppState, wanted: readonly string[]): AppState {
  const songs = state.pack.songs.map(s => (wanted.includes(s.id) && s.artist ? { ...s, title: s.artist, artist: s.title } : s));
  return { ...state, pack: { ...state.pack, songs } };
}

/** Cards showing the song cannot stay: a player would wait for a title that never comes. */
export function removeSong(state: AppState, id: string): AppState {
  const { songs, cards } = state.pack;
  const used = cardsUsing(cards, id).length > 0;
  return withPack(state, { ...state.pack, songs: songs.filter(s => s.id !== id), cards: used ? [] : cards });
}

export function setGrid(state: AppState, wanted: Grid): AppState {
  const grid: Grid = { size: wanted.size, free: wanted.free && wanted.size % 2 === 1 };
  const now = state.pack.grid;
  if (grid.size === now.size && grid.free === now.free) return state;
  return withPack(state, { ...state.pack, grid, cards: [] });
}

/** Throws a RangeError with a message for the user when the list does not allow it. */
export function makeCards(state: AppState, count: number, random?: () => number): AppState {
  const cards = generateCards(ids(state.pack), { ...state.pack.grid, count }, random);
  return { pack: { ...state.pack, cards }, game: newGame(ids(state.pack), cards.length) };
}

export function exportText({ pack, game }: AppState, withGame: boolean): string {
  return serializePack(withGame ? { ...pack, game } : pack);
}

export function openText(text: string): { ok: true; state: AppState } | { ok: false; errors: string[] } {
  const parsed = parsePack(text);
  return parsed.ok ? { ok: true, state: fromPack(parsed.pack) } : parsed;
}

export function fileName({ pack }: AppState): string {
  const slug = pack.title.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  return `${slug.slice(0, 60) || "bingo"}.json`;
}

type Box = Pick<Storage, "getItem" | "setItem" | "removeItem">;
const KEY = "bingo-musical";

/** Kept for this tab only, so that a reload does not lose the game. Gone when the tab closes. */
export function save(box: Box, state: AppState): void {
  try {
    box.setItem(KEY, exportText(state, true));
  } catch {
    // Private mode or full storage: the page still works, a reload just starts over
  }
}

export function load(box: Box): AppState | null {
  try {
    const opened = openText(box.getItem(KEY) ?? "");
    return opened.ok ? opened.state : null;
  } catch {
    return null;
  }
}
