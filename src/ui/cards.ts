import { editPack, makeCards, setGrid, type AppState } from "../app/state.ts";
import { cardProblem } from "../engine/cards.ts";
import { simulate } from "../engine/simulate.ts";
import { LIMITS, SIZES } from "../pack/pack.ts";
import type { Card, Grid } from "../pack/types.ts";
import { resolveTheme, themes } from "../themes/index.ts";
import type { App, Screen } from "./app.ts";
import { cardSheet } from "./card.ts";
import { confirmBox, fill, h, icon } from "./dom.ts";
import { printCards, type PerPage } from "./print.ts";
import { printCodes, showCodes } from "./qr.ts";
import { nth, plural } from "./text.ts";

const PREVIEW = 6;

export function cardsScreen(app: App): Screen {
  let count = 10;
  /** Cards of the open list the field already follows. */
  let known = 0;
  let perPage: PerPage = 1;
  let hostSheet = true;
  let shown = PREVIEW;
  let forecastFor: Card[] | null = null;

  const segment = <T extends string | number>(label: string, items: readonly (readonly [T, string])[], pick: (v: T) => void) => {
    const buttons = items.map(([value, text]) => [value, h("button", { type: "button", onclick: () => pick(value) }, text)] as const);
    return {
      el: h("div", { class: "field", role: "group", "aria-label": label }, h("span", { class: "label" }, label), h("div", { class: "seg" }, ...buttons.map(b => b[1]))),
      set: (now: T) => { for (const [v, b] of buttons) b.setAttribute("aria-pressed", String(v === now)); },
    };
  };

  /** Changing the grid throws the cards away: ask when there are some. */
  const changeGrid = async (grid: Partial<Grid>) => {
    if (!app.state) return;
    const next = { ...app.state.pack.grid, ...grid };
    if (setGrid(app.state, next) === app.state) return;
    if (app.state.pack.cards.length && !await confirmBox("Changer la grille ?", `Les ${app.state.pack.cards.length} cartes actuelles seront effacées. Celles déjà imprimées ou envoyées ne marcheront plus avec cette partie.`, "Changer la grille")) {
      update(app.state);
      return;
    }
    app.change(s => setGrid(s, next));
  };
  const create = async () => {
    if (!app.state) return;
    const { cards } = app.state.pack;
    if (cards.length && !await confirmBox("Refaire les cartes ?", `Les ${cards.length} cartes actuelles seront remplacées et la partie repart à zéro. Celles déjà imprimées ou envoyées ne marcheront plus.`, "Refaire les cartes")) return;
    shown = PREVIEW;
    app.change(s => makeCards(s, count));
  };

  const size = segment("Grille", SIZES.map(s => [s, `${s}×${s}`] as const), s => void changeGrid({ size: s, free: s % 2 === 1 }));
  const free = h("input", { type: "checkbox", id: "free", onchange: () => void changeGrid({ free: free.checked }) });
  const number = h("input", { id: "count", type: "number", min: "1", max: String(LIMITS.cards), value: String(count), oninput: () => { count = Number(number.value); if (app.state) update(app.state); } });
  const problem = h("small", { class: "error", role: "alert" });
  const make = h("button", { class: "pri", onclick: create });
  const theme = segment("Thème", themes.map(t => [t.id, t.label] as const), id => app.change(s => editPack(s, { theme: id })));

  const custom = (key: "word" | "free", value: string) => app.change(s => editPack(s, { custom: { ...s.pack.custom, [key]: value } }));
  const word = h("input", { id: "word", maxLength: 5, oninput: () => custom("word", word.value) });
  const wordHelp = h("small", { class: "t2" });
  const freeText = h("input", { id: "free-text", maxLength: LIMITS.name, oninput: () => custom("free", freeText.value) });
  const color = h("input", { id: "color", type: "color", oninput: () => app.change(s => editPack(s, { custom: { ...s.pack.custom, color: color.value } })) });
  const resetColor = h("button", { class: "ter", onclick: () => app.change(s => editPack(s, { custom: { ...s.pack.custom, color: "" } })) }, "Couleur du thème");

  const pages = segment("Cartes par page", [[1, "1"], [2, "2"], [4, "4"]] as const, n => { perPage = n as PerPage; pages.set(perPage); });
  const withHost = h("input", { type: "checkbox", id: "host", checked: hostSheet, onchange: () => { hostSheet = withHost.checked; } });
  const printButton = h("button", { onclick: () => app.state && printCards(app.state.pack, perPage, hostSheet) }, icon("print"), "Imprimer");
  const printing = h("div", { class: "group" }, pages.el, h("label", { class: "check" }, withHost, "Ajouter la feuille de l'animateur"), printButton);
  const phones = h("div", { class: "group" }, h("div", { class: "field" }, h("span", { class: "label" }, "Cartes sur téléphone"),
    h("small", { class: "t2" }, "Un code par carte, à scanner. Les téléphones ont besoin d'Internet pour l'ouvrir. Papier et téléphone peuvent jouer ensemble.")),
    h("button", { onclick: () => app.state && showCodes(app.state.pack) }, icon("phone"), "Montrer les codes"),
    h("button", { onclick: () => app.state && void printCodes(app.state.pack) }, icon("print"), "Imprimer les codes"));

  const forecast = h("p", { class: "forecast" });
  const preview = h("div", { class: "preview" });
  const more = h("button", { onclick: () => { shown = Infinity; if (app.state) update(app.state); } });

  const update = ({ pack }: AppState) => {
    const style = resolveTheme(pack.theme, pack.custom, pack.grid.size);
    size.set(pack.grid.size);
    free.checked = pack.grid.free;
    free.disabled = pack.grid.size % 2 === 0;
    if (pack.cards.length !== known) {
      known = pack.cards.length;
      if (known) number.value = String(count = known);
    }
    const why = cardProblem(pack.songs.length, { ...pack.grid, count });
    problem.textContent = why ?? "";
    make.disabled = why !== null;
    make.textContent = pack.cards.length ? "Refaire les cartes" : "Créer les cartes";
    theme.set(style.id);
    if (document.activeElement !== word) word.value = pack.custom.word;
    word.placeholder = resolveTheme(pack.theme, { word: "", free: "", color: "" }, pack.grid.size).word;
    const letters = [...pack.custom.word.trim()].length;
    wordHelp.textContent = letters && letters !== pack.grid.size ? `Il faut ${pack.grid.size} lettres : le mot du thème est utilisé.` : `${pack.grid.size} lettres, une par colonne.`;
    if (document.activeElement !== freeText) freeText.value = pack.custom.free;
    freeText.placeholder = resolveTheme(pack.theme, { word: "", free: "", color: "" }, pack.grid.size).free;
    freeText.disabled = !pack.grid.free;
    color.value = style.colors.main;
    resetColor.hidden = !pack.custom.color;
    pages.set(perPage);
    phones.hidden = printing.hidden = !pack.cards.length;

    const titles = new Map(pack.songs.map(s => [s.id, s.title]));
    fill(preview, ...(pack.cards.length
      ? pack.cards.slice(0, shown).map((card, i) => cardSheet(pack, card, i, style, titles))
      : [h("p", { class: "t2 empty" }, pack.songs.length ? "Pas encore de cartes. Règle la grille à gauche, puis crée-les." : "Commence par remplir ta liste de titres.")]));
    more.hidden = pack.cards.length <= shown;
    more.textContent = `Voir les ${pack.cards.length} cartes`;

    forecast.hidden = !pack.cards.length;
    if (forecastFor !== pack.cards && pack.cards.length) {
      forecastFor = pack.cards;
      const ids = pack.songs.map(s => s.id);
      // Hundreds of cards make each game slower to play out: fewer games keep the page quick
      const runs = pack.cards.length > 100 ? 60 : 200;
      const line = simulate(pack.cards, ids, { kind: "any", count: 1 }, runs);
      const full = simulate(pack.cards, ids, { kind: "full", count: 1 }, runs);
      forecast.textContent = `Si tout le monde joue, la première ligne tombe vers le ${nth(line.median)} titre et la première carte pleine vers le ${nth(full.median)}. `
        + `Risque que ${plural(2, "joueur")} gagnent en même temps : ${Math.round(line.tie * 100)} % sur une ligne, ${Math.round(full.tie * 100)} % sur une carte pleine.`;
    }
  };

  const el = h("main", { class: "screen cards-screen" },
    h("section", { class: "settings" },
      h("div", { class: "group" }, size.el,
        h("label", { class: "check" }, free, "Offrir la case du centre"),
        h("div", { class: "field" }, h("label", { htmlFor: "count" }, "Nombre de cartes"), number, problem), make),
      printing, phones,
      h("div", { class: "group" }, theme.el,
        h("div", { class: "field" }, h("label", { htmlFor: "word" }, "Mot au-dessus des colonnes"), word, wordHelp),
        h("div", { class: "field" }, h("label", { htmlFor: "free-text" }, "Texte de la case offerte"), freeText),
        h("div", { class: "field" }, h("label", { htmlFor: "color" }, "Couleur"), h("div", { class: "row" }, color, resetColor)))),
    h("section", {}, forecast, preview, more));

  return { el, update };
}
