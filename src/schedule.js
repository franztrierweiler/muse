// Choisit l'œuvre à afficher selon l'heure locale.
(function (root) {
  function pick(oeuvres, now) {
    if (!oeuvres.length) return { status: 'none' };
    const t = now.getTime();
    const sorted = oeuvres.slice().sort((a, b) => new Date(a.revealAt) - new Date(b.revealAt));
    const revealed = sorted.filter((o) => new Date(o.revealAt).getTime() <= t);
    if (revealed.length) {
      const r = { status: 'ready', oeuvre: revealed[revealed.length - 1] };
      const upcoming = sorted[revealed.length]; // prochaine œuvre, pour basculer à son heure
      if (upcoming) { r.next = upcoming; r.msToNext = new Date(upcoming.revealAt).getTime() - t; }
      return r;
    }
    const next = sorted[0];
    return { status: 'waiting', oeuvre: next, msLeft: new Date(next.revealAt).getTime() - t };
  }

  // Délai jusqu'au prochain changement de seconde affichée.
  function nextTick(msLeft) {
    return msLeft % 1000 || 1000;
  }

  const api = { pick, nextTick };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else (root.Muse = root.Muse || {}).schedule = api;
})(this);
