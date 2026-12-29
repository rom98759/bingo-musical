import { exportText, openText, type AppState } from "./state.ts";

/** The list as text for a script element. "<" is escaped: a title could otherwise close the element. */
export function toEmbedded(state: AppState): string {
  return exportText(state, false).replaceAll("<", "\\u003c");
}

export function fromEmbedded(text: string): AppState | null {
  const opened = openText(text);
  return opened.ok ? opened.state : null;
}
