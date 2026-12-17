# Troisième œuvre — 17/12/2026 — design

## Intention

Révélée le 17/12/2026 à 22h00 (heure locale) : de l'œuf à l'homme, puis du feu au cœur. Pixel art 2D, sans photo.

## Poème

```
Cœur de ma ville,
Visage du bonheur,
C'est toi
Que je veux embraser,
Embrasser avec passion pour l'éternité du monde.
```

Il apparaît avec le cœur de feu.

## Déroulé (~45 s, `src/feu.js`)

1. **Éclosion (0–5 s)** — terrain plat de nuit, nid ; l'œuf tremble, se fend, un petit reptile sort.
2. **Course et transformation (5–15 s)** — il court vers la droite ; à chaque foulée la silhouette se redresse :
   reptile à quatre pattes → hominidé voûté → homme debout.
3. **Équipement (15–20 s)** — il ramasse des brindilles, puis un arc et un carquois posés au sol.
4. **Silex (20–24 s)** — arrêt ; il frappe un silex : étincelles, les brindilles s'allument.
5. **Reprise (24–27 s)** — il repart en portant le feu.
6. **Flèche (27–31 s)** — arrêt ; il enflamme une flèche, bande l'arc vers une étoile au loin.
7. **Tir (31–34 s)** — la flèche file, traînée de feu ; la caméra se fige sur le ciel.
8. **Embrasement (34–42 s)** — l'étoile éclate, le ciel s'embrase (rouge, orange) ; un cœur de feu se forme
   progressivement, flammes animées. Le poème apparaît. Le cœur reste jusqu'à la fin.

## Approches

- **Retenue : scène procédurale sur le modèle de l'avion** — `draw(t)` fonction pure du temps, `src/feu.js` ;
  son synthétisé Web Audio dans `src/feu-son.js` ; `animFor` (`src/main.js`) choisit la scène `feu`.
- Écartées : vidéo ou images dessinées à la main (sort du cadre « programme qui génère l'œuvre ») ;
  réutiliser la scène portrait (pas de photo, récit animé).

## Décisions

- Transformation pendant la course, pas sur place (choix de Claude : colle à « progressivement », pas de temps mort).
- Rendu 320×200 comme l'avion ; caméra qui suit le personnage, décor en parallaxe.
- Son : craquement de l'œuf, pas, choc du silex, flamme, sifflement de la flèche, grondement de l'embrasement.
- Œuvre dans `oeuvres/2026-12-17/oeuvre.js` (`scene: 'feu'`, `revealAt: '2026-12-17T22:00:00'`), chargée par `index.html`.
- Une page ouverte sur l'œuvre précédente bascule sur celle-ci à 22h00.

## Laissé au réalisateur

Palette, formes exactes des sprites, timbres des sons, forme des flammes ; ajustement des durées à ±2 s.

## Tests

Position du personnage, de la flèche et du tracé du cœur selon t (`tests/feu.test.js`) ; calendrier (`tests/schedule.test.js`).
