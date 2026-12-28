import { parseLines, songFromFile, UNTITLED } from "../app/lines.ts";
import { addSongs, editPack, editSong, removeSong, type AppState } from "../app/state.ts";
import { cardsUsing } from "../engine/cards.ts";
import { LIMITS } from "../pack/pack.ts";
import type { Card, Song } from "../pack/types.ts";
import { matchInput, sourceOf } from "../sources/index.ts";
import { mp3Library } from "../sources/mp3.ts";
import type { App, Screen } from "./app.ts";
import { confirmBox, fill, h, icon, pickFiles } from "./dom.ts";
import { createMedia } from "./media.ts";
import { clock, parseClock, plural } from "./text.ts";

const musicText = (s: Song) => (s.source === "youtube" && s.ref ? `https://youtu.be/${s.ref}` : s.ref);

export function listScreen(app: App): Screen {
  let selected: string | null = null;
  /** Cards for which the user accepted that printed titles no longer match. */
  let warned: Card[] | null = null;

  const message = h("p", { class: "message", role: "status" });
  const say = (text: string) => { message.textContent = text; };
  const bar = h("i");
  const media = createMedia({
    progress: share => { bar.style.transform = `scaleX(${share})`; },
    start: () => say(""),
    error: (_song, text) => say(text),
  });

  const title = h("input", { id: "pack-title", maxLength: LIMITS.text, onchange: () => app.change(s => editPack(s, { title: title.value.trim() || "Mon bingo musical" })) });
  const need = h("p", { class: "t2" });
  const rows = h("ol", { class: "songs" });

  const field = (id: string, label: string, props: Record<string, unknown>) => {
    const input = h("input", { id, ...props });
    const error = h("small", { class: "error", role: "alert" });
    return { input, error, el: h("div", { class: "field" }, h("label", { htmlFor: id }, label), input, error) };
  };
  const current = () => app.state?.pack.songs.find(s => s.id === selected) ?? null;
  const patch = (change: Partial<Song>) => app.change(s => (selected ? editSong(s, selected, change) : s));

  const name = field("song-title", "Titre", { maxLength: LIMITS.text, onchange: async () => {
    const song = current();
    const cards = app.state?.pack.cards ?? [];
    const value = name.input.value.trim();
    if (!song || value === song.title) return;
    const used = cardsUsing(cards, song.id).length;
    if (value && used && warned !== cards) {
      const ok = await confirmBox("Changer ce titre ?", `Il est sur ${plural(used, "carte")}. Si elles sont déjà imprimées, elles montreront encore l'ancien titre.`, "Changer le titre");
      if (ok) warned = cards;
      else { name.input.value = song.title; return; }
    }
    if (value) patch({ title: value });
    else name.input.value = song.title;
  } });
  const artist = field("song-artist", "Artiste", { maxLength: LIMITS.text, onchange: () => patch({ artist: artist.input.value.trim() }) });
  const music = field("song-music", "Lien YouTube ou nom du fichier MP3", { maxLength: LIMITS.ref, onchange: () => {
    const value = music.input.value.trim();
    const found = matchInput(value);
    music.error.textContent = value && !found ? "Colle un lien YouTube, ou écris le nom d'un fichier (exemple : chanson.mp3)." : "";
    if (!value) patch({ ref: "" });
    else if (found) patch({ source: found.source, ref: found.ref, ...(found.start ? { start: found.start } : {}) });
  } });
  const start = field("song-start", "Début de l'extrait", { inputMode: "numeric", placeholder: "0:30", onchange: () => {
    const value = parseClock(start.input.value);
    const ok = value !== null && value <= LIMITS.start;
    start.error.textContent = ok ? "" : "Écris le temps comme 1:05, ou un nombre de secondes.";
    if (ok) patch({ start: value });
  } });

  const nudge = (by: number) => {
    const song = current();
    if (!song) return;
    patch({ start: Math.max(0, song.start + by) });
    listen();
  };
  const listen = () => {
    const song = current();
    if (!song || !app.state) return;
    say("");
    bar.style.transform = "scaleX(0)";
    media.clip.play(song, app.state.pack.clip);
    media.show(song);
  };
  const remove = async () => {
    const song = current();
    if (!song || !app.state) return;
    const used = cardsUsing(app.state.pack.cards, song.id).length;
    if (used && !await confirmBox("Supprimer ce titre ?", `Il est sur ${plural(used, "carte")} : toutes les cartes seront effacées, il faudra les refaire et les réimprimer.`, "Supprimer le titre")) return;
    media.clip.stop();
    selected = null;
    app.change(s => removeSong(s, song.id));
  };

  const empty = h("p", { class: "t2 empty" }, "Choisis un titre dans la liste pour l'écouter ou le modifier.");
  const form = h("div", { class: "detail" },
    media.el, h("div", { class: "bar" }, bar),
    h("div", { class: "row" },
      h("button", { class: "grow", onclick: listen }, icon("play"), "Écouter l'extrait"),
      h("button", { onclick: () => media.clip.stop() }, icon("stop"), "Arrêter")),
    name.el, artist.el, music.el,
    h("div", { class: "row bottom" }, start.el,
      h("button", { onclick: () => nudge(-1) }, "− 1 s"), h("button", { onclick: () => nudge(1) }, "+ 1 s")),
    h("button", { class: "ter danger-text", onclick: remove }, icon("cross"), "Supprimer ce titre"));

  const add = (count: number, change: (s: AppState) => AppState) => {
    const before = app.state?.pack.songs.length ?? 0;
    app.change(change);
    const added = (app.state?.pack.songs.length ?? 0) - before;
    say(added < count ? `${plural(added, "titre")} sur ${count} : une liste contient ${LIMITS.songs} titres au plus.` : `${plural(added, "titre")} en plus.`);
  };
  const paste = () => {
    const area = h("textarea", { id: "paste", rows: 10, placeholder: "Thriller - Michael Jackson https://youtu.be/…\nLa Bamba - Ritchie Valens" });
    const box = h("dialog", { class: "box wide", onclose: () => {
      const drafts = box.returnValue === "yes" ? parseLines(area.value) : [];
      box.remove();
      if (drafts.length) add(drafts.length, s => addSongs(s, drafts));
    } }, h("form", { method: "dialog" },
      h("h2", {}, "Ajouter des titres"),
      h("label", { htmlFor: "paste" }, "Un titre par ligne : Titre - Artiste, puis le lien YouTube si tu l'as. Un copier-coller depuis un tableur marche aussi."),
      area,
      h("div", { class: "row end" }, h("button", { value: "no" }, "Annuler"), h("button", { class: "pri", value: "yes" }, "Ajouter à la liste"))));
    document.body.append(box);
    box.showModal();
  };
  const folder = async () => {
    const files = await pickFiles({ folder: true });
    if (!files.length) return;
    const count = mp3Library.add(files);
    if (!count) return say("Aucun fichier audio dans ce dossier.");
    const known = new Set(app.state?.pack.songs.filter(s => s.source === "mp3").map(s => mp3Library.find(s.ref)));
    // Browsers hand over a folder in no particular order
    const fresh = files.filter(f => mp3Library.find(f.name) === f && !known.has(f))
      .sort((a, b) => a.name.localeCompare(b.name, "fr", { numeric: true }));
    refresh();
    if (fresh.length && await confirmBox(`Ajouter ${plural(fresh.length, "titre")} ?`, "Ces fichiers ne sont pas encore dans ta liste. Le titre et l'artiste viennent du nom de chaque fichier.", "Ajouter à la liste", false)) {
      add(fresh.length, s => addSongs(s, fresh.map(f => songFromFile(f.name))));
    } else say(`${plural(count, "fichier")} audio prêt${count > 1 ? "s" : ""}.`);
  };

  const el = h("main", { class: "screen list-screen" },
    h("section", {},
      h("div", { class: "field" }, h("label", { htmlFor: "pack-title" }, "Nom du bingo, imprimé sur les cartes"), title),
      h("div", { class: "row wrap" },
        h("button", { class: "pri", onclick: paste }, "Ajouter des titres"),
        h("button", { onclick: folder }, icon("open"), "Choisir un dossier MP3")),
      need, message, rows),
    h("section", { class: "side" }, empty, form));

  const screen: Screen = {
    el,
    leave: () => media.clip.stop(),
    reset() {
      media.clip.stop();
      media.show(null);
      selected = null;
      say("");
    },
    update({ pack }) {
      if (!pack.songs.some(s => s.id === selected)) selected = null;
      if (document.activeElement !== title) title.value = pack.title;
      const wanted = pack.grid.size ** 2 - (pack.grid.free ? 1 : 0);
      const missing = wanted - pack.songs.length;
      need.textContent = missing > 0
        ? `${plural(pack.songs.length, "titre")}. Il en faut encore ${missing} pour une grille ${pack.grid.size}×${pack.grid.size}.`
        : `${plural(pack.songs.length, "titre")}, assez pour une grille ${pack.grid.size}×${pack.grid.size}.`;
      // Only rows that differ are rebuilt: leaving a field redraws the list in the middle of a click
      while (rows.children.length > pack.songs.length) rows.lastElementChild!.remove();
      pack.songs.forEach((s, i) => {
        if (!rows.children[i]) rows.append(h("li", {}, h("button", { onclick: () => choose(i) })));
        const b = rows.children[i]!.firstElementChild as HTMLButtonElement;
        b.setAttribute("aria-pressed", String(s.id === selected));
        const problem = !s.ref ? "sans musique" : sourceOf(s.source)?.missing?.(s.ref) ? "fichier à choisir" : "";
        const content = JSON.stringify([s.title, s.artist, problem || clock(s.start)]);
        if (b.dataset.content === content) return;
        b.dataset.content = content;
        fill(b, h("b", {}, i + 1),
          h("span", { class: s.title === UNTITLED ? "todo" : "" }, s.title, h("small", {}, s.artist)),
          problem ? h("em", {}, icon("warn"), problem) : h("time", {}, clock(s.start)));
      });
      const song = pack.songs.find(s => s.id === selected);
      form.hidden = !song;
      empty.hidden = Boolean(song);
      if (!song) return;
      for (const [f, value] of [[name, song.title], [artist, song.artist], [music, musicText(song)], [start, clock(song.start)]] as const) {
        if (document.activeElement !== f.input) { f.input.value = value; f.error.textContent = ""; }
      }
    },
  };
  function choose(i: number): void {
    const song = app.state?.pack.songs[i];
    if (!song) return;
    selected = song.id;
    say("");
    media.clip.stop();
    media.show(song);
    refresh();
  }
  /** Redraws without touching the list, for what only concerns this screen. */
  function refresh(): void {
    if (app.state) screen.update(app.state);
  }
  return screen;
}
