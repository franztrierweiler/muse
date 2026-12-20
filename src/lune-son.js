// Son de l'œuvre du 20/12 (Web Audio) : ressac lointain, vent qui suit les rafales et froisse les aiguilles,
// nappe grave quand la lune se découvre, quelques notes de cloche claires et lentes quand le poème apparaît.
// Le vent et les instants viennent de Muse.lune.
(function (root) {
  // Notes de cloche [instant relatif au poème (s), fréquence] : la mineur, lent et suspendu.
  const BELLS = [[0, 659.3], [1.6, 523.3], [3.2, 587.3], [5.6, 440], [8.4, 659.3], [9.6, 784], [11.2, 587.3], [14.4, 523.3], [16, 440], [20, 329.6], [22.4, 440]];
  const PAD = [110, 164.8, 220, 261.6]; // la, mi, la, do

  function play(ctx, { total, wind, clear, poemAt }) {
    const t0 = ctx.currentTime + 0.05;
    const sources = [];
    const master = ctx.createGain();
    master.gain.setValueAtTime(0.35, t0);
    master.gain.setValueAtTime(0.35, t0 + total - 2);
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
    function noise(type, freq, q, env) {
      const src = ctx.createBufferSource(); src.buffer = noiseBuf; src.loop = true;
      const f = ctx.createBiquadFilter(); f.type = type; f.Q.value = q; f.frequency.value = freq;
      const g = ctx.createGain(); g.gain.setValueAtTime(0, t0);
      for (const [t, v] of env) g.gain.linearRampToValueAtTime(v, t0 + t);
      src.connect(f); f.connect(g); g.connect(master);
      src.start(t0); src.stop(t0 + total + 0.1);
      sources.push(src);
      return f;
    }
    const along = (fn) => { const e = []; for (let t = 0; t <= total; t += 0.1) e.push([t, fn(t)]); return e; };

    // ressac lointain
    noise('lowpass', 380, 0.7, along((t) => Math.min(1, t / 2) * (0.35 + 0.2 * Math.sin(2 * Math.PI * t / 7))));
    // vent : souffle grave et froissement des aiguilles, qui suivent les rafales
    const gust = noise('bandpass', 500, 0.6, along((t) => 0.22 * wind(t)));
    for (let t = 0; t <= total; t += 0.1) gust.frequency.linearRampToValueAtTime(380 + 420 * Math.min(1, wind(t)), t0 + t);
    noise('highpass', 4200, 0.5, along((t) => 0.06 * Math.max(0, wind(t) - 0.3)));

    // nappe : la lune se découvre
    PAD.forEach((f, i) => {
      const o = ctx.createOscillator(), g = ctx.createGain(), lp = ctx.createBiquadFilter();
      o.type = 'triangle'; o.frequency.value = f; o.detune.value = (i - 1.5) * 3;
      lp.type = 'lowpass'; lp.frequency.value = 900;
      g.gain.setValueAtTime(0, t0);
      g.gain.linearRampToValueAtTime(0, t0 + clear[0] + i * 0.7);
      g.gain.linearRampToValueAtTime(0.05, t0 + clear[1] + 2);
      g.gain.setValueAtTime(0.05, t0 + total - 3);
      g.gain.linearRampToValueAtTime(0, t0 + total);
      o.connect(lp); lp.connect(g); g.connect(master); g.connect(rev);
      o.start(t0); o.stop(t0 + total + 0.1);
      sources.push(o);
    });

    // cloches : partiels inharmoniques, longue résonance
    for (const [dt, f] of BELLS) {
      const at = t0 + poemAt + dt;
      if (at > t0 + total - 2) continue;
      for (const [k, v, d] of [[1, 0.12, 3.5], [2.76, 0.04, 1.6], [5.4, 0.02, 0.8]]) {
        const o = ctx.createOscillator(), g = ctx.createGain();
        o.type = 'sine'; o.frequency.value = f * k;
        g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(v, at + 0.005); g.gain.exponentialRampToValueAtTime(0.0001, at + d);
        o.connect(g); g.connect(master); g.connect(rev);
        o.start(at); o.stop(at + d + 0.05);
        sources.push(o);
      }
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

  const api = { play, BELLS };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else (root.Muse = root.Muse || {}).luneSon = api;
})(this);
