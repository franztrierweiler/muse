# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Projet

`muse` est un programme artistique en JavaScript qui génère des œuvres pixellisées.
À chaque date correspond une œuvre, accompagnée de son message poétique.

## Commandes

- Ouvrir `index.html` (sans serveur). Test : `?now=2026-12-16T22:59:50` (horloge simulée), `?t=26` (image figée).
- Tests : `node --test tests/*.test.js` (aucune dépendance).

## Architecture

- `src/main.js` : choisit l'œuvre (`src/schedule.js`), puis la scène selon `oeuvre.scene` (`animFor`).
- Scène portrait (défaut) : `scene.js`, `timeline.js`, `pixelate.js`, `music.js`.
- Scène `avion` : `avion.js` (dessin et trajectoire), `moteur.js` (son).
- Scène `feu` : `feu.js` (modèle du temps et dessin), `feu-son.js` (son).
- Scène `phare` : `phare.js` (modèle du temps et dessin), `phare-son.js` (son).
- Scène `rose` : `rose.js` (modèle du temps, dessin, lettres du poème animées), `rose-son.js` (piano).
- Scène `lune` : `lune.js` (modèle du temps et dessin), `lune-son.js` (son).
- Scène `train` : `train.js` (modèle du temps et dessin), `train-son.js` (son).
- Scène `neige` : `neige.js` (modèle du temps et dessin), `neige-son.js` (son).
- Scène `rencontre` : page autonome `rencontre/index.html`, affichée en plein écran par `main.js`. Source `rencontre/src/scene.js` (Three.js 0.188.0), compilée dans `rencontre/rencontre.js` : `esbuild rencontre/src/scene.js --bundle --format=iife --minify --charset=utf8 --outfile=rencontre/rencontre.js`.
- `oeuvres/AAAA-MM-JJ/oeuvre.js` : ajoute l'œuvre à `Muse.oeuvres` ; chargé par `index.html`.
