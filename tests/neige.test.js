const test = require('node:test');
const assert = require('node:assert');
const N = require('../src/neige.js');
const S = require('../src/neige-son.js');

const of = (who, together) => N.STEPS.filter((s) => s.who === who && s.together === together);

test('les deux pistes viennent des bords opposés et se rejoignent sous la lanterne au début du poème', () => {
  const a = of(0, false), b = of(1, false);
  assert.ok(a[0].x < 10 && b[0].x > N.W - 10);
  for (const l of [a, b]) {
    const last = l[l.length - 1];
    assert.ok(Math.abs(last.x - N.LAMP.x) < 14);
    assert.ok(Math.abs(last.at - N.POEM_AT) < 0.01);
  }
});

test('la piste de droite commence après celle de gauche', () => {
  assert.strictEqual(of(0, false)[0].at, 5);
  assert.ok(of(1, false)[0].at > 5);
});

test('ensemble, les pas vont côte à côte jusqu\'à la maison, avant que la fenêtre s\'allume', () => {
  const a = of(0, true), b = of(1, true);
  assert.strictEqual(a.length, b.length);
  a.forEach((s, i) => assert.ok(Math.hypot(s.x - b[i].x, s.y - b[i].y) < 14));
  const last = a[a.length - 1];
  assert.ok(Math.hypot(last.x - N.HOUSE.x, last.y - N.HOUSE.y) < 12);
  assert.ok(last.at < N.EVENTS.window[0]);
});

test('une trace est absente avant son pas, nette après, à demi recouverte à la fin', () => {
  const s = N.STEPS[0];
  assert.strictEqual(N.stepAlpha(s, s.at - 0.01), 0);
  assert.strictEqual(N.stepAlpha(s, 30), 1);
  const end = N.stepAlpha(s, N.TOTAL);
  assert.ok(end > 0 && end < 0.5);
});

test('la lumière s\'élargit à la rencontre ; la fenêtre reste éteinte jusqu\'à 37 s', () => {
  assert.ok(N.lightR(25) > 1.4 * N.lightR(10));
  assert.strictEqual(N.windowLit(37), 0);
  assert.strictEqual(N.windowLit(N.TOTAL), 1);
});

test('les sapins et la lanterne restent hors du poème (en haut à gauche)', () => {
  for (const p of N.PINES) assert.ok(p.x - p.h / 3 > 0.42 * N.W || p.y - p.h > 0.52 * N.H);
  assert.ok(N.LAMP.x > 0.42 * N.W);
});

test('les notes tiennent dans l\'œuvre', () => {
  for (const [dt] of S.NOTES) assert.ok(dt >= 0 && N.POEM_AT + dt < N.TOTAL - 2);
});
