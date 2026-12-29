/** What the browser allows, passed in so that sources can be tested. */
export interface Env {
  protocol: string;
  hostname: string;
  online: boolean;
}

export interface PlayerEvents {
  /** The current song cannot be played, in words for the user. */
  error(message: string): void;
  /** The recording reached its end. */
  ended(): void;
}

export interface Player {
  play(ref: string, start: number): void;
  stop(): void;
  /** Falls silent and keeps its place, for `resume`. */
  pause(): void;
  resume(): void;
  /** From 0 to 1. */
  setVolume(volume: number): void;
  /** Seconds in the recording, null whenever the asked song is not audible (loading, ad, pause). */
  position(): number | null;
  /** Length of the recording in seconds, null until it is known. */
  length(): number | null;
}

/** A place music comes from. To add one: write it in its own file and list it in index.ts. */
export interface Source {
  id: string;
  label: string;
  /** Recognises what the user typed or pasted. */
  match(input: string): { ref: string; start: number } | null;
  /** Why this source cannot work here, null if it can. */
  unavailable(env: Env): string | null;
  /** Why this one song cannot play for now, null if it can. */
  missing?(ref: string): string | null;
  /** `host` is where the source may show its own player. */
  createPlayer(host: HTMLElement, events: PlayerEvents): Player;
}
