import type { Player, Source } from "./source.ts";

const HOSTS = new Set(["youtube.com", "www.youtube.com", "m.youtube.com", "music.youtube.com", "www.youtube-nocookie.com"]);

function seconds(time: string | null): number {
  if (!time) return 0;
  const [, h, m, s] = /^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s?)?$/.exec(time) ?? [];
  return Number(h ?? 0) * 3600 + Number(m ?? 0) * 60 + Number(s ?? 0);
}

function match(input: string): { ref: string; start: number } | null {
  const text = input.trim();
  let url: URL;
  try {
    url = new URL(/^https?:\/\//.test(text) ? text : `https://${text}`);
  } catch {
    return null;
  }
  const [, first, second] = url.pathname.split("/");
  const id = url.hostname === "youtu.be" ? first
    : !HOSTS.has(url.hostname) ? undefined
    : first === "watch" ? url.searchParams.get("v")
    : first === "shorts" || first === "embed" || first === "live" ? second : undefined;
  if (!id || !/^[\w-]{11}$/.test(id)) return null;
  return { ref: id, start: seconds(url.searchParams.get("t") ?? url.searchParams.get("start")) };
}

export function youtubeError(code: number): string {
  if (code === 100) return "Vidéo supprimée ou privée : choisis un autre lien.";
  if (code === 101 || code === 150) return "Cette vidéo n'existe plus ou est interdite hors de YouTube : choisis un autre lien.";
  return `YouTube refuse de lire cette vidéo (erreur ${code}).`;
}

interface YTPlayer {
  loadVideoById(video: { videoId: string; startSeconds: number }): void;
  seekTo(seconds: number, allowSeekAhead: boolean): void;
  playVideo(): void;
  pauseVideo(): void;
  setVolume(volume: number): void;
  getPlayerState(): number;
  getCurrentTime(): number;
  getDuration(): number;
  getVideoData(): { video_id?: string };
}
interface YTApi {
  Player: new (host: HTMLElement, options: object) => YTPlayer;
}
declare global {
  interface Window {
    YT?: YTApi;
    onYouTubeIframeAPIReady?: () => void;
  }
}

let api: Promise<YTApi> | null = null;
/** Loaded on the first YouTube song only: a list without any never contacts Google. */
function loadApi(): Promise<YTApi> {
  return api ??= new Promise((resolve, reject) => {
    window.onYouTubeIframeAPIReady = () => resolve(window.YT!);
    const script = document.createElement("script");
    script.src = "https://www.youtube.com/iframe_api";
    script.onerror = () => {
      api = null;
      reject(new Error("YouTube est injoignable : vérifie la connexion ou le bloqueur de publicités."));
    };
    document.head.append(script);
  });
}

export const youtube: Source = {
  id: "youtube",
  label: "YouTube",
  match,
  unavailable: ({ protocol, hostname, online }) =>
    protocol === "file:" ? "YouTube refuse les pages ouvertes par double-clic : utilise le site, ou des fichiers MP3."
    // Every video answers error 150 there
    : hostname === "127.0.0.1" ? "YouTube refuse cette adresse : remplace 127.0.0.1 par localhost."
    : !online ? "YouTube a besoin d'Internet."
    : null,
  createPlayer(host, events): Player {
    let player: YTPlayer | null = null;
    let asked: { videoId: string; startSeconds: number } | null = null;
    let volume = 1;
    /** Until the video gets there, its clock still tells the time before the jump. */
    let jumping = false;
    let creating = false;

    const create = () => {
      creating = true;
      loadApi().then(YT => {
        const place = document.createElement("div");
        host.replaceChildren(place);
        const created = new YT.Player(place, {
          host: "https://www.youtube-nocookie.com",
          width: "100%",
          height: "100%",
          playerVars: { playsinline: 1, rel: 0 },
          events: {
            onReady: () => {
              player = created;
              player.setVolume(volume * 100);
              if (asked) player.loadVideoById(asked);
            },
            onError: (e: { data: number }) => events.error(youtubeError(e.data)),
            onStateChange: (e: { data: number }) => {
              if (e.data === 0 && asked) events.ended();
            },
          },
        });
      }).catch((e: Error) => {
        creating = false;
        events.error(e.message);
      });
    };

    return {
      play(ref, start) {
        asked = { videoId: ref, startSeconds: start };
        jumping = false;
        // 1 playing, 2 paused, 3 buffering: already loaded, and loading again takes seconds
        if (player && player.getVideoData().video_id === ref && [1, 2, 3].includes(player.getPlayerState()) && player.getCurrentTime() > 0) {
          jumping = true;
          player.seekTo(start, true);
          player.playVideo();
          // Some jumps never finish loading: start over from scratch
          const wanted = asked;
          setTimeout(() => { if (jumping && asked === wanted) player?.loadVideoById(wanted); }, 3000);
        } else if (player) player.loadVideoById(asked);
        else if (!creating) create();
      },
      stop() {
        asked = null;
        player?.pauseVideo();
      },
      pause: () => player?.pauseVideo(),
      resume: () => player?.playVideo(),
      setVolume(v) {
        volume = v;
        player?.setVolume(Math.round(v * 100));
      },
      // State 1 = playing. The id differs while an ad or the previous video is on.
      position() {
        if (!player || !asked || player.getPlayerState() !== 1 || player.getVideoData().video_id !== asked.videoId) return null;
        const now = player.getCurrentTime();
        if (jumping && Math.abs(now - asked.startSeconds) > 5) return null;
        jumping = false;
        return now;
      },
      length: () => player?.getDuration() || null,
    };
  },
};
