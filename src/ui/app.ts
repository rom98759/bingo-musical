import { load, save, type AppState } from "../app/state.ts";

/** What the screens share. A screen builds itself once, then `update` follows the state. */
export interface App {
  readonly state: AppState | null;
  set(state: AppState | null): void;
  /** Same as `set`, for a change of the current state. */
  change(edit: (state: AppState) => AppState): void;
  go(screen: ScreenId): void;
  saveFile(withGame: boolean): void;
  openFile(): Promise<void>;
}

export type ScreenId = "liste" | "cartes" | "partie";

export interface Screen {
  el: HTMLElement;
  update(state: AppState): void;
  /** Called when leaving the screen: stop the music. */
  leave?(): void;
  /** Another list was opened: forget what belonged to the previous one. */
  reset?(): void;
}

export const restore = (): AppState | null => {
  try {
    return load(sessionStorage);
  } catch {
    return null;
  }
};

export function persist(state: AppState | null): void {
  try {
    if (state) save(sessionStorage, state);
    else sessionStorage.removeItem("bingo-musical");
  } catch {
    // Storage may be forbidden altogether: the page still works
  }
}
