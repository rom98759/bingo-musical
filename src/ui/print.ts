import type { Pack } from "../pack/types.ts";
import { resolveTheme } from "../themes/index.ts";
import { cardSheet } from "./card.ts";
import { h } from "./dom.ts";
import { clock } from "./text.ts";

export type PerPage = 1 | 2 | 4;

function hostSheet(pack: Pack): HTMLElement {
  return h("section", { class: "host-sheet" },
    h("h2", {}, pack.title),
    h("p", {}, `Feuille de l'animateur : ${pack.songs.length} titres, ${pack.cards.length} cartes. Coche les titres joués, le numéro est celui de la liste.`),
    h("ol", {}, ...pack.songs.map((s, i) => h("li", {},
      h("i"), h("b", {}, i + 1), h("span", {}, s.title, s.artist ? h("small", {}, ` ${s.artist}`) : null), h("time", {}, clock(s.start))))));
}

export function printCards(pack: Pack, perPage: PerPage, withHostSheet: boolean): void {
  const style = resolveTheme(pack.theme, pack.custom, pack.grid.size);
  const titles = new Map(pack.songs.map(s => [s.id, s.title]));
  const sheets = pack.cards.map((card, i) => cardSheet(pack, card, i, style, titles));
  const pages: HTMLElement[] = withHostSheet ? [hostSheet(pack)] : [];
  for (let i = 0; i < sheets.length; i += perPage) {
    pages.push(h("section", { class: `page per-${perPage}` }, ...sheets.slice(i, i + perPage)));
  }
  printPages(pages);
}

/** Fills the printed area, opens the print window, then empties it. */
export function printPages(pages: readonly HTMLElement[]): void {
  const area = h("div", { id: "print" }, ...pages);
  document.body.append(area);
  addEventListener("afterprint", () => area.remove(), { once: true });
  // Without this the first print can come out in a fallback font
  void document.fonts.ready.then(() => print());
}
