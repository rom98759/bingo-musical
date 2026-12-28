import { along, star, swags, type Theme } from "./theme.ts";

export const noel: Theme = {
  id: "noel",
  label: "Noël",
  font: "Yeseva One",
  colors: { main: "#b3261e", deep: "#14452f", gold: "#d9a032", ink: "#1d3a2c" },
  words: { 3: "GUI", 4: "NOËL", 5: "SAPIN" },
  free: "Joyeux Noël",
  decor: c => `<path d="${swags(4, 6, 18)}" fill="none" stroke="${c.deep}" stroke-width="3"/>`
    + along(19, 4, 6, 18).map(({ x, y }, i) => (i % 3 === 1
      ? star(x, y + 15, 13, c.gold)
      : `<path d="M${x} ${y}v7" stroke="${c.deep}" stroke-width="3"/><circle cx="${x}" cy="${y + 16}" r="10" fill="${i % 3 ? c.deep : c.main}"/>`)).join(""),
  icon: c => star(24, 24, 22, c.gold),
};
