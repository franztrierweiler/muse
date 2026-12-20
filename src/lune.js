// Sixième œuvre : nuit très sombre. Les nuages s'écartent et la pleine lune, pâle, éclaire la cime d'un pin
// parasol ; en contrebas, la mer et un triangle de reflets sous la lune. Un vent léger agite les branches
// par rafales. Modèle pur du temps (s) ; monde en pixels, cadre fixe, horizon à HY.
(function (root) {
  const W = 320, H = 200, HY = 112;
  const TOTAL = 46, POEM_AT = 16;
  const MOON = { x: 190, y: 40, r: 13 };
  const EVENTS = {
    clear: [3, 13], // les nuages découvrent la lune
    wisp: [27, 36], // un voile passe devant la lune
    gusts: [[10, 0.6], [21, 1], [32, 0.8], [41, 0.6]], // [instant, force]
  };
  const GLITTER = { bottom: 182, spread: 58 }; // triangle de reflets : sommet sous la lune, base en bas

  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, u) => a + (b - a) * u;
  const prog = (t, [a, b]) => clamp((t - a) / (b - a), 0, 1);
  const ease = (u) => u * u * (3 - 2 * u);
  const rnd = (i) => { const s = Math.sin(i * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };

  const wisp = (t) => Math.sin(Math.PI * prog(t, EVENTS.wisp));
  // Clarté de la lune : 0 sous les nuages, 1 dégagée, un peu voilée au passage du voile.
  const moonLight = (t) => ease(prog(t, EVENTS.clear)) * (1 - 0.25 * wisp(t));
  // Vent : souffle léger permanent et rafales.
  function wind(t) {
    let w = 0.25 + 0.1 * Math.sin(t * 0.7);
    for (const [at, g] of EVENTS.gusts) w += g * Math.exp(-(((t - at) / 1.6) ** 2));
    return w;
  }
  // Déplacement horizontal d'un point de feuillage à la hauteur relative h (0 au pied, 1 à la cime).
  const sway = (h, t, phase) => Math.pow(clamp(h, 0, 1), 1.5) * wind(t) * (2.5 + 1.2 * Math.sin(t * 3 + phase));
  // Demi-largeur du triangle de reflets à l'ordonnée y (0 hors de la mer).
  const glitterHalf = (y) => (y < HY || y > GLITTER.bottom ? 0 : 1 + GLITTER.spread * (y - HY) / (GLITTER.bottom - HY));

  // ---------- arbres ----------
  // Pins parasols : tronc courbe, houppier plat fait de touffes ; buissons en bas de l'image.
  const PINES = [
    { base: [302, 205], top: [266, 66], crown: { x: 266, y: 60, rx: 50, ry: 15 }, n: 110, shade: 1 },
    { base: [246, 190], top: [236, 100], crown: { x: 234, y: 96, rx: 24, ry: 8 }, n: 40, shade: 0.6 },
  ];
  function clumps(seed, n, place, size) {
    return Array.from({ length: n }, (_, i) => ({ ...place(rnd(seed + i), rnd(seed + i + 500)), r: size[0] + rnd(seed + i + 900) * (size[1] - size[0]), ph: rnd(seed + i + 1300) * 6 }));
  }
  const inEllipse = (c) => (u, v) => {
    const a = 2 * Math.PI * u, d = Math.sqrt(v);
    return { x: c.x + Math.cos(a) * d * c.rx, y: c.y + Math.sin(a) * d * c.ry - 3 * (1 - d) };
  };
  const toMoon = (x, y) => { const dx = MOON.x - x, dy = MOON.y - y, l = Math.hypot(dx, dy) || 1; return [dx / l, dy / l]; };
  // Les touffes tournées vers la lune se dessinent en dernier : leur liseré éclairé reste visible.
  const byMoon = (c) => (list) => list.sort((p, q) => {
    const [mx, my] = toMoon(c.x, c.y);
    return ((p.x - c.x) * mx + (p.y - c.y) * my) - ((q.x - c.x) * mx + (q.y - c.y) * my);
  });
  PINES.forEach((p, k) => { p.clumps = byMoon(p.crown)(clumps(100 * k + 1, p.n, inEllipse(p.crown), [3, 7])); });
  const BUSHES = byMoon({ x: 160, y: 190 })([
    ...clumps(400, 60, (u, v) => ({ x: -10 + u * 120, y: 162 + v * v * 40 + 12 * Math.abs(u - 0.4) }), [5, 10]),
    ...clumps(600, 80, (u, v) => ({ x: 100 + u * 230, y: 180 + v * 22 - 8 * Math.sin(u * 5) }), [4, 9]),
  ]);

  // Point le plus haut du feuillage (cime), sans vent : pour vérifier qu'il reste hors du poème.
  function foliage() {
    const out = [];
    for (const p of PINES) for (const c of p.clumps) out.push(c);
    return out.concat(BUSHES);
  }

  // ---------- dessin ----------
  function rect(ctx, x, y, w, h, c) { ctx.fillStyle = c; ctx.fillRect(Math.round(x), Math.round(y), w, h); }
  function disc(ctx, x, y, r, c) { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x, y, Math.max(0, r), 0, 2 * Math.PI); ctx.fill(); }
  const mixA = (c0, c1, u) => c0.map((v, i) => Math.round(lerp(v, c1[i], u)));
  const rgb = (c, a = 1) => `rgba(${c.join(',')}, ${a.toFixed(3)})`;
  const mix = (c0, c1, u) => rgb(mixA(c0, c1, u));
  function glow(ctx, x, y, r, a, c) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, rgb(c, a)); g.addColorStop(1, rgb(c, 0));
    ctx.fillStyle = g; ctx.fillRect(x - r, y - r, 2 * r, 2 * r);
  }

  const STARS = Array.from({ length: 60 }, (_, i) => [rnd(i + 2000) * W, 2 + rnd(i + 2100) * (HY - 20), rnd(i + 2200)]);
  function drawSky(ctx, t) {
    const m = moonLight(t), g = ctx.createLinearGradient(0, 0, 0, HY);
    g.addColorStop(0, mix([2, 3, 9], [6, 8, 20], m)); g.addColorStop(1, mix([8, 10, 22], [18, 24, 44], m));
    rect(ctx, 0, 0, W, HY, g);
    for (const [x, y, b] of STARS) {
      const near = clamp(Math.hypot(x - MOON.x, y - MOON.y) / 80, 0, 1); // pâlissent près de la lune
      const a = (0.2 + 0.4 * b) * (1 - 0.7 * m * (1 - near)) * (0.75 + 0.25 * Math.sin(t * 1.7 + b * 30));
      rect(ctx, x, y, 1, 1, `rgba(220, 226, 255, ${a.toFixed(3)})`);
    }
  }

  function drawMoon(ctx, t) {
    const m = moonLight(t);
    glow(ctx, MOON.x, MOON.y, 70, 0.22 * m, [190, 200, 225]);
    glow(ctx, MOON.x, MOON.y, 26, 0.35 * m, [215, 220, 235]);
    disc(ctx, MOON.x, MOON.y, MOON.r, mix([60, 62, 70], [222, 224, 214], 0.35 + 0.65 * m));
    for (const [dx, dy, r] of [[-4, -3, 3.5], [3, 2, 4], [-1, 6, 2.5], [5, -5, 2]]) disc(ctx, MOON.x + dx, MOON.y + dy, r, rgb(mixA([52, 54, 62], [196, 198, 192], 0.35 + 0.65 * m), 0.7));
  }

  // Nuages : deux bancs qui découvrent la lune, puis un voile qui la traverse.
  const BANKS = [
    { y: 40, from: MOON.x - 6, to: MOON.x + 220, rx: 46, ry: 11 },
    { y: 50, from: MOON.x + 14, to: MOON.x - 260, rx: 40, ry: 9 },
  ];
  function cloud(ctx, x, y, rx, ry, a, m, seed) {
    for (let i = 0; i < 7; i++) {
      const cx = x + (rnd(seed + i) - 0.5) * 1.6 * rx, cy = y + (rnd(seed + i + 40) - 0.5) * ry, r = ry * (0.7 + 0.6 * rnd(seed + i + 80));
      ctx.fillStyle = rgb(mixA([16, 18, 30], [44, 48, 66], m), a);
      ctx.beginPath(); ctx.ellipse(cx, cy, r * 1.8, r, 0, 0, 2 * Math.PI); ctx.fill();
    }
  }
  function drawClouds(ctx, t) {
    const u = ease(prog(t, [EVENTS.clear[0] - 1, EVENTS.clear[1] + 2])), m = moonLight(t);
    BANKS.forEach((b, i) => cloud(ctx, lerp(b.from, b.to, u), b.y - 6 * u, b.rx, b.ry, 0.95, m, 50 * i));
    const w = wisp(t);
    if (w > 0) cloud(ctx, lerp(MOON.x - 90, MOON.x + 90, prog(t, EVENTS.wisp)), MOON.y + 2, 34, 4, 0.5 * w, m, 300);
  }

  function drawSea(ctx, t) {
    const m = moonLight(t), g = ctx.createLinearGradient(0, HY, 0, H);
    g.addColorStop(0, mix([6, 9, 20], [14, 20, 38], m)); g.addColorStop(1, mix([2, 3, 8], [4, 6, 14], m));
    rect(ctx, 0, HY, W, H - HY, g);
    // brume légère sur l'horizon
    const f = ctx.createLinearGradient(0, HY - 8, 0, HY + 6);
    f.addColorStop(0, 'rgba(120, 130, 160, 0)'); f.addColorStop(0.6, rgb([120, 130, 160], 0.08 + 0.08 * m)); f.addColorStop(1, 'rgba(120, 130, 160, 0)');
    rect(ctx, 0, HY - 8, W, 14, f);
    // houle : tirets sombres qui dérivent
    for (let k = 0, y = HY + 3; y < H; k++, y += 3 + k * 0.5) {
      const gap = 18 + k * 3, off = (t * (3 + k * 0.6) + rnd(k + 70) * 40) % gap;
      for (let x = -gap + off; x < W; x += gap) rect(ctx, x, y, 3 + k, 1, rgb([40, 50, 80], 0.15 + 0.12 * m));
    }
    // triangle de reflets : voile clair et paillettes qui scintillent
    const tg = ctx.createLinearGradient(0, HY, 0, GLITTER.bottom);
    tg.addColorStop(0, rgb([170, 180, 205], 0.08 * m)); tg.addColorStop(1, rgb([170, 180, 205], 0));
    ctx.fillStyle = tg;
    ctx.beginPath(); ctx.moveTo(MOON.x, HY); ctx.lineTo(MOON.x + GLITTER.spread, GLITTER.bottom); ctx.lineTo(MOON.x - GLITTER.spread, GLITTER.bottom); ctx.fill();
    let i = 0;
    for (let y = HY + 1; y < GLITTER.bottom; y += 2) {
      const hw = glitterHalf(y), n = 1 + Math.floor(hw / 5), fade = 1 - 0.45 * (y - HY) / (GLITTER.bottom - HY);
      for (let j = 0; j < n; j++, i++) {
        const fl = Math.max(0, Math.sin(t * (1.5 + 2 * rnd(i + 3000)) + rnd(i + 3100) * 20));
        if (fl < 0.2) continue;
        const x = MOON.x + (rnd(i + 3200) * 2 - 1) * hw + Math.sin(t * 0.8 + y) * 1.5;
        rect(ctx, x, y, 1 + Math.round(rnd(i + 3300) * (1 + (y - HY) / 25)), 1, rgb([226, 230, 238], 0.85 * m * fl * fade));
      }
    }
  }

  // Touffe de feuillage : disque éclairé, recouvert par un disque sombre décalé à l'opposé de la lune
  // (il reste un croissant de lumière du côté de la lune).
  function drawClump(ctx, c, dx, lit, dark, m, rim) {
    const x = c.x + dx, [mx, my] = toMoon(x, c.y);
    if (m > 0.02) disc(ctx, x, c.y, c.r, rgb(lit, m * rim));
    disc(ctx, x - mx * 1.6, c.y - my * 1.6, c.r, rgb(dark));
  }
  const LIT = [128, 146, 172], DARK = [4, 7, 10];
  function drawPine(ctx, p, t, m) {
    const [bx, by] = p.base, [tx, ty] = p.top, top = sway(1, t, p.base[0]) * 0.6;
    const trunk = mixA([2, 3, 5], DARK, 0.5);
    ctx.strokeStyle = rgb(trunk); ctx.lineCap = 'round';
    ctx.lineWidth = 4 * p.shade + 1;
    ctx.beginPath(); ctx.moveTo(bx, by); ctx.quadraticCurveTo(bx - 4, (by + ty) / 2, tx + top, ty); ctx.stroke();
    ctx.lineWidth = 1.5;
    for (const k of [-1, -0.4, 0.5, 1]) { // branches maîtresses vers le houppier
      const ex = p.crown.x + k * p.crown.rx * 0.6 + sway(0.9, t, k) * 0.8;
      ctx.beginPath(); ctx.moveTo(tx + top, ty); ctx.lineTo(ex, p.crown.y + 2); ctx.stroke();
    }
    const lit = mixA(DARK, LIT, p.shade), hTop = by - p.crown.y + p.crown.ry;
    for (const c of p.clumps) {
      const h = (by - c.y) / hTop, rim = c.y < p.crown.y ? 1 : 0.55; // la cime prend le plus de lumière
      drawClump(ctx, c, sway(h, t, c.ph), lit, DARK, m, rim);
    }
  }
  function drawBushes(ctx, t, m) {
    for (const c of BUSHES) drawClump(ctx, c, sway(0.25 + 0.3 * (1 - (c.y - 160) / 40), t, c.ph) * 0.6, [70, 82, 100], [2, 4, 6], m, 0.6);
  }

  function create(canvas) {
    canvas.width = W; canvas.height = H;
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    function draw(t) {
      const m = moonLight(t);
      drawSky(ctx, t);
      drawMoon(ctx, t);
      drawClouds(ctx, t);
      drawSea(ctx, t);
      for (let k = PINES.length - 1; k >= 0; k--) drawPine(ctx, PINES[k], t, m);
      drawBushes(ctx, t, m);
    }
    return { draw };
  }

  const api = { create, W, H, HY, TOTAL, POEM_AT, MOON, EVENTS, GLITTER, moonLight, wind, sway, glitterHalf, foliage };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else (root.Muse = root.Muse || {}).lune = api;
})(this);
