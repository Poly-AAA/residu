// Buggy : physique à roues, habitacle, portière, coffre. L'avant regarde vers -Z.
import * as THREE from 'three/webgpu';
import { ground, boxGeo } from './world.js';

const M = new THREE.Matrix4(),
  Q = new THREE.Quaternion(),
  E = new THREE.Euler(),
  A = new THREE.Vector3(),
  B = new THREE.Vector3(),
  S = new THREE.Vector3(),
  K = new THREE.Color(),
  UP = new THREE.Vector3(0, 1, 0),
  LEFT = new THREE.Vector3(-1, 0, 0);
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const RAD = 0.5,
  REST = 0.52,
  WH = [
    [-1.02, -1.38],
    [1.02, -1.38],
    [-1.02, 1.32],
    [1.02, 1.32],
  ];
export const CABLE = 30;
export const EYE = new THREE.Vector3(-0.38, 1.14, 0.4);

export class Buggy {
  constructor(scene, R, phys, x, z, yaw) {
    this.name = 'BUGGY';
    this.seat = EYE;
    this.exit = 1.65;
    this.ram = 2.25;
    this.jet = [1, -0.95, 1.55];
    this.rollK = 0.28;
    this.rollMax = 0.12;
    this.tone = 1;
    this.phys = phys;
    this.root = new THREE.Group();
    scene.add(this.root);
    Object.assign(this, {
      on: false,
      door: 0,
      doorTo: 0,
      lid: 0,
      lidTo: 0,
      cargo: 0,
      steer: 0,
      speed: 0,
      gas: 0,
      air: 0,
      lean: 0,
      airT: 0,
      drop: 0,
      landed: 0,
      sunk: 0,
      kg: 0,
      items: [],
      jerry: 3,
      win: null,
      spin: 0,
    });
    this.build(R, phys, x, z, yaw);
    this.dir = new THREE.Vector3();
    this.up = new THREE.Vector3();
    this.screen();
    this.sync(0);
  }
  build(R, phys, x, z, yaw) {
    // Châssis : lourd en bas pour ne pas se retourner au premier virage
    Q.setFromAxisAngle(UP, yaw);
    const b = (this.body = phys.createRigidBody(
      R.RigidBodyDesc.dynamic()
        .setTranslation(x, ground(x, z) + 1.15, z)
        .setRotation({ x: Q.x, y: Q.y, z: Q.z, w: Q.w })
        .setLinearDamping(0.06)
        .setAngularDamping(1.6)
        .setCanSleep(false),
    ));
    const box = (hx, hy, hz, x, y, z, m) =>
      phys.createCollider(R.ColliderDesc.cuboid(hx, hy, hz).setTranslation(x, y, z).setMass(m).setFriction(0.04), b);
    box(0.7, 0.08, 1.3, 0, -0.36, 0, 430);
    this.shell = [box(0.55, 0.14, 0.5, 0, 0.06, -1.25, 20), box(0.52, 0.16, 0.36, 0, 0.16, 1.32, 20), box(0.7, 0.04, 0.6, 0, 1.64, 0.28, 8)];
    const v = (this.v = phys.createVehicleController(b));
    v.indexUpAxis = 1;
    v.setIndexForwardAxis = 2;
    WH.forEach(([x, z], i) => {
      v.addWheel({ x, y: -0.12, z }, { x: 0, y: -1, z: 0 }, { x: -1, y: 0, z: 0 }, REST, RAD);
      v.setWheelSuspensionStiffness(i, 18);
      v.setWheelSuspensionCompression(i, 2.6);
      v.setWheelSuspensionRelaxation(i, 3.4);
      v.setWheelMaxSuspensionTravel(i, 0.5);
      v.setWheelMaxSuspensionForce(i, 16000);
      v.setWheelFrictionSlip(i, i < 2 ? 3.2 : 3);
      v.setWheelSideFrictionStiffness(i, 0.75);
    });

    // Carrosserie : un seul appel de dessin
    const D = '#2a160d',
      R1 = '#7a3f1e',
      G = '#4a2a18',
      L = [],
      p = (x, y, z, sx, sy, sz, c = D, rx = 0, ry = 0, rz = 0) => L.push([x, y, z, sx, sy, sz, c, rx, ry, rz]);
    p(0, -0.3, 0, 1.4, 0.08, 3.1);
    p(0, 0.02, -1.32, 1.12, 0.3, 0.95, R1, 0.12);
    p(0, -0.1, -1.82, 0.95, 0.28, 0.2, G);
    p(0, -0.12, -2.06, 1.5, 0.1, 0.1);
    p(0, -0.02, -2.02, 0.34, 0.16, 0.16, '#8a5a2c');
    p(-0.2, -0.02, -2.02, 0.05, 0.24, 0.22);
    p(0.2, -0.02, -2.02, 0.05, 0.24, 0.22);
    p(-0.5, -0.12, -1.95, 0.08, 0.08, 0.3);
    p(0.5, -0.12, -1.95, 0.08, 0.08, 0.3);
    p(0, 0.24, -0.74, 1.42, 0.18, 0.26, G);
    p(0, 0.35, -0.86, 1.42, 0.04, 0.1, D, 0.3); // tableau de bord
    for (const s of [-1, 1]) {
      p(s * 0.76, 1.0, -0.62, 0.05, 1.42, 0.05, D, 0.3);
      p(s * 0.74, 0.74, 0.92, 0.06, 1.9, 0.06);
      p(s * 0.75, 1.67, 0.27, 0.05, 0.05, 1.36);
      p(s * 0.76, -0.16, 0.05, 0.09, 0.2, 2.3, G);
      p(s * 0.74, 0.9, 1.45, 0.06, 1.35, 0.06, D, -0.95);
      p(s * 0.38, -0.12, 0.5, 0.52, 0.16, 0.52, G);
      p(s * 0.38, 0.26, 0.8, 0.52, 0.72, 0.12, G, -0.12);
      p(s * 0.38, 0.74, 0.86, 0.28, 0.2, 0.1, D);
      p(s * 1.02, 0.34, -1.38, 0.4, 0.05, 0.9, R1);
      p(s * 1.02, 0.36, 1.32, 0.4, 0.05, 0.95, R1);
    }
    p(0, 1.67, -0.41, 1.54, 0.05, 0.05);
    p(0, 1.67, 0.92, 1.5, 0.06, 0.06);
    p(0, 0.95, 0.93, 1.42, 0.05, 0.05);
    p(0.15, 1.7, 0.4, 1.2, 0.03, 0.9, R1);
    p(0.76, 0.22, 0.02, 0.05, 0.34, 1.0, R1);
    p(0.76, 0.43, 0.02, 0.07, 0.05, 1.05);
    p(-0.58, 0.1, 1.45, 0.05, 0.42, 0.86, R1);
    p(0.58, 0.1, 1.45, 0.05, 0.42, 0.86, R1);
    p(0, 0.1, 1.03, 1.16, 0.42, 0.05, R1);
    p(0, 0.1, 1.88, 1.16, 0.42, 0.05, R1);
    p(0, -0.12, 1.45, 1.16, 0.05, 0.86, D);
    p(0.98, 0.16, 0.45, 0.22, 0.46, 0.36, '#8a5a2c');
    p(0.42, 0.4, -0.72, 0.3, 0.08, 0.16, D);
    p(0.05, 0, 0.1, 0.1, 0.34, 0.06, D, 0.2);
    p(0.05, 0.19, 0.07, 0.08, 0.08, 0.08, R1);
    const mat = new THREE.MeshLambertNodeMaterial(),
      sh = new THREE.InstancedMesh(boxGeo, mat, L.length);
    L.forEach((l, i) => {
      sh.setMatrixAt(i, M.compose(A.set(l[0], l[1], l[2]), Q.setFromEuler(E.set(l[7], l[8], l[9])), S.set(l[3], l[4], l[5])));
      sh.setColorAt(i, K.set(l[6]));
    });
    sh.castShadow = sh.receiveShadow = true;
    sh.frustumCulled = false;
    this.root.add(sh);
    const dark = new THREE.MeshLambertNodeMaterial({ color: D }),
      red = new THREE.MeshLambertNodeMaterial({ color: R1 }),
      glove = new THREE.MeshLambertNodeMaterial({ color: '#5b3520' }),
      rub = new THREE.MeshLambertNodeMaterial({ color: '#1a0e08' }),
      hub = new THREE.MeshLambertNodeMaterial({ color: '#8a5a2c' }),
      lamp = (this.lamp = new THREE.MeshBasicNodeMaterial({ color: '#ffd890' }));
    const mk = (g, m, sx, sy, sz, x, y, z, rx = 0) => {
      const o = new THREE.Mesh(boxGeo, m);
      o.scale.set(sx, sy, sz);
      o.position.set(x, y, z);
      o.rotation.x = rx;
      o.castShadow = true;
      g.add(o);
      return o;
    };
    mk(this.root, lamp, 0.2, 0.12, 0.05, -0.4, 0.13, -1.83);
    mk(this.root, lamp, 0.2, 0.12, 0.05, 0.4, 0.13, -1.83);
    // Portière gauche, coffre
    const d = (this.doorG = new THREE.Group());
    d.position.set(-0.78, 0.22, -0.5);
    mk(d, red, 0.05, 0.42, 1.06, 0, 0, 0.54);
    mk(d, dark, 0.07, 0.05, 1.1, 0, 0.22, 0.54);
    mk(d, hub, 0.1, 0.05, 0.16, 0, 0.12, 0.92);
    this.root.add(d);
    const l = (this.lidG = new THREE.Group());
    l.position.set(0, 0.33, 1.02);
    mk(l, red, 1.2, 0.05, 0.9, 0, 0, 0.45);
    mk(l, hub, 0.3, 0.06, 0.06, 0, 0.03, 0.86);
    this.root.add(l);
    this.load = Array.from({ length: 12 }, (_, i) => {
      const o = mk(
        this.root,
        new THREE.MeshBasicNodeMaterial({ color: '#ffb43c' }),
        0.2,
        0.1,
        0.18,
        -0.42 + (i % 4) * 0.28,
        -0.04 + ((i / 8) | 0) * 0.11,
        1.25 + (((i / 4) | 0) % 2) * 0.38,
      );
      o.castShadow = false;
      return o;
    });
    // Volant et mains
    const w = (this.wheelG = new THREE.Group()),
      t = (this.wheelT = new THREE.Group());
    w.position.set(-0.38, 0.42, -0.34);
    w.rotation.x = -0.5;
    w.add(t);
    t.add(new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.022, 5, 14), rub));
    mk(t, dark, 0.36, 0.04, 0.02, 0, 0, 0);
    mk(t, dark, 0.04, 0.2, 0.02, 0, -0.09, 0);
    mk(t, hub, 0.09, 0.09, 0.04, 0, 0, 0);
    mk(w, dark, 0.05, 0.05, 0.4, 0, 0, -0.2);
    this.hands = [-1, 1].map(s => {
      const h = new THREE.Group();
      mk(h, glove, 0.09, 0.1, 0.1, s * 0.19, 0.02, 0.02);
      mk(h, dark, 0.08, 0.08, 0.34, s * 0.2, -0.05, 0.2, 0.35);
      t.add(h);
      return h;
    });
    this.root.add(w);
    // Écran de bord
    this.sc = document.createElement('canvas');
    this.sc.width = 64;
    this.sc.height = 32;
    this.tex = new THREE.CanvasTexture(this.sc);
    this.tex.magFilter = this.tex.minFilter = THREE.NearestFilter;
    this.tex.generateMipmaps = false;
    this.tex.colorSpace = THREE.SRGBColorSpace;
    const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.36, 0.18), new THREE.MeshBasicNodeMaterial({ map: this.tex, fog: false }));
    scr.position.set(-0.38, 0.47, -0.7);
    scr.rotation.x = -0.42;
    this.root.add(scr);
    mk(this.root, dark, 0.41, 0.23, 0.05, -0.38, 0.465, -0.733, -0.42);
    // Roues et bras de suspension
    const wg = new THREE.CylinderGeometry(RAD, RAD, 0.34, 12).rotateZ(Math.PI / 2);
    this.wheels = WH.map(() => {
      const g = new THREE.Group(),
        r = new THREE.Group(),
        o = new THREE.Mesh(wg, rub);
      o.castShadow = true;
      r.add(o);
      mk(r, hub, 0.36, 0.5, 0.12, 0, 0, 0);
      mk(r, hub, 0.36, 0.12, 0.5, 0, 0, 0);
      g.add(r);
      this.root.add(g);
      return { g, r, arm: mk(this.root, dark, 1, 1, 1, 0, 0, 0) };
    });
  }
  w(x, y, z, o = new THREE.Vector3()) {
    return o.set(x, y, z).applyQuaternion(this.root.quaternion).add(this.root.position);
  }
  get flipped() {
    return this.up.y < 0.35;
  }
  // inx : direction -1 à 1 ; gas : -1 à 1 ; brake : frein à main
  drive(inx, gas, brake, dt) {
    const v = this.v,
      sp = this.speed,
      lim = 0.56 / (1 + Math.abs(sp) * 0.075);
    this.gas = gas;
    this.steer += (-inx * lim - this.steer) * (1 - Math.exp(-dt * 7));
    const top = gas < 0 ? 6 : Math.max(10, 17 - this.kg * 0.025),
      f = Math.abs(sp) < top || Math.sign(gas) !== Math.sign(sp) ? gas : 0,
      climb = clamp(this.dir.y * Math.sign(gas), 0, 0.7);
    this.bog = gas && Math.abs(sp) < 1.5 ? Math.min(1.5, (this.bog || 0) + dt) : Math.max(0, (this.bog || 0) - dt * 2); // enlisé : on pousse plus fort
    // Patiner trop longtemps creuse le sable : de moins en moins d'adhérence, puis plus rien
    if (gas && this.bog > 1 && this.air && !this.win?.pull) this.sunk = Math.min(1, this.sunk + dt * (0.24 + this.kg * 0.0024));
    else if (Math.abs(sp) > 2) this.sunk = Math.max(0, this.sunk - dt * 0.5);
    this.spin = this.bog > 0.3 ? gas * 14 : 0;
    for (let i = 0; i < 4; i++) v.setWheelSuspensionRestLength(i, REST - this.sunk * 0.26 - this.kg * 0.0007);
    if (this.bog > 0.2 && this.sunk < 0.4 && this.up.y > 0.4) {
      const k = 478 * dt * (this.bog - 0.05) * 13,
        s = Math.sign(gas);
      this.body.applyImpulse({ x: this.dir.x * s * k, y: this.dir.y * s * k + k * 0.7, z: this.dir.z * s * k }, true);
    }
    const force =
        (1 - this.sunk) *
        (1 - Math.min(0.4, this.kg * 0.0015)) *
        (1 + Math.max(0, this.bog - 0.3) * 1.5) *
        f *
        (1550 + climb * 6200) *
        (Math.sign(gas) === Math.sign(sp) ? 1 - (Math.abs(sp) / top) * 0.55 : 1.5),
      idle = gas || this.win?.pull ? 0 : Math.abs(sp) < 1.2 ? 60 : 9;
    for (let i = 0; i < 4; i++) {
      v.setWheelSteering(i, i < 2 ? this.steer : 0);
      v.setWheelEngineForce(i, brake ? 0 : -force);
      v.setWheelBrake(i, brake === 2 ? 30 : brake ? (i < 2 ? 16 : 46) : idle);
      v.setWheelSideFrictionStiffness(i, brake === 1 && i > 1 ? 0.4 : 0.75);
    }
  }
  park() {
    for (let i = 0; i < 4; i++) {
      this.v.setWheelEngineForce(i, 0);
      this.v.setWheelBrake(i, 60);
      this.v.setWheelSuspensionRestLength(i, REST - this.sunk * 0.26 - this.kg * 0.0007);
    }
    this.gas = 0;
    this.spin = 0;
    this.bog = 0;
  }
  phys1(dt, skip) {
    this.winch(dt);
    this.v.updateVehicle(dt, undefined, undefined, c => c.handle !== skip && !(c.parent()?.handle === this.body.handle));
  }
  // Aide discrète : redresse le buggy vers la pente, surtout en l'air, et calme les tonneaux
  assist(dt) {
    const p = this.root.position,
      e = 1.4,
      hx = ground(p.x + e, p.z) - ground(p.x - e, p.z),
      hz = ground(p.x, p.z + e) - ground(p.x, p.z - e);
    A.set(-hx, 2 * e, -hz).normalize();
    if (this.air < 2) A.lerp(UP, 0.5).normalize();
    const c = this.up.dot(A);
    if (this.up.y < 0.35 || c < 0) return; // au-delà, il se retourne pour de bon
    B.copy(this.up).cross(A);
    const k = (this.air < 2 ? 22 : c < 0.93 ? 42 : 6) * dt,
      w = this.body.angvel();
    const roll = w.x * this.dir.x + w.y * this.dir.y + w.z * this.dir.z,
      q = roll * Math.min(1, dt * 5);
    this.body.setAngvel({ x: w.x + B.x * k - this.dir.x * q, y: w.y + B.y * k - this.dir.y * q, z: w.z + B.z * k - this.dir.z * q }, true);
  }
  flip() {
    const p = this.body.translation(),
      y = Math.atan2(-this.dir.x, -this.dir.z);
    Q.setFromAxisAngle(UP, y);
    this.body.setTranslation({ x: p.x, y: Math.max(p.y, ground(p.x, p.z)) + 1.5, z: p.z }, true);
    this.body.setRotation({ x: Q.x, y: Q.y, z: Q.z, w: Q.w }, true);
    this.body.setLinvel({ x: 0, y: 0, z: 0 }, true);
    this.body.setAngvel({ x: 0, y: 0, z: 0 }, true);
  }
  sync(dt) {
    const p = this.body.translation(),
      q = this.body.rotation(),
      lv = this.body.linvel();
    this.root.position.set(p.x, p.y, p.z);
    this.root.quaternion.set(q.x, q.y, q.z, q.w);
    this.root.updateMatrixWorld();
    this.dir.set(0, 0, -1).applyQuaternion(this.root.quaternion);
    this.up.set(0, 1, 0).applyQuaternion(this.root.quaternion);
    // Penche vers l'extérieur du virage
    this.speed = lv.x * this.dir.x + lv.y * this.dir.y + lv.z * this.dir.z;
    this.lean += (clamp(-this.steer * this.speed * 0.026, -0.1, 0.1) - this.lean) * (1 - Math.exp(-dt * 6));
    this.root.quaternion.multiply(Q.setFromAxisAngle(A.set(0, 0, 1), this.lean));
    this.root.updateMatrixWorld();
    const k = 1 - Math.exp(-dt * 9);
    this.door += (this.doorTo - this.door) * k;
    this.lid += (this.lidTo - this.lid) * k;
    this.doorG.rotation.y = -this.door * 1.2;
    this.lidG.rotation.x = -this.lid * 1.75;
    this.wheelT.rotation.z = this.steer * 3.4;
    let n = 0;
    this.wheels.forEach((w, i) => {
      const s = this.v.wheelSuspensionLength(i) ?? REST,
        [x, z] = WH[i];
      if (this.v.wheelIsInContact(i)) n++;
      w.g.position.set(x, -0.12 - s - this.sunk * 0.3, z);
      w.g.rotation.y = i < 2 ? this.steer : 0;
      w.r.rotation.x = -(w.a = (w.a || 0) + (this.speed / RAD + this.spin) * dt);
      A.set(Math.sign(x) * 0.55, -0.25, z);
      B.set(x * 0.9, -0.12 - s, z);
      w.arm.position.copy(A).add(B).multiplyScalar(0.5);
      B.sub(A);
      const l = B.length();
      w.arm.scale.set(0.09, l, 0.09);
      w.arm.quaternion.setFromUnitVectors(UP, B.divideScalar(l));
    });
    this.air = n;
    this.landed = 0;
    if (!n) {
      this.airT += dt;
      this.drop = Math.min(this.drop, lv.y);
    } else {
      if (this.airT > 0.22) this.landed = Math.min(1, -this.drop / 15);
      this.airT = 0;
      this.drop = 0;
    }
    this.load.forEach((o, i) => {
      o.visible = i < Math.ceil(this.cargo / 4 + this.kg / 12);
    });
  }
  // Vu de l'intérieur, l'habitacle ne s'écarte jamais de plus de quelques degrés du regard : il bouge, mais ne cache pas la route
  cabin(q) {
    const a = q.angleTo(this.root.quaternion);
    if (a > 0.001) {
      Q.copy(this.root.quaternion);
      this.root.quaternion.copy(q).slerp(Q, Math.min(1, (0.075 * (1 - Math.exp(-a * 5))) / a));
      this.root.updateMatrixWorld();
    }
  }
  screen() {
    const c = this.sc.getContext('2d');
    c.fillStyle = '#1c0e07';
    c.fillRect(0, 0, 64, 32);
    c.fillStyle = '#ffb43c';
    c.font = '34px VT323, monospace';
    c.textAlign = 'left';
    c.fillText(String(Math.round(Math.abs(this.speed) * 3.6)).padStart(3, ' '), 1, 26);
    for (let i = 0; i < 6; i++) if ((Math.abs(this.speed) / (this.top || 17)) * 6 > i) c.fillRect(48 + i * 2.5, 26 - i * 4, 2, 4 + i * 0);
    c.fillRect(0, 30, 64 * clamp(this.kg / 250, 0, 1), 2);
    this.tex.needsUpdate = true;
  }
  // Treuil : win = { p: ancre, L: longueur de câble, pull }. Le câble retient, et tire quand on enroule.
  hookPoint(o) {
    return this.w(0, -0.08, -2.1, o);
  }
  winch(dt) {
    const k = this.win;
    if (!k?.p) return;
    const h = this.hookPoint(A);
    B.copy(k.p).sub(h);
    const d = B.length();
    // Le câble passe par-dessus les crêtes : on tire vers le point le plus haut du trajet
    {
      const l = Math.hypot(B.x, B.z) || 0.01;
      let m = B.y / l;
      for (let i = 1; i < 12; i++) {
        const t = i / 12;
        if (l * t < 1.2) continue;
        m = Math.max(m, (ground(h.x + B.x * t, h.z + B.z * t) + 0.5 - h.y) / (l * t));
      }
      B.y = m * l;
      B.normalize();
    }
    if (k.pull && d < 3.6) {
      k.pull = false;
      k.L = Math.max(k.L, d);
    }
    if (k.pull) {
      k.L = Math.max(3.2, Math.min(k.L, d + 0.1) - dt * 2.3);
      this.sunk = Math.max(0, this.sunk - dt * 0.3);
    } else if (this.gas) k.L = Math.min(CABLE, Math.max(k.L, d));
    if (d > k.L) {
      const v = this.body.linvel(),
        out = -(v.x * B.x + v.y * B.y + v.z * B.z),
        F = clamp((d - k.L) * 26000 + out * 2600, 0, 19000) * dt;
      this.body.applyImpulseAtPoint({ x: B.x * F, y: B.y * F + (k.pull ? F * 0.12 : 0), z: B.z * F }, h, true);
    }
  }
  // Ce qu'on peut faire selon ce qu'on regarde. Renvoie { s: libellé, id } ou null.
  look(o, d, inside, bag, hook) {
    const L = [];
    const add = (id, s, x, y, z, r, hold) => {
        this.w(x, y, z, A).sub(o);
        const l = A.length();
        if (!inside && l > 3) return;
        const a = Math.acos(clamp(A.dot(d) / l, -1, 1));
        if (a < Math.atan(r / l) + 0.06) L.push([a - Math.atan(r / l), { id, s, hold }]);
      },
      s = this.door,
      at = this.win?.p;
    if (!inside && this.flipped) add('tow', 'Dépanneur : 5 pièces', 0, 0.2, 0, 1.2);
    else if (inside) {
      if (at && Math.abs(this.speed) < 1.5) return { id: 'stow', s: 'Ranger le treuil' };
      add(
        this.doorTo ? 'close' : 'open',
        this.doorTo ? 'Fermer la porte' : 'Ouvrir la porte',
        this.doorTo ? -1.25 : -0.8,
        this.doorTo ? 0.3 : 0.42,
        this.doorTo ? -0.65 : 0.12,
        0.3,
      );
    } else {
      if (hook) {
        add('stow', 'Ranger le crochet', 0, -0.05, -1.9, 0.5);
        return L[0]?.[1] || null;
      }
      add('hook', at ? 'Ranger le treuil' : 'Prendre le crochet', 0, -0.05, -2.05, 0.38);
      if (at)
        L.forEach(l => {
          l[1].id = 'stow';
        });
      if (bag.water < 92 && this.jerry) add('drink', `Remplir la gourde (reste ${this.jerry})`, 1.05, 0.2, 0.45, 0.32);
      if (this.sunk > 0.12) for (const [x, z] of WH) add('dig', 'Dégager à la pelle', x * 1.1, -0.55, z, 0.6, 1);
      add(
        this.doorTo ? 'close' : 'open',
        this.doorTo ? 'Fermer la porte' : 'Ouvrir la porte',
        -0.78 - Math.sin(s * 1.2) * 0.55,
        0.3,
        -0.5 + Math.cos(s * 1.2) * 0.55,
        0.26,
      );
      if (this.lidTo) {
        add('lid0', 'Fermer le coffre', 0, 0.85, 0.95, 0.32);
        if (bag.kg || bag.n) add('store', bag.kg ? `Tout ranger (${bag.kg} kg)` : `Ranger ${bag.n} pièce${bag.n > 1 ? 's' : ''}`, 0, 0.05, 1.5, 0.4);
        else if (this.kg || this.cargo)
          add('take', this.kg ? `Tout prendre (${this.kg} kg)` : `Prendre ${this.cargo} pièce${this.cargo > 1 ? 's' : ''}`, 0, 0.05, 1.5, 0.4);
      } else add('lid1', 'Ouvrir le coffre', 0, 0.3, 1.55, 0.4);
    }
    L.sort((a, b) => a[0] - b[0]);
    return L[0]?.[1] || null;
  }
}
