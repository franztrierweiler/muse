// La rencontre : elle l'attend dans le salon Art déco. Fil de fer, Three.js.
// Salon, moteur de trait et bottes repris de « Pozzo salaud » (projet h-ia, branche anim-pozzo-salaud).
import * as THREE from 'three';

// Repères de temps, en secondes
const T = { salon: 0, bottes: 7.5, cuir: 9.9, silhouette: 13, portrait: 18, levres: 24, toc: 27.4, porte: 30.4, ouvre: [31, 34.2], entre: [32.4, 36], lui: 36.6, regard: 41.6, yeux: 48, approche: 53.6, etreinte: 59.2, baiser: 65.6, poeme: 65.8, efface: 90, fin: 98 };

const v3 = (x, y, z) => new THREE.Vector3(x, y, z);
const mix = (a, b, k) => a + (b - a) * k;
const borne = (t, [a, b]) => Math.min(1, Math.max(0, (t - a) / (b - a)));
const doux = k => k * k * (3 - 2 * k);
const suite = (n, f) => Array.from({ length: n }, (_, i) => f(i));
// Hasard reproductible : la même image pour le même instant
let graine = 11;
const hasard = () => (graine = (graine * 16807) % 2147483647) / 2147483647;

const renderer = new THREE.WebGLRenderer({ canvas: document.getElementById('scene'), antialias: true });
const scene = new THREE.Scene();
scene.background = new THREE.Color('#000');
const camera = new THREE.PerspectiveCamera(40, 1, 0.05, 60);

// ---------- Trait : volumes noirs, arêtes et contours clairs ----------
const uni = {}, trait = c => uni[c] ??= new THREE.LineBasicMaterial({ color: c });
const plein = {}, fond = c => plein[c] ??= new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: 1.5, polygonOffsetUnits: 2 });
// Contour : coque retournée, élargie de quelques pixels et reculée pour ne pas marquer les jointures
const ecran = { value: new THREE.Vector2(1280, 720) }, contours = {};
let finesse = 1; // épaisseur du contour des objets en cours de création
const contour = (c, recul = 0.03) => contours[c + '|' + recul + '|' + finesse] ??= new THREE.ShaderMaterial({
  side: THREE.BackSide, uniforms: { teinte: { value: new THREE.Color(c) }, ecran, recul: { value: recul }, epais: { value: finesse } },
  vertexShader: `uniform vec2 ecran; uniform float recul, epais; void main() {
    vec4 p = modelViewMatrix * vec4(position, 1.); p.xyz *= 1. + recul / max(.1, length(p.xyz));
    vec3 n = normalize(normalMatrix * normal); p = projectionMatrix * p;
    p.xy += normalize(n.xy + 1e-5) * p.w * max(.62, epais * ecran.y / 420.) * 2. / ecran; gl_Position = p; }`,
  fragmentShader: `uniform vec3 teinte; void main() { gl_FragColor = vec4(teinte, 1.);
    #include <colorspace_fragment>
  }`
});
const place = (o, parent, x = 0, y = 0, z = 0) => { o.position.set(x, y, z); parent.add(o); return o; };
// Objet anguleux : faces noires et arêtes
const angles = (geo, parent, c = '#888', x, y, z, dedans = '#000', seuil = 20) => {
  const m = place(new THREE.Mesh(geo, fond(dedans)), parent, x, y, z);
  m.add(new THREE.LineSegments(new THREE.EdgesGeometry(geo, seuil), trait(c)));
  return m;
};
const boite = (l, h, p, parent, c, x, y, z, dedans) => angles(new THREE.BoxGeometry(l, h, p), parent, c, x, y, z, dedans);
// Objet rond : faces noires et contour
const rond = (geo, parent, c = '#fff', x, y, z, dedans = '#000', recul) => {
  const m = place(new THREE.Mesh(geo, fond(dedans)), parent, x, y, z);
  m.add(new THREE.Mesh(geo, contour(c, recul)));
  return m;
};
// Lignes brisées
const lignes = (listes, parent, c = '#fff') => {
  const p = [];
  for (const l of listes) for (let i = 1; i < l.length; i++) p.push(l[i - 1].x, l[i - 1].y, l[i - 1].z, l[i].x, l[i].y, l[i].z);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  const o = new THREE.LineSegments(g, trait(c));
  o.frustumCulled = false;
  parent.add(o);
  return o;
};
// Lignes animées : même nombre de points à chaque image
const anime = (parent, c, fabrique) => {
  const o = lignes(fabrique(0), parent, c);
  return { o, pose(...k) {
    const a = o.geometry.attributes.position; let n = 0;
    for (const l of fabrique(...k)) for (let i = 1; i < l.length; i++) { a.setXYZ(n++, l[i - 1].x, l[i - 1].y, l[i - 1].z); a.setXYZ(n++, l[i].x, l[i].y, l[i].z); }
    a.needsUpdate = true;
  } };
};
const cercle = (r, n = 32, x = 0, y = 0, z = 0) => suite(n + 1, i => v3(x + Math.cos(i / n * Math.PI * 2) * r, y + Math.sin(i / n * Math.PI * 2) * r, z));
const carre = (x0, y0, x1, y1, z = 0) => [v3(x0, y0, z), v3(x1, y0, z), v3(x1, y1, z), v3(x0, y1, z), v3(x0, y0, z)];

// Volume lisse le long d'une courbe : étapes [x, y, z, demi-largeur, demi-épaisseur]
function forme(etapes, parent, c = '#fff', { n = 22, sub = 7, dedans, recul } = {}) {
  if (finesse < 1) { n = Math.round(n * 1.6); sub = Math.round(sub * 1.6); }
  const axe = new THREE.CatmullRomCurve3(etapes.map(e => v3(e[0], e[1], e[2]))), ray = new THREE.CatmullRomCurve3(etapes.map(e => v3(e[3], e[4] ?? e[3], 0)));
  const N = (etapes.length - 1) * sub, cadres = [];
  let cote = v3(1, 0, 0);
  for (let i = 0; i <= N; i++) {
    const u = i / N, d = axe.getTangent(u);
    if (!i && Math.abs(d.x) > 0.9) cote = v3(0, 0, 1);
    cote = cote.clone().addScaledVector(d, -cote.dot(d)).normalize();
    cadres.push({ o: axe.getPoint(u), r: ray.getPoint(u), cote, av: cote.clone().cross(d) });
  }
  const sur = (u, a, k = 1) => {
    const { o, r, cote: s, av } = cadres[Math.round(Math.min(1, Math.max(0, u)) * N)];
    return o.clone().addScaledVector(s, Math.sin(a) * r.x * k).addScaledVector(av, Math.cos(a) * r.y * k);
  };
  const p = [], idx = [];
  for (let i = 0; i <= N; i++) for (let j = 0; j < n; j++) p.push(...sur(i / N, j / n * Math.PI * 2));
  for (let i = 0; i < N; i++) for (let j = 0; j < n; j++) { const a = i * n + j, b = i * n + (j + 1) % n; idx.push(a, b, a + n, b, b + n, a + n); }
  for (const [i, s] of [[0, 1], [N, 0]]) { const q = p.length / 3; p.push(...cadres[i].o); for (let j = 0; j < n; j++) { const a = i * n + j, b = i * n + (j + 1) % n; idx.push(q, ...(s ? [b, a] : [a, b])); } }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setIndex(idx); g.computeVertexNormals();
  const m = rond(g, parent, c, 0, 0, 0, dedans, recul);
  m.sur = sur;
  // Traits posés sur la surface : listes de [avancée, angle]
  m.traits = (listes, gris = '#777') => { lignes(listes.map(l => (l.length > 6 ? l : l.flatMap(([u, a], i) => i ? suite(8, k => [mix(l[i - 1][0], u, (k + 1) / 8), mix(l[i - 1][1], a, (k + 1) / 8)]) : [[u, a]])).map(([u, a]) => sur(u, a, 1.02))), m, gris); return m; };
  m.grille = (rangs, longs, gris = '#3c3c3c') => m.traits([...rangs.map(u => suite(n + 1, j => [u, j / n * Math.PI * 2])), ...longs.map(a => suite(N + 1, i => [i / N, a]))], gris);
  return m;
}

// ---------- Salon Art déco ----------
const salon = new THREE.Group();
scene.add(salon);
const LX = 5.5, AV = 6.5, AR = -6, HT = 5.4;
{
  // Sol en damier posé en losange
  const sol = [];
  for (let k = -14; k <= 14; k++) {
    for (const s of [-1, 1]) {
      const pts = [];
      for (let z = AR; z <= AV; z += 0.25) { const x = s * (z + k * 0.9); if (Math.abs(x) <= LX) pts.push(v3(x, 0, z)); }
      if (pts.length > 1) sol.push(pts);
    }
  }
  lignes(sol, salon, '#262626');
  for (const r of [2.9, 3.05, 3.5]) lignes([cercle(r, 72).map(p => v3(p.x, 0.005, p.y - 0.2))], salon, '#555');
  // Plafond à gradins et rosace
  for (let k = 0; k < 4; k++) lignes([[[-1, AR], [1, AR], [1, AV], [-1, AV], [-1, AR]].map(([s, z]) => v3(s * (LX - k * 0.55), HT - 0.35 + k * 0.17, z + (z < 0 ? k : -k) * 0.55))], salon, ['#777', '#5a5a5a', '#5a5a5a', '#888'][k]);
  const RZ = suite(24, i => [v3(Math.cos(i * Math.PI / 12) * 0.5, HT + 0.2, Math.sin(i * Math.PI / 12) * 0.5), v3(Math.cos(i * Math.PI / 12) * (i % 2 ? 1.6 : 2.1), HT + 0.2, Math.sin(i * Math.PI / 12) * (i % 2 ? 1.6 : 2.1))]);
  lignes([...RZ, ...[0.5, 1.6, 2.1].map(r => cercle(r, 48).map(p => v3(p.x, HT + 0.2, p.y)))], salon, '#666');
  // Lustre à trois étages
  const lustre = new THREE.Group();
  place(lustre, salon, 0, 3.9, -0.4);
  lignes([[v3(0, 0.6, 0), v3(0, 1.7, 0)]], lustre, '#aaa');
  [[0.85, 0.35], [0.6, 0.12], [0.35, -0.1]].forEach(([r, y]) => {
    angles(new THREE.CylinderGeometry(r, r * 0.93, 0.2, 20), lustre, '#a8a8a8', 0, y, 0, '#000', 10);
  });
  // Murs : pilastres cannelés, corniches, éventails
  const mur = (faire) => { const g = new THREE.Group(); salon.add(g); faire(g); return g; };
  const panneau = (g, l) => {
    lignes([[v3(-l / 2, 0, 0), v3(l / 2, 0, 0)], [v3(-l / 2, 0.35, 0), v3(l / 2, 0.35, 0)], [v3(-l / 2, HT - 0.7, 0), v3(l / 2, HT - 0.7, 0)], [v3(-l / 2, HT - 0.35, 0), v3(l / 2, HT - 0.35, 0)]], g, '#5c5c5c');
  };
  const pilastre = (g, x) => {
    boite(0.62, HT - 0.7, 0.16, g, '#8a8a8a', x, (HT - 0.7) / 2, 0.08);
    lignes(suite(4, i => [v3(x - 0.2 + i * 0.133, 0.45, 0.17), v3(x - 0.2 + i * 0.133, HT - 1.2, 0.17)]), g, '#555');
    lignes([...suite(7, i => { const a = Math.PI * (i + 0.5) / 7; return [v3(x, HT - 1.12, 0.17), v3(x + Math.cos(a) * 0.27, HT - 1.12 + Math.sin(a) * 0.32, 0.17)]; }), suite(13, i => v3(x + Math.cos(i * Math.PI / 12) * 0.27, HT - 1.12 + Math.sin(i * Math.PI / 12) * 0.32, 0.17))], g, '#999');
  };
  mur(g => { // mur du fond, avec la cheminée
    g.position.z = AR; panneau(g, LX * 2);
    for (const x of [-4.9, -2.3, 2.3, 4.9]) pilastre(g, x);
    // Hautes fenêtres à petits carreaux
    for (const x of [-3.6, 3.6]) {
      lignes([carre(x - 0.75, 0.5, x + 0.75, 4.3, 0.05), carre(x - 0.65, 0.6, x + 0.65, 4.2, 0.05), ...suite(3, i => [v3(x - 0.325 + i * 0.325, 0.6, 0.05), v3(x - 0.325 + i * 0.325, 4.2, 0.05)]), ...suite(5, i => [v3(x - 0.65, 1.2 + i * 0.6, 0.05), v3(x + 0.65, 1.2 + i * 0.6, 0.05)])], g, '#666');
      for (const s of [-1, 1]) lignes(suite(5, i => suite(12, k => v3(x + s * (0.98 - i * 0.07) + 0.02 * Math.sin(k * 0.9 + i), 4.45 - k * 0.4, 0.12))), g, '#777');
    }
    // Cheminée à gradins
    [[1.65, 1.35, 0.34], [1.5, 1.48, 0.42], [1.35, 1.6, 0.5]].forEach(([l, h, p]) => { for (const s of [-1, 1]) boite(l - 0.85, h - 0.2, p, g, '#bbb', s * (0.85 + (l - 0.85) / 2), (h - 0.2) / 2, p / 2); });
    boite(3.5, 0.13, 0.62, g, '#e0e0e0', 0, 1.5, 0.31); boite(3.1, 0.12, 0.54, g, '#bbb', 0, 1.62, 0.27); boite(1.7, 0.35, 0.4, g, '#bbb', 0, 1.26, 0.2);
    boite(1.7, 1.08, 0.02, g, '#777', 0, 0.54, 0.02); boite(2.6, 0.07, 1, g, '#aaa', 0, 0.03, 0.5);
    lignes(suite(9, i => { const a = Math.PI * (i + 0.5) / 9; return [v3(Math.cos(a) * 0.05, 1.12, 0.41), v3(Math.cos(a) * 0.6, 1.12 + Math.sin(a) * 0.28, 0.41)]; }), g, '#aaa');
    // Miroir soleil
    const m = place(new THREE.Group(), g, 0, 3, 0.1);
    lignes([cercle(0.62, 60), cercle(0.68, 60), ...suite(48, i => { const a = i * Math.PI / 24, r = [1.15, 0.86, 1, 0.86][i % 4]; return [v3(Math.cos(a) * 0.72, Math.sin(a) * 0.72, 0), v3(Math.cos(a) * r, Math.sin(a) * r, 0)]; }), [v3(-0.35, 0.05, 0), v3(0.05, 0.42, 0)], [v3(-0.25, -0.15, 0), v3(0.3, 0.38, 0)]], m, '#d0d0d0');
    // Pendule et vases sur le manteau
    angles(new THREE.CylinderGeometry(0.17, 0.17, 0.1, 24), g, '#ddd', 0, 1.87, 0.3).rotation.x = Math.PI / 2;
    lignes([[v3(0, 1.87, 0.36), v3(0, 1.99, 0.36)], [v3(0, 1.87, 0.36), v3(0.08, 1.87, 0.36)]], g, '#ddd');
    for (const x of [-1.2, 1.2]) forme([[x, 1.68, 0.3, 0.07], [x, 1.85, 0.3, 0.13], [x, 2.05, 0.3, 0.06], [x, 2.15, 0.3, 0.1]], g, '#bbb').grille([0.3, 0.5], []);
  });
  for (const s of [-1, 1]) mur(g => {
    g.position.x = s * LX; g.rotation.y = -s * Math.PI / 2; panneau(g, 12.5);
    for (const x of [-4.6, -1.5, 1.6, 4.7]) pilastre(g, x);
    for (const x of [-3.05, 0.05, 3.15]) {
      lignes([carre(x - 0.95, 0.6, x + 0.95, 4.2, 0.03), carre(x - 0.85, 0.7, x + 0.85, 4.1, 0.03), ...[0.35, 0.55, 0.75].map(r => suite(17, i => v3(x + Math.cos(i * Math.PI / 16) * r, 1.3 + Math.sin(i * Math.PI / 16) * r * 2.6, 0.03))), [v3(x - 0.75, 1.3, 0.03), v3(x + 0.75, 1.3, 0.03)], ...suite(5, i => { const a = Math.PI * (i + 1) / 6; return [v3(x, 1.3, 0.03), v3(x + Math.cos(a) * 0.75, 1.3 + Math.sin(a) * 1.95, 0.03)]; })], g, '#505050');
    }
  });
  mur(g => { g.position.z = AV; g.rotation.y = Math.PI; for (const x of [-4.4, -2.3, 2.3, 4.4]) pilastre(g, x);
    for (const s of [-1, 1]) lignes([0, 0.35, HT - 0.7, HT - 0.35].map(y => [v3(s * 1.55, y, 0), v3(s * LX, y, 0)]), g, '#5c5c5c'); });
}
// Feu de cheminée
const feu = anime(salon, '#fff', t => suite(9, i => suite(9, k => {
  const h = k / 8, x = (i - 4) * 0.13, haut = 0.45 + 0.2 * Math.sin(i * 2.3) + 0.12 * Math.sin(t * 9 + i * 1.7);
  return v3(x + Math.sin(h * 5 + t * 7 + i) * 0.05 * h + 0.09 * Math.sin(Math.PI * h) * (i % 2 ? 1 : -1), 0.14 + h * haut, AR + 0.25);
})));
for (const [x, r] of [[-0.12, 0.12], [0.14, -0.1]]) { const b = angles(new THREE.CylinderGeometry(0.07, 0.07, 0.95, 10), salon, '#999', x, 0.14, AR + 0.3); b.rotation.set(r, 0, Math.PI / 2 + r); }

// ---------- Porte : deux battants, panneaux géométriques ----------
const porte = new THREE.Group(), battants = [];
place(porte, salon, 0, 0, AV); porte.rotation.y = Math.PI;
{
  const L = 1.05, H = 3.5;
  for (const s of [-1, 1]) { boite(0.22, H + 0.2, 0.3, porte, '#ddd', s * (L + 0.11), (H + 0.2) / 2, 0); boite(0.16, H, 0.22, porte, '#999', s * (L + 0.3), H / 2, 0); }
  [[1.5, 0.2], [1.25, 0.16], [0.95, 0.14], [0.6, 0.12]].reduce((y, [l, h]) => { boite(l * 2, h, 0.3, porte, '#ccc', 0, y + h / 2, 0); return y + h; }, H);
  for (const s of [-1, 1]) {
    const b = place(new THREE.Group(), porte, s * L, 0, 0);
    boite(L, H, 0.09, b, '#fff', -s * L / 2, H / 2, 0);
    const X = u => -s * (L - u * L); // u : 0 au centre de la porte, 1 à la charnière
    const l = [];
    for (const z of [0.05, -0.05]) {
      for (const e of [0.09, 0.13]) l.push(carre(X(e), e, X(1 - e), H - e, z));
      // Demi-soleil centré sur la jonction des battants
      for (const r of [0.3, 0.5, 0.82]) l.push(suite(17, i => { const a = Math.PI * (i / 16 - 0.5); return v3(X(0.13 + Math.cos(a) * r * 0.86), 2.3 + Math.sin(a) * r, z); }));
      for (let i = 0; i <= 8; i++) { const a = Math.PI * (i / 8 - 0.5); l.push([v3(X(0.13 + Math.cos(a) * 0.43), 2.3 + Math.sin(a) * 0.5, z), v3(X(0.13 + Math.cos(a) * 0.7), 2.3 + Math.sin(a) * 0.82, z)]); }
      // Chevrons du bas
      for (let i = 0; i < 5; i++) l.push([v3(X(0.13), 0.2 + i * 0.17, z), v3(X(0.5), 0.45 + i * 0.17, z), v3(X(0.87), 0.2 + i * 0.17, z)]);
    }
    lignes(l, b, '#b5b5b5');
    // Veines du bois
    lignes(suite(9, i => suite(14, k => v3(X(0.17 + i * 0.08 + 0.012 * Math.sin(k * 0.8 + i * 2)), 3.33 - k * 0.012 - (k * 0.005), 0.052))), b, '#444');
    lignes(suite(8, i => suite(10, k => v3(X(0.18 + i * 0.09 + 0.01 * Math.sin(k + i * 1.7)), 1.18 + k * 0.03, 0.052))), b, '#4a4a4a');
    // Poignée en éventail
    lignes([suite(9, i => v3(X(0.1 + 0.17 * Math.sin(i * Math.PI / 8)), 1.12 + 0.2 * -Math.cos(i * Math.PI / 8), 0.1)), ...suite(5, i => [v3(X(0.08), 1.12, 0.1), v3(X(0.1 + 0.17 * Math.sin((i + 1) * Math.PI / 6)), 1.12 - 0.2 * Math.cos((i + 1) * Math.PI / 6), 0.1)])], b, '#fff');
    battants.push([b, s]);
  }
}
// Couloir derrière la porte : rayons de lumière
const halo = lignes(suite(48, i => { const a = i * Math.PI / 24 + 0.05, x = Math.cos(a), y = Math.sin(a), r = Math.min(1.7 / Math.abs(x), (y > 0 ? 3.2 : 1.75) / Math.abs(y)); return [v3(x * 0.55, 1.75 + y * 0.55, AV + 3), v3(x * r, 1.75 + y * r, AV + 3)]; }), scene, '#5a5a5a');
halo.material = new THREE.LineBasicMaterial();
// Filet de lumière qui s'élargit au sol, et pénombre du couloir qui se dissipe
const rai = anime(salon, '#8c8c8c', (o = 0.5) => suite(15, i => { const x = (i / 7 - 1) * o; return [v3(x, 0.012, AV - 0.1), v3(x * 2.4, 0.012, AV - 5)]; }));
const fente = anime(salon, '#fff', (o = 0) => [-1, 1].map(k => [v3(k * o, 0, AV + 0.02), v3(k * o, 3.5, AV + 0.02)]));
const penombre = place(new THREE.Mesh(new THREE.PlaneGeometry(2.1, 3.5), new THREE.MeshBasicMaterial({ color: '#000', transparent: true, side: THREE.DoubleSide, depthWrite: false })), salon, 0, 1.75, AV + 0.12);

// ---------- Mobilier ----------
// Bouteille dans son seau
const seau = place(new THREE.Group(), salon, 1.95, 0, -0.75);
forme([[0, 0, 0, 0.18], [0, 0.05, 0, 0.05], [0, 0.5, 0, 0.04], [0, 0.55, 0, 0.13], [0, 0.8, 0, 0.17]], seau, '#bbb').grille([0.9], []);
forme([[0.03, 0.7, 0, 0.055], [0.08, 0.9, 0, 0.055], [0.1, 1.0, 0, 0.025], [0.13, 1.12, 0, 0.022]], seau, '#eee').grille([0.85], []);

// Canapés à gradins arrondis
const canape = (x, z, rot, l) => {
  const g = place(new THREE.Group(), salon, x, 0, z); g.rotation.y = rot;
  const arrondi = (w, h, p, r, c, y, zz) => { const f = new THREE.Shape(); f.moveTo(-w / 2, 0); f.lineTo(-w / 2, h - r); f.quadraticCurveTo(-w / 2, h, -w / 2 + r, h); f.lineTo(w / 2 - r, h); f.quadraticCurveTo(w / 2, h, w / 2, h - r); f.lineTo(w / 2, 0); f.closePath(); return angles(new THREE.ExtrudeGeometry(f, { depth: p, bevelEnabled: false, curveSegments: 8 }), g, c, 0, y, zz, '#000', 25); };
  arrondi(l + 0.1, 1.05, 0.16, 0.35, '#c8c8c8', 0.08, -0.48); arrondi(l - 0.25, 0.92, 0.08, 0.3, '#888', 0.1, -0.32);
  boite(l - 0.3, 0.3, 0.8, g, '#aaa', 0, 0.27, 0.08);
  lignes(suite(Math.round(l / 0.16) - 2, i => [v3(-l / 2 + 0.24 + i * 0.16, 0.45, -0.235), v3(-l / 2 + 0.24 + i * 0.16, 0.92, -0.235)]), g, '#4a4a4a');
  for (const s of [-1, 1]) {
    angles(new THREE.CylinderGeometry(0.15, 0.15, 0.62, 24), g, '#c8c8c8', s * (l / 2 - 0.02), 0.37, 0.3);
    boite(0.3, 0.62, 0.7, g, '#999', s * (l / 2 - 0.02), 0.37, -0.05);
  }
  return g;
};
canape(0, -1.75, 0, 2.0);
canape(3.7, -3.4, -0.7, 2.2); canape(-3.7, -3.4, 0.7, 2.2);

const main = (g, p, d, gris = '#fff', e = 1) => { // paume et doigts légèrement pliés
  const m = place(new THREE.Group(), g, p.x, p.y, p.z);
  m.quaternion.setFromUnitVectors(v3(0, 1, 0), d.clone().normalize());
  m.scale.setScalar(e);
  forme([[0, -0.01, 0, 0.02, 0.016], [0, 0.03, 0, 0.032, 0.015], [0, 0.065, 0, 0.03, 0.013]], m, gris, { n: 12, sub: 4 });
  for (let i = 0; i < 4; i++) forme([[-0.023 + i * 0.015, 0.06, 0, 0.0075], [-0.024 + i * 0.016, 0.09, 0.006, 0.007], [-0.022 + i * 0.015, 0.115 - Math.abs(i - 1.5) * 0.006, 0.022, 0.005]], m, gris, { n: 8, sub: 3, recul: 0.002 });
  forme([[0.028, 0.02, 0.004, 0.009], [0.042, 0.045, 0.014, 0.008], [0.036, 0.065, 0.026, 0.006]], m, gris, { n: 8, sub: 3, recul: 0.002 });
  return m;
};
// Talon aiguille et semelle rouge, seule touche de couleur hors Pozzo ; cheville en (x, 0.1, z)
const CUIR = '#0d0d0d', SEMELLE = '#e0102f';
// Surface tendue entre deux paramètres u et v, de 0 à 1
const toile3 = (f, nu, nv, envers) => {
  const pos = [], idx = [];
  for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) pos.push(...f(i / nu, j / nv));
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = i * (nv + 1) + j, b = a + nv + 1; idx.push(...(envers ? [a, a + 1, b, a + 1, b + 1, b] : [a, b, a + 1, a + 1, b, b + 1])); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
};
// ---------- Botte haute, d'une seule pièce de la pointe au genou ----------
// Cuir lisse : noir profond, reflets de studio étirés le long de la jambe, liseré clair sur les bords
const CUIR_LISSE = new THREE.ShaderMaterial({
  side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: 1.5, polygonOffsetUnits: 2,
  vertexShader: `varying vec3 n, v; void main() { vec4 p = modelViewMatrix * vec4(position, 1.); n = normalMatrix * normal; v = -p.xyz; gl_Position = projectionMatrix * p; }`,
  fragmentShader: `varying vec3 n, v; void main() {
    vec3 N = normalize(n), V = normalize(v); if (dot(N, V) < 0.) N = -N;
    vec3 R = reflect(-V, N); float f = 1. - max(0., dot(N, V));
    float cle = smoothstep(.17, .03, abs(R.x + .5)) * smoothstep(-.75, .1, R.y + .35 * R.z);
    float contre = smoothstep(.1, .01, abs(R.x - .72)) * smoothstep(-.7, .2, R.y + .2);
    float dessus = pow(max(0., dot(N, normalize(vec3(-.2, .9, .45)))), 5.);
    float g = .006 + .62 * cle * cle + .2 * contre + .1 * dessus + .1 * pow(f, 3.);
    gl_FragColor = vec4(vec3(g), 1.);
    #include <colorspace_fragment>
  }`
});
const bottine = (parent, tige) => { // tige : sections du mollet, de la cheville au genou, [avant, arrière, demi-largeur]
  const P = (y, z) => v3(0, y, z), pied = [[[0.0125, 0.207], [0.008, 0.207], 0.0015], [[0.0235, 0.187], [0.0052, 0.187], 0.0115], [[0.036, 0.158], [0.004, 0.152], 0.0205], [[0.0505, 0.13], [0.004, 0.118], 0.0268], [[0.069, 0.102], [0.0075, 0.088], 0.0275], [[0.0895, 0.074], [0.026, 0.055], 0.0238], [[0.11, 0.05], [0.052, 0.022], 0.0208], [[0.13, 0.03], [0.076, -0.01], 0.0204], [[0.149, 0.0165], [0.0885, -0.037], 0.0208], [[0.167, 0.0085], [0.098, -0.0595], 0.0212], [[0.184, 0.0035], [0.126, -0.066], 0.0216]];
  const S = [...pied.map(([a, b, w]) => [P(...a), P(...b), w]), ...tige], c3 = l => new THREE.CatmullRomCurve3(l, false, 'centripetal'), cl = S.map(([a, b]) => a.clone().add(b).multiplyScalar(0.5));
  // Même paramètre pour les trois courbes : une section par nœud
  const [A, B, W] = [S.map(s => s[0]), S.map(s => s[1]), S.map(s => v3(s[2], 0, 0))].map(l => { const k = new THREE.CatmullRomCurve3(l); return u => k.getPoint(u); }), nP = pied.length / (S.length - 1);
  const X = u => { const d = c3(cl).getTangent(u), h = A(u).sub(B(u)).normalize(); return v3(1, 0, 0).addScaledVector(h, -h.x).normalize(); };
  const sur = (u, a, k = 1) => {
    const f = A(u), b = B(u), c = f.clone().add(b).multiplyScalar(0.5), h = f.clone().sub(b).multiplyScalar(0.5), q = Math.exp(-(((u - nP * 0.98) / 0.075) ** 2)); // plis souples autour de la cheville
    const pli = 1 + q * (0.03 * Math.sin(u * 105 + 2.2 * Math.cos(a) + 1.3 * Math.sin(a * 2)) + 0.018 * Math.sin(u * 64 - 3 * Math.cos(a + 0.6))) * (0.55 + 0.45 * Math.cos(a * 2 + 0.4));
    return c.addScaledVector(h, Math.cos(a) * k * pli).addScaledVector(X(u), Math.sin(a) * W(u).x * k * pli);
  };
  const nu = 190, na = 56, g = rond(toile3((u, v) => sur(u, v * Math.PI * 2), nu, na), parent, '#fff', 0, 0, 0, '#000', 0.003); g.material = CUIR_LISSE;
  const long = (a, u0, u1, k = 1.012, n = 120) => suite(n + 1, i => { const u = mix(u0, u1, i / n); return sur(u, typeof a === 'function' ? a(u) : a, k); }), tour = (u, k = 1.012) => suite(61, i => sur(u, i / 60 * Math.PI * 2, k));
  // Bord du haut, coutures, piqûres de l'empeigne
  lignes([tour(1, 1.02), tour(0.985, 1.02)], parent, '#fff'); lignes([tour(0.955), long(Math.PI, nP * 0.9, 0.985)], parent, '#6a6a6a');
  for (const s of [-1, 1]) { const vamp = u => s * mix(0.25, 1.75, borne(u, [0.24, nP * 0.86])); const l = long(vamp, 0.24, nP * 0.86, 1.014, 90); lignes(suite(30, i => [l[i * 3], l[i * 3 + 2]]), parent, '#8a8a8a'); }
  // Fermeture éclair, côté intérieur : deux rubans, dents et tirette
  const zip = -1.75; lignes([long(zip - 0.09, nP * 0.93, 0.95), long(zip + 0.09, nP * 0.93, 0.95)], parent, '#8a8a8a'); lignes(suite(90, i => { const u = mix(nP * 0.94, 0.945, i / 89); return [sur(u, zip - 0.045, 1.014), sur(u, zip + 0.045, 1.014)]; }), parent, '#bdbdbd');
  // Semelle rouge, cambrée
  const uT = 0.0, uF = 8.1 / (S.length - 1);
  parent.add(new THREE.Mesh(toile3((u, v) => { const q = mix(uT, uF, u), w = v * 2 - 1, b = B(q); return v3(W(q).x * w * 0.97, b.y - 0.0012 - 0.0035 * (1 - w ** 4), b.z); }, 60, 10), new THREE.MeshBasicMaterial({ color: SEMELLE, side: THREE.DoubleSide })));
  // Talon aiguille : cuir, face avant rouge
  const T3 = [[-0.0475, 0.0165, 0.0135, 0.094], [-0.0515, 0.0128, 0.0112, 0.08], [-0.0555, 0.0076, 0.007, 0.06], [-0.0585, 0.0046, 0.0043, 0.035], [-0.0592, 0.0034, 0.0032, 0.012], [-0.059, 0.0037, 0.0035, 0]], ct = c3(T3.map(([z, l, p]) => v3(z, l, p))), cy = c3(T3.map(q => v3(q[3], 0, 0)));
  const tal = (u, a, k = 1) => { const q = ct.getPoint(u); return v3(Math.sin(a) * q.y * k, cy.getPoint(u).x, q.x + Math.cos(a) * q.z * k); };
  rond(toile3((u, v) => tal(u, v * Math.PI * 2), 40, 28), parent, '#fff', 0, 0, 0, '#000', 0.002).material = CUIR_LISSE;
  parent.add(new THREE.Mesh(toile3((u, v) => tal(0.2 + u * 0.79, (v * 2 - 1) * 1.05, 1.08), 30, 8), new THREE.MeshBasicMaterial({ color: SEMELLE, side: THREE.DoubleSide })));
};

// Nylon : voile gris, plus clair de face et plus dense sur les bords, maille fine visible de près, reflet satiné
const NYLON = new THREE.ShaderMaterial({
  side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: 1.5, polygonOffsetUnits: 2,
  vertexShader: `varying vec3 n, v, q; void main() { vec4 p = modelViewMatrix * vec4(position, 1.); n = normalMatrix * normal; v = -p.xyz; q = position; gl_Position = projectionMatrix * p; }`,
  fragmentShader: `varying vec3 n, v, q; void main() {
    vec3 N = normalize(n), V = normalize(v); if (dot(N, V) < 0.) N = -N;
    float f = dot(N, V), g = mix(.012, .082, pow(f, 1.5));
    // Maille en losanges, effacée quand elle devient plus fine que l'image
    vec2 m = vec2(q.y * 480. + (q.x + q.z) * 420., q.y * 480. - (q.x + q.z) * 420.);
    vec2 e = fwidth(m); float net = 1. - smoothstep(.3, .8, max(e.x, e.y));
    vec2 l = pow(abs(sin(m)), vec2(6.)); g *= 1. - .5 * net * max(l.x, l.y);
    // Satin : reflet étroit et halo doux
    float h = max(0., dot(N, normalize(normalize(vec3(-.75, .25, .7)) + V)));
    g += .2 * pow(h, 50.) + .06 * pow(h, 8.);
    gl_FragColor = vec4(vec3(g * .98, g, g * 1.03), 1.);
    #include <colorspace_fragment>
  }`
});
// Bas : la matière, et la couture fine à l'arrière (av : angle de l'avant)
const satin = (m, av, u0, u1) => { m.material = NYLON; if (u1 > u0) m.traits([suite(50, l => [mix(u0, u1, l / 49), av + Math.PI])], '#050505'); return m; };

// ---------- M : tailleur, jambes croisées, bottes en cuir à semelle rouge ----------
finesse = 0.3;
const M = place(new THREE.Group(), salon, 0.08, 0.02, -1.62); M.rotation.y = 0.14;
const cou = new THREE.Group(), buste3 = place(new THREE.Group(), M, 0, 0, 0);
let piedLibre;
{
  // Jambe d'appui, puis jambe croisée par-dessus : cuisse, genou fin, mollet galbé
  const jambe = (hanche, genou, cheville) => {
    const H = v3(...hanche), K = v3(...genou), A = v3(...cheville), d = A.clone().sub(K), n = d.clone().normalize(), dos = H.clone().sub(K); dos.addScaledVector(n, -dos.dot(n)).normalize();
    const cuisse = [[0, 0.088], [0.35, 0.08], [0.68, 0.064], [0.9, 0.052]].map(([k, l]) => [...H.clone().lerp(K, k), l]);
    const bas = [[0.03, 0.002, 0.0455], [0.12, 0.004, 0.04], [0.24, 0.006, 0.03], [0.36, 0.006, 0.02], [0.45, 0.006, 0.008]].map(([k, e, l]) => [...K.clone().addScaledVector(d, k).addScaledVector(dos, e), l]);
    const m = forme([...cuisse, ...bas], M, '#fff', { n: 24, sub: 7 }); m.material = NYLON; return m;
  };
  jambe([0.085, 0.545, 0.02], [0.075, 0.5, 0.49], [0.02, 0.13, 0.57]);
  jambe([-0.085, 0.575, 0.02], [0.02, 0.64, 0.53], [0.135, 0.27, 0.625]);
  // Bottes en cuir : la tige suit le mollet ; la botte libre pivote autour du genou
  const chausse = (parent, genou, cheville, hanche, rot) => {
    const K = v3(...genou), A = v3(...cheville), d = A.clone().sub(K), n = d.clone().normalize(), dos = v3(...hanche).sub(K); dos.addScaledVector(n, -dos.dot(n)).normalize();
    const pied = place(new THREE.Group(), parent), q = new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)), inv = q.clone().invert(), o = A.clone().sub(v3(0, 0.13, -0.02).applyQuaternion(q));
    pied.quaternion.copy(q); pied.position.copy(o).sub(parent.position);
const mollet = [[0.72, 0.004, 0.032, 0.0275], [0.6, 0.009, 0.0415, 0.036], [0.46, 0.013, 0.0505, 0.0455], [0.32, 0.0135, 0.0545, 0.05], [0.18, 0.009, 0.0525, 0.0495], [0.07, 0.003, 0.0505, 0.0485]];
    bottine(pied, mollet.map(([k, e, l, w], i) => [-1, 1].map(s => K.clone().addScaledVector(d, k + (i === 5 ? 0.022 * s : 0)).addScaledVector(dos, e + s * l).sub(o).applyQuaternion(inv)).concat(w)));
  };
  chausse(place(new THREE.Group(), M), [0.075, 0.5, 0.49], [0.02, 0.13, 0.57], [0.085, 0.545, 0.02], [0, 0.1, 0]);
  piedLibre = place(new THREE.Group(), M, 0.02, 0.64, 0.53); chausse(piedLibre, [0.02, 0.64, 0.53], [0.135, 0.27, 0.625], [-0.085, 0.575, 0.02], [0.16, 0.2, 0.26]);
  // Jupe courte, ajustée, tendue sur les cuisses croisées
  const jupe = forme([[0.036, 0.558, 0.37, 0.126, 0.138], [0.026, 0.556, 0.24, 0.165, 0.155], [0, 0.56, 0.08, 0.2, 0.165], [0, 0.6, -0.05, 0.19, 0.15], [0, 0.68, -0.07, 0.14, 0.11]], M, '#fff', { n: 40, sub: 9 });
  jupe.traits([suite(41, k => [0.05, k / 40 * Math.PI * 2])], '#a8a8a8').traits([[[0.02, 0.5], [0.3, 0.42], [0.6, 0.2]], [[0.02, -0.2], [0.25, -0.35], [0.55, -0.4]], [[0.1, 1.0], [0.35, 0.8], [0.62, 0.6]], [[0.08, -0.9], [0.3, -0.85], [0.5, -0.75]]], '#555');
  // Veste cintrée : basque, revers crantés, bouton, pochette
  const b = forme([[0, 0.61, -0.045, 0.19, 0.142], [0, 0.69, -0.045, 0.152, 0.116], [0, 0.78, -0.045, 0.118, 0.092], [0, 0.93, -0.03, 0.152, 0.114], [0, 1.06, -0.04, 0.17, 0.09], [0, 1.15, -0.045, 0.11, 0.06], [0, 1.2, -0.035, 0.045, 0.045], [0, 1.32, -0.01, 0.042, 0.045]], buste3, '#fff', { n: 40, sub: 9 });
  b.traits([[[0.72, -0.55], [0.55, -0.32], [0.33, 0.02]], [[0.72, 0.55], [0.55, 0.32], [0.33, 0.02]], [[0.72, -0.55], [0.64, -0.85], [0.6, -0.66], [0.57, -0.74], [0.33, 0.02]], [[0.72, 0.55], [0.64, 0.85], [0.6, 0.66], [0.57, 0.74], [0.33, 0.02]], [[0.33, 0.02], [0.18, 0.04], [0, 0.22]], suite(41, k => [0.012, k / 40 * Math.PI * 2])], '#fff');
  b.traits([[[0.5, 0.95], [0.3, 0.7], [0.05, 0.8]], [[0.5, -0.95], [0.3, -0.7], [0.05, -0.8]], [[0.14, 0.75], [0.12, 1.25]], [[0.14, -0.75], [0.12, -1.25]], [[0.5, 0.62], [0.505, 0.92]]], '#777');
  rond(new THREE.SphereGeometry(0.008, 12, 8), buste3, '#fff', ...b.sur(0.31, 0.03, 1.03), '#000', 0.001);
  // Chaîne fine et pendentif
  lignes([suite(24, i => b.sur(0.75 - 0.13 * Math.sin(i / 23 * Math.PI), -1.3 + i / 23 * 2.6, 1.04))], buste3, '#ccc');
  rond(new THREE.SphereGeometry(0.006, 10, 8), buste3, '#fff', ...b.sur(0.62, 0, 1.06), '#ddd', 0.001);
  // Bras : l'un étendu sur le dossier du canapé, l'autre posé sur le genou
  for (const [s, c, p, d] of [[1, [0.4, 1.03, -0.16], [0.6, 1.155, -0.4], [0.9, -0.12, 0.05]], [-1, [-0.29, 0.83, 0.07], [-0.1, 0.745, 0.33], [0.55, -0.22, 0.8]]]) {
    const C = v3(...c), P = v3(...p), ep = v3(s * 0.168, 1.08, -0.04);
    const a = forme([[ep.x * 0.7, ep.y + 0.036, ep.z, 0.03], [...ep, 0.054], [...ep.clone().lerp(C, 0.5), 0.046], [...C, 0.04], [...C.clone().lerp(P, 0.5), 0.036], [...P, 0.027]], buste3, '#fff', { n: 20 });
    a.traits([suite(17, k => [0.95, k / 16 * Math.PI * 2])], '#ccc').traits([[[0.52, 0.6], [0.58, 1.2]], [[0.56, 0.5], [0.63, 1.1]]], '#666');
    const m = main(buste3, P, v3(...d), '#fff', 1.05);
    for (let i = 0; i < 4; i++) { const o = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 8).scale(0.0042, 0.0085, 0.003), new THREE.MeshBasicMaterial({ color: SEMELLE })); place(o, m, -0.022 + i * 0.015, 0.113 - Math.abs(i - 1.5) * 0.006, s > 0 ? 0.0255 : 0.0255); }
  }
  place(cou, buste3, 0, 1.375, 0.015); cou.scale.setScalar(1.14);
}
const femmeM = { g: M, cou, rot: 0.14 };
// Guéridon, deux coupes : elle attend quelqu'un
{
  const g = place(new THREE.Group(), salon, 1.42, 0, -0.95);
  angles(new THREE.CylinderGeometry(0.3, 0.3, 0.035, 48), g, '#e0e0e0', 0, 0.6, 0); angles(new THREE.CylinderGeometry(0.035, 0.05, 0.56, 10), g, '#888', 0, 0.3, 0); angles(new THREE.CylinderGeometry(0.17, 0.2, 0.04, 32), g, '#999', 0, 0.02, 0);
  lignes([cercle(0.25, 48).map(p => v3(p.x, 0.619, p.y))], g, '#666');
  for (const [x, z] of [[-0.1, 0.08], [0.11, -0.04]]) forme([[x, 0.62, z, 0.035], [x, 0.628, z, 0.006], [x, 0.71, z, 0.005], [x, 0.73, z, 0.04], [x, 0.76, z, 0.055]], g, '#ccc', { n: 20, recul: 0.004 }).traits([suite(21, j => [0.93, j / 20 * Math.PI * 2]), suite(21, j => [0.82, j / 20 * Math.PI * 2])], '#fff');
}
// ---------- Son visage, en grand ----------
finesse = 0.4;
const lisse = (pts, n = 40) => new THREE.CatmullRomCurve3(pts.map(([x, y]) => v3(x, y, 0))).getPoints(n);
const surface = (pts, parent, teinte, z) => { const m = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape(pts.map(q => new THREE.Vector2(q.x, q.y)))), new THREE.MeshBasicMaterial({ color: teinte, side: THREE.DoubleSide })); m.position.z = z; parent.add(m); return m; };
const lp = (pts, x) => { let i = 1; while (i < pts.length - 1 && x > pts[i][0]) i++; const [a, b] = [pts[i - 1], pts[i]]; return mix(a[1], b[1], Math.min(1, Math.max(0, (x - a[0]) / (b[0] - a[0])))); };
// o : tête posée dans le salon ; ses traits les plus fins s'effacent quand elle est petite à l'image
const atelier = (g, o) => {
  const etage = n => { if (!o) return g; const e = place(new THREE.Group(), g); o[n].push(e); return e; }, moyen = etage('moyens'), fin = etage('fins');
  const F = ([x, y]) => [(x - 560) / 330, (360 - y) / 330], L = (pts, n = 40) => lisse(pts.map(F), n), aplat = (pts, c, z, n = 60) => surface(L(pts, n), g, c, z), trace = (listes, c, z, ou = g) => { const l = lignes(listes, ou, c); l.position.z = z; return l; };
  let couche = 0.012;
  const boucle3 = (pts, large, brins = 9, c = 0, debut = 0.07) => // debut : 0 pour une mèche effilée aux deux bouts
    {
    const axe = new THREE.CatmullRomCurve3(pts.map(q => { const [x, y] = F(q); return v3(x, y, 0); }), false, 'centripetal'), n = 70, w = large / 330;
    const cadre = suite(n + 1, k => { const u = k / n, d = axe.getTangent(u); return { o: axe.getPoint(u), t: v3(-d.y, d.x, 0), l: w * Math.sin(Math.PI * Math.min(1, debut + u * (1.01 - debut))) ** 0.8 }; });
    const bord = e => cadre.map(({ o, t, l }, k) => o.clone().addScaledVector(t, l * (e + 0.12 * Math.sin(k * 0.13 + e * 5) * (1 - e * e))));
    surface([...bord(-1), ...bord(1).reverse()], g, '#121212', couche);
    const brin = suite(brins, i => bord(-1 + 2 * (i + 0.5) / brins)), clair = i => i % 3 === c % 3;
    trace(brin.filter((_, i) => !clair(i)), '#5a5a5a', couche + 0.0006, fin); trace(brin.filter((_, i) => clair(i)), '#a8a8a8', couche + 0.0006, moyen);
    trace([bord(-1), bord(1)], '#9a9a9a', couche + 0.0008);
    couche += 0.0016;
  };
  // Yeux : contour, iris rayonné, reflet, cils, paupière
  const oeilP = (coin, haut, bas, ex, [cx, cy, rx, ry], cils, pli) => {
    const h = new THREE.CatmullRomCurve3(haut.map(([x, y]) => v3(x, y, 0))).getPoints(50).map(q => [q.x, q.y]), b = new THREE.CatmullRomCurve3(bas.map(([x, y]) => v3(x, y, 0))).getPoints(50).map(q => [q.x, q.y]);
    const serre = (x, y) => [x, Math.max(lp(h, x), Math.min(lp(b, x), y))], P = q => { const [x, y] = F(q); return v3(x, y, 0); };
    surface([...h, ...b.slice().reverse()].map(P), g, '#1c1c1c', 0.005);
    surface(suite(40, i => P(serre(cx + Math.cos(i * Math.PI / 20) * rx, cy + Math.sin(i * Math.PI / 20) * ry))), g, '#4a4a4a', 0.006);
    trace(suite(44, i => { const a = i * Math.PI / 22; return [0.5, i % 2 ? 0.95 : 0.8].map(k => P(serre(cx + Math.cos(a) * rx * k, cy + Math.sin(a) * ry * k))); }), '#a9a9a9', 0.007, fin);
    trace([suite(41, i => P(serre(cx + Math.cos(i * Math.PI / 20) * rx, cy + Math.sin(i * Math.PI / 20) * ry)))], '#fff', 0.0075);
    surface(suite(24, i => P([cx + Math.cos(i * Math.PI / 12) * rx * 0.5, Math.max(lp(h, cx) + 1, cy + Math.sin(i * Math.PI / 12) * ry * 0.5)])), g, '#000', 0.008);
    for (const [dx, dy, q] of [[0.38, -0.2, 3], [-0.4, 0.45, 1.4]]) surface(suite(16, i => P([cx + dx * rx + Math.cos(i * Math.PI / 8) * q, cy + dy * ry + Math.sin(i * Math.PI / 8) * q])), g, '#fff', 0.009);
    // Trait de paupière : plein au milieu, effilé vers les coins
    surface([...h.map(P), ...h.map(([x, y], i) => P([x + ex * 5 * (coin ? 1 - i / 50 : i / 50), y - 5.2 * Math.sin(Math.PI * Math.min(1, 0.12 + i / 58)) - 1])).reverse()], g, '#fff', 0.01);
    trace([b.map(P)], '#a8a8a8', 0.008); trace([L(pli, 24)], '#8a8a8a', 0.006);
    trace(suite(cils, i => { const u = i / (cils - 1), q = h[Math.round(u * 50)], d = coin ? 1 - u : u, l = 7 + 11 * d; return L([[q[0], q[1] - 3], [q[0] + ex * l * 0.35 * d, q[1] - 3 - l * 0.55], [q[0] + ex * l * (0.25 + 0.75 * d), q[1] - 3 - l * 0.95]], 6); }), '#f0f0f0', 0.0105, moyen);
    trace(suite(cils - 5, i => { const u = (i + 2) / cils, q = b[Math.round(u * 50)], d = coin ? 1 - u : u; return L([[q[0], q[1] + 1], [q[0] + ex * 2.5 * d, q[1] + 4], [q[0] + ex * 5 * d, q[1] + 6]], 4); }), '#8f8f8f', 0.0105, fin);
  };
  // Paupière baissée, cils vers le bas
  const oeilFerme = (bas, ex) => {
    const b = new THREE.CatmullRomCurve3(bas.map(([x, y]) => v3(x, y, 0))).getPoints(40), P = (x, y) => v3(...F([x, y]), 0);
    surface([...b.map(q => P(q.x, q.y + 2)), ...b.map((q, i) => P(q.x, q.y + 1 - 5 * Math.sin(Math.PI * i / 40))).reverse()], g, '#fff', 0.008);
    trace(suite(15, i => { const q = b[3 + Math.round(i * 34 / 14)], d = Math.abs(q.x - b[ex < 0 ? 40 : 0].x) / 85; return L([[q.x, q.y + 2], [q.x + ex * 5 * d, q.y + 8], [q.x + ex * 14 * d, q.y + 12]], 5); }), '#e8e8e8', 0.009, moyen);
    trace([b.map(q => P(q.x, q.y - 22 + 0.25 * (q.y - b[20].y)))], '#8a8a8a', 0.006);
  };
  // Œil en deux états
  const regard = (args, bas, ex) => {
    const ouvert = place(new THREE.Group(), g), ferme = place(new THREE.Group(), g); ferme.visible = false;
    atelier(ouvert, o).oeilP(...args); atelier(ferme, o).oeilFerme(bas, ex); o?.yeux.push([ouvert, ferme]);
    return { ouvert, ferme };
  };
  // Lèvre du bas, qui descend quand la joueuse parle
  const levreBas = place(new THREE.Group(), g); o?.levres.push(levreBas);
  return { F, L, aplat, trace, boucle3, oeilP, oeilFerme, regard, levreBas, dessus: () => couche };
};
const miroir = pts => pts.map(([x, y]) => [900 - x, y]), deuxC = f => [f(q => q), f(miroir)];
const visageM = (g, o) => {
  const { L, F, aplat, trace, boucle3, regard, levreBas, dessus } = atelier(g, o);
  // Masse des cheveux, derrière
  atelier(o?.arriere ?? g).aplat([[486, 58], [360, 70], [262, 160], [222, 300], [216, 440], [204, 580], [186, 690], [270, 724], [370, 690], [450, 600], [540, 660], [640, 668], [726, 640], [684, 540], [674, 420], [678, 290], [646, 160], [580, 78], [486, 58]], '#0d0d0d', -0.03, 140);
  // Cou et visage : pommettes hautes, mâchoire douce
  const flanc = [[396, 500], [394, 600], [376, 660], [300, 700], [190, 730], [130, 790], [110, 880]], ovale = [[450, 116], [544, 148], [584, 230], [592, 318], [582, 402], [550, 474], [498, 528], [450, 545], [402, 528], [350, 474], [318, 402], [308, 318], [316, 230], [356, 148], [450, 116]];
  if (!o) { surface([...L(flanc, 50), ...L(miroir(flanc), 50).reverse()], g, '#000', -0.02); trace(deuxC(m => L(m(flanc), 50)), '#fff', -0.018); }
  surface(L(ovale, 120), g, '#000', 0); trace([L(ovale, 160).slice(28, 133)], '#fff', 0.004);
  if (!o) trace([...deuxC(m => L(m([[414, 560], [424, 640], [440, 700]]), 20)), L([[426, 522], [450, 527], [474, 522]], 12)], '#5a5a5a', -0.017);
  // Nez droit
  trace([L([[427, 415], [438, 425], [450, 429], [462, 425], [473, 415]], 20), ...deuxC(m => L(m([[420, 392], [411, 406], [415, 418], [429, 419]]), 14))], '#c8c8c8', 0.005);
  trace([L([[476, 290], [466, 336], [468, 384]], 16), ...deuxC(m => L(m([[444, 438], [443, 446], [440, 452]]), 6))], '#4f4f4f', 0.005);
  // Sourire : plis légers, commissures relevées, pommettes
  trace([...deuxC(m => L(m([[404, 410], [382, 424], [364, 446]]), 14)), ...deuxC(m => L(m([[365, 443], [360, 453], [364, 463]]), 8))], '#383838', 0.005);
  // Lèvres claires, sans rouge
  const b = atelier(levreBas);
  aplat([[374, 455], [408, 461], [434, 457], [450, 462], [466, 457], [492, 461], [526, 455], [490, 471], [450, 477], [410, 471], [374, 455]], '#8c8c8c', 0.006);
  b.aplat([[379, 459], [412, 473], [450, 479], [488, 473], [521, 459], [494, 487], [450, 499], [406, 487], [379, 459]], '#9c9c9c', 0.0062);
  trace([L([[368, 449], [376, 456], [412, 472], [450, 478], [488, 472], [524, 456], [532, 449]], 30)], '#1c1c1c', 0.0075);
  // Sourcils bruns, nets
  for (const m of [q => q, miroir]) aplat(m([[426, 288], [398, 275], [364, 271], [324, 291], [364, 263], [398, 264], [427, 276], [426, 288]]), '#b8b8b8', 0.006);
  // Yeux en amande, plissés par le sourire
  const h = [[334, 326], [356, 315], [381, 311], [405, 318], [422, 334]], bs = [[334, 326], [357, 336], [381, 340], [404, 339], [422, 334]], pli = [[336, 313], [357, 301], [382, 298], [406, 305], [422, 319]], f = [[334, 328], [358, 337], [381, 341], [404, 340], [423, 336]];
  const y1 = regard([true, h, bs, -1, [382, 321, 17, 18], 19, pli], f, -1), y2 = regard([false, miroir(h).reverse(), miroir(bs).reverse(), 1, [518, 321, 17, 18], 19, miroir(pli)], miroir(f).reverse(), 1);
  // Cheveux bruns aux épaules, raie décalée, longues mèches souples
  [[[[482, 62], [356, 70], [252, 164], [222, 296], [228, 410], [198, 530], [212, 630], [164, 690]], 34], [[[590, 86], [658, 166], [686, 292], [670, 416], [694, 524], [708, 606], [766, 624]], 26],
    [[[484, 66], [376, 84], [286, 174], [250, 298], [260, 416], [228, 536], [252, 640], [208, 716]], 34], [[[484, 64], [580, 80], [644, 174], [664, 296], [648, 416], [670, 526], [680, 610], [734, 650]], 29],
    [[[486, 74], [402, 102], [324, 186], [284, 294], [286, 408], [256, 526], [290, 636], [252, 726]], 32], [[[486, 72], [564, 100], [618, 188], [636, 298], [622, 412], [642, 520], [644, 606], [690, 668]], 26],
    [[[487, 80], [430, 122], [360, 192], [312, 284], [304, 390], [284, 500], [314, 610], [290, 712]], 26], [[[488, 82], [544, 128], [582, 204], [597, 292], [593, 386], [595, 476], [606, 560], [622, 626]], 16],
    [[[488, 84], [462, 128], [408, 182], [350, 236], [312, 312], [302, 410], [312, 520], [350, 612], [330, 690]], 16]
  ].forEach(([q, l], i) => boucle3(q, l, Math.max(7, Math.round(l / 1.9)), i));
  trace([[[476, 64], [390, 50], [310, 92]], [[494, 64], [590, 66], [654, 140]], [[228, 330], [204, 400], [210, 470]], [[676, 330], [696, 410], [684, 470]], [[212, 560], [184, 610], [160, 640]], [[680, 540], [730, 590], [776, 600]], [[490, 86], [446, 160], [380, 220], [336, 280]], [[300, 690], [304, 740], [286, 770]], [[640, 620], [650, 680], [684, 700]], [[360, 60], [290, 90], [246, 160]]].map(l => L(l, 26)), '#8f8f8f', dessus());
  // Boucle d'oreille
  const z = dessus() + 0.002; trace([L([[606, 412], [608, 432], [606, 446]], 8), suite(21, i => v3(...F([606 + Math.cos(i * Math.PI / 10) * 5, 454 + Math.sin(i * Math.PI / 10) * 9]), 0))], '#fff', z);
  return [y1, y2];
};
// Trois quarts : dessinée tournée vers la droite de la feuille, puis retournée à l'affichage
const visageM34 = (g, o) => {
  const { L, F, aplat, trace, boucle3, regard, levreBas, dessus } = atelier(g, o);
  atelier(o?.arriere ?? g).aplat([[600, 66], [450, 36], [330, 62], [244, 140], [206, 240], [186, 340], [190, 420], [172, 500], [186, 570], [270, 604], [380, 610], [456, 610], [480, 500], [480, 300], [600, 66]], '#0d0d0d', -0.03, 140);
  atelier(o?.arriere ?? g).aplat([[650, 380], [692, 440], [700, 510], [676, 570], [620, 596], [560, 580], [560, 480], [650, 380]], '#0d0d0d', -0.03, 60);
  const joue = [[640, 120], [686, 175], [695, 235], [690, 283], [694, 325], [688, 393], [668, 452], [638, 502], [602, 526], [558, 520], [495, 492], [436, 446], [402, 395]], nuque = [[424, 440], [428, 540], [418, 625], [372, 690]], gorge = [[574, 522], [560, 590], [556, 650], [584, 700], [640, 800]];
  surface([...L(joue, 90), ...L([[402, 395], [430, 250], [520, 140], [640, 120]], 30)], g, '#000', 0);
  if (!o) { surface([...L(nuque, 30), ...L([[372, 690], [300, 800], [640, 800]], 10), ...L(gorge, 30).reverse()], g, '#000', -0.01); trace([L(gorge, 40)], '#fff', -0.004); trace([L([[452, 500], [480, 570], [530, 655], [556, 690]], 24), L([[590, 712], [612, 716], [634, 730]], 10)], '#5a5a5a', -0.004); }
  trace([L(joue, 130).slice(14)], '#fff', 0.004);
  // Nez, plis du sourire
  trace([L([[613, 300], [621, 326], [635, 352], [640, 367], [632, 380], [614, 385]], 30), L([[586, 351], [574, 362], [575, 376], [587, 382]], 16), L([[590, 380], [600, 375], [611, 381]], 10)], '#d0d0d0', 0.005);
  trace([L([[604, 250], [609, 275], [613, 300]], 12), L([[606, 394], [604, 405], [606, 414]], 8), L([[617, 394], [618, 404], [618, 413]], 8), L([[566, 380], [534, 394], [512, 414]], 14), L([[506, 414], [500, 425], [506, 437]], 8)], '#444', 0.005);
  // Lèvres closes, coin relevé
  aplat([[518, 428], [556, 433], [586, 426], [602, 430], [618, 426], [633, 431], [645, 431], [624, 443], [603, 445], [568, 442], [518, 428]], '#8c8c8c', 0.006);
  const b = atelier(levreBas); b.aplat([[522, 431], [566, 444], [603, 447], [625, 445], [642, 434], [630, 456], [606, 466], [568, 459], [522, 431]], '#9c9c9c', 0.0062);
  trace([L([[511, 423], [520, 429], [567, 443], [603, 446], [625, 444], [644, 432], [649, 427]], 30)], '#1c1c1c', 0.0075); trace([L([[582, 479], [604, 484], [626, 478]], 12)], '#5a5a5a', 0.007);
  // Regard vers nous, plissé par le sourire
  const y = [regard([true, [[468, 289], [488, 279], [512, 275], [538, 280], [559, 296]], [[468, 289], [490, 299], [515, 303], [541, 302], [559, 296]], -1, [518, 285, 17, 17.5], 19, [[470, 277], [490, 266], [514, 262], [540, 267], [558, 281]]], [[468, 289], [490, 302], [515, 304], [541, 302], [559, 296]], -1),
    regard([false, [[625, 295], [638, 283], [655, 277], [672, 280], [687, 290]], [[625, 295], [638, 302], [656, 303], [673, 299], [687, 290]], 1, [658, 286, 14, 17.5], 16, [[626, 282], [640, 268], [657, 264], [674, 267], [686, 278]]], [[625, 295], [638, 302], [656, 304], [674, 302], [687, 290]], 1)];
  aplat([[572, 260], [545, 246], [512, 241], [482, 247], [454, 263], [482, 242], [512, 233], [546, 236], [573, 250], [572, 260]], '#b8b8b8', 0.006);
  aplat([[630, 260], [650, 248], [672, 245], [692, 254], [673, 238], [650, 239], [630, 250], [630, 260]], '#b8b8b8', 0.006);
  // Cheveux rejetés en arrière, pointes qui rebiquent
  const avantCheveux = g.children.length;
  [[[[678, 410], [698, 480], [688, 545], [650, 580], [704, 602]], 13], [[[672, 440], [684, 510], [660, 560], [618, 580], [640, 612]], 12],
    [[[560, 50], [400, 50], [286, 124], [234, 226], [206, 312], [162, 344], [112, 318]], 24], [[[560, 50], [384, 66], [272, 160], [224, 272], [194, 356], [142, 372], [104, 356]], 20],
    [[[566, 52], [404, 74], [292, 160], [238, 280], [212, 400], [180, 490], [186, 566], [246, 584]], 33], [[[572, 54], [422, 82], [314, 170], [262, 290], [240, 410], [208, 510], [226, 588], [296, 596]], 33], [[[580, 56], [442, 90], [340, 176], [290, 290], [272, 410], [250, 510], [272, 594], [346, 604]], 32],
    [[[590, 60], [464, 98], [370, 180], [318, 290], [304, 400], [290, 510], [322, 596], [396, 604]], 30], [[[602, 66], [486, 104], [402, 186], [350, 290], [338, 400], [330, 500], [364, 590], [436, 610]], 28], [[[616, 72], [510, 108], [434, 186], [386, 280], [374, 380], [364, 480], [396, 574], [462, 624]], 26],
    [[[636, 82], [544, 108], [470, 174], [422, 266], [410, 360], [396, 450], [420, 540], [476, 600]], 22], [[[656, 98], [580, 106], [508, 158], [456, 240], [438, 336], [420, 424], [436, 510], [484, 552]], 15],
    [[[690, 214], [680, 146], [640, 96], [570, 72], [480, 88]], 13], [[[676, 166], [650, 112], [600, 88], [530, 92], [460, 130]], 12]
  ].forEach(([q, l], i) => boucle3(q, l, Math.max(6, Math.round(l / 1.9)), i, i < 2 || i > 11 ? 0 : 0.07));
  // Mèches fines devant le visage, cheveux fous
  const z = dessus();
  trace([[[590, 102], [566, 180], [552, 262], [538, 340], [506, 430], [452, 506]], [[582, 102], [552, 186], [538, 270], [518, 350], [480, 430], [446, 470]], [[596, 104], [580, 180], [566, 250], [560, 330], [534, 410], [488, 500]], [[572, 104], [534, 180], [506, 250], [486, 330], [458, 420]]].map(l => L(l, 40)), '#b0b0b0', z);
  trace([[[560, 44], [440, 22], [330, 50]], [[250, 120], [190, 190], [176, 260]], [[220, 300], [150, 320], [90, 300]], [[186, 430], [140, 470], [130, 530]], [[200, 570], [170, 610], [120, 616]], [[690, 520], [730, 540], [770, 520]], [[676, 570], [716, 610], [756, 612]], [[440, 600], [470, 650], [520, 660]]].map(l => L(l, 24)), '#8f8f8f', z);
  g.userData.cheveux = g.children.slice(avantCheveux);
  // Pendant d'oreille
  const rondelle = (x, y, r, h) => suite(25, i => v3(...F([x + Math.cos(i * Math.PI / 12) * r, y + Math.sin(i * Math.PI / 12) * h]), 0));
  for (const [y0, r, h] of [[404, 7, 7], [428, 10, 13], [456, 6, 9]]) surface(rondelle(414, y0, r, h), g, '#000', z + 0.001);
  trace([rondelle(414, 404, 7, 7), rondelle(414, 428, 10, 13), rondelle(414, 428, 6, 8), rondelle(414, 456, 6, 9)], '#fff', z + 0.002);
  return y;
};
const aura = place(new THREE.Group(), scene, -0.33, -139.95, -0.6);
lignes([...suite(96, i => { const a = i * Math.PI / 48, q = [3.4, 2.5, 2.9, 2.5][i % 4]; return [v3(Math.cos(a) * 1.72, Math.sin(a) * 1.72, 0), v3(Math.cos(a) * q, Math.sin(a) * q, 0)]; }), cercle(1.6, 120), cercle(1.66, 120)], aura, '#343434');
const portrait = place(new THREE.Group(), scene, -0.6, -140, 0); portrait.scale.x = -1;
const yeuxP = visageM34(portrait);
{
  const { F, L, trace } = atelier(portrait);
  // Tailleur : épaule tournée vers nous, col et revers crantés, chaîne fine
  const epaule = L([[372, 660], [290, 668], [216, 706], [176, 770], [150, 960]], 40), col = L([[372, 660], [404, 700], [456, 760], [520, 850], [580, 960]], 30);
  surface([...epaule, v3(...F([580, 960]), 0), ...col.slice().reverse()], portrait, '#000', 0.011);
  trace([epaule, col, L([[336, 668], [340, 722], [366, 752]], 14), L([[366, 752], [334, 770], [356, 800]], 3), L([[356, 800], [440, 880], [540, 960]], 24)], '#e8e8e8', 0.0115); trace([L([[256, 700], [262, 780], [246, 960]], 20)], '#555', 0.0115);
  const loin = L([[584, 676], [630, 700], [668, 752], [690, 960]], 24); surface([...loin, v3(...F([612, 960]), 0)], portrait, '#000', 0.011); trace([loin, L([[584, 676], [606, 770], [612, 960]], 20)], '#e8e8e8', 0.0115);
  trace([L([[440, 640], [480, 712], [536, 748], [574, 722], [580, 690]], 40), suite(21, i => v3(...F([538 + Math.cos(i * Math.PI / 10) * 5, 757 + Math.sin(i * Math.PI / 10) * 7]), 0))], '#dcdcdc', 0.0105);
  portrait.rotation.z = 0.045;
}
// ---------- Lui : smoking, nœud papillon, lunettes rondes ----------
finesse = 0.4;
const visageH = (g, o) => {
  const { L, F, aplat, trace, boucle3, regard, levreBas, dessus } = atelier(g, o), rond2 = (x, y, r, h = r, n = 60) => suite(n + 1, i => v3(...F([x + Math.cos(i * 2 * Math.PI / n) * r, y + Math.sin(i * 2 * Math.PI / n) * h]), 0));
  // Oreilles et masse des cheveux, derrière
  const fond2 = atelier(o?.arriere ?? g); fond2.aplat([[286, 310], [268, 220], [288, 120], [364, 44], [460, 20], [560, 40], [624, 110], [642, 210], [626, 310], [450, 180], [286, 310]], '#0d0d0d', -0.03, 120);
  for (const m of [q => q, miroir]) { const or = m([[288, 296], [262, 286], [246, 308], [252, 350], [268, 390], [288, 398]]); aplat([...or, or[0]], '#000', -0.004); trace([L(or, 40), L(m([[278, 308], [264, 308], [262, 332], [274, 352], [272, 372]]), 24)], '#cfcfcf', -0.003); }
  // Visage plein, menton rond
  const ovale = [[450, 104], [552, 132], [612, 218], [620, 320], [604, 408], [564, 486], [512, 538], [450, 554], [388, 538], [336, 486], [296, 408], [280, 320], [288, 218], [348, 132], [450, 104]];
  if (!o) { const c = [[340, 510], [336, 600], [330, 700]]; surface([...L(c, 20), ...L(miroir(c), 20).reverse()], g, '#000', -0.02); trace(deuxC(m => L(m(c), 20)), '#fff', -0.018); }
  surface(L(ovale, 120), g, '#000', 0); trace([L(ovale, 160).slice(30, 131)], '#fff', 0.004);
  // Joues creusées : ombre en hachures sous la pommette
  trace(deuxC(m => suite(9, i => L(m([[592 - i * 5, 384 + i * 7], [574 - i * 4.5, 398 + i * 7.5], [560 - i * 3.5, 416 + i * 7]]), 8))).flat(), '#4e4e4e', 0.0045);
  trace(deuxC(m => L(m([[598, 372], [572, 390], [550, 420], [540, 452]]), 20)), '#7a7a7a', 0.005);
  // Nez rond
  trace([L([[420, 396], [434, 407], [450, 411], [466, 407], [480, 396]], 20), ...deuxC(m => L(m([[414, 368], [403, 384], [408, 398], [424, 400]]), 14))], '#c8c8c8', 0.005);
  trace([L([[474, 318], [470, 346], [474, 368]], 12), ...deuxC(m => L(m([[398, 392], [370, 412], [354, 446]]), 16)), ...deuxC(m => L(m([[372, 440], [365, 452], [370, 465]]), 8)), L([[410, 522], [450, 531], [490, 522]], 14), L([[432, 494], [450, 498], [468, 494]], 10)], '#555', 0.005);
  // Sourire en coin, lèvres très fines
  aplat([[392, 451], [420, 455], [440, 452], [450, 454], [460, 452], [482, 455], [514, 446], [484, 461], [450, 463], [418, 461], [392, 451]], '#6e6e6e', 0.006);
  atelier(levreBas).aplat([[408, 460], [430, 465], [450, 466], [474, 465], [498, 456], [476, 472], [450, 475], [426, 472], [408, 460]], '#5a5a5a', 0.0062);
  trace([L([[382, 449], [392, 452], [418, 461], [450, 463], [484, 460], [514, 446], [524, 438]], 30)], '#e6e6e6', 0.0075);
  // Yeux rieurs, sourcils clairs
  const h = [[343, 309], [357, 300], [374, 296], [391, 301], [405, 311]], b = [[344, 308], [358, 314], [375, 316], [392, 315], [406, 310]], pli = [[346, 296], [360, 286], [376, 283], [394, 288], [406, 299]], f = [[344, 309], [360, 314], [375, 315], [392, 314], [406, 311]];
  const y = [regard([true, h, b, -1, [374, 304, 11.5, 12.5], 0, pli], f, -1), regard([false, miroir(h).reverse(), miroir(b).reverse(), 1, [526, 304, 11.5, 12.5], 0, miroir(pli)], miroir(f).reverse(), 1)];
  for (const m of [q => q, miroir]) aplat(m([[420, 232], [388, 222], [350, 224], [318, 240], [350, 218], [388, 216], [420, 226], [420, 232]]), '#6a6a6a', 0.006);
  // Cheveux courts, ondulés, balayés sur le côté
  [[[[572, 60], [622, 112], [642, 196], [634, 270], [622, 312]], 13], [[[556, 80], [606, 130], [624, 200], [618, 262]], 12], [[[326, 92], [278, 160], [266, 236], [278, 306]], 13], [[[342, 110], [296, 170], [284, 232], [290, 280]], 12],
    [[[628, 196], [602, 108], [534, 48], [442, 30], [350, 56], [294, 126], [276, 208]], 17], [[[618, 200], [584, 116], [516, 66], [432, 50], [352, 84], [306, 146], [292, 204]], 17], [[[602, 176], [556, 106], [492, 78], [420, 72], [356, 106], [322, 156]], 16], [[[580, 146], [536, 98], [474, 86], [410, 92], [364, 126]], 13],
    [[[470, 34], [430, 58], [392, 96], [362, 138]], 11], [[[526, 46], [488, 70], [452, 102], [424, 124]], 11], [[[574, 74], [540, 88], [510, 110], [490, 126]], 10], [[[604, 116], [576, 120], [556, 138], [546, 152]], 9]
  ].forEach(([q, l], i) => boucle3(q, l, Math.max(6, Math.round(l / 1.7)), i));
  trace([[[460, 26], [404, 10], [340, 40]], [[566, 46], [606, 56], [628, 90]], [[284, 130], [258, 160], [250, 196]], [[500, 30], [540, 12], [576, 32]]].map(l => L(l, 20)), '#8f8f8f', dessus());
  trace([0, 5, 10].map(e => L([[384 + e, 112], [366 + e, 142], [366 + e, 170], [380 + e * 0.6, 184]], 20)), '#b0b0b0', dessus()); // épi sur le front
  // Lunettes rondes noires : monture épaisse, pont, branches, reflets
  const z = dessus() + 0.002, anneau = (x, yy) => { const e = rond2(x, yy, 65), i = rond2(x, yy, 50), p = []; for (let k = 0; k < 60; k++) p.push(...e[k], ...i[k], ...e[k + 1], ...e[k + 1], ...i[k], ...i[k + 1]); const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); const m = new THREE.Mesh(q, new THREE.MeshBasicMaterial({ color: '#1b1b1b', side: THREE.DoubleSide })); m.position.z = z; g.add(m); trace([e, i], '#fff', z + 0.001); };
  for (const m of [q => q, miroir]) { aplat(m([[310, 280], [290, 279], [264, 288], [264, 302], [290, 295], [310, 296], [310, 280]]), '#1b1b1b', z - 0.0005, 30); trace([L(m([[309, 280], [290, 279], [264, 288]]), 12), L(m([[309, 296], [290, 295], [264, 302]]), 12)], '#fff', z); }
  anneau(370, 306); anneau(530, 306);
  aplat([[430, 288], [450, 280], [470, 288], [470, 304], [450, 295], [430, 304], [430, 288]], '#1b1b1b', z - 0.0005, 30);
  trace([L([[430, 288], [450, 280], [470, 288]], 16), L([[432, 304], [450, 295], [468, 304]], 16)], '#fff', z + 0.001);
  trace([[370, 306], [530, 306]].flatMap(([x, yy]) => [0, 8].map(e => L([[x - 34 + e, yy - 12 + e * 0.4], [x - 16 + e, yy - 32 + e * 0.4]], 4))), '#7a7a7a', z + 0.001);
  return y;
};
// Nœud papillon à plat, centré à l'origine, demi-largeur 1
const papillon = parent => {
  const g = place(new THREE.Group(), parent), aile = s => [[s * 0.14, 0.13], [s * 0.45, 0.3], [s * 0.92, 0.42], [s, 0.3], [s * 0.94, 0], [s, -0.3], [s * 0.92, -0.42], [s * 0.45, -0.3], [s * 0.14, -0.13]].map(q => v3(...q, 0));
  for (const s of [-1, 1]) { const a = aile(s); surface(a, g, '#101010', 0); lignes([[...a, a[0]], ...[[0.1, 0.16, 0.62, 0.2], [0, 0.18, 0.7, 0.02], [-0.1, 0.16, 0.6, -0.18]].map(([y0, x0, x1, y1]) => [v3(s * x0, y0 * 0.7, 0.01), v3(s * x1, y1, 0.01)])], g, '#f0f0f0').position.z = 0.01; }
  const n = [[-0.15, 0.17], [0.15, 0.17], [0.13, -0.17], [-0.13, -0.17]].map(q => v3(...q, 0)); surface(n, g, '#101010', 0.02); lignes([[...n, n[0]], [v3(-0.04, 0.16, 0), v3(-0.03, -0.15, 0)], [v3(0.05, 0.16, 0), v3(0.04, -0.15, 0)]], g, '#f0f0f0').position.z = 0.03;
  return g;
};
const portraitH = place(new THREE.Group(), scene, 0, -160, 0), yeuxH = visageH(portraitH);
{
  const { L, F, trace } = atelier(portraitH), pts = l => l.map(q => v3(...F(q), 0));
  // Plastron blanc, col, revers de satin, épaules
  surface(pts([[346, 560], [554, 560], [560, 960], [340, 960]]), portraitH, '#d9d9d9', -0.014);
  trace(suite(9, i => pts([[386 + i * 16, 640], [386 + i * 16, 960]])), '#9a9a9a', -0.013);
  for (const y of [740, 830, 920]) { surface(suite(20, i => v3(...F([450 + Math.cos(i * Math.PI / 10) * 6, y + Math.sin(i * Math.PI / 10) * 6]), 0)), portraitH, '#111', -0.012); }
  for (const m of [q => q, miroir]) {
    const col = m([[344, 548], [342, 604], [392, 664], [448, 616], [392, 588]]); surface(pts(col), portraitH, '#f2f2f2', -0.011); trace([pts([...col, col[0]])], '#555', -0.0105);
    const tissu = m([[346, 578], [286, 618], [180, 662], [84, 716], [36, 810], [10, 960]]), bord = m([[346, 578], [352, 660], [382, 780], [424, 960]]), rev = m([[346, 578], [296, 640], [262, 716], [300, 820], [372, 960]]);
    surface([...L(tissu, 40), ...pts(m([[424, 960]])), ...L(bord, 40).reverse()], portraitH, '#000', -0.01); surface([...L(rev, 40), ...L(bord, 40).reverse()], portraitH, '#191919', -0.009);
    trace([L(tissu, 40), L(bord, 40), L(rev, 40)], '#f0f0f0', -0.008); trace(suite(7, i => pts(m([[300 + i * 9, 690 + i * 22], [330 + i * 9, 668 + i * 24]]))), '#4a4a4a', -0.008); trace([L(m([[120, 730], [140, 830], [130, 960]]), 20)], '#555', -0.008);
  }
  const n = papillon(portraitH); n.position.set(...F([450, 626]), 0.02); n.scale.setScalar(0.32);
  portraitH.rotation.z = -0.035;
}
const auraH = aura.clone(); scene.add(auraH); auraH.position.set(-0.33, -159.95, -0.6);

// Lui, debout, dans l'encadrement de la porte
finesse = 0.3;
const lui = place(new THREE.Group(), salon, 0, 0, AV); lui.rotation.y = Math.PI;
const couH = new THREE.Group(), jambesH = [];
{
  const b = forme([[0, 0.84, 0, 0.212, 0.15], [0, 1.0, 0.005, 0.212, 0.162], [0, 1.18, 0.012, 0.212, 0.165], [0, 1.38, 0.005, 0.232, 0.152], [0, 1.52, -0.01, 0.205, 0.105], [0, 1.6, -0.01, 0.1, 0.075], [0, 1.72, 0.0, 0.064, 0.064]], lui, '#fff', { n: 44, sub: 10 });
  const demi = u => 0.03 + 0.5 * ((u - 0.27) / 0.54) ** 0.85, U = k => mix(0.27, 0.81, k), bande = (f0, f1, c, k) => { const m = new THREE.Mesh(toile3((p, v) => b.sur(U(p), mix(f0(U(p)), f1(U(p)), v), k), 40, 14), new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 })); lui.add(m); };
  bande(u => -demi(u), demi, '#d9d9d9', 1.012);
  for (const s of [-1, 1]) { const large = u => demi(u) + 0.42 * Math.sin(Math.PI * Math.min(1, (u - 0.27) / 0.54)) ** 0.7; bande(u => s * demi(u), u => s * large(u), '#191919', 1.016); lignes([demi, large].map(f => suite(41, i => b.sur(U(i / 40), s * f(U(i / 40)), 1.03))), lui, '#f0f0f0'); }
  for (const u of [0.38, 0.5, 0.62]) rond(new THREE.SphereGeometry(0.007, 10, 8), lui, '#000', ...b.sur(u, 0, 1.03), '#111', 0.001);
  b.traits([[[0.26, 0.02], [0.12, 0.05], [0, 0.32]], suite(45, k => [0.01, k / 44 * Math.PI * 2]), [[0.2, 0.7], [0.19, 1.2]], [[0.2, -0.7], [0.19, -1.2]]], '#ccc').traits([[[0.55, 0.95], [0.56, 1.25]]], '#fff');
  const n = papillon(lui); n.position.copy(b.sur(0.845, 0, 1.25)); n.scale.setScalar(0.088);
  for (const s of [-1, 1]) {
    const j = place(new THREE.Group(), lui, s * 0.1, 0.9, 0); jambesH.push([j, s]);
    forme([[0, 0.02, 0, 0.108, 0.12], [0, -0.25, 0.005, 0.094, 0.1], [0, -0.5, 0.008, 0.078, 0.084], [0, -0.83, 0, 0.066, 0.078]], j, '#fff', { n: 26 }).traits([suite(30, k => [0.1 + k / 29 * 0.9, 0])], '#777');
    forme([[0, -0.855, -0.075, 0.03, 0.03], [0, -0.85, -0.02, 0.042, 0.045], [0, -0.866, 0.09, 0.045, 0.032], [0, -0.878, 0.17, 0.034, 0.02], [0, -0.884, 0.215, 0.01, 0.008]], j, '#fff', { n: 24 }).material = CUIR_LISSE;
    const P = v3(s * 0.31, 0.93, 0.06);
    const a = forme([[s * 0.15, 1.545, -0.01, 0.045], [s * 0.225, 1.49, -0.01, 0.075], [s * 0.272, 1.33, -0.015, 0.063], [s * 0.3, 1.18, -0.005, 0.054], [s * 0.31, 1.05, 0.03, 0.048], [...P, 0.041]], lui, '#fff', { n: 24 }); a.traits([suite(17, k => [0.985, k / 16 * Math.PI * 2])], '#ccc').traits([[[0.5, 0.6], [0.56, 1.3]], [[0.55, 0.4], [0.62, 1.2]]], '#666');
    forme([[P.x, 0.935, P.z, 0.035], [P.x, 0.912, P.z + 0.003, 0.034]], lui, '#fff', { n: 18, dedans: '#d9d9d9' }); main(lui, v3(P.x, 0.905, P.z + 0.004), v3(-s * 0.05, -1, 0.12), '#fff', 1.25);
  }
  place(couH, lui, 0, 1.825, 0.02); couH.scale.setScalar(1.2);
}
const hommeH = { cou: couH };
finesse = 0.4;
const teteDessinee = (f, dessin, ax, ay, bx, by) => {
  const TAILLE = 0.19, o = { moyens: [], fins: [], yeux: [], levres: [], arriere: new THREE.Group() }, pivot = place(new THREE.Group(), f.cou), devantT = place(new THREE.Group(), pivot), derriere = place(new THREE.Group(), pivot), g = new THREE.Group(), q = new THREE.Quaternion(), p = v3(0, 0, 0);
  const cale = [(560 - ax) / 330, (ay - 360) / 330]; place(g, devantT, ...cale, 0); place(o.arriere, derriere, ...cale, 0);
  dessin(g, o);
  let sens = 1;
  f.tete = {
    cligne(k) { o.yeux.forEach(([a, b]) => { a.visible = !k; b.visible = k; }); },
    clin(n) { o.yeux.forEach(([a, b], i) => { a.visible = i !== n; b.visible = i === n; }); },
    parle(k) { o.levres.forEach(l => { l.position.y = k ? -0.05 : 0; }); },
    tourne(k) { sens = k; },
    bouche: () => g.localToWorld(v3((bx - 560) / 330, (360 - by) / 330, 0)),
    oriente() {
      f.cou.updateWorldMatrix(true, false); f.cou.getWorldPosition(p);
      const d = camera.position.distanceTo(p), vers = camera.position.clone().sub(p).applyQuaternion(camera.quaternion.clone().invert()).normalize(), e = f.cou.getWorldScale(v3(0, 0, 0)).x;
      pivot.quaternion.copy(f.cou.getWorldQuaternion(q).invert()).multiply(camera.quaternion);
      for (const [c, z] of [[devantT, 0.13], [derriere, -0.1]]) { const k = TAILLE * (d - z) / d; c.position.copy(vers).multiplyScalar(z / e); c.scale.set(sens * k, k, k); c.rotation.z = f.cou.rotation.z; }
      const part = TAILLE * e * 1.35 / (2 * d * Math.tan(camera.fov * Math.PI / 360)); // hauteur du visage dans l'image
      o.moyens.forEach(m => { m.visible = part > 0.15; }); o.fins.forEach(m => { m.visible = part > 0.33; });
      pivot.updateWorldMatrix(false, true);
    }
  };
};
// Deux visages : de trois quarts pendant l'attente, puis de face quand on frappe
const femme34 = { cou };
teteDessinee(femmeM, visageM, 450, 335, 450, 480); const teteFace = cou.children.at(-1);
teteDessinee(femme34, visageM34, 505, 330, 590, 445); const tete34 = cou.children.at(-1); femme34.tete.tourne(-1);
teteDessinee(hommeH, visageH, 450, 335, 450, 465);
finesse = 1;

// Ses lèvres, en très gros plan
const bouche3 = place(new THREE.Group(), scene, 0, -100, 0);
const [LH, LM, LB] = [[[-1, 0], [-0.6, 0.17], [-0.22, 0.35], [0, 0.275], [0.22, 0.35], [0.6, 0.17], [1, 0]], [[-1, 0], [-0.5, 0.015], [-0.17, -0.035], [0, 0.0], [0.17, -0.035], [0.5, 0.015], [1, 0]], [[-1, 0], [-0.62, -0.24], [-0.22, -0.41], [0, -0.425], [0.22, -0.41], [0.62, -0.24], [1, 0]]].map(l => lisse(l, 90).map(q => [q.x, q.y]));
const levre3 = (l, x, k) => v3(x * (1 + 0.09 * k), lp(l, x) * (1 - 0.1 * k) + 0.17 * k * x * x, 0), rang = suite(61, i => mix(-1, 1, i / 60));
const contour3 = anime(bouche3, '#fff', (k = 0) => [...[LH, LM, LB].map(l => rang.map(x => levre3(l, x, k))), rang.map(x => levre3(LM, x, k).add(v3(0, -0.008, 0))), ...[-1, 1].map(s => suite(8, i => levre3(LM, s, k).add(v3(s * 0.02 + s * 0.05 * k * Math.sin(i / 7 * Math.PI), (i / 7 - 0.5) * (0.06 + 0.2 * k), 0))))]);
const stries = (k, a, b, pas) => suite(170, i => { const x = Math.min(b, Math.max(a, mix(-0.985, 0.985, i / 169))), bas = i % 2, [h, m] = bas ? [LM, LB] : [LH, LM], y = q => levre3(h, x, k).lerp(levre3(m, x, k), q), f = Math.abs(Math.abs(x) - (bas ? 0.25 : 0.32)) < 0.09 ? 0.3 : 0; return [y(0.04), y(0.5 - f / 2), ...(pas ? [y(0.96)] : [y(0.5 + f / 2)])]; });
// Rouge à lèvres : teinte naturelle sombre, puis aplat rouge vif jusqu'où le bâton est passé
const aplatLevres = (c, z) => {
  const g = new THREE.BufferGeometry(), n = 80, idx = []; g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array((n + 1) * 9), 3));
  for (let i = 0; i < n; i++) for (let j = 0; j < 2; j++) { const a = i * 3 + j; idx.push(a, a + 1, a + 3, a + 1, a + 4, a + 3); } g.setIndex(idx);
  const o = place(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide })), bouche3, 0, 0, z); o.frustumCulled = false;
  return (k, fin) => { for (let i = 0; i <= n; i++) [LH, LM, LB].forEach((l, j) => { const q = levre3(l, mix(-1, fin, i / n), k); g.attributes.position.setXYZ(i * 3 + j, q.x, q.y, 0); }); g.attributes.position.needsUpdate = true; };
};
const fondNu = aplatLevres('#1c1c1c', -0.004), fondPeint = aplatLevres('#2a2a2a', -0.002);
const nu = anime(bouche3, '#4a4a4a', (k = 0) => stries(k, -1, 1, true)), peint = anime(bouche3, '#9a9a9a', (k = 0, b = -1) => stries(k, -1, b, true)); peint.o.position.z = 0.002;
const lueur = anime(bouche3, '#fff', (k = 0) => [-1, 1].flatMap(s => suite(9, i => suite(12, q => { const x = s * 0.27 + (q / 11 - 0.5) * 0.26; return levre3(LM, x, k).lerp(levre3(LB, x, k), 0.36 + i * 0.022 + 0.06 * Math.cos((q / 11 - 0.5) * 3)); })))); lueur.o.position.z = 0.004;
lignes([lisse([[-0.36, 1.05], [-0.42, 0.9], [-0.3, 0.83], [-0.17, 0.87], [0, 0.79], [0.17, 0.87], [0.3, 0.83], [0.42, 0.9], [0.36, 1.05]], 50), lisse([[-0.075, 0.74], [-0.09, 0.55], [-0.13, 0.42]], 10), lisse([[0.075, 0.74], [0.09, 0.55], [0.13, 0.42]], 10), lisse([[-0.32, -0.62], [0, -0.68], [0.32, -0.62]], 16), lisse([[-0.75, -1.05], [-0.35, -1.32], [0, -1.38], [0.35, -1.32], [0.75, -1.05]], 30)], bouche3, '#666');

const tempsC = { value: 0 };
// La chevelure ondule depuis la raie, et une lueur glisse le long des mèches
const soyeux = {}, soie = (c, brin) => soyeux[c + brin] ??= new THREE.ShaderMaterial({
  side: THREE.DoubleSide, uniforms: { t: tempsC, teinte: { value: new THREE.Color(c) }, brin: { value: brin ? 1 : 0 } },
  vertexShader: `uniform float t; varying vec2 q; void main() { vec3 p = position; q = p.xy; float d = distance(p.xy, vec2(.06, .9)), w = smoothstep(.3, 1.7, d);
    p.x += w * (.05 * sin(p.y * 3. + t * 1.25) + .018 * sin(p.y * 7. - t * 1.9)); p.y += w * .022 * sin(p.x * 4. + t * 1.1); gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.); }`,
  fragmentShader: `uniform float t, brin; uniform vec3 teinte; varying vec2 q; void main() {
    float d = distance(q, vec2(.06, .9)), l = exp(-pow((d - .62 - .1 * sin(t * .5)) / .17, 2.)) + .6 * exp(-pow((d - 1.35 - .12 * sin(t * .5 + .8)) / .15, 2.));
    gl_FragColor = vec4(teinte * mix(1., .62 + 1.9 * l, brin), 1.);
    #include <colorspace_fragment>
  }`
});
// ---------- Très gros plan : son regard et sa chevelure ----------
const grosPlan = place(new THREE.Group(), scene, -0.6, -180, 0); grosPlan.scale.x = -1;
const paupieres = [];
{
  finesse = 0.4;
  visageM34(grosPlan).forEach(y => { y.ouvert.visible = y.ferme.visible = false; });
  grosPlan.userData.cheveux.forEach(o => { o.material = soie('#' + o.material.color.getHexString(), !!o.isLineSegments); o.frustumCulled = false; });
  // Yeux en cinq positions de paupière, de l'œil ouvert à l'œil clos
  const { F } = atelier(grosPlan), P = (x, y) => v3(...F([x, y]), 0), fin = (l, n = 80) => new THREE.CatmullRomCurve3(l.map(([x, y]) => v3(x, y, 0))).getPoints(n).map(q => [q.x, q.y]);
  const OEILS = [
    { h: [[466, 290], [486, 277], [512, 271], [540, 278], [561, 296]], b: [[466, 290], [489, 301], [515, 306], [542, 304], [561, 296]], ex: -1, coin: true, c: [517, 286, 18.5, 19.5], pli: [[466, 277], [488, 262], [513, 257], [541, 264], [560, 280]] },
    { h: [[623, 296], [637, 281], [655, 273], [674, 277], [690, 290]], b: [[623, 296], [637, 304], [656, 306], [675, 302], [690, 290]], ex: 1, coin: false, c: [659, 287, 15.5, 19.5], pli: [[624, 281], [639, 265], [657, 259], [676, 263], [689, 276]] }
  ];
  for (let e = 0; e < 5; e++) {
    const g = place(new THREE.Group(), grosPlan), k = e / 4; paupieres.push(g);
    for (const { h, b, ex, coin, c: [cx, cy, rx, ry], pli } of OEILS) {
      const B = fin(b), H = fin(h).map(([x, y]) => [x, mix(y, lp(B, x) - 0.5, k)]), serre = (x, y) => P(x, Math.max(lp(H, x), Math.min(lp(B, x), y))), pose2 = (l, c, z) => { const o = lignes(l, g, c); o.position.z = z; };
      if (e < 4) {
        surface([...H, ...B.slice().reverse()].map(q => P(...q)), g, '#262626', 0.0055);
        const disque = (q, c, z, dx = 0, dy = 0) => surface(suite(60, i => serre(cx + dx + Math.cos(i * Math.PI / 30) * rx * q, cy + dy + Math.sin(i * Math.PI / 30) * ry * q)), g, c, z);
        disque(1, '#3a3a3a', 0.006);
        // Iris : fibres fines, couronne claire autour de la pupille, cerne net
        const fibre = (n, r0, r1, dec) => suite(n, i => { const a = i / n * Math.PI * 2 + dec, r = r1[i % r1.length]; return suite(5, j => { const u = mix(r0, r, j / 4), a2 = a + 0.05 * Math.sin(j * 1.7 + i); return serre(cx + Math.cos(a2) * rx * u, cy + Math.sin(a2) * ry * u); }); });
        pose2(fibre(110, 0.45, [0.95, 0.8, 0.9, 0.72], 0), '#8a8a8a', 0.0064); pose2(fibre(64, 0.42, [0.62, 0.74, 0.56], 0.03), '#f4f4f4', 0.0066);
        pose2([1, 0.97].map(q => suite(61, i => serre(cx + Math.cos(i * Math.PI / 30) * rx * q, cy + Math.sin(i * Math.PI / 30) * ry * q))), '#fff', 0.0068);
        disque(0.43, '#000', 0.007);
        if (e < 3) { disque(0.17, '#fff', 0.008, -rx * 0.34, -ry * 0.3 + 4 * k); disque(0.08, '#cfcfcf', 0.008, rx * 0.36, ry * 0.42); }
      }
      // Trait de liner étiré, cils longs et recourbés
      const n = H.length - 1, long = i => coin ? 1 - i / n : i / n;
      surface([...H.map(([x, y]) => P(x, y + 0.6)), ...H.map(([x, y], i) => P(x + ex * 9 * long(i) ** 3, y - 5.5 * Math.sin(Math.PI * Math.min(1, 0.1 + i / (n + 14))) - 1.2 - 4 * long(i) ** 3)).reverse()], g, '#fff', 0.009);
      pose2(suite(42, i => { const j = Math.round(mix(2, n - 1, i / 41)), [x, y] = H[j], d = long(j), l = (9 + 17 * d) * (0.88 + 0.12 * Math.sin(i * 2.3)), v = mix(1, -0.75, k); return new THREE.CatmullRomCurve3([[x, y - 2], [x + ex * l * 0.3 * d, y - 2 - l * 0.45 * v], [x + ex * l * (0.15 + 0.75 * d), y - 2 - l * 0.85 * v - (k > 0.7 ? 3 : 0)]].map(q => P(...q))).getPoints(8); }), '#f4f4f4', 0.0095);
      pose2([B.map(q => P(...q))], '#b0b0b0', 0.008); pose2(suite(22, i => { const j = Math.round(mix(14, n - 4, i / 21)), [x, y] = B[j], d = long(j); return [P(x, y + 1), P(x + ex * 2.5 * d, y + 4), P(x + ex * 6 * d, y + 7 + 2 * d)]; }), '#8f8f8f', 0.0085);
      pose2([0, 2.2].map(q => fin(pli, 40).map(([x, y]) => P(x, y + q + 5 * k))), '#7a7a7a', 0.006);
      // Ombre à paupières : hachures légères
      pose2(suite(34, i => { const x = mix(H[4][0], H[n - 4][0], i / 33), y0 = lp(H, x) - 7, y1 = lp(fin(pli, 40), x) + 4 + 5 * k; return [P(x, y0), P(x + ex * 1.5, Math.min(y0, y1))]; }), '#3f3f3f', 0.0058);
    }
  }
  finesse = 1;
}

// ---------- L'étreinte, de profil : elle lève le visage vers lui, leurs lèvres se rejoignent ----------
const etreinte = place(new THREE.Group(), scene, 0, -220, 0), elleE = place(new THREE.Group(), etreinte, 0, 0, 0.14), luiE = place(new THREE.Group(), etreinte);
{
  finesse = 0.4;
  const forme2 = (pts, parent, c, z, bord = '#f0f0f0', tr = null) => { const l = lisse(pts, 90); surface(l, parent, c, z); if (bord) lignes([tr ? lisse(tr, 60) : l], parent, bord).position.z = z + 0.002; };
  // Visages : dessinés vers la droite de la feuille, lèvres ramenées à l'origine du groupe
  const visageEn = (parent, bx, by, miroirX, incline) => { const p = place(new THREE.Group(), parent), g = place(new THREE.Group(), p); p.rotation.z = incline; const k = miroirX ? -1 : 1; g.scale.x = k; g.position.set(-k * (bx - 560) / 330, -(360 - by) / 330, 0); return g; };
  const elle = visageEn(elleE, 684, 478, false, 0.17), lui2 = visageEn(luiE, 674, 480, true, 0.15);
  {
    const { L, F, trace, boucle3, dessus, aplat, oeilFerme } = atelier(elle), plat = (l, c, z) => surface(l, elle, c, z);
    const visageP = L([[596, 168], [636, 200], [660, 246], [667, 284], [658, 314], [668, 342], [686, 374], [704, 402], [706, 413], [695, 422], [676, 428], [665, 437]], 90), haut = L([[665, 437], [662, 450], [669, 461], [682, 470], [684, 477], [674, 482], [656, 482]], 36), bas = L([[656, 484], [672, 488], [680, 497], [674, 511], [658, 519], [652, 530]], 36), menton = L([[652, 530], [660, 550], [659, 572], [644, 591], [616, 599], [580, 592], [548, 582]], 44);
    const gorge = L([[548, 582], [532, 640], [530, 700], [560, 790]], 40), nuque = L([[336, 470], [350, 580], [340, 700], [300, 800]], 40);
    plat([...visageP, ...haut, ...bas, ...menton, ...gorge, ...nuque.slice().reverse(), ...L([[336, 470], [380, 260], [500, 170], [596, 168]], 20)], '#000', 0);
    trace([visageP, haut, bas, menton, gorge, nuque], '#fff', 0.004);
    trace([L([[548, 582], [500, 556], [462, 516], [446, 462]], 30), L([[452, 520], [486, 610], [524, 700]], 24), L([[590, 452], [552, 428], [512, 416]], 14)], '#5a5a5a', 0.005);
    trace([L([[688, 416], [678, 409], [669, 416]], 10), L([[662, 389], [651, 399], [653, 415], [664, 423]], 16)], '#b5b5b5', 0.006);
    aplat([[667, 452], [672, 463], [683, 471], [684, 477], [664, 481], [632, 474], [650, 462], [667, 452]], '#8c8c8c', 0.006); aplat([[636, 477], [662, 484], [680, 494], [676, 505], [660, 508], [644, 494], [636, 477]], '#9c9c9c', 0.006); trace([L([[684, 480], [660, 483], [634, 475], [626, 470]], 16)], '#1c1c1c', 0.0075);
    oeilFerme([[574, 334], [600, 343], [624, 346], [645, 341]], 1);
    aplat([[656, 290], [634, 276], [604, 272], [574, 279], [546, 296], [574, 284], [604, 280], [632, 285], [656, 290]], '#b8b8b8', 0.006);
    const n = elle.children.length;
    [[[[380, 80], [240, 150], [176, 280], [128, 356], [62, 350]], 22], [[[370, 84], [226, 170], [172, 300], [116, 388], [70, 396]], 18],
      [[[590, 160], [480, 88], [350, 88], [240, 160], [190, 280], [176, 400], [146, 500], [164, 590], [232, 622]], 34], [[[594, 162], [490, 102], [370, 108], [270, 180], [226, 290], [214, 400], [186, 510], [208, 602], [280, 632]], 34], [[[598, 166], [500, 118], [390, 130], [304, 200], [264, 300], [252, 410], [234, 510], [260, 606], [332, 632]], 33], [[[602, 172], [514, 138], [414, 156], [340, 222], [304, 310], [292, 410], [282, 510], [310, 598], [378, 618]], 32], [[[606, 180], [528, 160], [440, 184], [376, 246], [344, 320], [334, 410], [328, 500], [360, 582], [422, 596]], 29], [[[610, 192], [546, 182], [470, 208], [414, 262], [384, 330], [376, 410], [378, 490], [408, 558], [458, 562]], 25], [[[614, 206], [566, 206], [506, 234], [456, 284], [430, 344], [424, 410], [434, 480], [464, 526]], 17]
    ].forEach(([q, l], i) => boucle3(q, l, Math.max(6, Math.round(l / 1.9)), i, i < 2 ? 0 : 0.07));
    trace([[[596, 190], [580, 260], [566, 340], [540, 420], [500, 490]], [[590, 192], [562, 270], [540, 350], [506, 430]], [[420, 84], [330, 60], [240, 100]], [[180, 440], [130, 480], [110, 540]], [[190, 600], [160, 640], [110, 646]]].map(l => L(l, 34)), '#a0a0a0', dessus());
    elle.children.slice(n).forEach(o => { o.material = soie('#' + o.material.color.getHexString(), !!o.isLineSegments); o.frustumCulled = false; });
    const z = dessus() + 0.002; trace([[446, 470, 7, 7], [446, 494, 9, 13], [446, 520, 5, 9]].map(([x, y, r, h]) => suite(25, i => v3(...F([x + Math.cos(i * Math.PI / 12) * r, y + Math.sin(i * Math.PI / 12) * h]), 0))), '#fff', z);
  }
  {
    const { L, F, trace, boucle3, dessus, aplat, oeilFerme } = atelier(lui2), plat = (l, c, z) => surface(l, lui2, c, z);
    const visageP = L([[560, 118], [610, 150], [640, 200], [652, 250], [656, 284], [648, 312], [657, 336], [676, 364], [694, 390], [697, 406], [686, 419], [666, 425], [657, 434]], 90), levres = L([[657, 434], [655, 448], [663, 461], [673, 470], [674, 476], [660, 480], [671, 486], [675, 496], [666, 508], [653, 514]], 60), menton = L([[653, 514], [663, 534], [668, 560], [654, 590], [618, 608], [572, 612], [528, 612]], 44), gorge = L([[528, 612], [506, 660], [500, 760]], 24), nuque = L([[262, 380], [290, 460], [296, 560], [276, 760]], 40);
    plat([...visageP, ...levres, ...menton, ...gorge, ...nuque.slice().reverse(), ...L([[262, 380], [250, 240], [360, 110], [560, 118]], 30)], '#000', 0);
    trace([visageP, levres, menton, gorge, nuque], '#fff', 0.004); trace([L([[528, 612], [470, 566], [440, 500], [434, 410]], 30), L([[600, 440], [586, 460], [584, 484]], 12)], '#5a5a5a', 0.005);
    trace([L([[452, 404], [500, 424], [540, 456], [556, 496]], 24)], '#7a7a7a', 0.005); trace(suite(10, i => L([[474 + i * 8, 424 + i * 5], [482 + i * 7, 446 + i * 5.5], [496 + i * 5.5, 468 + i * 5]], 8)), '#4e4e4e', 0.0048); // joue creusée
    trace([L([[684, 412], [674, 405], [664, 412]], 10), L([[656, 382], [643, 394], [646, 412], [658, 420]], 16), L([[674, 478], [655, 481], [628, 472]], 14)], '#c8c8c8', 0.006);
    oeilFerme([[590, 304], [606, 311], [622, 313], [636, 309]], 1); aplat([[652, 248], [630, 236], [600, 234], [566, 246], [600, 227], [632, 228], [652, 248]], '#6a6a6a', 0.006);
    // Cheveux courts
    [[[[300, 150], [254, 220], [246, 290], [258, 350], [276, 398]], 17], [[[350, 120], [290, 190], [278, 270], [288, 330], [304, 376]], 18], [[[400, 110], [330, 180], [314, 250], [322, 306], [338, 350]], 17], [[[440, 120], [376, 180], [362, 250], [372, 310], [386, 350]], 16], [[[470, 130], [430, 190], [416, 250], [420, 290], [428, 330]], 14],
      [[[572, 112], [500, 62], [400, 56], [310, 110], [262, 190], [256, 270]], 20], [[[580, 124], [506, 82], [412, 80], [330, 130], [286, 204], [280, 270]], 19], [[[586, 138], [516, 104], [430, 106], [356, 152], [316, 214]], 17], [[[588, 150], [530, 128], [456, 132], [396, 170], [366, 214]], 14], [[[540, 60], [576, 84], [596, 120], [600, 156]], 11], [[[500, 56], [546, 88], [570, 126], [572, 160]], 11]
    ].forEach(([q, l], i) => boucle3(q, l, Math.max(6, Math.round(l / 1.8)), i, i > 8 ? 0 : 0.07));
    const z = dessus() + 0.002, oreille = L([[440, 306], [414, 288], [390, 308], [390, 350], [406, 394], [430, 400], [442, 374], [440, 306]], 50);
    plat(oreille, '#000', z); trace([oreille, L([[430, 312], [408, 312], [404, 344], [418, 376]], 20)], '#d5d5d5', z + 0.001);
    // Lunettes, de profil : verre rond en raccourci et branche
    const ell = (rx, ry) => suite(61, i => v3(...F([626 + Math.cos(i * Math.PI / 30) * rx, 305 + Math.sin(i * Math.PI / 30) * ry]), 0)), e = ell(27, 64), i2 = ell(16, 51), p = []; for (let k = 0; k < 60; k++) p.push(...e[k], ...i2[k], ...e[k + 1], ...e[k + 1], ...i2[k], ...i2[k + 1]);
    const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); place(new THREE.Mesh(q, new THREE.MeshBasicMaterial({ color: '#1b1b1b', side: THREE.DoubleSide })), lui2, 0, 0, z + 0.004); trace([e, i2], '#fff', z + 0.005);
    const br = [[606, 286], [430, 300], [404, 318], [410, 326], [434, 312], [604, 300]].map(a => v3(...F(a), 0)); plat(br, '#1b1b1b', z + 0.002); trace([[...br, br[0]]], '#fff', z + 0.003);
  }
  // Lui : smoking, épaule et dos ; col blanc
  forme2([[0.62, -0.72], [0.36, -1.0], [0.12, -1.6], [0.1, -2.6], [0.2, -3.6], [2.1, -3.6], [2.06, -2.4], [1.92, -1.6], [1.62, -1.02], [1.3, -0.74], [1.02, -0.6], [0.62, -0.72]], luiE, '#000', 0.09);
  forme2([[0.56, -0.7], [0.66, -0.56], [0.92, -0.5], [1.16, -0.52], [1.18, -0.66], [0.9, -0.72], [0.66, -0.84], [0.56, -0.7]], luiE, '#d9d9d9', 0.095, '#fff');
  forme2([[0.62, -0.84], [0.88, -0.74], [1.16, -0.68], [1.0, -0.95], [0.72, -1.3], [0.42, -1.9], [0.34, -1.5], [0.44, -1.1], [0.62, -0.84]], luiE, '#191919', 0.1);
  { const n = papillon(luiE); n.position.set(0.5, -0.78, 0.105); n.scale.set(0.17, 0.26, 1); n.rotation.z = 0.35; }
  // Elle : tailleur, dos cambré
  forme2([[-0.52, -0.86], [-0.3, -1.0], [-0.02, -1.36], [0.05, -1.7], [-0.12, -2.2], [-0.2, -2.6], [-0.05, -3.6], [-1.5, -3.6], [-1.28, -2.8], [-1.18, -2.3], [-1.34, -1.7], [-1.34, -1.24], [-1.1, -0.96], [-0.86, -0.82], [-0.52, -0.86]], elleE, '#000', 0.09);
  forme2([[-0.96, -0.72], [-0.72, -0.74], [-0.5, -0.88], [-0.32, -1.2], [-0.24, -1.62], [-0.46, -1.3], [-0.72, -1.06], [-1.02, -0.92], [-0.96, -0.72]], elleE, '#0c0c0c', 0.1);
  lignes([lisse([[-1.02, -1.3], [-0.98, -1.9], [-0.86, -2.4], [-0.96, -3.4]], 40), lisse([[-0.36, -1.7], [-0.42, -2.2], [-0.4, -2.7]], 30)], elleE, '#555').position.z = 0.095;
}
// Bras : ils suivent les deux corps pendant qu'ils se rapprochent
const brasE = [];
{
  const bras = (parent, z, pts, poignet, dir, e, ongles, cote) => {
    const g = place(new THREE.Group(), parent, 0, 0, z);
    forme(pts.map(([x, y, r]) => [x, y, 0, r, r * 0.35]), g, '#fff', { n: 26, sub: 9, recul: 0.01 });
    const m = main(g, v3(...poignet, 0.03), v3(...dir, 0), '#fff', e); if (cote) m.rotateY(cote);
    if (ongles) for (let i = 0; i < 4; i++) place(new THREE.Mesh(new THREE.SphereGeometry(1, 12, 8).scale(0.0042, 0.0085, 0.003), new THREE.MeshBasicMaterial({ color: SEMELLE })), m, -0.022 + i * 0.015, 0.113 - Math.abs(i - 1.5) * 0.006, 0.0255);
    brasE.push(g); return g;
  };
  // Le sien, autour de sa taille à elle
  const a = bras(luiE, 0.34, [[1.42, -0.86, 0.03], [1.47, -0.93, 0.13], [1.52, -1.12, 0.2], [1.5, -1.5, 0.245], [1.22, -1.98, 0.22], [0.6, -2.12, 0.19], [-0.1, -2.02, 0.165], [-0.42, -1.96, 0.15]], [-0.46, -1.95], [-1, 0.16], 5.2, false, 0);
  forme([[-0.36, -1.97, 0, 0.165, 0.06], [-0.47, -1.952, 0, 0.155, 0.056]], a, '#fff', { n: 18, dedans: '#d9d9d9', recul: 0.01 });
  // Le sien à elle, la main sur sa nuque
  const b = bras(elleE, 0.36, [[-1.0, -0.96, 0.03], [-0.98, -1.03, 0.1], [-0.94, -1.17, 0.165], [-0.8, -1.38, 0.195], [-0.4, -1.56, 0.175], [0.2, -1.5, 0.15], [0.62, -1.12, 0.135], [0.88, -0.74, 0.105]], [0.9, -0.71], [0.42, 1], 4.4, true, 0);
  finesse = 1;
}
const auraE = aura.clone(); scene.add(auraE); auraE.position.set(0, -219.9, -1.2); auraE.scale.setScalar(1.25);

// ---------- Mise en scène ----------
const pres = (x, y, z) => M.localToWorld(v3(x, y, z)).toArray();
scene.updateMatrixWorld(true);
// [début, position, visée] au début et à la fin du plan
const PLANS = [
  [T.salon, [0.6, 4.3, 6.1], [0, 2.9, -6], [0.35, 1.5, 2.3], [0.1, 0.98, -1.6]],
  [T.bottes, pres(1.3, 0.4, 1.15), pres(0.1, 0.3, 0.6), pres(1.05, 0.38, 1.35), pres(0.1, 0.31, 0.6)],
  [T.cuir, pres(0.78, 0.2, 0.98), pres(0.17, 0.2, 0.72), pres(0.72, 0.5, 0.92), pres(0.1, 0.47, 0.58)],
  [T.silhouette, [1.9, 1.35, 0.55], [0.12, 0.86, -1.4], [1.3, 1.3, 0.75], [0.12, 0.88, -1.4]],
  [T.portrait, [-0.33, -140.12, 4.4], [-0.33, -140.12, 0], [-0.33, -139.96, 3.3], [-0.33, -139.96, 0]],
  [T.levres, [0, -100.02, 4], [0, -100.02, 0], [0, -100, 3.3], [0, -100, 0]],
  [T.toc, [0.35, 1.4, 1.0], [0.1, 1.08, -1.6], [0.28, 1.4, 0.7], [0.1, 1.12, -1.6]],
  [T.porte, [0, 1.35, 0.6], [0, 1.6, AV], [0, 1.3, 1.5], [0, 1.12, AV]],
  [T.lui, [-0.33, -160.12, 4.4], [-0.33, -160.12, 0], [-0.33, -159.96, 3.4], [-0.33, -159.96, 0]],
  [T.regard, [-0.22, -179.92, 3.3], [-0.22, -179.92, 0], [-0.42, -179.86, 2.4], [-0.42, -179.86, 0]],
  [T.yeux, [-0.6, -179.8, 1.9], [-0.6, -179.8, 0], [-0.64, -179.79, 1.3], [-0.64, -179.79, 0]],
  [T.approche, [0.3, 1.36, -0.95], [0, 1.35, 4], [0.22, 1.7, -0.9], [0, 1.74, 1.2]],
  [T.etreinte, [0.05, -220.9, 6.2], [0.05, -220.9, 0], [0.02, -220.02, 1.9], [0.02, -220.02, 0]],
  [T.poeme + 0.4, [0.02, -220.02, 1.9], [0.02, -220.02, 0], [1.95, -220.75, 6.6], [1.95, -220.75, 0]]
];
const toile = document.getElementById('voile'), vers = [...document.querySelectorAll('#poeme p')], VERS = [1.4, 4.4, 7.4, 10.4, 13, 16.4, 19.4].map(d => T.poeme + d);
let champ = 40;
const clin = (t, l) => l.some(a => t > a && t < a + 0.16);
function dessine(t) {
  const n = Math.max(0, PLANS.findLastIndex(p => t >= p[0])), [d, p0, v0, p1, v1] = PLANS[n], k = doux(borne(t, [d, PLANS[n + 1]?.[0] ?? T.poeme + 7]));
  camera.fov = champ; camera.position.set(...p0).lerp(v3(...p1), k); camera.lookAt(v3(...v0).lerp(v3(...v1), k)); camera.updateProjectionMatrix(); camera.updateMatrixWorld();
  feu.pose(t);
  // La porte s'ouvre : la lumière du couloir gagne le salon
  const ouvre = doux(borne(t, T.ouvre)), jour = 1.05 * (1 - Math.cos(Math.min(Math.PI / 2, 1.75 * ouvre))) + 0.03 * Math.min(1, ouvre * 12);
  halo.visible = penombre.visible = t >= T.porte; halo.material.color.set('#5a5a5a').multiplyScalar(ouvre);
  rai.o.visible = fente.o.visible = t >= T.ouvre[0]; if (rai.o.visible) { rai.pose(jour); fente.pose(jour); }
  penombre.material.opacity = 0.86 * (1 - doux(borne(t, [T.ouvre[0] + 1.2, T.ouvre[1] + 0.4])));
  for (const [b, s] of battants) b.rotation.y = s * 1.75 * ouvre;
  // Lui : il avance dans la lumière, s'arrête sur le seuil, sourit
  const pas = borne(t, T.entre), marche = Math.sin(pas * Math.PI) ** 0.5, q = pas * Math.PI * 5;
  lui.visible = (t >= T.ouvre[0] && t < T.lui) || (t >= T.approche && t < T.etreinte); lui.position.set(0, 0.012 * Math.abs(Math.sin(q)) * marche, AV + mix(2.6, -0.5, 1 - (1 - pas) ** 1.4));
  for (const [j, s] of jambesH) j.rotation.x = s * 0.3 * Math.sin(q) * marche;
  if (t >= T.approche && t < T.etreinte) { // il traverse le salon vers elle
    const u = borne(t, [T.approche, T.etreinte]), a = u * Math.PI * 7; lui.position.set(0, 0.014 * Math.abs(Math.sin(a)), mix(AV - 0.5, 0.95, u ** 0.9)); for (const [j, s] of jambesH) j.rotation.x = s * 0.32 * Math.sin(a);
  }
  if (lui.visible) { couH.rotation.z = 0.03 * Math.sin(t * 0.9); hommeH.tete.cligne(clin(t, [35.6])); lui.updateMatrixWorld(true); hommeH.tete.oriente(); }
  portraitH.visible = auraH.visible = t >= T.lui && t < T.regard;
  if (portraitH.visible) { const c = clin(t, [T.lui + 1.6, T.lui + 4]); yeuxH.forEach(y => { y.ouvert.visible = !c; y.ferme.visible = c; }); portraitH.rotation.z = -0.035 + 0.02 * Math.sin((t - T.lui) * 0.7); auraH.rotation.z = -t * 0.02; }
  // Son regard : battements de cils lents, paupières mi-closes
  grosPlan.visible = t >= T.regard && t < T.approche;
  if (grosPlan.visible) {
    tempsC.value = t; const lent = (a, d) => Math.max(0, 1 - Math.abs(t - a) / d), mi = 0.27 * doux(borne(t, [T.yeux + 3.4, T.yeux + 4.6]));
    const k = Math.max(mi, lent(T.regard + 1.7, 0.34), lent(T.yeux + 1.6, 0.42), lent(T.regard, 0.9)), n = Math.min(4, Math.round(k * 4.4)); paupieres.forEach((g, i) => { g.visible = i === n; });
    grosPlan.rotation.z = 0.05 + 0.02 * Math.sin((t - T.regard) * 0.6);
  }
  // L'étreinte : ils se rapprochent, les lèvres se touchent
  etreinte.visible = auraE.visible = t >= T.etreinte;
  if (etreinte.visible) {
    tempsC.value = t; const u = doux(borne(t, [T.etreinte, T.etreinte + 3])), v = doux(borne(t, [T.etreinte + 3.4, T.baiser])), ecart = 0.42 * (1 - u) + 0.075 * (1 - v) + 0.004, vie = 0.006 * Math.sin(t * 1.5);
    elleE.position.x = -ecart; luiE.position.x = ecart; elleE.position.y = vie; luiE.position.y = -vie; elleE.rotation.z = 0.02 * v; luiE.rotation.z = 0.02 * v;
    auraE.rotation.z = t * 0.015;
  }
  vers.forEach((p, i) => p.classList.toggle('visible', t >= VERS[i]));
  // Elle : respiration, pied qui se balance, puis s'immobilise quand on frappe
  const alerte = doux(borne(t, [T.toc + 0.7, T.toc + 1.1]));
  buste3.scale.set(1, 1 + 0.004 * Math.sin(t * 1.7), 1);
  piedLibre.rotation.x = 0.035 * Math.sin(t * 2.4) * (1 - alerte);
  cou.rotation.set(0.02 * Math.sin(t * 1.1), 0, mix(0.07 + 0.03 * Math.sin(t * 0.6), -0.06, alerte));
  const deFace = t > T.toc + 0.53; teteFace.visible = deFace; tete34.visible = !deFace; // elle se tourne pendant un battement de cils
  for (const f of [femmeM, femme34]) { f.tete.cligne(clin(t, [2.8, 5.9, 14.6, T.toc + 0.45])); f.tete.oriente(); }
  portrait.visible = t >= T.portrait && t < T.levres;
  if (portrait.visible) { const c = clin(t, [T.portrait + 1.3, T.portrait + 4.1]); yeuxP.forEach(y => { y.ouvert.visible = !c; y.ferme.visible = c; }); portrait.rotation.z = 0.045 + 0.02 * Math.sin((t - T.portrait) * 0.7); }
  aura.visible = portrait.visible; aura.rotation.z = t * 0.02;
  bouche3.visible = t >= T.levres && t < T.toc;
  if (bouche3.visible) { const s = doux(borne(t, [T.levres + 0.8, T.levres + 2])); contour3.pose(s); fondNu(s, 1); nu.o.visible = false; fondPeint(s, 1); peint.pose(s, 1); lueur.pose(s); }
  toile.style.opacity = accueil.hidden ? Math.max(1 - borne(t, [0, 1.4]), doux(borne(t, [T.efface, T.fin - 0.3]))) : 0;
  scene.updateMatrixWorld(); renderer.render(scene, camera);
}
function dimensionne() {
  const hauteur = innerHeight, largeur = Math.min(innerWidth, Math.round(hauteur * 16 / 9)), dpr = Math.min(devicePixelRatio, 2);
  renderer.setPixelRatio(dpr); renderer.setSize(largeur, hauteur); ecran.value.set(largeur * dpr, hauteur * dpr); camera.aspect = largeur / hauteur;
  const demi = Math.tan(20 * Math.PI / 180); champ = 2 * Math.atan(Math.max(demi, demi * 1.15 / camera.aspect)) * 180 / Math.PI;
}

// ---------- Musique : ballade lente, balais, contrebasse, piano et saxophone, calculée par le navigateur ----------
let audio = null, minuterie = 0;
function joueMusique() {
  if (!window.AudioContext) return;
  clearInterval(minuterie); audio?.close().catch(() => {});
  const ctx = audio = new AudioContext(), t0 = ctx.currentTime + 0.05, hz = n => 440 * 2 ** ((n - 69) / 12), NOIRE = 60 / 66, file = [];
  ctx.resume().catch(() => {});
  const gain = (v, vers) => { const g = ctx.createGain(); g.gain.value = v; g.connect(vers); return g; };
  const filtre = (type, f, q, vers) => { const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; b.connect(vers); return b; };
  const sortie = gain(0.4, ctx.destination), colle = ctx.createDynamicsCompressor(); colle.connect(sortie);
  sortie.gain.setValueAtTime(0.4, t0 + T.efface); sortie.gain.linearRampToValueAtTime(0, t0 + T.fin - 0.05);
  const piano = filtre('lowpass', 1500, 0.3, colle), sax = filtre('lowpass', 1150, 1.6, colle), aigu = filtre('highpass', 5000, 0.4, colle), medium = filtre('bandpass', 1100, 0.8, colle), grave = filtre('lowpass', 420, 0.8, colle);
  const bruit = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate), grains = bruit.getChannelData(0); for (let i = 0; i < grains.length; i++) grains[i] = Math.random() * 2 - 1;
  const prevu = (d, f) => file.push([d, f]);
  const note = (d, l, n, force, vers, { type = 'triangle', monte = 0.006, vers2 = n, vibre = 0 } = {}) => prevu(d, () => {
    const o = ctx.createOscillator(), g = gain(0, vers), a = t0 + d; o.type = type; o.frequency.setValueAtTime(hz(n), a); if (vers2 !== n) o.frequency.exponentialRampToValueAtTime(hz(vers2), a + l);
    if (vibre) { const v = ctx.createOscillator(), h = gain(0, o.frequency); h.gain.setValueAtTime(0, a); h.gain.linearRampToValueAtTime(hz(n) * 0.011, a + l * 0.7); v.frequency.value = 5; v.connect(h); v.start(a); v.stop(a + l); }
    g.gain.setValueAtTime(0, a); g.gain.linearRampToValueAtTime(force, a + monte); g.gain.setTargetAtTime(0, a + (vibre ? l * 0.72 : monte), vibre ? l * 0.13 : l * 0.4);
    o.connect(g); o.start(a); o.stop(a + l + 0.05); o.onended = () => g.disconnect();
  });
  const souffle = (d, l, force, vers, monte = 0) => prevu(d, () => { const s = ctx.createBufferSource(), g = gain(0, vers), a = t0 + d; s.buffer = bruit; s.loop = true; if (monte) { g.gain.setValueAtTime(0.0001, a); g.gain.linearRampToValueAtTime(force, a + monte); } else g.gain.setValueAtTime(force, a); g.gain.exponentialRampToValueAtTime(0.0005, a + l); s.connect(g); s.start(a); s.stop(a + l); s.onended = () => g.disconnect(); });
  // Une mesure par accord, en la mineur
  const GRILLE = [[45, 60, 64, 67, 71], [50, 60, 65, 69, 76], [43, 59, 65, 69, 76], [48, 59, 64, 67, 74], [41, 57, 64, 67, 72], [47, 57, 62, 65, 69], [40, 56, 62, 65, 71], [45, 60, 64, 67, 71]];
  const CHANT = [[1, 76, 1.4], [2.5, 74, 0.5], [3, 72, 2.4], [5.5, 74, 0.5], [6, 77, 1.8], [8, 76, 1.4], [9.5, 74, 0.5], [10, 71, 1.8], [12, 72, 0.9], [13, 71, 0.9], [14, 67, 1.9], [16.5, 69, 0.5], [17, 72, 0.9], [18, 76, 1.9], [20, 74, 1.4], [21.5, 72, 0.5], [22, 69, 1.8], [24, 68, 1.4], [25.5, 71, 0.5], [26, 74, 1.9], [28, 72, 0.9], [29, 71, 0.5], [29.5, 69, 2.5]];
  const muet = d => d > T.toc - 0.1 && d < T.porte + 0.6;
  for (let i = 0; i * NOIRE < T.fin - 0.3; i++) {
    const d = i * NOIRE; if (muet(d)) continue; const [b, ...ac] = GRILLE[Math.floor(i / 4) % 8], tps = i % 4;
    if (tps % 2 === 0) note(d, 1.3, b - 12 + (tps ? 7 : 0), 0.8, grave);
    if (tps === 0) ac.forEach((n, j) => note(d + j * 0.045, 2.6, n, 0.13, piano)); if (tps === 2) ac.slice(1).forEach(n => note(d + 0.3, 1.3, n, 0.07, piano));
    souffle(d, 0.62, 0.05, aigu, 0.22); if (tps % 2) souffle(d, 0.2, 0.07, aigu);
  }
  for (const tour of [0, 1, 2, 3]) for (const [q, n, l] of CHANT) { const d = (q + tour * 32) * NOIRE; if (d > T.fin - 2) continue; if (muet(d) || muet(d + l * NOIRE)) continue; note(d, l * NOIRE * 1.05, n - 12, 0.4, sax, { type: 'sawtooth', monte: 0.09, vibre: 1 }); }
  // On frappe : trois coups ; loquet et porte ; crépitement du feu
  for (const e of [0.1, 0.42, 0.74]) { note(T.toc + e, 0.14, 45, 1.2, colle, { type: 'sine', vers2: 36 }); souffle(T.toc + e, 0.05, 0.5, medium); }
  note(T.ouvre[0] - 0.12, 0.05, 74, 0.35, medium, { type: 'square' }); souffle(T.ouvre[0] - 0.12, 0.06, 0.3, medium);
  for (const k of [0.1, 0.3, 0.5, 0.7, 0.9]) { const d = mix(...T.entre, k); note(d, 0.12, 43, 0.5, colle, { type: 'sine', vers2: 33 }); souffle(d, 0.05, 0.22, medium); }
  for (let i = 0; i < 7; i++) { const d = mix(T.approche, T.etreinte, (i + 0.5) / 7); note(d, 0.12, 43, 0.5, colle, { type: 'sine', vers2: 33 }); souffle(d, 0.05, 0.22, medium); }
  for (let i = 0; i < 46; i++) souffle(hasard() * T.bottes, 0.02 + hasard() * 0.03, 0.1 + hasard() * 0.14, medium);
  file.sort((a, b) => a[0] - b[0]);
  let suivant = 0; const programme = () => { while (suivant < file.length && t0 + file[suivant][0] < ctx.currentTime + 1.5) file[suivant++][1](); if (suivant === file.length) clearInterval(minuterie); };
  programme(); minuterie = setInterval(programme, 250);
}

// ?t=3.2 fige l'animation à l'instant donné
const fige = new URLSearchParams(location.search).get('t'), accueil = document.getElementById('accueil'), revoir = document.getElementById('revoir');
let debut = null, instant = 0;
function boucle(maintenant) {
  debut ??= maintenant; instant = Math.min((maintenant - debut) / 1000, T.fin); dessine(instant);
  if (instant < T.fin) requestAnimationFrame(boucle); else revoir.hidden = false;
}
const lance = () => { accueil.hidden = revoir.hidden = true; debut = null; joueMusique(); requestAnimationFrame(boucle); };
addEventListener('resize', () => { dimensionne(); dessine(instant); });
revoir.addEventListener('click', lance); document.getElementById('demarrer').addEventListener('click', lance);
if (fige !== null) accueil.hidden = true;
dimensionne(); dessine(instant = Number(fige ?? 0));
