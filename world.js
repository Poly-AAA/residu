// Désert : relief, ciel, décors fixes, vaisseau ville.
import * as THREE from 'three/webgpu';
import {
  Fn,
  vec2,
  vec3,
  float,
  mix,
  smoothstep,
  uniform,
  positionLocal,
  positionWorld,
  cameraPosition,
  mx_noise_float,
  mx_fractal_noise_float,
  fog,
  normalWorld,
  uv,
  time,
  sin,
  hash,
  floor as tfloor,
  step,
} from 'three/tsl';

export const SUN = new THREE.Vector3(-0.5, 0.3, -0.78).normalize();
export const NIGHT = uniform(0),
  DUSK = uniform(0),
  SUNU = uniform(SUN);
export const SPAWN = new THREE.Vector3(0, 0, 46);
export const LIMIT = 300; // rayon jouable
export const fogK = uniform(0.0085); // densité du brouillard

const fr = x => x - Math.floor(x),
  h2 = (x, y) => fr(Math.sin(x * 127.1 + y * 311.7) * 43758.5453);
function noise(x, y) {
  const i = Math.floor(x),
    j = Math.floor(y);
  let u = x - i,
    v = y - j;
  u = u * u * (3 - 2 * u);
  v = v * v * (3 - 2 * v);
  return (h2(i, j) * (1 - u) + h2(i + 1, j) * u) * (1 - v) + (h2(i, j + 1) * (1 - u) + h2(i + 1, j + 1) * u) * v;
}
const sst = (a, b, x) => {
  x = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return x * x * (3 - 2 * x);
};
// Zones aplanies : x, z, rayon, hauteur
const FLAT = [
  [0, 46, 20, 6],
  [-34, -4, 26, 5],
  [46, -30, 24, 7],
  [8, -178, 50, 10],
];
function raw(x, z) {
  const w = noise(x * 0.012 + 7, z * 0.012) * 5,
    p = z * 0.036 + x * 0.012 + w;
  const t = fr(p),
    dune = t < 0.58 ? sst(0, 0.58, t) : 1 - sst(0.58, 1, t);
  return dune * (3.5 + noise(x * 0.008, z * 0.008 + 40) * 7) + noise(x * 0.03, z * 0.03) * 3;
}
const SIZE = 760,
  N = 190,
  C = SIZE / N;
function form(x, z) {
  let h = raw(x, z);
  for (const [a, b, r, y] of FLAT) h += (y - h) * (1 - sst(r * 0.55, r * 1.35, Math.hypot(x - a, z - b)));
  const d = Math.hypot(x, z);
  return h + sst(LIMIT - 40, LIMIT + 60, d) * 34;
}
const H = new Float32Array((N + 1) * (N + 1));
for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) H[j * (N + 1) + i] = form(i * C - SIZE / 2, j * C - SIZE / 2);
// Hauteur exacte des triangles dessinés, pour que les pieds touchent le sol.
export function ground(x, z) {
  x = Math.min(N - 0.001, Math.max(0, (x + SIZE / 2) / C));
  z = Math.min(N - 0.001, Math.max(0, (z + SIZE / 2) / C));
  const i = x | 0,
    j = z | 0,
    u = x - i,
    v = z - j,
    k = j * (N + 1) + i,
    a = H[k],
    b = H[k + 1],
    c = H[k + N + 1],
    d = H[k + N + 2];
  return u + v < 1 ? a + (b - a) * u + (c - a) * v : d + (c - d) * (1 - u) + (b - d) * (1 - v);
}

export const skyColor = Fn(([dir]) => {
  const s = SUNU,
    y = dir.y.max(0),
    g = dir.dot(s).max(0);
  let c = mix(vec3(0.86, 0.36, 0.095), vec3(0.3, 0.1, 0.03), smoothstep(0, 0.8, y));
  c = c.add(vec3(0.8, 0.29, 0.075).mul(g.pow(4))).add(vec3(1, 0.56, 0.3).mul(g.pow(60)).mul(1.1));
  c = mix(c, c.mul(vec3(1, 0.66, 0.5)), DUSK);
  const n = mix(vec3(0.05, 0.04, 0.046), vec3(0.012, 0.012, 0.022), smoothstep(0, 0.6, y)).add(vec3(0.16, 0.15, 0.15).mul(g.pow(90)));
  return mix(c, n, NIGHT);
});

const M4 = new THREE.Matrix4(),
  Q = new THREE.Quaternion(),
  E = new THREE.Euler(),
  V = new THREE.Vector3(),
  S = new THREE.Vector3(),
  K = new THREE.Color();
export const boxGeo = new THREE.BoxGeometry(1, 1, 1);
function boxes(list, mat) {
  const m = new THREE.InstancedMesh(boxGeo, mat, list.length);
  list.forEach((b, i) => {
    Q.setFromEuler(E.set(b.r[0], b.r[1], b.r[2]));
    m.setMatrixAt(i, M4.compose(V.set(...b.p), Q, S.set(...b.s)));
    m.setColorAt(i, K.set(b.c));
  });
  m.frustumCulled = false;
  return m;
}

export function buildWorld(scene, R, phys) {
  const dir = positionWorld.sub(cameraPosition),
    dist = dir.length();
  const flat = vec3(dir.x, dir.y.max(0), dir.z).normalize();
  scene.fogNode = fog(skyColor(flat), float(1).sub(dist.mul(fogK).pow(1.35).negate().exp()));

  // Ciel, avec un mur de tempête au loin
  const sm = new THREE.MeshBasicNodeMaterial({ side: THREE.BackSide, depthWrite: false, fog: false });
  const d = positionLocal.normalize();
  const storm = mx_fractal_noise_float(vec3(d.x.mul(5), d.y.mul(9).sub(time.mul(0.02)), d.z.mul(5).add(time.mul(0.03))), 3);
  const wall = smoothstep(0.34, 0.1, d.y.add(storm.mul(0.12))).mul(smoothstep(-0.1, 0.55, d.x));
  sm.colorNode = mix(
    skyColor(d),
    vec3(0.3, 0.115, 0.04).mul(storm.mul(0.6).add(1).max(0.3)).mul(NIGHT.oneMinus().mul(0.9).add(0.1)),
    wall.mul(0.8),
  ).add(
    step(0.9984, hash(tfloor(d.mul(170)).dot(vec3(1, 157, 113))))
      .mul(NIGHT)
      .mul(smoothstep(0.02, 0.3, d.y))
      .mul(0.5),
  );
  const sky = new THREE.Mesh(new THREE.SphereGeometry(900, 24, 16), sm);
  sky.frustumCulled = false;
  sky.renderOrder = -10;
  scene.add(sky);

  // Sable
  const g = new THREE.PlaneGeometry(SIZE, SIZE, N, N).rotateX(-Math.PI / 2),
    P = g.attributes.position;
  for (let i = 0; i < P.count; i++) P.setY(i, H[i]);
  g.computeVertexNormals();
  const sand = new THREE.MeshLambertNodeMaterial();
  const rip = sin(
    positionWorld.z
      .mul(5)
      .add(positionWorld.x.mul(1.6))
      .add(mx_noise_float(positionWorld.xz.mul(0.35)).mul(4)),
  );
  sand.colorNode = mix(vec3(0.62, 0.27, 0.09), vec3(0.95, 0.52, 0.22), normalWorld.y.pow(3)).mul(
    rip
      .mul(0.09)
      .add(mx_noise_float(positionWorld.xz.mul(0.09)).mul(0.18))
      .add(0.95),
  );
  const floor = new THREE.Mesh(g, sand);
  floor.receiveShadow = true;
  scene.add(floor);
  const verts = new Float32Array(P.array),
    idx = new Uint32Array(g.index.array);
  phys.createCollider(R.ColliderDesc.trimesh(verts, idx).setFriction(1));

  // Décors solides
  const L = [],
    add = (x, y, z, sx, sy, sz, c = '#3a2013', r = [0, 0, 0], base = true) =>
      L.push({ p: [x, y + (base ? ground(x, z) : 0), z], s: [sx, sy, sz], r, c });
  // Épave de cargo : une coque ouverte, on passe dedans
  const ex = -34,
    ez = -4;
  for (let i = 0; i < 7; i++) {
    const z = ez - 15 + i * 5,
      k = 1 - Math.abs(i - 2) * 0.06;
    add(ex - 6 * k, 3, z, 1.1, 8 * k, 1.2, '#24130c', [0, 0, -0.16]);
    add(ex + 6 * k, 3, z, 1.1, 8 * k, 1.2, '#24130c', [0, 0, 0.16]);
    add(ex, 7.1 * k, z, 13 * k, 0.9, 1.1, '#1d0f0a');
  }
  add(ex - 6.4, 2.6, ez - 6, 0.5, 6, 18, '#4a2817', [0, 0, -0.16]);
  add(ex + 6.3, 4.6, ez - 9, 0.5, 3.4, 12, '#4a2817', [0, 0, 0.16]);
  add(ex, 7.6, ez - 9, 11, 0.4, 11, '#3a2013');
  add(ex, 2.8, ez - 18, 12, 7, 1, '#2c170e');
  add(ex + 1, 0.1, ez, 9, 0.5, 27, '#54301b');
  add(ex - 3, 1.1, ez - 12, 2.4, 1.6, 2.4, '#6b3d20');
  add(ex + 3.4, 0.9, ez - 14, 2, 1.2, 3, '#6b3d20');
  // Tour effondrée et marches, pour sauter
  const tx = 46,
    tz = -30;
  add(tx, 5, tz, 9, 14, 9, '#2c170e');
  add(tx + 1, 15, tz - 1, 6, 8, 6, '#24130c', [0.06, 0.2, 0.05]);
  add(tx - 20, 1.2, tz + 6, 16, 4, 5, '#3a2013', [0, 0.5, 0.07]);
  for (let i = 0; i < 16; i++)
    L.push({ p: [tx - 6.6, 7 + i * 0.21, tz + 11 - i * 1.05], s: [3.6, 0.42 + i * 0.42, 1.1], r: [0, 0, 0], c: i % 2 ? '#5e351d' : '#6b3d20' });
  L.push({ p: [tx - 5, 13.4, tz - 8], s: [8, 0.6, 5.5], r: [0, 0, 0], c: '#5e351d' });
  // Dalles et roches autour
  for (let i = 0; i < 46; i++) {
    const a = h2(i, 3) * 6.283,
      r = 34 + h2(i, 9) * 230,
      x = Math.cos(a) * r,
      z = Math.sin(a) * r,
      q = 1 + h2(i, 5) ** 2 * 7;
    if (FLAT.some(f => Math.hypot(x - f[0], z - f[1]) < f[2] + 4)) continue;
    add(x, q * 0.25, z, q * (0.7 + h2(i, 1)), q * (0.7 + h2(i, 2) * 1.5), q, h2(i, 7) > 0.5 ? '#5a3119' : '#40220f', [
      h2(i, 4) * 0.6,
      a * 3,
      h2(i, 6) * 0.6,
    ]);
  }
  // Côtes d'une carcasse géante sur le chemin de la ville
  for (let i = 0; i < 8; i++) {
    const z = -52 - i * 9,
      k = 9 + Math.sin((i / 7) * 3.14) * 7;
    for (const s of [-1, 1]) {
      add(-4 + s * k * 0.62, k * 0.3, z, 1.2, k * 0.9, 1.4, '#7a4826', [0, 0, s * 0.22]);
      add(-4 + s * k * 0.36, k * 0.84, z, 1, k * 0.55, 1.2, '#7a4826', [0, 0, s * 0.95]);
    }
  }
  const stat = boxes(L, new THREE.MeshLambertNodeMaterial());
  stat.castShadow = stat.receiveShadow = true;
  scene.add(stat);
  for (const b of L) {
    Q.setFromEuler(E.set(...b.r));
    phys.createCollider(
      R.ColliderDesc.cuboid(b.s[0] / 2, b.s[1] / 2, b.s[2] / 2)
        .setTranslation(...b.p)
        .setRotation({ x: Q.x, y: Q.y, z: Q.z, w: Q.w }),
    );
  }

  // Vaisseau ville : silhouette énorme, brume plafonnée pour qu'on la voie de partout
  const cx = 8,
    cz = -190,
    cy = 84,
    B = [],
    c = (x, y, z, sx, sy, sz, k = '#ffffff') => B.push({ p: [cx + x, cy + y, cz + z], s: [sx, sy, sz], r: [0, 0.12, 0], c: k });
  c(0, 0, 0, 150, 26, 62);
  c(-8, -17, 0, 104, 12, 44);
  c(4, -27, 0, 52, 12, 26);
  c(-60, 6, 4, 54, 16, 74);
  c(82, -3, 0, 34, 14, 40);
  for (let i = 0; i < 30; i++) {
    const x = -78 + h2(i, 20) * 156,
      q = 5 + h2(i, 21) * 11,
      y = 6 + h2(i, 22) ** 2 * 44;
    c(x, 13 + y / 2, -22 + h2(i, 23) * 44, q, y, q);
  }
  for (let i = 0; i < 12; i++) c(-70 + i * 12.5, -30 - h2(i, 30) * 14, -14 + h2(i, 31) * 28, 0.7, 30, 0.7);
  const nWin = B.length;
  for (let i = 0; i < 70; i++)
    B.push({
      p: [cx - 72 + h2(i, 40) * 144, cy - 10 + h2(i, 41) * 22, cz + 31.6 + (h2(i, 42) > 0.5 ? 0 : 0.5) - 0],
      s: [1.6, 0.8, 1],
      r: [0, 0, 0],
      c: '#ff9d2e',
    });
  const cm = new THREE.MeshBasicNodeMaterial({ fog: false });
  const city = boxes(B.slice(0, nWin), cm);
  cm.colorNode = mix(
    vec3(0.05, 0.02, 0.012),
    skyColor(flat),
    smoothstep(30, 300, dist)
      .mul(0.34)
      .add(0.1)
      .add(smoothstep(120, 45, positionWorld.y).mul(0.16)),
  );
  scene.add(city);
  const wm = new THREE.MeshBasicNodeMaterial({ fog: false });
  wm.colorNode = vec3(1, 0.5, 0.12);
  const win = boxes(
    B.slice(nWin).map(b => ({ ...b, p: [b.p[0], b.p[1], cz + 31 - (b.p[0] - cx) * 0.12 + 1] })),
    wm,
  );
  scene.add(win);

  // Colonne de lumière sous la ville
  const bz = -184,
    by = ground(cx, bz),
    hB = cy - 28 - by;
  const bm = new THREE.MeshBasicNodeMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.FrontSide,
    blending: THREE.AdditiveBlending,
    fog: false,
  });
  const view = cameraPosition.sub(positionWorld).normalize(),
    edge = normalWorld
      .dot(vec3(view.x, 0, view.z).normalize())
      .abs()
      .pow(2.6);
  bm.colorNode = vec3(1, 0.72, 0.38)
    .mul(edge)
    .mul(uv().y.mul(0.35).add(0.5))
    // Efface le bas et faiblit quand on est dans la ville, sinon il blanchit tout
    .mul(
      positionWorld.y
        .sub(by + 7)
        .div(26)
        .clamp(0, 1),
    )
    .mul(cameraPosition.xz.sub(vec2(cx, bz)).length().sub(18).div(60).clamp(0.16, 1))
    .mul(
      mx_noise_float(vec3(positionWorld.x.mul(0.3), positionWorld.y.mul(0.05).add(time.mul(0.4)), positionWorld.z.mul(0.3)))
        .mul(0.25)
        .add(0.8),
    );
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(9, 15, hB + 6, 28, 1, true), bm);
  beam.position.set(cx, by + hB / 2, bz);
  beam.frustumCulled = false;
  scene.add(beam);
  return { sky, floor, cityPos: new THREE.Vector3(cx, by, bz) };
}
