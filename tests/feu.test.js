const test = require('node:test');
const assert = require('node:assert');
const F = require('../src/feu.js');

test('œuf au nid au départ', () => {
  const h = F.hero(0);
  assert.strictEqual(h.pose, 'egg');
  assert.strictEqual(h.x, F.NEST_X);
});

test('reptile à la sortie, homme debout à 15 s', () => {
  assert.strictEqual(F.hero(5).morph, 0);
  assert.strictEqual(F.hero(15).morph, 1);
  for (let t = 5; t < 15; t += 0.1) assert.ok(F.hero(t + 0.1).morph >= F.hero(t).morph);
});

test('court vers la droite pendant la transformation', () => {
  assert.ok(F.hero(15).x > F.hero(5).x + 150);
});

test('arrêté pendant le silex et la visée', () => {
  assert.strictEqual(F.hero(20.5).x, F.hero(23.5).x);
  assert.strictEqual(F.hero(20.5).x, F.STRIKE_X);
  assert.strictEqual(F.hero(27.5).x, F.hero(30.5).x);
  assert.strictEqual(F.hero(27.5).x, F.NOCK_X);
});

test('acquisitions dans l\'ordre : brindilles, arc, feu', () => {
  for (let t = 0; t <= F.TOTAL; t += 0.05) {
    const h = F.hero(t);
    if (h.bow) assert.ok(h.twigs, `t=${t.toFixed(2)} : arc sans brindilles`);
    if (h.fire) assert.ok(h.bow && t >= F.EVENTS.ignite, `t=${t.toFixed(2)} : feu trop tôt`);
  }
  assert.ok(F.hero(20).twigs && F.hero(20).bow && !F.hero(20).fire && F.hero(24).fire);
});

test('la flèche s\'allume puis atteint l\'étoile', () => {
  assert.strictEqual(F.arrow(26), null);
  assert.ok(!F.arrow(28.5).lit && F.arrow(30).lit);
  const a = F.arrow(F.PHASES.flight[1] - 1e-3);
  assert.ok(Math.hypot(a.x - F.STAR.x, a.y - F.STAR.y) < 3);
  assert.strictEqual(F.arrow(F.PHASES.flight[1] + 0.1), null);
});

test('embrasement puis cœur complet à 41 s', () => {
  assert.strictEqual(F.blaze(33.9), 0);
  assert.strictEqual(F.blaze(36), 1);
  assert.strictEqual(F.heartFraction(35), 0);
  assert.strictEqual(F.heartFraction(F.HEART_DONE), 1);
  assert.ok(F.heartFraction(38) > 0 && F.heartFraction(38) < 1);
});

test('caméra figée dès la visée, cœur et étoile dans le cadre', () => {
  const c = F.camera(F.PHASES.nock[0]);
  assert.strictEqual(F.camera(F.TOTAL), c);
  for (let f = 0; f <= 1; f += 0.01) {
    const [x, y] = F.heartPoint(f);
    assert.ok(x - c > 4 && x - c < F.W - 4 && y > 4 && y < F.GY - 10, `f=${f.toFixed(2)} hors cadre`);
  }
  assert.ok(F.hero(30).x - c > 10); // l'archer reste visible
});

test('t hors bornes : pas d\'exception', () => {
  F.hero(-1); F.hero(100); F.arrow(100); F.camera(-1);
});
