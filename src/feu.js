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

  // ---------- dessin ----------
  function rect(ctx, x, y, w, h, c) { ctx.fillStyle = c; ctx.fillRect(Math.round(x), Math.round(y), w, h); }
  function disc(ctx, x, y, r, c) { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x, y, Math.max(0, r), 0, 2 * Math.PI); ctx.fill(); }
  function line(ctx, x0, y0, x1, y1, c, w) {
    ctx.strokeStyle = c; ctx.lineWidth = w; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
  }
  const mix = (c0, c1, u) => `rgb(${c0.map((v, i) => Math.round(lerp(v, c1[i], u))).join(',')})`;
  const rnd = (i) => { const s = Math.sin(i * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); }; // pseudo-hasard déterministe

  // Flamme : gouttes empilées qui vacillent ; (x, y) = base.
  function flame(ctx, x, y, size, t, seed) {
    for (let i = 0; i < 4; i++) {
      const f = Math.sin(t * (9 + i * 2.3) + seed * 3.1 + i) * 0.5 + 0.5;
      const h = size * (1 - i * 0.22) * (0.8 + 0.4 * f);
      const c = ['#c3261a', '#f0611c', '#ffa62b', '#fff1a8'][i];
      disc(ctx, x + Math.sin(t * 7 + seed + i) * size * 0.12, y - h * 0.45, size * (0.55 - i * 0.1), c);
      disc(ctx, x + Math.sin(t * 11 + seed * 2 + i) * size * 0.15, y - h * 0.9, size * (0.3 - i * 0.06), c);
    }
  }
  function glow(ctx, x, y, r, a) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(255, 170, 70, ${a.toFixed(3)})`); g.addColorStop(1, 'rgba(255, 120, 40, 0)');
    ctx.fillStyle = g; ctx.fillRect(x - r, y - r, 2 * r, 2 * r);
  }

  function drawNightSky(ctx) {
    const g = ctx.createLinearGradient(0, 0, 0, GY);
    g.addColorStop(0, '#070818'); g.addColorStop(0.6, '#151a3a'); g.addColorStop(1, '#2b2a4e');
    rect(ctx, 0, 0, W, GY, g);
  }

  const STARS = Array.from({ length: 70 }, (_, i) => [rnd(i) * 400, 4 + rnd(i + 100) * 120, rnd(i + 200)]);
  function drawStars(ctx, t, cam, fade) {
    for (const [x, y, b] of STARS) {
      const sx = ((x - cam * 0.08) % 400 + 400) % 400 - 40;
      const a = (0.35 + 0.5 * b + 0.15 * Math.sin(t * 2 + b * 20)) * fade;
      rect(ctx, sx, y, 1, 1, `rgba(235, 235, 255, ${a.toFixed(3)})`);
    }
  }

  // Étoile cible : lointaine (parallaxe), rejoint sa position monde quand la caméra se fige.
  function starScreen(cam) { return [STAR.x - CAM_END - (cam - CAM_END) * 0.1, STAR.y]; }
  function drawTargetStar(ctx, t, cam) {
    if (t >= PHASES.flight[1]) return;
    const [x, y] = starScreen(cam), s = 2 + Math.round(Math.sin(t * 3) + 1);
    glow(ctx, x, y, 10, 0.25);
    const c = '#fff6d8';
    rect(ctx, x - s, y, 2 * s + 1, 1, c); rect(ctx, x, y - s, 1, 2 * s + 1, c); rect(ctx, x - 1, y - 1, 3, 3, c);
  }

  function drawBlaze(ctx, t) {
    const b = blaze(t);
    if (b <= 0) return;
    const g = ctx.createLinearGradient(0, 0, 0, GY);
    g.addColorStop(0, `rgba(90, 10, 30, ${(0.9 * b).toFixed(3)})`);
    g.addColorStop(0.45, `rgba(200, 50, 30, ${(0.8 * b).toFixed(3)})`);
    g.addColorStop(1, `rgba(255, 160, 60, ${(0.85 * b).toFixed(3)})`);
    rect(ctx, 0, 0, W, GY, g);
    // langues de feu qui ondulent sur le ciel
    for (let i = 0; i < 9; i++) {
      const y = 20 + i * 16 + Math.sin(t * 0.8 + i) * 4;
      ctx.fillStyle = `rgba(255, ${120 + i * 10}, 60, ${(0.08 * b).toFixed(3)})`;
      ctx.beginPath(); ctx.moveTo(0, y);
      for (let x = 0; x <= W; x += 8) ctx.lineTo(x, y + Math.sin(x * 0.04 + t * 1.5 + i * 2) * 5);
      ctx.lineTo(W, y + 10); ctx.lineTo(0, y + 10); ctx.fill();
    }
  }

  function drawBurst(ctx, t, cam) {
    const age = t - EVENTS.boom;
    if (age < 0 || age > 2.5) return;
    const [x, y] = [STAR.x - cam, STAR.y];
    glow(ctx, x, y, 20 + 120 * Math.min(age, 1), Math.exp(-age * 1.5));
    ctx.strokeStyle = `rgba(255, 230, 160, ${Math.exp(-age * 2).toFixed(3)})`; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(x, y, 6 + 90 * age, 0, 2 * Math.PI); ctx.stroke();
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * 2 * Math.PI + rnd(i), d = (30 + 40 * rnd(i + 7)) * age;
      rect(ctx, x + Math.cos(a) * d, y + Math.sin(a) * d + 8 * age * age, 1, 1, `rgba(255, 220, 120, ${Math.max(0, 1 - age / 2).toFixed(3)})`);
    }
  }

  function drawHills(ctx, cam, t) {
    const b = blaze(t);
    for (const [k, base, amp, c0, c1] of [[0.2, 140, 10, [22, 26, 56], [110, 40, 40]], [0.45, 156, 7, [16, 20, 38], [70, 25, 25]]]) {
      ctx.fillStyle = mix(c0, c1, b);
      for (let sx = 0; sx < W; sx += 2) {
        const x = sx + cam * k, y = Math.round(base + amp * Math.sin(x * 0.03) + amp * 0.5 * Math.sin(x * 0.081 + 1));
        ctx.fillRect(sx, y, 2, GY - y);
      }
    }
  }

  function drawGround(ctx, cam, t) {
    const b = blaze(t);
    rect(ctx, 0, GY, W, H - GY, mix([24, 38, 24], [60, 34, 20], b));
    rect(ctx, 0, GY, W, 1, mix([44, 66, 40], [150, 80, 40], b));
    for (let sx = 0; sx < W; sx++) if ((sx + cam) % 9 === 0) rect(ctx, sx, GY + 3 + ((sx + cam) % 4) * 5, 2, 1, mix([34, 52, 32], [90, 50, 30], b));
  }

  function drawNest(ctx, cam, front) {
    const x = NEST_X - cam;
    if (x < -20 || x > W + 20) return;
    if (!front) { rect(ctx, x - 10, GY - 4, 20, 4, '#5b4024'); return; }
    for (let i = 0; i < 7; i++) line(ctx, x - 11 + i * 3, GY - 1 - (i % 2) * 2, x - 7 + i * 3, GY - 4 + (i % 2) * 2, i % 2 ? '#8a6438' : '#6e4e2c', 1.5);
  }

  function drawEgg(ctx, t, cam) {
    const x = NEST_X - cam, y = GY - 9;
    if (x < -20 || x > W + 20) return;
    const shake = t < EVENTS.crack[2] ? EVENTS.crack.reduce((s, e) => s + Math.max(0, 1 - Math.abs(t - e) * 3), 0) + (t > 1.5 ? 0.3 : 0) : 0;
    const dx = Math.sin(t * 40) * shake;
    const cracked = EVENTS.crack.filter((e) => t >= e).length;
    const shell = (top) => {
      ctx.save(); ctx.beginPath(); ctx.rect(x - 8, top ? y - 12 : y - 1, 16, top ? 11 : 12); ctx.clip();
      ctx.fillStyle = '#efe6cf'; ctx.beginPath(); ctx.ellipse(x + dx, y, 5, 7, 0, 0, 2 * Math.PI); ctx.fill();
      rect(ctx, x + dx - 2, y - 3, 1, 1, '#b9a27a'); rect(ctx, x + dx + 2, y + 2, 1, 1, '#b9a27a'); rect(ctx, x + dx + 1, y - 5, 1, 1, '#b9a27a');
      ctx.restore();
    };
    if (t < EVENTS.crack[2]) {
      shell(true); shell(false);
      for (let i = 0; i < cracked; i++) line(ctx, x + dx - 4 + i * 3, y - 1, x + dx - 2 + i * 3, y - 2 + (i % 2) * 2, '#6e5a3c', 1);
    } else {
      const u = prog(t, [EVENTS.crack[2], EVENTS.crack[2] + 0.5]); // la calotte s'envole et retombe à côté
      ctx.save(); ctx.translate(lerp(0, -12, u), lerp(0, 8, u) - 10 * Math.sin(Math.PI * u)); ctx.translate(x, y); ctx.rotate(-2.5 * u); ctx.translate(-x, -y);
      shell(true); ctx.restore();
      shell(false);
    }
  }

  const SKIN0 = [74, 128, 60], SKIN1 = [196, 140, 96];
  function stepsCadence(t) {
    for (const [a, b, c] of EVENTS.steps) if (t >= a && t < b) return c;
    return 0;
  }

  // Héros : squelette interpolé du reptile (m = 0) à l'homme (m = 1), tourné vers la droite.
  function drawHero(ctx, h, t, cam) {
    if (h.pose === 'egg') return;
    const m = h.morph, sx = h.x - cam;
    const hatch = h.pose === 'hatch';
    const scale = hatch ? lerp(0.5, 0.8, prog(t, [EVENTS.crack[0], PHASES.morph[0]])) : lerp(0.8, 1, m);
    const rise = hatch ? lerp(-3, 4, prog(t, [EVENTS.crack[0], EVENTS.crack[2]])) : 0;
    const cad = stepsCadence(t), ph = t * cad * Math.PI;
    const running = h.pose === 'run';
    ctx.save();
    ctx.translate(sx, GY - rise); ctx.scale(scale, scale);
    const skin = mix(SKIN0, SKIN1, m), dark = mix([48, 90, 40], [150, 100, 66], m);
    let tilt = lerp(0.08, Math.PI / 2 - (running ? 0.15 : 0.02), m); // inclinaison du buste
    if (h.pose === 'pick') tilt = 0.45;
    if (h.pose === 'strike') tilt = 1.1;
    const hipY = -lerp(3, 10, m) + (h.pose === 'strike' ? 3 : 0) + (running ? Math.abs(Math.sin(ph)) * -1 : 0);
    const hip = [0, hipY], torso = lerp(8, 9, m);
    const sh = [hip[0] + torso * Math.cos(tilt), hip[1] - torso * Math.sin(tilt)];
    const stride = running ? lerp(3, 5, m) : 0;

    // queue
    const tail = lerp(11, 0, ease(prog(m, [0, 0.7])));
    if (tail > 0.5) line(ctx, hip[0], hip[1], hip[0] - tail, hip[1] + 2 + Math.sin(t * 12) * (running ? 1.5 : 0.5), dark, 2);
    // carquois et arc dans le dos
    if (h.bow && h.pose !== 'aim') {
      line(ctx, sh[0] - 4, sh[1] - 2, hip[0] - 3, hip[1] - 1, '#6a3f1e', 2);
      rect(ctx, sh[0] - 6, sh[1] - 4, 1, 2, '#d9d0c0'); rect(ctx, sh[0] - 4, sh[1] - 5, 1, 2, '#d9d0c0');
      ctx.strokeStyle = '#a0662e'; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(sh[0] - 2, (sh[1] + hip[1]) / 2, 7, -2.4, 0.9); ctx.stroke();
    }
    // brindilles sur l'épaule
    if (h.twigs && !h.fire && h.pose !== 'strike') {
      for (let i = 0; i < 3; i++) line(ctx, sh[0] - 5, sh[1] - 1 + i, sh[0] + 2, sh[1] - 3 + i, '#8a5a2c', 1);
    }
    // jambes (pattes arrière)
    const legs = [ph, ph + Math.PI].map((p) => [Math.sin(p) * stride, -Math.max(0, Math.cos(p)) * (running ? 2 : 0)]);
    for (const [fx, fy] of legs) {
      const foot = [hip[0] + fx, fy], knee = [(hip[0] + foot[0]) / 2 + lerp(1, 2, m), (hip[1] + foot[1]) / 2];
      line(ctx, hip[0], hip[1], knee[0], knee[1], skin, 2); line(ctx, knee[0], knee[1], foot[0], foot[1], skin, 2);
    }
    // buste
    line(ctx, hip[0], hip[1], sh[0], sh[1], skin, lerp(4, 3, m));
    if (m > 0.6) rect(ctx, hip[0] - 2, hip[1] - 1, 5, 3, '#6b4a2a'); // pagne
    // bras : pattes avant au sol pour le reptile, bras libres pour l'homme
    const free = ease(prog(m, [0.3, 0.75]));
    const arm = lerp(6, 8, m);
    const ground = [sh[0] + Math.sin(ph + Math.PI / 2) * stride, 0];
    let hands = [ph + Math.PI, ph].map((p) => {
      const swing = [sh[0] + Math.sin(p) * (running ? 4 : 1), sh[1] + arm];
      return [lerp(ground[0], swing[0], free), lerp(ground[1], swing[1], free)];
    });
    if (h.pose === 'pick') hands = [[sh[0] + 3, -1], [sh[0] + 1, sh[1] + arm]];
    if (h.pose === 'strike') { // deux mains devant, le silex frappe la pierre
      const hit = EVENTS.flint.reduce((s, e) => s + Math.max(0, 1 - Math.abs(t - e) * 4), 0);
      hands = [[sh[0] + 6, -3], [sh[0] + 6, -9 + 5 * hit]];
    }
    let bowHand = null, drawHand = null;
    if (h.pose === 'aim') {
      bowHand = [BOW.dx, BOW.dy];
      const pull = t < PHASES.flight[0] ? prog(t, [NOCK_AT, NOCK_AT + 0.8]) : 0;
      drawHand = [lerp(BOW.dx - 3, BOW.dx - 9, pull) , lerp(BOW.dy + 1, BOW.dy + 3, pull)];
      hands = [bowHand, drawHand];
    }
    for (const hd of hands) line(ctx, sh[0], sh[1], hd[0], hd[1], skin, 2);
    // tête : museau du reptile, tête ronde de l'homme
    const head = [sh[0] + lerp(4, 1, m), sh[1] - lerp(1, 4, m)];
    disc(ctx, head[0], head[1], lerp(2.2, 2.6, m), skin);
    if (m < 0.8) rect(ctx, head[0], head[1] - 1, lerp(4, 1, m), 2, skin);
    rect(ctx, head[0] + 1, head[1] - 1, 1, 1, '#111');
    if (m > 0.55) { disc(ctx, head[0] - 1, head[1] - 1.5, 2.4, '#2b1a10'); rect(ctx, head[0] - 3, head[1] - 1, 2, 4, '#2b1a10'); }
    // feu porté
    if (h.fire && h.pose === 'run') {
      const hd = hands[0], tx = hd[0] + 2, ty = hd[1] - 2;
      line(ctx, hd[0], hd[1], tx, ty, '#6e4420', 2);
      flame(ctx, tx, ty, 3, t, 1);
    }
    // arc bandé
    if (bowHand) {
      const a = AIM + Math.PI / 2, r = 8;
      const [bx, by] = bowHand, top = [bx + Math.cos(a) * r, by + Math.sin(a) * r], bot = [bx - Math.cos(a) * r, by - Math.sin(a) * r];
      ctx.strokeStyle = '#a0662e'; ctx.lineWidth = 1.5; ctx.beginPath();
      ctx.moveTo(top[0], top[1]); ctx.quadraticCurveTo(bx + Math.cos(AIM) * 4, by + Math.sin(AIM) * 4, bot[0], bot[1]); ctx.stroke();
      ctx.strokeStyle = '#e8e0cc'; ctx.lineWidth = 0.6; ctx.beginPath();
      ctx.moveTo(top[0], top[1]); ctx.lineTo(drawHand[0], drawHand[1]); ctx.lineTo(bot[0], bot[1]); ctx.stroke();
    }
    ctx.restore();
  }

  // Objets au sol : brindilles et arc à ramasser, fagot du silex, foyer de l'archer.
  function drawProps(ctx, h, t, cam) {
    if (!h.twigs) for (let i = 0; i < 4; i++) line(ctx, TWIGS_X - cam + 4 - i, GY - 1 - i * 0.5, TWIGS_X - cam + 11 + i, GY - 2 + (i % 2), '#7a4e26', 1);
    if (!h.bow) {
      ctx.strokeStyle = '#a0662e'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(BOW_X - cam + 8, GY + 4, 9, -2.6, -0.5); ctx.stroke();
      line(ctx, BOW_X - cam, GY - 1, BOW_X - cam + 16, GY - 1, '#e8e0cc', 0.6);
      rect(ctx, BOW_X - cam + 12, GY - 5, 3, 5, '#6a3f1e'); rect(ctx, BOW_X - cam + 12, GY - 7, 1, 2, '#d9d0c0'); rect(ctx, BOW_X - cam + 14, GY - 7, 1, 2, '#d9d0c0');
    }
    const fire = (x, size, seed) => {
      for (let i = 0; i < 3; i++) line(ctx, x - 4 + i * 2, GY, x + 4 - i * 3, GY - 2, '#4a2c14', 1.5);
      glow(ctx, x, GY - 3, 18, 0.35); flame(ctx, x, GY - 1, size, t, seed);
    };
    if (h.pose === 'strike') {
      const x = STRIKE_X - cam + 9;
      for (let i = 0; i < 3; i++) line(ctx, x - 4 + i * 2, GY, x + 4 - i * 3, GY - 2, '#7a4e26', 1);
      if (h.fire) fire(x, 2 + 2 * prog(t, [EVENTS.ignite, EVENTS.ignite + 0.6]), 2);
      for (const e of EVENTS.flint) { // gerbe d'étincelles
        const age = t - e;
        if (age < 0 || age > 0.5) continue;
        for (let i = 0; i < 8; i++) {
          const a = -Math.PI * rnd(e * 10 + i), d = 14 * age * (0.5 + rnd(i + e));
          rect(ctx, x - 2 + Math.cos(a) * d, GY - 6 + Math.sin(a) * d + 20 * age * age, 1, 1, `rgba(255, 240, 150, ${(1 - age * 2).toFixed(3)})`);
        }
      }
    }
    if (h.pose === 'aim') fire(NOCK_X - cam + 15, 4, 3);
  }

  function drawArrow(ctx, t, cam) {
    // traînée de feu derrière la flèche en vol
    if (t >= PHASES.flight[0] && t < PHASES.flight[1]) {
      for (let k = 30; k >= 1; k--) {
        const a = arrow(t - k * 0.015);
        if (!a || t - k * 0.015 < PHASES.flight[0]) continue;
        const u = k / 30;
        disc(ctx, a.x - cam + (rnd(k + t * 60) - 0.5) * 3 * u, a.y + (rnd(k * 3 + t * 60) - 0.5) * 3 * u, 2.2 * (1 - u) + 0.4, `rgba(255, ${Math.round(220 - 150 * u)}, 60, ${(0.9 - 0.8 * u).toFixed(3)})`);
      }
    }
    const a = arrow(t);
    if (!a) return;
    ctx.save(); ctx.translate(a.x - cam, a.y); ctx.rotate(a.angle);
    line(ctx, -12, 0, 2, 0, '#c9a46a', 1);
    rect(ctx, 2, -1, 2, 2, '#9aa0a8');
    rect(ctx, -12, -1, 3, 1, '#e8e0cc'); rect(ctx, -12, 1, 3, 1, '#e8e0cc');
    ctx.restore();
    if (a.lit) { glow(ctx, a.x - cam + Math.cos(a.angle) * 3, a.y + Math.sin(a.angle) * 3, 8, 0.5); flame(ctx, a.x - cam + Math.cos(a.angle) * 3, a.y + Math.sin(a.angle) * 3, 2.5, t, 4); }
  }

  // Cœur de feu : flammèches le long du contour déjà tracé ; la tête du tracé brille davantage.
  const HEART_N = 160;
  function drawHeart(ctx, t, cam) {
    const fr = heartFraction(t);
    if (fr <= 0) return;
    const n = Math.floor(fr * HEART_N);
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i <= n; i++) {
      const [x, y] = heartPoint(i / HEART_N);
      glow(ctx, x - cam, y, 9, 0.12);
    }
    ctx.restore();
    for (let i = 0; i <= n; i++) {
      const [x, y] = heartPoint(i / HEART_N), s = 2.2 + 1.2 * Math.sin(t * 9 + i * 1.7) + (n - i < 4 && fr < 1 ? 2 : 0);
      flame(ctx, x - cam, y + s * 0.4, s, t, i);
    }
  }

  function create(canvas) {
    canvas.width = W; canvas.height = H;
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    const sky = document.createElement('canvas'); sky.width = W; sky.height = H;
    drawNightSky(sky.getContext('2d'));

    function draw(t) {
      const cam = camera(t), h = hero(t);
      ctx.drawImage(sky, 0, 0);
      drawStars(ctx, t, cam, 1 - blaze(t));
      drawTargetStar(ctx, t, cam);
      drawBlaze(ctx, t);
      drawHills(ctx, cam, t);
      drawGround(ctx, cam, t);
      drawNest(ctx, cam, false);
      drawProps(ctx, h, t, cam);
      drawHero(ctx, h, t, cam);
      drawEgg(ctx, t, cam);
      drawNest(ctx, cam, true);
      drawArrow(ctx, t, cam);
      drawBurst(ctx, t, cam);
      drawHeart(ctx, t, cam);
    }
    return { draw };
  }

  const api = {
    create, W, H, GY, TOTAL, HEART_DONE, PHASES, NEST_X, TWIGS_X, BOW_X, STRIKE_X, NOCK_X, STAR, BOW, EVENTS, CAM_END,
    hero, arrow, blaze, heartPoint, heartFraction, camera,
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else (root.Muse = root.Muse || {}).feu = api;
})(this);
