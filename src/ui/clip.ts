import { editPack, editSong, type AppState } from "../app/state.ts";
import { LIMITS } from "../pack/pack.ts";
import type { Song } from "../pack/types.ts";
import type { Progress } from "../sources/clip.ts";
import type { App } from "./app.ts";
import { h } from "./dom.ts";
import { clock, parseClock } from "./text.ts";

/** Lengths of the recordings heard so far, shared by the screens. A file does not hold them. */
const lengths = new Map<string, number>();
const key = (s: Song) => `${s.source} ${s.ref}`;

export const clipSeconds = ({ pack }: AppState): number => (pack.whole ? Infinity : pack.clip);

export interface ClipPanelOptions {
  song(): Song | null;
  /** Plays the song again from its new start. */
  play(): void;
  /** The clip length changed: applies to what is playing. */
  setDuration(seconds: number): void;
}

let panels = 0;

/** Where the clip starts and how long it lasts, with the time going by. */
export function createClipPanel(app: App, options: ClipPanelOptions) {
  panels++;
  let progress: Progress | null = null;
  let dragged: number | null = null;

  const elapsed = h("b");
  const total = h("span");
  const bar = h("i");
  const time = h("div", {}, h("div", { class: "times" }, elapsed, total), h("div", { class: "bar" }, bar));

  const clipPart = h("b");
  const head = h("i");
  const ruler = h("div", { class: "ruler", role: "slider", tabIndex: 0, "aria-label": "Début de l'extrait dans la chanson", "aria-valuemin": 0 }, clipPart, head);
  const hint = h("p");
  const end = h("span");

  const lengthOf = (song: Song | null) => (song ? lengths.get(key(song)) ?? null : null);
  const redraw = () => { if (app.state) update(app.state); };
  const setStart = (seconds: number) => {
    const song = options.song();
    if (!song) return;
    const last = Math.min(LIMITS.start, (lengthOf(song) ?? Infinity) - 1);
    app.change(s => editSong(s, song.id, { start: Math.round(Math.max(0, Math.min(last, seconds))) }));
    options.play();
  };

  const at = (e: PointerEvent) => {
    const box = ruler.getBoundingClientRect();
    return Math.max(0, Math.min(1, (e.clientX - box.left) / box.width)) * (lengthOf(options.song()) ?? 0);
  };
  ruler.addEventListener("pointerdown", e => {
    if (lengthOf(options.song()) === null) return;
    ruler.setPointerCapture(e.pointerId);
    dragged = at(e);
    redraw();
  });
  ruler.addEventListener("pointermove", e => {
    if (dragged === null) return;
    dragged = at(e);
    redraw();
  });
  ruler.addEventListener("pointerup", () => {
    if (dragged === null) return;
    const seconds = dragged;
    dragged = null;
    setStart(seconds);
  });
  ruler.addEventListener("pointercancel", () => { dragged = null; redraw(); });
  ruler.addEventListener("keydown", e => {
    const by = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1, PageDown: -10, PageUp: 10 }[e.key];
    const song = options.song();
    if (!by || !song || lengthOf(song) === null) return;
    e.preventDefault();
    setStart(song.start + by);
  });

  const leaveOnEnter = (e: KeyboardEvent) => { if (e.key === "Enter") (e.target as HTMLElement).blur(); };
  const error = h("small", { class: "error", role: "alert" });
  const start = h("input", { id: `clip-start-${panels}`, inputMode: "numeric", autocomplete: "off", onkeydown: leaveOnEnter, onchange: () => {
    const seconds = parseClock(start.value);
    error.textContent = seconds === null ? "Écris le temps comme 1:05, ou un nombre de secondes." : "";
    if (seconds !== null) setStart(seconds);
  } });
  const zero = h("button", { onclick: () => { error.textContent = ""; setStart(0); } }, "Mettre à 0");
  const setLength = (patch: { clip?: number; whole?: boolean }) => {
    app.change(s => editPack(s, patch));
    if (app.state) options.setDuration(clipSeconds(app.state));
  };
  const duration = h("input", { id: `clip-length-${panels}`, inputMode: "numeric", autocomplete: "off", onkeydown: leaveOnEnter, onchange: () => {
    const seconds = parseClock(duration.value);
    error.textContent = seconds === null ? "Écris la durée en secondes, par exemple 20." : "";
    if (seconds !== null) setLength({ clip: Math.max(LIMITS.clipMin, Math.min(LIMITS.clipMax, seconds)) });
    // A value brought back within the limits may equal the current one
    if (app.state && seconds !== null) duration.value = String(app.state.pack.clip);
  } });
  const whole = h("input", { type: "checkbox", onchange: () => {
    setLength({ whole: whole.checked });
    // After a mouse click, Space must play the next song, not untick the box
    if (!whole.matches(":focus-visible")) whole.blur();
  } });

  const el = h("div", { class: "clip" },
    hint,
    h("div", {}, ruler, h("div", { class: "times" }, h("span", {}, "0:00"), end)),
    h("div", { class: "two" },
      h("div", { class: "field" }, h("label", { htmlFor: start.id }, "Début de ce titre"), h("div", { class: "row" }, start, zero)),
      h("div", { class: "field" }, h("label", { htmlFor: duration.id }, "Durée pour tous"), h("div", { class: "row" }, duration, "secondes"))),
    error,
    h("label", { class: "check" }, whole, "Jouer les chansons en entier"));

  function update(state: AppState): void {
    const { pack } = state;
    const song = options.song();
    const length = lengthOf(song);
    const from = dragged ?? song?.start ?? 0;
    const clip = progress?.total ?? (pack.whole ? (length === null ? null : length - from) : pack.clip);
    const heard = progress?.elapsed ?? 0;
    elapsed.textContent = clock(heard);
    total.textContent = clip === null ? "" : `sur ${clock(Math.round(clip))}, il reste ${clock(Math.max(0, Math.round(clip) - Math.floor(heard)))}`;
    bar.style.transform = `scaleX(${clip ? Math.min(1, heard / clip) : 0})`;

    hint.textContent = length === null ? "Lance un titre pour choisir où il commence." : "Clique dans la barre pour choisir où ça commence.";
    ruler.setAttribute("aria-disabled", String(length === null));
    ruler.setAttribute("aria-valuemax", String(Math.floor(length ?? 0)));
    ruler.setAttribute("aria-valuenow", String(Math.round(from)));
    ruler.setAttribute("aria-valuetext", clock(from));
    clipPart.hidden = head.hidden = length === null;
    if (length !== null) {
      clipPart.style.left = `${(from / length) * 100}%`;
      clipPart.style.width = `${(Math.min(pack.whole ? Infinity : pack.clip, length - from) / length) * 100}%`;
      head.style.left = `${((from + (dragged === null ? heard : 0)) / length) * 100}%`;
    }
    end.textContent = length === null ? "" : clock(length);
    if (document.activeElement !== start) start.value = clock(from);
    if (document.activeElement !== duration) duration.value = String(pack.clip);
    start.disabled = zero.disabled = !song;
    duration.disabled = pack.whole;
    whole.checked = pack.whole;
  }

  return {
    time, el, update,
    /** null = nothing is playing. */
    progress(now: Progress | null): void {
      progress = now;
      const song = options.song();
      if (song && now?.length) lengths.set(key(song), now.length);
      if (!now) error.textContent = "";
      redraw();
    },
  };
}
