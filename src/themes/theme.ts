import type { GridSize } from "../pack/types.ts";

export interface ThemeColors {
  /** Title, column letters and free cell. */
  main: string;
  /** Outlines and drawings. */
  deep: string;
  /** Touches in the drawings. */
  gold: string;
  ink: string;
}

/** To add one: write it in its own file and list it in index.ts. */
export interface Theme {
  id: string;
  label: string;
  /** CSS font family of the title. */
  font: string;
  colors: ThemeColors;
  words: Record<GridSize, string>;
  free: string;
  /** Drawing along the top of a card: SVG content in a 794 x 66 box. */
  decor(c: ThemeColors): string;
  /** Drawing in the free cell: SVG content in a 48 x 48 box. */
  icon(c: ThemeColors): string;
}

export const DECOR_WIDTH = 794;

/** A cord hanging in `n` swags of depth `d`, tied at height `y`. */
export function swags(n: number, y: number, d: number): string {
  const step = DECOR_WIDTH / n;
  return `M0 ${y}` + Array.from({ length: n }, (_, i) => `Q${step * (i + 0.5)} ${y + 2 * d} ${step * (i + 1)} ${y}`).join("");
}

/** Evenly spaced points along that cord. */
export function along(count: number, n: number, y: number, d: number): { x: number; y: number }[] {
  return Array.from({ length: count }, (_, i) => {
    const t = (i + 0.5) / count;
    const u = (t * n) % 1;
    return { x: Math.round(t * DECOR_WIDTH), y: Math.round(y + 4 * d * u * (1 - u)) };
  });
}

export function star(x: number, y: number, r: number, fill: string): string {
  const points = Array.from({ length: 10 }, (_, i) => {
    const angle = -Math.PI / 2 + (i * Math.PI) / 5;
    const q = i % 2 ? r * 0.42 : r;
    return `${(x + q * Math.cos(angle)).toFixed(1)} ${(y + q * Math.sin(angle)).toFixed(1)}`;
  });
  return `<path fill="${fill}" d="M${points.join("L")}Z"/>`;
}
