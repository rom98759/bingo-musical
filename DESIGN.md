# DESIGN.md : bingo-musical

Source de vérité visuelle. Toute valeur ci-dessous devient une variable CSS ; aucun composant n'utilise de valeur en dur.

## Direction retenue
- Nom : A · Classique (tout sous les yeux)
- Intention : l'animateur voit en même temps le lecteur, les titres passés et les cartes. Sobre et lisible
  pour quelqu'un qui découvre l'outil ; le côté fête vient des thèmes et des cartes imprimées.
- Idée signature : la preuve dans la carte. Chaque case dit à quel moment son titre est passé (« 14e »).
- Profil : outil.

## Parcours /directions
- Tendance : socle classique (2026-12-28).
- Références + ambiances (`design/01-ambiance.html`) : gardé **A · Classique**. Non retenus : B Naturel,
  C Appli de musique, D Panneau de loto, E Affiche de bal.
- Retour : « ne pas oublier les différents checks gagnant, l'ordre et le calcul si c'est vraiment gagnant ».
- Ingrédients et mise en page : ceux de A, repris tels quels.
- Assemblage (`design/02-partie.html`) : « pour l'écran c'est parfait mais ajoutez ce que j'ai dit » : validation
  d'une ligne, modes au choix, prochaine carte à gagner, déjà gagné, chiffres. Ajoutés.
- Cartes imprimées (`design/03-cartes.html`) : gardé **1 Économe en encre**, non retenu : 2 Décorée.
- Thèmes : « pouvoir en ajouter plus tard ou juste exporter simple pour créer d'autres cartes facilement perso ».
  Donc mot, texte de la case offerte et couleur au choix, enregistrés dans le fichier exporté.

## Vérification d'une carte (obligatoire)
- L'outil constate (OK / pas OK), l'animateur décide. Aucun jugement du type « trop tard ».
- Ligne, colonne, diagonale et carte pleine toujours affichées ensemble, quel que soit le mode.
- Modes : tout, ligne, colonne, diagonale, carte pleine ; de 1 à 4 lignes.
- « Valider » verrouille la ligne pour cette carte ; « Retirer » annule une erreur. Une ligne validée seule
  compte encore dans la manche à 2 lignes.
- Toujours une icône et une phrase, jamais la couleur seule. Titre manquant nommé et entouré en pointillés.
- Titres passés numérotés dans leur ordre ; chaque case dit quand son titre est passé.
- Suivi visible sans clic : déjà gagné, prochaines à gagner, la partie en chiffres.

## Exceptions assumées
- Le vert sert à l'action principale et aux cartes gagnantes, comme dans le rendu A choisi.

## Tokens
```css
:root {
  --bg: oklch(.97 .006 95);        --surface: oklch(.995 .002 95);
  --border: oklch(.89 .01 95);     --control: oklch(.72 .012 110);
  --text: oklch(.27 .02 160);      --text-2: oklch(.47 .02 155);
  --accent: oklch(.47 .1 160);     --accent-fg: oklch(.99 .005 160);
  --win: oklch(.47 .1 160);        --win-soft: oklch(.92 .03 160);
  --warn: oklch(.48 .1 70);        --warn-soft: oklch(.955 .04 85);  --warn-line: oklch(.66 .12 75);
  --danger: oklch(.48 .16 28);     --danger-soft: oklch(.955 .02 28);
}
```
- Police : Hanken Grotesk variable (OFL), incluse dans la page. Chiffres alignés (`tabular-nums`).
- Espacements 4 · 8 · 12 · 16 · 24 · 32 · 48. Rayons 4 (cases) · 8 (boutons, panneaux) · 12 (cadre).
- Boutons 40 px ; un seul bouton plein par écran (« Titre suivant »). Icônes : trait 2 px, 16 et 24.
- La vidéo YouTube reste visible pendant la lecture.

- Version sombre : choisie par Claude, mêmes teintes, suit le réglage du système (`src/style.css`).
