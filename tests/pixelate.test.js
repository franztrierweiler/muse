const test = require('node:test');
const assert = require('node:assert');
const { grid } = require('../src/pixelate.js');

function image(size, colorAt) {
  const data = new Uint8ClampedArray(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const [r, g, b] = colorAt(x, y);
      data.set([r, g, b, 255], (y * size + x) * 4);
    }
  }
  return data;
}

test('moitié rouge / moitié bleue, 2 colonnes', () => {
  const data = image(4, (x) => (x < 2 ? [255, 0, 0] : [0, 0, 255]));
  assert.deepStrictEqual(grid(data, 4, 2), [[255, 0, 0], [0, 0, 255], [255, 0, 0], [0, 0, 255]]);
});

test('gris uniforme, 1 colonne', () => {
  const data = image(4, () => [128, 128, 128]);
  assert.deepStrictEqual(grid(data, 4, 1), [[128, 128, 128]]);
});

test('taille non divisible : 4 couleurs sans exception', () => {
  const data = image(5, () => [10, 20, 30]);
  const g = grid(data, 5, 2);
  assert.strictEqual(g.length, 4);
  for (const c of g) assert.deepStrictEqual(c, [10, 20, 30]);
});
