// Chronologie de l'animation (secondes).
(function (root) {
  const PHASES = [
    { name: 'porte', dur: 8 },
    { name: 'gros', dur: 20 },
    { name: 'affinage', dur: 30 },
    { name: 'fin', dur: 2 },
  ];
  const TOTAL = PHASES.reduce((s, p) => s + p.dur, 0);

  function at(t) {
    if (t >= TOTAL) return { phase: 'fin', p: 1, done: true };
    let start = 0;
    for (const ph of PHASES) {
      if (t < start + ph.dur) return { phase: ph.name, p: Math.max(0, t - start) / ph.dur, done: false };
      start += ph.dur;
    }
  }

  function order(cols) {
    return Array.from({ length: cols * cols }, (_, i) => i);
  }

  const api = { PHASES, TOTAL, at, order };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else (root.Muse = root.Muse || {}).timeline = api;
})(this);
