// Son de l'œuvre du 18/12 (Web Audio) : ressac, allumage de la lampe, souffle à chaque éclat du faisceau,
// corne de brume, nappe de l'aube, éclat du soleil, mouettes, carillon quand le cœur est achevé.
// Les instants viennent de Muse.phare.
(function (root) {
  const CHIME = [1046.5, 1318.5, 1568, 2093]; // do, mi, sol, do (comme les autres œuvres)
  const DAWN_CHORD = [130.8, 196, 261.6, 329.6]; // do, sol, do, mi

  function play(ctx, { events: E, total, heartDone, sunUp, flares }) {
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
      const f = ctx.createBiquadFilter(); f.type = type; f.Q.value = q; f.frequency.value = freq;
      const g = ctx.createGain(); g.gain.setValueAtTime(0, t0);
      for (const [t, v] of env) g.gain.linearRampToValueAtTime(v, t0 + t);
      src.connect(f); f.connect(g); g.connect(master);
      src.start(t0 + from); src.stop(t0 + to);
      sources.push(src);
    }
    // Oscillateur, enveloppe [t, gain], filtre passe-bas optionnel.
    function osc(type, f0, f1, env, from, to, cutoff) {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = type;
      o.frequency.setValueAtTime(f0, t0 + from); o.frequency.exponentialRampToValueAtTime(f1, t0 + to);
      g.gain.setValueAtTime(0, t0);
      for (const [t, v] of env) g.gain.linearRampToValueAtTime(v, t0 + t);
      let out = o;
      if (cutoff) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = cutoff; o.connect(f); out = f; }
      out.connect(g); g.connect(master); o.start(t0 + from); o.stop(t0 + to + 0.05);
      sources.push(o);
    }
    const hit = (t, dur, v) => [[t - 0.001, 0], [t, v], [t + dur, 0]];

    // ressac : houle lente du bruit grave, déferlante sur le rocher toutes les ~5 s
    const swell = [];
    for (let t = 0; t <= total; t += 0.25) swell.push([t, Math.min(1, t / 2) * (0.35 + 0.25 * Math.sin(2 * Math.PI * t / 5))]);
    noise('lowpass', 450, 0.7, swell, 0, total + 0.1);
    const surf = [];
    for (let t = 2.5; t < total; t += 5) surf.push([t, 0], [t + 0.6, 0.25], [t + 2, 0]);
    noise('highpass', 1800, 0.5, surf, 0, total + 0.1);
    // allumage de la lampe
    noise('highpass', 3000, 1, hit(E.ignite, 0.04, 0.8), E.ignite - 0.01, E.ignite + 0.1);
    osc('sine', 220, 220, [[E.ignite, 0], [E.ignite + 0.4, 0.06], [E.lampOff[1], 0.06], [E.lampOff[1] + 0.5, 0]], E.ignite, E.lampOff[1] + 0.6);
    // souffle à chaque éclat face au spectateur
    for (const f of flares) noise('bandpass', 700, 0.8, [[f - 0.6, 0], [f, 0.25], [f + 0.6, 0]], f - 0.7, f + 0.7);
    // corne de brume : deux tons graves
    const h = E.horn, horn = [[h, 0], [h + 0.25, 0.5], [h + 2.4, 0.45], [h + 3, 0]];
    osc('sawtooth', 98, 96, horn, h, h + 3.1, 500);
    osc('sawtooth', 147, 144, horn.map(([t, v]) => [t, v * 0.6]), h, h + 3.1, 500);
    // nappe de l'aube
    const [d0] = E.dawn;
    DAWN_CHORD.forEach((f, i) => osc('triangle', f, f, [[d0 + i * 0.8, 0], [sunUp + 2, 0.12], [total - 1, 0.08], [total, 0]], d0 + i * 0.8, total));
    // le soleil jaillit
    noise('highpass', 5000, 0.5, [[sunUp - 1.5, 0], [sunUp, 0.5], [sunUp + 2, 0]], sunUp - 1.6, sunUp + 2.1);
    // mouettes
    for (const g of E.gulls) { osc('sine', 1900, 1250, [[g, 0], [g + 0.03, 0.18], [g + 0.25, 0]], g, g + 0.3); osc('sine', 1700, 1150, [[g + 0.3, 0], [g + 0.33, 0.14], [g + 0.5, 0]], g + 0.3, g + 0.55); }
    // carillon : le cœur est achevé
    CHIME.forEach((f, i) => { const t = heartDone + i * 0.22; osc('sine', f, f, [[t, 0], [t + 0.005, 0.35], [t + 2.5, 0]], t, t + 2.5); });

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
  else (root.Muse = root.Muse || {}).phareSon = api;
})(this);
