// Traces dans le sable : pas et pneus. Elles s'effacent avec le temps.
import * as THREE from 'three/webgpu';
import { ground } from './world.js';
const M = new THREE.Matrix4(),
  Q = new THREE.Quaternion(),
  Q2 = new THREE.Quaternion(),
  UP = new THREE.Vector3(0, 1, 0),
  N = new THREE.Vector3(),
  P = new THREE.Vector3(),
  S = new THREE.Vector3(),
  Z0 = new THREE.Matrix4().makeScale(0, 0, 0);
export const LIFE = 150;
export class Tracks {
  constructor(scene, n = 1700) {
    this.n = n;
    this.i = 0;
    this.old = 0;
    this.born = new Float32Array(n).fill(-1e9);
    this.mine = [];
    const m = (this.mesh = new THREE.InstancedMesh(
      new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
      new THREE.MeshBasicNodeMaterial({ color: '#2a1005', transparent: true, opacity: 0.42, depthWrite: false }),
      n,
    ));
    m.frustumCulled = false;
    m.renderOrder = 1;
    for (let i = 0; i < n; i++) m.setMatrixAt(i, Z0);
    scene.add(m);
  }
  add(t, x, z, yaw, w, l) {
    const e = 0.18;
    N.set(ground(x - e, z) - ground(x + e, z), 2 * e, ground(x, z - e) - ground(x, z + e)).normalize();
    Q.setFromUnitVectors(UP, N).multiply(Q2.setFromAxisAngle(UP, yaw));
    P.set(x, ground(x, z), z).addScaledVector(N, 0.025);
    this.mesh.setMatrixAt(this.i, M.compose(P, Q, S.set(w, 1, l)));
    this.born[this.i] = t;
    this.i = (this.i + 1) % this.n;
    this.mesh.instanceMatrix.needsUpdate = true;
  }
  // Piste du joueur : ce que les pillards peuvent suivre
  mark(t, x, z) {
    const L = this.mine,
      q = L[L.length - 1];
    if (q && Math.hypot(q.x - x, q.z - z) < 2) return;
    L.push({ x, z, t });
    if (L.length > 160) L.shift();
  }
  follow(t, x, z) {
    let b = -1,
      m = 5;
    const L = this.mine;
    for (let i = 0; i < L.length; i++) {
      if (t - L[i].t > LIFE) continue;
      const d = Math.hypot(L[i].x - x, L[i].z - z);
      if (d < m) {
        m = d;
        b = i;
      }
    }
    return b < 0 || b > L.length - 3 ? null : L[Math.min(L.length - 1, b + 8)];
  }
  update(t) {
    for (let k = 0; k < 24; k++) {
      const i = (this.old = (this.old + 1) % this.n);
      if (this.born[i] > -1e8 && t - this.born[i] > LIFE) {
        this.born[i] = -1e9;
        this.mesh.setMatrixAt(i, Z0);
        this.mesh.instanceMatrix.needsUpdate = true;
      }
    }
  }
}
