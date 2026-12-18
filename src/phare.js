// Quatrième œuvre : la nuit, un phare balaie l'horizon ; son faisceau révèle un voilier (corne de brume à 18 s).
// L'aube rougit le ciel, le soleil jaillit de l'horizon (33 s) et un cœur de lumière se trace autour de lui
// (achevé à 40 s). Modèle pur du temps (s) ; monde en pixels, cadre fixe, horizon à HY.
(function (root) {
  const W = 320, H = 200, HY = 112;
  const TOTAL = 44, HEART_DONE = 40;
  const LAMP = { x: 262, y: 57 };
  const PERIOD = 6, BEAM_R = 200; // une rotation en 6 s ; portée projetée du faisceau
  const EVENTS = {
    ignite: 1.5,
    horn: 18, // faisceau pointé vers la gauche, sur le voilier
    dawn: [26, 34],
    rise: [30, 33, 37], // le soleil émerge, se détache de l'horizon, monte
    lampOff: [32, 35],
    gulls: [35.5, 36.1, 38.4],
  };
  const SUN_UP = EVENTS.rise[1];
  const SUN = { x: 178, r: 9, top: 82 };
  const HEART_C = { x: SUN.x, y: 52 }, HEART_K = 2.2, HEART_AT = [34, HEART_DONE];
  const BOAT_SPEED = 8, BOAT_AT_HORN = LAMP.x - BEAM_R;

  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, u) => a + (b - a) * u;
  const prog = (t, [a, b]) => clamp((t - a) / (b - a), 0, 1);
  const ease = (u) => u * u * (3 - 2 * u);

  const lamp = (t) => ease(prog(t, [EVENTS.ignite, EVENTS.ignite + 0.5])) * (1 - ease(prog(t, EVENTS.lampOff)));

  // Faisceau : angle de rotation (π = vers la gauche, π/2 = vers le spectateur), abscisse visée à l'horizon.
  function beam(t) {
    const angle = Math.PI + 2 * Math.PI * (t - EVENTS.horn) / PERIOD;
    return { on: lamp(t), angle, aimX: LAMP.x + Math.cos(angle) * BEAM_R, facing: Math.sin(angle) };
  }
  // Instants où le faisceau fait face au spectateur (éclat), lampe allumée.
  function flareTimes() {
    const out = [];
    for (let t = EVENTS.horn - PERIOD / 4 - 10 * PERIOD; t < TOTAL; t += PERIOD) if (t > 0 && lamp(t) > 0.5) out.push(t);
    return out;
  }

  const boatX = (t) => BOAT_AT_HORN + (t - EVENTS.horn) * BOAT_SPEED;
  function boatLit(t) {
    const b = beam(t);
    return b.on > 0.5 && Math.cos(b.angle) < 0 && Math.abs(boatX(t) - b.aimX) < 14;
  }

  const dawn = (t) => ease(prog(t, EVENTS.dawn));
  function sunY(t) {
    const [a, b, c] = EVENTS.rise;
    if (t < a) return HY + SUN.r + 1;
    if (t < b) return lerp(HY + SUN.r, HY - SUN.r, prog(t, [a, b]));
    return lerp(HY - SUN.r, SUN.top, ease(prog(t, [b, c])));
  }
  const heartFraction = (t) => ease(prog(t, HEART_AT));

  // Cœur paramétrique (même courbe que l'avion et le feu), parcouru à vitesse constante depuis le creux.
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
    return [HEART_C.x + HEART_K * x, HEART_C.y + HEART_K * y];
  }

  // ---------- dessin ----------
  function rect(ctx, x, y, w, h, c) { ctx.fillStyle = c; ctx.fillRect(Math.round(x), Math.round(y), w, h); }
  function disc(ctx, x, y, r, c) { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x, y, Math.max(0, r), 0, 2 * Math.PI); ctx.fill(); }
  const mixA = (c0, c1, u) => c0.map((v, i) => Math.round(lerp(v, c1[i], u)));
  const rgb = (c, a = 1) => `rgba(${c.join(',')}, ${a.toFixed(3)})`;
  const mix = (c0, c1, u) => rgb(mixA(c0, c1, u));
  const rnd = (i) => { const s = Math.sin(i * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
  function glow(ctx, x, y, r, a, c = [255, 236, 180]) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, rgb(c, a)); g.addColorStop(1, rgb(c, 0));
    ctx.fillStyle = g; ctx.fillRect(x - r, y - r, 2 * r, 2 * r);
  }

  const SKY_NIGHT = [[7, 8, 24], [21, 26, 58], [43, 42, 78]];
  const SKY_DAWN = [[46, 62, 120], [196, 108, 128], [255, 180, 110]];
  function drawSky(ctx, t) {
    const d = dawn(t), g = ctx.createLinearGradient(0, 0, 0, HY);
    [0, 0.6, 1].forEach((s, i) => g.addColorStop(s, mix(SKY_NIGHT[i], SKY_DAWN[i], d)));
    rect(ctx, 0, 0, W, HY, g);
  }

  const STARS = Array.from({ length: 80 }, (_, i) => [rnd(i) * W, 3 + rnd(i + 100) * (HY - 20), rnd(i + 200)]);
  function drawStars(ctx, t) {
    const fade = 1 - dawn(t);
    if (fade <= 0) return;
    for (const [x, y, b] of STARS) rect(ctx, x, y, 1, 1, `rgba(235, 235, 255, ${((0.35 + 0.5 * b + 0.15 * Math.sin(t * 2 + b * 20)) * fade).toFixed(3)})`);
  }

  function drawSun(ctx, t) {
    const y = sunY(t);
    if (y > HY + SUN.r) return;
    glow(ctx, SUN.x, Math.min(y, HY), 60, 0.35 * dawn(t), [255, 190, 110]);
    ctx.save(); ctx.beginPath(); ctx.rect(0, 0, W, HY); ctx.clip();
    disc(ctx, SUN.x, y, SUN.r, '#ffd27a'); disc(ctx, SUN.x, y, SUN.r - 3, '#fff0c0');
    ctx.restore();
    const age = t - SUN_UP; // le soleil jaillit : éclat et onde
    if (age >= 0 && age < 2.5) {
      glow(ctx, SUN.x, y, 20 + 80 * Math.min(age, 1), 0.8 * Math.exp(-age * 1.5), [255, 240, 200]);
      ctx.strokeStyle = `rgba(255, 240, 200, ${Math.exp(-age * 2).toFixed(3)})`; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(SUN.x, y, SUN.r + 70 * age, Math.PI, 2 * Math.PI); ctx.stroke();
    }
  }

  // Faisceau : coin lumineux de la lanterne vers l'horizon ; éclat quand il fait face au spectateur.
  function drawBeam(ctx, t) {
    const b = beam(t);
    if (b.on <= 0) return;
    const c = Math.abs(Math.cos(b.angle)), a = 0.4 * b.on * (0.35 + 0.65 * c) * (b.facing < 0 ? 0.6 : 1);
    const endY = HY - 6, spread = 5 + 12 * c;
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createLinearGradient(LAMP.x, LAMP.y, b.aimX, endY);
    g.addColorStop(0, `rgba(255, 244, 200, ${a.toFixed(3)})`); g.addColorStop(1, 'rgba(255, 244, 200, 0)');
    ctx.fillStyle = g; ctx.beginPath();
    ctx.moveTo(LAMP.x, LAMP.y - 2); ctx.lineTo(b.aimX, endY - spread); ctx.lineTo(b.aimX, endY + spread); ctx.lineTo(LAMP.x, LAMP.y + 2);
    ctx.fill();
    // reflet sur l'eau sous le point visé
    for (let i = 0; i < 10; i++) {
      const y = HY + 2 + i * 2, w = 6 + i * 2, x = b.aimX - w / 2 + Math.sin(t * 3 + i) * 2;
      rect(ctx, x, y, w, 1, `rgba(255, 240, 190, ${(a * 0.6 * (1 - i / 10)).toFixed(3)})`);
    }
    glow(ctx, LAMP.x, LAMP.y, 8 + 30 * Math.pow(Math.max(0, b.facing), 6), b.on * (0.5 + 0.5 * Math.max(0, b.facing)), [255, 244, 200]);
    ctx.restore();
  }

  function drawSea(ctx, t) {
    const d = dawn(t);
    const g = ctx.createLinearGradient(0, HY, 0, H);
    g.addColorStop(0, mix([18, 26, 56], [150, 110, 140], d)); g.addColorStop(1, mix([6, 10, 26], [40, 50, 96], d));
    rect(ctx, 0, HY, W, H - HY, g);
    // vagues : tirets qui dérivent, plus grands et plus espacés vers le premier plan
    const crest = mixA([60, 80, 130], [255, 200, 170], d);
    for (let k = 0, y = HY + 2; y < H; k++, y += 2 + k * 0.6) {
      const len = 2 + k, gap = 14 + k * 3, off = (t * (4 + k) + rnd(k) * 50) % gap;
      for (let x = -gap + off; x < W; x += gap) rect(ctx, x + Math.sin(t + k) * 2, y, len, 1, rgb(crest, 0.25 + 0.02 * k));
    }
    // reflet du soleil
    const sy = sunY(t);
    if (sy <= HY + SUN.r) {
      const a = 0.6 * dawn(t) * clamp((HY + SUN.r - sy) / (2 * SUN.r), 0, 1);
      for (let i = 0, y = HY + 1; y < H; i++, y += 3) {
        const w = 4 + i * 1.5, x = SUN.x - w / 2 + Math.sin(t * 2.5 + i * 1.3) * (1 + i * 0.3);
        rect(ctx, x, y, w, 1, `rgba(255, 220, 150, ${(a * (1 - i / 32)).toFixed(3)})`);
      }
    }
  }

  // Voilier à l'horizon ; sa voile s'éclaire quand le faisceau le touche, et à l'aube.
  function drawBoat(ctx, t) {
    const x = boatX(t), y = HY + Math.round(Math.sin(t * 1.7) * 0.6);
    if (x < -20 || x > W + 20) return;
    const lit = boatLit(t), d = dawn(t);
    const hull = mix([10, 12, 24], [70, 40, 50], d);
    const sail = lit ? '#fff6dc' : mix([40, 44, 70], [255, 200, 180], d);
    rect(ctx, x - 6, y - 2, 12, 2, hull); rect(ctx, x - 4, y, 8, 1, hull);
    rect(ctx, x, y - 13, 1, 11, hull);
    ctx.fillStyle = sail; ctx.beginPath(); ctx.moveTo(x - 1, y - 12); ctx.lineTo(x - 1, y - 3); ctx.lineTo(x - 7, y - 3); ctx.fill();
    ctx.beginPath(); ctx.moveTo(x + 2, y - 11); ctx.lineTo(x + 2, y - 3); ctx.lineTo(x + 6, y - 3); ctx.fill();
    if (d < 1) { rect(ctx, x + 5, y - 4, 1, 1, '#ffcf6a'); glow(ctx, x + 5, y - 4, 4, 0.4 * (1 - d), [255, 200, 100]); }
    if (lit) glow(ctx, x, y - 6, 14, 0.35, [255, 244, 200]);
  }

  const GULLS = [[0, 20, 1], [0.6, 30, 0.8]]; // [retard, hauteur, échelle]
  function drawGulls(ctx, t) {
    for (const [delay, h, s] of GULLS) {
      const u = t - EVENTS.gulls[0] - delay;
      if (u < 0) continue;
      const x = LAMP.x - 10 - u * 18 * s, y = LAMP.y - h + Math.sin(u * 0.9) * 6, f = Math.sin(u * 10) > 0 ? -1 : 1;
      const c = mix([40, 40, 60], [60, 40, 60], dawn(t));
      rect(ctx, x - 3, y + f, 1, 1, c); rect(ctx, x - 2, y, 2, 1, c); rect(ctx, x, y + 1, 1, 1, c); rect(ctx, x + 1, y, 2, 1, c); rect(ctx, x + 3, y + f, 1, 1, c);
    }
  }

  function drawLighthouse(ctx, t) {
    const d = dawn(t);
    // rocher
    const rock = mix([20, 22, 34], [80, 60, 70], d), edge = mix([36, 38, 56], [150, 110, 110], d);
    ctx.fillStyle = rock; ctx.beginPath(); ctx.moveTo(222, 152);
    for (let x = 222; x <= 306; x += 4) ctx.lineTo(x, 152 - Math.round(26 * Math.sin(Math.PI * (x - 222) / 84) + 3 * rnd(x)));
    ctx.lineTo(306, 152); ctx.fill();
    for (let x = 230; x < 300; x += 7) rect(ctx, x, 152 - Math.round(22 * Math.sin(Math.PI * (x - 222) / 84)), 3, 1, edge);
    // tour rayée, effilée
    const base = 128, top = 66, x = LAMP.x;
    const red = mix([90, 20, 26], [200, 70, 70], d), white = mix([120, 120, 140], [250, 230, 220], d);
    for (let y = top; y < base; y++) {
      const w = Math.round(lerp(6, 8, (y - top) / (base - top)));
      rect(ctx, x - w, y, 2 * w, 1, Math.floor((y - top) / 10) % 2 ? red : white);
      rect(ctx, x + w - 2, y, 2, 1, 'rgba(0, 0, 0, 0.25)');
    }
    rect(ctx, x - 1, 100, 2, 4, '#1a1a26'); // fenêtre
    // galerie, lanterne, dôme
    const iron = mix([14, 14, 22], [50, 40, 50], d);
    rect(ctx, x - 9, top - 2, 18, 2, iron);
    for (let i = -8; i <= 8; i += 3) rect(ctx, x + i, top - 5, 1, 3, iron);
    rect(ctx, x - 9, top - 5, 18, 1, iron);
    const on = lamp(t);
    rect(ctx, x - 5, top - 12, 10, 7, on > 0 ? mix([60, 60, 70], [255, 240, 190], on) : '#2a2e40');
    rect(ctx, x - 5, top - 12, 1, 7, iron); rect(ctx, x + 4, top - 12, 1, 7, iron);
    ctx.fillStyle = red; ctx.beginPath(); ctx.moveTo(x - 6, top - 12); ctx.lineTo(x, top - 19); ctx.lineTo(x + 6, top - 12); ctx.fill();
    rect(ctx, x, top - 21, 1, 2, iron);
    // écume au pied du rocher
    for (let i = 0; i < 28; i++) {
      const fx = 220 + rnd(i) * 90, ph = t * 1.3 + rnd(i + 9) * 6;
      const a = Math.max(0, Math.sin(ph)) * 0.8;
      if (a > 0.05) rect(ctx, fx, 151 - Math.round(3 * Math.max(0, Math.sin(ph))), 2, 1, `rgba(230, 236, 255, ${a.toFixed(3)})`);
    }
  }

  // Cœur de lumière : étincelles dorées le long du contour déjà tracé ; la tête du tracé brille davantage.
  const HEART_N = 150;
  function drawHeart(ctx, t) {
    const fr = heartFraction(t);
    if (fr <= 0) return;
    const n = Math.floor(fr * HEART_N);
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i <= n; i++) { const [x, y] = heartPoint(i / HEART_N); glow(ctx, x, y, 7, 0.12, [255, 220, 140]); }
    ctx.restore();
    for (let i = 0; i <= n; i++) {
      const [x, y] = heartPoint(i / HEART_N), head = n - i < 4 && fr < 1;
      const s = head ? 2 : (Math.sin(t * 6 + i * 1.9) > 0.3 ? 1.5 : 1);
      disc(ctx, x, y, s, head ? '#fffbe8' : '#ffe2a0');
    }
  }

  function create(canvas) {
    canvas.width = W; canvas.height = H;
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    function draw(t) {
      drawSky(ctx, t);
      drawStars(ctx, t);
      drawSun(ctx, t);
      drawSea(ctx, t);
      drawBoat(ctx, t);
      drawBeam(ctx, t);
      drawGulls(ctx, t);
      drawLighthouse(ctx, t);
      drawHeart(ctx, t);
    }
    return { draw };
  }

  const api = {
    create, W, H, HY, TOTAL, HEART_DONE, SUN_UP, LAMP, PERIOD, EVENTS, SUN,
    lamp, beam, flareTimes, boatX, boatLit, dawn, sunY, heartPoint, heartFraction,
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else (root.Muse = root.Muse || {}).phare = api;
})(this);
