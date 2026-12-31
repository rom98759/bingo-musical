import { h } from "./dom.ts";

export function helpBox(): void {
  const part = (title: string, ...lines: string[]) => [h("h3", {}, title), ...lines.map(l => h("p", {}, l))];
  const box = h("dialog", { class: "box wide", onclose: () => box.remove() }, h("form", { method: "dialog" },
    h("h2", {}, "Comment ça marche"),
    ...part("Jouer",
      "1. Liste : ajoute tes titres, avec un lien YouTube, un lien vers un fichier audio ou des fichiers MP3. 2. Cartes : choisis la grille et le thème, puis imprime. 3. Partie : lance les extraits et vérifie les cartes.",
      "Quand quelqu'un crie BINGO, clique sur le numéro de sa carte. Les dessins choisissent ce qui gagne, tu peux en allumer plusieurs. « Valider » verrouille la ligne pour qu'elle ne serve pas deux fois.",
      "Au clavier : Espace pour le titre suivant, P pour lecture ou pause, R pour rejouer, S pour arrêter."),
    ...part("Jouer sur téléphone",
      "Dans Cartes, « Montrer les codes » : chaque joueur scanne le sien et sa carte s'ouvre sur son téléphone, avec Internet. Il coche lui-même, tu vérifies avec son numéro, comme sur papier.",
      "La carte est dans le code lui-même : rien n'est envoyé, et tu ne vois pas ce que les joueurs cochent."),
    ...part("Garder et partager",
      "Rien n'est envoyé ni gardé en ligne. Ta liste et ta partie restent dans cet onglet et disparaissent quand tu le fermes : enregistre le fichier pour les retrouver ou les envoyer à quelqu'un.",
      "Le plus simple pour partager : « Fichier », « Créer la page à partager », puis mets cette page dans le dossier des MP3 et envoie le dossier. L'autre personne double-clique sur la page, tout est prêt.",
      "Sinon, les MP3 ne sont pas dans le fichier : après un rechargement ou sur un autre ordinateur, choisis à nouveau ton dossier de musique."),
    ...part("Sans connexion",
      "Télécharge la version hors ligne et ouvre-la par double-clic : tout marche avec des MP3. YouTube a besoin d'Internet et du site."),
    ...part("YouTube et musique en public",
      "Un site extérieur n'est contacté que si tu joues un titre qui en vient. YouTube, ou le site du lien audio, sait alors ce qui est lu.",
      "Diffuser de la musique dans un lieu ouvert au public demande en général une autorisation, en France auprès de la SACEM. C'est à l'organisateur de s'en occuper."),
    h("div", { class: "row end" }, h("button", { class: "pri" }, "Fermer"))));
  document.body.append(box);
  box.showModal();
}
