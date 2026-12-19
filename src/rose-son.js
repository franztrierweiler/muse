// Son de l'œuvre du 19/12 (Web Audio) : gouttes de rosée qui tombent, puis piano mélancolique
// à la manière d'une Consolation de Liszt (composition originale, pas une œuvre de Liszt) :
// arpèges à la main gauche, mélodie chantée en fa mineur qui s'éclaire en la bémol majeur quand la rose s'ouvre.
(function (root) {
  const START = 1, BAR = 3; // mesure à trois temps d'une seconde ; six croches par mesure
  // Accords de la main gauche (MIDI : basse, puis trois notes arpégées).
  const C = {
    Fm: [41, 48, 56, 60], Db: [37, 44, 53, 56], C7: [36, 43, 52, 58], Bbm: [34, 41, 49, 53],
    C7b9: [36, 46, 52, 61], Bbm6: [34, 41, 49, 55], G7b5: [43, 49, 53, 58], Ab: [44, 51, 60, 63],
    Eb7: [39, 46, 55, 61], Dbm: [37, 44, 52, 56], AbEnd: [32, 44, 51, 60],
  };
  // Une mesure : accord, mélodie [temps, note, durée en temps].
  const BARS = [
    ['Fm', []],
    ['Fm', [[2, 72, 1]]],
    ['Db', [[0, 72, 2], [2, 73, 1]]],
    ['C7', [[0, 72, 1.5], [1.5, 70, 0.5], [2, 67, 1]]],
    ['Fm', [[0, 68, 2.5], [2.5, 67, 0.5]]],
    ['Bbm', [[0, 65, 1], [1, 73, 2]]],
    ['C7b9', [[0, 72, 1], [1, 73, 0.5], [1.5, 72, 0.5], [2, 70, 0.5], [2.5, 67, 0.5]]],
    ['Fm', [[0, 65, 3]]],
    ['Db', [[0, 77, 2], [2, 75, 1]]],
    ['Bbm6', [[0, 73, 1], [1, 72, 1], [2, 73, 1]]],
    ['G7b5', [[0, 77, 1], [1, 75, 1], [2, 73, 1]]],
    ['C7', [[0, 72, 1], [1, 76, 1], [2, 79, 1]]],
    ['Ab', [[0, 80, 2], [2, 79, 0.5], [2.5, 77, 0.5]]],
    ['Db', [[0, 77, 1], [1, 75, 1], [2, 73, 1]]],
    ['Eb7', [[0, 73, 1], [1, 72, 0.5], [1.5, 70, 0.5], [2, 79, 1]]],
    ['Ab', [[0, 80, 3]]],
    ['Db', [[0, 77, 2], [2, 80, 1]]],
    ['Dbm', [[0, 76, 2], [2, 75, 1]]],
    ['Eb7', [[0, 72, 1], [1, 73, 1], [2, 70, 1]]],
  ];
  const ARP = [0, 1, 2, 3, 2, 1];
  const rnd = (i) => { const s = Math.sin(i * 91.7 + 17.3) * 43758.5453; return s - Math.floor(s); };

  // Partition complète : [{ t, midi, vel, dur }] (s), avec un léger rubato déterministe.
  function score() {
    const out = [];
    const hum = (i) => (rnd(i) - 0.5) * 0.03;
    BARS.forEach(([chord, melody], b) => {
      const t0 = START + b * BAR, swell = b >= 8 && b < 16 ? 1.3 : b >= 16 ? 1.1 : 1;
      const notes = C[chord];
      ARP.forEach((k, j) => out.push({ t: t0 + j * 0.5 + hum(b * 10 + j), midi: notes[k], vel: (j ? 0.1 : 0.16) * swell, dur: BAR - j * 0.5 + 0.3 }));
      for (const [beat, midi, dur] of melody) {
        const t = t0 + beat + hum(b * 10 + beat * 3 + 5);
        out.push({ t, midi, vel: 0.3 * swell, dur });
        if (b >= 12 && b < 16) out.push({ t, midi: midi - 12, vel: 0.15 * swell, dur }); // octave, plus de chair
      }
    });
    // dernière mesure : la bémol majeur, accord roulé de bas en haut, tenu.
    const tEnd = START + BARS.length * BAR;
    C.AbEnd.forEach((m, j) => out.push({ t: tEnd + j * 0.08, midi: m, vel: 0.14, dur: 5 }));
    [56, 60, 63, 68].forEach((m, j) => out.push({ t: tEnd + 0.4 + j * 0.14, midi: m, vel: 0.2 + 0.03 * j, dur: 5 }));
    return out;
  }

  function play(ctx, { total, dropFalls }) {
    const t0 = ctx.currentTime + 0.05;
    const sources = [];
    const master = ctx.createGain();
    master.gain.setValueAtTime(0.5, t0);
    master.gain.setValueAtTime(0.5, t0 + total - 2);
    master.gain.linearRampToValueAtTime(0.0001, t0 + total);
    master.connect(ctx.destination);

    // réverbération de salle : réponse impulsionnelle de bruit décroissant
    const rev = ctx.createConvolver(), len = ctx.sampleRate * 3;
    const ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3); }
    rev.buffer = ir;
    const wet = ctx.createGain(); wet.gain.value = 0.35;
    const dry = ctx.createGain(); dry.gain.value = 0.8;
    rev.connect(wet); wet.connect(master); dry.connect(master);

    // timbre de piano : partiels décroissants, deux cordes légèrement désaccordées, filtre qui s'assombrit
    const H = [0, 1, 0.55, 0.3, 0.22, 0.12, 0.08, 0.05, 0.03];
    const wave = ctx.createPeriodicWave(new Float32Array(H.length), new Float32Array(H));
    function piano({ t, midi, vel, dur }) {
      const at = t0 + t, f = 440 * Math.pow(2, (midi - 69) / 12);
      const decay = 0.6 + 2.2 * (1 - (midi - 30) / 60);
      const g = ctx.createGain(), flt = ctx.createBiquadFilter();
      flt.type = 'lowpass';
      flt.frequency.setValueAtTime(Math.min(12000, f * 8), at);
      flt.frequency.exponentialRampToValueAtTime(Math.max(f * 1.5, 250), at + 2.5);
      g.gain.setValueAtTime(0, at);
      g.gain.linearRampToValueAtTime(vel, at + 0.006);
      g.gain.setTargetAtTime(0, at + 0.006, decay);
      g.gain.setTargetAtTime(0, at + dur, 0.12); // étouffoir
      flt.connect(g); g.connect(dry); g.connect(rev);
      for (const cents of [-2, 2]) {
        const o = ctx.createOscillator();
        o.setPeriodicWave(wave); o.frequency.value = f; o.detune.value = cents;
        o.connect(flt); o.start(at); o.stop(at + dur + 0.8);
        sources.push(o);
      }
    }
    for (const n of score()) piano(n);

    // gouttes de rosée : « ploc » cristallin quand chacune se détache, chacune à sa hauteur
    for (const [n, fall] of dropFalls.entries()) for (const [dt, f, v] of [[0, 2600, 0.12], [0.09, 3300, 0.05]]) {
      const o = ctx.createOscillator(), g = ctx.createGain(), at = t0 + fall + dt, f0 = f * [1, 1.15, 0.9][n % 3];
      o.type = 'sine';
      o.frequency.setValueAtTime(f0, at); o.frequency.exponentialRampToValueAtTime(f0 * 0.55, at + 0.12);
      g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(v, at + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, at + 0.25);
      o.connect(g); g.connect(dry); g.connect(rev); o.start(at); o.stop(at + 0.3);
      sources.push(o);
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

  const api = { play, score, START, BAR };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else (root.Muse = root.Muse || {}).roseSon = api;
})(this);
