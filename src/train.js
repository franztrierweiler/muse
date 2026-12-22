// Septième œuvre : nuit sombre sur la campagne. Au loin, un train aux vitres allumées traverse l'image de droite
// à gauche, passe un viaduc au-dessus d'une rivière et disparaît derrière une colline ; la fenêtre d'une ferme
// reste seule. Modèle pur du temps (s) ; monde en pixels, cadre fixe, rails à RAIL.
(function (root) {
  const W = 320, H = 200, RAIL = 134;
  const TOTAL = 45, POEM_AT = 18;
  const LOCO = 17, CAR = 18, GAP = 1, CARS = 7;
  const LEN = LOCO + CARS * (CAR + GAP);
  const HIDE_X = 22; // à gauche de cette abscisse, la colline cache tout le train
  const EVENTS = {
    cross: [8, 37], // la locomotive entre à droite ; la queue du train est cachée par la colline
    fade: [37, 42], // la lueur s'éteint derrière la colline
    whistles: [5, 39.5],
  };
  const VIADUCT = { from: 122, to: 214, n: 6 };
  const RIVER = { x: 168, top: 152 };
  const FARM = { x: 262, y: 172 };

  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, u) => a + (b - a) * u;
  const prog = (t, [a, b]) => clamp((t - a) / (b - a), 0, 1);
  const ease = (u) => u * u * (3 - 2 * u);
  const rnd = (i) => { const s = Math.sin(i * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };

  // Abscisse de l'avant du train ; il s'étend vers la droite sur LEN pixels. Vitesse constante.
  const headX = (t) => lerp(W + 4, HIDE_X - LEN, prog(t, EVENTS.cross));
  // Présence sonore : le train s'entend avant d'être vu, puis s'éloigne.
  const presence = (t) => ease(prog(t, [2, 20])) * (1 - ease(prog(t, [27, 43])));
  // Lueur derrière la colline : croît quand le train y entre, s'éteint après son passage.
  const hillGlow = (t) => clamp((HIDE_X - headX(t)) / 60, 0, 1) * (1 - ease(prog(t, EVENTS.fade)));
  // Profil de la colline de gauche, au premier plan.
  const hillY = (x) => 110 + 44 * ease(clamp(x / 64, 0, 1));
  const riverHalf = (y) => (y < RIVER.top ? 0 : 34 + (y - RIVER.top) * 0.55);

  // Vitres d'un train dont l'avant est en x : [abscisse, allumée].
  function windows(x) {
    const out = [];
    for (let c = 0; c < CARS; c++) {
      const cx = x + LOCO + GAP + c * (CAR + GAP);
      for (let k = 0; k < 5; k++) out.push([cx + 2 + k * 3, rnd(c * 5 + k + 40) > 0.14]);
    }
    return out;
  }

  // Bosquets devant la voie : ils masquent le train par instants.
  function grove(seed, x, base, w, h, n) {
    return Array.from({ length: n }, (_, i) => {
      const u = rnd(seed + i) * 2 - 1, v = rnd(seed + i + 50);
      return { x: x + u * w, y: base - v * h * (1 - 0.6 * u * u), r: 2.5 + 2.5 * rnd(seed + i + 100) };
    });
  }
  const TREES = [
    ...grove(100, 84, 148, 11, 24, 34), ...grove(300, 106, 150, 6, 12, 14),
    ...grove(500, 236, 150, 8, 27, 28), ...grove(700, 296, 156, 13, 30, 40),
  ];

  // ---------- dessin ----------
  function rect(ctx, x, y, w, h, c) { ctx.fillStyle = c; ctx.fillRect(Math.round(x), Math.round(y), w, h); }
  function disc(ctx, x, y, r, c) { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x, y, r, 0, 2 * Math.PI); ctx.fill(); }
  const rgb = (c, a = 1) => `rgba(${c.join(',')}, ${clamp(a, 0, 1).toFixed(3)})`;
  const WARM = [255, 196, 96];
  function glow(ctx, x, y, r, a, c, sy = 1) {
    ctx.save(); ctx.translate(x, y); ctx.scale(1, sy);
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
    g.addColorStop(0, rgb(c, a)); g.addColorStop(1, rgb(c, 0));
    ctx.fillStyle = g; ctx.fillRect(-r, -r, 2 * r, 2 * r); ctx.restore();
  }
  // Terrain rempli sous un profil, colonne par colonne.
  function land(ctx, fn, c, from = 0, to = W) {
    ctx.fillStyle = c;
    for (let x = from; x < to; x++) { const y = Math.round(fn(x)); ctx.fillRect(x, y, 1, H - y); }
  }

  const STARS = Array.from({ length: 90 }, (_, i) => [rnd(i + 2000) * W, 2 + rnd(i + 2100) * 104, rnd(i + 2200)]);
  function drawSky(ctx, t) {
    const g = ctx.createLinearGradient(0, 0, 0, 125);
    g.addColorStop(0, 'rgb(3, 4, 12)'); g.addColorStop(0.6, 'rgb(9, 13, 30)'); g.addColorStop(1, 'rgb(24, 31, 54)');
    rect(ctx, 0, 0, W, H, g);
    for (const [x, y, b] of STARS) rect(ctx, x, y, 1, 1, rgb([214, 222, 255], (0.15 + 0.55 * b * b) * (0.75 + 0.25 * Math.sin(t * 1.6 + b * 30))));
  }
  const farHill = (x) => 114 - 6 * Math.sin(x / 41 + 1) - 3 * Math.sin(x / 17);
  const midHill = (x) => 123 - 3 * Math.sin(x / 29 + 4) - 1.5 * Math.sin(x / 11);

  // Talus de part et d'autre du viaduc : la vallée se creuse sous les arches.
  function bank(x) {
    const d = x < VIADUCT.from ? 0 : x > VIADUCT.to ? 0 : Math.min(x - VIADUCT.from, VIADUCT.to - x);
    return RAIL + 1 + 18 * ease(clamp(d / 16, 0, 1));
  }
  function drawViaduct(ctx) {
    const c = 'rgb(15, 18, 30)', { from, to, n } = VIADUCT, step = (to - from) / n;
    ctx.fillStyle = c;
    for (let x = from; x < to; x++) {
      const u = ((x - from) % step) / step * 2 - 1; // -1 à 1 dans l'arche
      const pier = Math.abs(u) > 0.76;
      const bottom = pier ? RIVER.top + 3 : RAIL + 3 + 5 * (1 - Math.sqrt(1 - (u / 0.8) ** 2));
      ctx.fillRect(x, RAIL, 1, Math.round(bottom) - RAIL);
    }
    rect(ctx, from, RAIL, to - from, 1, 'rgb(28, 33, 50)');
  }

  function drawTrain(ctx, t) {
    const x = Math.round(headX(t));
    if (x > W + 60 || x + LEN < 0) return;
    const top = RAIL - 7, body = 'rgb(5, 6, 11)';
    glow(ctx, x + LOCO + (LEN - LOCO) / 2, RAIL - 3, LEN / 2 + 6, 0.2, WARM, 0.13); // halo du convoi
    // faisceau du phare
    const g = ctx.createLinearGradient(x, 0, x - 48, 0);
    g.addColorStop(0, rgb([255, 240, 200], 0.4)); g.addColorStop(1, rgb([255, 240, 200], 0));
    ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(x, RAIL - 3); ctx.lineTo(x - 48, RAIL - 8); ctx.lineTo(x - 48, RAIL); ctx.fill();
    rect(ctx, x + 2, top, LOCO - 2, 6, body); rect(ctx, x, top + 3, 3, 3, body); rect(ctx, x + 1, top + 1, 2, 2, body);
    rect(ctx, x + 4, top + 1, 2, 2, rgb(WARM, 0.55)); // cabine
    for (let c = 0; c < CARS; c++) {
      const cx = x + LOCO + GAP + c * (CAR + GAP);
      rect(ctx, cx, top, CAR, 6, body);
      rect(ctx, cx - GAP, RAIL - 2, GAP, 1, body);
    }
    for (let k = 0; k < LEN - 2; k += 4) rect(ctx, x + 2 + k, RAIL - 1, 2, 1, body);
    for (const [wx, on] of windows(x)) rect(ctx, wx, top + 2, 2, 2, on ? 'rgb(255, 206, 112)' : 'rgb(46, 38, 34)');
    rect(ctx, x + LEN - 1, RAIL - 3, 1, 1, 'rgb(230, 50, 40)');
    glow(ctx, x, RAIL - 3, 9, 0.9, [255, 244, 214]);
    rect(ctx, x - 1, RAIL - 4, 2, 2, 'rgb(255, 250, 232)');
  }

  function drawRiver(ctx, t) {
    for (let y = RIVER.top; y < H; y++) {
      const hw = riverHalf(y), u = (y - RIVER.top) / (H - RIVER.top);
      rect(ctx, RIVER.x - hw, y, Math.round(2 * hw), 1, `rgb(${Math.round(lerp(17, 5, u))}, ${Math.round(lerp(23, 8, u))}, ${Math.round(lerp(42, 18, u))})`);
    }
    // reflets : chaque vitre s'étire en une traînée verticale qui tremble
    const streak = (wx, c, a) => {
      for (let y = RIVER.top + 1; y < RIVER.top + 32; y += 2) {
        const x = wx + Math.sin(t * 2.4 + y * 0.9) * (0.5 + (y - RIVER.top) / 14);
        if (Math.abs(x - RIVER.x) > riverHalf(y) - 2) continue;
        const f = 1 - (y - RIVER.top) / 32;
        rect(ctx, x, y, 2, 1, rgb(c, a * f * (0.6 + 0.4 * Math.sin(t * 3 + y * 1.7 + wx * 0.2))));
      }
    };
    const x = headX(t);
    for (const [wx, on] of windows(x)) if (on) streak(wx, WARM, 0.55);
    streak(x, [255, 244, 214], 0.9);
    for (let i = 0; i < 16; i++) { // rides sombres
      const y = RIVER.top + 4 + rnd(i + 900) * 42, hw = riverHalf(y) - 8;
      rect(ctx, RIVER.x + Math.sin(t * 0.15 + i * 2.1) * hw, y, 5, 1, rgb([60, 72, 108], 0.25));
    }
  }

  function drawFarm(ctx, t) {
    const { x, y } = FARM, wall = 'rgb(7, 8, 14)', roof = 'rgb(13, 15, 25)';
    glow(ctx, x + 5, y - 5, 20, 0.22 + 0.02 * Math.sin(t * 5), WARM);
    rect(ctx, x, y - 9, 20, 11, wall);
    for (let k = 0; k < 6; k++) rect(ctx, x - 2 + k, y - 9 - k, 24 - 2 * k, 1, roof);
    rect(ctx, x + 14, y - 18, 3, 6, wall);
    rect(ctx, x + 4, y - 6, 3, 3, 'rgb(255, 190, 88)');
    rect(ctx, x + 20, y - 5, 12, 7, wall); rect(ctx, x + 19, y - 6, 14, 1, roof);
  }

  function create(canvas) {
    canvas.width = W; canvas.height = H;
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    function draw(t) {
      drawSky(ctx, t);
      land(ctx, farHill, 'rgb(15, 20, 36)');
      const hg = hillGlow(t);
      if (hg > 0) glow(ctx, 10, 118, 46, 0.4 * hg, WARM, 0.5);
      land(ctx, midHill, 'rgb(10, 14, 25)');
      land(ctx, bank, 'rgb(8, 11, 19)');
      drawRiver(ctx, t);
      drawViaduct(ctx);
      drawTrain(ctx, t);
      for (const c of TREES) disc(ctx, c.x, c.y, c.r, 'rgb(3, 5, 9)');
      // champs du premier plan, de chaque côté de la rivière
      for (let y = 146; y < H; y++) {
        const hw = Math.max(riverHalf(y), 34), a = `rgb(4, 6, ${y % 9 === 0 ? 13 : 10})`;
        rect(ctx, 0, y, Math.round(RIVER.x - hw), 1, a); rect(ctx, RIVER.x + hw, y, W, 1, a);
      }
      // bord irrégulier des champs, puis colline de gauche de la même teinte
      for (let x = 0; x < W; x++) {
        if (Math.abs(x - RIVER.x) < 38) continue;
        const h = Math.round(1.6 + 1.6 * Math.sin(x / 13) + 1.2 * rnd(x + 5000));
        if (h > 0) rect(ctx, x, 146 - h, 1, h, 'rgb(4, 6, 10)');
      }
      land(ctx, hillY, 'rgb(4, 6, 10)', 0, 64);
      drawFarm(ctx, t);
    }
    return { draw };
  }

  const api = { create, W, H, RAIL, TOTAL, POEM_AT, LEN, HIDE_X, EVENTS, VIADUCT, RIVER, TREES, headX, presence, hillGlow, hillY, riverHalf, windows };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else (root.Muse = root.Muse || {}).train = api;
})(this);
