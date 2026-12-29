import { type AppState } from "../app/state.ts";
import { checkCard, claimLines, overview, unclaim, type CardCheck } from "../engine/check.ts";
import { markPlayed, nextSong, restart, toggleOut, unmark } from "../engine/game.ts";
import { CHOICES, sameGoal, toggleGoal } from "../engine/goals.ts";
import { LIMITS } from "../pack/pack.ts";
import type { GameState, Goal, GridSize } from "../pack/types.ts";
import { mp3Library } from "../sources/mp3.ts";
import type { App, Screen } from "./app.ts";
import { lengthClass } from "./card.ts";
import { clipSeconds, createClipPanel } from "./clip.ts";
import { confirmBox, fill, h, icon, pickFiles, svg } from "./dom.ts";
import { createMedia } from "./media.ts";
import { clipTimes, songProblem, syncRows } from "./songs.ts";
import { capital, claimName, goalName, joined, lineName, nth, plural } from "./text.ts";

/** A small grid showing one way to win. */
function goalPicture({ kind, count }: Goal, size: GridSize): SVGSVGElement {
  const middle = Math.floor(size / 2);
  // Two or more lines: spread over the grid, so that they read as separate lines
  const rows = [[], [middle], [0, size - 1], [0, middle, size - 1], [0, 1, size - 2, size - 1]][count] ?? [];
  const inside = (r: number, c: number) => kind === "full" || (kind === "column" ? c === middle : kind === "diagonal" ? r === c : rows.includes(r));
  const squares = Array.from({ length: size * size }, (_, i) => {
    const r = Math.floor(i / size), c = i % size;
    return `<rect x="${c * 10 + 1}" y="${r * 10 + 1}" width="8" height="8" rx="1.5" fill="currentColor" opacity="${inside(r, c) ? 1 : .22}"/>`;
  });
  return svg(squares.join(""), `0 0 ${size * 10} ${size * 10}`, { width: "32", height: "32" });
}

export function playScreen(app: App): Screen {
  let current: string | null = null;
  /** The current song has nothing left to hear: "Lecture" moves on to the next one. */
  let over = false;
  let selected: number | null = null;
  /** Songs that could not play: "next" passes over them. */
  const skipped = new Set<string>();

  const setGame = (edit: (g: GameState) => GameState) => app.change(s => ({ ...s, game: edit(s.game) }));
  const songOf = (id: string | null) => app.state?.pack.songs.find(s => s.id === id) ?? null;

  const clip = createClipPanel(app, { song: () => songOf(current), play: () => replay(), setDuration: s => media.clip.setDuration(s) });
  const message = h("p", { class: "message", role: "status" });
  const media = createMedia({
    progress: p => clip.progress(p),
    start: song => { fill(message); setGame(g => markPlayed(g, song.id)); },
    end: () => { over = true; clip.progress(null); drawToggle(); },
    error: (song, text) => {
      over = true;
      skipped.add(song.id);
      clip.progress(null);
      const missing = songProblem(song) !== "" && song.ref !== "";
      fill(message, `${text} Il n'est pas compté comme joué. `,
        missing && h("button", { class: "link", onclick: () => void findFiles(song.id) }, "Choisir le dossier MP3"), missing && " ou ",
        h("button", { class: "link", onclick: () => { fill(message); setGame(g => markPlayed(g, song.id)); } }, missing ? "le compter quand même" : "Le compter quand même"));
      if (app.state) update(app.state);
    },
  });

  const play = (id: string) => {
    const song = songOf(id);
    if (!song || !app.state) return;
    skipped.delete(id);
    current = id;
    over = false;
    fill(message);
    clip.progress(null);
    // Drawn first: a song that cannot play answers at once with a message
    update(app.state);
    media.clip.play(song, clipSeconds(app.state));
    media.show(song);
    drawToggle();
  };
  const toggle = () => {
    if (media.clip.status === "playing") media.clip.pause();
    else if (media.clip.status === "paused") media.clip.resume();
    else if (current && !over) replay();
    else next();
    drawToggle();
  };
  const drawToggle = () => {
    const playing = media.clip.status === "playing";
    if (toggleButton.dataset.playing === String(playing)) return;
    toggleButton.dataset.playing = String(playing);
    fill(toggleButton, icon(playing ? "pause" : "play"), playing ? "Pause" : "Lecture");
  };
  const findFiles = async (id: string) => {
    if (!mp3Library.add(await pickFiles({ folder: true }))) return;
    skipped.clear();
    play(id);
  };
  const next = () => {
    if (!app.state) return;
    const id = nextSong(app.state.game, skipped);
    if (id) play(id);
    else fill(message, skipped.size ? "Il ne reste que des titres impossibles à lire." : "Tous les titres sont joués.");
  };
  const replay = () => { if (current) play(current); };
  const stop = () => { media.clip.stop(); clip.progress(null); drawToggle(); };
  const forgetSong = () => {
    stop();
    current = null;
    fill(message);
    media.show(null);
  };
  const undo = () => {
    const last = app.state?.game.played.at(-1);
    if (!last) return;
    forgetSong();
    setGame(g => unmark(g, last));
    fill(message, `« ${songOf(last)?.title ?? ""} » n'est plus compté.`);
  };
  const again = async () => {
    const played = app.state?.game.played.length ?? 0;
    if (played && !await confirmBox("Recommencer la partie ?", "Les titres joués et les cartes validées seront oubliés, et l'ordre des titres change. Les cartes et les noms restent.", "Recommencer")) return;
    forgetSong();
    skipped.clear();
    setGame(g => restart(g, Math.random));
  };

  // Left: player
  const songTitle = h("h2");
  const songInfo = h("p", { class: "t2" });
  const toggleButton = h("button", { class: "pri", onclick: toggle, title: "P" });
  const nextButton = h("button", { onclick: next, title: "Espace" }, icon("next"), "Titre suivant");
  const replayButton = h("button", { onclick: replay, title: "R" }, icon("replay"), "Rejouer");
  const undoButton = h("button", { class: "ter", onclick: undo }, icon("undo"), "Annuler ce titre");
  const left = h("section", {}, media.el, songTitle, songInfo, clip.time,
    h("div", { class: "row controls" }, toggleButton, nextButton, replayButton, h("button", { onclick: stop, title: "S" }, icon("stop"), "Arrêter")),
    message, clip.el,
    h("div", { class: "row between" }, undoButton, h("button", { class: "ter", onclick: () => void again() }, icon("shuffle"), "Mélanger et recommencer")));

  // Middle: songs
  const comingInfo = h("p");
  const coming = h("ol", { class: "songs" });
  const playedInfo = h("p");
  const played = h("ol", { class: "songs played" });
  const middle = h("section", { class: "mid" },
    h("div", {}, h("h3", {}, "À venir"), comingInfo, coming),
    h("div", {}, h("h3", {}, "Déjà joués"), playedInfo, played));

  // Right: cards
  const goals = h("div", { class: "goals", role: "group", "aria-label": "Qu'est-ce qui gagne ?" });
  const goalsText = h("p", { class: "t2" });
  const tiles = h("div", { class: "tiles" });
  const panel = h("div", { class: "panel" });
  const player = h("input", { id: "player", maxLength: LIMITS.name, placeholder: "Nom, si tu veux", autocomplete: "off",
    oninput: () => { const i = selected; if (i !== null) setGame(g => ({ ...g, names: g.names.map((n, k) => (k === i ? player.value : n)) })); },
    onkeydown: (e: KeyboardEvent) => { if (e.key === "Enter") player.blur(); } });
  const outButton = h("button", { onclick: () => { const i = selected; if (i !== null) setGame(g => toggleOut(g, i)); } });
  const who = h("div", { class: "who" }, h("label", { htmlFor: "player" }, "Joueur"), player, outButton);
  const wonList = h("ul");
  const nextList = h("ul");
  const figures = h("p", { class: "t2" });
  const withCards = h("div", {}, h("h3", {}, "Qu'est-ce qui gagne ?"), goals, goalsText, tiles, panel, who,
    h("div", { class: "info" }, h("div", {}, h("h3", {}, "Déjà gagné"), wonList), h("div", {}, h("h3", {}, "Prochaines à gagner"), nextList)), figures);
  const noCards = h("div", { class: "empty" }, h("p", { class: "t2" }, "Pas encore de cartes : tu peux déjà écouter les titres."), h("button", { onclick: () => app.go("cartes") }, "Créer les cartes"));
  const right = h("section", {}, withCards, noCards);

  const cardLabel = (g: GameState, i: number) => `Carte ${i + 1}${g.names[i] ? ` (${g.names[i]})` : ""}`;

  function verdict({ pack, game }: AppState, i: number, c: CardCheck, titles: ReadonlyMap<string, string>): HTMLElement {
    const label = cardLabel(game, i);
    const claims = game.claims.map((claim, position) => ({ claim, position })).filter(x => x.claim.card === i);
    const way = c.goal && (c.target.length === 1 ? lineName(c.target[0]!) : goalName(c.goal));
    const names = c.missing.length <= 3 ? ` : ${c.missing.map(id => titles.get(id)).join(", ")}` : "";
    const lines = [
      ...c.wins.map(w => h("li", {},
        h("span", {}, `${capital(w.lines.length ? joined(w.lines.map(lineName)) : "carte pleine")}, ${w.lines.length > 1 ? "complètes" : "complète"} au ${nth(w.at)} titre`),
        h("button", { class: "val", onclick: () => setGame(g => claimLines(pack.cards, g, i, w.goal, w.lines)) }, "Valider"))),
      ...claims.map(({ claim, position }) => h("li", {},
        h("span", {}, icon("lock"), `${capital(claimName(claim))}, validé au ${nth(claim.at)} titre`),
        h("button", { onclick: () => setGame(g => unclaim(g, position)) }, "Retirer"))),
      !c.ok && way && h("li", {}, `${capital(way)} : il manque ${plural(c.missing.length, "titre")}${names}.`),
      !c.ok && !way && !claims.length && h("li", {}, "Allume au moins un dessin au-dessus."),
      game.out.includes(i) && h("li", {}, "Attention : cette carte est notée comme pas distribuée."),
    ];
    const [look, sign, text] = c.ok ? ["ok", "check", "OK"] as const : claims.length ? ["done", "lock", "déjà validée"] as const : ["no", "cross", "pas OK"] as const;
    return h("div", { class: `res ${look}` }, icon(sign, 24), h("div", {}, h("b", {}, `${label} : ${text}`), h("ul", {}, ...lines)));
  }

  function cardGrid({ pack }: AppState, i: number, c: CardCheck, titles: ReadonlyMap<string, string>): HTMLElement {
    const winning = new Set(c.wins.flatMap(w => w.cells));
    const target = new Set(c.cells);
    const locked = new Set(c.lines.filter(l => l.claimed).flatMap(l => l.cells));
    return h("div", { class: "grid", style: `--n:${pack.grid.size}` }, ...pack.cards[i]!.map((id, k) => {
      const turn = c.heardAt[k];
      const title = id === null ? "Case offerte" : titles.get(id) ?? "";
      const miss = target.has(k) && turn === null && c.missing.length <= 3;
      const look = winning.has(k) ? "win" : locked.has(k) ? "lock" : miss ? "miss" : turn !== null ? "hit" : "";
      return h("div", { class: look }, h("span", { class: lengthClass(title) }, title), turn ? h("i", {}, nth(turn)) : miss ? h("i", {}, "manque") : null);
    }));
  }

  function updateGoals({ pack, game }: AppState): void {
    if (goals.dataset.size !== String(pack.grid.size)) {
      goals.dataset.size = String(pack.grid.size);
      fill(goals, ...CHOICES.map(goal => h("button", { onclick: () => setGame(g => ({ ...g, goals: toggleGoal(g.goals, goal) })) },
        goalPicture(goal, pack.grid.size), capital(goalName(goal)))));
    }
    CHOICES.forEach((goal, i) => goals.children[i]!.setAttribute("aria-pressed", String(game.goals.some(g => sameGoal(g, goal)))));
    fill(goalsText, ...(game.goals.length ? ["On gagne avec : ", h("b", {}, joined(game.goals.map(goalName), "ou")), "."] : ["Allume au moins un dessin."]));
  }

  function updateTiles({ pack, game }: AppState): void {
    // Kept in place rather than rebuilt, so that the keyboard focus stays on the card
    while (tiles.children.length > pack.cards.length) tiles.lastElementChild!.remove();
    while (tiles.children.length < pack.cards.length) {
      const i = tiles.children.length;
      tiles.append(h("button", { onclick: () => { selected = selected === i ? null : i; if (app.state) update(app.state); } }));
    }
    pack.cards.forEach((_, i) => {
      const c = checkCard(pack.cards, game, i);
      const out = game.out.includes(i);
      const won = game.claims.some(x => x.card === i);
      const b = tiles.children[i]!;
      b.className = out ? "out" : c.ok ? "won" : c.missing.length === 1 ? "near" : "";
      b.setAttribute("aria-pressed", String(i === selected));
      const state = out ? "pas en jeu" : c.ok ? "gagné" : c.missing.length ? `manque ${c.missing.length}` : game.goals.length ? "validée" : "";
      fill(b, h("b", {}, i + 1), h("span", {}, state), won ? h("em", { title: "A déjà gagné" }, icon("cup", 14)) : null, game.names[i] ? h("small", {}, game.names[i]) : null);
    });
  }

  function updateSongs({ pack, game }: AppState): void {
    const songs = new Map(pack.songs.map(s => [s.id, s]));
    const done = new Set(game.played);
    const left = game.order.filter(id => !done.has(id) && id !== current);
    const first = nextSong({ ...game, order: left }, skipped);
    const minutes = Math.ceil((left.length * pack.clip) / 60);
    comingInfo.textContent = left.length
      ? `${plural(left.length, "titre")}${pack.whole ? "" : `, environ ${minutes} min d'extraits`}. Clique pour en jouer un.` : "Plus aucun titre.";
    playedInfo.textContent = game.played.length ? `${plural(game.played.length, "titre")}, le dernier en haut` : "Aucun pour l'instant.";
    syncRows(coming, left.map((id, i) => {
      const song = songs.get(id)!;
      return { song, label: id === first ? "→" : String(i + 1), time: clipTimes(song, pack), problem: songProblem(song) || (skipped.has(id) ? "illisible" : ""), look: id === first ? "first" : "" };
    }), play);
    syncRows(played, game.played.map((id, i) => {
      const song = songs.get(id)!;
      return { song, label: String(i + 1), time: id === current ? "maintenant" : clipTimes(song, pack), look: id === current ? "on" : "" };
    }).reverse(), play);
  }

  let drawn: unknown[] = [];
  function updateCards(state: AppState): void {
    const { pack, game } = state;
    withCards.hidden = !pack.cards.length;
    noCards.hidden = pack.cards.length > 0;
    // Clip settings change nothing here, and rebuilding would lose a click on "Valider" made while leaving a field
    const now = [game, pack.cards, selected, pack.songs.map(s => s.title).join("\n")];
    if (now.every((x, i) => x === drawn[i])) return;
    drawn = now;

    updateGoals(state);
    updateTiles(state);
    const o = overview(pack.cards, game);
    fill(wonList, ...(game.claims.length
      ? game.claims.map(c => h("li", {}, h("b", {}, cardLabel(game, c.card)), h("span", {}, `${claimName(c)}, ${nth(c.at)} titre`)))
      : [h("li", { class: "t2" }, "Personne pour l'instant")]));
    fill(nextList, ...(o.next.length
      ? o.next.slice(0, 3).map(n => h("li", {}, h("b", {}, cardLabel(game, n.card)), h("span", {}, n.songsLeft === 1 ? "au prochain titre" : `dans ${n.songsLeft} titres`)))
      : [h("li", { class: "t2" }, "Aucune carte en attente")]));
    figures.textContent = `${plural(game.played.length, "titre")} sur ${pack.songs.length}, ${plural(game.claims.length, "validation")}, `
      + `${plural(o.near.length, "carte")} à un titre de gagner, ${pack.cards.length - game.out.length} en jeu.`;

    who.hidden = selected === null;
    if (selected === null) {
      fill(panel, h("p", { class: "t2 shout" }, "Quelqu'un crie BINGO ? Clique sur le numéro de sa carte."));
      return;
    }
    const titles = new Map(pack.songs.map(s => [s.id, s.title]));
    const c = checkCard(pack.cards, game, selected);
    fill(panel, verdict(state, selected, c, titles), cardGrid(state, selected, c, titles),
      h("p", { class: "t2 has" }, `Lignes complètes sur cette carte : ${c.lines.length ? joined(c.lines.map(lineName)) : "aucune"}. ${c.full.done} titres sur ${c.full.total}.`));
    if (document.activeElement !== player) player.value = game.names[selected] ?? "";
    outButton.textContent = game.out.includes(selected) ? "Remettre en jeu" : "Carte pas distribuée";
  }

  function update(state: AppState): void {
    const { pack, game } = state;
    if (current && !pack.songs.some(s => s.id === current)) current = null;
    if (selected !== null && selected >= pack.cards.length) selected = null;
    const song = songOf(current);
    songTitle.textContent = song?.title ?? (game.played.length ? "Prêt pour la suite" : "Prêt à jouer");
    songInfo.textContent = song ? song.artist || "Artiste inconnu"
      : pack.songs.length ? "Appuie sur « Lecture » ou sur Espace." : "Ta liste est vide.";
    toggleButton.disabled = nextButton.disabled = !pack.songs.length;
    drawToggle();
    // Only YouTube has something to show
    media.el.classList.toggle("flat", !pack.songs.some(s => s.source === "youtube"));
    replayButton.disabled = !song;
    undoButton.disabled = !game.played.length;
    clip.update(state);
    updateSongs(state);
    updateCards(state);
  }

  const el = h("main", { class: "screen play-screen" }, left, middle, right);

  const typing = (t: EventTarget | null) => t instanceof HTMLInputElement || t instanceof HTMLTextAreaElement;
  const active = () => !el.hidden && el.isConnected && !document.querySelector("dialog[open]");
  addEventListener("keydown", e => {
    if (!active() || typing(e.target) || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.code === "Space") { e.preventDefault(); if (!e.repeat) next(); }
    if (e.key === "p") toggle();
    if (e.key === "r") replay();
    if (e.key === "s") stop();
  });
  // A focused button is also clicked when Space is released, even if the press was cancelled
  addEventListener("keyup", e => { if (active() && e.code === "Space" && !typing(e.target)) e.preventDefault(); });

  // What could not play may be fixed on another screen
  const leave = () => { stop(); skipped.clear(); };
  const reset = () => {
    forgetSong();
    skipped.clear();
    selected = null;
  };
  return { el, update, leave, reset };
}
