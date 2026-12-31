import { encode } from "uqr";
import { cardLink, pageAddress, phoneCard } from "../app/phone.ts";
import type { Pack } from "../pack/types.ts";
import { fill, h, icon, svg } from "./dom.ts";
import { printPages } from "./print.ts";

const PER_PAGE = 12;

const linkOf = (pack: Pack, index: number) => cardLink(phoneCard(pack, index), pageAddress(new URL(location.href)));

function qrCode(text: string): SVGSVGElement {
  // Without the white margin of 4 squares, phones may miss the code
  const { data, size } = encode(text, { ecc: "L", border: 4 });
  const path = data.map((row, y) => row.map((dark, x) => (dark ? `M${x} ${y}h1v1h-1z` : "")).join("")).join("");
  return svg(`<path fill="#fff" d="M0 0h${size}v${size}H0z"/><path fill="#000" d="${path}"/>`, `0 0 ${size} ${size}`, { class: "qr", "shape-rendering": "crispEdges" });
}

/** One code at a time, for players who scan the host's screen in turn. */
export function showCodes(pack: Pack): void {
  let index = 0;
  let link = "";
  const title = h("h2", { "aria-live": "polite" });
  const place = h("div", { class: "code" });
  const before = h("button", { type: "button", onclick: () => void show(index - 1) }, "Précédente");
  const after = h("button", { type: "button", class: "pri", onclick: () => void show(index + 1) }, "Carte suivante");
  const copy = h("button", { type: "button", class: "ter", onclick: async () => {
    const done = await navigator.clipboard.writeText(link).then(() => true, () => false);
    copy.textContent = done ? "Lien copié" : "Copie impossible";
  } });
  const show = async (i: number) => {
    index = i;
    link = await linkOf(pack, i);
    // Two quick clicks: only the last one is drawn
    if (index !== i) return;
    title.textContent = `Carte ${i + 1} sur ${pack.cards.length}`;
    fill(place, qrCode(link));
    fill(copy, "Copier le lien");
    before.disabled = i === 0;
    after.disabled = i === pack.cards.length - 1;
  };
  const box = h("dialog", { class: "box codes", onclose: () => box.remove() }, h("form", { method: "dialog" },
    title, place,
    h("p", {}, "Le joueur scanne ce code avec l'appareil photo de son téléphone : sa carte s'ouvre, sans rien installer. Passe ensuite à la carte suivante."),
    h("div", { class: "row end" }, before, after),
    h("div", { class: "row between" }, copy, h("button", { class: "ter" }, icon("cross"), "Fermer"))));
  void show(0);
  document.body.append(box);
  box.showModal();
}

export async function printCodes(pack: Pack): Promise<void> {
  const links = await Promise.all(pack.cards.map((_, i) => linkOf(pack, i)));
  const slips = links.map((link, i) => h("div", { class: "slip" }, qrCode(link), h("b", {}, `Carte ${i + 1}`), h("small", {}, "Scanne avec ton appareil photo")));
  const pages = [];
  for (let i = 0; i < slips.length; i += PER_PAGE) pages.push(h("section", { class: "page slips" }, ...slips.slice(i, i + PER_PAGE)));
  printPages(pages);
}
