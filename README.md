# Bingo musical

Un bingo où l'on coche les chansons entendues : on prépare sa liste, on imprime les cartes, on joue
les extraits et on vérifie les gagnants. Pour les familles, les soirées et les associations.

![Écran de jeu : lecteur, titres passés et vérification d'une carte](docs/partie.png)

<img src="docs/telephone.png" width="260" alt="Carte d'un joueur sur téléphone, avec une ligne complète">

**Essayer : [rom98759.github.io/bingo-musical](https://rom98759.github.io/bingo-musical/)**

- Aucun compte, aucune donnée gardée : tout reste dans la page, un fichier JSON sert à sauvegarder et partager.
- Un seul fichier HTML, à héberger ou à ouvrir par double-clic sans connexion (MP3).
- Musique : YouTube, fichiers MP3 et liens directs vers un fichier audio.
- Cartes sur papier ou sur téléphone : un QR code par carte, et la carte s'ouvre sans rien installer.
- Cartes 3×3, 4×4 ou 5×5, toutes différentes, à imprimer par 1, 2 ou 4 par page avec la feuille de l'animateur.
- Trois thèmes, avec ton mot au-dessus des colonnes, ton texte et ta couleur.
- Début de chaque extrait choisi d'un clic dans la chanson, durée au choix ou chansons entières.
- Vérification d'une carte en un clic : ligne, colonne, diagonale, plusieurs lignes ou carte pleine, à combiner librement. Une ligne validée ne sert pas deux fois.

## Utiliser

1. **Liste** : colle tes titres (un par ligne, avec le lien YouTube) ou choisis un dossier de MP3.
2. **Cartes** : choisis la grille et le thème, crée les cartes, puis imprime-les ou montre les QR codes.
3. **Partie** : `Espace` lance le titre suivant, `P` met en pause ou reprend, `R` rejoue, `S` arrête. Quelqu'un crie BINGO ? Clique sur sa carte.

« Fichier » enregistre le tout dans un JSON à garder ou à envoyer.

**Partager une soirée prête à jouer** : « Fichier », « Créer la page à partager », puis pose cette page dans le
dossier des MP3 et envoie le dossier. L'autre personne double-clique sur la page : liste, cartes et musique sont là.

Diffuser de la musique en public demande en général une autorisation (SACEM en France).

## Développement

```bash
npm install
npm run dev      # page de développement
npm test         # tests
npm run check    # types
npm run build    # dist/index.html, autonome
```

## Licence

[MIT](LICENSE)
