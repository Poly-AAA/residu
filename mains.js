// Vue à la première personne
import * as THREE from 'three/webgpu';
import { ground, boxGeo } from './world.js';
import { V3, partage } from './base.js';

export function mains(G) {
  const { scene, cam, M, Q, P, S, Z } = G;
  partage(G, {
    get gun() {
      return gun;
    },
    get fist() {
      return fist;
    },
    get gm() {
      return gm;
    },
    get gs() {
      return gs;
    },
    get gb() {
      return gb;
    },
    get mag() {
      return mag;
    },
    get fl() {
      return fl;
    },
    get slate() {
      return slate;
    },
    get slB() {
      return slB;
    },
    get slG() {
      return slG;
    },
    get slH() {
      return slH;
    },
    get drill() {
      return drill;
    },
    get bit() {
      return bit;
    },
    get spade() {
      return spade;
    },
    get heap() {
      return heap;
    },
    get claw() {
      return claw;
    },
    get cable() {
      return cable;
    },
    get drawCable() {
      return drawCable;
    },
  });
  const gun = new THREE.Group(),
    fist = new THREE.Group();
  cam.add(gun, fist);
  const gm = new THREE.MeshLambertNodeMaterial({ color: '#1f110a', fog: false }),
    gs = new THREE.MeshLambertNodeMaterial({ color: '#50301d', fog: false }),
    ga = new THREE.MeshBasicNodeMaterial({ color: '#ffa62e', fog: false });
  const gb = (p, m, sx, sy, sz, x, y, z, rx = 0, rz = 0) => {
    const o = new THREE.Mesh(boxGeo, m);
    o.scale.set(sx, sy, sz);
    o.position.set(x, y, z);
    o.rotation.set(rx, 0, rz);
    p.add(o);
    return o;
  };
  gb(gun, gm, 0.07, 0.1, 0.5, 0, 0, 0);
  gb(gun, gs, 0.05, 0.06, 0.34, 0, 0.005, -0.38);
  gb(gun, gm, 0.032, 0.032, 0.2, 0, 0.012, -0.62);
  gb(gun, gs, 0.075, 0.03, 0.3, 0, 0.062, -0.06);
  const mag = gb(gun, gs, 0.045, 0.18, 0.09, 0, -0.12, -0.08, 0.18);
  gb(gun, gm, 0.05, 0.14, 0.06, 0, -0.1, 0.14, -0.35);
  gb(gun, gm, 0.055, 0.11, 0.2, 0, -0.02, 0.32);
  gb(gun, gm, 0.008, 0.075, 0.03, -0.038, 0.115, -0.03);
  gb(gun, gm, 0.008, 0.075, 0.03, 0.038, 0.115, -0.03);
  gb(gun, gm, 0.084, 0.008, 0.03, 0, 0.156, -0.03);
  const dot = gb(gun, ga, 0.005, 0.005, 0.002, 0, 0.115, -0.035);
  gb(gun, ga, 0.003, 0.018, 0.1, -0.037, 0.01, -0.1);
  gb(gun, gs, 0.09, 0.09, 0.12, 0.015, -0.12, 0.15, 0.3);
  gb(gun, gm, 0.1, 0.1, 0.42, 0.06, -0.2, 0.37, 0.4);
  const fl = gb(gun, new THREE.MeshBasicNodeMaterial({ color: '#ffe9b0', fog: false }), 0.12, 0.12, 0.2, 0, 0.012, -0.8);
  fl.visible = false;
  gb(fist, gs, 0.13, 0.12, 0.13, 0, 0, 0);
  gb(fist, gm, 0.135, 0.035, 0.05, 0, 0.03, -0.06);
  gb(fist, gm, 0.135, 0.035, 0.05, 0, -0.02, -0.06);
  gb(fist, gm, 0.11, 0.11, 0.5, 0.0, -0.02, 0.3);
  gb(fist, gs, 0.13, 0.13, 0.1, 0, -0.02, 0.2);
  gb(fist, ga, 0.02, 0.004, 0.1, 0, 0.066, 0.02);

  const slate = new THREE.Group();
  cam.add(slate);
  const slB = gb(slate, gm, 1, 1, 0.02, 0, 0, 0),
    slG = gb(slate, gs, 0.1, 0.14, 0.08, 0, 0, 0),
    slH = gb(slate, gs, 0.1, 0.14, 0.08, 0, 0, 0);

  const drill = new THREE.Group();
  cam.add(drill);
  drill.visible = false;
  const dm = new THREE.MeshLambertNodeMaterial({ color: '#b0622c', fog: false }),
    dl = new THREE.MeshLambertNodeMaterial({ color: '#a58a70', fog: false });
  gb(drill, dm, 0.1, 0.1, 0.2, 0, 0, 0.04);
  gb(drill, dm, 0.07, 0.07, 0.08, 0, 0, -0.1);
  gb(drill, gm, 0.11, 0.03, 0.06, 0, 0.055, 0.02);
  gb(drill, gs, 0.03, 0.03, 0.1, 0.085, 0.01, 0.08);
  gb(drill, gs, 0.03, 0.03, 0.1, -0.085, 0.01, 0.08);
  gb(drill, gs, 0.07, 0.07, 0.22, 0.02, -0.07, 0.2);
  const bit = new THREE.Group();
  drill.add(bit);
  bit.position.z = -0.14;
  for (let i = 0; i < 7; i++) gb(bit, i % 2 ? gs : dl, 0.062 - i * 0.007, 0.022, 0.05, 0, 0, -0.02 - i * 0.042, 0, i * 0.8);
  const spade = new THREE.Group();
  cam.add(spade);
  spade.visible = false;
  gb(spade, gs, 0.035, 0.035, 0.8, 0, 0, 0.1);
  gb(spade, gm, 0.19, 0.02, 0.26, 0, -0.01, -0.42);
  gb(spade, gm, 0.19, 0.06, 0.02, 0, 0.015, -0.3);
  gb(spade, gm, 0.1, 0.1, 0.13, 0, -0.01, 0.02);
  gb(spade, gm, 0.1, 0.1, 0.13, 0, -0.01, 0.36);
  const heap = gb(spade, new THREE.MeshLambertNodeMaterial({ color: '#e08a40', fog: false }), 0.15, 0.07, 0.2, 0, 0.035, -0.42);
  const claw = new THREE.Group();
  cam.add(claw);
  claw.visible = false;
  claw.scale.setScalar(0.5);
  claw.position.set(0.1, -0.2, -0.5);
  gb(claw, gs, 0.1, 0.1, 0.13, 0, -0.03, 0.06);
  gb(claw, gm, 0.03, 0.16, 0.03, 0, 0.06, -0.02);
  gb(claw, gm, 0.1, 0.03, 0.03, 0.04, 0.14, -0.02);
  gb(claw, gm, 0.03, 0.08, 0.03, 0.08, 0.11, -0.02);
  gb(claw, gm, 0.1, 0.1, 0.4, 0.03, -0.08, 0.3, 0.2);
  const NCB = 9,
    cable = new THREE.InstancedMesh(boxGeo, new THREE.MeshLambertNodeMaterial({ color: '#1a0e08' }), NCB + 1);
  cable.frustumCulled = false;
  cable.visible = false;
  scene.add(cable);
  function drawCable(a, b, len, held) {
    const d = a.distanceTo(b),
      sag = Math.sqrt(Math.max(0, len * len - d * d)) * 0.4,
      q0 = V3(),
      q1 = a.clone(),
      pt = (t, o) => {
        o.copy(a).lerp(b, t);
        o.y -= Math.sin(t * Math.PI) * sag;
        o.y = Math.max(o.y, Math.min(ground(o.x, o.z) + 0.04, Math.max(a.y, b.y)));
        return o;
      };
    for (let i = 0; i < NCB; i++) {
      q0.copy(q1);
      pt((i + 1) / NCB, q1);
      G.T1.copy(q1).sub(q0);
      const l = G.T1.length() || 0.01;
      Q.setFromUnitVectors(Z, G.T1.divideScalar(l));
      cable.setMatrixAt(i, M.compose(P.copy(q0).add(q1).multiplyScalar(0.5), Q, S.set(0.035, 0.035, l + 0.02)));
    }
    cable.setMatrixAt(NCB, M.compose(P.copy(b), Q, held ? S.set(0, 0, 0) : S.set(0.16, 0.16, 0.3)));
    cable.instanceMatrix.needsUpdate = true;
  }
}
