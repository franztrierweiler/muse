# Huitième œuvre — 24/12/2026 — design

## Intention

Révélée le 24/12/2026 à 0h00 (heure locale) : deux pistes de pas dans la neige se rejoignent sous une lanterne
et repartent ensemble. Pixel art, sans photo, sans personnage visible.

## Déroulé (45 s, `src/neige.js`)

1. **Nuit (0–5 s)** — neige lente, lanterne allumée au centre d'une place blanche.
2. **Approche (5–20 s)** — des pas s'impriment depuis la gauche, puis depuis la droite.
3. **Rencontre (20 s)** — les pistes se rejoignent, la lumière s'élargit, le poème apparaît.
4. **Ensemble (26–36,5 s)** — les pas repartent côte à côte vers une maison au loin.
5. **Foyer (37–45 s)** — la fenêtre s'allume ; la neige commence à recouvrir les traces, les plus anciennes d'abord.

## Approches

- **Nouvelle scène `neige`, sur le modèle du train (retenue)** : modèle pur du temps, testable.
- Réutiliser une scène existante : aucune n'a de sol où laisser des traces.
- Scène portrait : exige une photo.

## Décisions

- Son (`src/neige-son.js`) : vent feutré, crissement à chaque pas, boîte à musique à partir du poème.
- Les instants des pas viennent du modèle : image et son restent synchrones.
- Cadre fixe ; le coin supérieur gauche reste dégagé pour le poème.
