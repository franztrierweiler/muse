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

test('deux passes : creux → pointe, boucle, pointe → creux', () => {
  const [[a0, a1], [b0, b1]] = A.STROKES;
  const tip = A.heartPoint(0.5);
  const at = (t, [x, y]) => near(A.plane(t).x, x) && near(A.plane(t).y, y);
  assert.ok(at(a0, [A.HEART.x, A.HEART.y]));
  assert.ok(at(a1, tip) && at(b0, tip));
  assert.ok(at(b1, [A.HEART.x, A.HEART.y]));
  for (let t = a1; t <= b0; t += 0.05) assert.ok(A.plane(t).y < A.GY - 10, `t=${t.toFixed(2)} : trop près du sol`);
});

test('fumigène coupé pendant la boucle', () => {
  const n = A.puffs(26.5).length;
  assert.ok(n > 0);
  assert.strictEqual(A.puffs(A.STROKES[1][0] + A.LAG - 0.001).length, n);
});

test('le cœur de fumée se referme à 30 s', () => {
  assert.strictEqual(A.HEART_DONE, 30);
  const closes = (ps) => {
    const [x0, y0] = ps[0].from, [x1, y1] = ps[ps.length - 1].from;
    return Math.hypot(x1 - x0, y1 - y0) < 1;
  };
  assert.ok(!closes(A.puffs(29.8)));
  assert.ok(closes(A.puffs(30)));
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
