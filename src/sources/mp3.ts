import { AUDIO, audioPlayer } from "./audio.ts";
import type { Source } from "./source.ts";

// macOS writes "é" as two characters in file names
const key = (name: string) => name.normalize("NFC").toLowerCase();

/** Files picked by the user. Browsers forget them on reload, so they have to be picked again. */
export class Mp3Library {
  readonly #files = new Map<string, File>();
  readonly #lost = new Set<string>();
  /** Where the page can read the files by itself, relative to its address. null = nowhere known. */
  folder: string | null = null;

  /** Returns how many audio files were found. */
  add(files: Iterable<File>): number {
    const audio = [...files].filter(f => AUDIO.test(f.name));
    for (const f of audio) this.#files.set(key(f.name), f);
    return audio.length;
  }

  find(name: string): File | undefined {
    return this.#files.get(key(name));
  }

  /** Address of a file lying next to the page. */
  beside(name: string): string | null {
    return this.folder === null || this.#lost.has(key(name)) ? null : this.folder + encodeURIComponent(name);
  }

  /** A page cannot list its folder: an absent file is only known once it fails to play. */
  lost(name: string): void {
    this.#lost.add(key(name));
  }

  /** Looks for this file in each folder, and remembers the first where it is. */
  async look(name: string, folders: readonly string[]): Promise<boolean> {
    for (const folder of folders) {
      const found = await new Promise<boolean>(done => {
        const audio = new Audio();
        audio.preload = "metadata";
        audio.onloadedmetadata = () => done(true);
        audio.onerror = () => done(false);
        audio.src = folder + encodeURIComponent(name);
      });
      if (!found) continue;
      this.folder = folder;
      this.#lost.clear();
      return true;
    }
    return false;
  }

  missing(name: string): string | null {
    return this.find(name) || this.beside(name) !== null ? null : `Fichier introuvable : ${name}. Choisis ton dossier de musique.`;
  }
}

export const mp3Library = new Mp3Library();

export const mp3: Source = {
  id: "mp3",
  label: "Fichiers MP3",
  match: input => (AUDIO.test(input.trim()) && !input.includes("/") ? { ref: input.trim(), start: 0 } : null),
  unavailable: () => null,
  missing: ref => mp3Library.missing(ref),
  createPlayer: (_host, events) => audioPlayer(events, {
    open(ref) {
      const file = mp3Library.find(ref);
      return file ? URL.createObjectURL(file) : mp3Library.beside(ref);
    },
    failed(ref) {
      if (mp3Library.find(ref)) return "Ce fichier audio est illisible par le navigateur.";
      mp3Library.lost(ref);
      return mp3Library.missing(ref) ?? "";
    },
  }),
};
