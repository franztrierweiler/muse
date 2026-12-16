// Son de l'avion : moteur à hélice synthétisé (Web Audio) suivant un profil [t, Hz, volume],
// et un carillon quand le cœur est achevé.
(function (root) {
  const CHIME = [1046.5, 1318.5, 1568, 2093]; // do, mi, sol, do

  function bell(ctx, out, f, t) {
    const env = ctx.createGain(), o = ctx.createOscillator();
    env.gain.setValueAtTime(0, t);
    env.gain.linearRampToValueAtTime(0.35, t + 0.01);
    env.gain.exponentialRampToValueAtTime(0.0005, t + 2.5);
    o.type = 'sine'; o.frequency.value = f;
    o.connect(env); env.connect(out);
    o.start(t); o.stop(t + 2.6);
  }

  function play(ctx, { engine, chimeAt, total }) {
    const t0 = ctx.currentTime + 0.05;
    const master = ctx.createGain();
    master.gain.setValueAtTime(0.18, t0);
    master.gain.setValueAtTime(0.18, t0 + total - 1);
    master.gain.linearRampToValueAtTime(0.0001, t0 + total);
    master.connect(ctx.destination);

    // ronflement : dent de scie + carré à l'octave basse, filtrés, battus au rythme de l'hélice
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass'; filter.frequency.value = 700; filter.Q.value = 1;
    const beat = ctx.createGain(); beat.gain.value = 0.65;
    const vol = ctx.createGain();
    const saw = ctx.createOscillator(), sq = ctx.createOscillator(), lfo = ctx.createOscillator();
    saw.type = 'sawtooth'; sq.type = 'square'; lfo.type = 'sine';
    const sqGain = ctx.createGain(); sqGain.gain.value = 0.4;
    const lfoGain = ctx.createGain(); lfoGain.gain.value = 0.35;
    saw.connect(filter); sq.connect(sqGain); sqGain.connect(filter);
    lfo.connect(lfoGain); lfoGain.connect(beat.gain);
    filter.connect(beat); beat.connect(vol); vol.connect(master);

    const [, f0, v0] = engine[0];
    saw.frequency.setValueAtTime(f0, t0); sq.frequency.setValueAtTime(f0 * 0.505, t0);
    lfo.frequency.setValueAtTime(f0 / 4, t0); vol.gain.setValueAtTime(v0, t0);
    for (const [t, f, v] of engine.slice(1)) {
      saw.frequency.linearRampToValueAtTime(f, t0 + t);
      sq.frequency.linearRampToValueAtTime(f * 0.505, t0 + t);
      lfo.frequency.linearRampToValueAtTime(f / 4, t0 + t);
      vol.gain.linearRampToValueAtTime(v, t0 + t);
    }
    for (const o of [saw, sq, lfo]) { o.start(t0); o.stop(t0 + total + 0.1); }

    CHIME.forEach((f, i) => bell(ctx, master, f, t0 + chimeAt + i * 0.22));

    return {
      stop() {
        const now = ctx.currentTime;
        master.gain.cancelScheduledValues(now);
        master.gain.setValueAtTime(master.gain.value, now);
        master.gain.linearRampToValueAtTime(0.0001, now + 0.3);
        for (const o of [saw, sq, lfo]) o.stop(now + 0.35);
      },
    };
  }

  const api = { play };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else (root.Muse = root.Muse || {}).moteur = api;
})(this);
