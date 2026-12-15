const test = require('node:test');
const assert = require('node:assert');
const { FIRST_PIXEL } = require('../src/scene.js');

test('le poème apparaît avec le premier pixel collé', () => {
  assert.strictEqual(FIRST_PIXEL, 12.5);
});
