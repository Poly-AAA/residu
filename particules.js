// Particules : poussière, impacts, traceurs, pièces
import * as THREE from 'three/webgpu';
import { boxGeo } from './world.js';
import { rnd, V3, partage } from './base.js';

export function particules(G) {
  const { scene, COL } = G;
  partage(G, {
    get fx() {
      return fx;
    },
    get F() {
      return F;
    },
    get ID() {
      return ID;
    },
    get Z() {
      return Z;
    },
    get puff() {
      return puff;
    },
    get sand() {
      return sand;
    },
    get tracer() {
      return tracer;
    },
    get NB() {
      return NB;
    },
    get blm() {
      return blm;
    },
    get bolts() {
      return bolts;
    },
    get NL() {
      return NL;
    },
    get lm() {
      return lm;
    },
    get loot() {
      return loot;
    },
    get drop() {
      return drop;
    },
  });
  const NF = 260,
    fxm = new THREE.MeshBasicNodeMaterial(),
    fx = new THREE.InstancedMesh(boxGeo, fxm, NF);
  fx.frustumCulled = false;
  scene.add(fx);
  const F = Array.from({ length: NF }, (_, i) => ({ i, p: V3(), v: V3(), s: V3(), life: 0, max: 1, g: 0, dir: null, dust: i < 90 }));
  let fn = 90;
  const ID = new THREE.Quaternion(),
    Z = V3(0, 0, 1);
  for (const f of F)
    if (f.dust) {
      f.p.set(rnd(-20, 20), rnd(0, 9), rnd(-20, 20));
      f.v.set(rnd(2, 5), rnd(-0.3, 0.4), rnd(0.5, 2));
      const s = rnd(0.015, 0.05);
      f.s.set(s, s, s);
      fx.setColorAt(f.i, COL.set(f.i % 4 ? '#e8b070' : '#ffe0a8'));
    }
  function puff(p, n, col, sp, size, g = 9, up = 1) {
    for (let k = 0; k < n; k++) {
      const f = F[90 + (fn++ % (NF - 90))];
      f.p.copy(p);
      f.v.set(rnd(-sp, sp), rnd(0, sp) * up, rnd(-sp, sp));
      const s = size * rnd(0.5, 1.4);
      f.s.set(s, s, s);
      f.life = f.max = rnd(0.25, 0.7);
      f.g = g;
      f.dir = null;
      fx.setColorAt(f.i, COL.set(col));
    }
  }
  function sand(p, k) {
    for (let n = 0; n < 2; n++) {
      const f = F[90 + (fn++ % (NF - 90))],
        d = G.car.dir,
        sg = G.car.speed < 0 ? 1 : -1;
      f.p.copy(p);
      f.v.set(d.x * sg * rnd(2, 5) + rnd(-1, 1), rnd(1.5, 3.5 + k * 3), d.z * sg * rnd(2, 5) + rnd(-1, 1));
      const s = rnd(0.08, 0.16 + k * 0.16);
      f.s.set(s, s, s);
      f.life = f.max = rnd(0.4, 0.9);
      f.g = 8;
      f.dir = null;
      fx.setColorAt(f.i, COL.set(n ? '#e8a860' : '#c98242'));
    }
  }
  function tracer(a, b, col) {
    const f = F[90 + (fn++ % (NF - 90))];
    const d = a.distanceTo(b);
    f.p.copy(a).add(b).multiplyScalar(0.5);
    f.v.set(0, 0, 0);
    f.s.set(0.03, 0.03, d);
    f.life = f.max = 0.06;
    f.g = 0;
    f.dir = new THREE.Quaternion().setFromUnitVectors(Z, b.clone().sub(a).normalize());
    fx.setColorAt(f.i, COL.set(col));
  }
  const NB = 48,
    blm = new THREE.InstancedMesh(boxGeo, new THREE.MeshBasicNodeMaterial({ color: '#ff5a26', fog: false }), NB);
  blm.frustumCulled = false;
  scene.add(blm);
  const bolts = Array.from({ length: NB }, () => ({ on: 0, p: V3(), v: V3() }));
  const NL = 40,
    lm = new THREE.InstancedMesh(boxGeo, new THREE.MeshBasicNodeMaterial({ color: '#ffb43c' }), NL);
  lm.frustumCulled = false;
  scene.add(lm);
  const loot = Array.from({ length: NL }, () => ({ n: 0, p: V3(), v: V3() }));
  function drop(p, n, v = 1) {
    for (let i = 0; i < n; i++) {
      const l = loot.find(l => !l.n);
      if (!l) return;
      l.n = v;
      l.p.copy(p);
      l.v.set(rnd(-3, 3), rnd(3, 6), rnd(-3, 3));
    }
  }
}
