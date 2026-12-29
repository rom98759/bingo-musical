import type { Song } from "../pack/types.ts";
import type { Env, Player, Source } from "./source.ts";

const FADE = 1.2;

const TOO_LATE = "Le début choisi dépasse la fin du morceau.";

/** In seconds. */
export interface Progress {
  elapsed: number;
  /** Time to hear in all, null while the end of a whole song is unknown. */
  total: number | null;
  /** Length of the recording, null until the source tells. */
  length: number | null;
}

export interface ClipOptions {
  /** Where a source shows its player, one place per source. */
  host(sourceId: string): HTMLElement;
  env(): Env;
  sourceOf(id: string): Source | undefined;
  /** The song is really heard: the moment it counts as played. */
  onStart(song: Song): void;
  onProgress(progress: Progress): void;
  onEnd(song: Song): void;
  onError(song: Song, message: string): void;
}

/** Plays one clip at a time, whatever the source. Call `tick` about ten times a second. */
export class ClipPlayer {
  readonly #o: ClipOptions;
  readonly #players = new Map<string, Player>();
  #player: Player | null = null;
  #song: Song | null = null;
  #duration = 0;
  #started = false;
  #paused = false;

  constructor(options: ClipOptions) {
    this.#o = options;
  }

  /** `duration` in seconds, Infinity to go to the end of the song. */
  play(song: Song, duration: number): void {
    this.stop();
    const source = this.#o.sourceOf(song.source);
    const problem = !song.ref ? "Ce titre n'a pas encore de musique."
      : !source ? `Source de musique inconnue : ${song.source}.`
      : source.unavailable(this.#o.env()) ?? source.missing?.(song.ref) ?? null;
    if (problem || !source) {
      this.#o.onError(song, problem ?? "");
      return;
    }
    let player = this.#players.get(source.id);
    if (!player) {
      player = source.createPlayer(this.#o.host(source.id), {
        error: message => this.#fail(source.id, message),
        ended: () => this.#ended(source.id),
      });
      this.#players.set(source.id, player);
    }
    this.#player = player;
    this.#song = song;
    this.#duration = duration;
    this.#started = false;
    this.#paused = false;
    player.setVolume(1);
    player.play(song.ref, song.start);
  }

  /** For the song being played, which goes on. */
  setDuration(duration: number): void {
    this.#duration = duration;
    if (this.#song) this.#player?.setVolume(1);
  }

  get status(): "idle" | "playing" | "paused" {
    return !this.#song ? "idle" : this.#paused ? "paused" : "playing";
  }

  pause(): void {
    if (this.status !== "playing") return;
    // A source still loading would start by itself later
    if (!this.#started) return this.stop();
    this.#paused = true;
    this.#player?.pause();
  }

  resume(): void {
    if (this.status !== "paused") return;
    this.#paused = false;
    this.#player?.resume();
  }

  stop(): void {
    if (this.#song) this.#player?.stop();
    this.#song = null;
    this.#paused = false;
  }

  // Follows the recording's own clock, so ads and buffering do not eat the clip.
  tick(): void {
    const song = this.#song;
    const position = this.#player?.position() ?? null;
    if (!song || this.#paused || position === null) return;
    const length = this.#player?.length() ?? null;
    if (length !== null && song.start >= length) {
      this.#fail(song.source, TOO_LATE);
      return;
    }
    if (!this.#started) {
      this.#started = true;
      this.#o.onStart(song);
    }
    const elapsed = Math.max(0, position - song.start);
    const total = Math.min(this.#duration, (length ?? Infinity) - song.start);
    const left = total - elapsed;
    this.#o.onProgress({ elapsed: Math.min(elapsed, total), total: total === Infinity ? null : total, length });
    if (left <= 0) this.#finish(song);
    else if (left < FADE) this.#player?.setVolume(left / FADE);
  }

  #finish(song: Song): void {
    this.stop();
    this.#o.onEnd(song);
  }

  #ended(sourceId: string): void {
    const song = this.#song;
    if (song?.source !== sourceId) return;
    if (this.#started) this.#finish(song);
    else this.#fail(sourceId, TOO_LATE);
  }

  #fail(sourceId: string, message: string): void {
    const song = this.#song;
    if (song?.source !== sourceId) return;
    this.stop();
    this.#o.onError(song, message);
  }
}
