import type { Card, Pack } from "../pack/types.ts";
import type { CardStyle } from "../themes/index.ts";
import { DECOR_WIDTH } from "../themes/theme.ts";
import { h, svg } from "./dom.ts";

/** Long titles get smaller letters so that they stay inside their cell. */
export const lengthClass = (title: string): string => (title.length > 55 ? "longer" : title.length > 27 ? "long" : "");

export const longestWord = (title: string): number => Math.max(1, ...title.split(/[\s-]+/).map(w => w.length));

/** One card as printed. Sizes follow the CSS variable --u, one millimetre on a full page. */
export function cardSheet(pack: Pack, card: Card, index: number, style: CardStyle, titles: ReadonlyMap<string, string>): HTMLElement {
  const { size } = pack.grid;
  const el = h("article", { class: `sheet theme-${style.id}` },
    svg(style.decor, `0 0 ${DECOR_WIDTH} 66`, { class: "decor" }),
    h("div", { class: "head" }, h("h3", {}, pack.title), h("b", {}, `Carte ${index + 1}`)),
    h("p", { class: "how" }, "Coche les titres que tu entends. Ta ligne est complète ? Crie BINGO !"),
    h("div", { class: "player" }, "Joueur", h("i")),
    h("div", { class: "cells", style: `--n:${size}` },
      ...[...style.word].map(letter => h("div", { class: "letter" }, letter)),
      ...card.map(id => {
        if (id === null) return h("div", { class: "cell free" }, svg(style.icon, "0 0 48 48"), style.free);
        const title = titles.get(id) ?? "";
        return h("div", { class: `cell ${lengthClass(title)}`, style: `--w:${longestWord(title)}` }, title);
      })));
  el.style.setProperty("--main", style.colors.main);
  el.style.setProperty("--deep", style.colors.deep);
  el.style.setProperty("--ink", style.colors.ink);
  el.style.setProperty("--title-font", `"${style.font}"`);
  return el;
}
