import { editPack, editSong, type AppState } from "../app/state.ts";
import { checkCard, claimLines, overview, unclaim, type CardCheck } from "../engine/check.ts";
import { markPlayed, nextSong, restart, toggleOut, unmark } from "../engine/game.ts";
import { maxCount } from "../engine/goals.ts";
import { LIMITS } from "../pack/pack.ts";
import type { GameState, GoalKind, LineRef } from "../pack/types.ts";
import type { App, Screen } from "./app.ts";
import { lengthClass } from "./card.ts";
import { confirmBox, fill, h, icon, pickFiles } from "./dom.ts";
import { createMedia } from "./media.ts";
import { sourceOf } from "../sources/index.ts";
import { mp3Library } from "../sources/mp3.ts";
import { capital, claimName, clock, joined, lineName, nth, plural } from "./text.ts";

const KINDS: readonly (readonly [GoalKind, string])[] = [["any", "Tout"], ["row", "Ligne"], ["column", "Colonne"], ["diagonal", "Diagonale"], ["full", "Pleine"]];

export function playScreen(app: App): Screen {
  let current: string | null = null;
  let selected: number | null = null;
  /** Songs that could not play: "next" passes over them. */
  const skipped = new Set<string>();

  const setGame = (edit: (g: GameState) => GameState) => app.change(s => ({ ...s, game: edit(s.game) }));
  const songOf = (id: string | null) => app.state?.pack.songs.find(s => s.id === id) ?? null;

  const bar = h("i");
  const progress = (share: number) => { bar.style.transform = `scaleX(${share})`; };
  const message = h("p", { class: "message", role: "status" });
  const media = createMedia({
    progress,
    start: song => { fill(message); setGame(g => markPlayed(g, song.id)); },
    error: (song, text) => {
      skipped.add(song.id);
      const missing = sourceOf(song.source)?.missing?.(song.ref);
      fill(message, `${text} Il n'est pas compté comme passé. `,
        missing && h("button", { class: "link", onclick: () => void findFiles(song.id) }, "Choisir le dossier MP3"), missing && " ou ",
        h("button", { class: "link", onclick: () => { fill(message); setGame(g => markPlayed(g, song.id)); } }, missing ? "le compter quand même" : "Le compter quand même"));
    },
  });

  const play = (id: string) => {
    const song = songOf(id);
    if (!song || !app.state) return;
    skipped.delete(id);
    current = id;
    fill(message);
    progress(0);
    media.clip.play(song, app.state.pack.clip);
    media.show(song);
    update(app.state);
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
    else fill(message, skipped.size ? "Il ne reste que des titres impossibles à lire." : "Tous les titres sont passés.");
  };
  const replay = () => { if (current) play(current); };
  const stop = () => media.clip.stop();
  const undo = () => {
    const last = app.state?.game.played.at(-1);
    if (!last) return;
    stop();
    current = null;
    progress(0);
    media.show(null);
    setGame(g => unmark(g, last));
    fill(message, `« ${songOf(last)?.title ?? ""} » n'est plus compté.`);
  };
  const again = async () => {
    const played = app.state?.game.played.length ?? 0;
    if (played && !await confirmBox("Recommencer la partie ?", "Les titres passés et les lignes validées seront oubliés, et l'ordre des titres change. Les cartes et les noms restent.", "Recommencer")) return;
    stop();
    current = null;
    skipped.clear();
    progress(0);
    fill(message);
    media.show(null);
    setGame(g => restart(g, Math.random));
  };
  const setClip = (by: number) => app.change(s => editPack(s, { clip: Math.min(LIMITS.clipMax, Math.max(LIMITS.clipMin, s.pack.clip + by)) }));
  const setStart = (by: number) => {
    const song = songOf(current);
    if (!song) return;
    app.change(s => editSong(s, song.id, { start: Math.max(0, song.start + by) }));
    play(song.id);
  };

  // Left: player
  const songTitle = h("h2");
  const songInfo = h("p", { class: "t2" });
  const clipText = h("b");
  const startText = h("b");
  const step = (label: string, value: HTMLElement, less: string, plus: string, change: (by: number) => void) => {
    const buttons = [h("button", { "aria-label": less, onclick: () => change(-1) }, "−"), h("button", { "aria-label": plus, onclick: () => change(1) }, "+")] as const;
    return { buttons, el: h("div", {}, h("span", {}, label), h("span", { class: "step" }, buttons[0], value, buttons[1])) };
  };
  const clipStep = step("Durée de l'extrait", clipText, "Raccourcir d'une seconde", "Allonger d'une seconde", setClip);
  const startStep = step("Début de l'extrait", startText, "Commencer une seconde plus tôt", "Commencer une seconde plus tard", setStart);
  const nextButton = h("button", { class: "pri", onclick: next, title: "Espace" }, icon("next"), "Titre suivant");
  const replayButton = h("button", { onclick: replay, title: "R" }, icon("replay"), "Rejouer");
  const undoButton = h("button", { class: "ter", onclick: undo }, icon("undo"), "Annuler ce titre");
  const stats = h("dl", { class: "stats" });
  const left = h("section", {}, media.el, songTitle, songInfo, h("div", { class: "bar" }, bar),
    h("div", { class: "row controls" }, nextButton, replayButton, h("button", { onclick: stop, title: "S" }, icon("stop"), "Arrêter")),
    message,
    h("div", { class: "steps" }, clipStep.el, startStep.el),
    h("div", { class: "row between" }, undoButton, h("button", { class: "ter", onclick: () => void again() }, icon("shuffle"), "Mélanger et recommencer")),
    h("h3", { class: "top" }, "La partie en chiffres"), stats);

  // Middle: winners and songs
  const wonList = h("ul", { class: "won-list" });
  const readyList = h("p", { class: "ready" });
  const nextList = h("ul", { class: "next-list" });
  const playedHead = h("h3", { class: "top" });
  const playedList = h("ol");
  const comingList = h("ol");
  const coming = h("details", {}, h("summary", {}, "Titres à venir"), comingList);
  const middle = h("section", { class: "mid" },
    h("h3", {}, "Déjà gagné"), wonList, h("h3", { class: "top" }, "Prochaines à gagner"), readyList, nextList, playedHead, playedList, coming);

  // Right: cards
  const kindButtons = KINDS.map(([kind, label]) => [kind, h("button", { onclick: () => setGame(g => ({ ...g, goal: { kind, count: Math.min(g.goal.count, maxCount(kind, app.state?.pack.grid.size ?? 5)) } })) }, label)] as const);
  const countButtons = [1, 2, 3, 4].map(n => [n, h("button", { onclick: () => setGame(g => ({ ...g, goal: { ...g.goal, count: n } })) }, n)] as const);
  const countField = h("div", { role: "group", "aria-label": "Combien" }, h("span", {}, "Combien"), h("div", { class: "seg" }, ...countButtons.map(b => b[1])));
  const tiles = h("div", { class: "tiles" });
  const panel = h("div", { class: "panel" });
  const player = h("input", { id: "player", maxLength: LIMITS.name, placeholder: "Nom, si tu veux", autocomplete: "off",
    oninput: () => { const i = selected; if (i !== null) setGame(g => ({ ...g, names: g.names.map((n, k) => (k === i ? player.value : n)) })); },
    onkeydown: (e: KeyboardEvent) => { if (e.key === "Enter") player.blur(); } });
  const outButton = h("button", { onclick: () => { const i = selected; if (i !== null) setGame(g => toggleOut(g, i)); } });
  const who = h("div", { class: "who" }, h("label", { htmlFor: "player" }, "Joueur"), player, outButton);
  const withCards = h("div", {},
    h("div", { class: "modes" }, h("div", { role: "group", "aria-label": "Pour gagner" }, h("span", {}, "Pour gagner"), h("div", { class: "seg" }, ...kindButtons.map(b => b[1]))), countField),
    tiles, panel, who);
  const noCards = h("div", { class: "empty" }, h("p", { class: "t2" }, "Pas encore de cartes : tu peux déjà écouter les titres."), h("button", { onclick: () => app.go("cartes") }, "Créer les cartes"));
  const right = h("section", {}, withCards, noCards);

  const cardLabel = (g: GameState, i: number) => `Carte ${i + 1}${g.names[i] ? ` (${g.names[i]})` : ""}`;

  function verdict(state: AppState, i: number, c: CardCheck): HTMLElement {
    const { game, pack } = state;
    const label = cardLabel(game, i);
    const titles = new Map(pack.songs.map(s => [s.id, s.title]));
    const out = game.out.includes(i) ? " Attention : cette carte est notée comme pas distribuée." : "";
    const missing = c.missing.length ? `Il manque ${plural(c.missing.length, "titre")}${c.missing.length <= 3 ? ` : ${c.missing.map(id => titles.get(id)).join(", ")}` : ""}.` : "Plus rien à gagner dans ce mode.";
    if (c.ok) {
      const accept = (lines: readonly LineRef[]) => () => setGame(g => claimLines(pack.cards, g, i, lines));
      const { kind, count } = game.goal;
      // One line asked and several ready: the host picks the one the player shows
      const choices = kind !== "full" && count === 1
        ? c.lines.filter(l => (kind === "any" || l.kind === kind) && claimLines(pack.cards, game, i, [l]) !== game).map(l => [l])
        : [c.target];
      const what = kind === "full" ? "Carte pleine, complète" : `${capital(joined(c.target.map(lineName)))}, ${c.target.length > 1 ? "complètes" : "complète"}`;
      return h("div", { class: "res ok" }, icon("check", 24), h("div", {}, h("b", {}, `${label} : OK`), h("p", {}, `${what} au ${nth(c.at ?? 0)} titre.${out}`)),
        h("div", { class: "accept" }, ...choices.map(lines => h("button", { class: "val", onclick: accept(lines) }, choices.length > 1 ? `Valider ${lineName(lines[0]!)}` : "Valider"))));
    }
    const position = game.claims.findLastIndex(x => x.card === i && (game.goal.kind === "full" ? x.goal.kind === "full" : x.goal.count === game.goal.count && x.goal.kind !== "full"));
    const claim = game.claims[position];
    if (claim) {
      return h("div", { class: "res done" }, icon("lock", 24), h("div", {}, h("b", {}, `${label} : ${claimName(claim)}, déjà validé`), h("p", {}, `Au ${nth(claim.at)} titre. ${game.goal.kind === "full" ? "" : missing}${out}`)),
        h("button", { onclick: () => setGame(g => unclaim(g, position)) }, "Retirer"));
    }
    return h("div", { class: "res no" }, icon("cross", 24), h("div", {}, h("b", {}, `${label} : pas OK`), h("p", {}, missing + out)));
  }

  function details(state: AppState, i: number, c: CardCheck): HTMLElement[] {
    const { pack } = state;
    const titles = new Map(pack.songs.map(s => [s.id, s.title]));
    const kind = (label: string, k: LineRef["kind"]) => {
      const lines = c.lines.filter(l => l.kind === k);
      return h("div", { class: lines.length ? "yes" : "" }, h("dt", {}, label),
        h("dd", {}, ...(lines.length ? lines.flatMap(l => [icon(l.claimed ? "lock" : "check"), h("span", {}, `n° ${l.index + 1}`)]) : ["pas OK"])));
    };
    const target = new Set(c.cells);
    const locked = new Set(c.lines.filter(l => l.claimed).flatMap(l => l.cells));
    const full = c.full.done === c.full.total;
    return [
      h("dl", { class: "kinds" }, kind("Ligne", "row"), kind("Colonne", "column"), kind("Diagonale", "diagonal"),
        h("div", { class: full ? "yes" : "" }, h("dt", {}, "Carte pleine"), h("dd", {}, full ? icon(c.full.claimed ? "lock" : "check") : null, `${c.full.done} sur ${c.full.total}`))),
      h("div", { class: "grid", style: `--n:${pack.grid.size}` }, ...pack.cards[i]!.map((id, k) => {
        const turn = c.heardAt[k];
        const title = id === null ? "Case offerte" : titles.get(id) ?? "";
        const miss = target.has(k) && turn === null && c.missing.length <= 3;
        const look = target.has(k) && c.ok ? "win" : locked.has(k) ? "lock" : miss ? "miss" : turn !== null ? "hit" : "";
        return h("div", { class: look }, h("span", { class: lengthClass(title) }, title), turn ? h("i", {}, nth(turn)) : miss ? h("i", {}, "manque") : null);
      })),
    ];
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
      const state = out ? "pas en jeu" : c.ok ? "OK" : c.missing.length ? `manque ${c.missing.length}` : "fini";
      fill(b, h("b", {}, i + 1), h("span", {}, state), won ? h("em", { title: "A déjà gagné" }, icon("cup", 14)) : null, game.names[i] ? h("small", {}, game.names[i]) : null);
    });
  }

  function update(state: AppState): void {
    const { pack, game } = state;
    const titles = new Map(pack.songs.map(s => [s.id, s.title]));
    if (current && !titles.has(current)) current = null;
    if (selected !== null && selected >= pack.cards.length) selected = null;
    const song = songOf(current);

    songTitle.textContent = song?.title ?? (game.played.length ? "En pause" : "Prêt à jouer");
    songInfo.textContent = song
      ? `${song.artist ? `${song.artist}, ` : ""}n° ${pack.songs.indexOf(song) + 1} de la liste`
      : pack.songs.length ? "Appuie sur « Titre suivant » ou sur la barre d'espace." : "Ta liste est vide.";
    clipText.textContent = `${pack.clip} s`;
    startText.textContent = song ? clock(song.start) : "0:00";
    for (const b of startStep.buttons) b.disabled = !song;
    nextButton.disabled = !pack.songs.length;
    replayButton.disabled = !song;
    undoButton.disabled = !game.played.length;

    const o = overview(pack.cards, game);
    const stat = (label: string, value: string | number) => h("div", {}, h("dt", {}, label), h("dd", {}, value));
    fill(stats, stat("Titres passés", `${game.played.length} sur ${pack.songs.length}`), stat("Validations", game.claims.length),
      stat("Cartes à 1 titre", o.near.length), stat("Cartes en jeu", pack.cards.length - game.out.length));

    fill(wonList, ...(game.claims.length
      ? game.claims.map(c => h("li", {}, icon("cup"), h("span", {}, h("b", {}, cardLabel(game, c.card)), `${claimName(c)}, au ${nth(c.at)} titre`)))
      : [h("li", { class: "t2" }, "Personne pour l'instant.")]));
    readyList.hidden = !o.ready.length;
    fill(readyList, icon("check"), `${o.ready.length > 1 ? "Cartes" : "Carte"} ${joined(o.ready.map(r => r.card + 1))} : OK, pas encore ${o.ready.length > 1 ? "validées" : "validée"}.`);
    fill(nextList, ...(o.next.length
      ? [...o.next.slice(0, 3).map(n => h("li", {}, h("b", {}, cardLabel(game, n.card)), h("span", {}, n.songsLeft === 1 ? "au prochain titre" : `dans ${n.songsLeft} titres`))), h("li", { class: "note" }, "Si chacun reconnaît tout.")]
      : [h("li", { class: "t2" }, "Aucune carte en attente.")]));

    const row = (id: string, label: string) => h("li", { class: id === current ? "on" : "" }, h("button", { title: "Jouer ce titre", onclick: () => play(id) }, h("b", {}, label), h("span", {}, titles.get(id) ?? "")));
    fill(playedHead, "Titres passés", h("em", {}, `${game.played.length} sur ${pack.songs.length}`));
    fill(playedList, ...game.played.map((id, i) => row(id, nth(i + 1))).reverse());
    const done = new Set(game.played);
    const left = game.order.filter(id => !done.has(id));
    coming.hidden = !left.length;
    fill(comingList, ...left.map((id, i) => row(id, nth(game.played.length + i + 1))));

    withCards.hidden = !pack.cards.length;
    noCards.hidden = pack.cards.length > 0;
    for (const [kind, b] of kindButtons) b.setAttribute("aria-pressed", String(kind === game.goal.kind));
    const most = maxCount(game.goal.kind, pack.grid.size);
    countField.hidden = game.goal.kind === "full";
    for (const [n, b] of countButtons) { b.setAttribute("aria-pressed", String(n === game.goal.count)); b.hidden = n > most; }
    updateTiles(state);
    who.hidden = selected === null;
    if (selected === null) {
      fill(panel, h("p", { class: "t2 empty" }, "Quelqu'un crie BINGO ? Clique sur le numéro de sa carte."));
      return;
    }
    const c = checkCard(pack.cards, game, selected);
    fill(panel, verdict(state, selected, c), ...details(state, selected, c));
    if (document.activeElement !== player) player.value = game.names[selected] ?? "";
    outButton.textContent = game.out.includes(selected) ? "Remettre en jeu" : "Carte pas distribuée";
  }

  const el = h("main", { class: "screen play-screen" }, left, middle, right);

  const typing = (t: EventTarget | null) => t instanceof HTMLInputElement || t instanceof HTMLTextAreaElement;
  const active = () => !el.hidden && el.isConnected && !document.querySelector("dialog[open]");
  addEventListener("keydown", e => {
    if (!active() || typing(e.target) || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.code === "Space") { e.preventDefault(); if (!e.repeat) next(); }
    if (e.key === "r") replay();
    if (e.key === "s") stop();
  });
  // A focused button is also clicked when Space is released, even if the press was cancelled
  addEventListener("keyup", e => { if (active() && e.code === "Space" && !typing(e.target)) e.preventDefault(); });

  // What could not play may be fixed on another screen
  const leave = () => { stop(); skipped.clear(); };
  const reset = () => {
    leave();
    current = null;
    selected = null;
    progress(0);
    fill(message);
    media.show(null);
  };
  return { el, update, leave, reset };
}
