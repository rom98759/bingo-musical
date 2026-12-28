import type { Song } from "../pack/types.ts";
import { ClipPlayer, type Progress } from "../sources/clip.ts";
import { sourceOf } from "../sources/index.ts";
import { fill, h, icon } from "./dom.ts";

export interface MediaEvents {
  start?(song: Song): void;
  progress(progress: Progress): void;
  end?(song: Song): void;
  error(song: Song, message: string): void;
}

/** A clip player and the place where YouTube shows its video, which has to stay visible. */
export function createMedia(events: MediaEvents): { el: HTMLElement; clip: ClipPlayer; show(song: Song | null): void } {
  const places = new Map<string, HTMLElement>();
  const still = h("div", { class: "still" });
  const el = h("div", { class: "video" }, still);
  const show = (song: Song | null) => {
    const place = song ? places.get(song.source) : undefined;
    for (const p of places.values()) p.hidden = p !== place;
    still.hidden = song?.source === "youtube" && place !== undefined;
    fill(still, icon(song ? "music" : "play", 32), h("small", {}, song ? sourceOf(song.source)?.label ?? "" : "Prêt"));
  };
  const clip = new ClipPlayer({
    host(id) {
      const place = h("div", { class: "place" });
      places.set(id, place);
      el.append(place);
      return place;
    },
    env: () => ({ protocol: location.protocol, hostname: location.hostname, online: navigator.onLine }),
    sourceOf,
    onStart: song => events.start?.(song),
    onProgress: events.progress,
    onEnd: song => events.end?.(song),
    onError: events.error,
  });
  setInterval(() => clip.tick(), 100);
  show(null);
  return { el, clip, show };
}
