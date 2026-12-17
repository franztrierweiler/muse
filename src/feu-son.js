// Son de l'œuvre du 17/12 (Web Audio) : coquille, pas, silex, flamme, flèche, détonation, grondement,
// carillon quand le cœur de feu est achevé. Les instants viennent de Muse.feu.EVENTS.
(function (root) {
  const CHIME = [1046.5, 1318.5, 1568, 2093]; // do, mi, sol, do (comme l'avion)

  function play(ctx, { events: E, total, heartDone }) {
    const t0 = ctx.currentTime + 0.05;
    const sources = [];
    const master = ctx.createGain();
    master.gain.setValueAtTime(0.18, t0);
    master.gain.setValueAtTime(0.18, t0 + total - 1);
    master.gain.linearRampToValueAtTime(0.0001, t0 + total);
    master.connect(ctx.destination);

    const noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;

    // Bruit filtré, enveloppe [t, gain] (temps relatifs au début de l'œuvre).
    function noise(type, freq, q, env, from, to) {
      const src = ctx.createBufferSource(); src.buffer = noiseBuf; src.loop = true;
      const f = ctx.createBiquadFilter(); f.type = type; f.Q.value = q;
      if (Array.isArray(freq)) { f.frequency.setValueAtTime(freq[0][1], t0 + freq[0][0]); for (const [t, v] of freq.slice(1)) f.frequency.exponentialRampToValueAtTime(v, t0 + t); } else f.frequency.value = freq;
      const g = ctx.createGain(); g.gain.setValueAtTime(0, t0);
      for (const [t, v] of env) g.gain.linearRampToValueAtTime(v, t0 + t);
      src.connect(f); f.connect(g); g.connect(master);
      src.start(t0 + from); src.stop(t0 + to);
      sources.push(src);
      return g;
    }
    function tone(type, f0, f1, t, dur, vol) {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = type;
      o.frequency.setValueAtTime(f0, t0 + t); o.frequency.exponentialRampToValueAtTime(f1, t0 + t + dur);
      g.gain.setValueAtTime(0, t0 + t); g.gain.linearRampToValueAtTime(vol, t0 + t + 0.005);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + t + dur);
      o.connect(g); g.connect(master); o.start(t0 + t); o.stop(t0 + t + dur + 0.05);
      sources.push(o);
    }
    const hit = (t, dur, v) => [[t - 0.001, 0], [t, v], [t + dur, 0]];

    // coquille qui craque
    for (const e of E.crack) noise('highpass', 2500, 0.7, hit(e, 0.08, 0.9), e - 0.01, e + 0.15);
    // pas
    for (const [a, b, c] of E.steps) {
      const env = [];
      for (let t = a; t < b; t += 1 / c) env.push(...hit(t, 0.05, 0.6));
      noise('lowpass', 400, 1, env, a - 0.01, b + 0.1);
    }
    // silex : clic et tintement
    for (const e of E.flint) { noise('highpass', 4000, 1, hit(e, 0.03, 1), e - 0.01, e + 0.06); tone('sine', 3200, 2600, e, 0.25, 0.25); }
    // allumage puis flamme portée (jusqu'à l'arrêt de l'archer), relancée par la flèche
    noise('bandpass', 900, 0.6, [[E.ignite, 0], [E.ignite + 0.3, 0.6], [E.ignite + 0.8, 0.3], [E.release + 0.5, 0.3], [E.release + 1, 0]], E.ignite, E.release + 1.1);
    noise('bandpass', 1300, 0.8, hit(E.light, 0.6, 0.7), E.light - 0.01, E.light + 0.7);
    // sifflement de la flèche
    noise('bandpass', [[E.release, 600], [E.boom, 2400]], 6, [[E.release, 0], [E.release + 0.2, 0.8], [E.boom - 0.1, 0.5], [E.boom, 0]], E.release, E.boom + 0.05);
    // détonation de l'étoile
    tone('sine', 70, 30, E.boom, 2, 0.9);
    noise('lowpass', 800, 0.7, [[E.boom - 0.001, 0], [E.boom, 1], [E.boom + 1.2, 0]], E.boom - 0.01, E.boom + 1.3);
    // grondement de l'embrasement
    const [r0, r1] = E.roar;
    noise('lowpass', 250, 0.9, [[r0, 0], [r0 + 1.5, 0.9], [r1, 0.6], [total, 0]], r0, total + 0.1);
    // carillon : le cœur est achevé
    CHIME.forEach((f, i) => tone('sine', f, f, heartDone + i * 0.22, 2.5, 0.35));

    return {
      stop() {
        const now = ctx.currentTime;
        master.gain.cancelScheduledValues(now);
        master.gain.setValueAtTime(master.gain.value, now);
        master.gain.linearRampToValueAtTime(0.0001, now + 0.3);
        for (const s of sources) { try { s.stop(now + 0.35); } catch (e) { /* déjà arrêtée */ } }
      },
    };
  }

  const api = { play };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else (root.Muse = root.Muse || {}).feuSon = api;
})(this);
