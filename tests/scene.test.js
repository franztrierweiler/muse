const test = require('node:test');
const assert = require('node:assert');
const { FIRST_PIXEL } = require('../src/scene.js');

test('le poème apparaît avec le premier pixel collé', () => {
  assert.strictEqual(FIRST_PIXEL, 14.8); // après l'encollage (11,7 → 14,2 s)
});
