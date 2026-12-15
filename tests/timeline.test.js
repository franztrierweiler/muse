const test = require('node:test');
const assert = require('node:assert');
const { at, order, PHASES } = require('../src/timeline.js');

test('durées des phases : 8 / 20 / 30 / 2', () => {
  assert.deepStrictEqual(PHASES.map((p) => [p.name, p.dur]), [['porte', 8], ['gros', 20], ['affinage', 30], ['fin', 2]]);
});

test('t=0 : début de la porte', () => {
  assert.deepStrictEqual(at(0), { phase: 'porte', p: 0, done: false });
});

test('t=8 : début des gros pixels', () => {
  assert.deepStrictEqual(at(8), { phase: 'gros', p: 0, done: false });
});

test('t=18 : moitié des gros pixels', () => {
  assert.deepStrictEqual(at(18), { phase: 'gros', p: 0.5, done: false });
});

test('t=58 : fin', () => {
  assert.strictEqual(at(58).phase, 'fin');
  assert.strictEqual(at(58).done, false);
});

test('t=61 : terminé', () => {
  assert.deepStrictEqual(at(61), { phase: 'fin', p: 1, done: true });
});

test('t=-1 : ramené au début', () => {
  assert.deepStrictEqual(at(-1), { phase: 'porte', p: 0, done: false });
});

test('ordre de collage : haut en bas, ligne par ligne', () => {
  assert.deepStrictEqual(order(2), [0, 1, 2, 3]);
});
