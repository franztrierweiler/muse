// Début du Nocturne op. 9 n° 2 de Chopin (mi bémol majeur, 12/8), synthétisé, étiré sur ~60 s.
(function (root) {
  const SEMI = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  function midi(name) { // ex. 'Eb5', 'Bb4', 'C6'
    const m = /^([A-G])(b?)(\d)$/.exec(name);
    return 12 * (Number(m[3]) + 1) + SEMI[m[1]] - (m[2] ? 1 : 0);
  }
  const freq = (n) => 440 * Math.pow(2, (midi(n) - 69) / 12);

  // Main droite : [note, durée en croches]. Mesures de 12 croches.
  const PHRASE = [
    ['G5', 4], ['F5', 1], ['G5', 1], ['F5', 3], ['Eb5', 3],
    ['Bb4', 3], ['G5', 3], ['C5', 1], ['C6', 3], ['Bb5', 2],
    ['G5', 1], ['Ab5', 1], ['G5', 1], ['F5', 3], ['G5', 3], ['D5', 1], ['Eb5', 1], ['F5', 1],
  ];
  const MELODY = [['Bb4', 1], ...PHRASE, ['Eb5', 11], ['Bb4', 1], ...PHRASE, ['Eb5', 12]];

  // Main gauche : un accord par groupe de 3 croches (basse puis deux notes).
  const CHORDS = {
    Eb: ['Eb2', 'G3', 'Bb3'], Ab: ['Ab2', 'C4', 'Eb4'], Bb7: ['Bb1', 'F3', 'Ab3'], Cm: ['C3', 'G3', 'Eb4'],
  };
  const BAR_CHORDS = [
    ['Eb', 'Eb', 'Eb', 'Eb'], ['Eb', 'Cm', 'Ab', 'Ab'], ['Bb7', 'Bb7', 'Bb7', 'Bb7'], ['Eb', 'Eb', 'Bb7', 'Bb7'],
    ['Eb', 'Eb', 'Eb', 'Eb'], ['Eb', 'Cm', 'Ab', 'Ab'], ['Bb7', 'Bb7', 'Bb7', 'Bb7'], ['Eb', 'Eb', 'Eb', 'Eb'],
  ];
  const TOTAL_EIGHTHS = 1 + 12 * BAR_CHORDS.length;

  function tone(ctx, out, f, t, dur, vol) {
    const env = ctx.createGain();
    env.gain.setValueAtTime(0, t);
    env.gain.linearRampToValueAtTime(vol, t + 0.01);
    env.gain.exponentialRampToValueAtTime(0.0005, t + Math.max(dur, 1.5));
    env.connect(out);
    [['sine', 1], ['triangle', 0.25]].forEach(([type, g]) => {
      const o = ctx.createOscillator(), og = ctx.createGain();
      o.type = type; o.frequency.value = f; og.gain.value = g;
      o.connect(og); og.connect(env);
      o.start(t); o.stop(t + Math.max(dur, 1.5) + 0.05);
    });
  }

  function play(ctx, duration) {
    const total = duration || 60;
    const fadeEnd = 3;
    const e = (total - fadeEnd) / TOTAL_EIGHTHS; // durée d'une croche
    const t0 = ctx.currentTime + 0.1;

    const master = ctx.createGain();
    master.gain.setValueAtTime(0.15, t0);
    master.gain.setValueAtTime(0.15, t0 + total - fadeEnd);
    master.gain.linearRampToValueAtTime(0.0001, t0 + total);
    // léger écho pour adoucir
    const delay = ctx.createDelay(); delay.delayTime.value = 0.28;
    const fb = ctx.createGain(); fb.gain.value = 0.25;
    const wet = ctx.createGain(); wet.gain.value = 0.2;
    master.connect(ctx.destination);
    master.connect(delay); delay.connect(fb); fb.connect(delay); delay.connect(wet); wet.connect(ctx.destination);

    let pos = 0;
    for (const [n, d] of MELODY) { tone(ctx, master, freq(n), t0 + pos * e, d * e, 0.5); pos += d; }

    BAR_CHORDS.forEach((bar, b) => bar.forEach((name, g) => {
      const [bass, a, c] = CHORDS[name];
      const start = t0 + (1 + b * 12 + g * 3) * e;
      tone(ctx, master, freq(bass), start, 3 * e, 0.22);
      tone(ctx, master, freq(a), start + e, e, 0.12);
      tone(ctx, master, freq(c), start + e, e, 0.12);
      tone(ctx, master, freq(a), start + 2 * e, e, 0.1);
      tone(ctx, master, freq(c), start + 2 * e, e, 0.1);
    }));
    // accord final tenu
    ['Eb2', 'Bb3', 'G4', 'Eb5'].forEach((n) => tone(ctx, master, freq(n), t0 + TOTAL_EIGHTHS * e, fadeEnd, 0.2));

    return {
      stop() {
        const now = ctx.currentTime;
        master.gain.cancelScheduledValues(now);
        master.gain.setValueAtTime(master.gain.value, now);
        master.gain.linearRampToValueAtTime(0.0001, now + 0.3);
        wet.gain.setValueAtTime(0, now + 0.3);
      },
    };
  }

  const api = { play, midi, MELODY, TOTAL_EIGHTHS };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else (root.Muse = root.Muse || {}).music = api;
})(this);
