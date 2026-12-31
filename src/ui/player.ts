import { completed, type PhoneCard } from "../app/phone.ts";
import { resolveTheme } from "../themes/index.ts";
import { longestWord } from "./card.ts";
import { fill, h, icon, svg } from "./dom.ts";
import { plural } from "./text.ts";

const STORE = "bingo-carte";

/** Kept for this tab only: a phone going to sleep or a reload must not lose the ticks. */
function readTicks(link: string, cells: number): Set<number> {
  try {
    const saved: unknown = JSON.parse(sessionStorage.getItem(STORE) ?? "null");
    const { card, ticks } = saved as { card?: unknown; ticks?: unknown };
    return new Set(card === link && Array.isArray(ticks) ? ticks.filter(t => Number.isInteger(t) && t >= 0 && t < cells) : []);
  } catch {
    return new Set();
  }
}

function writeTicks(link: string, ticks: ReadonlySet<number>): void {
  try {
    sessionStorage.setItem(STORE, JSON.stringify({ card: link, ticks: [...ticks] }));
  } catch {
    // Storage may be forbidden: the card still works
  }
}

/** The card on a player's phone. It knows nothing of the game: the host checks the number, as on paper. */
export function playerView(card: PhoneCard | "broken" | null, link: string): HTMLElement {
  if (!card || card === "broken") {
    return h("div", { class: "phone" }, h("h1", {}, "Carte illisible"),
      h("p", {}, "Le lien est incomplet ou abîmé. Scanne à nouveau le code, ou demande-le à l'animateur."));
  }
  const { grid, cells, number } = card;
  const style = resolveTheme(card.theme, card.custom, grid.size);
  const ticks = readTicks(link, cells.length);
  document.title = `Carte ${number} · ${card.title}`;

  const status = h("p", { class: "status", role: "status" });
  const clear = h("button", { onclick: () => {
    // Asked twice in place: a dialog would hide the card
    if (clear.dataset.sure) {
      ticks.clear();
      update();
    } else {
      clear.dataset.sure = "1";
      clear.textContent = "Appuie encore pour tout effacer";
    }
  } });
  const buttons = cells.map((title, i) => title === null
    ? h("div", { class: "free" }, svg(style.icon, "0 0 48 48"), style.free)
    : h("button", { style: `--w:${longestWord(title)}`, onclick: () => {
      if (!ticks.delete(i)) ticks.add(i);
      update();
    } }, h("span", {}, title), icon("check")));

  const update = () => {
    cells.forEach((title, i) => { if (title !== null) buttons[i]!.setAttribute("aria-pressed", String(ticks.has(i))); });
    const { lines, full } = completed(grid, ticks);
    status.classList.toggle("on", lines > 0);
    fill(status, full ? "Carte pleine !" : lines ? `${plural(lines, "ligne")} complète${lines > 1 ? "s" : ""} !` : "Touche les titres que tu entends.",
      lines > 0 && h("span", {}, `Crie BINGO et donne ton numéro : ${number}`));
    clear.hidden = !ticks.size;
    delete clear.dataset.sure;
    clear.textContent = "Effacer mes coches";
    writeTicks(link, ticks);
  };
  const el = h("div", { class: `phone theme-${style.id}` },
    h("div", { class: "head" }, h("h1", {}, card.title), h("b", {}, `Carte ${number}`)),
    h("div", { class: "cells", style: `--n:${grid.size}` }, ...[...style.word].map(letter => h("div", { class: "letter", "aria-hidden": "true" }, letter)), ...buttons),
    status, clear);
  el.style.setProperty("--main", style.colors.main);
  el.style.setProperty("--deep", style.colors.deep);
  el.style.setProperty("--ink", style.colors.ink);
  el.style.setProperty("--title-font", `"${style.font}"`);
  update();
  return el;
}
