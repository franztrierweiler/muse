# Première œuvre — 15/12/2026 — design

## Intention

`muse` publie une œuvre pixellisée par date, accompagnée d'un message poétique.
Première œuvre : un portrait (photo fournie), révélé le 15/12/2026 à 21h00 (heure locale) par une animation d'une minute.

## Objectifs

- Une scène animée d'environ 60 s dans le navigateur :
  1. **Porte (≈ 8 s)** — petite porte marron, très jolie (arche de pierres, planches, ferrures, hublot éclairé, couronne de Noël, lanterne), au fond, à côté d'un cadre vide. Elle s'ouvre ; un artiste stylisé entre en portant une pile de morceaux de couleur.
  2. **Gros pixels (≈ 20 s)** — l'artiste va chercher l'échelle, barbouille d'abord le tableau de colle avec un pinceau, de haut en bas, puis colle de gros carrés de couleur rangée par rangée : le portrait apparaît fortement pixellisé (≈ 16 blocs de large). Pour le haut du tableau, il va chercher une échelle et monte.
  3. **Affinage (≈ 30 s)** — avec des ciseaux, il découpe des carrés plus petits et les colle zone par zone : l'image atteint une pixellisation moyenne (≈ 64 blocs de large).
  4. **Fin (quelques s)** — l'artiste recule et contemple le tableau terminé.
- Le tableau mesure environ trois fois la hauteur de l'artiste.
- Le poème s'affiche sur le mur, en haut à gauche du tableau, du premier pixel jusqu'à la fin.
- Musique : début du Nocturne op. 9 n° 2 de Chopin (domaine public), lent et doux, sur toute la minute.

## Non-objectifs

- Protection réelle contre un accès anticipé : la date est vérifiée côté navigateur, contournable par le code source ou l'horloge système.
- Enregistrement audio de vrai piano.

## Contraintes

- Ouverture par double-clic sur `index.html`, sans serveur ni installation.
- Le son exige un clic de l'utilisateur (politique des navigateurs).
- Livraison avant le 15/12/2026 21h00.

## Approches

| Approche | Compromis |
|---|---|
| **HTML + Canvas + Web Audio, sans bibliothèque (retenue)** | Aucun outil, s'ouvre en local ; tout est codé à la main. |
| p5.js / Tone.js | Moins de code, mais dépendances à embarquer ou CDN. |
| Serveur qui libère l'œuvre à l'heure dite | Vraie protection, mais hébergement et délai incompatibles avec ce soir. |

Choix : la première, validée par l'utilisateur.

## Décisions

- **Comportement selon l'heure** : avant 21h00 le 15/12/2026, écran d'attente avec compte à rebours ; à partir de 21h00, bouton « Découvrir » qui lance l'animation et la musique.
- **Série** : chaque œuvre dans `oeuvres/AAAA-MM-JJ/` (photo, poème, heure de révélation) ; la page affiche l'œuvre du jour.
- **Pixellisation** : la photo est échantillonnée en grille (couleur moyenne par bloc) ; rendu sans lissage.
- **Artiste, porte, échelle, ciseaux** : dessinés en pixel art par le code.
- **Musique** : synthèse note par note (Web Audio), timbre proche du piano (attaque douce, décroissance).

## Laissé au constructeur

- Dimensions exactes du canevas, palette et proportions des sprites.
- Ordre précis de collage des pixels et des zones d'affinage.
- Transcription des notes du Nocturne et tempo pour tenir la minute.
- Mise en page du poème (police, taille).
