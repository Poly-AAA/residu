// Modèles en blocs : en 3D dans le monde, en petite image sur les écrans
import * as THREE from 'three/webgpu';
import { boxGeo } from './world.js';
import { couleur } from './objets.js';
import { MODELES } from './contenu.js';
import { ARSENAL } from './arsenal.js';

const roche = c => [
    [0, 0, 0, 0.3, 0.2, 0.26, 0, 20, 8, c],
    [0.12, 0.03, 0.08, 0.16, 0.18, 0.16, 12, 0, 20, c],
    [-0.12, -0.02, -0.06, 0.16, 0.13, 0.18, 0, 40, 0, '#5a3119'],
  ],
  teinte = (id, c, k) => MODELES[id].map((b, i) => [...b.slice(0, 9), k.includes(i) ? c : b[9]]);
// Objets sans modèle dessiné : on part d'une forme proche
const BASE = {
  FER: () => roche('#7d5344'),
  CUIVRE: () => roche('#b8662f'),
  CRISTAL: () => [
    [0, 0.02, 0, 0.09, 0.3, 0.09, 0, 20, 12, '#d9c08a'],
    [0.08, -0.03, 0.03, 0.07, 0.2, 0.07, 10, 0, -24, '#c9a868'],
    [-0.07, -0.04, 0.02, 0.06, 0.17, 0.06, 0, 0, 28, '#d9c08a'],
    [0, -0.12, 0, 0.24, 0.06, 0.18, 0, 0, 0, '#5a3119'],
  ],
  ACIER: () => [
    [0, 0, 0, 0.34, 0.07, 0.12, 0, 0, 0, '#8d7f72'],
    [0.02, 0.07, 0.01, 0.3, 0.07, 0.11, 0, 12, 0, '#7a6d62'],
  ],
  PLAQUE: () => [
    [0, 0, 0, 0.38, 0.03, 0.3, 0, 0, 0, '#6b4a35'],
    [0.02, 0.03, 0.01, 0.34, 0.03, 0.26, 0, 9, 0, '#7d5a42'],
    [0.12, 0.05, 0.08, 0.03, 0.02, 0.03, 0, 0, 0, '#a58a70'],
  ],
  CABLE: () => teinte('CORDE', '#4a3d34', [0, 1, 2, 3]).map(b => b),
  CELLULE: () => teinte('PILE', '#e0b04a', [0]).map(b => [b[0] * 2, b[1] * 2, b[2] * 2, b[3] * 2, b[4] * 2, b[5] * 2, 0, 0, 0, b[9]]),
  ESSENCE: () => teinte('BIDON', '#a8481c', [0, 1]),
  BALLES: () =>
    [-0.06, 0, 0.06].map(x => [x, 0, 0, 0.035, 0.12, 0.035, 0, 0, 0, '#b8863f']).concat([[0, -0.07, 0, 0.2, 0.04, 0.08, 0, 0, 0, '#6b5338']]),
  CARREAU: () =>
    [-0.05, 0, 0.05].flatMap(x => [
      [x, 0, 0, 0.02, 0.02, 0.36, 0, 0, 0, '#6b5338'],
      [x, 0, -0.19, 0.035, 0.035, 0.05, 0, 0, 45, '#6a665e'],
      [x, 0.02, 0.15, 0.008, 0.05, 0.07, 0, 0, 0, '#8a7e68'],
    ]),
  PISTOLET: () => [
    [0, 0.03, -0.08, 0.05, 0.06, 0.34, 0, 0, 0, '#6a665e'],
    [0, 0, 0.06, 0.06, 0.07, 0.12, 0, 0, 0, '#7d4a2e'],
    [0, -0.08, 0.1, 0.05, 0.17, 0.08, -17, 0, 0, '#5a4530'],
  ],
  FUSIL_SCIE: () => [
    [-0.02, 0.03, -0.18, 0.035, 0.04, 0.48, 0, 0, 0, '#6a665e'],
    [0.02, 0.03, -0.18, 0.035, 0.04, 0.48, 0, 0, 0, '#55524c'],
    [0, 0, 0.08, 0.08, 0.08, 0.16, 0, 0, 0, '#7d4a2e'],
    [0, -0.06, 0.24, 0.05, 0.12, 0.22, -28, 0, 0, '#5a4530'],
  ],
  CARABINE: () => [
    [0, 0.03, -0.3, 0.03, 0.03, 0.8, 0, 0, 0, '#6a665e'],
    [0, 0, -0.12, 0.055, 0.055, 0.5, 0, 0, 0, '#6b5338'],
    [0, 0.01, 0.16, 0.06, 0.07, 0.18, 0, 0, 0, '#7d4a2e'],
    [0, -0.04, 0.38, 0.05, 0.12, 0.28, 7, 0, 0, '#5a4530'],
  ],
  AUTOMATIQUE: () => [
    [0, 0, 0, 0.07, 0.1, 0.5, 0, 0, 0, '#3e3b37'],
    [0, 0, -0.38, 0.05, 0.06, 0.34, 0, 0, 0, '#55524c'],
    [0, -0.12, -0.08, 0.045, 0.18, 0.09, 10, 0, 0, '#6e3e28'],
    [0, -0.02, 0.32, 0.055, 0.11, 0.2, 0, 0, 0, '#3e3b37'],
  ],
  EAU: () => teinte('GOURDE', '#5c7f86', [0]),
  EAU_BOUILLIE: () => teinte('DESINFECTANT', '#7f9698', [0]),
  EAU_FILTREE: () => teinte('DESINFECTANT', '#a9bcbb', [0]),
  INFUSION: () => teinte('BOUILLON', '#7a6f3a', [1]).slice(0, 2),
  JUS_PLANTE: () => teinte('DESINFECTANT', '#7d8248', [0]),
};
const cache = {};
export const forme = id => (cache[id] ||= MODELES[id] || BASE[id]?.() || ARSENAL[id]?.blocs || roche(couleur(id)));

// Un seul maillage par modèle, couleurs dans les sommets
const M = new THREE.Matrix4(),
  P = new THREE.Vector3(),
  S = new THREE.Vector3(),
  Q = new THREE.Quaternion(),
  E = new THREE.Euler(),
  K = new THREE.Color(),
  D = Math.PI / 180;
export function fusion(blocs, clair = 1.5) {
  const n = blocs.length,
    v = boxGeo.attributes.position.count,
    pos = new Float32Array(n * v * 3),
    nor = new Float32Array(n * v * 3),
    col = new Float32Array(n * v * 3),
    ix = [];
  blocs.forEach((b, i) => {
    M.compose(P.set(b[0], b[1], b[2]), Q.setFromEuler(E.set(b[6] * D, b[7] * D, b[8] * D)), S.set(b[3], b[4], b[5]));
    const N = new THREE.Matrix3().getNormalMatrix(M);
    K.set(b[9]).multiplyScalar(clair);
    for (let j = 0; j < v; j++) {
      P.fromBufferAttribute(boxGeo.attributes.position, j)
        .applyMatrix4(M)
        .toArray(pos, (i * v + j) * 3);
      P.fromBufferAttribute(boxGeo.attributes.normal, j)
        .applyMatrix3(N)
        .normalize()
        .toArray(nor, (i * v + j) * 3);
      K.toArray(col, (i * v + j) * 3);
    }
    for (const q of boxGeo.index.array) ix.push(q + i * v);
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setIndex(ix);
  g.computeBoundingBox();
  return g;
}
export const matiere = new THREE.MeshLambertNodeMaterial({ vertexColors: true });
const geos = {};
// Maillage posé au sol, agrandi pour rester lisible en gros pixels
export function maille(id) {
  const g = (geos[id] ||= fusion(forme(id))),
    s = g.boundingBox.getSize(P),
    m = Math.max(s.x, s.y, s.z),
    o = new THREE.Mesh(g, matiere);
  o.scale.setScalar(Math.min(0.85, Math.max(0.34, m * 1.7)) / m);
  o.castShadow = true;
  return o;
}

// Petite image vue de trois quarts
const FACES = [
    [[0, 1, 3, 2], 0.8],
    [[4, 5, 7, 6], 1],
    [[0, 1, 5, 4], 0.6],
    [[2, 3, 7, 6], 1.5],
    [[0, 2, 6, 4], 1.1],
    [[1, 3, 7, 5], 0.95],
  ],
  A = 48 * D,
  B = 26 * D,
  images = {};
export function image(id, T = 36) {
  const k = id + T;
  if (images[k]) return images[k];
  const c = document.createElement('canvas');
  c.width = c.height = T;
  const x = c.getContext('2d'),
    F = [],
    pts = [];
  for (const b of forme(id)) {
    M.compose(P.set(b[0], b[1], b[2]), Q.setFromEuler(E.set(b[6] * D, b[7] * D, b[8] * D)), S.set(b[3], b[4], b[5]));
    const q = [];
    for (let i = 0; i < 8; i++) {
      P.set(i & 4 ? 0.5 : -0.5, i & 2 ? 0.5 : -0.5, i & 1 ? 0.5 : -0.5).applyMatrix4(M);
      const X = P.x * Math.cos(A) + P.z * Math.sin(A),
        Z = -P.x * Math.sin(A) + P.z * Math.cos(A);
      q.push([X, P.y * Math.cos(B) - Z * Math.sin(B), P.y * Math.sin(B) + Z * Math.cos(B)]);
    }
    pts.push(...q);
    const n = parseInt(b[9].slice(1), 16);
    for (const [f, l] of FACES) {
      const p = f.map(i => q[i]);
      F.push([p.reduce((a, r) => a + r[2], 0), p, [n >> 16, (n >> 8) & 255, n & 255].map(v => Math.min(255, v * l * 1.35) | 0)]);
    }
  }
  const x0 = Math.min(...pts.map(p => p[0])),
    x1 = Math.max(...pts.map(p => p[0])),
    y0 = Math.min(...pts.map(p => p[1])),
    y1 = Math.max(...pts.map(p => p[1])),
    s = (T - 4) / Math.max(x1 - x0, y1 - y0);
  F.sort((a, b) => a[0] - b[0]);
  for (const [, p, r] of F) {
    x.fillStyle = `rgb(${r})`;
    x.beginPath();
    p.forEach(([a, b], i) => x[i ? 'lineTo' : 'moveTo'](T / 2 + (a - (x0 + x1) / 2) * s, T / 2 - (b - (y0 + y1) / 2) * s));
    x.fill();
  }
  return (images[k] = c);
}
