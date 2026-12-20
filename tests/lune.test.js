const test = require('node:test');
const assert = require('node:assert');
const L = require('../src/lune.js');
const S = require('../src/lune-son.js');

test('la lune est cachée au début, dégagée quand le poème apparaît, voilée un instant ensuite', () => {
  assert.strictEqual(L.moonLight(0), 0);
  assert.strictEqual(L.moonLight(L.POEM_AT), 1);
  const mid = (L.EVENTS.wisp[0] + L.EVENTS.wisp[1]) / 2;
  assert.ok(L.moonLight(mid) < 0.8 && L.moonLight(mid) > 0.5);
  assert.strictEqual(L.moonLight(L.TOTAL), 1);
});

test('le vent souffle toujours un peu, plus fort à chaque rafale', () => {
  for (let t = 0; t <= L.TOTAL; t += 0.5) assert.ok(L.wind(t) > 0);
  for (const [at] of L.EVENTS.gusts) assert.ok(L.wind(at) > L.wind(at - 4) + 0.3, `rafale à ${at}`);
});

test('les branches bougent plus à la cime qu\'au pied, de quelques pixels seulement', () => {
  for (let t = 0; t <= L.TOTAL; t += 0.5) {
    assert.ok(Math.abs(L.sway(0, t, 1)) < 1e-9);
    assert.ok(Math.abs(L.sway(1, t, 1)) < 6);
  }
  const [at] = L.EVENTS.gusts[1];
  assert.ok(Math.abs(L.sway(1, at, 0)) > Math.abs(L.sway(0.3, at, 0)));
});

test('triangle de reflets : pointe sous la lune à l\'horizon, s\'élargit vers le bas', () => {
  assert.ok(L.glitterHalf(L.HY) < 2);
  for (let y = L.HY; y < L.GLITTER.bottom; y++) assert.ok(L.glitterHalf(y + 1) >= L.glitterHalf(y));
  assert.strictEqual(L.glitterHalf(L.HY - 1), 0);
});

test('la lune et le feuillage restent hors du poème (en haut à gauche)', () => {
  const inPoem = (x, y) => x < 0.42 * L.W && y < 0.52 * L.H;
  assert.ok(!inPoem(L.MOON.x - L.MOON.r, L.MOON.y + L.MOON.r));
  for (const c of L.foliage()) assert.ok(!inPoem(c.x + c.r + 6, c.y - c.r), `touffe ${c.x.toFixed(0)}, ${c.y.toFixed(0)}`);
});

test('cloches : avant la fin de l\'œuvre', () => {
  for (const [dt] of S.BELLS) assert.ok(L.POEM_AT + dt < L.TOTAL - 2);
});

test('t hors bornes : pas d\'exception', () => {
  L.moonLight(-3); L.wind(100); L.sway(2, -1, 0); L.glitterHalf(500);
});
