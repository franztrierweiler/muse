// Assemblage : calendrier → compte à rebours ou scène ; animation, poème, musique.
// Paramètres de test : ?now=2026-12-15T20:59:50 (horloge simulée), ?t=40 (image figée à 40 s, sans son).
(function () {
  const M = window.Muse;
  const $ = (id) => document.getElementById(id);
  const params = new URLSearchParams(location.search);
  const loadedAt = Date.now();
  const fakeNow = params.get('now') ? new Date(params.get('now')).getTime() : null;
  const now = () => new Date(fakeNow === null ? Date.now() : fakeNow + (Date.now() - loadedAt));
  const frozenT = params.has('t') ? Number(params.get('t')) : null;
  const POEM_AT = M.scene.FIRST_PIXEL; // le poème naît avec le premier pixel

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

  async function show(oeuvre) {
    $('date').textContent = formatDate(oeuvre.date);
    $('poem').innerHTML = '';
    for (const line of oeuvre.poem) {
      const p = document.createElement('p');
      p.textContent = line || ' ';
      $('poem').appendChild(p);
    }
    const grids = await loadGrids(oeuvre.photo);
    const scene = M.scene.create($('scene'), grids);
    $('stage').hidden = false;

    if (frozenT !== null) {
      $('play').hidden = true;
      scene.draw(frozenT);
      $('poem').classList.toggle('visible', frozenT >= POEM_AT);
      return;
    }

    scene.draw(0);
    let audio = null, music = null, raf = 0;
    $('play').addEventListener('click', () => {
      $('play').hidden = true;
      cancelAnimationFrame(raf);
      if (music) music.stop();
      $('poem').classList.remove('visible');
      audio = audio || new (window.AudioContext || window.webkitAudioContext)();
      audio.resume();
      music = M.music.play(audio, M.timeline.TOTAL);
      const start = performance.now();
      const frame = () => {
        const t = (performance.now() - start) / 1000;
        scene.draw(Math.min(t, M.timeline.TOTAL));
        if (t >= POEM_AT) $('poem').classList.add('visible');
        if (M.timeline.at(t).done) {
          $('play').textContent = 'Revoir';
          $('play').classList.add('replay');
          $('play').hidden = false;
          return;
        }
        raf = requestAnimationFrame(frame);
      };
      raf = requestAnimationFrame(frame);
    });
  }

  route();
})();
