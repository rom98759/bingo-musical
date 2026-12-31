import { fromEmbedded, toEmbedded } from "./app/share.ts";
import { emptyState, exportText, fileName, fromPack, openText, type AppState } from "./app/state.ts";
import { examples } from "./examples/index.ts";
import { LIMITS } from "./pack/pack.ts";
import { persist, restore, type App, type Screen, type ScreenId } from "./ui/app.ts";
import { mp3Library } from "./sources/mp3.ts";
import { cardsScreen } from "./ui/cards.ts";
import { confirmBox, download, fill, h, icon, pickFiles } from "./ui/dom.ts";
import { helpBox } from "./ui/help.ts";
import { listScreen } from "./ui/list.ts";
import { playScreen } from "./ui/play.ts";

const TABS: readonly (readonly [ScreenId, string])[] = [["liste", "Liste"], ["cartes", "Cartes"], ["partie", "Partie"]];

/** The host's three screens and what they share. */
export function startHost(root: HTMLElement): void {
  /** The page as it was received, before anything is drawn: shared copies are made from it. */
  const blank = document.documentElement.cloneNode(true) as HTMLElement;

  const restored = restore();
  const received = fromEmbedded(document.querySelector("#pack")?.textContent ?? "");
  let state: AppState | null = restored ?? received;
  /** Changes not written to a file yet: closing the tab would lose them. */
  let unsaved = restored !== null;
  let screen: ScreenId = TABS.find(([id]) => location.hash === `#${id}`)?.[0] ?? (received ? "partie" : "liste");

  const app: App = {
    get state() { return state; },
    set(next) {
      for (const s of Object.values(screens)) s.reset?.();
      state = next;
      unsaved = false;
      persist(state);
      render();
      void lookBeside();
    },
    change(edit) {
      if (!state) return;
      state = edit(state);
      unsaved = true;
      persist(state);
      render();
    },
    go(id) {
      if (id !== screen) screens[screen].leave?.();
      screen = id;
      history.replaceState(null, "", `#${id}`);
      render();
    },
    saveFile(withGame) {
      if (!state) return;
      download(fileName(state), exportText(state, withGame), "application/json");
      unsaved = false;
    },
    async openFile() {
      const [file] = await pickFiles({ accept: ".json,application/json" });
      if (!file) return;
      const opened = openText(await file.slice(0, 4 * LIMITS.file).text());
      if (!opened.ok) {
        fill(notice, h("b", {}, `« ${file.name} » ne peut pas être ouvert.`), h("ul", {}, ...opened.errors.map(e => h("li", {}, e))));
        notice.hidden = false;
        return;
      }
      if (await mayReplace()) app.set(opened.state);
    },
  };

  /** Whoever receives the page and the music in one folder has nothing to pick. */
  async function lookBeside(): Promise<void> {
    const song = state?.pack.songs.find(s => s.source === "mp3" && s.ref);
    if (!state || !song || (location.protocol !== "file:" && !received)) return;
    mp3Library.folder = null;
    if (await mp3Library.look(song.ref, ["", `${encodeURIComponent(state.pack.title)}/`])) render();
  }

  function shareFile(): void {
    if (!state) return;
    const page = blank.cloneNode(true) as HTMLElement;
    page.querySelector("#pack")!.textContent = toEmbedded(state);
    download(fileName(state).replace(/json$/, "html"), `<!doctype html>\n${page.outerHTML}`, "text/html");
  }

  const mayReplace = async () => !unsaved || !state?.pack.songs.length
    || confirmBox("Remplacer la liste actuelle ?", "Elle n'est pas enregistrée dans un fichier et sera perdue.", "Remplacer");
  const start = async (next: AppState, id: ScreenId) => {
    if (!await mayReplace()) return;
    app.set(next);
    app.go(id);
  };

  const screens: Record<ScreenId, Screen> = { liste: listScreen(app), cartes: cardsScreen(app), partie: playScreen(app) };

  const notice = h("div", { class: "notice", role: "alert", hidden: true });
  const packName = h("strong");
  const tabs = TABS.map(([id, label]) => [id, h("button", { onclick: () => app.go(id) }, label)] as const);

  const menu = h("details", { class: "menu" }, h("summary", {}, "Fichier"), h("div", { onclick: () => { menu.open = false; } },
    h("button", { onclick: () => app.saveFile(false) }, "Enregistrer la liste et les cartes"),
    h("button", { onclick: () => app.saveFile(true) }, "Enregistrer avec la partie en cours"),
    h("button", { onclick: shareFile }, "Créer la page à partager"),
    h("button", { onclick: () => void app.openFile() }, "Ouvrir un fichier"),
    h("button", { onclick: () => void start(emptyState(), "liste") }, "Nouvelle liste"),
    ...examples.map(e => h("button", { onclick: () => void start(fromPack(e), "partie") }, `Exemple : ${e.title}`))));
  addEventListener("click", e => { if (!menu.contains(e.target as Node)) menu.open = false; });

  const header = h("header", { class: "top-bar" }, packName, h("nav", { "aria-label": "Écrans" }, ...tabs.map(t => t[1])),
    h("div", { class: "row" }, menu, h("button", { class: "ter", onclick: helpBox }, icon("help"), "Aide")));

  /** The page is one file, so its offline copy is itself. Pointless when already opened from the disk. */
  const offline = location.protocol === "file:" ? null : h("button", { class: "ter", onclick: async () => {
    const page = await fetch(location.pathname).catch(() => null);
    if (page?.ok) download("bingo-musical.html", await page.text(), "text/html");
  } }, icon("save"), "Télécharger la version hors ligne");

  const welcome = h("main", { class: "welcome" },
    h("h1", {}, "Bingo musical"),
    h("p", {}, "Prépare une liste de chansons, imprime les cartes, joue les extraits et vérifie les gagnants. Gratuit, sans compte, et rien ne quitte ton ordinateur."),
    h("div", { class: "row wrap" },
      h("button", { class: "pri", onclick: () => void start(emptyState(), "liste") }, "Créer ma liste"),
      h("button", { onclick: () => void app.openFile() }, icon("open"), "Ouvrir un fichier"),
      ...examples.map(e => h("button", { onclick: () => void start(fromPack(e), "partie") }, icon("play"), `Essayer : ${e.title}`))),
    h("div", { class: "row wrap" }, h("button", { class: "ter", onclick: helpBox }, icon("help"), "Comment ça marche"), offline));

  function render(): void {
    header.hidden = !state;
    welcome.hidden = state !== null;
    document.title = state ? `${state.pack.title} · Bingo musical` : "Bingo musical";
    for (const [id, s] of Object.entries(screens)) s.el.hidden = !state || id !== screen;
    if (!state) return;
    notice.hidden = true;
    packName.textContent = state.pack.title;
    for (const [id, b] of tabs) {
      if (id === screen) b.setAttribute("aria-current", "page");
      else b.removeAttribute("aria-current");
    }
    screens[screen].update(state);
  }

  addEventListener("beforeunload", e => { if (unsaved && state?.pack.songs.length) e.preventDefault(); });
  addEventListener("hashchange", () => {
    const id = TABS.find(([t]) => location.hash === `#${t}`)?.[0];
    if (id && id !== screen) app.go(id);
  });

  root.append(header, notice, welcome, ...Object.values(screens).map(s => s.el));
  render();
  void lookBeside();
}
