const test = require('node:test');
const assert = require('node:assert');
const P = require('../src/phare.js');

test('lampe éteinte au départ, allumée la nuit, éteinte à l\'aube', () => {
  assert.strictEqual(P.lamp(0), 0);
  assert.strictEqual(P.lamp(10), 1);
  assert.strictEqual(P.lamp(P.EVENTS.lampOff[1]), 0);
});

test('le faisceau touche le voilier à la corne de brume, pas une demi-rotation plus tard', () => {
  assert.ok(P.boatLit(P.EVENTS.horn));
  assert.ok(!P.boatLit(P.EVENTS.horn + P.PERIOD / 2));
  const x = P.boatX(P.EVENTS.horn);
  assert.ok(x > 0 && x < P.W);
});

test('le voilier avance vers la droite', () => {
  assert.ok(P.boatX(30) > P.boatX(10));
});

test('éclats réguliers, lampe allumée', () => {
  const f = P.flareTimes();
  assert.ok(f.length >= 4);
  for (const t of f) { assert.ok(P.lamp(t) > 0.5); assert.ok(Math.abs(P.beam(t).facing - 1) < 1e-9); }
});

test('le soleil est caché avant l\'aube, se détache de l\'horizon à SUN_UP, reste dans le ciel', () => {
  assert.ok(P.sunY(P.EVENTS.rise[0] - 0.1) > P.HY + P.SUN.r);
  assert.strictEqual(P.sunY(P.SUN_UP), P.HY - P.SUN.r);
  assert.strictEqual(P.sunY(P.TOTAL), P.SUN.top);
  for (let t = 0; t < P.TOTAL; t += 0.1) assert.ok(P.sunY(t + 0.1) <= P.sunY(t));
});

test('cœur complet à 40 s, dans le ciel, hors du poème et du phare', () => {
  assert.strictEqual(P.heartFraction(P.EVENTS.rise[1]), 0);
  assert.strictEqual(P.heartFraction(P.HEART_DONE), 1);
  for (let f = 0; f <= 1; f += 0.01) {
    const [x, y] = P.heartPoint(f);
    assert.ok(y > 4 && y < P.HY - 4, `f=${f.toFixed(2)} : y=${y.toFixed(1)}`);
    assert.ok(x > 0.4 * P.W && x < P.LAMP.x - 15, `f=${f.toFixed(2)} : x=${x.toFixed(1)}`);
  }
});

test('t hors bornes : pas d\'exception', () => {
  P.beam(-1); P.boatLit(100); P.sunY(-5); P.heartPoint(2);
});
