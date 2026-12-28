import type { Custom, GridSize } from "../pack/types.ts";
import { fete } from "./fete.ts";
import { neutre } from "./neutre.ts";
import { noel } from "./noel.ts";
import type { Theme, ThemeColors } from "./theme.ts";

export const themes: readonly Theme[] = [neutre, noel, fete];

export interface CardStyle {
  id: string;
  font: string;
  colors: ThemeColors;
  word: string;
  free: string;
  decor: string;
  icon: string;
}

/** What to draw: the theme with the user's own word, text and colour on top. */
export function resolveTheme(id: string, custom: Custom, size: GridSize): CardStyle {
  const theme = themes.find(t => t.id === id) ?? neutre;
  const colors = custom.color ? { ...theme.colors, main: custom.color } : theme.colors;
  const word = custom.word.trim().toUpperCase();
  return {
    id: theme.id,
    font: theme.font,
    colors,
    word: [...word].length === size ? word : theme.words[size],
    free: custom.free.trim() || theme.free,
    decor: theme.decor(colors),
    icon: theme.icon(colors),
  };
}
