// Fouilleurs : robots à trois pattes, pas posés au sol par cinématique inverse.
import * as THREE from 'three/webgpu';
import { ground, boxGeo, LIMIT } from './world.js';

const V = () => new THREE.Vector3(),
  a = V(),
  b = V(),
  c = V(),
  UP = new THREE.Vector3(0, 1, 0),
  q = new THREE.Quaternion();
const dark = new THREE.MeshLambertNodeMaterial({ color: '#22120b' }),
  steel = new THREE.MeshLambertNodeMaterial({ color: '#5b3520' });
function box(p, m, sx, sy, sz, x, y, z, rx = 0, rz = 0) {
  const o = new THREE.Mesh(boxGeo, m);
  o.scale.set(sx, sy, sz);
  o.position.set(x, y, z);
  o.rotation.set(rx, 0, rz);
  o.castShadow = true;
  p.add(o);
  return o;
}
function bone(m, from, to, w) {
  m.position.copy(from).add(to).multiplyScalar(0.5);
  c.copy(to).sub(from);
  const l = c.length();
  m.quaternion.setFromUnitVectors(UP, c.divideScalar(l));
  m.scale.set(w, l, w);
}

export class Robot {
  constructor(scene, x, z) {
    this.scene = scene;
    this.root = new THREE.Group();
    scene.add(this.root);
    const h = (this.head = new THREE.Group());
    this.root.add(h);
    box(h, dark, 1.25, 0.75, 1.35, 0, 0, 0);
    box(h, steel, 0.95, 0.35, 1.0, 0, 0.5, 0.12, 0.1);
    box(h, steel, 0.3, 0.3, 1.15, 0.62, -0.22, -0.62);
    box(h, dark, 0.08, 0.9, 0.08, -0.45, 0.95, 0.4, 0.15);
    this.eyeM = new THREE.MeshBasicNodeMaterial({ color: '#ff3a1e' });
    this.eye = box(h, this.eyeM, 0.7, 0.16, 0.08, 0, 0.08, -0.7);
    this.eye.castShadow = false;
    this.legs = [0, 1, 2].map(i => {
      const an = i * 2.094 + Math.PI / 3;
      return {
        an,
        foot: V(),
        from: V(),
        to: V(),
        t: 1,
        up: box(this.root, steel, 1, 1, 1, 0, 0, 0),
        lo: box(this.root, dark, 1, 1, 1, 0, 0, 0),
        pad: box(this.root, dark, 0.34, 0.12, 0.34, 0, 0, 0),
      };
    });
    this.pos = V();
    this.vel = V();
    this.spawn(x, z);
  }
  spawn(x, z) {
    this.pos.set(x, ground(x, z), z);
    this.home = [x, z];
    this.hp = 100;
    this.dead = false;
    this.heard = null;
    this.lost = 0;
    this.root.visible = true;
    this.yaw = Math.random() * 6.28;
    this.vel.set(0, 0, 0);
    this.state = 'ronde';
    this.t = 0;
    this.goal = [x, z];
    this.cool = 1;
    this.shots = 0;
    this.flash = 0;
    this.lean = 0;
    this.side = Math.random() < 0.5 ? 1 : -1;
    this.knock = V();
    this.tilt = 0;
    for (const l of this.legs) {
      this.stepGoal(l, l.foot);
      l.t = 1;
    }
    this.pose(0);
  }
  stepGoal(l, o) {
    const n = l.an + this.yaw;
    o.set(this.pos.x + Math.sin(n) * 1.25 + this.vel.x * 0.22, 0, this.pos.z + Math.cos(n) * 1.25 + this.vel.z * 0.22);
    o.y = ground(o.x, o.z);
    return o;
  }
  get center() {
    return this.head.position;
  }
  hit(dmg, dir, force) {
    this.hp -= dmg;
    this.flash = 1;
    this.knock.addScaledVector(dir, force);
    this.tilt = Math.min(0.5, this.tilt + force * 0.05);
    if (this.state === 'ronde') {
      this.state = 'alerte';
      this.t = 0.4;
    }
  }
  // sees : ligne de vue libre ; fire(origine, direction)
  update(dt, pl, sees, fire, blocked) {
    if (this.dead) return;
    const dx = pl.x - this.pos.x,
      dz = pl.z - this.pos.z,
      d = Math.hypot(dx, dz) || 1;
    this.t -= dt;
    this.cool -= dt;
    let wx = 0,
      wz = 0,
      face = this.yaw;
    if (this.state === 'ronde') {
      if (this.heard) {
        this.goal = [this.heard.x, this.heard.z];
        this.heard.t -= dt;
        if (this.heard.t < 0 || Math.hypot(this.goal[0] - this.pos.x, this.goal[1] - this.pos.z) < 2.5) {
          this.heard = null;
          this.t = 0;
        }
      }
      const gx = this.goal[0] - this.pos.x,
        gz = this.goal[1] - this.pos.z,
        g = Math.hypot(gx, gz);
      if (g < 1.5 || this.t < -9) {
        const n = Math.random() * 6.28,
          r = 4 + Math.random() * 14;
        this.goal = [this.home[0] + Math.cos(n) * r, this.home[1] + Math.sin(n) * r];
        this.t = 0;
      } else {
        const s = this.heard ? 2.9 : 1.6;
        wx = (gx / g) * s;
        wz = (gz / g) * s;
        face = Math.atan2(-gx, -gz);
      }
      if (d < 42 && sees(this)) {
        this.state = 'alerte';
        this.t = 0.7;
        this.onAlert?.(this);
      }
    } else {
      face = Math.atan2(-dx, -dz);
      if (this.state === 'alerte') {
        if (this.t < 0) {
          this.state = 'combat';
          this.cool = 0.6;
        }
      } else {
        const want = d > 20 ? 1 : d < 10 ? -1 : 0,
          s = this.side;
        wx = ((dx / d) * want - (dz / d) * s * 0.6) * 3.4;
        wz = ((dz / d) * want + (dx / d) * s * 0.6) * 3.4;
        if (this.shots) {
          wx *= 0.15;
          wz *= 0.15;
          if (this.cool < 0) {
            this.shots--;
            this.cool = this.shots ? 0.19 : 2 + Math.random() * 1.4;
            fire(this);
            if (!this.shots) this.side *= -1;
          }
        } else if (this.cool < 0 && d < 46) {
          if (sees(this)) {
            this.shots = 3;
            this.cool = 0.75;
          } else this.cool = 0.5;
        }
        if (d > 75) {
          this.state = 'ronde';
          this.goal = this.home;
        }
      }
    }
    if ((wx || wz) && blocked(this, wx, wz)) {
      this.side *= -1;
      this.goal = this.home;
      const k = wx;
      wx = -wz * this.side;
      wz = k * this.side;
    }
    if (Math.hypot(this.pos.x, this.pos.z) > LIMIT) {
      wx = -this.pos.x * 0.02;
      wz = -this.pos.z * 0.02;
    }
    const k = 1 - Math.exp(-dt * 5);
    this.vel.x += (wx - this.vel.x) * k;
    this.vel.z += (wz - this.vel.z) * k;
    this.pos.x += (this.vel.x + this.knock.x) * dt;
    this.pos.z += (this.vel.z + this.knock.z) * dt;
    this.knock.multiplyScalar(Math.exp(-dt * 6));
    this.pos.y = ground(this.pos.x, this.pos.z);
    let dy = face - this.yaw;
    dy = Math.atan2(Math.sin(dy), Math.cos(dy));
    this.yaw += dy * (1 - Math.exp(-dt * 6));
    this.pitch = this.state === 'combat' ? Math.atan2(pl.y - this.pos.y - 1.9, d) : 0;
    this.pose(dt);
  }
  pose(dt) {
    let fy = 0;
    const moving = this.legs.some(l => l.t < 1);
    for (const l of this.legs) {
      if (l.t >= 1) {
        this.stepGoal(l, a);
        const e = a.distanceTo(l.foot);
        if (e > 1.6 || (e > 0.5 && !moving && !this.legs.some(o => o !== l && this.stepGoal(o, b).distanceTo(o.foot) > e))) {
          l.t = 0;
          l.from.copy(l.foot);
          l.to.copy(a);
        }
      }
      if (l.t < 1) {
        l.t = Math.min(1, l.t + dt * 5.5);
        this.stepGoal(l, l.to);
        l.foot.lerpVectors(l.from, l.to, l.t);
        l.foot.y += Math.sin(l.t * Math.PI) * 0.45;
        if (l.t >= 1) this.onStep?.(l.foot.x, l.foot.z, this.yaw, 0.34, 0.34);
      }
      fy += l.foot.y / 3;
    }
    this.tilt *= Math.exp(-dt * 5);
    this.flash = Math.max(0, this.flash - dt * 6);
    const h = this.head;
    h.position.set(this.pos.x, Math.max(this.pos.y, fy) + 1.85 + Math.sin(performance.now() * 0.002 + this.home[0]) * 0.04, this.pos.z);
    h.rotation.set((this.pitch || 0) + this.tilt, this.yaw, this.vel.x * 0.02, 'YXZ');
    const ch = this.shots ? 1 : 0;
    this.eyeM.color.setRGB(1.2 + ch * 1.6 + this.flash * 2, 0.12 + ch * 0.9 + this.flash * 2, 0.04 + this.flash * 2);
    this.eye.scale.y = this.state === 'ronde' ? 0.08 : 0.16 + ch * 0.1;
    q.setFromAxisAngle(UP, this.yaw);
    for (const l of this.legs) {
      a.set(Math.sin(l.an) * 0.55, -0.25, Math.cos(l.an) * 0.55)
        .applyQuaternion(q)
        .add(h.position);
      b.copy(l.foot);
      b.y += 0.1;
      const dd = Math.min(2.55, a.distanceTo(b)),
        k = Math.sqrt(1.3 * 1.3 - (dd * dd) / 4),
        n = l.an + this.yaw,
        kn = (l.knee ||= V());
      kn.copy(a).add(b).multiplyScalar(0.5);
      kn.x += Math.sin(n) * k * 0.75;
      kn.z += Math.cos(n) * k * 0.75;
      kn.y += k * 0.75;
      bone(l.up, a, kn, 0.2);
      bone(l.lo, kn, b, 0.13);
      l.pad.position.copy(l.foot);
      l.pad.position.y += 0.05;
    }
  }
}
