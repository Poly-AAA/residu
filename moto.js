// Moto : rapide, légère, fragile, sans coffre. Même interface que le buggy.
import * as THREE from 'three/webgpu';
import { ground, boxGeo } from './world.js';
import { Buggy } from './buggy.js';

const M = new THREE.Matrix4(),
  Q = new THREE.Quaternion(),
  E = new THREE.Euler(),
  A = new THREE.Vector3(),
  B = new THREE.Vector3(),
  S = new THREE.Vector3(),
  K = new THREE.Color(),
  UP = new THREE.Vector3(0, 1, 0),
  BACK = new THREE.Vector3(0, 0, 1);
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const RAD = 0.42,
  REST = 0.46,
  Y0 = -0.08,
  FOOT = 0.86,
  WZ = [-0.78, 0.74],
  MASS = 165,
  G = 18,
  d0 = new THREE.Vector3(),
  WB = 1.52,
  GEAR = [0, 5.5, 10.5, 16, 21, 30];

export class Moto extends Buggy {
  build(R, phys, x, z, yaw) {
    Object.assign(this, {
      name: 'MOTO',
      seat: new THREE.Vector3(0, 0.86, 0.3),
      exit: 0.95,
      ram: 1.5,
      jet: [0, -0.74, 1.0],
      rollK: 0.6,
      rollMax: 0.34,
      tone: 1.75,
      top: 26,
      down: false,
      bank: 0,
      slide: 0,
      g: 0,
      slip: 0,
      risk: 0,
      low: false,
      airT: 0,
      drop: 0,
      crash: 0,
      landed: 0,
      wh: 0,
      gear: 0,
      rpm: 0.3,
      cut: 0,
      still: 0,
      frozen: false,
    });
    Q.setFromAxisAngle(UP, yaw);
    const b = (this.body = phys.createRigidBody(
      R.RigidBodyDesc.dynamic()
        .setTranslation(x, ground(x, z) + 1, z)
        .setRotation({ x: Q.x, y: Q.y, z: Q.z, w: Q.w })
        .setLinearDamping(0.05)
        .setAngularDamping(2.2)
        .setCanSleep(false),
    ));
    const box = (hx, hy, hz, y, z, m) =>
      phys.createCollider(R.ColliderDesc.cuboid(hx, hy, hz).setTranslation(0, y, z).setMass(m).setFriction(0.04), b);
    phys.createCollider(
      R.ColliderDesc.ball(0.3)
        .setTranslation(0, -0.16, 0)
        .setMass(MASS - 20)
        .setFriction(0)
        .setFrictionCombineRule(R.CoefficientCombineRule.Min),
      b,
    );
    box(0.14, 0.14, 0.42, 0.2, -0.05, 20);
    const v = (this.v = phys.createVehicleController(b));
    v.indexUpAxis = 1;
    v.setIndexForwardAxis = 2;
    WZ.forEach((z, i) => {
      v.addWheel({ x: 0, y: Y0, z }, { x: 0, y: -1, z: 0 }, { x: -1, y: 0, z: 0 }, REST, RAD);
      v.setWheelSuspensionStiffness(i, 30);
      v.setWheelSuspensionCompression(i, 3.4);
      v.setWheelSuspensionRelaxation(i, 4.6);
      v.setWheelMaxSuspensionTravel(i, 0.42);
      v.setWheelMaxSuspensionForce(i, 9000);
      v.setWheelFrictionSlip(i, 3.4);
      v.setWheelSideFrictionStiffness(i, 0.9);
    });

    const D = '#2a160d',
      R1 = '#8a4320',
      G1 = '#4a2a18',
      H = '#8a5a2c',
      L = [],
      p = (x, y, z, sx, sy, sz, c = D, rx = 0, rz = 0) => L.push([x, y, z, sx, sy, sz, c, rx, rz]);
    p(0, 0.2, -0.18, 0.27, 0.22, 0.46, R1, 0.16);
    p(0, 0.33, -0.2, 0.1, 0.03, 0.2, H, 0.16);
    p(0, 0.2, 0.34, 0.24, 0.1, 0.72, D, -0.04);
    p(0, 0.27, 0.72, 0.2, 0.07, 0.3, R1, -0.3); // réservoir, selle, coque arrière
    p(0, -0.12, -0.02, 0.24, 0.34, 0.42, G1);
    p(0, 0.05, -0.06, 0.3, 0.12, 0.28, H);
    p(0, -0.34, -0.02, 0.26, 0.1, 0.5, D);
    p(-0.13, 0.02, -0.42, 0.05, 0.5, 0.05, D, 0.55);
    p(0.13, 0.02, -0.42, 0.05, 0.5, 0.05, D, 0.55);
    p(0, 0, 0.28, 0.05, 0.5, 0.05, D, -0.5);
    p(0.19, -0.16, 0.32, 0.09, 0.09, 0.72, H, -0.12);
    p(0.19, -0.02, 0.76, 0.11, 0.11, 0.26, D, -0.12);
    for (const s of [-1, 1]) {
      p(s * 0.2, -0.32, 0.16, 0.16, 0.04, 0.08, H);
      p(s * 0.17, 0.12, -0.36, 0.04, 0.22, 0.3, R1, 0.2, s * 0.12);
      p(s * 0.17, 0.02, 0.82, 0.09, 0.24, 0.3, G1);
    }
    const sh = new THREE.InstancedMesh(boxGeo, new THREE.MeshLambertNodeMaterial(), L.length);
    L.forEach((l, i) => {
      sh.setMatrixAt(i, M.compose(A.set(l[0], l[1], l[2]), Q.setFromEuler(E.set(l[7], 0, l[8])), S.set(l[3], l[4], l[5])));
      sh.setColorAt(i, K.set(l[6]));
    });
    sh.castShadow = sh.receiveShadow = true;
    sh.frustumCulled = false;
    this.root.add(sh);
    const mat = c => new THREE.MeshLambertNodeMaterial({ color: c }),
      dark = mat(D),
      red = mat(R1),
      hub = mat(H),
      glove = mat('#5b3520'),
      rub = mat('#1a0e08');
    const mk = (g, m, sx, sy, sz, x, y, z, rx = 0, rz = 0) => {
      const o = new THREE.Mesh(boxGeo, m);
      o.scale.set(sx, sy, sz);
      o.position.set(x, y, z);
      o.rotation.set(rx, 0, rz);
      o.castShadow = true;
      g.add(o);
      return o;
    };
    // Direction : fourche, guidon, phare et compteur tournent ensemble
    const f = (this.fork = new THREE.Group());
    f.position.set(0, 0.3, -0.52);
    f.rotation.x = 0.32;
    this.root.add(f);
    const t = (this.turn = new THREE.Group());
    f.add(t);
    for (const s of [-1, 1]) {
      mk(t, hub, 0.05, 0.82, 0.05, s * 0.11, -0.3, 0);
      mk(t, dark, 0.36, 0.035, 0.035, s * 0.2, 0.2, 0.05, 0, s * 0.16);
      mk(t, rub, 0.14, 0.055, 0.055, s * 0.4, 0.235, 0.07, 0, s * 0.06);
      mk(t, dark, 0.16, 0.015, 0.03, s * 0.36, 0.23, 0.01);
    }
    mk(t, dark, 0.3, 0.05, 0.1, 0, 0.1, 0);
    mk(t, red, 0.26, 0.2, 0.06, 0, 0.02, -0.12);
    mk(t, new THREE.MeshBasicNodeMaterial({ color: '#ffd890' }), 0.15, 0.1, 0.04, 0, 0.02, -0.16);
    mk(t, red, 0.17, 0.03, 0.5, 0, -0.36, -0.1, 0.1);
    this.hands = [-1, 1].map(s => {
      const h = new THREE.Group();
      mk(h, glove, 0.1, 0.1, 0.1, s * 0.4, 0.245, 0.07);
      mk(h, dark, 0.085, 0.085, 0.4, s * 0.43, 0.2, 0.28, 0.22);
      t.add(h);
      return h;
    });
    this.sc = document.createElement('canvas');
    this.sc.width = 64;
    this.sc.height = 32;
    this.tex = new THREE.CanvasTexture(this.sc);
    this.tex.magFilter = this.tex.minFilter = THREE.NearestFilter;
    this.tex.generateMipmaps = false;
    this.tex.colorSpace = THREE.SRGBColorSpace;
    const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.11), new THREE.MeshBasicNodeMaterial({ map: this.tex, fog: false }));
    scr.position.set(0, 0.235, -0.02);
    scr.rotation.x = -0.95;
    t.add(scr);
    mk(t, dark, 0.25, 0.14, 0.04, 0, 0.218, -0.034, -0.95);
    const wg = new THREE.CylinderGeometry(RAD, RAD, 0.15, 14).rotateZ(Math.PI / 2);
    this.wheels = WZ.map(() => {
      const g = new THREE.Group(),
        r = new THREE.Group(),
        o = new THREE.Mesh(wg, rub);
      o.castShadow = true;
      r.add(o);
      mk(r, hub, 0.17, 0.52, 0.06, 0, 0, 0);
      mk(r, hub, 0.17, 0.06, 0.52, 0, 0, 0);
      g.add(r);
      this.root.add(g);
      return { g, r };
    });
    this.swing = mk(this.root, dark, 0.2, 0.07, 0.1, 0, 0, 0);
    this.load = [];
  }
  get flipped() {
    return false;
  }
  drive(inx, gas, brake, dt) {
    // gas va de -1 à 1 : dosé par la poignée. brake : 1 frein à main, 2 frein.
    const v = this.v,
      sp = this.speed,
      a = Math.abs(sp);
    this.gas = gas;
    this.g += (Math.max(0, gas) - this.g) * (1 - Math.exp(-dt * (gas > 0 ? 3.2 : 9)));
    const g = this.g,
      fast = clamp((a - 2) / 5, 0, 1);
    // On penche d'abord, la moto tourne ensuite. À fond elle élargit ; gaz coupé ou léger, elle rentre.
    if (this.air) {
      const want = -inx * 0.8 * fast;
      this.bank += (want - this.bank) * (1 - Math.exp(-dt * (a > 14 ? 4.6 : 6)));
    } else this.bank += (-inx * 1.3 - this.bank) * (1 - Math.exp(-dt * (inx ? 2.4 : 5))); // en l'air, le guidon penche la moto
    const turn = Math.atan((WB * G * Math.tan(this.bank)) / (sp * sp + 5)) * (1.14 - 0.34 * g + (brake === 2 ? 0.1 : 0));
    this.steer += (clamp(turn, -0.5, 0.5) - inx * 0.5 * (1 - fast) - this.steer) * (1 - Math.exp(-dt * 12));
    // Trop de gaz penché : l'arrière glisse. Insister, c'est la chute.
    const over = this.air > 1 && a > 7 ? g * clamp((Math.abs(this.bank) - 0.42) / 0.34, 0, 1) * clamp((a - 8) / 5, 0, 1) : 0;
    this.slide += (over - this.slide) * (1 - Math.exp(-dt * (over > this.slide ? 5 : 7)));
    this.risk = this.slide > 0.8 || (Math.abs(this.slip) > 0.55 && a > 7 && this.air) ? this.risk + dt : Math.max(0, this.risk - dt * 1.8);
    this.low = this.risk > 1.7;
    // Gaz à fond : l'avant se lève. Frein : l'avant plonge.
    const wh = this.air
      ? (Math.max(0, g - 0.6) / 0.4) * 0.24 * clamp(1.25 - a / 15, 0, 1) * (1 - Math.min(1, Math.abs(this.bank) * 2)) -
        (brake === 2 ? 0.1 * clamp(a / 8, 0, 1) : 0)
      : g * 0.2 - (brake ? 0.85 : 0);
    this.wh += (wh - this.wh) * (1 - Math.exp(-dt * 5));
    // Boîte automatique, pour le son et le compteur
    const lo = GEAR[this.gear],
      hi = GEAR[this.gear + 1];
    if (a > hi - 0.3 && this.gear < 4) {
      this.gear++;
      this.cut = 0.13;
    } else if (a < lo - 1.2 && this.gear) this.gear--;
    this.cut = Math.max(0, this.cut - dt);
    this.rpm =
      clamp(
        0.3 +
          0.62 * clamp((a - GEAR[this.gear] * 0.55) / (GEAR[this.gear + 1] - GEAR[this.gear] * 0.55), 0, 1) +
          this.slide * 0.2 +
          (this.air ? 0 : g * 0.25) +
          (this.bog > 0.3 ? g * 0.4 : 0),
        0.25,
        1.15,
      ) * (this.cut ? 0.75 : 1);
    const top = gas < 0 ? 3.5 : (this.top - (this.kg || 0) * 0.1) * (0.16 + 0.84 * g),
      f = a < top || Math.sign(gas) !== Math.sign(sp) ? gas : 0,
      climb = clamp(this.dir.y * Math.sign(gas), 0, 0.7);
    this.bog = gas && a < 1.5 ? Math.min(1.5, (this.bog || 0) + dt) : Math.max(0, (this.bog || 0) - dt * 2);
    if (gas && this.bog > 1.3 && this.air) this.sunk = Math.min(1, this.sunk + dt * 0.2);
    else if (a > 2) this.sunk = Math.max(0, this.sunk - dt * 0.6);
    this.spin = this.bog > 0.3 ? gas * 18 : 0;
    if (this.bog > 0.15 && this.sunk < 0.5) {
      const k = MASS * dt * (0.2 + this.bog) * 13,
        s = Math.sign(gas);
      this.body.applyImpulse({ x: this.dir.x * s * k, y: this.dir.y * s * k + k * 0.5, z: this.dir.z * s * k }, true);
    }
    // Motocross : le moteur compense la pente devant la roue, donc elle grimpe même doucement
    if (gas > 0 && this.air && this.sunk < 0.6 && this.up.y > 0.2) {
      const p = this.root.position,
        h = Math.hypot(d0.copy(this.dir).setY(0).length(), 0) || 1;
      d0.divideScalar(h);
      const g0 = ground(p.x, p.z),
        s = Math.max(ground(p.x + d0.x * 0.9, p.z + d0.z * 0.9) - g0, (ground(p.x + d0.x * 2, p.z + d0.z * 2) - g0) / 2.2) / 0.9;
      if (s > 0.05) {
        const an = Math.atan(Math.min(s, 2.2)),
          k = MASS * dt * (G * Math.sin(an) * 1.02 + (a < 9 ? 5 * Math.sin(an) : 0)) * Math.min(1, gas * 2.6);
        this.body.applyImpulse({ x: d0.x * Math.cos(an) * k, y: Math.sin(an) * k, z: d0.z * Math.cos(an) * k }, true);
      }
    }
    const F =
        (1 - this.sunk) *
        Math.sign(f) *
        Math.min(1, Math.abs(f) * 1.5) *
        MASS *
        (8.2 + climb * 5) *
        (Math.sign(gas) === Math.sign(sp) ? 1 - (a / top) * 0.6 : 1.4),
      idle = gas ? 0 : a < 1 ? 30 : 2.6;
    for (let i = 0; i < 2; i++) {
      v.setWheelSuspensionRestLength(i, REST - this.sunk * 0.2);
      v.setWheelSteering(i, i ? 0 : this.steer);
      v.setWheelEngineForce(i, brake ? 0 : -F);
      v.setWheelBrake(i, brake === 2 ? 11 : brake ? (i ? 18 : 3) : idle);
      v.setWheelSideFrictionStiffness(i, i ? (brake === 1 ? 0.4 : 0.9 - this.slide * 0.56) : 0.95);
    }
  }
  park() {
    for (let i = 0; i < 2; i++) {
      this.v.setWheelEngineForce(i, 0);
      this.v.setWheelBrake(i, 30);
      this.v.setWheelSuspensionRestLength(i, REST - this.sunk * 0.2);
    }
    this.gas = this.g = this.spin = this.bog = this.slide = this.risk = this.wh = this.airT = 0;
    this.low = false;
    this.bank *= 0.9;
    this.steer *= 0.9;
  }
  freeze() {
    const p = this.body.translation(),
      y = Math.atan2(-this.dir.x, -this.dir.z),
      s = this.slope(p, this.dir)[0];
    this.frozen = true;
    this.body.setBodyType(1, true);
    this.body.setTranslation({ x: p.x, y: ground(p.x, p.z) + FOOT - 0.06, z: p.z }, true);
    Q.setFromEuler(E.set(s, y, 0, 'YXZ'));
    E.order = 'XYZ';
    this.body.setRotation({ x: Q.x, y: Q.y, z: Q.z, w: Q.w }, true);
  }
  wake() {
    if (!this.frozen) return;
    this.frozen = false;
    this.still = 0;
    const p = this.body.translation();
    this.body.setBodyType(0, true);
    this.body.setTranslation({ x: p.x, y: p.y + 0.12, z: p.z }, true);
    this.body.setLinvel({ x: 0, y: 0, z: 0 }, true);
    this.body.setAngvel({ x: 0, y: 0, z: 0 }, true);
  }
  // Pente dans l'axe, puis en travers
  slope(p, d) {
    const h = Math.hypot(d.x, d.z) || 1,
      x = (d.x / h) * 0.9,
      z = (d.z / h) * 0.9;
    return [
      Math.atan2(ground(p.x + x, p.z + z) - ground(p.x - x, p.z - z), 1.8),
      Math.atan2(ground(p.x - z, p.z + x) - ground(p.x + z, p.z - x), 1.8),
    ];
  }
  phys1(dt, skip) {
    this.v.updateVehicle(dt, undefined, undefined, c => c.handle !== skip && c.parent()?.handle !== this.body.handle);
  }
  // Équilibre : la moto reste droite toute seule, et se cale sur la pente en vol
  assist(dt) {
    if (this.on) this.wake();
    else if (this.frozen) return;
    else {
      const p = this.body.translation(),
        v = this.body.linvel(),
        sp = Math.hypot(v.x, v.y, v.z),
        k = Math.exp(-dt * (this.down ? 3.5 : 1.5));
      if (this.air || p.y < ground(p.x, p.z) + 1.1) this.body.setLinvel({ x: v.x * k, y: v.y, z: v.z * k }, true);
      this.still = p.y < ground(p.x, p.z) + 1.4 && (sp < 1.2 || this.still > 0.5) ? this.still + dt : this.still + dt * 0.2;
      if (this.still > 0.7) return this.freeze();
    }
    const d = this.dir,
      w = this.body.angvel(),
      q = this.body.rotation();
    B.set(0, 1, 0).applyQuaternion(Q.set(q.x, q.y, q.z, q.w));
    A.copy(UP).addScaledVector(d, -d.y).normalize();
    S.copy(B).cross(A);
    const want = S.dot(d) * 14,
      roll = w.x * d.x + w.y * d.y + w.z * d.z;
    let x = w.x + d.x * (want - roll),
      y = w.y + d.y * (want - roll),
      z = w.z + d.z * (want - roll);
    const h = Math.hypot(d.x, d.z) || 1,
      q0 = this.root.position,
      la = this.air ? 0 : Math.max(0, this.speed) * 0.28,
      p = d0.set(q0.x + (d.x / h) * la, 0, q0.z + (d.z / h) * la),
      e = 1.2,
      sl = Math.atan2(ground(p.x + (d.x / h) * e, p.z + (d.z / h) * e) - ground(p.x - (d.x / h) * e, p.z - (d.z / h) * e), 2 * e),
      pi = Math.asin(clamp(d.y, -1, 1)),
      er = sl * (this.air ? 1 : 0.85) + (sl > 0.25 ? Math.min(0, this.wh) : this.wh) - pi;
    {
      const k = er * (this.air ? (Math.abs(er) > 0.1 ? 60 : 16) : 24) * dt,
        rx = -d.z / h,
        rz = d.x / h,
        pr = (x * rx + z * rz) * Math.min(1, dt * (this.air ? 6 : 3));
      x += rx * (k - pr);
      z += rz * (k - pr);
    }
    this.body.setAngvel({ x, y, z }, true);
  }
  sync(dt) {
    const p = this.body.translation(),
      q = this.body.rotation(),
      lv = this.body.linvel(),
      R = this.root;
    R.position.set(p.x, p.y, p.z);
    R.quaternion.set(q.x, q.y, q.z, q.w);
    this.dir.set(0, 0, -1).applyQuaternion(R.quaternion);
    this.up.set(0, 1, 0).applyQuaternion(R.quaternion);
    this.speed = lv.x * this.dir.x + lv.y * this.dir.y + lv.z * this.dir.z;
    // Penche dans le virage, sur la béquille à l'arrêt, au sol après une chute. Pivot au contact du sol.
    const goal = this.down ? 1.32 : this.on ? this.bank + Math.sin(this.risk * 34) * Math.min(0.1, this.risk * 0.07) : 0.16;
    if (this.down) {
      const s = this.slope(p, this.dir)[1];
      this.tip = 1.36 - s;
    }
    const aim = this.down ? this.tip : goal;
    this.lean += (aim - this.lean) * (1 - Math.exp(-dt * (this.down ? 5 : 7)));
    A.copy(this.up).multiplyScalar(-FOOT);
    R.position.add(A);
    R.quaternion.multiply(Q.setFromAxisAngle(BACK, this.lean));
    A.set(0, FOOT - (this.down ? 0.06 : 0), 0).applyQuaternion(R.quaternion);
    R.position.add(A);
    R.updateMatrixWorld();
    this.turn.rotation.y =
      clamp(this.steer * (this.on ? 1.6 : 1) - Math.sign(this.bank) * this.slide * 0.5 + Math.sin(this.risk * 41) * this.risk * 0.1, -0.6, 0.6) +
      (this.on ? 0 : 0.35);
    let n = 0;
    this.wheels.forEach((w, i) => {
      const s = this.v.wheelSuspensionLength(i) ?? REST;
      if (this.v.wheelIsInContact(i)) n++;
      w.g.position.set(0, Y0 - s - this.sunk * 0.22, WZ[i]);
      w.g.rotation.y = i ? 0 : this.turn.rotation.y;
      w.r.rotation.x = -(w.a = (w.a || 0) + (this.speed / RAD + (i ? this.spin : 0)) * dt);
      if (i) {
        A.set(0, -0.26, 0.2);
        B.copy(w.g.position);
        this.swing.position.copy(A).add(B).multiplyScalar(0.5);
        B.sub(A);
        const l = B.length();
        this.swing.scale.z = l;
        this.swing.quaternion.setFromUnitVectors(BACK, B.divideScalar(l));
      }
    });
    this.air = n;
    {
      const rx = -this.dir.z,
        rz = this.dir.x,
        side = lv.x * rx + lv.z * rz;
      this.slip = Math.abs(this.speed) > 3 ? Math.atan2(side, Math.abs(this.speed)) : 0;
    }
    // Réception : alignée avec la pente, ça passe. De travers ou nez planté, c'est la chute.
    this.landed = 0;
    if (!n) {
      this.airT += dt;
      this.drop = Math.min(this.drop, lv.y);
    } else {
      if (this.airT > 0.22 && this.on) {
        this.landed = Math.min(1, -this.drop / 15);
        const e = Math.asin(clamp(this.dir.y, -1, 1)) - this.slope(p, this.dir)[0];
        if (this.airT > 0.4 && (Math.abs(this.bank) > 1.02 || e < -1.02 || e > 1.25 || Math.abs(this.slip) > 0.95)) this.crash = 1;
      }
      this.airT = 0;
      this.drop = 0;
    }
  }
  cabin(q) {
    const a = q.angleTo(this.root.quaternion);
    if (a > 0.001) {
      Q.copy(this.root.quaternion);
      this.root.quaternion.copy(q).slerp(Q, Math.min(1, (0.3 * (1 - Math.exp(-a * 3))) / a));
      this.root.updateMatrixWorld();
    }
  }
  // Compteur : vitesse et rapport engagé
  screen() {
    const c = this.sc.getContext('2d');
    c.fillStyle = '#1c0e07';
    c.fillRect(0, 0, 64, 32);
    c.fillStyle = '#ffb43c';
    c.font = '32px VT323, monospace';
    c.textAlign = 'left';
    c.fillText(String(Math.round(Math.abs(this.speed) * 3.6)).padStart(2, ' '), 2, 22);
    c.font = '22px VT323, monospace';
    c.fillText(String((this.gear || 0) + 1), 50, 18);
    c.fillRect(2, 27, 60 * clamp(this.rpm || 0, 0, 1), 4);
    this.tex.needsUpdate = true;
  }
  look(o, d, inside) {
    if (inside || this.sunk <= 0.12) return null;
    for (const z of WZ) {
      this.w(0, -0.5, z, A).sub(o);
      const l = A.length();
      if (l < 3 && Math.acos(clamp(A.dot(d) / l, -1, 1)) < Math.atan(0.6 / l) + 0.06) return { id: 'dig', s: 'Dégager à la pelle', hold: 1 };
    }
    return null;
  }
}
