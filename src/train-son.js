// Son de l'œuvre du 22/12 (Web Audio) : grillons, roulement et battement des rails qui enflent puis s'éloignent,
// deux coups de sifflet lointains, mélodie lente et originale quand le poème apparaît.
// La présence du train et les instants viennent de Muse.train.
(function (root) {
  // Mélodie [instant relatif au poème (s), fréquence] : ré majeur, notes espacées.
  const NOTES = [[0, 370], [1.8, 293.7], [3.6, 493.9], [6.3, 440], [9, 329.6], [10.8, 370], [13.5, 246.9], [16.2, 329.6], [18.9, 293.7], [21.6, 440]];
  const BEAT = 1.15; // s entre deux passages de joint de rail

  // Instants des chocs « ta-tam, ta-tam » sur les joints de rail.
  function clacks(total) {
    const out = [];
    for (let t = 2; t < total - 1.5; t += BEAT) for (const d of [0, 0.13, 0.42, 0.55]) out.push(t + d);
    return out;
  }

  function play(ctx, { total, presence, whistles, poemAt }) {
    const t0 = ctx.currentTime + 0.05;
    const sources = [];
    const master = ctx.createGain();
    master.gain.setValueAtTime(0.4, t0);
    master.gain.setValueAtTime(0.4, t0 + total - 2);
    master.gain.linearRampToValueAtTime(0.0001, t0 + total);
    master.connect(ctx.destination);

    const rev = ctx.createConvolver(), len = ctx.sampleRate * 3;
    const ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.5); }
    rev.buffer = ir;
    const wet = ctx.createGain(); wet.gain.value = 0.5; rev.connect(wet); wet.connect(master);

    const noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const nd = noiseBuf.getChannelData(0);
    for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
    function noise(type, freq, q, at, end) {
      const src = ctx.createBufferSource(); src.buffer = noiseBuf; src.loop = true;
      const f = ctx.createBiquadFilter(); f.type = type; f.Q.value = q; f.frequency.value = freq;
      const g = ctx.createGain(); g.gain.setValueAtTime(0, at);
      src.connect(f); f.connect(g); g.connect(master);
      src.start(at, Math.random()); src.stop(end);
      sources.push(src);
      return g;
    }

    // roulement continu, grave et médium
    for (const [freq, v] of [[160, 0.9], [420, 0.22]]) {
      const g = noise('lowpass', freq, 0.6, t0, t0 + total + 0.1);
      for (let t = 0; t <= total; t += 0.2) g.gain.linearRampToValueAtTime(v * presence(t), t0 + t);
    }
    // battement des rails
    for (const t of clacks(total)) {
      const p = presence(t);
      if (p < 0.02) continue;
      const g = noise('bandpass', 700, 1.6, t0 + t, t0 + t + 0.12);
      g.gain.linearRampToValueAtTime(0.5 * p, t0 + t + 0.006);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + t + 0.1);
      g.connect(rev);
    }

    function tone(type, f, at, env, out) {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = type; o.frequency.setValueAtTime(f, at);
      g.gain.setValueAtTime(0, at);
      for (const [dt, v] of env) g.gain.linearRampToValueAtTime(v, at + dt);
      o.connect(g); for (const n of out) g.connect(n);
      o.start(at); o.stop(at + env[env.length - 1][0] + 0.05);
      sources.push(o);
      return o;
    }
    // sifflet : accord étouffé par la distance, un peu plus grave quand le train s'éloigne
    whistles.forEach((w, i) => {
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 900; lp.connect(rev);
      for (const [dt, d] of [[0, 0.7], [1, 1.6]]) for (const f of [311, 370, 466]) {
        const f0 = f * (i ? 0.94 : 1), at = t0 + w + dt;
        const o = tone('triangle', f0, at, [[0.12, 0.09], [d, 0.08], [d + 0.35, 0]], [lp]);
        o.frequency.linearRampToValueAtTime(f0 * 0.98, at + d + 0.35);
      }
    });
    // grillons, couverts par le passage du train
    for (let t = 0.5; t < total - 2; t += 1.4) for (let k = 0; k < 3; k++) {
      const v = 0.012 * (1 - 0.8 * presence(t));
      tone('sine', 4300, t0 + t + k * 0.07, [[0.01, v], [0.03, v], [0.045, 0]], [master]);
    }
    // mélodie : fondamentale douce et octave légère
    for (const [dt, f] of NOTES) for (const [k, v, d] of [[1, 0.16, 3.2], [2, 0.04, 1.4]]) {
      tone('sine', f * k, t0 + poemAt + dt, [[0.02, v], [d * 0.3, v * 0.4], [d, 0]], [master, rev]);
    }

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

  const api = { play, NOTES, clacks };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else (root.Muse = root.Muse || {}).trainSon = api;
})(this);
