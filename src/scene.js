// Scène : porte, artiste, échelle, tableau. draw(t) est une fonction pure du temps (s).
(function (root) {
  const W = 520, H = 360, FLOOR = 330;
  const FX = 244, FY = 40, FS = 256; // intérieur du tableau
  const COARSE = 16, FINE = 64;
  const BODY = 85; // hauteur de l'artiste (le tableau en fait 3 fois plus)
  const LADDER_X = 217, LADDER_TOP = 118, STORED_X = 128;
  const DOOR = { x: 52, w: 36, h: 56, base: 300 };
  const BASKET_X = 172;

  // Repères absolus (s) — cohérents avec timeline.PHASES (8 / 20 / 30 / 2).
  const T = {
    open: [2, 4], walkIn: [4, 8], toLadder: [8, 9.5], carry: [9.5, 11], climbGlue: [11, 11.7],
    glue: [11.7, 14.2], climb1: [14.2, 14.8], place1: [14.8, 27.5], climb2: [28.5, 30], place2: [30, 57],
    back: [58, 60],
  };
  const FLIGHT = 0.35;

  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, u) => a + (b - a) * u;
  const prog = (t, [a, b]) => clamp((t - a) / (b - a), 0, 1);
  const ease = (u) => u * u * (3 - 2 * u);

  function blockCenter(i, cols) {
    const bs = FS / cols;
    return [FX + (i % cols + 0.5) * bs, FY + (Math.floor(i / cols) + 0.5) * bs];
  }
  function feetFor(i, cols) {
    const ty = FY + (i / cols + 0.5) * (FS / cols); // i / cols : rangée continue
    return clamp(ty + BODY, LADDER_TOP + 9, FLOOR);
  }
  function glueFeet(g) { return clamp(FY + g * FS + BODY, LADDER_TOP + 9, FLOOR); }
  // Tête du pinceau à colle : balaie le tableau de haut en bas, en allers-retours.
  function brushHead(t) {
    const g = prog(t, T.glue);
    return [FX + 12 + (0.5 - 0.5 * Math.cos(t * 7)) * (FS - 24), FY + 4 + g * (FS - 8)];
  }
  // Index (flottant) du bloc en cours de lancer.
  function cursor(t, win, n) {
    return clamp((t - win[0]) / (win[1] - win[0]) * n, 0, n - 1);
  }

  function artistState(t) {
    const s = { visible: t >= T.walkIn[0], x: 0, feet: FLOOR, scale: 1, facing: 1, walking: false,
      carry: null, arm: 0, scissors: false };
    if (t < T.walkIn[1]) {
      const u = prog(t, T.walkIn);
      s.x = lerp(DOOR.x + DOOR.w / 2, 150, u);
      s.feet = lerp(DOOR.base, FLOOR, u);
      s.scale = lerp(0.6, 1, u);
      s.walking = u > 0 && u < 1;
      s.carry = 'pile';
    } else if (t < T.toLadder[1]) {
      s.x = lerp(150, STORED_X, prog(t, T.toLadder));
      s.facing = -1; s.walking = true;
    } else if (t < T.carry[1]) {
      s.x = lerp(STORED_X, LADDER_X, prog(t, T.carry));
      s.walking = true; s.carry = 'ladder';
    } else if (t < T.back[0]) {
      s.x = LADDER_X;
      if (t < T.glue[0]) s.feet = lerp(FLOOR, glueFeet(0), ease(prog(t, T.climbGlue)));
      else if (t < T.glue[1]) { s.feet = glueFeet(prog(t, T.glue)); s.brush = true; }
      else if (t < T.climb1[1]) s.feet = lerp(FLOOR, feetFor(0, COARSE), ease(prog(t, T.climb1)));
      else if (t < T.place1[1]) { s.feet = feetFor(cursor(t, T.place1, COARSE * COARSE), COARSE); s.arm = 1; }
      else if (t < T.climb2[0]) s.feet = FLOOR;
      else if (t < T.climb2[1]) s.feet = lerp(FLOOR, feetFor(0, FINE), ease(prog(t, T.climb2)));
      else if (t < T.place2[1]) { s.feet = feetFor(cursor(t, T.place2, FINE * FINE), FINE); s.arm = 1; }
      else s.feet = lerp(feetFor(FINE * FINE - 1, FINE), FLOOR, prog(t, [T.place2[1], T.back[0]]));
      s.scissors = t >= T.place1[1] + 1 && t < T.place2[1];
    } else {
      const u = prog(t, T.back);
      s.x = lerp(LADDER_X, 150, ease(u));
      s.facing = u < 1 ? -1 : 1;
      s.walking = u > 0 && u < 1;
    }
    return s;
  }

  // Main levée, en coordonnées du monde.
  function handOf(s, t) {
    const sway = Math.sin(t * 18) * 3;
    return [s.x + s.facing * s.scale * (16 + sway), s.feet - s.scale * (BODY + 2)];
  }

  // ---------- dessin ----------
  function rect(ctx, x, y, w, h, c) { ctx.fillStyle = c; ctx.fillRect(x, y, w, h); }

  function drawBackground(ctx) {
    const g = ctx.createLinearGradient(0, 0, 0, FLOOR);
    g.addColorStop(0, '#15131f'); g.addColorStop(1, '#2a2338');
    rect(ctx, 0, 0, W, FLOOR, g);
    rect(ctx, 0, 296, W, 6, '#3a2f45'); // plinthe
    rect(ctx, 0, 302, W, H - 302, '#4a3326');
    for (let y = 302; y < H; y += 9) rect(ctx, 0, y, W, 1, '#3b281d');
    for (let i = 0; i < 14; i++) rect(ctx, (i * 53 + (i % 3) * 17) % W, 302 + (i % 6) * 9, 1, 9, '#3b281d');
  }

  const LIGHTS = Array.from({ length: 22 }, (_, i) => [(i * 97 + 13) % W, (i * 61 + 7) % 280, i]);
  function drawLights(ctx, t) {
    for (const [x, y, i] of LIGHTS) {
      const a = 0.25 + 0.25 * Math.sin(t * 1.3 + i * 1.7);
      ctx.fillStyle = `rgba(255, 214, 140, ${a.toFixed(3)})`;
      ctx.fillRect(x, y, 2, 2);
    }
  }

  function doorPath(ctx, x, y, w, h) {
    ctx.beginPath();
    ctx.moveTo(x, y + h); ctx.lineTo(x, y + w / 2);
    ctx.arc(x + w / 2, y + w / 2, w / 2, Math.PI, 0);
    ctx.lineTo(x + w, y + h); ctx.closePath();
  }

  function drawDoorPanel(ctx, y, w, h) {
    ctx.save();
    doorPath(ctx, 0, y, w, h); ctx.clip();
    rect(ctx, 0, y, w, h, '#8b5a2b');
    for (let px = 0; px < w; px += 6) { // planches verticales
      rect(ctx, px, y, 1, h, '#5e3a1c');
      rect(ctx, px + 1, y, 1, h, '#a36d3a');
    }
    for (const hy of [y + 22, y + h - 12]) { // ferrures et rivets
      rect(ctx, 0, hy, w * 0.7, 3, '#2e241e');
      for (let rx = 3; rx < w * 0.7; rx += 7) rect(ctx, rx, hy + 1, 1, 1, '#8c7d6e');
    }
    // hublot éclairé
    const cx = w / 2, cy = y + 11;
    ctx.fillStyle = '#3a2a1c'; ctx.beginPath(); ctx.arc(cx, cy, 6, 0, 2 * Math.PI); ctx.fill();
    ctx.fillStyle = '#ffd98a'; ctx.beginPath(); ctx.arc(cx, cy, 4.5, 0, 2 * Math.PI); ctx.fill();
    rect(ctx, cx - 0.5, cy - 4.5, 1, 9, '#3a2a1c'); rect(ctx, cx - 4.5, cy - 0.5, 9, 1, '#3a2a1c');
    // couronne de Noël
    const wy = y + 33;
    ctx.strokeStyle = '#2f6b3a'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(cx, wy, 5, 0, 2 * Math.PI); ctx.stroke();
    ctx.strokeStyle = '#4c9152'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(cx, wy, 6, Math.PI * 1.1, Math.PI * 1.7); ctx.stroke();
    for (const [dx, dy] of [[-5, -2], [4, -4], [5, 3], [-3, 5]]) rect(ctx, cx + dx - 0.5, wy + dy - 0.5, 1.5, 1.5, '#d8343a');
    rect(ctx, cx - 3, wy + 5, 6, 2, '#c0272d'); rect(ctx, cx - 1, wy + 7, 2, 3, '#c0272d'); // nœud
    // poignée et serrure dorées
    rect(ctx, w - 8, y + 40, 3, 3, '#f0c95a'); rect(ctx, w - 8, y + 40, 1, 1, '#fff0b0');
    rect(ctx, w - 7, y + 45, 1, 3, '#2e241e');
    ctx.restore();
  }

  function drawDoor(ctx, t) {
    const { x, w, h, base } = DOOR, y = base - h;
    // arche de pierres
    const cx = x + w / 2, cy = y + w / 2;
    for (let i = 0; i < 9; i++) {
      const a0 = Math.PI + (i / 9) * Math.PI, a1 = Math.PI + ((i + 1) / 9) * Math.PI;
      ctx.fillStyle = i % 2 ? '#8a7f74' : '#a0958a';
      ctx.beginPath(); ctx.arc(cx, cy, w / 2 + 6, a0, a1); ctx.arc(cx, cy, w / 2, a1, a0, true); ctx.closePath(); ctx.fill();
    }
    for (let sy = cy; sy < base; sy += 7) { // jambages en pierres alternées
      const k = Math.round((sy - cy) / 7) % 2;
      rect(ctx, x - 6, sy, 6, 7, k ? '#8a7f74' : '#a0958a');
      rect(ctx, x + w, sy, 6, 7, k ? '#a0958a' : '#8a7f74');
      rect(ctx, x - 6, sy, 6, 1, '#6b625a'); rect(ctx, x + w, sy, 6, 1, '#6b625a');
    }
    rect(ctx, x - 9, base, w + 18, 3, '#7d746b'); rect(ctx, x - 9, base, w + 18, 1, '#b3a99e'); // seuil
    const open = ease(prog(t, T.open)) * (1 - ease(prog(t, [8, 10]))); // se referme derrière l'artiste
    // embrasure : sombre fermée, lumière chaude ouverte
    const g = ctx.createLinearGradient(0, y, 0, base);
    g.addColorStop(0, '#ffe3a3'); g.addColorStop(1, '#f2a94b');
    ctx.fillStyle = open > 0 ? g : '#1a1410'; doorPath(ctx, x, y, w, h); ctx.fill();
    ctx.save();
    ctx.translate(x, 0); ctx.scale(1 - open * 0.82, 1); // battant pivotant sur la gauche
    drawDoorPanel(ctx, y, w, h);
    ctx.restore();
    // lanterne à droite de la porte
    rect(ctx, x + w + 9, y + 14, 1, 4, '#2e241e');
    rect(ctx, x + w + 7, y + 18, 5, 7, '#2e241e'); rect(ctx, x + w + 8, y + 19, 3, 5, '#ffd98a');
    const glow = ctx.createRadialGradient(x + w + 9.5, y + 21, 1, x + w + 9.5, y + 21, 16);
    glow.addColorStop(0, 'rgba(255, 210, 120, 0.35)'); glow.addColorStop(1, 'rgba(255, 210, 120, 0)');
    ctx.fillStyle = glow; ctx.fillRect(x + w - 8, y + 4, 36, 36);
    if (open > 0) { // halo doux
      const hx = x + w / 2, hy = base - h / 2;
      const hg = ctx.createRadialGradient(hx, hy, 4, hx, hy, h);
      hg.addColorStop(0, `rgba(255, 210, 120, ${(0.35 * open).toFixed(3)})`);
      hg.addColorStop(1, 'rgba(255, 210, 120, 0)');
      ctx.fillStyle = hg;
      ctx.fillRect(hx - h, hy - h, 2 * h, 2 * h);
    }
  }

  function drawFrame(ctx) {
    rect(ctx, FX - 10, FY - 10, FS + 20, FS + 20, '#8a6a24');
    rect(ctx, FX - 8, FY - 8, FS + 16, FS + 16, '#c9a24a');
    rect(ctx, FX - 3, FY - 3, FS + 6, FS + 6, '#7a5c1e');
    rect(ctx, FX, FY, FS, FS, '#efe6d2');
  }

  function drawLadder(ctx, cx, top, bottom) {
    rect(ctx, cx - 12, top, 3, bottom - top, '#a87b4f');
    rect(ctx, cx + 9, top, 3, bottom - top, '#a87b4f');
    for (let y = bottom - 12; y > top; y -= 16) rect(ctx, cx - 9, y, 18, 3, '#8c6440');
  }

  function drawGlue(ctx, t) {
    if (t < T.glue[0]) return;
    const h = Math.round(prog(t, T.glue) * FS);
    ctx.fillStyle = 'rgba(214, 190, 110, 0.45)'; // colle humide, ambrée
    ctx.fillRect(FX, FY, FS, h);
    for (let y = FY + 4; y < FY + h - 2; y += 9) { // traînées de pinceau
      const x0 = FX + 4 + (y * 37) % 30, len = FS - 8 - (x0 - FX) - (y * 13) % 30;
      ctx.fillStyle = 'rgba(255, 250, 220, 0.6)'; ctx.fillRect(x0, y, len, 1);
      ctx.fillStyle = 'rgba(150, 120, 50, 0.35)'; ctx.fillRect(x0 + 10, y + 3, len - 20, 1);
    }
  }

  function drawBrush(ctx, hand, head) {
    ctx.strokeStyle = '#a87b4f'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(hand[0], hand[1]); ctx.lineTo(head[0], head[1]); ctx.stroke();
    rect(ctx, head[0] - 7, head[1] - 4, 14, 5, '#d8c39a');
    rect(ctx, head[0] - 7, head[1] + 1, 14, 3, '#fff6dc'); // poils pleins de colle
  }

  function drawBlocks(ctx, grid, cols, count) {
    const bs = FS / cols;
    for (let i = 0; i < count; i++) {
      ctx.fillStyle = grid[i];
      ctx.fillRect(FX + (i % cols) * bs, FY + Math.floor(i / cols) * bs, bs, bs);
    }
  }

  function drawFlying(ctx, grid, cols, win, t, hand) {
    const n = cols * cols, step = (win[1] - win[0]) / n, bs = FS / cols;
    const first = clamp(Math.ceil((t - win[0]) / step) - 1, 0, n);
    const last = clamp(Math.floor((t + FLIGHT - win[0]) / step) - 1, -1, n - 1);
    for (let i = first; i <= last; i++) {
      const land = win[0] + (i + 1) * step, u = 1 - (land - t) / FLIGHT;
      if (u < 0 || u >= 1) continue;
      const [bx, by] = blockCenter(i, cols);
      const x = lerp(hand[0], bx, u), y = lerp(hand[1], by, u) - 24 * Math.sin(Math.PI * u);
      ctx.fillStyle = grid[i];
      ctx.fillRect(Math.round(x - bs / 2), Math.round(y - bs / 2), bs, bs);
    }
  }

  function drawArtist(ctx, s, t, palette) {
    ctx.save();
    ctx.translate(Math.round(s.x), Math.round(s.feet));
    ctx.scale(s.scale * s.facing, s.scale);
    const step = s.walking ? Math.sin(t * 12) : 0;
    const r = (x, y, w, h, c) => rect(ctx, x, -y - h, w, h, c); // y mesuré depuis les pieds, vers le haut
    // jambes et chaussures
    r(-7, Math.max(0, step) * 3, 6, 28, '#2f2b3a'); r(1, Math.max(0, -step) * 3, 6, 28, '#2f2b3a');
    r(-9, Math.max(0, step) * 3, 8, 4, '#1a1720'); r(1, Math.max(0, -step) * 3, 8, 4, '#1a1720');
    // blouse
    r(-11, 26, 22, 34, '#4a6fa5'); r(-11, 40, 22, 3, '#3a5583'); r(-4, 48, 8, 10, '#f3efe6');
    r(-5, 55, 10, 4, '#c0392b'); // foulard
    // bras arrière (ciseaux éventuels)
    r(-14, 36, 4, 20, '#3f6094');
    if (s.scissors) {
      const a = Math.abs(Math.sin(t * 9)) * 0.5;
      ctx.save(); ctx.translate(-12, -36); ctx.strokeStyle = '#c9ced6'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(10 * Math.cos(a), -10 * Math.sin(a));
      ctx.moveTo(0, 0); ctx.lineTo(10 * Math.cos(a), 10 * Math.sin(a)); ctx.stroke();
      ctx.restore();
    }
    // tête
    r(-7, 60, 14, 16, '#e8b896'); r(3, 69, 2, 2, '#2a1d14'); r(1, 64, 6, 2, '#5a3a22');
    r(-9, 75, 18, 5, '#b8323a'); r(-1, 80, 3, 3, '#b8323a'); // béret
    // bras avant
    ctx.strokeStyle = '#4a6fa5'; ctx.lineWidth = 4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(7, -54);
    if (s.arm || s.brush) { const sw = Math.sin(t * 18) * 3; ctx.lineTo(16 + sw, -BODY - 2); }
    else if (s.carry === 'pile') ctx.lineTo(14, -44);
    else ctx.lineTo(9 + step * 2, -36);
    ctx.stroke();
    if (s.carry === 'pile') { // pile de morceaux de couleur
      for (let k = 0; k < 12; k++) r(6 + (k % 4) * 5, 38 + Math.floor(k / 4) * 5, 5, 5, palette[(k * 37) % palette.length]);
    }
    if (s.carry === 'ladder') { ctx.restore(); drawLadder(ctx, s.x + 14, s.feet - 214, s.feet - 6); return; }
    ctx.restore();
  }

  function drawBasket(ctx, palette, left) {
    rect(ctx, BASKET_X - 12, FLOOR - 12, 24, 12, '#7a5230');
    rect(ctx, BASKET_X - 12, FLOOR - 12, 24, 2, '#9a6a40');
    const k = Math.ceil(left * 8);
    for (let i = 0; i < k; i++) rect(ctx, BASKET_X - 10 + (i % 4) * 5, FLOOR - 17 - Math.floor(i / 4) * 5, 5, 5, palette[(i * 41) % palette.length]);
  }

  function create(canvas, grids) {
    canvas.width = W; canvas.height = H;
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    const bg = document.createElement('canvas'); bg.width = W; bg.height = H;
    drawBackground(bg.getContext('2d'));
    const palette = grids.coarse;
    const N1 = COARSE * COARSE, N2 = FINE * FINE;

    function placed(t, win, n) { return clamp(Math.floor((t - win[0]) / ((win[1] - win[0]) / n)), 0, n); }

    function draw(t) {
      ctx.drawImage(bg, 0, 0);
      drawLights(ctx, t);
      drawDoor(ctx, t);
      drawFrame(ctx);
      drawGlue(ctx, t);
      const p1 = placed(t, T.place1, N1), p2 = placed(t, T.place2, N2);
      drawBlocks(ctx, grids.coarse, COARSE, p1);
      drawBlocks(ctx, grids.fine, FINE, p2);
      if (t < T.carry[0]) drawLadder(ctx, STORED_X, LADDER_TOP, FLOOR - 4);
      else if (t >= T.carry[1]) drawLadder(ctx, LADDER_X, LADDER_TOP, FLOOR - 4);
      if (t >= T.walkIn[1]) drawBasket(ctx, palette, 1 - p1 / N1);
      const s = artistState(t);
      if (s.visible) drawArtist(ctx, s, t, palette);
      if (s.brush) drawBrush(ctx, handOf(s, t), brushHead(t));
      if (s.arm) {
        const hand = handOf(s, t);
        if (t < T.place1[1]) drawFlying(ctx, grids.coarse, COARSE, T.place1, t, hand);
        else drawFlying(ctx, grids.fine, FINE, T.place2, t, hand);
      }
    }
    return { draw };
  }

  const api = { create, W, H, COARSE, FINE, FIRST_PIXEL: T.place1[0] };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else (root.Muse = root.Muse || {}).scene = api;
})(this);
