import { AUDIO, audioPlayer } from "./audio.ts";
import type { Source } from "./source.ts";

function match(input: string): { ref: string; start: number } | null {
  const ref = input.trim();
  let url: URL;
  try {
    url = new URL(ref);
  } catch {
    return null;
  }
  // The hosted site may not load anything over plain http
  return url.protocol === "https:" && !url.username && !url.password && AUDIO.test(url.pathname) ? { ref, start: 0 } : null;
}

/** A sound file on the web, on one's own site for instance. */
export const link: Source = {
  id: "link",
  label: "Lien audio",
  match,
  unavailable: ({ online }) => (online ? null : "Ce titre est sur Internet : vérifie la connexion."),
  missing: ref => (match(ref) ? null : "Ce lien audio n'est pas valable."),
  createPlayer: (_host, events) => audioPlayer(events, {
    open: ref => (match(ref) ? ref : null),
    failed: () => "Ce lien ne donne pas de son : il est mort, ou le site interdit de l'utiliser ailleurs.",
  }),
};
