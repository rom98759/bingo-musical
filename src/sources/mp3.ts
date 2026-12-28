import type { Source } from "./source.ts";

const AUDIO = /\.(mp3|m4a|aac|ogg|oga|opus|flac|wav)$/i;
// macOS writes "é" as two characters in file names
const key = (name: string) => name.normalize("NFC").toLowerCase();

/** Files picked by the user. Browsers forget them on reload, so they have to be picked again. */
export class Mp3Library {
  readonly #files = new Map<string, File>();

  /** Returns how many audio files were found. */
  add(files: Iterable<File>): number {
    const audio = [...files].filter(f => AUDIO.test(f.name));
    for (const f of audio) this.#files.set(key(f.name), f);
    return audio.length;
  }

  find(name: string): File | undefined {
    return this.#files.get(key(name));
  }

  missing(name: string): string | null {
    return this.find(name) ? null : `Fichier introuvable : ${name}. Choisis ton dossier de musique.`;
  }
}

export const mp3Library = new Mp3Library();

export const mp3: Source = {
  id: "mp3",
  label: "Fichiers MP3",
  match: input => (AUDIO.test(input.trim()) && !input.includes("/") ? { ref: input.trim(), start: 0 } : null),
  unavailable: () => null,
  missing: ref => mp3Library.missing(ref),
  createPlayer(_host, events) {
    const audio = new Audio();
    let url = "";
    let active = false;
    audio.addEventListener("ended", () => events.ended());
    audio.addEventListener("error", () => active && events.error("Ce fichier audio est illisible par le navigateur."));
    return {
      play(ref, start) {
        const file = mp3Library.find(ref);
        if (!file) return events.error(mp3Library.missing(ref) ?? "");
        if (url) URL.revokeObjectURL(url);
        url = URL.createObjectURL(file);
        active = true;
        audio.src = url;
        audio.currentTime = start;
        audio.play().catch((e: DOMException) => {
          // AbortError only means another song was asked before this one started
          if (e.name === "NotAllowedError") events.error("Le navigateur bloque le son : clique encore une fois sur lecture.");
        });
      },
      stop() {
        active = false;
        audio.pause();
      },
      setVolume(volume) { audio.volume = volume; },
      position: () => (active && !audio.paused && !audio.seeking && audio.readyState >= 3 ? audio.currentTime : null),
      length: () => (Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : null),
    };
  },
};
