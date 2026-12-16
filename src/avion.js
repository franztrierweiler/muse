// Deuxième œuvre : un petit avion à hélices décolle d'un aérodrome, survole la montagne,
// traverse les nuages, redescend, trace au fumigène un cœur en deux passes (achevé à 30 s) puis disparaît.
// draw(t) est une fonction pure du temps (s). Monde en pixels, sol à GY ; la caméra suit l'avion.
(function (root) {
  const W = 320, H = 200, GY = 180;
  const PLANE_Y = GY - 7; // centre de l'avion, roues au sol
  const START_X = 40, ROLL = [3, 7], ROLL_DIST = 200;
  const MOUNTAIN = [[380, 180], [420, 150], [445, 140], [470, 105], [490, 88], [510, 70], [528, 84],
    [548, 96], [575, 120], [600, 140], [640, 180]];
  const CLOUDS = { x0: 690, x1: 960, y0: 22, y1: 72 };
  const HEART = { x: 1180, y: 50, k: 3.2, from: 22, to: 30 }; // (x, y) : creux du cœur
  // Le fumigène sort de la queue : la fumée suit l'avion avec LAG secondes de retard.
  const LAG = 0.15;
  // Passe 1 : creux → lobe droit → pointe ; boucle fumigène coupé ; passe 2 : pointe → lobe gauche → creux.
  const STROKES = [[HEART.from, 25], [27, HEART.to - LAG]];
  const VANISH = [HEART.to - LAG, 34];
  const TOTAL = 37;
  const CAM_HEART = HEART.x - W / 2;

  // Vol : repères [t, x, y], interpolés en Hermite.
  const AIR = [
    [ROLL[1], START_X + ROLL_DIST, PLANE_Y], [9, 400, 128], [11, 510, 48], [13, 625, 52], [15, 745, 42],
    [17, 880, 46], [19, 1000, 82], [20.5, 1100, 112], [22, HEART.x, HEART.y],
  ];

  // Moteur : [t, fréquence (Hz), volume] — lu par moteur.js.
  const ENGINE = [[0, 48, 0], [0.6, 48, 0.25], [3, 52, 0.3], [7, 92, 0.85], [14, 100, 0.8], [18, 96, 0.7],
    [20.5, 118, 0.9], [22, 108, 0.85], [24.5, 92, 0.75], [25.5, 82, 0.7], [26.4, 128, 0.95], [27.2, 104, 0.8],
    [29, 112, 0.85], [30, 104, 0.8], [34, 70, 0]];

  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, u) => a + (b - a) * u;
  const prog = (t, [a, b]) => clamp((t - a) / (b - a), 0, 1);
  const ease = (u) => u * u * (3 - 2 * u);

  function mountainY(x) {
    for (let i = 1; i < MOUNTAIN.length; i++) {
      const [x0, y0] = MOUNTAIN[i - 1], [x1, y1] = MOUNTAIN[i];
      if (x >= x0 && x <= x1) return lerp(y0, y1, (x - x0) / (x1 - x0));
    }
    return GY;
  }

  // ---------- trajectoire ----------
  // Interpolation de Hermite entre repères [t, x, y] ; tangentes imposées aux extrémités si données.
  function hermite(keys, t, first, last) {
    const tangent = (j) => {
      if (j === 0 && first) return first;
      if (j === keys.length - 1 && last) return last;
      const a = keys[Math.max(0, j - 1)], b = keys[Math.min(keys.length - 1, j + 1)];
      return [(b[1] - a[1]) / (b[0] - a[0]), (b[2] - a[2]) / (b[0] - a[0])];
    };
    let i = 0;
    while (i < keys.length - 2 && t > keys[i + 1][0]) i++;
    const [t0, x0, y0] = keys[i], [t1, x1, y1] = keys[i + 1], d = t1 - t0, u = clamp((t - t0) / d, 0, 1);
    const m0 = tangent(i), m1 = tangent(i + 1);
    const h00 = 2 * u ** 3 - 3 * u ** 2 + 1, h10 = u ** 3 - 2 * u ** 2 + u, h01 = -2 * u ** 3 + 3 * u ** 2, h11 = u ** 3 - u ** 2;
    return [h00 * x0 + h10 * d * m0[0] + h01 * x1 + h11 * d * m1[0], h00 * y0 + h10 * d * m0[1] + h01 * y1 + h11 * d * m1[1]];
  }

  // Cœur paramétrique, parcouru à vitesse constante depuis le creux, dans le sens horaire.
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
    return [HEART.x + HEART.k * x, HEART.y + HEART.k * y];
  }

  const air = (t) => hermite(AIR, t, [2 * ROLL_DIST / (ROLL[1] - ROLL[0]), 0]); // vitesse en fin de roulage

  // Boucle sous la pointe, fumigène coupé : arrive en descendant vers la gauche, repart en montant vers la gauche.
  const TIP = heartPoint(0.5);
  const unit = ([x, y]) => { const n = Math.hypot(x, y); return [x / n, y / n]; };
  const SPEED = HLEN[HN] * HEART.k / 2 / (STROKES[0][1] - STROKES[0][0]);
  const IN = unit([TIP[0] - heartPoint(0.49)[0], TIP[1] - heartPoint(0.49)[1]]);
  const OUT = unit([heartPoint(0.51)[0] - TIP[0], heartPoint(0.51)[1] - TIP[1]]);
  const [L0, L1] = [STROKES[0][1], STROKES[1][0]], LD = (L1 - L0) / 4;
  const LOOP = [[L0, ...TIP], [L0 + LD, TIP[0] - 20, TIP[1] + 24], [L0 + 2 * LD, TIP[0], TIP[1] + 46],
    [L0 + 3 * LD, TIP[0] + 20, TIP[1] + 24], [L1, ...TIP]];
  const loop = (t) => hermite(LOOP, t, [IN[0] * SPEED, IN[1] * SPEED], [OUT[0] * SPEED, OUT[1] * SPEED]);

  function pos(t) {
    if (t < ROLL[0]) return [START_X, PLANE_Y];
    if (t < ROLL[1]) { const u = prog(t, ROLL); return [START_X + ROLL_DIST * u * u, PLANE_Y]; }
    if (t < HEART.from) return air(t);
    if (t < STROKES[0][1]) return heartPoint(0.5 * prog(t, STROKES[0]));
    if (t < STROKES[1][0]) return loop(t);
    if (t < STROKES[1][1]) return heartPoint(0.5 + 0.5 * prog(t, STROKES[1]));
    const u = prog(t, VANISH); // s'éloigne vers le haut, au loin
    return [HEART.x + 110 * u, HEART.y + 20 * u - 55 * u * u];
  }

  function plane(t) {
    const [x, y] = pos(t), a = pos(t - 0.06), b = pos(t + 0.06);
    const dx = b[0] - a[0], dy = b[1] - a[1];
    return {
      x, y,
      angle: dx * dx + dy * dy < 1e-6 ? 0 : Math.atan2(dy, dx),
      scale: 1 - 0.85 * ease(prog(t, VANISH)),
      alpha: 1 - prog(t, [32.5, VANISH[1]]),
      visible: t < VANISH[1],
    };
  }

  function camera(t) {
    if (t >= HEART.from) return CAM_HEART;
    return Math.round(clamp(pos(t)[0] - 110, 0, CAM_HEART));
  }

  // ---------- dessin ----------
  function rect(ctx, x, y, w, h, c) { ctx.fillStyle = c; ctx.fillRect(x, y, w, h); }
  function disc(ctx, x, y, r, c) { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x, y, r, 0, 2 * Math.PI); ctx.fill(); }

  function drawSky(ctx) {
    const g = ctx.createLinearGradient(0, 0, 0, GY);
    g.addColorStop(0, '#3d6fb6'); g.addColorStop(0.55, '#8fb8e8'); g.addColorStop(1, '#ffd9a8');
    rect(ctx, 0, 0, W, GY, g);
    const sun = ctx.createRadialGradient(44, 38, 4, 44, 38, 40);
    sun.addColorStop(0, 'rgba(255, 244, 200, 0.9)'); sun.addColorStop(1, 'rgba(255, 244, 200, 0)');
    ctx.fillStyle = sun; ctx.fillRect(0, 0, 90, 80);
    disc(ctx, 44, 38, 10, '#fff4c8');
  }

  function drawRidge(ctx, cam, k, color, fy) {
    ctx.fillStyle = color;
    for (let sx = 0; sx < W; sx++) {
      const y = Math.round(fy(sx + cam * k));
      ctx.fillRect(sx, y, 1, GY - y);
    }
  }

  const DECOR = Array.from({ length: 10 }, (_, i) => [i * 170 + (i * 61) % 70, 18 + (i * 37) % 45, 6 + (i % 3) * 2]);
  function drawFarClouds(ctx, cam) {
    for (const [x, y, r] of DECOR) {
      const sx = x - cam * 0.5;
      if (sx < -40 || sx > W + 40) continue;
      for (const [dx, dy, rr] of [[0, 0, r], [r, 2, r * 0.8], [-r, 2, r * 0.7], [r * 0.4, -r * 0.4, r * 0.7]]) {
        disc(ctx, sx + dx, y + dy, rr, 'rgba(255, 250, 245, 0.55)');
      }
    }
  }

  const PUFFS = Array.from({ length: 26 }, (_, i) => ({
    x: CLOUDS.x0 + 15 + (i * 53) % (CLOUDS.x1 - CLOUDS.x0 - 30),
    y: CLOUDS.y0 + 12 + (i * 19) % (CLOUDS.y1 - CLOUDS.y0 - 24),
    r: 11 + (i * 7) % 9,
    front: i % 3 === 0,
  }));
  function drawCloudBank(ctx, cam, front) {
    if (cam + W < CLOUDS.x0 - 30 || cam > CLOUDS.x1 + 30) return;
    ctx.save();
    if (front) ctx.globalAlpha = 0.9;
    for (const p of PUFFS) if (p.front === front) disc(ctx, p.x - cam, p.y + 3, p.r, '#c9cbe0');
    for (const p of PUFFS) if (p.front === front) disc(ctx, p.x - cam, p.y, p.r, '#f7f4fb');
    for (const p of PUFFS) if (p.front === front) disc(ctx, p.x - cam - 3, p.y - 3, p.r * 0.5, '#ffffff');
    ctx.restore();
  }

  function drawMountain(ctx, cam) {
    if (cam + W < MOUNTAIN[0][0] || cam > MOUNTAIN[MOUNTAIN.length - 1][0]) return;
    const poly = (pts, c) => {
      ctx.fillStyle = c; ctx.beginPath();
      pts.forEach(([x, y], i) => (i ? ctx.lineTo(x - cam, y) : ctx.moveTo(x - cam, y)));
      ctx.closePath(); ctx.fill();
    };
    poly(MOUNTAIN, '#8b7b70');
    const peak = MOUNTAIN.findIndex(([, y]) => y === Math.min(...MOUNTAIN.map((p) => p[1])));
    poly([...MOUNTAIN.slice(peak), [MOUNTAIN[peak][0], GY]], '#74655c'); // versant à l'ombre
    ctx.save();
    poly(MOUNTAIN, 'rgba(0,0,0,0)'); ctx.clip();
    for (let x = MOUNTAIN[0][0]; x < MOUNTAIN[MOUNTAIN.length - 1][0]; x += 4) {
      rect(ctx, x - cam, 0, 4, 94 + (x * 7) % 9, x < MOUNTAIN[peak][0] ? '#f4f6fb' : '#d8deea'); // neige
    }
    ctx.restore();
  }

  const TREES = [310, 326, 352, 368, 655, 672, 990, 1352, 1370, 1395, 1420, 1460, 1490, 1530];
  function drawGround(ctx, cam, t) {
    rect(ctx, 0, GY, W, H - GY, '#5f9a48');
    rect(ctx, 0, GY, W, 1, '#79b85a');
    for (let sx = 0; sx < W; sx++) if ((sx + cam) % 11 === 0) rect(ctx, sx, GY + 4 + ((sx + cam) % 3) * 4, 2, 1, '#4c8139');
    // lac de la vallée
    const lx = 1030 - cam;
    if (lx < W && lx + 300 > 0) {
      rect(ctx, lx, GY + 2, 300, 9, '#4f86c6'); rect(ctx, lx + 6, GY + 1, 288, 1, '#6fa0d8');
      for (let i = 0; i < 12; i++) {
        const a = 0.3 + 0.3 * Math.sin(t * 2 + i * 1.9);
        rect(ctx, lx + 10 + i * 24, GY + 4 + (i % 3) * 2, 3, 1, `rgba(255, 255, 255, ${a.toFixed(3)})`);
      }
    }
    // piste
    if (cam < 300) {
      rect(ctx, 20 - cam, GY + 1, 270, 6, '#55565c');
      for (let x = 26; x < 284; x += 14) rect(ctx, x - cam, GY + 3, 7, 1, '#e9e6dc');
    }
    for (const x of TREES) {
      const sx = x - cam;
      if (sx < -8 || sx > W + 8) continue;
      rect(ctx, sx, GY - 4, 2, 4, '#5a3c22');
      rect(ctx, sx - 4, GY - 9, 10, 5, '#2f6b3a'); rect(ctx, sx - 3, GY - 13, 8, 4, '#3a7d44'); rect(ctx, sx - 1, GY - 16, 4, 3, '#4c9152');
    }
  }

  function drawAerodrome(ctx, cam, t) {
    if (cam > 260) return;
    // hangar
    const hx = 60 - cam;
    rect(ctx, hx, GY - 22, 44, 22, '#b9a58b');
    for (let i = 0; i < 6; i++) rect(ctx, hx + 2 + i * 2, GY - 26 - Math.round(Math.sin((i + 0.5) / 22 * Math.PI) * 6), 40 - i * 4, 4, '#8f4a3a');
    rect(ctx, hx, GY - 26, 44, 4, '#8f4a3a');
    rect(ctx, hx + 8, GY - 16, 28, 16, '#3a3230');
    for (let x = hx + 10; x < hx + 36; x += 5) rect(ctx, x, GY - 16, 1, 16, '#4a403c');
    // tour de contrôle et balise
    const tx = 140 - cam;
    rect(ctx, tx, GY - 30, 6, 30, '#d9d2c4');
    rect(ctx, tx - 4, GY - 38, 14, 8, '#cfc6b6'); rect(ctx, tx - 3, GY - 36, 12, 3, '#9fd3ff');
    rect(ctx, tx - 5, GY - 40, 16, 2, '#8f4a3a');
    if (Math.floor(t * 2) % 2 === 0) rect(ctx, tx + 2, GY - 43, 2, 3, '#ff5a3a');
    // manche à air
    const wx = 230 - cam;
    rect(ctx, wx, GY - 20, 1, 20, '#8c8c90');
    ['#ff7a2a', '#ffffff', '#ff7a2a', '#ffffff'].forEach((c, k) => {
      rect(ctx, wx + 1 + k * 3, GY - 20 + Math.round(Math.sin(t * 6 - k) * k * 0.5), 3, 3 - (k > 2 ? 1 : 0), c);
    });
  }

  // Bouffées de fumigène visibles à l'instant t : émises toutes les DT s pendant les passes,
  // denses à la sortie, puis elles gonflent, se diluent et dérivent avec le vent.
  const DT = 0.02, WIND = [0.8, -0.25];
  function puffs(t) {
    const out = [];
    STROKES.forEach(([a, b], s) => {
      for (let te = a, i = 0; te <= b + 1e-9 && te + LAG <= t; te += DT, i++) {
        const age = t - te - LAG, [x, y] = pos(te), k = s * 1000 + i;
        const swirl = Math.min(age, 3) * 0.5;
        out.push({
          x: x + WIND[0] * age + Math.sin(age * 1.3 + k * 0.7) * swirl,
          y: y + WIND[1] * age + Math.cos(age * 1.1 + k * 1.3) * swirl,
          r: (1 + 3 * (1 - Math.exp(-age / 1.2)) + 0.08 * age) * (te - a < 0.15 ? 1.4 : 1) + 0.4 * Math.sin(k * 2.3),
          a: Math.max(0.35, 0.95 - 0.05 * age),
          fresh: Math.exp(-age / 0.8), // 1 à la sortie du fumigène, tend vers 0
          from: [x, y], // point d'émission
        });
      }
    });
    return out;
  }

  function drawSmoke(ctx, t, cam) {
    const ps = puffs(t);
    for (const p of ps) disc(ctx, p.x - cam + 0.8, p.y + 1, p.r, `rgba(170, 45, 80, ${(p.a * 0.45).toFixed(3)})`);
    for (const p of ps) {
      const g = Math.round(lerp(120, 70, p.fresh)), b = Math.round(lerp(150, 100, p.fresh));
      disc(ctx, p.x - cam, p.y, p.r, `rgba(255, ${g}, ${b}, ${p.a.toFixed(3)})`);
    }
    for (const p of ps) disc(ctx, p.x - cam - p.r * 0.3, p.y - p.r * 0.3, p.r * 0.45, `rgba(255, 210, 220, ${(p.a * 0.35).toFixed(3)})`);
  }

  function drawPlane(ctx, p, t, cam) {
    if (!p.visible) return;
    ctx.save();
    ctx.globalAlpha = p.alpha;
    ctx.translate(p.x - cam, p.y); ctx.rotate(p.angle); ctx.scale(p.scale, p.scale);
    const r = (x, y, w, h, c) => rect(ctx, x, y, w, h, c);
    r(-11, -7, 3, 6, '#c62f36'); // dérive
    r(-12, -1, 5, 1, '#8c1c22'); // stabilisateur
    r(-9, -2, 16, 5, '#d8343a'); // fuselage
    r(-9, 2, 16, 1, '#a82228');
    r(-7, -1, 12, 1, '#ffffff'); // bande
    r(0, -5, 5, 3, '#9fd3ff'); r(2, -4, 2, 2, '#e8b896'); r(2, -5, 2, 1, '#5a3a22'); // verrière et pilote
    r(-3, 0, 9, 2, '#8c1c22'); // aile
    r(7, -2, 2, 5, '#3a3a40'); // capot
    r(9, -1, 1, 3, '#222226'); // moyeu
    ctx.fillStyle = 'rgba(230, 230, 235, 0.45)'; ctx.fillRect(10, -6, 1, 13); // hélice en rotation
    r(10, Math.floor(t * 24) % 2 ? -6 : 1, 1, 6, '#e6e6ea');
    r(2, 3, 1, 2, '#333338'); r(1, 5, 3, 2, '#1e1e22'); r(-9, 3, 2, 1, '#1e1e22'); // train
    ctx.restore();
  }

  function drawSparkle(ctx, t, cam) {
    const u = prog(t, [VANISH[1], VANISH[1] + 1.5]);
    if (u <= 0 || u >= 1) return;
    const [x, y] = pos(VANISH[1]), a = Math.sin(Math.PI * u), s = Math.round(2 + 3 * a);
    const c = `rgba(255, 250, 220, ${a.toFixed(3)})`;
    rect(ctx, x - cam - s, y, 2 * s + 1, 1, c); rect(ctx, x - cam, y - s, 1, 2 * s + 1, c);
  }

  function create(canvas) {
    canvas.width = W; canvas.height = H;
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    const sky = document.createElement('canvas'); sky.width = W; sky.height = H;
    drawSky(sky.getContext('2d'));

    function draw(t) {
      const cam = camera(t), p = plane(t);
      ctx.drawImage(sky, 0, 0);
      drawFarClouds(ctx, cam);
      drawRidge(ctx, cam, 0.25, '#8a9cc4', (x) => 128 + 9 * Math.sin(x * 0.031) + 6 * Math.sin(x * 0.077 + 1.3) + 3 * Math.sin(x * 0.19));
      drawRidge(ctx, cam, 0.55, '#7fae6e', (x) => 160 + 6 * Math.sin(x * 0.045 + 0.5) + 4 * Math.sin(x * 0.11));
      drawCloudBank(ctx, cam, false);
      drawMountain(ctx, cam);
      drawGround(ctx, cam, t);
      drawAerodrome(ctx, cam, t);
      drawSmoke(ctx, t, cam);
      drawPlane(ctx, p, t, cam);
      drawCloudBank(ctx, cam, true);
      drawSparkle(ctx, t, cam);
    }
    return { draw };
  }

  const api = {
    create, plane, heartPoint, puffs, mountainY, STROKES, LAG, W, H, GY, PLANE_Y, START_X, ROLL, MOUNTAIN, CLOUDS, HEART, VANISH,
    TOTAL, ENGINE, HEART_DONE: HEART.to,
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else (root.Muse = root.Muse || {}).avion = api;
})(this);
