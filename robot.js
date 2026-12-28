// Robot pilotable : un grand Fouilleur à trois pattes. On est dans la tête, l'avant regarde vers -Z.
import * as THREE from 'three/webgpu';
import { ground, boxGeo, LIMIT } from './world.js';
import { metal, nom } from './objets.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z),
  clamp = (x, a, b) => Math.min(b, Math.max(a, x)),
  rnd = (a, b) => a + Math.random() * (b - a);
const A = V(),
  B = V(),
  C = V(),
  Q = new THREE.Quaternion(),
  Q2 = new THREE.Quaternion(),
  E = new THREE.Euler(0, 0, 0, 'YXZ'),
  M = new THREE.Matrix4(),
  S = V(),
  K = new THREE.Color(),
  UP = V(0, 1, 0),
  AM = '#ffb43c',
  RED = '#ff5a30';
const R = 3.05,
  BONE = 3.2,
  TALL = 4.5,
  LOW = 2.75,
  MID = 2.1;
export const STAND = 0.68,
  DOOR = [0.35, 1.5];
export const POSTS = ['PILOTE', 'CANON', 'PINCE', 'RADAR', 'MÉCANO'],
  SEATS = {
    PILOTE: V(0, 0.22, -0.42),
    CANON: V(0.98, 0.26, -0.5),
    PINCE: V(-0.98, 0.26, -0.5),
    RADAR: V(-0.52, 0.24, 0.6),
    MÉCANO: V(0.52, 0.24, 0.6),
  },
  FACE = { PILOTE: 0, CANON: 0, PINCE: 0, RADAR: 1.57, MÉCANO: -1.57 };
// Endroits de la cabine : scanner, radio, extincteur, coffret électrique, tuyau, pupitre, trappe
export const SPOT = {
  scan: V(-1.36, 0.32, 1.35),
  radio: V(1.36, 0.34, 1.35),
  ext: V(1.2, -0.35, 1.86),
  feu: V(-0.55, -0.1, 1.86),
  fuite: V(1.36, -0.42, 1.12),
  ecran: V(0, -0.3, -1.6),
  porte: V(0.35, 0.1, 1.95),
};
export const PARTS = {
    corps: ['COQUE', 600],
    canon: ['CANON', 130],
    pince: ['PINCE', 130],
    p0: ['PATTE', 120],
    p1: ['PATTE', 120],
    p2: ['PATTE', 120],
  },
  HOLD = 300,
  SHELLS = 6;
const mat = (c, o = {}) => new THREE.MeshLambertNodeMaterial({ color: c, ...o });
function bone(m, a, b, w) {
  m.position.copy(a).add(b).multiplyScalar(0.5);
  C.copy(b).sub(a);
  const l = C.length();
  m.quaternion.setFromUnitVectors(UP, C.divideScalar(l));
  m.scale.set(w, l, w);
}

export class Mech {
  constructor(scene, RP, phys, x, z, yaw, skip) {
    Object.assign(this, {
      name: 'ROBOT',
      seat: SEATS.PILOTE.clone(),
      me: null,
      loc: { x: DOOR[0], z: DOOR[1], b: 0 },
      co: 'MÉCANO',
      cp: { x: 0.52, z: 0.6, y: 0.24, r: -1.57 },
      coAt: true,
      coGo: null,
      bat: 1,
      dark: false,
      sun: 1,
      fault: null,
      ping: 0,
      exit: 2.6,
      ram: 0,
      jet: [0, 0, 0],
      rollK: 1,
      rollMax: 0.09,
      tone: 0.6,
      hands: [],
      phys,
      skip,
      on: false,
      down: false,
      frozen: false,
      speed: 0,
      steer: 0,
      gas: 0,
      air: 0,
      landed: 0,
      sunk: 0,
      slide: 0,
      kg: 0,
      items: [],
      cargo: 0,
      turned: 0,
      nod: 0,
      sway: 0,
      h: LOW,
      yaw,
      vel: V(),
      vy: 0,
      dir: V(0, 0, -1),
      up: V(0, 1, 0),
      hp: {},
      shells: SHELLS,
      load: 0,
      cool: 0,
      rec: 0,
      grip: 0,
      gripT: null,
      hitP: {},
      aimY: 0,
      aimP: 0,
      cY: 0,
      cP: 0,
      scT: 0,
    });
    for (const k in PARTS) this.hp[k] = PARTS[k][1];
    const root = (this.root = new THREE.Group());
    scene.add(root);
    this.pos = V(x, ground(x, z), z);
    this.body = phys.createRigidBody(RP.RigidBodyDesc.kinematicPositionBased().setTranslation(x, this.pos.y + MID, z));
    this.col = phys.createCollider(RP.ColliderDesc.capsule(0.72, 1.35), this.body);
    const kc = (this.kc = phys.createCharacterController(0.06));
    kc.enableAutostep(1.7, 0.4, false);
    kc.enableSnapToGround(1.1);
    kc.setMaxSlopeClimbAngle(1.35);
    kc.setMinSlopeSlideAngle(1.45);
    kc.setApplyImpulsesToDynamicBodies(true);
    kc.setCharacterMass(1500);
    const dark = (this.dark = mat('#24140c')),
      steel = (this.steel = mat('#6b4024')),
      mk = (g, m, sx, sy, sz, px, py, pz, rx = 0, rz = 0, ry = 0) => {
        const o = new THREE.Mesh(boxGeo, m);
        o.scale.set(sx, sy, sz);
        o.position.set(px, py, pz);
        o.rotation.set(rx, ry, rz);
        o.castShadow = o.receiveShadow = true;
        g.add(o);
        return o;
      };
    // Dehors : la même tête que les Fouilleurs
    const s = (this.shell = new THREE.Group());
    root.add(s);
    mk(s, dark, 3.3, 2.2, 4.5, 0, 0.1, 0);
    mk(s, steel, 2.6, 0.7, 3.3, 0, 1.4, 0.3, 0.05);
    mk(s, dark, 0.16, 2.2, 0.16, -1.2, 2.4, 1.5, 0.15);
    mk(s, steel, 3.4, 0.4, 0.6, 0, -0.75, -2.05);
    mk(s, steel, 0.5, 1.3, 2, 1.6, 0.1, 0.7);
    mk(s, steel, 0.5, 1.3, 2, -1.6, 0.1, 0.7);
    mk(s, dark, 1.1, 0.08, 1.5, 0, 1.8, 0.4);
    for (const q of [-0.36, 0.36]) mk(s, (this.solar = mat('#2b2a33')), 0.9, 0.05, 2.2, q * 1.4, 1.83, 0.4);
    this.eyeM = new THREE.MeshBasicNodeMaterial({ color: '#3a2010' });
    mk(s, this.eyeM, 1.9, 0.36, 0.1, 0, 0.3, -2.27).castShadow = false;
    mk(s, dark, 1.1, 0.12, 0.8, 0, -1.05, 1.9);
    // Bras : canon à droite, pince à gauche
    const g = (this.gunA = new THREE.Group());
    g.position.set(1.85, -0.15, -1.9);
    root.add(g);
    mk(g, steel, 0.42, 0.42, 0.7, 0, 0, 0);
    this.barrel = new THREE.Group();
    g.add(this.barrel);
    mk(this.barrel, dark, 0.24, 0.24, 2.3, 0, 0, -1.3);
    mk(this.barrel, steel, 0.32, 0.32, 0.3, 0, 0, -2.35);
    mk(this.barrel, dark, 0.12, 0.16, 0.5, 0, 0.2, -0.7);
    const c = (this.armA = new THREE.Group());
    c.position.set(-1.85, -0.15, -1.9);
    root.add(c);
    mk(c, steel, 0.4, 0.4, 0.6, 0, 0, 0);
    const f = (this.fore = new THREE.Group());
    c.add(f);
    mk(f, dark, 0.24, 0.24, 1.3, 0, 0, -0.75);
    mk(f, steel, 0.42, 0.42, 0.3, 0, 0, -1.4);
    this.fing = [0, 1, 2].map(i => {
      const p = new THREE.Group(),
        q = new THREE.Group();
      p.rotation.z = i * 2.094;
      p.position.z = -1.5;
      f.add(p);
      q.position.y = 0.16;
      p.add(q);
      mk(q, dark, 0.13, 0.1, 0.5, 0, 0.06, -0.22);
      mk(q, steel, 0.11, 0.09, 0.28, 0, 0.0, -0.5, -0.5);
      return q;
    });
    // Pattes, posées au sol une par une
    this.legs = [0, 1, 2].map(i => ({
      an: i * 2.094,
      foot: V(),
      from: V(),
      to: V(),
      knee: V(),
      t: 1,
      i,
      up: mk(scene, steel, 1, 1, 1, 0, 0, 0),
      lo: mk(scene, dark, 1, 1, 1, 0, 0, 0),
      pad: mk(scene, dark, 0.8, 0.24, 0.8, 0, 0, 0),
      jo: mk(scene, dark, 0.5, 0.5, 0.5, 0, 0, 0),
    }));
    this.build2(root);
    for (const l of this.legs) {
      this.goal(l, l.foot);
      l.t = 1;
    }
    this.sync(0);
    this.draw([], [], this.pos);
  }
  // Dedans : une petite pièce. Devant, la verrière et trois sièges ; derrière, les consoles, le matériel et la trappe
  build2(root) {
    const L = [],
      p = (x, y, z, sx, sy, sz, c = '#160b06', rx = 0, ry = 0, rz = 0) => L.push([x, y, z, sx, sy, sz, c, rx, ry, rz]),
      D = '#120905',
      H = '#2a170c',
      T = '#3d2413',
      O = '#5a3318';
    const bar = (x0, y0, z0, x1, y1, z1, w = 0.035, c = D) => {
      A.set(x1 - x0, y1 - y0, z1 - z0);
      const l = A.length();
      Q.setFromUnitVectors(UP, A.divideScalar(l));
      L.push([(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, w, l, w, c, Q.clone()]);
    };
    // Plancher, plafond, murs
    p(0, -0.95, 0, 3, 0.06, 4.2, D);
    for (let i = -7; i <= 7; i++) p(i * 0.2, -0.9, 0, 0.03, 0.03, 4.1, H);
    for (let i = -8; i <= 8; i++) p(0, -0.895, i * 0.24, 2.9, 0.02, 0.03, T);
    p(0, 1.22, 0.7, 3, 0.06, 2.8, D);
    for (const z of [-0.5, 0, 0.5, 1, 1.5]) p(0, 1.15, z, 2.9, 0.07, 0.08, H);
    p(0, 0.13, 2.06, 3, 2.2, 0.08, D);
    for (const s of [-1, 1]) {
      p(s * 1.5, 0.13, 0.95, 0.06, 2.2, 2.3, D);
      p(s * 1.5, -0.62, -1.2, 0.06, 0.68, 2, D);
      p(s * 1.44, -0.29, -1.15, 0.12, 0.06, 2, T);
      for (let i = 0; i < 4; i++) p(s * 1.45, 0.13, -0.1 + i * 0.62, 0.06, 2.1, 0.07, H);
      p(s * 1.45, 0.98, 0.95, 0.08, 0.08, 2.2, T);
      p(s * 1.45, 0.86, 0.95, 0.05, 0.05, 2.2, O);
      bar(s * 1.46, -0.3, -0.2, s * 1.36, 1.2, -0.2, 0.07, H);
      bar(s * 1.46, -0.3, -1.2, s * 1.28, 1.2, -1.1, 0.045);
      bar(s * 1.46, -0.3, -0.2, s * 1.28, 1.2, -1.1, 0.03);
      bar(s * 1.46, -0.3, -1.2, s * 1.06, 1.2, -1.85, 0.03);
      bar(s * 1.36, 1.2, -0.2, s * 1.06, 1.2, -1.85, 0.07, H);
      bar(s * 1.46, -0.34, -2.1, s * 1.06, 1.2, -1.85, 0.075, H);
      bar(s * 0.52, -0.34, -2.18, s * 0.36, 1.2, -1.9, 0.034);
      bar(s * 0.52, -0.34, -2.18, s * 1.06, 1.2, -1.85, 0.028);
      bar(s * 1.46, -0.34, -2.1, s * 0.36, 1.2, -1.9, 0.028);
    }
    bar(-1.28, 0.62, -2, 1.28, 0.62, -2, 0.036);
    bar(-1.06, 1.2, -1.85, 1.06, 1.2, -1.85, 0.08, H);
    bar(-1.46, -0.34, -2.13, 1.46, -0.34, -2.13, 0.1, H);
    p(0, -0.64, -2.1, 3, 0.58, 0.06, D);
    // Pupitre et sièges de devant
    p(0, -0.8, -1.82, 1.7, 0.4, 0.42, D, 0.15);
    p(0, -0.35, -1.68, 0.84, 0.5, 0.07, H, -0.42);
    p(0, -0.12, -1.775, 0.9, 0.05, 0.1, T, -0.42);
    for (const s of [-1, 1]) {
      p(s * 0.435, -0.35, -1.665, 0.04, 0.5, 0.1, T, -0.42);
      p(s * 0.8, -0.36, -1.56, 0.5, 0.38, 0.06, H, -0.4, -s * 0.55);
      p(s * 0.3, -0.84, -1.2, 0.14, 0.1, 0.4, H);
      p(s * 0.3, -0.7, -1.28, 0.05, 0.24, 0.05, O, -0.25);
      p(s * 0.3, -0.58, -1.31, 0.07, 0.08, 0.07, T, -0.25);
    }
    for (let i = 0; i < 5; i++) p(-0.24 + i * 0.12, -0.6, -1.595, 0.07, 0.03, 0.04, O, -0.42);
    const seat = (x, z, r, back = 1) => {
      const c = Math.cos(r),
        n = Math.sin(r),
        at = (a, y, b, sx, sy, sz, k) => p(x + a * c + b * n, y, z - a * n + b * c, sx, sy, sz, k, 0, r);
      at(0, -0.56, 0, 0.46, 0.08, 0.44, T);
      at(0, -0.75, 0, 0.1, 0.34, 0.1, H);
      if (back) at(0, -0.26, 0.25, 0.44, 0.6, 0.07, H);
    };
    seat(0, -0.42, 0);
    seat(0.98, -0.5, 0);
    seat(-0.98, -0.5, 0);
    seat(-0.52, 0.6, 1.57, 0);
    seat(0.52, 0.6, -1.57, 0);
    // Consoles radar et mécano, contre les murs
    for (const s of [-1, 1]) {
      p(s * 1.43, 0.2, 0.6, 0.08, 0.66, 0.84, H);
      p(s * 1.36, -0.42, 0.6, 0.3, 0.08, 1.0, T, 0, 0, s * 0.25);
      p(s * 1.4, -0.7, 0.6, 0.18, 0.5, 0.9, D);
      for (let i = 0; i < 6; i++) p(s * 1.3, -0.375, 0.28 + i * 0.13, 0.06, 0.04, 0.07, i % 2 ? O : H, 0, 0, s * 0.25);
    }
    // Scanner au crochet, radio, extincteur, coffret électrique, tuyau, trappe
    p(-1.42, 0.5, 1.35, 0.1, 0.06, 0.3, O);
    p(1.4, 0.3, 1.35, 0.14, 0.34, 0.5, T);
    p(1.32, 0.34, 1.27, 0.03, 0.2, 0.22, H);
    for (let i = 0; i < 4; i++) p(1.31, 0.28 + i * 0.04, 1.27, 0.03, 0.012, 0.18, D);
    p(1.31, 0.38, 1.5, 0.05, 0.07, 0.07, O);
    p(1.31, 0.26, 1.5, 0.05, 0.05, 0.05, O);
    bar(1.36, 0.47, 1.55, 1.36, 0.95, 1.55, 0.015, O);
    p(-0.55, -0.1, 1.98, 0.62, 0.66, 0.1, T);
    p(-0.55, -0.1, 1.92, 0.54, 0.58, 0.03, H);
    p(-0.79, 0.42, 1.98, 0.05, 0.5, 0.05, O);
    p(-0.35, 0.42, 1.98, 0.05, 0.5, 0.05, O);
    bar(1.4, -0.85, 1.12, 1.4, 0.95, 1.12, 0.08, O);
    p(1.4, -0.42, 1.12, 0.14, 0.12, 0.14, T);
    p(0.35, 0.05, 2.0, 0.86, 1.9, 0.05, H);
    p(0.35, 0.05, 1.97, 0.74, 1.76, 0.03, T);
    p(0.06, 0, 1.93, 0.06, 0.22, 0.06, O);
    p(1.2, -0.12, 1.98, 0.24, 0.05, 0.08, O);
    const m = (this.inside = new THREE.Group()),
      im = new THREE.InstancedMesh(boxGeo, mat('#ffffff', { fog: false }), L.length);
    L.forEach((l, i) => {
      im.setMatrixAt(
        i,
        M.compose(A.set(l[0], l[1], l[2]), l[7].isQuaternion ? l[7] : Q.setFromEuler(E.set(l[7], l[8], l[9])), S.set(l[3], l[4], l[5])),
      );
      im.setColorAt(i, K.set(l[6]));
    });
    im.frustumCulled = false;
    m.add(im);
    m.visible = false;
    root.add(m);
    const scr = (w, h, ...at) => {
      const c = document.createElement('canvas');
      c.width = w;
      c.height = h;
      const t = new THREE.CanvasTexture(c);
      t.magFilter = t.minFilter = THREE.NearestFilter;
      t.generateMipmaps = false;
      t.colorSpace = THREE.SRGBColorSpace;
      const mt = new THREE.MeshBasicNodeMaterial({ map: t, fog: false });
      for (const [sw, sh, x, y, z, rx, ry] of at) {
        const o = new THREE.Mesh(new THREE.PlaneGeometry(sw, sh), mt);
        o.position.set(x, y, z);
        o.rotation.set(rx, ry, 0, 'YXZ');
        m.add(o);
      }
      return { g: c.getContext('2d'), t, w, h };
    };
    this.s0 = scr(208, 116, [0.78, 0.435, 0, -0.338, -1.635, -0.42, 0]);
    this.s1 = scr(80, 60, [0.44, 0.33, -0.782, -0.345, -1.53, -0.4, 0.55]);
    this.s2 = scr(80, 60, [0.44, 0.33, 0.782, -0.345, -1.53, -0.4, -0.55]);
    this.s3 = scr(128, 48, [0.62, 0.232, 0, 1.02, -1.72, 0.5, 0]);
    this.s4 = scr(80, 60, [0.44, 0.33, -1.44, 0.62, 1.75, 0, 1.571]);
    this.s5 = scr(80, 60, [0.44, 0.33, -0.55, 0.02, 1.9, 0, 3.1416]);
    this.s6 = scr(200, 156, [0.74, 0.577, -1.385, 0.2, 0.6, 0, 1.571]);
    this.s7 = scr(200, 156, [0.74, 0.577, 1.385, 0.2, 0.6, 0, -1.571]);
    const mk = (g, c, sx, sy, sz, x, y, z, rx = 0) => {
        const o = new THREE.Mesh(boxGeo, c);
        o.scale.set(sx, sy, sz);
        o.position.set(x, y, z);
        o.rotation.x = rx;
        g.add(o);
        return o;
      },
      basic = c => new THREE.MeshBasicNodeMaterial({ color: c, fog: false }),
      a = mat('#5a3a24', { fog: false }),
      b = mat('#2c1a10', { fog: false }),
      c = mat('#8a6a4c', { fog: false }),
      am = basic('#ffb43c');
    {
      const g = (this.copil = new THREE.Group());
      mk(g, a, 0.36, 0.42, 0.24, 0, -0.34, 0);
      mk(g, b, 0.3, 0.26, 0.06, 0, -0.32, -0.14);
      mk(g, c, 0.23, 0.22, 0.26, 0, 0, 0);
      mk(g, b, 0.25, 0.06, 0.24, 0, 0.1, 0.01);
      mk(g, am, 0.17, 0.05, 0.02, 0, 0, -0.135);
      mk(g, b, 0.28, 0.5, 0.16, 0, -0.36, 0.19);
      this.cArm = [-1, 1].map(s => {
        const q = new THREE.Group();
        q.position.set(s * 0.22, -0.22, 0);
        g.add(q);
        mk(q, a, 0.1, 0.1, 0.34, 0, -0.12, -0.16, 0.3);
        mk(q, c, 0.09, 0.09, 0.1, 0, -0.07, -0.36);
        return q;
      });
      this.cLeg = [-1, 1].map(s => {
        const q = new THREE.Group();
        q.position.set(s * 0.1, -0.56, 0);
        g.add(q);
        mk(q, b, 0.13, 0.46, 0.13, 0, -0.22, 0);
        const k = new THREE.Group();
        k.position.y = -0.44;
        q.add(k);
        mk(k, b, 0.12, 0.42, 0.12, 0, -0.2, 0);
        mk(k, c, 0.13, 0.08, 0.24, 0, -0.42, -0.05);
        q.k = k;
        return q;
      });
      m.add(g);
    }
    // Objets à décrocher
    this.prop = { scan: new THREE.Group(), ext: new THREE.Group() };
    mk(this.prop.scan, c, 0.05, 0.2, 0.3, 0, 0, 0);
    mk(this.prop.scan, am, 0.02, 0.11, 0.18, 0.025, 0.02, 0);
    mk(this.prop.scan, b, 0.04, 0.14, 0.05, 0, -0.16, 0.06);
    this.prop.scan.position.set(-1.4, 0.36, 1.35);
    mk(this.prop.ext, basic('#8a2f14'), 0.15, 0.42, 0.15, 0, 0, 0);
    mk(this.prop.ext, b, 0.07, 0.1, 0.07, 0, 0.25, 0);
    this.prop.ext.position.set(1.2, -0.38, 1.92);
    m.add(this.prop.scan, this.prop.ext);
    // Feu et vapeur
    this.flames = Array.from({ length: 9 }, (_, i) => mk(m, i % 3 ? basic('#ff7a24') : basic('#ffd890'), 0.1, 0.1, 0.1, 0, 0, 0));
    this.steam = Array.from({ length: 7 }, () =>
      mk(m, new THREE.MeshBasicNodeMaterial({ color: '#c9b49a', transparent: true, opacity: 0.55, fog: false }), 0.1, 0.1, 0.1, 0, 0, 0),
    );
    this.lamp = mk(m, basic('#c08a44'), 0.3, 0.02, 0.06, 0, 1.18, 0.95);
  }
  w(x, y, z, o = V()) {
    return o.set(x, y, z).applyQuaternion(this.root.quaternion).add(this.root.position);
  }
  get flipped() {
    return false;
  }
  get dead() {
    return this.hp.corps <= 0;
  }
  get lame() {
    return this.legs.filter(l => this.hp['p' + l.i] <= 0).length;
  }
  goal(l, o) {
    const n = l.an + this.yaw;
    o.set(this.pos.x + Math.sin(n) * R + this.vel.x * 0.42, 0, this.pos.z + Math.cos(n) * R + this.vel.z * 0.42);
    o.y = this.foot ? this.foot(o.x, this.pos.y + 1.6, o.z) : ground(o.x, o.z);
    return o;
  }
  // ix, iz : manche, par rapport au regard. hy : écart entre le regard et le corps.
  walk(ix, iz, hy, dt) {
    const n = this.lame,
      top = this.wake < 1 ? 0 : [6.6, 3.5, 1.4, 0][n] * (1 - Math.min(0.3, this.kg / 1000)),
      a = this.yaw + hy,
      s = Math.sin(a),
      c = Math.cos(a),
      tx = (ix * c + iz * s) * top,
      tz = (-ix * s + iz * c) * top,
      k = 1 - Math.exp(-dt * 3.4);
    this.vel.x += (tx - this.vel.x) * k;
    this.vel.z += (tz - this.vel.z) * k;
    // Le corps suit le regard : tout de suite en marchant, au-delà de 35° à l'arrêt
    const mv = Math.hypot(ix, iz) > 0.15,
      e = mv ? hy : Math.abs(hy) > 0.62 ? hy - Math.sign(hy) * 0.55 : 0,
      r = this.wake < 1 ? 0 : [1.8, 1.1, 0.6, 0.2][n];
    this.om = (this.om || 0) + (clamp(e * 2.6, -r, r) - (this.om || 0)) * (1 - Math.exp(-dt * 5));
    this.turned = Math.abs(this.om * dt) > Math.abs(hy) && Math.sign(this.om) === Math.sign(hy) ? hy : this.om * dt;
    this.yaw += this.turned;
    this.move(dt);
    return this.turned;
  }
  move(dt) {
    this.vy = this.grd ? -1.5 : this.vy - 18 * dt;
    this.kc.computeColliderMovement(this.col, { x: this.vel.x * dt, y: this.vy * dt, z: this.vel.z * dt }, undefined, undefined, this.skip);
    const m = this.kc.computedMovement();
    this.grd = this.kc.computedGrounded();
    this.pos.x += m.x;
    this.pos.y += m.y;
    this.pos.z += m.z;
    const r = Math.hypot(this.pos.x, this.pos.z);
    if (r > LIMIT) {
      this.pos.x *= LIMIT / r;
      this.pos.z *= LIMIT / r;
    }
    const g = ground(this.pos.x, this.pos.z);
    if (this.pos.y < g) {
      this.pos.y = g;
      this.grd = true;
    }
    this.speed = dt ? Math.hypot(m.x, m.z) / dt : 0;
    this.body.setNextKinematicTranslation({ x: this.pos.x, y: this.pos.y + MID, z: this.pos.z });
  }
  // Le joueur marche dans la cabine : à droite, à gauche, sans traverser le copilote
  stroll(ix, iz, hy, dt) {
    const c = Math.cos(hy),
      n = Math.sin(hy),
      v = 2.3 * dt,
      L = this.loc,
      dx = (ix * c + iz * n) * v,
      dz = (-ix * n + iz * c) * v,
      o = L.b;
    L.x = clamp(L.x + dx, -1.12, 1.12);
    L.z = clamp(L.z + dz, 0.02, 1.66);
    const x = L.x - this.cp.x,
      z = L.z - this.cp.z,
      d = Math.hypot(x, z);
    if (d < 0.42 && d > 0.001) {
      L.x = clamp(L.x + (x / d) * (0.42 - d), -1.12, 1.12);
      L.z = clamp(L.z + (z / d) * (0.42 - d), 0.02, 1.66);
    }
    L.b += Math.hypot(dx, dz) * 2.1;
    return Math.floor(o / Math.PI) !== Math.floor(L.b / Math.PI);
  }
  stand() {
    const p = SEATS[this.me] || { x: 0, z: 1 };
    this.me = null;
    this.loc.x = clamp(p.x * 0.8, -1, 1);
    this.loc.z = p.z < 0 ? 0.12 : 1.02;
  }
  drive() {}
  assist() {}
  phys1() {}
  flip() {}
  park(dt) {
    this.vel.set(0, 0, 0);
    this.om = 0;
    this.speed = 0;
    if (!this.grd && dt) this.move(dt);
  }
  // Bras vers le point visé, en repère cabine
  aim(yaw, pitch, dt) {
    const k = 1 - Math.exp(-dt * 9);
    this.aimY += (clamp(yaw, -1.7, 0.95) - this.aimY) * k;
    this.aimP += (clamp(pitch, -0.7, 0.8) - this.aimP) * k;
  }
  aimC(yaw, pitch, dt) {
    const k = 1 - Math.exp(-dt * 9);
    this.cY += (clamp(yaw, -0.95, 1.7) - this.cY) * k;
    this.cP += (clamp(pitch, -0.9, 0.8) - this.cP) * k;
  }
  // Direction d'un point, par rapport au corps
  bear(p, o) {
    const x = p.x - this.root.position.x,
      z = p.z - this.root.position.z,
      d = Math.hypot(x, z) || 1,
      a = Math.atan2(-x, -z) - this.yaw;
    return [Math.atan2(Math.sin(a), Math.cos(a)), Math.atan2(p.y - this.root.position.y, d), d];
  }
  sync(dt) {
    if (this.me) this.seat.lerp(SEATS[this.me], dt ? 1 - Math.exp(-dt * 9) : 1);
    else this.seat.set(this.loc.x, STAND + Math.sin(this.loc.b * 2) * 0.018, this.loc.z);
    // Le copilote marche jusqu'à son poste, ou jusqu'à la panne
    {
      const c = this.cp,
        g = this.coGo || SEATS[this.co],
        dx = g.x - c.x,
        dz = g.z - c.z,
        d = Math.hypot(dx, dz),
        st = Math.min(d, 1.5 * dt);
      this.coAt = !this.coGo && d < 0.05;
      this.coThere = !!this.coGo && d < 0.05;
      if (d > 0.001) {
        c.x += (dx / d) * st;
        c.z += (dz / d) * st;
      }
      c.b = (c.b || 0) + st * 4.2;
      const sit = this.coAt,
        ry = sit
          ? FACE[this.co] + ({ CANON: this.aimY * 0.6, PINCE: this.cY * 0.6 }[this.co] || 0)
          : this.coThere
            ? this.coGo.r || 0
            : Math.atan2(-dx, -dz),
        k = dt ? 1 - Math.exp(-dt * 8) : 1;
      let e = ry - c.r;
      e = Math.atan2(Math.sin(e), Math.cos(e));
      c.r += e * k;
      c.y += ((sit ? 0.22 : STAND - 0.06) - c.y) * k;
      this.copil.position.set(c.x, c.y, c.z);
      this.copil.rotation.y = c.r;
      const w = d > 0.05 ? Math.sin(c.b) * 0.6 : 0;
      this.cLeg.forEach((l, i) => {
        const v = i ? -w : w;
        l.rotation.x = sit ? 1.45 : v;
        l.k.rotation.x = sit ? -1.45 : -Math.max(0, -v) * 1.2;
      });
      this.cArm.forEach((l, i) => {
        l.rotation.x = sit || this.coThere ? 0 : -0.5 + (i ? w : -w) * 0.7;
      });
    }
    // Flammes, vapeur, plafonnier
    {
      const t = performance.now() * 0.001,
        F = this.fault,
        fe = F?.id === 'feu',
        fu = F?.id === 'fuite';
      this.flames.forEach((o, i) => {
        o.visible = fe;
        if (fe) {
          const u = (t * 1.6 + i * 0.37) % 1,
            h = 0.15 * (1 - u) * (1 - (F.p || 0) * 0.7);
          o.position.set(SPOT.feu.x + Math.sin(i * 2.4) * 0.2, SPOT.feu.y - 0.2 + u * 0.75, SPOT.feu.z - 0.04 - (i % 3) * 0.06);
          o.scale.set(h, h * 1.4, h);
        }
      });
      this.steam.forEach((o, i) => {
        o.visible = fu;
        if (fu) {
          const u = (t * 1.3 + i * 0.31) % 1;
          o.position.set(SPOT.fuite.x - u * 0.8, SPOT.fuite.y + u * u * 0.5, SPOT.fuite.z + Math.sin(i * 3) * u * 0.3);
          o.scale.setScalar(0.06 + u * 0.24);
        }
      });
      this.lamp.visible = !this.dark && !this.dead;
    }
    this.wake = clamp((this.wake || 0) + ((this.on || this.recall) && !this.dead && !this.dark ? dt / 0.9 : -dt / 1.1), 0, 1);
    const hu = LOW + (TALL - LOW) * this.wake * this.wake * (3 - 2 * this.wake);
    this.h += (hu - this.h) * (1 - Math.exp(-dt * 8));
    this.dir.set(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
    let fy = 0;
    this.stepped = null;
    const moving = this.legs.some(l => l.t < 1),
      bad = this.lame;
    for (const l of this.legs) {
      if (l.t >= 1) {
        const e = this.goal(l, A).distanceTo(l.foot);
        if (e > 3.4 || (e > 0.85 && !moving && !this.legs.some(o => o !== l && this.goal(o, B).distanceTo(o.foot) > e))) {
          l.t = 0;
          l.from.copy(l.foot);
        }
      }
      const broke = this.hp['p' + l.i] <= 0;
      if (l.t < 1) {
        l.t = Math.min(1, l.t + dt * (broke ? 1.7 : 2.7 + this.speed * 0.3));
        this.goal(l, l.to);
        const u = l.t * l.t * (3 - 2 * l.t);
        l.foot.lerpVectors(l.from, l.to, u);
        l.foot.y += Math.sin(l.t * Math.PI) * (broke ? 0.12 : 0.95);
        if (l.t >= 1) this.stepped = l;
      }
      fy += l.foot.y / 3;
    }
    // Balancement : le corps bascule vers la patte levée et retombe quand elle tape
    let nx = 0,
      nz = 0,
      up = 0;
    for (const l of this.legs) {
      const u = Math.sin(l.t * Math.PI) * (l.t < 1 ? 1 : 0);
      nx += Math.sin(l.an) * u;
      nz += Math.cos(l.an) * u;
      up += u;
    }
    const k = 1 - Math.exp(-dt * 7),
      lame = bad ? 0.05 : 0;
    this.sway += (nx * 0.045 + (bad ? Math.sin(this.legs.find(l => this.hp['p' + l.i] <= 0).an) * -lame : 0) - this.sway) * k;
    this.nod += (-nz * 0.035 - this.nod) * k;
    this.bob = (this.bob || 0) + (up * 0.16 - (this.bob || 0)) * k;
    if (this.stepped) this.bob -= 0.1;
    const y = (this.pos.y + fy) / 2 + this.h + this.bob;
    this.yy = this.yy === undefined || !dt ? y : this.yy + (y - this.yy) * (1 - Math.exp(-dt * 9));
    this.root.position.set(this.pos.x, this.yy, this.pos.z);
    this.root.quaternion.setFromEuler(E.set(this.nod, this.yaw, this.sway));
    this.root.updateMatrixWorld();
    this.pose();
    // Bras
    this.rec *= Math.exp(-dt * 7);
    this.gunA.visible = this.hp.canon > 0;
    this.armA.visible = this.hp.pince > 0;
    this.gunA.rotation.set(this.wake * this.aimP - (1 - this.wake) * 0.75, this.wake * this.aimY, 0, 'YXZ');
    this.barrel.position.z = this.rec * 0.5;
    this.grip = Math.max(0, this.grip - dt);
    const t = this.grip ? 1 - this.grip / 0.62 : 0,
      ex = this.grip ? Math.sin(Math.min(1, t * 1.15) * Math.PI) : 0;
    this.ex = ex;
    this.armA.rotation.set(
      this.wake * this.cP * (0.5 + ex * 0.5) - (1 - this.wake) * 0.75,
      this.wake * (this.cY * (0.55 + ex * 0.45) - ex * 0.14),
      0,
      'YXZ',
    );
    this.fore.position.z = -ex * 3.6;
    for (const q of this.fing) q.rotation.x = this.gripT ? 0.55 - (t > 0.45 ? 0.75 : 0) : 0.3 - ex * 0.3;
    this.cool -= dt;
    if (this.load > 0 && (this.load -= dt) <= 0) {
      this.load = 0;
      this.shells = SHELLS;
      this.reloaded = true;
    }
    this.shell.visible = !this.on;
    this.inside.visible = this.on;
    const w = (this.on || this.recall) && !this.dead && !this.dark ? 1 : this.dead || this.dark ? 0 : 0.22;
    this.eyeM.color.setRGB(1.5 * w + 0.05, 0.75 * w + 0.03, 0.18 * w + 0.02);
  }
  pose() {
    for (const l of this.legs) {
      const broke = this.hp['p' + l.i] <= 0;
      A.set(Math.sin(l.an) * 1.45, -0.85, Math.cos(l.an) * 1.45)
        .applyQuaternion(this.root.quaternion)
        .add(this.root.position);
      B.copy(l.foot);
      B.y += 0.2;
      const dd = Math.min(BONE * 1.98, A.distanceTo(B)),
        k = Math.sqrt(Math.max(0, BONE * BONE - (dd * dd) / 4)) * (broke ? 0.55 : 1),
        n = l.an + this.yaw,
        kn = l.knee;
      kn.copy(A).add(B).multiplyScalar(0.5);
      kn.x += Math.sin(n) * k * 0.72;
      kn.z += Math.cos(n) * k * 0.72;
      kn.y += k * 0.78;
      bone(l.up, A, kn, 0.5);
      bone(l.lo, kn, B, 0.32);
      l.jo.position.copy(kn);
      l.jo.rotation.y = n;
      l.pad.position.copy(l.foot);
      l.pad.position.y += 0.1;
      l.pad.rotation.y = n;
    }
  }
  cabin(q) {
    this.root.quaternion.copy(q);
    this.root.updateMatrixWorld();
  }
  // Une balle au monde -> la pièce touchée
  hitAt(p) {
    const dx = p.x - this.pos.x,
      dz = p.z - this.pos.z,
      y = p.y - this.pos.y;
    if (Math.hypot(dx, dz) > 2.15 || y < -0.2 || y > this.h + 1.8) return null;
    A.copy(p).sub(this.root.position).applyQuaternion(Q2.copy(this.root.quaternion).invert());
    if (A.y < -1.1) {
      let b = null,
        m = 9;
      for (const l of this.legs) {
        const d = Math.hypot(Math.sin(l.an) - A.x, Math.cos(l.an) - A.z);
        if (d < m) {
          m = d;
          b = l;
        }
      }
      return 'p' + b.i;
    }
    if (A.x > 1.15 && this.hp.canon > 0) return 'canon';
    if (A.x < -1.15 && this.hp.pince > 0) return 'pince';
    return 'corps';
  }
  damage(k, n) {
    const was = this.hp[k];
    if (was <= 0) {
      if (k === 'corps') return null;
      k = 'corps';
    }
    const b = this.hp[k];
    this.hp[k] = Math.max(0, b - n);
    this.hitP[k] = 1;
    return b > 0 && this.hp[k] <= 0 ? k : null;
  }
  worst() {
    let b = null,
      m = 0.995;
    for (const k in PARTS) {
      const r = this.hp[k] / PARTS[k][1];
      if (r < m) {
        m = r;
        b = k;
      }
    }
    return b;
  }
  muzzle(o = V()) {
    this.root.updateMatrixWorld();
    return o.set(0, 0, -2.55).applyMatrix4(this.barrel.matrixWorld);
  }
  look(o, d, inside, bag) {
    if (inside) return null;
    A.copy(this.root.position)
      .setY(this.root.position.y - 0.7)
      .sub(o);
    const l = A.length();
    if (l > 6 || Math.acos(clamp(A.dot(d) / l, -1, 1)) > Math.atan(1.9 / l) + 0.05) return null;
    const w = this.worst();
    if (w && bag.metal) return { id: 'fix', s: `Réparer : ${PARTS[w][0].toLowerCase()} ${Math.round((this.hp[w] / PARTS[w][1]) * 100)} %` };
    if (this.dead) return { id: 'none', s: 'HS : apporte du métal' };
    if (bag.kg) return { id: 'mstore', s: `Ranger en soute (${bag.kg} kg)` };
    if (this.kg) return { id: 'mtake', s: `Vider la soute (${this.kg} kg)` };
    return null;
  }
  screen() {}
  // Terminaux : radar et état au centre, soute à gauche, moteur à droite
  draw(foes, ores, P, water = 100, clock = 0, temp = 20) {
    if (this.dark) {
      for (const s of [this.s0, this.s1, this.s2, this.s3, this.s4, this.s5, this.s6, this.s7]) {
        s.g.fillStyle = '#0a0503';
        s.g.fillRect(0, 0, s.w, s.h);
        if (s === this.s5 || s === this.s0) {
          s.g.font = '16px VT323, monospace';
          s.g.fillStyle = '#7a2f14';
          s.g.textAlign = 'center';
          s.g.fillText('BATTERIE 0%', s.w / 2, s.h / 2);
        }
        s.t.needsUpdate = true;
      }
      return;
    }
    for (const k in this.hitP) if ((this.hitP[k] -= 0.12) <= 0) delete this.hitP[k];
    const face = (s, f) => {
      const g = s.g;
      g.fillStyle = '#1a0d05';
      g.fillRect(0, 0, s.w, s.h);
      g.strokeStyle = '#8a5a1e';
      g.lineWidth = 1;
      g.strokeRect(2.5, 2.5, s.w - 5, s.h - 5);
      f(g, (t, x, y, a = 'left', z = 16, c = AM) => {
        g.font = z + 'px VT323, monospace';
        g.textAlign = a;
        g.fillStyle = c;
        g.fillText(t, x, y);
      });
      s.t.needsUpdate = true;
    };
    if (this.fault?.id === 'ecran')
      face(this.s0, (g, t) => {
        for (let i = 0; i < 260; i++) {
          g.fillStyle = ['#ffb43c', '#6a4216', '#ffe2b4', '#2a1508'][i % 4];
          g.fillRect(Math.random() * 208, Math.random() * 116, 3 + Math.random() * 16, 2);
        }
        g.fillStyle = '#1a0d05';
        g.fillRect(50, 46, 108, 24);
        t('ÉCRAN EN PANNE', 104, 63, 'center', 18, RED);
      });
    else
      face(this.s0, (g, t) => {
        const cx = 58,
          cy = 60,
          r = 48;
        g.strokeStyle = '#6a4216';
        g.beginPath();
        for (let i = -4; i <= 4; i++) {
          g.moveTo(cx + i * 12 + 0.5, cy - r);
          g.lineTo(cx + i * 12 + 0.5, cy + r);
          g.moveTo(cx - r, cy + i * 12 + 0.5);
          g.lineTo(cx + r, cy + i * 12 + 0.5);
        }
        g.stroke();
        g.strokeStyle = AM;
        g.strokeRect(cx - r + 0.5, cy - r + 0.5, r * 2, r * 2);
        const a = (clock * 1.7) % 6.283;
        g.fillStyle = 'rgba(255,180,60,.28)';
        g.beginPath();
        g.moveTo(cx, cy);
        g.arc(cx, cy, r - 1, a - 0.5, a);
        g.fill();
        g.strokeStyle = AM;
        g.beginPath();
        g.moveTo(cx, cy);
        g.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
        g.stroke();
        const c = Math.cos(this.yaw),
          s = Math.sin(this.yaw),
          at = (x, z) => {
            const X = x - P.x,
              Z = z - P.z;
            return [cx + ((X * c - Z * s) * r) / 70, cy + ((X * s + Z * c) * r) / 70];
          };
        for (const [L, col, q] of [
          [ores, '#ffe2b4', 2],
          [foes, RED, 3],
        ])
          for (const o of L) {
            const [u, v] = at(o.x, o.z);
            if (Math.abs(u - cx) < r - 2 && Math.abs(v - cy) < r - 2) {
              g.fillStyle = col;
              g.fillRect(Math.round(u) - q, Math.round(v) - q, q * 2, q * 2);
            }
          }
        g.fillStyle = '#fff';
        g.beginPath();
        g.moveTo(cx, cy - 6);
        g.lineTo(cx + 4, cy + 4);
        g.lineTo(cx - 4, cy + 4);
        g.fill();
        // Silhouette : chaque pièce prend la couleur de son état
        const X = 160,
          Y = 50,
          col = k => {
            const q = this.hp[k] / PARTS[k][1];
            return this.hitP[k] > 0.5 ? '#fff' : q <= 0 ? '#4a2412' : q < 0.4 ? RED : q < 0.75 ? '#d98a2c' : AM;
          };
        t('ÉTAT', 118, 18);
        g.fillStyle = col('corps');
        g.fillRect(X - 15, Y - 11, 30, 18);
        g.fillStyle = '#1a0d05';
        g.fillRect(X - 9, Y - 6, 18, 4);
        g.fillStyle = col('pince');
        g.fillRect(X - 24, Y - 15, 6, 17);
        g.fillRect(X - 27, Y - 20, 12, 4);
        g.fillStyle = col('canon');
        g.fillRect(X + 18, Y - 22, 6, 24);
        g.lineWidth = 4;
        for (const [k, x0, x1, x2] of [
          ['p1', 11, 29, 24],
          ['p2', -11, -29, -24],
          ['p0', 0, 9, 0],
        ]) {
          g.strokeStyle = col(k);
          g.beginPath();
          g.moveTo(X + x0, Y + 9);
          g.lineTo(X + x1, Y + 16);
          g.lineTo(X + x2, Y + 34);
          g.stroke();
        }
        g.lineWidth = 1;
        for (let i = 0; i < SHELLS; i++) {
          g.fillStyle = this.load || i >= this.shells ? '#4a2c10' : AM;
          g.fillRect(118 + i * 13, 96, 10, 10);
        }
        if (this.load) {
          g.fillStyle = AM;
          g.fillRect(118, 108, 75 * (1 - this.load / 2.6), 2);
        }
      });
    const D = p => Math.round(Math.hypot(p.x - P.x, p.z - P.z)),
      G = {};
    for (const o of this.items) {
      const e = (G[o.n] ||= [0, 0]);
      e[0]++;
      e[1] += o.kg;
    }
    const L = Object.entries(G);
    const row = (t, a, b, i, c = AM) => {
        t(a, 6, 29 + i * 13, 'left', 16, c);
        t(b, 75, 29 + i * 13, 'right', 16, c);
      },
      top = (g, t, a, b = '', c = AM) => {
        t(a, 6, 14);
        t(b, 75, 14, 'right', 16, c);
        g.fillStyle = '#8a5a1e';
        g.fillRect(6, 17, 69, 1);
      };
    // Gauche : radar. Droite : pièces abîmées. Plafond : équipage. Parois : soute et marche
    face(this.s1, (g, t) => {
      top(g, t, 'RADAR', this.ping > 0 ? 'ACTIF' : '', '#ffe2b4');
      const l = [...ores.map(o => [o.n || 'MINERAI', D(o), AM]), ...foes.map(o => ['CIBLE', D(o), RED])]
        .filter(e => e[1] < 160)
        .sort((a, b) => a[1] - b[1])
        .slice(0, 3);
      if (!l.length) t('RIEN', 40, 42, 'center');
      l.forEach(([n, d, c], i) => row(t, nom(n), d, i, c));
    });
    face(this.s2, (g, t) => {
      top(g, t, 'PIÈCES', 'M' + this.items.filter(o => metal(o)).length);
      const l = [
        ['COQUE', 'corps'],
        ['CANON', 'canon'],
        ['PINCE', 'pince'],
        ['PATTE1', 'p0'],
        ['PATTE2', 'p1'],
        ['PATTE3', 'p2'],
      ]
        .map(([n, k]) => [n, this.hp[k] / PARTS[k][1]])
        .filter(e => e[1] < 0.995)
        .sort((a, b) => a[1] - b[1])
        .slice(0, 3);
      if (!l.length) t('TOUT OK', 40, 42, 'center');
      l.forEach(([n, r], i) => row(t, n, Math.round(r * 100) + '%', i, r < 0.4 ? RED : AM));
    });
    face(this.s3, (g, t) => {
      t('MOI', 8, 20);
      t(this.me || 'DEBOUT', 120, 20, 'right', 16, '#ffe2b4');
      t('COPILOTE', 8, 38);
      t(this.co, 120, 38, 'right', 16, '#ffe2b4');
    });
    face(this.s4, (g, t) => {
      top(g, t, 'SOUTE', this.kg + 'KG');
      if (!L.length) t('VIDE', 40, 42, 'center');
      L.slice(0, 3).forEach(([n, e], i) => row(t, nom(n), 'x' + e[0], i));
    });
    face(this.s5, (g, t) => {
      const b = this.bat;
      top(g, t, 'BATTERIE', Math.round(b * 100) + '%', b < 0.2 ? RED : AM);
      g.strokeStyle = AM;
      g.strokeRect(6.5, 22.5, 66, 11);
      g.fillStyle = b < 0.2 ? RED : AM;
      g.fillRect(8, 24, 64 * b, 9);
      row(t, 'SOLEIL', Math.round(this.sun * 100) + '%', 1.3);
      row(t, 'KM/H', Math.round(this.speed * 3.6), 2.2);
    });
    // Console radar : tout ce qui est autour, à grande portée
    this.odd = !this.odd;
    if (this.odd)
      face(this.s6, (g, t) => {
        const cx = 78,
          cy = 82,
          r = 66,
          RG = 260;
        t('RADAR 260 M', 10, 14);
        t(this.ping > 0 ? Math.ceil(this.ping) + ' S' : 'PRÊT', 190, 14, 'right', 16, '#ffe2b4');
        g.strokeStyle = '#6a4216';
        for (const k of [0.33, 0.66, 1]) {
          g.beginPath();
          g.arc(cx, cy, r * k, 0, 7);
          g.stroke();
        }
        g.beginPath();
        g.moveTo(cx - r, cy);
        g.lineTo(cx + r, cy);
        g.moveTo(cx, cy - r);
        g.lineTo(cx, cy + r);
        g.stroke();
        const a = (clock * 1.4) % 6.283;
        g.fillStyle = 'rgba(255,180,60,.25)';
        g.beginPath();
        g.moveTo(cx, cy);
        g.arc(cx, cy, r, a - 0.6, a);
        g.fill();
        const c = Math.cos(this.yaw),
          n = Math.sin(this.yaw),
          dot = (o, col, q) => {
            const X = o.x - P.x,
              Z = o.z - P.z,
              u = ((X * c - Z * n) * r) / RG,
              v = ((X * n + Z * c) * r) / RG;
            if (Math.hypot(u, v) > r) return;
            g.fillStyle = col;
            g.fillRect(Math.round(cx + u) - q, Math.round(cy + v) - q, q * 2, q * 2);
          };
        ores.forEach(o => dot(o, '#ffe2b4', 2));
        foes.forEach(o => dot(o, RED, 2));
        g.fillStyle = '#fff';
        g.fillRect(cx - 1, cy - 1, 3, 3);
        const l = [...ores.map(o => [o.n, D(o), AM]), ...foes.map(o => ['CIBLE', D(o), RED])]
          .filter(e => e[1] < RG)
          .sort((a, b) => a[1] - b[1])
          .slice(0, 7);
        l.forEach(([k, d, q], i) => {
          t(nom(k), 150, 34 + i * 16, 'left', 12, q);
          t(d, 192, 34 + i * 16, 'right', 12, q);
        });
      });
    else
      face(this.s7, (g, t) => {
        t('ÉTAT DU ROBOT', 10, 14);
        const F = this.fault;
        t(F ? 'PANNE' : 'OK', 190, 14, 'right', 16, F ? RED : '#ffe2b4');
        [
          ['COQUE', 'corps'],
          ['CANON', 'canon'],
          ['PINCE', 'pince'],
          ['PATTE AR.', 'p0'],
          ['PATTE DR.', 'p1'],
          ['PATTE G.', 'p2'],
        ].forEach(([n, k], i) => {
          const q = this.hp[k] / PARTS[k][1],
            c = q < 0.4 ? RED : AM,
            y = 32 + i * 16;
          t(n, 10, y, 'left', 16, c);
          g.strokeStyle = '#6a4216';
          g.strokeRect(78.5, y - 9.5, 78, 9);
          g.fillStyle = c;
          g.fillRect(80, y - 8, 76 * q, 7);
          t(Math.round(q * 100), 190, y, 'right', 16, c);
        });
        t('MÉTAL EN SOUTE', 10, 130);
        t(this.items.filter(o => metal(o)).length, 190, 130, 'right');
        t(
          F ? { feu: 'FEU AU COFFRET', fuite: 'FUITE AU TUYAU', ecran: 'ÉCRAN DU PUPITRE' }[F.id] : 'DEHORS ' + Math.round(temp) + ' DEGRÉS',
          10,
          146,
          'left',
          16,
          F ? RED : AM,
        );
      });
  }
}
