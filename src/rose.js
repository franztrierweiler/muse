// Cinquième œuvre : un matin, une rose en bouton. Trois gouttes de rosée glissent sur le bouton et tombent (6 → 9 s).
// La rose s'ouvre lentement (10 → 56 s) ; les lettres du poème sortent de sa corolle une à une et vont s'aligner
// en haut de l'écran. Modèle pur du temps (s) ; monde en pixels, cadre fixe, vue de trois quarts en plongée.
(function (root) {
  const W = 320, H = 200, TOTAL = 64;
  const RX = 160, RY = 182; // réceptacle (base des pétales)
  const ELEV = 0.4; // plongée de la vue (rad)
  const BLOOM = [10, 56];
  // Trois gouttes : départ sur le pétale (fraction de longueur, décalage latéral), glissement, chute.
  const DROPS = [
    { u: 0.62, k: -9, slide: [1, 5.5], fall: 6.4 },
    { u: 0.78, k: 6, slide: [2, 7], fall: 7.9 },
    { u: 0.86, k: 15, slide: [3, 8.2], fall: 9.2 },
  ];
  const G = 320; // pesanteur (px/s²)
  const LETTERS = { start: 20, step: 0.24, space: 0.14, lineGap: 1.2, fly: 3.2 };

  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, u) => a + (b - a) * u;
  const prog = (t, [a, b]) => clamp((t - a) / (b - a), 0, 1);
  const ease = (u) => u * u * (3 - 2 * u);
  const rnd = (i) => { const s = Math.sin(i * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };

  const bloom = (t) => ease(prog(t, BLOOM));
  const light = (t) => ease(prog(t, [0, 50]));

  // Couronnes du dehors vers le dedans : nombre, décalage, longueur, largeur, inclinaison fermée → ouverte,
  // rayon d'attache fermé → ouvert, fenêtre d'ouverture (fraction de bloom), couleurs.
  const LAYERS = [
    { kind: 'sepal', n: 8, phase: 0.2, L: 36, w: 12, a: [0.8, 1.95], ring: [4, 9], at: [0, 0.35], bend: 0.35 },
    { kind: 'petal', n: 7, phase: Math.PI / 7, L: 102, w: 54, a: [-0.24, 0.43], ring: [6, 8], at: [0, 0.6], bend: 0.17 },
    { kind: 'petal', n: 7, phase: 0, L: 96, w: 48, a: [-0.22, 0.37], ring: [5, 7], at: [0.1, 0.7], bend: 0.20 },
    { kind: 'petal', n: 6, phase: 0.5, L: 87, w: 40, a: [-0.18, 0.29], ring: [4, 5], at: [0.22, 0.8], bend: 0.17 },
    { kind: 'petal', n: 5, phase: 0.2, L: 74, w: 32, a: [-0.08, 0.21], ring: [2, 4], at: [0.38, 0.92], bend: 0.15 },
    { kind: 'petal', n: 4, phase: 0.9, L: 65, w: 24, a: [-0.02, 0.13], ring: [1, 3], at: [0.5, 1], bend: 0.10 },
    { kind: 'petal', n: 3, phase: 1.6, L: 59, w: 17, a: [0, 0.06], ring: [0, 2], at: [0.62, 1], bend: 0.05 },
  ];
  const layerOpen = (o, l) => ease(prog(o, l.at));

  // Projection : x à droite, y vers le haut, z vers le spectateur → coordonnées écran et profondeur.
  const proj = ([x, y, z]) => [RX + x, RY - (y * Math.cos(ELEV) - z * Math.sin(ELEV)), y * Math.sin(ELEV) + z * Math.cos(ELEV)];
  const add = (p, q, k = 1) => [p[0] + k * q[0], p[1] + k * q[1], p[2] + k * q[2]];
  const dir = (a, phi) => [Math.sin(a) * Math.sin(phi), Math.cos(a), Math.sin(a) * Math.cos(phi)];

  // Géométrie d'un pétale : base, ligne médiane courbée (la pointe se recourbe à l'ouverture), vecteur de largeur.
  function petal(l, i, o) {
    const u = layerOpen(o, l), phi = l.phase + 2 * Math.PI * i / l.n;
    const a = lerp(l.a[0], l.a[1], u), at = a + l.bend * u;
    const r = lerp(l.ring[0], l.ring[1], u);
    const B = [r * Math.sin(phi), 0, r * Math.cos(phi)], D = dir(a, phi), Dt = dir(at, phi);
    const M = add(B, D, 0.5 * l.L);
    const P = (s) => (s <= 0.5 ? add(B, D, s * l.L) : add(M, Dt, (s - 0.5) * l.L));
    return { l, phi, u, B, P, Wv: [Math.cos(phi), 0, -Math.sin(phi)], depth: proj(P(0.5))[2] };
  }
  function petals(o) {
    const out = [];
    for (const l of LAYERS) for (let i = 0; i < l.n; i++) out.push(petal(l, i, o));
    return out.sort((p, q) => p.depth - q.depth);
  }

  // Cœur de la rose : sommet de la couronne la plus intérieure.
  function core(t) {
    const l = LAYERS[LAYERS.length - 1], a = lerp(l.a[0], l.a[1], layerOpen(bloom(t), l));
    const [x, y, depth] = proj([0, 0.9 * l.L * Math.cos(a), 0]);
    return { x, y, depth };
  }

  // Bouche de la fleur : bord du pétale de face, d'où sortent les lettres.
  function mouth(t) {
    const [, y] = proj(petal(LAYERS[2], 0, bloom(t)).P(1));
    return { x: RX, y: y + 3 };
  }

  // Gouttes de rosée : posées sur le pétale de face, glissent par à-coups vers sa base, grossissent,
  // se détachent et tombent.
  const DROP_PATHS = DROPS.map((d) => {
    const front = petal(LAYERS[2], 0, 0); // pétale de face (φ = 0)
    const [ax, ay] = proj(add(front.P(d.u), front.Wv, d.k)), [bx, by] = proj(add(front.P(0.08), front.Wv, 0.6 * d.k));
    return { ax, ay, bx, by };
  });
  function drop(t, i) {
    const D = DROPS[i], { ax, ay, bx, by } = DROP_PATHS[i];
    const u = prog(t, D.slide), s = u - Math.sin(6 * Math.PI * u) / (6 * Math.PI); // trois arrêts
    if (t < D.fall) {
      const swell = prog(t, [D.slide[1], D.fall]);
      return { on: true, x: lerp(ax, bx, s), y: lerp(ay, by, s) + 1.5 * swell, r: 1.8 + 0.6 * swell, falling: false };
    }
    const dt = t - D.fall, y = by + 1.5 + 0.5 * G * dt * dt;
    return { on: y < H + 4, x: bx, y, r: 2.2, falling: true };
  }

  // Lettres : instant d'émission de chaque lettre (les espaces et les fins de vers ménagent une pause).
  function letterTimes(lines) {
    const out = [];
    let t = LETTERS.start;
    lines.forEach((line, li) => {
      if (li) t += LETTERS.lineGap;
      for (const ch of line) {
        if (ch === ' ') { t += LETTERS.space; continue; }
        out.push(t);
        t += LETTERS.step;
      }
    });
    return out;
  }
  // Position d'une lettre émise à `at` depuis `from` vers sa place `to` (mêmes unités) : montée courbe,
  // léger balancement, fondu d'apparition, grossissement.
  function letterPos(t, at, from, to, k) {
    if (t < at) return { x: from.x, y: from.y, a: 0, s: 0.3 };
    const u = prog(t, [at, at + LETTERS.fly]), e = ease(u);
    const sway = (rnd(k + 7) - 0.5) * 0.25 * Math.abs(to.y - from.y);
    return {
      x: lerp(from.x, to.x, e) + Math.sin(Math.PI * u) * sway,
      y: lerp(from.y, to.y, 1 - (1 - u) * (1 - u)),
      a: Math.min(1, u * 4),
      s: lerp(0.3, 1, e),
    };
  }

  // ---------- dessin ----------
  function rect(ctx, x, y, w, h, c) { ctx.fillStyle = c; ctx.fillRect(Math.round(x), Math.round(y), w, h); }
  const mixA = (c0, c1, u) => c0.map((v, i) => Math.round(lerp(v, c1[i], u)));
  const rgb = (c, a = 1) => `rgba(${c.join(',')}, ${a.toFixed(3)})`;
  const mix = (c0, c1, u) => rgb(mixA(c0, c1, u));
  function glow(ctx, x, y, r, a, c) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, rgb(c, a)); g.addColorStop(1, rgb(c, 0));
    ctx.fillStyle = g; ctx.fillRect(x - r, y - r, 2 * r, 2 * r);
  }

  const BOKEH = Array.from({ length: 22 }, (_, i) => ({
    x: rnd(i) * W, y: rnd(i + 50) * H * 0.9, r: 6 + rnd(i + 90) * 14, a: 0.06 + rnd(i + 130) * 0.1,
    c: [[110, 140, 110], [190, 140, 160], [230, 196, 170]][i % 3],
  }));
  function drawBackground(ctx, t) {
    const L = light(t), g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, mix([20, 24, 42], [48, 44, 70], L));
    g.addColorStop(0.55, mix([58, 60, 88], [128, 102, 122], L));
    g.addColorStop(1, mix([22, 32, 30], [44, 52, 42], L));
    rect(ctx, 0, 0, W, H, g);
    glow(ctx, 262, 30, 170, 0.08 + 0.22 * L, [255, 214, 180]); // lumière du matin, en haut à droite
    for (const [i, b] of BOKEH.entries()) glow(ctx, b.x + 4 * Math.sin(t * 0.2 + i), b.y + 3 * Math.cos(t * 0.15 + i), b.r, b.a * (0.6 + 0.4 * L), b.c);
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; // rais de lumière
    for (let k = 0; k < 3; k++) {
      const x0 = 210 + k * 34;
      ctx.fillStyle = `rgba(255, 226, 196, ${(0.035 * L).toFixed(3)})`;
      ctx.beginPath(); ctx.moveTo(x0, 0); ctx.lineTo(x0 + 16, 0); ctx.lineTo(x0 - 110, H); ctx.lineTo(x0 - 140, H); ctx.fill();
    }
    ctx.restore();
  }

  const MOTES = Array.from({ length: 26 }, (_, i) => [rnd(i + 300) * W, rnd(i + 400) * H, 2 + rnd(i + 500) * 4]);
  function drawMotes(ctx, t) {
    const L = light(t);
    for (const [i, [x0, y0, v]] of MOTES.entries()) {
      const y = ((y0 - t * v) % H + H) % H, x = x0 + 6 * Math.sin(t * 0.4 + i);
      rect(ctx, x, y, 1, 1, `rgba(255, 236, 210, ${((0.15 + 0.35 * L) * (0.5 + 0.5 * Math.sin(t * 1.5 + i * 2))).toFixed(3)})`);
    }
  }

  function drawStem(ctx) {
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#1f3a22'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(RX, RY); ctx.quadraticCurveTo(RX + 10, 186, RX - 6, H + 4); ctx.stroke();
    ctx.strokeStyle = '#3d6a3a'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(RX + 1, RY + 2); ctx.quadraticCurveTo(RX + 11, 186, RX - 4, H + 4); ctx.stroke();
    // feuille
    ctx.save(); ctx.translate(RX + 2, 190); ctx.rotate(-0.45);
    const g = ctx.createLinearGradient(0, -7, 0, 7);
    g.addColorStop(0, '#4c7e44'); g.addColorStop(1, '#1d3a20');
    ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(-16, -12, -34, -2); ctx.quadraticCurveTo(-16, 8, 0, 0); ctx.fill();
    ctx.strokeStyle = '#7aa66a'; ctx.lineWidth = 0.7; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-30, -2); ctx.stroke();
    ctx.restore();
    // épines
    ctx.fillStyle = '#5a3a2a';
    for (const [x, y, s] of [[RX + 7, 192, 1], [RX + 2, 199, -1]]) { ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 4 * s, y - 3); ctx.lineTo(x, y - 2); ctx.fill(); }
  }

  // Couleurs : face extérieure (pétales de devant) sombre, face intérieure (pétales du fond) plus claire.
  function petalColors(p, L) {
    const back = 0.5 - 0.5 * Math.cos(p.phi), k = 0.8 + 0.2 * L;
    const shade = (c) => c.map((v) => Math.round(v * k));
    if (p.l.kind === 'sepal') return [shade([28, 58, 30]), shade(mixA([62, 110, 52], [92, 140, 70], back))];
    return [shade(mixA([104, 8, 30], [140, 20, 46], back)), shade(mixA([184, 34, 60], [236, 104, 128], back + 0.3 * p.u * (1 - back)))];
  }
  // Contour d'un pétale à l'écran : la largeur est perpendiculaire à l'axe projeté, réduite de profil.
  function outline(p) {
    const { P, B } = p;
    const [ox, oy] = proj(B), [ex, ey] = proj(P(1)), len = Math.hypot(ex - ox, ey - oy) || 1;
    const fac = p.l.w * (0.55 + 0.45 * Math.abs(Math.cos(p.phi))) * Math.sign(Math.cos(p.phi) || 1);
    const nx = -(ey - oy) / len * fac, ny = (ex - ox) / len * fac;
    const pt = (q, k) => { const [x, y] = proj(q); return [x + k * nx, y + k * ny]; };
    return { pt, b0: pt(B, -0.12), b1: pt(B, 0.12), c: [pt(P(0.35), -0.62), pt(P(1.08), -0.55), pt(P(1.08), 0.55), pt(P(0.35), 0.62)], tip: [ex, ey], base: [ox, oy] };
  }
  // Boîte englobante des pétales (hors sépales) pour une ouverture o, en échantillonnant les courbes du contour.
  const bez = (p0, p1, p2, p3, u) => p0.map((_, k) => (1 - u) ** 3 * p0[k] + 3 * (1 - u) ** 2 * u * p1[k] + 3 * (1 - u) * u * u * p2[k] + u ** 3 * p3[k]);
  function bounds(o) {
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (const p of petals(o)) {
      if (p.l.kind !== 'petal') continue;
      const q = outline(p);
      for (let u = 0; u <= 1; u += 0.05) {
        for (const [x, y] of [bez(q.b0, q.c[0], q.c[1], q.tip, u), bez(q.tip, q.c[2], q.c[3], q.b1, u)]) {
          x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
        }
      }
    }
    return { x0, x1, y0, y1, w: x1 - x0, h: y1 - y0 };
  }
  function drawPetal(ctx, p, L) {
    const { l, P } = p;
    const { pt, b0, b1, c: [c1, c2, c3, c4], tip: [tx, ty], base: [bx, by] } = outline(p);
    const [base, tip] = petalColors(p, L);
    const g = ctx.createLinearGradient(bx, by, tx, ty);
    g.addColorStop(0, rgb(base)); g.addColorStop(1, rgb(tip));
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.moveTo(b0[0], b0[1]);
    ctx.bezierCurveTo(c1[0], c1[1], c2[0], c2[1], tx, ty);
    ctx.bezierCurveTo(c3[0], c3[1], c4[0], c4[1], b1[0], b1[1]);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = l.kind === 'sepal' ? 'rgba(10, 30, 12, 0.6)' : 'rgba(60, 0, 18, 0.55)'; ctx.lineWidth = 0.8; ctx.stroke();
    if (l.kind === 'petal') { // bord recourbé, plus clair
      const [e0, e1, e2] = [pt(P(0.88), -0.33), pt(P(1.04), 0), pt(P(0.88), 0.33)];
      ctx.strokeStyle = rgb(mixA(tip, [255, 210, 220], 0.4), 0.8); ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(e0[0], e0[1]); ctx.quadraticCurveTo(e1[0], e1[1], e2[0], e2[1]); ctx.stroke();
    }
  }

  // Réceptacle : renflement vert sous la fleur, d'où partent les sépales.
  function drawHip(ctx) {
    const g = ctx.createRadialGradient(RX - 2, RY + 3, 1, RX, RY + 5, 8);
    g.addColorStop(0, '#5f9a50'); g.addColorStop(1, '#22442a');
    ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(RX, RY + 5, 7, 6, 0, 0, 2 * Math.PI); ctx.fill();
  }

  function drawCore(ctx, t) {
    const o = layerOpen(bloom(t), LAYERS[LAYERS.length - 2]);
    if (o <= 0) return;
    const { x, y } = core(t);
    ctx.strokeStyle = `rgba(70, 0, 20, ${(0.8 * o).toFixed(3)})`; ctx.lineWidth = 1;
    for (let k = 0; k < 3; k++) {
      const r = (9 - 3 * k) * (0.5 + 0.5 * o);
      ctx.beginPath(); ctx.ellipse(x, y + 1, r, r * 0.4, 0, 0.3 + k * 2.1, 0.3 + k * 2.1 + 4.2); ctx.stroke();
    }
    glow(ctx, x, y, 10, 0.25 * o, [255, 170, 180]);
  }

  function drawDrop(ctx, t, i) {
    const d = drop(t, i);
    if (!d.on) return;
    const { ax, ay } = DROP_PATHS[i];
    if (!d.falling && t > DROPS[i].slide[0]) { // sillage humide
      ctx.strokeStyle = 'rgba(255, 220, 230, 0.25)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(d.x, d.y); ctx.stroke();
    }
    const r = d.r, h = d.falling ? r * 1.4 : r;
    ctx.fillStyle = 'rgba(200, 228, 255, 0.85)';
    ctx.beginPath(); ctx.ellipse(d.x, d.y, r, h, 0, 0, 2 * Math.PI); ctx.fill();
    ctx.fillStyle = 'rgba(90, 120, 160, 0.6)'; ctx.fillRect(Math.round(d.x - r + 1), Math.round(d.y + h - 1), Math.max(1, Math.round(2 * r - 2)), 1);
    rect(ctx, d.x - 1, d.y - h + 1, 1, 1, '#ffffff');
    glow(ctx, d.x, d.y, 5, 0.3, [220, 240, 255]);
  }

  // Lettres du poème (HTML) : chaque lettre part du bord de la corolle et rejoint sa place dans le vers.
  function lettersView(canvas, poemEl, lines) {
    if (!poemEl || !lines) return () => {};
    poemEl.innerHTML = '';
    poemEl.classList.add('rose');
    const spans = [];
    for (const line of lines) {
      const p = document.createElement('p');
      for (const ch of line) {
        if (ch === ' ') { p.appendChild(document.createTextNode(' ')); continue; }
        const s = document.createElement('span');
        s.textContent = ch;
        p.appendChild(s); spans.push(s);
      }
      poemEl.appendChild(p);
    }
    const times = letterTimes(lines);
    return (t) => {
      const k = canvas.clientWidth / W;
      spans.forEach((s, i) => {
        const c = mouth(times[i]);
        const from = { x: (c.x + (rnd(i) - 0.5) * 16) * k, y: c.y * k };
        const to = { x: poemEl.offsetLeft + s.offsetLeft + s.offsetWidth / 2, y: poemEl.offsetTop + s.offsetTop + s.offsetHeight / 2 };
        const q = letterPos(t, times[i], from, to, i);
        s.style.opacity = q.a.toFixed(3);
        s.style.transform = `translate(${(q.x - to.x).toFixed(1)}px, ${(q.y - to.y).toFixed(1)}px) scale(${q.s.toFixed(3)})`;
      });
    };
  }

  function create(canvas, poemEl, lines) {
    canvas.width = W; canvas.height = H;
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    const letters = lettersView(canvas, poemEl, lines);
    function draw(t) {
      const L = light(t);
      drawBackground(ctx, t);
      drawStem(ctx);
      const all = petals(bloom(t));
      for (const p of all) if (p.l.kind === 'sepal') drawPetal(ctx, p, L);
      drawHip(ctx);
      const cz = core(t).depth; // le cœur se glisse entre les pétales du fond et ceux de devant
      for (const p of all) if (p.l.kind === 'petal' && p.depth < cz) drawPetal(ctx, p, L);
      drawCore(ctx, t);
      for (const p of all) if (p.l.kind === 'petal' && p.depth >= cz) drawPetal(ctx, p, L);
      DROPS.forEach((_, i) => drawDrop(ctx, t, i));
      drawMotes(ctx, t);
      letters(t);
    }
    return { draw };
  }

  const api = { create, W, H, TOTAL, BLOOM, DROPS, LETTERS, bloom, petals, bounds, core, mouth, drop, letterTimes, letterPos };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else (root.Muse = root.Muse || {}).rose = api;
})(this);
