const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { pick } = require('../src/schedule.js');

const racine = path.join(__dirname, '..');
const lis = (f) => fs.readFileSync(path.join(racine, f), 'utf8');

// Charge les œuvres dans l'ordre d'index.html
function oeuvres() {
  const window = {};
  for (const [, f] of lis('index.html').matchAll(/src="(oeuvres\/[^"]+)"/g)) new Function('window', lis(f))(window);
  return window.Muse.oeuvres;
}

test('le 24/12, la neige reste jusqu\'à 20 h, puis la rencontre prend sa place', () => {
  const avant = pick(oeuvres(), new Date('2026-12-24T19:59:59'));
  assert.strictEqual(avant.oeuvre.scene, 'neige');
  assert.strictEqual(avant.next.scene, 'rencontre');
  assert.strictEqual(avant.msToNext, 1000);
  assert.strictEqual(pick(oeuvres(), new Date('2026-12-24T20:00:00')).oeuvre.scene, 'rencontre');
});

test('la page du film refuse de s\'ouvrir en ligne avant la même heure', () => {
  const o = oeuvres().find((x) => x.scene === 'rencontre');
  assert.ok(lis('rencontre/index.html').includes(`new Date('${o.revealAt}')`));
});
