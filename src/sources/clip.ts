import type { Song } from "../pack/types.ts";
import type { Env, Player, Source } from "./source.ts";

const FADE = 1.2;

export interface ClipOptions {
  /** Where a source shows its player, one place per source. */
  host(sourceId: string): HTMLElement;
  env(): Env;
  sourceOf(id: string): Source | undefined;
  /** The song is really heard: the moment it counts as played. */
  onStart(song: Song): void;
  /** Share of the clip already heard, 0 to 1. */
  onProgress(share: number): void;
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

  constructor(options: ClipOptions) {
    this.#o = options;
  }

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
    player.setVolume(1);
    player.play(song.ref, song.start);
  }

  stop(): void {
    if (this.#song) this.#player?.stop();
    this.#song = null;
  }

  // Follows the recording's own clock, so ads and buffering do not eat the clip.
  tick(): void {
    const song = this.#song;
    const position = this.#player?.position() ?? null;
    if (!song || position === null) return;
    if (!this.#started) {
      this.#started = true;
      this.#o.onStart(song);
    }
    const elapsed = Math.max(0, position - song.start);
    const left = this.#duration - elapsed;
    this.#o.onProgress(Math.min(1, elapsed / this.#duration));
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
    else this.#fail(sourceId, "Le début choisi dépasse la fin du morceau.");
  }

  #fail(sourceId: string, message: string): void {
    const song = this.#song;
    if (song?.source !== sourceId) return;
    this.stop();
    this.#o.onError(song, message);
  }
}
