// Huitième œuvre : nuit de neige sur une place. Deux pistes de pas, sans personnage visible, se rejoignent sous une
// lanterne puis vont côte à côte vers une maison dont la fenêtre s'allume ; la neige commence à recouvrir les traces.
// Modèle pur du temps (s) ; monde en pixels, cadre fixe, horizon à HORIZON.
(function (root) {
  const W = 320, H = 200, HORIZON = 116;
  const TOTAL = 45, POEM_AT = 20;
  const EVENTS = {
    left: [5, POEM_AT], right: [6.7, POEM_AT], // approche de chaque piste
    widen: [19.5, 23], // la lumière s'élargit
    together: [26, 36.5],
    window: [37, 38.5],
    cover: [37.5, 45],
  };
  const LAMP = { x: 160, y: 157, top: 100 };
  const HOUSE = { x: 256, y: 127 }; // seuil de la maison

  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, u) => a + (b - a) * u;
  const prog = (t, [a, b]) => clamp((t - a) / (b - a), 0, 1);
  const ease = (u) => u * u * (3 - 2 * u);
  const rnd = (i) => { const s = Math.sin(i * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
  const scale = (y) => lerp(0.35, 1, clamp((y - HORIZON) / (H - HORIZON), 0, 1)); // perspective du sol

  // Courbe de Bézier quadratique [départ, contrôle, arrivée].
  const at = ([a, c, b], u) => [0, 1].map((k) => (1 - u) ** 2 * a[k] + 2 * u * (1 - u) * c[k] + u * u * b[k]);

  // Pas réguliers le long d'une courbe : foulée réduite par la perspective, cadence constante.
  // shift : décalage latéral du marcheur, à l'échelle 1.
  function walk(curve, [t0, t1], { who, together = false, shift = 0, delay = 0 }) {
    const path = [[...curve[0], 0]]; // [x, y, foulées parcourues]
    for (let u = 0.002; u < 1.001; u += 0.002) {
      const p = at(curve, u), q = path[path.length - 1];
      path.push([...p, q[2] + Math.hypot(p[0] - q[0], (p[1] - q[1]) * 1.6) / (12 * scale(p[1]))]);
    }
    const strides = path[path.length - 1][2], count = Math.round(strides);
    const pts = Array.from({ length: count + 1 }, (_, i) => path.find((p) => p[2] >= (i / count) * strides - 1e-9));
    const n = pts.length;
    return pts.map(([x, y], i) => {
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)];
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]), dx = (b[0] - a[0]) / l, dy = (b[1] - a[1]) / l;
      const s = scale(y), off = (shift + (i % 2 ? 2 : -2)) * s;
      return { at: lerp(t0, t1 - delay, i / (n - 1)) + delay, x: x - dy * off, y: y + dx * off * 0.8, dx, dy, s, who, together };
    });
  }
  const HOME = [[165, 162], [226, 160], [HOUSE.x, HOUSE.y + 3]];
  const STEPS = [
    ...walk([[-4, 190], [70, 186], [151, 162]], EVENTS.left, { who: 0 }),
    ...walk([[325, 184], [250, 194], [170, 163]], EVENTS.right, { who: 1 }),
    ...walk(HOME, EVENTS.together, { who: 0, together: true, shift: -5 }),
    ...walk(HOME, EVENTS.together, { who: 1, together: true, shift: 5, delay: 0.17 }),
  ].sort((a, b) => a.at - b.at);

  // Netteté d'une trace : les plus anciennes sont recouvertes en premier.
  function stepAlpha(s, t) {
    if (t < s.at) return 0;
    const from = EVENTS.cover[0] + 4 * prog(s.at, [EVENTS.left[0], EVENTS.together[1]]);
    return 1 - 0.65 * ease(prog(t, [from, EVENTS.cover[1]]));
  }
  const lightR = (t) => lerp(58, 96, ease(prog(t, EVENTS.widen)));
  const windowLit = (t) => ease(prog(t, EVENTS.window));

  // Sapins à l'horizon, du plus lointain au plus proche ; bas à gauche, sous le poème.
  const PINES = [
    ...Array.from({ length: 22 }, (_, i) => ({ x: 4 + i * 6.2 + 3 * rnd(i), y: HORIZON + 2, h: 6 + 4 * rnd(i + 40) })),
    ...Array.from({ length: 26 }, (_, i) => ({ x: 146 + i * 7 + 4 * rnd(i + 80), y: HORIZON + 2 + 2 * rnd(i + 90), h: 10 + 13 * rnd(i + 120) })),
    { x: 284, y: 131, h: 34 }, { x: 299, y: 136, h: 44 }, { x: 314, y: 133, h: 37 }, { x: 226, y: 123, h: 21 },
  ];

  // ---------- dessin ----------
  function rect(ctx, x, y, w, h, c) { ctx.fillStyle = c; ctx.fillRect(Math.round(x), Math.round(y), w, h); }
  const rgb = (c, a = 1) => `rgba(${c.join(',')}, ${clamp(a, 0, 1).toFixed(3)})`;
  const WARM = [255, 186, 92];
  function glow(ctx, x, y, r, a, c, sy = 1) {
    ctx.save(); ctx.translate(x, y); ctx.scale(1, sy);
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
    g.addColorStop(0, rgb(c, a)); g.addColorStop(0.4, rgb(c, a * 0.45)); g.addColorStop(1, rgb(c, 0));
    ctx.fillStyle = g; ctx.fillRect(-r, -r, 2 * r, 2 * r); ctx.restore();
  }

  function drawSky(ctx) {
    const g = ctx.createLinearGradient(0, 0, 0, HORIZON);
    g.addColorStop(0, 'rgb(9, 12, 28)'); g.addColorStop(0.6, 'rgb(20, 26, 50)'); g.addColorStop(1, 'rgb(44, 52, 82)');
    rect(ctx, 0, 0, W, HORIZON + 4, g);
    for (let x = 0; x < W; x++) {
      const y = Math.round(107 - 5 * Math.sin(x / 47 + 2) - 2 * Math.sin(x / 19));
      rect(ctx, x, y, 1, HORIZON + 2 - y, 'rgb(35, 43, 71)');
    }
  }
  function drawGround(ctx) {
    const g = ctx.createLinearGradient(0, HORIZON, 0, H);
    g.addColorStop(0, 'rgb(62, 74, 112)'); g.addColorStop(1, 'rgb(84, 98, 140)');
    ctx.fillStyle = g;
    for (let x = 0; x < W; x++) { const y = Math.round(HORIZON + Math.sin(x / 33) + 0.6 * Math.sin(x / 12)); ctx.fillRect(x, y, 1, H - y); }
    for (let i = 0; i < 90; i++) { // congères discrètes
      const y = HORIZON + 5 + rnd(i + 600) * (H - HORIZON - 5);
      rect(ctx, rnd(i + 500) * W, y, Math.round(3 + 10 * rnd(i + 700) * scale(y)), 1, i % 2 ? 'rgba(150, 166, 210, 0.16)' : 'rgba(34, 44, 82, 0.16)');
    }
  }
  function drawPine(ctx, { x, y, h }) {
    const dark = h > 25 ? 'rgb(13, 19, 34)' : 'rgb(22, 30, 52)', tier = h > 25 ? 7 : 4;
    rect(ctx, x, y - 2, h > 25 ? 2 : 1, 3, 'rgb(12, 13, 22)');
    for (let k = 0; k < h - 2; k++) {
      const w = Math.max(1, Math.round((k / h) * h * 0.5 + (k % tier) * 0.7));
      rect(ctx, x - w / 2, y - h + k, w, 1, dark);
      if (k % tier === tier - 1 || k < 2) rect(ctx, x - w / 2, y - h + k, Math.ceil(w * 0.6), 1, 'rgb(104, 118, 158)'); // neige sur les branches
    }
  }
  function drawHouse(ctx, t) {
    const { x, y } = HOUSE, lit = windowLit(t), wall = 'rgb(34, 29, 42)';
    rect(ctx, x - 5, y - 13, 26, 14, wall);
    rect(ctx, x + 14, y - 26, 4, 8, wall); rect(ctx, x + 13, y - 27, 6, 1, 'rgb(150, 164, 202)');
    for (let k = 0; k < 9; k++) rect(ctx, x - 8 + k, y - 13 - k, 32 - 2 * k, 1, k < 1 ? 'rgb(92, 105, 146)' : 'rgb(136, 150, 190)'); // toit enneigé
    rect(ctx, x - 2, y - 8, 5, 9, 'rgb(17, 14, 24)');
    rect(ctx, x + 9, y - 9, 6, 6, 'rgb(18, 21, 38)');
    if (lit > 0) {
      ctx.globalCompositeOperation = 'lighter';
      glow(ctx, x + 12, y - 6, 34, 0.55 * lit, WARM);
      glow(ctx, x + 12, y + 7, 26, 0.45 * lit, WARM, 0.3);
      ctx.globalCompositeOperation = 'source-over';
      rect(ctx, x + 9, y - 9, 6, 6, rgb([255, 208, 116], lit));
    }
    rect(ctx, x + 12, y - 9, 1, 6, wall); rect(ctx, x + 9, y - 6, 6, 1, wall);
    for (let k = 0; k < 9; k++) { // fumée de la cheminée, une fois la maison habitée
      const u = (t * 0.16 + k / 9) % 1;
      rect(ctx, x + 15 + 9 * u + 2 * Math.sin(u * 7 + k), y - 29 - 24 * u, 2 + Math.round(2 * u), 2, rgb([160, 168, 196], 0.3 * lit * (1 - u)));
    }
  }

  function drawStep(ctx, s, t) {
    const a = stepAlpha(s, t);
    if (a <= 0) return;
    const l = (s.who ? 4 : 5) * s.s, w = Math.max(1, Math.round((s.who ? 2 : 2.4) * s.s));
    const n = Math.max(2, Math.round(l));
    for (let k = 0; k < n; k++) { // rebord éclairé, puis creux
      const d = ((k + 0.5) / n - 0.5) * l, x = s.x + s.dx * d, y = s.y + s.dy * d;
      rect(ctx, x, y + 1, w, 1, rgb([206, 212, 236], 0.4 * a));
    }
    for (let k = 0; k < n; k++) {
      const d = ((k + 0.5) / n - 0.5) * l, x = s.x + s.dx * d, y = s.y + s.dy * d;
      rect(ctx, x, y, w, Math.max(1, w - 1), rgb([30, 36, 72], 0.8 * a));
    }
  }

  function drawLamp(ctx, t) {
    const { x, y, top } = LAMP, iron = 'rgb(13, 13, 22)', f = 0.96 + 0.04 * Math.sin(t * 7) * Math.sin(t * 2.3);
    ctx.globalCompositeOperation = 'lighter';
    glow(ctx, x, top, lightR(t) * 0.75, 0.5 * f, WARM);
    ctx.globalCompositeOperation = 'source-over';
    rect(ctx, x - 1, top + 6, 2, y - top - 6, iron);
    rect(ctx, x - 3, y - 4, 6, 4, iron); rect(ctx, x - 4, y - 1, 8, 2, 'rgb(212, 196, 186)');
    rect(ctx, x - 3, top + 11, 6, 1, iron);
    rect(ctx, x - 4, top + 5, 8, 1, iron);
    rect(ctx, x - 4, top - 5, 8, 10, iron); rect(ctx, x - 3, top - 4, 6, 9, `rgb(255, ${Math.round(214 * f)}, 128)`);
    rect(ctx, x - 1, top - 1, 2, 4, 'rgb(255, 250, 226)');
    rect(ctx, x - 5, top - 6, 10, 1, iron); rect(ctx, x - 4, top - 8, 8, 2, 'rgb(216, 212, 224)'); rect(ctx, x - 2, top - 9, 4, 1, 'rgb(216, 212, 224)');
  }

  // Flocons : trois profondeurs, chute régulière et balancement ; plus chauds près de la lanterne.
  const FLAKES = Array.from({ length: 230 }, (_, i) => ({ x: rnd(i + 3000) * W, y: rnd(i + 3300) * H, z: i % 3, p: rnd(i + 3600) * 6.28 }));
  function drawSnow(ctx, t) {
    for (const { x, y, z, p } of FLAKES) {
      const fy = (y + t * (7 + 6 * z)) % H;
      const fx = (((x - t * (1 + z) + (2 + z) * Math.sin(t * 0.7 + p)) % W) + W) % W;
      const near = clamp(1 - Math.hypot(fx - LAMP.x, fy - LAMP.top) / (lightR(t) * 0.7), 0, 1);
      const c = [lerp(190, 255, near), lerp(200, 226, near), lerp(232, 176, near)].map(Math.round);
      const big = z === 2 && p > 4;
      rect(ctx, fx, fy, big ? 2 : 1, big ? 2 : 1, rgb(c, 0.22 + 0.16 * z + 0.45 * near));
    }
  }

  function create(canvas, poemEl) {
    if (poemEl) poemEl.classList.add('neige'); // vers plus larges, jamais coupés
    canvas.width = W; canvas.height = H;
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    function draw(t) {
      drawSky(ctx);
      drawGround(ctx);
      for (const p of PINES) drawPine(ctx, p);
      ctx.globalCompositeOperation = 'lighter';
      glow(ctx, LAMP.x, LAMP.y + 2, lightR(t) * 1.25, 0.62, WARM, 0.36); // lumière sur la neige
      ctx.globalCompositeOperation = 'source-over';
      drawHouse(ctx, t);
      for (const s of STEPS) drawStep(ctx, s, t);
      drawLamp(ctx, t);
      drawSnow(ctx, t);
    }
    return { draw };
  }

  const api = { create, W, H, TOTAL, POEM_AT, EVENTS, LAMP, HOUSE, STEPS, PINES, stepAlpha, lightR, windowLit };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else (root.Muse = root.Muse || {}).neige = api;
})(this);
