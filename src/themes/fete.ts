import { along, swags, type Theme } from "./theme.ts";

export const fete: Theme = {
  id: "fete",
  label: "Fête",
  font: "Titan One",
  colors: { main: "#d6336c", deep: "#2b1d4e", gold: "#f29f05", ink: "#2b1d4e" },
  words: { 3: "BAL", 4: "FÊTE", 5: "DANSE" },
  free: "Cadeau",
  decor: c => `<path d="${swags(3, 4, 14)}" fill="none" stroke="${c.deep}" stroke-width="3"/>`
    + along(21, 3, 4, 14).map(({ x, y }, i) => `<path d="M${x - 15} ${y}h30l-15 32z" fill="${[c.main, c.gold, "#1a936f"][i % 3]}"/>`).join(""),
  icon: c => `<rect x="4" y="18" width="40" height="26" rx="3" fill="${c.main}"/><rect x="1" y="11" width="46" height="10" rx="3" fill="${c.deep}"/>`
    + `<path d="M24 11v33M24 11C14 11 12 1 18 2s6 9 6 9 0-8 6-9 4 9-6 9" fill="none" stroke="${c.gold}" stroke-width="4"/>`,
};
