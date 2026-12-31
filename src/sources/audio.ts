import type { Player, PlayerEvents } from "./source.ts";

export const AUDIO = /\.(mp3|m4a|aac|ogg|oga|opus|flac|wav)$/i;

export interface Sounds {
  /** Address of the sound, null when there is none. A "blob:" one is freed after use. */
  open(ref: string): string | null;
  /** The browser could not play it: why, in words for the user. */
  failed(ref: string): string;
}

/** The browser's own player, for every source that ends up as a sound file. */
export function audioPlayer(events: PlayerEvents, sounds: Sounds): Player {
  const audio = new Audio();
  let url = "";
  let asked: string | null = null;
  const sound = () => {
    audio.play().catch((e: DOMException) => {
      // AbortError only means another song was asked before this one started
      if (e.name === "NotAllowedError") events.error("Le navigateur bloque le son : clique encore une fois sur lecture.");
    });
  };
  audio.addEventListener("ended", () => events.ended());
  audio.addEventListener("error", () => { if (asked !== null) events.error(sounds.failed(asked)); });
  return {
    play(ref, start) {
      const next = sounds.open(ref);
      if (next === null) return events.error(sounds.failed(ref));
      if (url.startsWith("blob:")) URL.revokeObjectURL(url);
      // The same address is not loaded again: moving inside it is immediate
      if (next !== url || audio.error) audio.src = url = next;
      asked = ref;
      audio.currentTime = start;
      sound();
    },
    stop() {
      asked = null;
      audio.pause();
    },
    pause: () => audio.pause(),
    resume: sound,
    setVolume(volume) { audio.volume = volume; },
    position: () => (asked !== null && !audio.paused && !audio.seeking && audio.readyState >= 3 ? audio.currentTime : null),
    length: () => (Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : null),
  };
}
