// Objets physiques
import * as THREE from 'three/webgpu';
import RAPIER from 'rapier';
import { ground, boxGeo } from './world.js';
import { OBJETS, couleur } from './objets.js';
import { rnd, V3, partage } from './base.js';

export function physique(G) {
  const { phys, scene } = G;
  partage(G, {
    get NC() {
      return NC;
    },
    get dyn() {
      return dyn;
    },
    get D() {
      return D;
    },
    get M() {
      return M;
    },
    get Q() {
      return Q;
    },
    get P() {
      return P;
    },
    get S() {
      return S;
    },
    get COL() {
      return COL;
    },
    get byCol() {
      return byCol;
    },
    get bloc() {
      return bloc;
    },
    get debris() {
      return debris;
    },
  });
  const NC = 14,
    ND = 96,
    dyn = new THREE.InstancedMesh(boxGeo, new THREE.MeshLambertNodeMaterial(), NC + ND);
  dyn.castShadow = dyn.receiveShadow = true;
  dyn.frustumCulled = false;
  scene.add(dyn);
  const D = [],
    M = new THREE.Matrix4(),
    Q = new THREE.Quaternion(),
    P = V3(),
    S = V3(),
    COL = new THREE.Color();
  const mkBody = (s, p, vel, d) => {
    const b = phys.createRigidBody(
      RAPIER.RigidBodyDesc.dynamic().setTranslation(p.x, p.y, p.z).setCanSleep(true).setLinearDamping(0.15).setAngularDamping(0.4),
    );
    const c = phys.createCollider(
      RAPIER.ColliderDesc.cuboid(s.x / 2, s.y / 2, s.z / 2)
        .setDensity(d)
        .setFriction(0.8),
      b,
    );
    if (vel) b.setLinvel(vel, true);
    return [b, c];
  };
  const byCol = new Map();
  for (let i = 0; i < NC; i++) {
    const k = i % 3,
      x = i < 8 ? -5 + (i % 4) * 1.35 : -31 + (i % 3) * 1.4,
      z = i < 8 ? 33 - (i >> 2) * 1.35 : 3 - (((i - 8) / 3) | 0) * 1.5,
      s = V3(1.05 + k * 0.12, 1, 1.05);
    const p = V3(x, ground(x, z) + 0.8 + (i % 5 === 0 ? 1.1 : 0), z),
      [b, c] = mkBody(s, p, null, 0.5);
    D.push({ b, c, s });
    byCol.set(c.handle, D[i]);
    dyn.setColorAt(i, COL.set(k ? '#7a4826' : '#96602f'));
  }
  for (let i = 0; i < ND; i++) {
    D.push(null);
    dyn.setColorAt(NC + i, COL.set(i % 2 ? '#22120b' : '#5b3520'));
  }
  let dn = 0;
  // Ce qu'un robot détruit laisse : la cellule d'abord, puis du vrac
  const RESTES = ['ACIER', 'CUIVRE', 'CABLE', 'PLAQUE', 'VIS'];
  // Un bloc à ramasser, avec son poids
  function bloc(p, v, res) {
    const k = NC + (dn++ % ND);
    if (D[k]) phys.removeRigidBody(D[k].b);
    const q = 0.2 + Math.cbrt(res.kg) * 0.1,
      s = V3(q * rnd(0.8, 1.2), q * rnd(0.7, 1), q * rnd(0.8, 1.2)),
      [b, c] = mkBody(s, p, { x: v.x, y: v.y, z: v.z }, 1.5);
    b.setAngvel({ x: rnd(-5, 5), y: rnd(-5, 5), z: rnd(-5, 5) }, true);
    dyn.setColorAt(k, COL.set(couleur(res.n)));
    dyn.instanceColor.needsUpdate = true;
    return (D[k] = { b, c, s, k, life: 420, res });
  }
  function debris(p, dir) {
    for (let i = 0; i < 9; i++) {
      const k = NC + (dn++ % ND);
      if (D[k]) phys.removeRigidBody(D[k].b);
      const s = V3(rnd(0.18, 0.7), rnd(0.14, 0.4), rnd(0.18, 0.8)),
        [b, c] = mkBody(
          s,
          V3(p.x + rnd(-0.5, 0.5), p.y + rnd(-0.3, 0.5), p.z + rnd(-0.5, 0.5)),
          { x: dir.x * 5 + rnd(-4, 4), y: rnd(2, 7), z: dir.z * 5 + rnd(-4, 4) },
          1.5,
        ),
        n = i === 0 ? 'CELLULE' : RESTES[(Math.random() * 5) | 0];
      b.setAngvel({ x: rnd(-9, 9), y: rnd(-9, 9), z: rnd(-9, 9) }, true);
      dyn.setColorAt(k, COL.set(couleur(n)));
      D[k] = {
        b,
        c,
        s,
        k,
        life: 420,
        res: { n, kg: n === 'VIS' ? 0.25 : Math.max(1, Math.round((1 + s.x * s.y * s.z * 60) * (OBJETS[n].dense || 1))) },
      };
    }
    dyn.instanceColor.needsUpdate = true;
  }
}
