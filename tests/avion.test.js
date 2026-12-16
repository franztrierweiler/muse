const test = require('node:test');
const assert = require('node:assert');
const A = require('../src/avion.js');

const near = (a, b, eps = 0.5) => Math.abs(a - b) <= eps;

test('au départ : immobile sur la piste, à plat', () => {
  const p = A.plane(0);
  assert.deepStrictEqual([p.x, p.y, p.angle], [A.START_X, A.PLANE_Y, 0]);
});

test('roule puis décolle', () => {
  assert.strictEqual(A.plane(6).y, A.PLANE_Y);
  assert.ok(A.plane(6).x > A.START_X + 50);
  assert.ok(A.plane(9).y < A.PLANE_Y - 30);
});

test('passe au-dessus de la montagne avec de la marge', () => {
  const [left, right] = [A.MOUNTAIN[0][0], A.MOUNTAIN[A.MOUNTAIN.length - 1][0]];
  for (let t = A.ROLL[1]; t < A.HEART.from; t += 0.05) {
    const { x, y } = A.plane(t);
    if (x >= left && x <= right) assert.ok(y < A.mountainY(x) - 15, `t=${t.toFixed(2)} : y=${y} trop bas`);
  }
});

test('traverse les nuages', () => {
  const { x, y } = A.plane(16);
  const c = A.CLOUDS;
  assert.ok(x > c.x0 && x < c.x1 && y > c.y0 && y < c.y1);
});

test('redescend après les nuages', () => {
  assert.ok(A.plane(20.5).y > A.plane(17).y + 40);
});

test('le cœur se referme à 30 s', () => {
  const a = A.plane(A.HEART.from), b = A.plane(A.HEART_DONE);
  assert.strictEqual(A.HEART_DONE, 30);
  assert.ok(near(a.x, A.HEART.x) && near(a.y, A.HEART.y));
  assert.ok(near(b.x, A.HEART.x) && near(b.y, A.HEART.y));
});

test('mi-parcours du cœur : la pointe, en bas', () => {
  const [x, y] = A.heartPoint(0.5);
  assert.ok(near(x, A.HEART.x));
  assert.ok(near(y, A.HEART.y + 22 * A.HEART.k));
});

test('puis disparaît', () => {
  assert.ok(A.plane(33).alpha < 1 && A.plane(33).alpha > 0);
  assert.ok(A.plane(33).scale < 0.5);
  assert.strictEqual(A.plane(A.VANISH[1]).visible, false);
  assert.ok(A.TOTAL > A.VANISH[1]);
});
