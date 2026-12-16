# Deuxième œuvre — 16/12/2026 — design

## Intention

Révélée le 16/12/2026 à 23h00 (heure locale) : un petit avion à hélices en 2D, pixel art, sans photo.

## Déroulé (37 s, `src/avion.js`)

1. **Aérodrome (0–7 s)** — hangar, tour de contrôle, manche à air ; l'avion attend, roule sur la piste.
2. **Montée (7–13 s)** — décollage, prise d'altitude, survol d'une montagne enneigée.
3. **Nuages (14–18 s)** — traversée d'un banc de nuages (une partie passe devant l'avion).
4. **Descente (18–22 s)** — vers une vallée avec un lac.
5. **Acrobatie (22–30 s)** — cœur tracé au fumigène rose, en deux passes comme en voltige réelle :
   creux → lobe droit → pointe (22–25 s) ; fumigène coupé, boucle sous la pointe (25–27 s) ;
   pointe → lobe gauche → creux (27–30 s). Le cœur se referme à 30 s ; carillon.
   La fumée sort de la queue, dense puis gonflant, se diluant et dérivant au vent.
6. **Disparition (30–34 s)** — l'avion s'éloigne, rapetisse et s'efface ; une étincelle marque l'endroit. Le cœur reste.

## Décisions

- La caméra suit l'avion, puis se fige pour cadrer le cœur ; décor en parallaxe.
- Son : moteur synthétisé (Web Audio, `src/moteur.js`) dont le régime suit la trajectoire.
- Le poème, s'il est renseigné dans `oeuvres/2026-12-16/oeuvre.js`, apparaît avec le cœur.
- Une page ouverte sur l'œuvre précédente bascule sur celle-ci à 23h00, après la fin de l'animation en cours.
