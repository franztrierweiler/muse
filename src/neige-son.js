// Son de l'œuvre du 24/12 (Web Audio) : vent feutré, crissement de la neige à chaque pas, boîte à musique
// (mélodie originale) à partir du poème. Les instants des pas viennent de Muse.neige.
(function (root) {
  // Mélodie [instant relatif au poème (s), fréquence] : sol majeur, à trois temps, ralentie à la fin.
  const NOTES = [
    [0, 587.3], [0.7, 784], [1.4, 987.8], [2.1, 880], [3.5, 784], [4.2, 659.3], [4.9, 784], [5.6, 587.3],
    [7, 523.3], [7.7, 659.3], [8.4, 784], [9.1, 740], [10.5, 880], [11.2, 587.3],
    [12.6, 587.3], [13.3, 784], [14, 987.8], [14.7, 1174.7], [16.1, 987.8], [17, 880], [18.1, 740], [19.4, 784],
  ];
  const BASS = [[0, 196], [2.1, 146.8], [4.2, 130.8], [5.6, 196], [7, 130.8], [9.1, 146.8], [12.6, 196], [14.7, 164.8], [17, 146.8], [19.4, 196]];

  function play(ctx, { total, steps, width, poemAt }) {
    const t0 = ctx.currentTime + 0.05;
    const sources = [];
    const master = ctx.createGain();
    master.gain.setValueAtTime(0.5, t0);
    master.gain.setValueAtTime(0.5, t0 + total - 2);
    master.gain.linearRampToValueAtTime(0.0001, t0 + total);
    master.connect(ctx.destination);

    const rev = ctx.createConvolver(), len = ctx.sampleRate * 2.5;
    const ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3); }
    rev.buffer = ir;
    const wet = ctx.createGain(); wet.gain.value = 0.35; rev.connect(wet); wet.connect(master);

    const noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const nd = noiseBuf.getChannelData(0);
    for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
    function noise(type, freq, q, at, end, out) {
      const src = ctx.createBufferSource(); src.buffer = noiseBuf; src.loop = true;
      const f = ctx.createBiquadFilter(); f.type = type; f.Q.value = q; f.frequency.value = freq;
      const g = ctx.createGain(); g.gain.setValueAtTime(0, at);
      src.connect(f); f.connect(g); g.connect(out);
      src.start(at, Math.random()); src.stop(end);
      sources.push(src);
      return g;
    }

    // vent étouffé par la neige
    const wind = noise('lowpass', 320, 0.7, t0, t0 + total + 0.1, master);
    for (let t = 1; t <= total; t += 1) wind.gain.linearRampToValueAtTime(0.09 + 0.05 * Math.sin(t * 0.45) + 0.02 * Math.sin(t * 1.1), t0 + t);

    // pas : la neige se tasse en quelques grains ; plus faible au loin, placé à gauche ou à droite
    for (const s of steps) {
      const pan = ctx.createStereoPanner(), at = t0 + s.at;
      pan.pan.value = Math.max(-0.8, Math.min(0.8, (s.x / width) * 2 - 1));
      pan.connect(master);
      for (let k = 0; k < 4; k++) {
        const a = at + k * 0.028 + Math.random() * 0.01;
        const g = noise('bandpass', (s.who ? 2300 : 1700) + 500 * Math.random(), 1.4, a, a + 0.08, pan);
        g.gain.linearRampToValueAtTime(0.3 * s.s * s.s * (1 - k * 0.18), a + 0.006);
        g.gain.exponentialRampToValueAtTime(0.0001, a + 0.065);
      }
    }

    function tone(f, at, v, d) {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = 'sine'; o.frequency.value = f;
      g.gain.setValueAtTime(0, at);
      g.gain.linearRampToValueAtTime(v, at + 0.005);
      g.gain.exponentialRampToValueAtTime(0.0001, at + d);
      o.connect(g); g.connect(master); g.connect(rev);
      o.start(at); o.stop(at + d + 0.05);
      sources.push(o);
    }
    // boîte à musique : fondamentale, octave, partiel métallique bref
    for (const [dt, f] of NOTES) for (const [k, v, d] of [[1, 0.15, 2.4], [2, 0.05, 1.2], [5.4, 0.018, 0.25]]) tone(f * k, t0 + poemAt + dt, v, d);
    for (const [dt, f] of BASS) tone(f, t0 + poemAt + dt, 0.12, 3);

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

  const api = { play, NOTES };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else (root.Muse = root.Muse || {}).neigeSon = api;
})(this);
