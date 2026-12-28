// Dépanneur : un engin volant vient, soulève le buggy, le remet sur ses roues, repart.
import * as THREE from 'three/webgpu';
import { ground, boxGeo, LIMIT } from './world.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z),
  Q0 = new THREE.Quaternion(),
  Q1 = new THREE.Quaternion(),
  UP = V(0, 1, 0),
  M = new THREE.Matrix4(),
  K = new THREE.Color(),
  sm = x => {
    x = Math.min(1, Math.max(0, x));
    return x * x * (3 - 2 * x);
  };
export const COST = 5;
export class Tow {
  constructor(scene, car) {
    this.car = car;
    this.t = -1;
    this.held = false;
    const R = (this.root = new THREE.Group());
    R.visible = false;
    scene.add(R);
    const L = [],
      p = (x, y, z, sx, sy, sz, c = '#3a2418') => L.push([x, y, z, sx, sy, sz, c]);
    p(0, 0, 0, 3, 1.1, 6, '#6b3d20');
    p(0, 0.7, -1.6, 2.1, 0.8, 2, '#4a2a18');
    p(0, 0.75, -2.62, 1.8, 0.4, 0.1, '#c98f4e');
    p(0, -0.7, 0.4, 1.2, 0.5, 1.6);
    p(0, 0.5, 2.6, 2.4, 0.5, 1.4, '#4a2a18');
    for (const s of [-1, 1]) {
      p(s * 1.55, 0.1, -1, 0.1, 0.5, 2.2, '#a34a2c');
      for (const z of [-1.9, 1.9]) {
        p(s * 3.6, 0.1, z, 1.7, 0.7, 1.7, '#2a160d');
        p(s * 2.4, 0.2, z, 1.8, 0.16, 0.3);
        p(s * 3.6, -0.3, z, 1.2, 0.12, 1.2, '#ff9a3a');
      }
    }
    const m = new THREE.InstancedMesh(boxGeo, new THREE.MeshLambertNodeMaterial(), L.length);
    L.forEach((l, i) => {
      m.setMatrixAt(i, M.compose(V(l[0], l[1], l[2]), Q0.identity(), V(l[3], l[4], l[5])));
      m.setColorAt(i, K.set(l[6]));
    });
    m.castShadow = true;
    m.frustumCulled = false;
    R.add(m);
    this.lamp = new THREE.Mesh(boxGeo, new THREE.MeshBasicNodeMaterial({ color: '#ffb43c' }));
    this.lamp.scale.set(0.3, 0.25, 0.3);
    this.lamp.position.set(0, 1.25, -1.2);
    R.add(this.lamp);
    this.rope = new THREE.Mesh(boxGeo, new THREE.MeshLambertNodeMaterial({ color: '#1a0e08' }));
    this.rope.visible = false;
    scene.add(this.rope);
  }
  get busy() {
    return this.t >= 0;
  }
  call() {
    const p = this.car.root.position,
      d = this.car.dir;
    this.from = p.clone();
    this.q0 = this.car.root.quaternion.clone();
    this.yaw = Math.atan2(-d.x, -d.z);
    this.to = p.clone();
    let best = 1e9;
    // Cherche tout près un coin plat et libre
    for (let i = 0; i < 48; i++) {
      const n = i * 2.4,
        r = 1 + i * 0.25,
        x = p.x + Math.cos(n) * r,
        z = p.z + Math.sin(n) * r;
      if (Math.hypot(x, z) > LIMIT - 10) continue;
      const h = ground(x, z),
        s =
          Math.max(
            ...[
              [1.6, 0],
              [-1.6, 0],
              [0, 1.6],
              [0, -1.6],
            ].map(([a, b]) => Math.abs(ground(x + a, z + b) - h)),
          ) +
          r * 0.06 +
          (this.free && !this.free(x, h, z) ? 50 : 0);
      if (s < best) {
        best = s;
        this.to.set(x, h + 1.15, z);
      }
    }
    this.t = 0;
    this.held = false;
    this.root.visible = true;
    this.a = Math.random() * 6.28;
  }
  // Avance l'animation ; renvoie un événement à sonoriser, ou null
  update(dt) {
    if (this.t < 0) return null;
    const c = this.car,
      t0 = this.t,
      t = (this.t += dt),
      R = this.root,
      A = this.from,
      B = this.to,
      hov = 8.5,
      hx = Math.cos(this.a),
      hz = Math.sin(this.a),
      at = x => t0 < x && t >= x;
    let ev = null;
    R.rotation.y = this.yaw;
    this.lamp.visible = ((t * 3) | 0) % 2 === 0;
    if (t < 5) {
      const u = 1 - sm(t / 5);
      R.position.set(A.x + hx * 90 * u, A.y + hov + 42 * u, A.z + hz * 90 * u);
    } else if (t < 11) {
      const u = sm((t - 7.6) / 2.2);
      R.position.set(A.x + (B.x - A.x) * u, A.y + hov + (B.y - A.y) * u + Math.sin(t * 2) * 0.1, A.z + (B.z - A.z) * u);
    } else {
      const u = ((t - 11) / 4.5) ** 2;
      R.position.set(B.x - hx * 95 * u, B.y + hov + 45 * u, B.z - hz * 95 * u);
    }
    if (at(5)) ev = 'accroche';
    if (at(6)) {
      this.held = true;
      c.body.setBodyType(2, true);
      c.sunk = 0;
      const p = c.body.translation(),
        q = c.body.rotation();
      A.set(p.x, p.y, p.z);
      this.q0.set(q.x, q.y, q.z, q.w);
    }
    if (this.held) {
      const h = (sm((t - 6) / 1.6) - sm((t - 9.6) / 1.4)) * 2.8,
        u = sm((t - 7.6) / 2);
      Q0.copy(this.q0).slerp(Q1.setFromAxisAngle(UP, this.yaw), sm((t - 6.6) / 1.8));
      c.body.setNextKinematicTranslation({ x: A.x + (B.x - A.x) * u, y: A.y + (B.y - A.y) * u + h, z: A.z + (B.z - A.z) * u });
      c.body.setNextKinematicRotation({ x: Q0.x, y: Q0.y, z: Q0.z, w: Q0.w });
      if (t > 11) {
        this.held = false;
        c.body.setBodyType(0, true);
        c.body.setLinvel({ x: 0, y: -0.5, z: 0 }, true);
        c.body.setAngvel({ x: 0, y: 0, z: 0 }, true);
        ev = 'pose';
      }
    }
    this.rope.visible = t > 4.6 && t < 11.3;
    if (this.rope.visible) {
      const p = c.root.position,
        y0 = R.position.y - 0.9,
        y1 = y0 + (p.y + 0.9 - y0) * sm((t - 4.6) / 0.8);
      this.rope.position.set((R.position.x + p.x) / 2, (y0 + y1) / 2, (R.position.z + p.z) / 2);
      this.rope.scale.set(0.07, Math.max(0.1, y0 - y1), 0.07);
    }
    if (t > 15.5) {
      this.t = -1;
      R.visible = false;
    }
    return ev;
  }
}
