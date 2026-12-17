// Troisième œuvre : un œuf éclot au nid ; le reptile devient homme en courant, ramasse des brindilles,
// un arc et des flèches, fait du feu au silex, enflamme une flèche et la tire vers une étoile :
// le ciel s'embrase et un cœur de feu se forme (achevé à 41 s).
// Modèle pur du temps (s) ; monde en pixels, sol à GY ; la caméra suit le héros puis se fige.
(function (root) {
  const W = 320, H = 200, GY = 172;
  const TOTAL = 45, HEART_DONE = 41;
  const PHASES = {
    hatch: [0, 5], morph: [5, 15], gather: [15, 20], strike: [20, 24], run: [24, 27],
    nock: [27, 31], flight: [31, 34], blaze: [34, 42],
  };
  const NEST_X = 60, MORPH_DIST = 300, TWIGS_X = 400, BOW_X = 470, STRIKE_X = 520, NOCK_X = 640;
  const PICKS = [[15.8, 16.4], [18.2, 18.8]]; // le héros se baisse : brindilles, puis arc et carquois
  const CAM_X = 70; // position du héros à l'écran
  const CAM_END = NOCK_X - CAM_X;
  const STAR = { x: CAM_END + 230, y: 70 }; // l'étoile cible ; creux du cœur
  const HEART_K = 3;
  const BOW = { dx: 7, dy: -15 }; // main de l'arc, par rapport aux pieds
  const EVENTS = {
    crack: [3.2, 4, 4.6],
    steps: [[5, 15.8, 7], [16.4, 18.2, 4], [18.8, 20, 4], [24, 27, 4]], // [début, fin, pas par seconde]
    flint: [21, 21.8, 22.6],
    ignite: 22.8,
    light: 29,
    release: 31,
    boom: 34,
    roar: [34, 42],
  };

  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, u) => a + (b - a) * u;
  const prog = (t, [a, b]) => clamp((t - a) / (b - a), 0, 1);
  const ease = (u) => u * u * (3 - 2 * u);

  // Après la transformation : repères [t, x] interpolés linéairement (arrêts compris).
  const WALK = [[15, NEST_X + MORPH_DIST], [PICKS[0][0], TWIGS_X], [PICKS[0][1], TWIGS_X], [PICKS[1][0], BOW_X],
    [PICKS[1][1], BOW_X], [PHASES.strike[0], STRIKE_X], [PHASES.run[0], STRIKE_X], [PHASES.run[1], NOCK_X]];

  function heroX(t) {
    if (t <= PHASES.morph[0]) return NEST_X;
    if (t <= PHASES.morph[1]) {
      const u = prog(t, PHASES.morph); // vitesse croissante : le reptile détale, l'homme court
      return NEST_X + MORPH_DIST * (0.6 * u + 0.4 * u * u);
    }
    if (t >= WALK[WALK.length - 1][0]) return NOCK_X;
    let i = 0;
    while (t > WALK[i + 1][0]) i++;
    const [t0, x0] = WALK[i], [t1, x1] = WALK[i + 1];
    return x0 === x1 ? x0 : lerp(x0, x1, (t - t0) / (t1 - t0));
  }

  function pose(t) {
    if (t < EVENTS.crack[0]) return 'egg';
    if (t < PHASES.morph[0]) return 'hatch';
    if (PICKS.some(([a, b]) => t >= a && t < b)) return 'pick';
    if (t >= PHASES.strike[0] && t < PHASES.run[0]) return 'strike';
    if (t >= PHASES.nock[0]) return 'aim';
    return 'run';
  }

  function hero(t) {
    const mid = ([a, b]) => (a + b) / 2;
    return {
      x: heroX(t),
      y: GY,
      morph: ease(prog(t, PHASES.morph)),
      pose: pose(t),
      twigs: t >= mid(PICKS[0]),
      bow: t >= mid(PICKS[1]),
      fire: t >= EVENTS.ignite,
      visible: true,
    };
  }

  // Flèche : encochée une seconde après l'arrêt, allumée à EVENTS.light, en vol de l'arc à l'étoile.
  const NOCK_AT = PHASES.nock[0] + 1;
  const FROM = [NOCK_X + BOW.dx, GY + BOW.dy];
  const AIM = Math.atan2(STAR.y - FROM[1], STAR.x - FROM[0]);
  function flightPos(u) {
    return [lerp(FROM[0], STAR.x, u), lerp(FROM[1], STAR.y, u) - 30 * Math.sin(Math.PI * u)];
  }
  function arrow(t) {
    if (t < NOCK_AT || t >= PHASES.flight[1]) return null;
    const lit = t >= EVENTS.light;
    if (t < PHASES.flight[0]) return { x: FROM[0], y: FROM[1], angle: AIM, lit };
    const u = prog(t, PHASES.flight), [x, y] = flightPos(u);
    const [a, b] = [flightPos(Math.max(0, u - 0.01)), flightPos(Math.min(1, u + 0.01))];
    return { x, y, angle: Math.atan2(b[1] - a[1], b[0] - a[0]), lit };
  }

  const blaze = (t) => ease(prog(t, [PHASES.blaze[0], PHASES.blaze[0] + 2]));
  const heartFraction = (t) => ease(prog(t, [35, HEART_DONE]));

  // Cœur paramétrique (même courbe que l'avion), parcouru à vitesse constante depuis le creux.
  function heartRaw(th) {
    const s = Math.sin(th);
    return [16 * s * s * s, 5 - (13 * Math.cos(th) - 5 * Math.cos(2 * th) - 2 * Math.cos(3 * th) - Math.cos(4 * th))];
  }
  const HN = 720, HLEN = [0];
  for (let i = 1; i <= HN; i++) {
    const [ax, ay] = heartRaw(2 * Math.PI * (i - 1) / HN), [bx, by] = heartRaw(2 * Math.PI * i / HN);
    HLEN.push(HLEN[i - 1] + Math.hypot(bx - ax, by - ay));
  }
  function heartPoint(f) {
    const L = clamp(f, 0, 1) * HLEN[HN];
    let lo = 0, hi = HN;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (HLEN[m] <= L) lo = m; else hi = m; }
    const u = (L - HLEN[lo]) / (HLEN[hi] - HLEN[lo] || 1);
    const [x, y] = heartRaw(2 * Math.PI * (lo + u) / HN);
    return [STAR.x + HEART_K * x, STAR.y + HEART_K * y];
  }

  function camera(t) {
    if (t >= PHASES.nock[0]) return CAM_END;
    return Math.round(clamp(heroX(t) - CAM_X, 0, CAM_END));
  }

  const api = {
    W, H, GY, TOTAL, HEART_DONE, PHASES, NEST_X, TWIGS_X, BOW_X, STRIKE_X, NOCK_X, STAR, BOW, EVENTS, CAM_END,
    hero, arrow, blaze, heartPoint, heartFraction, camera,
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else (root.Muse = root.Muse || {}).feu = api;
})(this);
