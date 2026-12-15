# Première œuvre — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Une page `index.html` qui, à partir du 15/12/2026 21h00, joue une animation d'une minute : porte, artiste, collage de pixels, poème, Nocturne de Chopin.

**Architecture:** Scripts classiques (pas de modules ES : ils échouent en `file://`) attachés à `window.Muse`, et exportés via `module.exports` quand `module` existe, pour les tests Node. La photo est embarquée en data URL dans un script, sinon `getImageData` échoue en `file://` (canevas « tainted »). Logique pure (calendrier, échantillonnage, chronologie) testée ; rendu et son vérifiés à l'œil et à l'oreille.

**Tech Stack:** HTML, Canvas 2D, Web Audio, Node 24 (`node --test`) pour les tests.

**Spec:** `docs/superpowers/specs/2026-12-15-premiere-oeuvre-design.md`

## Global Constraints

- Ouverture par double-clic sur `index.html`, sans serveur ni dépendance.
- Révélation : `2026-12-15T21:00:00` heure locale.
- Durées : porte ≈ 8 s, gros pixels ≈ 20 s, affinage ≈ 30 s, fin ≈ 2 s ; total 60 s.
- Grille : 16 blocs de large (forte) → 64 blocs de large (moyenne). Photo carrée.
- Tableau ≈ 3 × la hauteur de l'artiste.
- Musique : début du Nocturne op. 9 n° 2 (mi bémol majeur), lent, doux, sur 60 s.
- Poème : provisoire (`« Poème à venir »`) jusqu'à réception du texte.

## Review Focus

- Ouverture avant 21h00 : compte à rebours, aucune image visible ; à 21h00 pile, bascule sans recharger.
- Ouverture un autre jour sans œuvre : message neutre, pas d'erreur.
- Ouverture après le 15/12 : l'œuvre la plus récente déjà révélée reste accessible.
- Clic répété sur « Découvrir » ou relance : une seule animation et une seule musique à la fois.
- Fenêtre étroite (téléphone) : scène et poème redimensionnés, rien coupé.

---

### Task 1: Œuvre embarquée et calendrier

**Files:**
- Create: `tools/embed-oeuvre.js`, `oeuvres/2026-12-15/photo.png`, `oeuvres/2026-12-15/oeuvre.js` (généré), `src/schedule.js`
- Test: `tests/schedule.test.js`

**Interfaces:**
- Produces: `Muse.oeuvres: Array<{date: 'AAAA-MM-JJ', revealAt: 'AAAA-MM-JJTHH:MM:SS', photo: dataURL, poem: string[]}>` ; `Muse.schedule.pick(oeuvres, now: Date) -> {status: 'ready', oeuvre} | {status: 'waiting', oeuvre, msLeft} | {status: 'none'}`.

- [ ] **Step 1:** Tests `pick` : avant `revealAt` du seul élément → `waiting` avec `msLeft` exact ; à `revealAt` pile → `ready` ; le 16/12 → `ready` (la plus récente révélée) ; liste vide → `none` ; deux œuvres, la seconde future → `ready` sur la première.
- [ ] **Step 2:** `node --test tests/` → FAIL.
- [ ] **Step 3:** Implémenter `src/schedule.js` (dates interprétées en heure locale : `new Date('2026-12-15T21:00:00')`).
- [ ] **Step 4:** `node --test tests/` → PASS.
- [ ] **Step 5:** `tools/embed-oeuvre.js <dossier>` : lit `photo.png` et `poem.txt` (optionnel), écrit `oeuvre.js` qui pousse l'objet dans `window.Muse.oeuvres`. Copier la photo, lancer le script, vérifier que `oeuvre.js` contient `data:image/png;base64,`.
- [ ] **Step 6:** Commit.

### Task 2: Échantillonnage en pixels

**Files:**
- Create: `src/pixelate.js`
- Test: `tests/pixelate.test.js`

**Interfaces:**
- Produces: `Muse.pixelate.grid(data: Uint8ClampedArray, size: number, cols: number) -> Array<[r,g,b]>` (ligne par ligne, `cols × cols`, couleur moyenne de chaque bloc d'une image carrée `size × size`).

- [ ] **Step 1:** Tests : image 4×4 moitié gauche rouge / droite bleue, `cols=2` → `[[255,0,0],[0,0,255],[255,0,0],[0,0,255]]` ; image 4×4 uniforme gris, `cols=1` → `[[128,128,128]]` ; `size` non divisible (5, `cols=2`) → 4 couleurs, sans exception.
- [ ] **Step 2:** FAIL. **Step 3:** implémenter. **Step 4:** PASS. **Step 5:** Commit.

### Task 3: Chronologie

**Files:**
- Create: `src/timeline.js`
- Test: `tests/timeline.test.js`

**Interfaces:**
- Produces: `Muse.timeline.PHASES = [{name:'porte',dur:8},{name:'gros',dur:20},{name:'affinage',dur:30},{name:'fin',dur:2}]` ; `Muse.timeline.at(t: seconds) -> {phase: string, p: 0..1, done: boolean}` ; `Muse.timeline.order(cols: number) -> Array<index>` (ordre de collage : de haut en bas, rangée par rangée).

- [ ] **Step 1:** Tests : `at(0)` → `porte`, p 0 ; `at(8)` → `gros`, p 0 ; `at(18)` → `gros`, p 0.5 ; `at(58)` → `fin` ; `at(61)` → `done: true` ; `at(-1)` → `porte`, p 0 ; `order(2)` → `[0,1,2,3]`.
- [ ] **Step 2:** FAIL. **Step 3:** implémenter. **Step 4:** PASS. **Step 5:** Commit.

### Task 4: Scène dessinée

**Files:**
- Create: `src/scene.js`

**Interfaces:**
- Consumes: `timeline.at`, `pixelate.grid` (grilles 16 et 64 précalculées).
- Produces: `Muse.scene.create(canvas, grids: {coarse, fine}) -> {draw(t: seconds)}`.

Mise en page (canevas logique 480×360, mis à l'échelle CSS sans lissage) : cadre carré à droite (≈ 240 px), porte marron ornée (panneaux, poignée dorée, arche) à gauche au fond, artiste ≈ 80 px de haut (béret, blouse), échelle appuyée au mur.
- **porte** : la porte s'ouvre (largeur du battant décroît), l'artiste sort avec une pile de carrés colorés et marche vers le cadre.
- **gros** : les blocs 16×16 apparaissent dans l'ordre `order(16)` ; tant que la rangée courante est au-dessus de sa portée, il est sur l'échelle (va la chercher au début de la phase) ; le bras se lève à chaque collage.
- **affinage** : ciseaux en main ; les blocs 64×64 remplacent les gros, de haut en bas, par paquets ; même logique d'échelle.
- **fin** : l'artiste descend, recule de quelques pas, face au tableau.

- [ ] **Step 1:** Implémenter.
- [ ] **Step 2:** Vérifier dans le navigateur avec `?t=0`, `?t=12`, `?t=40`, `?t=59` (paramètre de débogage figeant le temps) et un défilement complet.
- [ ] **Step 3:** Commit.

### Task 5: Musique

**Files:**
- Create: `src/music.js`

**Interfaces:**
- Produces: `Muse.music.play(ctx: AudioContext, duration: 60) -> {stop()}`.

Transcription du thème de la main droite et des basses arpégées des 4 premières mesures (12/8, mi bémol majeur), répétées ou étirées pour 60 s (≈ 40 noires/min). Timbre : 2 oscillateurs (sinus + triangle léger), enveloppe attaque 10 ms / décroissance exponentielle 1,5 s, gain maître 0,15, fondu final 3 s.

- [ ] **Step 1:** Implémenter.
- [ ] **Step 2:** Écouter : mélodie reconnaissable, aucun clic audible, s'arrête à 60 s.
- [ ] **Step 3:** Commit.

### Task 6: Page et assemblage

**Files:**
- Create: `index.html`, `src/main.js`, `style.css`

**Interfaces:**
- Consumes: tout ce qui précède.

États : `waiting` → compte à rebours (h, min, s), recalculé chaque seconde, bascule seule vers `ready` ; `ready` → bouton « Découvrir » ; clic → bouton masqué, `AudioContext` créé, animation `requestAnimationFrame`, poème en fondu sous le tableau à partir de la phase `gros` ; à la fin, bouton « Revoir ». `none` → « Aucune œuvre aujourd'hui. » Paramètre `?now=2026-12-15T21:00:00` pour tester la bascule.

- [ ] **Step 1:** Implémenter.
- [ ] **Step 2:** Vérifier les 5 cas de Review Focus dans le navigateur (`?now=` et fenêtre étroite).
- [ ] **Step 3:** `node --test tests/` → PASS. Commit.
