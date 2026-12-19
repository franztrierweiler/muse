const test = require('node:test');
const assert = require('node:assert');
const R = require('../src/rose.js');
const S = require('../src/rose-son.js');

const POEM = ['Comme une rose incertaine,', 'C\'est mon cœur qui s\'ouvre à toi,', 'Pétale de ma nuit,', 'Fragrance de mes désirs,', 'Amour exalté et comblé.'];

test('la rose est fermée avant l\'ouverture, ouverte ensuite', () => {
  assert.strictEqual(R.bloom(0), 0);
  assert.strictEqual(R.bloom(R.BLOOM[0]), 0);
  assert.strictEqual(R.bloom(R.BLOOM[1]), 1);
  for (let t = 0; t < R.TOTAL; t += 0.5) assert.ok(R.bloom(t + 0.5) >= R.bloom(t));
});

test('trois gouttes glissent vers le bas, se détachent l\'une après l\'autre et sortent de l\'image avant l\'ouverture', () => {
  assert.strictEqual(R.DROPS.length, 3);
  R.DROPS.forEach((D, i) => {
    const a = R.drop(0, i), b = R.drop(D.fall - 0.01, i);
    assert.ok(a.on && b.on && b.y > a.y);
    for (let t = 0; t < D.fall; t += 0.1) assert.ok(R.drop(t + 0.1, i).y >= R.drop(t, i).y - 1e-9);
    assert.ok(!R.drop(R.BLOOM[0], i).on);
    if (i) assert.ok(D.fall > R.DROPS[i - 1].fall);
  });
});

test('le cœur de la rose reste sous les vers et dans l\'image', () => {
  for (let t = 0; t <= R.TOTAL; t += 1) {
    const c = R.core(t);
    assert.ok(c.y > 0.4 * R.H && c.y < R.H, `t=${t} : y=${c.y.toFixed(1)}`);
    assert.ok(Math.abs(c.x - R.W / 2) < 2);
  }
});

test('rose ouverte un peu plus large que haute, sous les vers et dans le cadre', () => {
  const b = R.bounds(1);
  assert.ok(Math.abs(b.w / b.h - 1.15) < 0.06, `${b.w.toFixed(0)} × ${b.h.toFixed(0)}`); // un peu plus large que haute
  assert.ok(b.y0 > 0.36 * R.H && b.y1 < R.H, `y ${b.y0.toFixed(0)} → ${b.y1.toFixed(0)}`);
  assert.ok(b.x0 > 0 && b.x1 < R.W);
});

test('les lettres sortent du bord de la corolle, sous les vers', () => {
  for (let t = 0; t <= R.TOTAL; t += 1) {
    const m = R.mouth(t), b = R.bounds(R.bloom(t));
    assert.ok(m.y > b.y0 && m.y > 0.36 * R.H && m.y < R.H, `t=${t} : y=${m.y.toFixed(1)}`);
  }
});

test('une lettre par caractère non blanc, émises dans l\'ordre, toutes posées avant la fin', () => {
  const times = R.letterTimes(POEM);
  assert.strictEqual(times.length, POEM.join('').replace(/ /g, '').length);
  for (let i = 1; i < times.length; i++) assert.ok(times[i] > times[i - 1]);
  assert.ok(R.bloom(times[0]) >= 0.1, 'la première lettre attend que la rose ait commencé à s\'ouvrir');
  assert.ok(times[times.length - 1] + R.LETTERS.fly < R.TOTAL - 3);
});

test('une lettre est invisible avant son émission, à sa place après son vol', () => {
  const from = { x: 160, y: 130 }, to = { x: 40, y: 10 };
  assert.strictEqual(R.letterPos(19.9, 20, from, to, 3).a, 0);
  const q = R.letterPos(20 + R.LETTERS.fly, 20, from, to, 3);
  assert.deepStrictEqual([q.x, q.y, q.a, q.s], [40, 10, 1, 1]);
});

test('partition : notes jouables, finies avant la fin de l\'œuvre', () => {
  const s = S.score();
  assert.ok(s.length > 100);
  for (const n of s) {
    assert.ok(n.t >= 0 && n.t + n.dur < R.TOTAL, `t=${n.t} dur=${n.dur}`);
    assert.ok(n.midi >= 21 && n.midi <= 108 && n.vel > 0 && n.vel < 1);
  }
});
