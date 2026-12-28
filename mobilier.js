// Les objets de la ville, tirés des packs PSX : posés une fois, dessinés en un seul maillage
import * as THREE from 'three/webgpu';
import { texture, uv, attribute, float, vec3, uniform } from 'three/tsl';
import RAPIER from 'rapier';
import { V3, clamp, partage } from './base.js';
import { ground } from './world.js';

const oct = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
let O = null,
  mat = null;
const nuit = uniform(0);
export async function chargeMobilier() {
  const D = await (await fetch('mobilier.json')).json(),
    n = D.couches.length,
    px = new Uint8Array(256 * 256 * 4 * n),
    cv = document.createElement('canvas');
  cv.width = cv.height = 256;
  const x = cv.getContext('2d', { willReadFrequently: true });
  x.imageSmoothingEnabled = false;
  const im = await Promise.all(D.couches.map(c => createImageBitmap(new Blob([oct(c)], { type: 'image/png' }))));
  im.forEach((b, i) => {
    x.drawImage(b, 0, 0, 256, 256);
    px.set(x.getImageData(0, 0, 256, 256).data, i * 256 * 256 * 4);
  });
  const t = new THREE.DataArrayTexture(px, 256, 256, n);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = t.minFilter = THREE.NearestFilter;
  t.needsUpdate = true;
  mat = new THREE.MeshLambertNodeMaterial({ side: THREE.DoubleSide });
  const c = attribute('teinte', 'vec4'),
    k = texture(t, uv()).depth(c.w.floor().toInt());
  mat.colorNode = k.rgb.mul(c.rgb);
  // Écrans, braises et verres : éclairés même la nuit
  mat.emissiveNode = k.rgb.mul(c.w.fract().mul(2)).mul(nuit.mul(0.8).add(0.35));
  O = {};
  for (const [id, o] of Object.entries(D.objets)) {
    const q = (s, T, d) => Float32Array.from(new T(oct(s).buffer), v => v / d),
      col = oct(o.col),
      T4 = new Float32Array(o.n * 4);
    for (let i = 0; i < o.n; i++) {
      for (let j = 0; j < 3; j++) T4[i * 4 + j] = (col[i * 4 + j] / 255) * 1.35;
      T4[i * 4 + 3] = (col[i * 4 + 3] >> 1) + (col[i * 4 + 3] & 1 ? 0.5 : 0.001);
    }
    O[id] = { n: o.n, d: o.d, pos: q(o.pos, Int16Array, 2000), nor: q(o.nor, Int8Array, 127), uv: q(o.uv, Int16Array, 2048), t: T4 };
  }
}
// Un objet seul, pour le mettre dans une main ou le bouger
export function seul(id, e = 1) {
  const o = O[id],
    g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(o.pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(o.nor, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(o.uv, 2));
  g.setAttribute('teinte', new THREE.BufferAttribute(o.t, 4));
  const m = new THREE.Mesh(g, mat);
  m.scale.setScalar(e);
  m.castShadow = true;
  return m;
}

// [objet, x, z, tour en degrés, hauteur, échelle]. x et z dans le repère du bâtiment, porte vers -z
const DEDANS = {
  bar: [
    ['table_ronde', -2.75, -1.2],
    ['chaise', -2.75, -2.1, 0],
    ['chaise', -2.75, -0.3, 180],
    ['table_ronde', 2.75, -1.2],
    ['chaise', 1.85, -1.2, 90],
    ['chaise', 3.6, -1.2, 270],
    ['soda_can', -2.6, -1.1, 0, 0.74, 1.4],
    ['soda_can', -2.95, -1.3, 40, 0.74, 1.4],
    ['soda_can', 2.9, -1, 10, 0.74, 1.4],
    ['lantern', 2.6, -1.35, 0, 0.74],
    ['crt_tv', 1.75, 1.6, 160, 1.07, 0.8],
    ['soda_can', -1.2, 1.5, 0, 1.07, 1.4],
    ['soda_can', -0.95, 1.6, 0, 1.07, 1.4],
    ['baril', -3.7, 2.9, 10],
    ['caisse2', 3.6, 0.5, 6, 0, 0.8],
    ['pot', -3.7, -3, 0, 0, 1.5],
    ['tabouret', 0, 3, 0],
  ],
  armurerie: [
    ['caisse1', 2.75, -2.4, 4],
    ['caisse2', 2.75, -1.4, -6],
    ['carton', 2.75, -2.3, 20, 0.85],
    ['baril', -2.8, -2.4, 0],
    ['tabouret', -2.6, -1.4, 0],
    ['combat_knife', -0.9, 0.85, 70, 1.07, 1.3],
    ['combat_knife', -0.5, 0.95, 100, 1.07, 1.3],
    ['lantern', 1.3, 0.9, 0, 1.07],
    ['tabouret', 0, 2.25, 0],
  ],
  garage: [
    ['baril', -4, -3.2, 0],
    ['baril', -3.35, -3.4, 30],
    ['caisse2', 4, -3.3, 8],
    ['crt_monitor', -0.8, 2.6, 180, 1.07],
    ['rotary_phone', 0.6, 2.6, 170, 1.07],
    ['office_chair', 0, 3.55, 180],
    ['road_cone', 3.9, 0.4, 0],
    ['road_cone', 3.5, 0.6, 0],
    ['carton', -3.7, 0.7, 12],
    ['carton', -3.7, 0.7, 40, 0.55],
  ],
  soigneur: [
    ['lit2', -2.35, 0.7, 180],
    ['iv_stand', -1.45, 1.2, 0],
    ['wheelchair', 2.4, -1.9, 230],
    ['herb_pot', -0.8, 1.8, 0, 1.07, 1.4],
    ['herb_pot', 0.9, 1.75, 60, 1.07, 1.2],
    ['water_cooler', 2.85, -0.3, 270],
    ['chevet', -2.8, -0.9, 90],
    ['lantern', -2.8, -0.9, 0, 0.6],
    ['tabouret', 0, 2.5, 0],
    ['chaise', 1.2, -2.3, 0],
  ],
  auberge: [
    ['lit1', -3.3, 1.9, 180],
    ['lit2', -1.7, 1.9, 180],
    ['lit1', 1.7, 1.9, 180],
    ['lit3', 3.3, 1.9, 180],
    ['tapis', 0, -1.7, 0, 0.02],
    ['rocking_chair', -3.2, -1.9, 60],
    ['horloge', 3.45, -2.3, 270],
    ['armoire', 3.55, -0.9, 180],
    ['chevet', -2.5, 2.6, 180, 0, 0.8],
    ['lantern', -2.5, 2.6, 0, 0.48],
    ['rotary_phone', 0.4, -0.5, 200, 1.07],
    ['tabouret', 0, 0.45, 0],
  ],
  prison: [
    ['crt_monitor', -0.5, 2.55, 180, 1],
    ['rotary_phone', 0.5, 2.5, 170, 1],
    ['office_chair', 0.4, 1.75, 0],
  ],
  maison: [
    ['lit3', -1.85, 1.35, 180],
    ['lit2', 1.8, 1.35, 180],
    ['teddy_bear', -1.85, 1.9, 200, 0.62],
    ['tapis', 0, -0.7, 0, 0.02, 0.85],
    ['meuble', -2.05, -1.7, 90],
    ['crt_tv', -2.05, -1.7, 90, 0.92, 0.8],
    ['chaise', 2, -1.6, 250],
  ],
  maison_riche: [
    ['lit1', -3.3, 2.6, 180],
    ['lit1', 3.3, 2.6, 180],
    ['chevet', -2.2, 3.3, 180],
    ['armoire', 3.95, 0.2, 180],
    ['horloge', -3.9, 0.4, 90],
    ['table', 0, 0.6, 90],
    ['chaise', 0, -0.5, 0],
    ['chaise', 0, 1.7, 180],
    ['canape', -3.7, -2, 0],
    ['tapis', -1.9, -2.2, 0, 0.02],
    ['buffet', 3.7, -2, 270],
    ['crt_tv', 3.7, -2, 270, 0.9],
    ['pot', 1.4, -3.4, 0, 0, 1.6],
  ],
  entrepot: [
    ['caisse1', -1.5, 2.9, 5],
    ['caisse2', -1.5, 2.9, 20, 0.85],
    ['carton', 1.9, -2.9, 10],
    ['carton', 2.4, -2.7, 40],
    ['baril', 4.2, 0.9, 0],
    ['baril', 4.2, 1.6, 40],
    ['baril', -4.3, 0.9, 0],
  ],
};
// Sur la place, dans le repère de la ville
const DEHORS = [
  ['campfire_pit', 0, 1, 0],
  ['banc', 0, 3.5, 0],
  ['banc', 1.9, 2.7, 0],
  ['banc', -1.9, 2.6, 0],
  ['banc', 1.5, -1.2, 0],
  ['banc', -1.4, -1.2, 0],
  // Tri de la ferraille
  ['caisse1', -10.3, 3.6, 10],
  ['caisse2', -10.4, 4.6, -5],
  ['caisse1', -10.3, 4.1, 24, 0.85],
  ['baril', -9.6, 5.6, 0],
  ['baril', -9, 6, 30],
  ['table', -9.6, 1.4, 90],
  ['carton', -9.1, 1.4, 12, 0.76, 0.7],
  ['crt_monitor', -10, 1.45, 100, 0.76],
  ['road_cone', -8.2, 5.6, 0],
  ['carton', -11, 2.6, 30],
  // Cuisine en plein air
  ['campfire_lit', 10.4, 4.6, 0],
  ['table', 9.6, 7.4, 60],
  ['banc', 8.7, 8, 0],
  ['banc', 10.6, 6.8, 0],
  ['banc', 9, 6.3, 0],
  ['meuble', 12.2, 5.4, 250],
  ['soda_can', 9.5, 7.2, 0, 0.76, 1.4],
  ['soda_can', 9.9, 7.5, 0, 0.76, 1.4],
  ['pot', 12.1, 4.2, 0, 0, 1.4],
  // Étal du marché
  ['carton', 5.3, -6.4, 12],
  ['carton', 5.9, -6.3, 40],
  ['caisse1', 8.9, -4.9, 6],
  ['carton', 8.9, -4.9, 30, 0.85, 0.8],
  // Jours de marché : deux tables de plus
  ['table', 10.6, -3.4, 0],
  ['carton', 10.5, -3, 10, 0.76, 0.6],
  ['herb_pot', 10.7, -3.7, 0, 0.76, 1.5],
  ['combat_knife', 10.3, -4, 60, 0.76, 1.3],
  ['table', 2.4, -7.3, 90],
  ['soda_can', 2, -7.2, 0, 0.76, 1.4],
  ['carton', 2.9, -7.3, 30, 0.76, 0.6],
  ['lantern', 2.4, -7.4, 0, 0.76],
  // Entrée et recoins
  ['signpost_multi', 3, 20.6, 200],
  ['baril', -6.9, 22.4, 0],
  ['baril', -7.5, 21.9, 0],
  ['caisse2', 7.2, 22.2, 12],
  ['payphone_booth', 4.2, -15.6, 0],
  ['saguaro_tall_a', 13, 31, 40, 0, 0.8],
  ['saguaro_tall_a', -16, 33, 160, 0, 0.62],
  ['joshua_tree_medium', -11, 29.5, 80, 0, 0.9],
  ['joshua_tree_medium', 28, 12, 10],
];
// Posés sur l'anneau, entre les bâtiments : [objet, angle, rayon, tour en plus, y, échelle]
const ANNEAU = [
  ['pickup_truck_rusty', 1.27, 18.6, 0],
  ['gas_pump_a', 0.6, 13.6, 180],
  ['fuel_pump_a', 1.12, 13.2, 180],
  ['car_wreck_rusty', 0.42, 22, 70],
  ['tent_dome', -1.24, 19.4, 180],
  ['campfire_lit', -1.24, 16.6, 0, 0, 0.8],
  ['caisse1', -1.13, 18.2, 10],
  ['conteneur', -2.07, 20, 0],
  ['caisse2', -2.02, 14.6, 12],
  ['caisse1', -2.09, 14.5, -8],
  ['carton', -2.05, 14.6, 30, 0.85],
  ['baril', -2.85, 17, 0],
  ['baril', -2.89, 17.6, 0],
  ['caisse2', -2.82, 18, 20],
  ['baril', 2.83, 17.5, 0],
  ['caisse1', 2.86, 18.6, 5],
  ['caisse2', 2.07, 17.6, 0],
  ['caisse1', 2.07, 18.6, 14],
  ['caisse1', 2.06, 18, 30, 0.85],
  ['baril', 2.12, 16.6, 0],
];

// Une maison de famille : autant de lits que de gens, une table, un coin cuisine, et des affaires à eux
const chez = (n, k) => [
  ['lit' + (1 + (k % 3)), -2.35, 1.65, 180],
  ...(n > 1 ? [['lit' + (1 + ((k + 1) % 3)), 2.35, 1.65, 180]] : [['armoire', 2.6, 1.6, 180]]),
  ...(n > 2
    ? [['lit' + (1 + ((k + 2) % 3)), 0, 1.65, 180]]
    : [
        ['chevet', -1.25, 2.4, 180, 0, 0.85],
        ['lantern', -1.25, 2.4, 0, 0.51],
      ]),
  ['table_ronde', 1.75, -1.25],
  ['chaise', 0.85, -1.25, 90],
  ['chaise', 1.75, -2.15, 0],
  ...(n > 2 ? [['tabouret', 2.6, -1.25, 0]] : []),
  ['soda_can', 1.6, -1.1, 0, 0.74, 1.4],
  ['meuble', -2.5, -1.5, 90],
  ['tapis', -0.4, -0.6, k * 30, 0.02, 0.8],
  [
    ['crt_tv', 'horloge', 'pot', 'crt_tv', 'buffet', 'herb_pot', 'crt_monitor', 'rotary_phone'][k % 8],
    ...(k % 8 === 1 ? [-2.6, -0.3, 90] : k % 8 === 2 ? [2.6, 0.1, 0, 0, 1.5] : k % 8 === 4 ? [-0.2, 2.45, 180] : [-2.5, -1.5, 80, 0.92, 0.8]),
  ],
  ...(k % 3 === 0 ? [['teddy_bear', 2.35, 2.1, 190, 0.62]] : []),
  // Devant la porte
  [['rocking_chair', 'banc', 'chaise', 'office_chair'][k % 4], 1.6, -3.9, 180],
  ['baril', -2.6, -3.5, k * 20],
  [['caisse1', 'carton', 'caisse2'][k % 3], -1.75, -3.5, k * 25],
  [['tent_dome', 'road_cone', 'baril', 'pot', 'caisse1'][k % 5], 4.4, 0.6, 90],
];

export function mobilier(G) {
  const { scene, phys, villeJ: V, climat, me } = G,
    C = V.C,
    Y = V3(0, 1, 0),
    lots = [];
  const D = Math.PI / 180;
  // Trop petits ou trop plats pour gêner le pas
  const mou = new Set([
    'soda_can',
    'tapis',
    'lantern',
    'combat_knife',
    'herb_pot',
    'rotary_phone',
    'crt_monitor',
    'crt_tv',
    'teddy_bear',
    'chaise',
    'tabouret',
    'banc',
    'office_chair',
    'rocking_chair',
    'road_cone',
    'campfire_lit',
  ]);
  function pose(id, p, a, e = 1) {
    const o = O[id];
    lots.push([o, p, a, e]);
    if (mou.has(id)) return;
    const f = /saguaro|joshua/.test(id) ? 0.16 : 0.5,
      h = (o.d[1] * e) / 2;
    phys.createCollider(
      RAPIER.ColliderDesc.cuboid(Math.max(0.05, o.d[0] * e * f - 0.02), h, Math.max(0.05, o.d[2] * e * f - 0.02))
        .setTranslation(p.x, p.y + h, p.z)
        .setRotation(new THREE.Quaternion().setFromAxisAngle(Y, a)),
    );
  }
  const meuble = (id, L) => {
    const s = V.shops[id];
    for (const [o, x, z, r = 0, y = 0, e = 1] of L) {
      const p = s.en(x, z);
      p.y = s.p.y + y;
      pose(o, p, s.a + r * D, e);
    }
  };
  V.cases.forEach((q, k) => (DEDANS[q.id] = chez(q.famille.qui.length, k)));
  for (const [id, L] of Object.entries(DEDANS)) meuble(id, L);
  for (const [o, x, z, r = 0, y = 0, e = 1] of DEHORS) {
    const p = V3(C.x + x, 0, C.z + z);
    p.y = ground(p.x, p.z) + y - (/saguaro|joshua/.test(o) ? 0.15 : 0);
    pose(o, p, r * D, e);
  }
  for (const [o, a, R, r = 0, y = 0, e = 1] of ANNEAU) {
    const p = V3(C.x + Math.sin(a) * R, 0, C.z + Math.cos(a) * R);
    p.y = ground(p.x, p.z) + y;
    pose(o, p, a + r * D, e);
  }
  // Tout en un
  const n = lots.reduce((s, [o]) => s + o.n, 0),
    pos = new Float32Array(n * 3),
    nor = new Float32Array(n * 3),
    u = new Float32Array(n * 2),
    t = new Float32Array(n * 4);
  let k = 0;
  for (const [o, p, a, e] of lots) {
    const c = Math.cos(a),
      s = Math.sin(a);
    for (let i = 0; i < o.n; i++) {
      const x = o.pos[i * 3] * e,
        z = o.pos[i * 3 + 2] * e,
        nx = o.nor[i * 3],
        nz = o.nor[i * 3 + 2],
        q = (k + i) * 3;
      pos[q] = p.x - C.x + x * c + z * s;
      pos[q + 1] = p.y - C.y + o.pos[i * 3 + 1] * e;
      pos[q + 2] = p.z - C.z - x * s + z * c;
      nor[q] = nx * c + nz * s;
      nor[q + 1] = o.nor[i * 3 + 1];
      nor[q + 2] = -nx * s + nz * c;
    }
    u.set(o.uv, k * 2);
    t.set(o.t, k * 4);
    k += o.n;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(u, 2));
  g.setAttribute('teinte', new THREE.BufferAttribute(t, 4));
  const m = new THREE.Mesh(g, mat);
  m.position.copy(C);
  m.castShadow = m.receiveShadow = true;
  scene.add(m);
  partage(G, {
    get mobilierJ() {
      return F;
    },
  });
  // Une seule lumière d'intérieur : elle va dans le bâtiment le plus proche
  const lum = new THREE.PointLight('#ffb870', 0, 9, 1.1),
    pieces = Object.values(V.shops);
  scene.add(lum);
  const F = {
    m,
    n,
    maj() {
      nuit.value = climat.night;
      const d = Math.hypot(me.p.x - C.x, me.p.z - C.z);
      m.visible = d < 190;
      let b = null,
        bd = 13;
      if (d < 80)
        for (const s of pieces) {
          const q = Math.hypot(s.p.x - me.p.x, s.p.z - me.p.z);
          if (q < bd) ((bd = q), (b = s));
        }
      if (b) lum.position.copy(b.en(0, 0.4)).setY(b.p.y + 2.3);
      lum.intensity = b ? clamp((13 - bd) / 4, 0, 1) * 5 : 0;
    },
  };
}
