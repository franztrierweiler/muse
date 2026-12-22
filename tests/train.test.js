const test = require('node:test');
const assert = require('node:assert');
const T = require('../src/train.js');
const S = require('../src/train-son.js');

test('le train est hors de l\'image au début, caché par la colline à la fin', () => {
  assert.ok(T.headX(0) > T.W);
  assert.ok(T.headX(T.EVENTS.cross[1]) + T.LEN <= T.HIDE_X);
  for (let x = 0; x <= T.HIDE_X; x++) assert.ok(T.hillY(x) <= T.RAIL - 7, `colline trop basse en ${x}`);
});

test('le train avance toujours vers la gauche et passe le viaduc pendant le poème', () => {
  const [a, b] = T.EVENTS.cross;
  for (let t = a; t < b; t += 0.5) assert.ok(T.headX(t + 0.5) < T.headX(t));
  const x = T.headX(T.POEM_AT);
  assert.ok(x < T.VIADUCT.to && x + T.LEN > T.VIADUCT.from);
});

test('la plupart des vitres sont allumées, toutes dans le train', () => {
  const w = T.windows(0);
  assert.ok(w.filter(([, on]) => on).length > 0.7 * w.length);
  for (const [x] of w) assert.ok(x > 0 && x + 2 <= T.LEN);
});

test('le train s\'entend avant d\'être vu, puis s\'éteint', () => {
  assert.strictEqual(T.presence(0), 0);
  assert.ok(T.presence(T.EVENTS.cross[0]) > 0.1);
  assert.strictEqual(T.presence(23), 1);
  assert.strictEqual(T.presence(T.TOTAL), 0);
});

test('la lueur derrière la colline s\'éteint avant la fin', () => {
  assert.strictEqual(T.hillGlow(10), 0);
  assert.ok(T.hillGlow(36) > 0.9);
  assert.strictEqual(T.hillGlow(T.TOTAL), 0);
});

test('les arbres et la colline restent hors du poème (en haut à gauche)', () => {
  const inPoem = (x, y) => x < 0.42 * T.W && y < 0.52 * T.H;
  for (const c of T.TREES) assert.ok(!inPoem(c.x - c.r, c.y - c.r));
  for (let x = 0; x < 64; x++) assert.ok(!inPoem(x, T.hillY(x)));
});

test('notes et chocs des rails : avant la fin de l\'œuvre', () => {
  for (const [dt] of S.NOTES) assert.ok(T.POEM_AT + dt < T.TOTAL - 2);
  for (const t of S.clacks(T.TOTAL)) assert.ok(t < T.TOTAL);
});
