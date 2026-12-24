// Assemblage : calendrier → compte à rebours ou scène ; animation, poème, musique.
// Paramètres de test : ?now=2026-12-15T20:59:50 (horloge simulée), ?t=40 (image figée à 40 s, sans son).
// Une œuvre déjà révélée cède la place à la suivante à son heure (après la fin de l'animation en cours).
(function () {
  const M = window.Muse;
  const $ = (id) => document.getElementById(id);
  const params = new URLSearchParams(location.search);
  const loadedAt = Date.now();
  const fakeNow = params.get('now') ? new Date(params.get('now')).getTime() : null;
  const now = () => new Date(fakeNow === null ? Date.now() : fakeNow + (Date.now() - loadedAt));
  const frozenT = params.has('t') ? Number(params.get('t')) : null;
  let playing = false, nextPending = null;

  // Chaque type de scène : durée, apparition du poème, création du dessin, son.
  function animFor(oeuvre) {
    if (oeuvre.scene === 'avion') return {
      total: M.avion.TOTAL,
      poemAt: M.avion.HEART_DONE, // le poème naît avec le cœur
      create: async (canvas) => M.avion.create(canvas),
      sound: (audio) => M.moteur.play(audio, { engine: M.avion.ENGINE, chimeAt: M.avion.HEART_DONE, total: M.avion.TOTAL }),
    };
    if (oeuvre.scene === 'feu') return {
      total: M.feu.TOTAL,
      poemAt: M.feu.HEART_DONE, // le poème naît avec le cœur de feu
      create: async (canvas) => M.feu.create(canvas),
      sound: (audio) => M.feuSon.play(audio, { events: M.feu.EVENTS, total: M.feu.TOTAL, heartDone: M.feu.HEART_DONE }),
    };
    if (oeuvre.scene === 'phare') return {
      total: M.phare.TOTAL,
      poemAt: M.phare.SUN_UP, // le poème naît avec le soleil
      create: async (canvas) => M.phare.create(canvas),
      sound: (audio) => M.phareSon.play(audio, {
        events: M.phare.EVENTS, total: M.phare.TOTAL, heartDone: M.phare.HEART_DONE, sunUp: M.phare.SUN_UP, flares: M.phare.flareTimes(),
      }),
    };
    if (oeuvre.scene === 'rose') return {
      total: M.rose.TOTAL,
      poemAt: 0, // chaque lettre apparaît d'elle-même en sortant du cœur de la rose
      create: async (canvas) => M.rose.create(canvas, $('poem'), oeuvre.poem),
      sound: (audio) => M.roseSon.play(audio, { total: M.rose.TOTAL, dropFalls: M.rose.DROPS.map((d) => d.fall) }),
    };
    if (oeuvre.scene === 'lune') return {
      total: M.lune.TOTAL,
      poemAt: M.lune.POEM_AT, // le poème naît quand la lune est dégagée
      create: async (canvas) => M.lune.create(canvas),
      sound: (audio) => M.luneSon.play(audio, { total: M.lune.TOTAL, wind: M.lune.wind, clear: M.lune.EVENTS.clear, poemAt: M.lune.POEM_AT }),
    };
    if (oeuvre.scene === 'train') return {
      total: M.train.TOTAL,
      poemAt: M.train.POEM_AT, // le poème naît quand le train passe le viaduc
      create: async (canvas) => M.train.create(canvas),
      sound: (audio) => M.trainSon.play(audio, { total: M.train.TOTAL, presence: M.train.presence, whistles: M.train.EVENTS.whistles, poemAt: M.train.POEM_AT }),
    };
    if (oeuvre.scene === 'neige') return {
      total: M.neige.TOTAL,
      poemAt: M.neige.POEM_AT, // le poème naît quand les deux pistes se rejoignent
      create: async (canvas) => M.neige.create(canvas, $('poem')),
      sound: (audio) => M.neigeSon.play(audio, { total: M.neige.TOTAL, steps: M.neige.STEPS, width: M.neige.W, poemAt: M.neige.POEM_AT }),
    };
    return {
      total: M.timeline.TOTAL,
      poemAt: M.scene.FIRST_PIXEL, // le poème naît avec le premier pixel
      create: async (canvas) => M.scene.create(canvas, await loadGrids(oeuvre.photo)),
      sound: (audio) => M.music.play(audio, M.timeline.TOTAL),
    };
  }

  function goTo(next) {
    if (playing) { nextPending = next; return; }
    if (fakeNow === null) { location.reload(); return; }
    params.set('now', next.revealAt);
    location.search = params.toString();
  }

  function formatDate(iso) {
    return new Date(iso + 'T12:00:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
  }
  function formatLeft(ms) {
    const s = Math.ceil(ms / 1000);
    const pad = (n) => String(n).padStart(2, '0');
    return `${pad(Math.floor(s / 3600))} h ${pad(Math.floor(s / 60) % 60)} min ${pad(s % 60)} s`;
  }

  function route() {
    const r = M.schedule.pick(M.oeuvres || [], now());
    $('waiting').hidden = r.status !== 'waiting';
    $('none').hidden = r.status !== 'none';
    if (r.status === 'waiting') {
      $('date').textContent = formatDate(r.oeuvre.date);
      $('countdown').textContent = formatLeft(r.msLeft);
      setTimeout(route, M.schedule.nextTick(r.msLeft));
    } else if (r.status === 'ready') {
      show(r.oeuvre);
      if (r.next) setTimeout(() => goTo(r.next), Math.min(r.msToNext, 2 ** 31 - 1));
    }
  }

  function loadGrids(photo) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => {
        const size = 256, c = document.createElement('canvas');
        c.width = c.height = size;
        const ctx = c.getContext('2d');
        const side = Math.min(img.width, img.height); // recadrage carré centré
        ctx.drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, size, size);
        const data = ctx.getImageData(0, 0, size, size).data;
        const css = (g) => g.map(([r, gg, b]) => `rgb(${r},${gg},${b})`);
        resolve({
          coarse: css(M.pixelate.grid(data, size, M.scene.COARSE)),
          fine: css(M.pixelate.grid(data, size, M.scene.FINE)),
        });
      };
      img.onerror = reject;
      img.src = photo;
    });
  }

  // La rencontre est une page autonome, affichée en plein écran.
  function showFilm() {
    const film = document.createElement('iframe');
    film.src = 'rencontre/index.html' + (frozenT !== null ? `?t=${frozenT}` : '');
    film.title = 'La rencontre';
    film.className = 'film';
    document.body.appendChild(film);
  }

  async function show(oeuvre) {
    if (oeuvre.scene === 'rencontre') { showFilm(); return; }
    $('date').textContent = formatDate(oeuvre.date);
    $('poem').innerHTML = '';
    for (const line of oeuvre.poem) {
      const p = document.createElement('p');
      p.textContent = line || ' ';
      $('poem').appendChild(p);
    }
    const anim = animFor(oeuvre);
    const scene = await anim.create($('scene'));
    $('stage').hidden = false;

    if (frozenT !== null) {
      $('play').hidden = true;
      scene.draw(frozenT);
      $('poem').classList.toggle('visible', frozenT >= anim.poemAt);
      return;
    }

    scene.draw(0);
    let audio = null, music = null, raf = 0;
    $('play').addEventListener('click', () => {
      $('play').hidden = true;
      playing = true;
      cancelAnimationFrame(raf);
      if (music) music.stop();
      $('poem').classList.remove('visible');
      audio = audio || new (window.AudioContext || window.webkitAudioContext)();
      audio.resume();
      music = anim.sound(audio);
      const start = performance.now();
      const frame = () => {
        const t = (performance.now() - start) / 1000;
        scene.draw(Math.min(t, anim.total));
        if (t >= anim.poemAt) $('poem').classList.add('visible');
        if (t >= anim.total) {
          $('play').textContent = 'Revoir';
          $('play').classList.add('replay');
          $('play').hidden = false;
          playing = false;
          if (nextPending) goTo(nextPending);
          return;
        }
        raf = requestAnimationFrame(frame);
      };
      raf = requestAnimationFrame(frame);
    });
  }

  route();
})();
