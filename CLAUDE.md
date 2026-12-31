# CLAUDE.md

## But
Bingo musical utilisable par n'importe qui (familles, soirées, associations) : liste, cartes à imprimer,
lecture des extraits, suivi et vérification. Reprend et généralise `../noel/bingo.py`.

## Décisions
- Site statique, aucun serveur applicatif, aucune donnée gardée. Import/export d'un fichier JSON.
- `npm run build` sort un seul `dist/index.html` autonome : le site hébergé et la copie hors ligne sont le même fichier.
- YouTube refuse les pages ouvertes en `file://` : en local, MP3 seulement. Il refuse aussi
  `http://127.0.0.1` (erreur 150 pour toute vidéo) : développer et tester sur `http://localhost`.
- L'état d'une partie vit dans `sessionStorage` : il survit à un rafraîchissement, pas à la fermeture de l'onglet.
- Les JSON importés viennent d'inconnus : toujours passer par `parsePack`, jamais de `innerHTML` avec leur contenu.
- Format JSON version 2 : `goals` (plusieurs façons de gagner) et `whole` (chansons entières). La version 1 est convertie par `parsePack`.
- YouTube bloque les sauts loin dans une vidéo quand Chrome est piloté par un script : tester ce point dans un navigateur normal.
- Les cartes sont figées dans le JSON : des cartes imprimées doivent rester valables.

- Site public : https://rom98759.github.io/bingo-musical/, publié par la CI à chaque push sur `main`. Aucun domaine à gérer.
- Carte sur téléphone : tout est dans le lien après `#carte=` (`src/app/phone.ts`), jamais envoyé au serveur. Changer
  ce format casse les codes déjà imprimés. Hors https, le lien mène au site public. Dépendance `uqr` : dessine les QR codes.
- « Créer la page à partager » met la liste dans la page (`src/app/share.ts`) ; posée à côté des MP3, elle les lit seule.

## Architecture
- `src/main.ts` choisit : lien de carte → `ui/player.ts`, sinon → `host.ts` (les trois écrans de l'animateur).
- `src/engine/` : logique pure, sans DOM (cartes, objectifs, partie, prévision).
- `src/pack/` : format JSON (types, validation, export).
- `src/sources/` : une source de musique = un fichier qui respecte `Source`, inscrit dans `index.ts`. `audio.ts` : lecteur
  commun aux sources qui donnent un fichier son.
- `src/app/` : actions sur la liste, import de texte, sauvegarde de session. Sans DOM.
- `src/themes/` : un thème = un fichier inscrit dans `index.ts`.
- `src/ui/` : un fichier par écran. Un écran se construit une fois puis `update(state)` le met à jour : ne jamais
  reconstruire ni déplacer l'iframe YouTube, elle se rechargerait.
- `src/print.css` : cartes dessinées en unités `--u` (1 mm en pleine page), mêmes règles pour l'aperçu et le papier.
- `src/examples/` : listes fournies.

## Commandes
Node 24. `npm run dev`, `npm test`, `npm run check`, `npm run build`.
