// Usage : node tools/embed-oeuvre.js oeuvres/AAAA-MM-JJ [HH:MM]
// Lit photo.png et poem.txt (optionnel) du dossier, écrit oeuvre.js
// (la photo en data URL : lisible par le canevas même ouvert en file://).
const fs = require('fs');
const path = require('path');

const dir = process.argv[2];
const hour = process.argv[3] || '21:00';
if (!dir) {
  console.error('Usage : node tools/embed-oeuvre.js oeuvres/AAAA-MM-JJ [HH:MM]');
  process.exit(1);
}
const date = path.basename(path.resolve(dir));
const photo = 'data:image/png;base64,' + fs.readFileSync(path.join(dir, 'photo.png')).toString('base64');
const poemFile = path.join(dir, 'poem.txt');
const poem = fs.existsSync(poemFile)
  ? fs.readFileSync(poemFile, 'utf8').replace(/\r/g, '').trim().split('\n')
  : ['Poème à venir'];

const oeuvre = { date, revealAt: `${date}T${hour}:00`, poem, photo };
const js = `(window.Muse = window.Muse || {}).oeuvres = (window.Muse.oeuvres || []).concat([${JSON.stringify(oeuvre)}]);\n`;
fs.writeFileSync(path.join(dir, 'oeuvre.js'), js);
console.log(`${dir}/oeuvre.js écrit (${Math.round(js.length / 1024)} Ko, révélation ${oeuvre.revealAt})`);
