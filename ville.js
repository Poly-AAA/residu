// La première ville : tôle, toile et conteneurs, sur le sol plat sous la colonne de lumière
import * as THREE from 'three/webgpu';
import RAPIER from 'rapier';
import { ground, boxGeo } from './world.js';
import { fusion, matiere } from './formes.js';
import { BATIMENTS } from './batiments.js';
import { rnd, V3, partage } from './base.js';
import { FOYERS } from './semaine.js';

const ROUILLE = '#7d4a2e',
  TOLE = '#6a665e',
  BRUN = '#6e3e28',
  BOIS = '#6b5338',
  SOMBRE = '#3e3b37',
  TOILE = '#a08a62',
  OS = '#a39680';
// Murs avec une porte au milieu de l'avant (vers -z)
function coque(w, d, h, c1, c2, toit, porte = 1.6) {
  const e = 0.14,
    f = (w - porte) / 2;
  return [
    [0, h / 2, d / 2, w, h, e, 0, 0, 0, c1],
    [-w / 2, h / 2, 0, e, h, d, 0, 0, 0, c2],
    [w / 2, h / 2, 0, e, h, d, 0, 0, 0, c1],
    [-(porte + f) / 2, h / 2, -d / 2, f, h, e, 0, 0, 0, c2],
    [(porte + f) / 2, h / 2, -d / 2, f, h, e, 0, 0, 0, c1],
    [0, h - 0.2, -d / 2, porte, 0.4, e, 0, 0, 0, SOMBRE],
    [0, h + 0.06, 0, w + 0.5, 0.12, d + 0.6, 0, 0, 0, toit],
    // Bavettes de tôle, pour casser les murs lisses
    [-w * 0.27, h * 0.55, -d / 2 - 0.08, w * 0.16, h * 0.5, 0.05, 0, 0, 3, ROUILLE],
    [w * 0.36, h * 0.35, -d / 2 - 0.08, w * 0.14, h * 0.4, 0.05, 0, 0, -4, TOLE],
  ];
}
const comptoir = (z, w = 3.2) => [
  [0, 0.5, z, w, 1, 0.7, 0, 0, 0, BOIS],
  [0, 1.03, z, w + 0.2, 0.08, 0.85, 0, 0, 0, BRUN],
];
const rayon = (x, z, r = 0) => [
  [x, 1.1, z, r ? 0.4 : 1.8, 2.1, r ? 1.8 : 0.4, 0, 0, 0, '#4a3626'],
  [x, 0.9, z - (r ? 0 : 0.12), r ? 0.5 : 1.5, 0.3, r ? 1.5 : 0.35, 0, 0, 0, TOILE],
  [x, 1.5, z - (r ? 0 : 0.12), r ? 0.5 : 1.3, 0.26, r ? 1.3 : 0.35, 0, 0, 0, TOLE],
];
const toile = (w, z, h) => [
  [0, h, z, w, 0.06, 2, -9, 0, 0, TOILE],
  [-w / 2 + 0.1, h / 2 - 0.1, z - 0.9, 0.09, h - 0.2, 0.09, 0, 0, 0, BOIS],
  [w / 2 - 0.1, h / 2 - 0.1, z - 0.9, 0.09, h - 0.2, 0.09, 0, 0, 0, BOIS],
];
// Angle sur l'anneau, 0 : au sud. L'entrée est au nord-sud côté désert
export const PLAN = [
  {
    id: 'bar',
    nom: 'BAR',
    a: 2.5,
    l: [-2.6, -4.1],
    blocs: [...coque(8.4, 7, 3, ROUILLE, BRUN, SOMBRE), ...comptoir(1.6, 4.4), ...rayon(-1, 3), ...rayon(1.4, 3), ...toile(5, -4.6, 2.6)],
  },
  {
    id: 'armurerie',
    nom: 'ARMURERIE',
    a: 1.65,
    l: [2.4, -3.4],
    blocs: [
      ...coque(6.6, 6, 2.9, SOMBRE, TOLE, BRUN),
      ...comptoir(0.9),
      ...rayon(-1.4, 2.6),
      ...rayon(1.4, 2.6),
      [-2.9, 1.6, 0, 0.1, 0.9, 2.4, 0, 0, 0, BOIS],
      [-2.8, 1.7, -0.4, 0.06, 0.08, 1.2, 0, 0, 0, SOMBRE],
      [-2.8, 1.4, 0.2, 0.06, 0.08, 1.1, 0, 0, 0, BRUN],
    ],
  },
  {
    id: 'garage',
    nom: 'GARAGE',
    a: 0.86,
    l: [-3.4, -4.3],
    blocs: [
      ...coque(9, 8, 3.8, TOLE, ROUILLE, SOMBRE, 4.2),
      ...comptoir(2.6, 2.4),
      ...rayon(-3, 3.2),
      [3, 0.5, 2, 1.4, 1, 1.8, 0, 8, 0, SOMBRE],
      [3, 1.1, 2, 0.8, 0.3, 1.2, 0, 8, 0, ROUILLE],
      [-3.6, 0.5, -0.6, 0.9, 1, 0.9, 0, 0, 0, BRUN],
      [3.8, 0.35, -1.5, 0.7, 0.7, 0.24, 0, 90, 0, '#2e2a26'],
      [3.8, 0.95, -1.5, 0.6, 0.5, 0.24, 0, 80, 0, '#2e2a26'],
    ],
  },
  {
    id: 'soigneur',
    nom: 'SOINS',
    a: -0.86,
    l: [2.2, -3.3],
    blocs: [...coque(6.4, 5.8, 2.8, '#8a7e68', TOILE, BRUN), ...comptoir(1.8, 2.4), ...rayon(1.6, 2.5)],
  },
  { id: 'auberge', nom: 'DORTOIR', a: -1.65, l: [-2.8, -3.4], blocs: [...coque(8, 6, 3, BRUN, TOLE, ROUILLE), ...comptoir(-0.5, 1.8)] },
  { id: 'prison', nom: 'PRISON', a: Math.PI, l: [2.4, -3.8], blocs: BATIMENTS.prison },
  { id: 'maison', nom: null, a: -2.5, l: [1.8, -3], blocs: [...coque(5.2, 5, 2.6, TOILE, ROUILLE, TOLE, 1.5)] },
];
// Deux passages de côté dans la palissade, vers les maisons
export const PORTES = [2.07, 6.283 - 1.24];
// La place : citerne, étals, palissade, tours de garde
const PLACE = [
  [-6, 2.6, -5, 3, 2.4, 3, 0, 0, 0, TOLE],
  [-7.2, 0.7, -6.2, 0.2, 1.4, 0.2, 0, 0, 0, SOMBRE],
  [-4.8, 0.7, -6.2, 0.2, 1.4, 0.2, 0, 0, 0, SOMBRE],
  [-7.2, 0.7, -3.8, 0.2, 1.4, 0.2, 0, 0, 0, SOMBRE],
  [-4.8, 0.7, -3.8, 0.2, 1.4, 0.2, 0, 0, 0, SOMBRE],
  [-6, 3.88, -5, 3.3, 0.16, 3.3, 0, 0, 0, ROUILLE],
  [-6, 1.2, -3.4, 0.14, 0.14, 0.5, 0, 0, 0, SOMBRE],
  [6.5, 0.9, -4.4, 3, 0.1, 1.1, 0, 0, 0, BOIS],
  [5.2, 0.45, -4.4, 0.12, 0.9, 0.9, 0, 0, 0, '#4a3626'],
  [7.8, 0.45, -4.4, 0.12, 0.9, 0.9, 0, 0, 0, '#4a3626'],
  [6.5, 2.4, -4.4, 3.4, 0.06, 2.2, 7, 0, 0, BRUN],
  [5, 1.2, -3.5, 0.08, 2.4, 0.08, 0, 0, 0, BOIS],
  [8, 1.2, -3.5, 0.08, 2.4, 0.08, 0, 0, 0, BOIS],
  [5, 1.15, -5.4, 0.08, 2.3, 0.08, 0, 0, 0, BOIS],
  [8, 1.15, -5.4, 0.08, 2.3, 0.08, 0, 0, 0, BOIS],
  [6, 1.05, -4.4, 0.6, 0.2, 0.5, 0, 10, 0, TOILE],
  [7.1, 1.05, -4.3, 0.5, 0.22, 0.5, 0, -8, 0, ROUILLE],
];

export function ville(G) {
  const { scene, phys, feux, gb, me, climat } = G;
  const C = V3(8, ground(8, -180), -180),
    Y = V3(0, 1, 0),
    shops = {};
  function pose(blocs, p, a) {
    const m = new THREE.Mesh(fusion(blocs, 1.45), matiere);
    m.position.copy(p);
    m.rotation.y = a;
    m.castShadow = m.receiveShadow = true;
    scene.add(m);
    const qa = new THREE.Quaternion().setFromAxisAngle(Y, a),
      E = new THREE.Euler(),
      D = Math.PI / 180;
    for (const b of blocs) {
      if (b[3] * b[4] * b[5] < 0.05) continue;
      const q = new THREE.Quaternion().setFromEuler(E.set(b[6] * D, b[7] * D, b[8] * D)).premultiply(qa),
        c = V3(b[0], b[1], b[2]).applyQuaternion(qa).add(p);
      phys.createCollider(
        RAPIER.ColliderDesc.cuboid(b[3] / 2, b[4] / 2, b[5] / 2)
          .setTranslation(c.x, c.y, c.z)
          .setRotation(q),
      );
    }
    return m;
  }
  const repere = (p, a) => (x, z) => V3(x, 0, z).applyAxisAngle(Y, a).add(p);
  // Enseignes peintes à la main
  function enseigne(txt, p, a, ech = 1) {
    const c = document.createElement('canvas');
    c.width = 96;
    c.height = 24;
    const x = c.getContext('2d');
    x.fillStyle = '#4a3626';
    x.fillRect(0, 0, 96, 24);
    x.strokeStyle = '#7d4a2e';
    x.strokeRect(1.5, 1.5, 93, 21);
    x.font = '20px VT323, monospace';
    x.textAlign = 'center';
    x.fillStyle = '#e0c89a';
    x.fillText(txt, 48, 18);
    const t = new THREE.CanvasTexture(c);
    t.magFilter = t.minFilter = THREE.NearestFilter;
    t.generateMipmaps = false;
    t.colorSpace = THREE.SRGBColorSpace;
    const o = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 0.9), new THREE.MeshLambertNodeMaterial({ map: t, side: THREE.DoubleSide }));
    o.position.copy(p);
    o.rotation.y = a + Math.PI;
    o.scale.setScalar(ech);
    scene.add(o);
  }
  const lampes = [];
  for (const s of PLAN) {
    const R = 18.5,
      p = V3(C.x + Math.sin(s.a) * R, 0, C.z + Math.cos(s.a) * R);
    p.y = ground(p.x, p.z);
    pose(s.blocs, p, s.a);
    const en = repere(p, s.a),
      h = s.blocs[0][4],
      d = s.blocs[1][5];
    if (s.nom) enseigne(s.nom, en(0, -d / 2 - 0.2).setY(p.y + h + 0.55), s.a);
    lampes.push(en(s.l[0], s.l[1]).setY(p.y + 2.1));
    shops[s.id] = { ...s, p, en, type: 'BOUTIQUE', n: s.nom || 'MAISON', d };
  }
  pose(PLACE, C, 0);
  // Barreaux de la prison : la cellule de gauche s'ouvre, celle de droite non
  const S = shops.prison,
    grille = [
      [0.87, 0.1, 0, 1.74, 0.1, 0.09, 0, 0, 0, SOMBRE],
      [0.87, 1.5, 0, 1.74, 0.1, 0.09, 0, 0, 0, SOMBRE],
      [0.87, 2.9, 0, 1.74, 0.1, 0.09, 0, 0, 0, SOMBRE],
    ].concat(
      Array.from({ length: 7 }, (_, i) => [0.06 + i * 0.27, 1.5, 0, 0.055, 2.9, 0.055, 0, 0, 0, '#55524c']),
      [[1.55, 1.3, -0.06, 0.2, 0.3, 0.08, 0, 0, 0, ROUILLE]],
    ),
    barreaux = x => {
      const m = new THREE.Mesh(fusion(grille, 1.45), matiere);
      m.position.copy(S.en(x, -0.3));
      m.rotation.y = S.a;
      m.castShadow = true;
      scene.add(m);
      const c = S.en(x + 0.87, -0.3);
      return {
        m,
        col: phys.createCollider(
          RAPIER.ColliderDesc.cuboid(0.87, 1.5, 0.06)
            .setTranslation(c.x, c.y + 1.5, c.z)
            .setRotation(new THREE.Quaternion().setFromAxisAngle(Y, S.a)),
        ),
      };
    },
    cellule = barreaux(-3.82);
  barreaux(2.08);
  // Hors les murs : un entrepôt et une maison riche, là où le sol est plat
  const dehors = [];
  for (const [id, nom, l] of [
    ['entrepot', 'ENTREPÔT', [3.6, -4.4]],
    ['maison_riche', null, [2, -4.4]],
  ]) {
    let mieux = null;
    for (let R = 37; R < 62 && !(mieux?.[0] < 0.5); R += 3)
      for (let k = 0; k < 40; k++) {
        const a = k * 0.157;
        if (Math.min(a, 6.283 - a) < 0.42) continue;
        const x = C.x + Math.sin(a) * R,
          z = C.z + Math.cos(a) * R;
        if (dehors.some(q => Math.hypot(q.p.x - x, q.p.z - z) < 26) || Math.hypot(x, z) > 262) continue;
        const y = ground(x, z);
        let e = 0;
        for (let i = 0; i < 12; i++) {
          const X = x + Math.cos(i * 0.524) * (i % 2 ? 6 : 3.4),
            Z = z + Math.sin(i * 0.524) * (i % 2 ? 6 : 3.4);
          e = Math.max(e, Math.abs(ground(X, Z) - y), G.env.floor(X, ground(X, Z) + 7, Z) > ground(X, Z) + 0.05 ? 9 : 0);
        }
        if (!mieux || e < mieux[0]) mieux = [e, x, z, a, y];
      }
    const [e, x, z, a, y] = mieux,
      p = V3(x, y + 0.02, z),
      b = BATIMENTS[id],
      en = repere(p, a);
    // Un socle, pour que le bas des murs ne flotte pas sur la pente
    pose([...b, [0, -0.55, 0, b[0][3], 1.1, b[1][5] + 0.4, 0, 0, 0, SOMBRE]], p, a);
    if (nom) enseigne(nom, en(0, -b[1][5] / 2 - 0.3).setY(p.y + b[0][4] + 0.6), a);
    lampes.push(en(...l).setY(p.y + 2.1));
    const q = { id, p, en, a, e };
    dehors.push(q);
    shops[id] = q;
  }
  // Une maison par famille, en quartier autour de la palissade, la porte vers la ville
  const cases = [];
  FOYERS.filter(f => !f.ou).forEach((f, n) => {
    let mieux = null;
    for (let R = 35; R < 54; R += 2.5)
      for (let k = 0; k < 84; k++) {
        const a = k * 0.0748;
        // On garde les routes nord et sud, et le passage des portes de côté
        if (Math.min(a, 6.283 - a) < 0.3 || Math.abs(a - Math.PI) < 0.14) continue;
        const x = C.x + Math.sin(a) * R,
          z = C.z + Math.cos(a) * R;
        if (Math.hypot(x, z) > 264 || dehors.some(q => Math.hypot(q.p.x - x, q.p.z - z) < (q.famille ? 10.5 : 13))) continue;
        const y = ground(x, z);
        let e = 0;
        for (let i = 0; i < 14; i++) {
          const r = i % 2 ? 4.4 : 2.6,
            X = x + Math.cos(i * 0.449) * r,
            Z = z + Math.sin(i * 0.449) * r;
          e = Math.max(e, Math.abs(ground(X, Z) - y), G.env.floor(X, ground(X, Z) + 7, Z) > ground(X, Z) + 0.05 ? 9 : 0);
        }
        const note = e * 14 + R * 0.12;
        if (!mieux || note < mieux[0]) mieux = [note, x, z, a, y, e];
      }
    const [, x, z, a, y, e] = mieux,
      p = V3(x, y + 0.02, z),
      T = [
        [TOILE, ROUILLE, TOLE],
        [BRUN, TOLE, SOMBRE],
        ['#8a7e68', BRUN, ROUILLE],
        [TOLE, TOILE, BRUN],
      ][n % 4],
      b = coque(6.2, 5.8, 2.7, ...T, 1.4),
      en = repere(p, a);
    pose(
      [
        ...b,
        [0, -0.55, 0, 6.2, 1.1, 6.2, 0, 0, 0, SOMBRE],
        ...toile(3.2, -3.7, 2.35),
        [0, -0.5, -3.45, 1.9, 0.6, 0.7, 0, 0, 0, BOIS],
        [0, -0.7, -4.05, 1.9, 0.6, 0.7, 0, 0, 0, BOIS],
      ],
      p,
      a,
    );
    enseigne(f.nom.toUpperCase(), en(0, -3.05).setY(p.y + 3.25), a, 0.62);
    lampes.push(en(1.9, -3.2).setY(p.y + 2));
    const q = { id: f.id, p, en, a, e, famille: f, type: 'MAISON', n: 'CHEZ ' + f.nom.toUpperCase() };
    dehors.push(q);
    cases.push(q);
    shops[f.id] = q;
  });
  // Coffres à forcer
  const coffres = [
    ['armurerie', 2.85, 2, 4, 1, 'armurerie'],
    ['bar', 3.55, 2.7, 3, 0, 'bar'],
    ['maison_riche', 0.6, 3.3, 4, 1, null],
    ['entrepot', -1.9, 3.3, 3, 0, null],
  ].map(([id, x, z, n, riche, chez]) => {
    const s = shops[id],
      p = s.en(x, z),
      corps = [
        [0, 0.24, 0, 0.8, 0.48, 0.55, 0, 0, 0, riche ? '#5c4330' : TOLE],
        [0, 0.24, -0.29, 0.86, 0.1, 0.04, 0, 0, 0, SOMBRE],
        [0, 0.34, -0.3, 0.14, 0.18, 0.05, 0, 0, 0, '#b8863f'],
      ];
    pose(corps, p, s.a);
    const g = new THREE.Group(),
      m = new THREE.Mesh(fusion([[0, 0.07, -0.28, 0.84, 0.14, 0.59, 0, 0, 0, riche ? BRUN : ROUILLE]], 1.45), matiere);
    g.position.copy(s.en(x, z + 0.27)).setY(p.y + 0.48);
    g.rotation.y = s.a;
    g.add(m);
    scene.add(g);
    return { p, m, n, riche, chez, t: 0 };
  });
  // Palissade de tôles autour, ouverte au sud et au nord
  {
    const L = [];
    let i = 0;
    for (let a = 0; a < 6.283; a += 0.098, i++) {
      const s = Math.min(Math.abs(a), Math.abs(a - 6.283));
      if (s < 0.17 || Math.abs(a - Math.PI) < 0.14 || Math.abs(a - PORTES[0]) < 0.09 || Math.abs(a - PORTES[1]) < 0.09) continue;
      const R = 25.6,
        x = Math.sin(a) * R,
        z = Math.cos(a) * R,
        y = ground(C.x + x, C.z + z) - C.y,
        h = 2 + ((i * 7) % 5) * 0.16;
      L.push([x, y + h / 2 - 0.4, z, 2.56, h, 0.1, 0, (a * 180) / Math.PI, ((i * 3) % 5) - 2, [ROUILLE, TOLE, BRUN, SOMBRE][(i * 5) % 4]]);
    }
    for (const s of [-1, 1]) {
      const x = s * 5.2,
        z = 25,
        y = ground(C.x + x, C.z + z) - C.y;
      for (const [u, v] of [
        [-0.9, -0.9],
        [0.9, -0.9],
        [-0.9, 0.9],
        [0.9, 0.9],
      ])
        L.push([x + u, y + 1.9, z + v, 0.16, 3.9, 0.16, 0, 0, 0, BOIS]);
      L.push(
        [x, y + 3.6, z, 2.3, 0.14, 2.3, 0, 0, 0, BRUN],
        [x, y + 4.1, z + 1.1, 2.3, 0.9, 0.08, 0, 0, 0, TOLE],
        [x, y + 5.6, z, 2.6, 0.1, 2.6, 0, 0, 0, ROUILLE],
        [x - 1, y + 4.6, z, 0.1, 2, 0.1, 0, 0, 0, BOIS],
        [x + 1, y + 4.6, z, 0.1, 2, 0.1, 0, 0, 0, BOIS],
      );
      lampes.push(V3(C.x + x, C.y + y + 3.3, C.z + z - 1.2));
    }
    pose(L, C, 0);
  }
  lampes.push(V3(C.x + 5, C.y + 2.2, C.z - 3.4), V3(C.x - 4.4, C.y + 2.4, C.z - 3.2));
  // Lanternes : chaudes la nuit, éteintes le jour
  const lm = new THREE.MeshBasicNodeMaterial({ color: '#ffb866' }),
    li = new THREE.InstancedMesh(boxGeo, lm, lampes.length),
    M = new THREE.Matrix4();
  lampes.forEach((p, i) => li.setMatrixAt(i, M.makeScale(0.2, 0.28, 0.2).setPosition(p)));
  scene.add(li);
  // Un feu permanent au milieu de la place
  {
    const g = new THREE.Group();
    g.position.set(C.x, C.y, C.z + 1);
    scene.add(g);

    const f = Array.from({ length: 7 }, (_, i) =>
      gb(g, new THREE.MeshBasicNodeMaterial({ color: i % 3 ? '#ff7a24' : '#ffd890' }), 0.1, 0.1, 0.1, 0, 0.2, 0),
    );
    feux.push({ g, f, t: 1e9, p: g.position, perm: true });
  }
  let la = false;
  function maj() {
    const d = Math.hypot(me.p.x - C.x, me.p.z - C.z);
    if (!la && d < 32) {
      la = true;
      G.say('La ville. Les boutiques sont autour du feu', 3);
    } else if (d > 60) la = false;
    lm.color.set('#ffb866').multiplyScalar(0.25 + climat.night * 0.9);
  }
  // Hauteur du sol, planchers des maisons compris
  const planchers = dehors.map(q => ({
    x: q.p.x,
    z: q.p.z,
    y: q.p.y,
    c: Math.cos(q.a),
    s: Math.sin(q.a),
    l: q.famille ? 3.1 : BATIMENTS[q.id][0][3] / 2,
    w: q.famille ? 3.1 : BATIMENTS[q.id][1][5] / 2 + 0.2,
  }));
  const sol = (x, z) => {
    const g = ground(x, z);
    for (const q of planchers) {
      const X = x - q.x,
        Z = z - q.z;
      if (X * X + Z * Z > 45) continue;
      if (Math.abs(X * q.c - Z * q.s) < q.l && Math.abs(X * q.s + Z * q.c) < q.w) return Math.max(g, q.y);
    }
    return g;
  };
  const F = {
    sol,
    cases,
    C,
    shops,
    maj,
    dehors,
    coffres,
    cellule: { ...cellule, ouvert: true },
    paquet() {
      const m = new THREE.Mesh(
        fusion(
          [
            [0, 0.16, 0, 0.5, 0.32, 0.36, 0, 0, 0, BOIS],
            [0, 0.17, 0, 0.53, 0.08, 0.39, 0, 0, 0, TOILE],
            [0, 0.17, 0, 0.09, 0.34, 0.39, 0, 0, 0, TOILE],
          ],
          1.45,
        ),
        matiere,
      );
      m.castShadow = true;
      m.visible = false;
      scene.add(m);
      return m;
    },
    dedans: p => Math.hypot(p.x - C.x, p.z - C.z) < 27,
    entree: V3(C.x, C.y, C.z + 27),
    rnd: () => V3(C.x + rnd(-9, 9), C.y, C.z + rnd(-9, 9)),
  };
  partage(G, {
    get villeJ() {
      return F;
    },
  });
}
