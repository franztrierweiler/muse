const test = require('node:test');
const assert = require('node:assert');
const { pick } = require('../src/schedule.js');

const o1 = { date: '2026-12-15', revealAt: '2026-12-15T21:00:00' };
const o2 = { date: '2026-12-20', revealAt: '2026-12-20T21:00:00' };

test('avant la révélation : waiting avec le temps restant', () => {
  const r = pick([o1], new Date('2026-12-15T20:59:00'));
  assert.strictEqual(r.status, 'waiting');
  assert.strictEqual(r.oeuvre, o1);
  assert.strictEqual(r.msLeft, 60000);
});

test('à 21h00 pile : ready', () => {
  const r = pick([o1], new Date('2026-12-15T21:00:00'));
  assert.deepStrictEqual(r, { status: 'ready', oeuvre: o1 });
});

test('le lendemain : la plus récente révélée reste ready', () => {
  const r = pick([o1], new Date('2026-12-16T10:00:00'));
  assert.deepStrictEqual(r, { status: 'ready', oeuvre: o1 });
});

test('liste vide : none', () => {
  assert.deepStrictEqual(pick([], new Date()), { status: 'none' });
});

test('deux œuvres, la seconde future : ready sur la première', () => {
  const r = pick([o2, o1], new Date('2026-12-17T10:00:00'));
  assert.deepStrictEqual(r, { status: 'ready', oeuvre: o1 });
});

const { nextTick } = require('../src/schedule.js');

test('le compte à rebours se recale sur la seconde suivante', () => {
  assert.strictEqual(nextTick(5300), 300);
  assert.strictEqual(nextTick(5000), 1000);
  assert.strictEqual(nextTick(400), 400);
});
