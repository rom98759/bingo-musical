import { DECOR_WIDTH, type Theme } from "./theme.ts";

const NOTES = [[90, 48], [170, 40], [250, 44], [420, 36], [500, 40], [640, 48], [720, 36]] as const;

export const neutre: Theme = {
  id: "neutre",
  label: "Neutre",
  font: "Hanken Grotesk",
  colors: { main: "#1d6b4a", deep: "#1d6b4a", gold: "#1f2a24", ink: "#1f2a24" },
  words: { 3: "SON", 4: "LOTO", 5: "BINGO" },
  free: "Case offerte",
  decor: c => [24, 32, 40, 48, 56].map(y => `<path d="M0 ${y}H${DECOR_WIDTH}" stroke="${c.main}" stroke-width="1.5"/>`).join("")
    + NOTES.map(([x, y], i) => `<ellipse cx="${x}" cy="${y}" rx="8" ry="6" transform="rotate(-20 ${x} ${y})" fill="${c.gold}"/>`
      + `<path d="M${x + 7} ${y - 2}v-28${i % 3 === 0 ? "q3 9 12 12" : ""}" fill="none" stroke="${c.gold}" stroke-width="2.5"/>`).join(""),
  icon: c => `<circle cx="24" cy="24" r="22" fill="${c.gold}"/><circle cx="24" cy="24" r="15" fill="none" stroke="#fff" stroke-opacity=".35"/>`
    + `<circle cx="24" cy="24" r="8" fill="${c.main}"/><circle cx="24" cy="24" r="2" fill="#fff"/>`,
};
