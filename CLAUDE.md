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
- Les cartes sont figées dans le JSON : des cartes imprimées doivent rester valables.

## Architecture
- `src/engine/` : logique pure, sans DOM (cartes, objectifs, partie, prévision).
- `src/pack/` : format JSON (types, validation, export).
- `src/sources/` : une source de musique = un fichier qui respecte `Source`, inscrit dans `index.ts`.
- `src/examples/` : listes fournies.

## Commandes
Node 24. `npm run dev`, `npm test`, `npm run check`, `npm run build`.
