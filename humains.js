// Pillards : humanoïdes en tenue, articulés, pieds posés au sol. Un seul appel de dessin chacun.
import * as THREE from 'three/webgpu';
import { ground, boxGeo, LIMIT } from './world.js';
import { Corps } from './persos.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z),
  UP = V(0, 1, 0),
  a = V(),
  b = V(),
  c = V(),
  d = V(),
  M = new THREE.Matrix4(),
  Q = new THREE.Quaternion(),
  S = V(),
  K = new THREE.Color(),
  E = new THREE.Euler();
const clamp = (x, l, h) => Math.min(h, Math.max(l, x)),
  wrap = x => Math.atan2(Math.sin(x), Math.cos(x));
const GL = V(0.1, 0.1, 0.12),
  BT = V(0.13, 0.13, 0.28),
  KN = V(0.14, 0.15, 0.08),
  GRAV = 19;
// Tenues : manteau, gilet, pantalon, tissu, casque
const WEAR = [
  ['#a8703f', '#5a6b78', '#6a4a34', '#d8bd94', '#4a3b32'],
  ['#667684', '#a34a2c', '#4d4540', '#cfa36a', '#57493e'],
  ['#9a4a2e', '#4f5a4c', '#75583c', '#dcc7a0', '#3f3a38'],
];

// t taille, e épaules, h hanches, v ventre, m largeur des membres
export const CORPS = {
  homme: { t: 1, e: 1, h: 1, v: 1, m: 1 },
  femme: { t: 0.94, e: 0.85, h: 1.12, v: 0.82, m: 0.86, buste: true },
  androgyne: { t: 0.99, e: 0.9, h: 0.98, v: 0.85, m: 0.88 },
  trapu: { t: 0.86, e: 1.18, h: 1.14, v: 1.15, m: 1.18 },
  maigre: { t: 1.1, e: 0.84, h: 0.84, v: 0.74, m: 0.76 },
  gros: { t: 0.97, e: 1.14, h: 1.32, v: 1.6, m: 1.2 },
};
const SORTES = ['homme', 'femme', 'maigre', 'androgyne', 'trapu', 'femme', 'gros', 'homme', 'femme'];

export class Human {
  constructor(scene, i, env, look = null) {
    // Un sur quatre a un membre mécanique : 0 et 1 les bras, 2 et 3 les jambes
    Object.assign(this, {
      human: true,
      name: 'PILLARD',
      env,
      i,
      sorte: look?.corps || SORTES[(i * 5 + (look ? 1 : 0)) % SORTES.length],
      meca: look?.corps ? ['brasD', 'brasG', 'jambeG', 'jambeD'].indexOf(look.meca) : (i * 7 + 1) % 4 === 0 ? (i * 3 + 1) % 4 : -1,
    });
    const c0 = (this.corp = CORPS[this.sorte]);
    const [coat, vest, pant, cloth, helm] = look?.wear || WEAR[i % 3],
      dark = '#33261f',
      metal = '#7d6a58',
      skin = '#8a5f45';
    const J = () => new THREE.Object3D();
    if (look?.psx) {
      // Corps PSX : mêmes déplacements, autre allure
      this.psx = new Corps(scene, look.psx);
      this.root = this.psx.root;
      scene.add(this.root);
      for (const k of ['pos', 'vel', 'knock', 'center', 'headP', 'muz', 't1', 't2', 'kn', 'ft']) this[k] = V();
      this.feet = [0, 1].map(() => ({ p: V(), from: V(), to: V(), sw: 0 }));
      this.home = [0, 0];
      this.low = 1;
      this.sansArme = !look.psx.arme;
      return;
    }
    this.root = new THREE.Group();
    scene.add(this.root);
    for (const k of ['hips', 'chest', 'neck', 'gun', 'tail', 'skF', 'skB']) this[k] = J();
    this.hips.add(this.chest, this.skF, this.skB);
    this.chest.add(this.neck, this.gun, this.tail);
    this.chest.position.set(0, 0.1, 0);
    this.neck.position.set(0, 0.5, 0);
    this.tail.position.set(0.1, 0.42, 0.16);
    this.skF.position.set(0, 0.02, -0.1);
    this.skB.position.set(0, 0.04, 0.12);
    this.parts = [];
    const larg = j => (j === this.chest ? c0.e : j === this.hips || j === this.skF || j === this.skB ? c0.h : 1);
    const p = (j, x, y, z, sx, sy, sz, col, rx = 0, rz = 0) =>
      this.parts.push({
        j,
        col,
        m: new THREE.Matrix4().compose(
          V(x * larg(j), y, z * (j === this.chest || j === this.hips ? 0.5 + c0.v * 0.5 : 1)),
          new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, 0, rz)),
          V(sx * larg(j), sy, sz * (j === this.chest || j === this.hips ? c0.v : 1)),
        ),
      });
    // Bassin, ceinture, sacoches
    p(this.hips, 0, 0.02, 0, 0.34, 0.2, 0.23, pant);
    p(this.hips, 0, 0.11, 0, 0.37, 0.07, 0.26, dark);
    p(this.hips, -0.2, 0.02, -0.04, 0.09, 0.15, 0.15, vest);
    p(this.hips, 0.21, 0.03, 0.03, 0.08, 0.18, 0.13, metal);
    // Torse, gilet, chargeurs, sac à dos, couchage, épaulières, écharpe
    p(this.chest, 0, 0.22, 0, 0.4, 0.4, 0.25, coat);
    p(this.chest, 0, 0.25, -0.135, 0.34, 0.26, 0.06, vest);
    if (c0.buste) p(this.chest, 0, 0.3, -0.16, 0.3, 0.13, 0.08, coat, 0.25);
    if (c0.v > 1.3) p(this.chest, 0, 0.09, -0.12, 0.36, 0.26, 0.12, coat);
    for (const x of [-0.1, 0.01, 0.12]) p(this.chest, x, 0.14, -0.18, 0.085, 0.13, 0.06, dark);
    p(this.chest, 0.1, 0.32, -0.175, 0.1, 0.07, 0.03, cloth);
    p(this.chest, 0, 0.26, 0.2, 0.32, 0.4, 0.17, vest);
    p(this.chest, 0, 0.5, 0.2, 0.4, 0.12, 0.13, cloth);
    p(this.chest, 0.19, 0.2, 0.22, 0.07, 0.26, 0.1, metal);
    p(this.chest, -0.25, 0.4, 0, 0.16, 0.11, 0.25, metal, 0, 0.25);
    p(this.chest, 0.24, 0.4, 0, 0.12, 0.08, 0.21, coat, 0, -0.2);
    p(this.chest, 0, 0.47, -0.01, 0.28, 0.13, 0.28, cloth, 0.08);
    p(this.tail, 0, -0.17, 0.1, 0.13, 0.4, 0.03, cloth, 0.2);
    // Casque, masque, antenne
    p(this.neck, 0, 0.1, 0.01, 0.22, 0.2, 0.25, helm);
    p(this.neck, 0, 0.2, 0.02, 0.2, 0.07, 0.23, helm);
    p(this.neck, 0, 0, -0.05, 0.17, 0.1, 0.18, i % 3 === 1 ? skin : cloth);
    p(this.neck, 0, 0.02, -0.15, 0.1, 0.08, 0.07, metal);
    if (look?.capuche) {
      p(this.neck, 0, 0.13, 0.05, 0.29, 0.28, 0.27, cloth, -0.1);
      p(this.neck, 0, -0.02, 0.1, 0.34, 0.12, 0.24, cloth);
    } else if (look?.chapeau) {
      p(this.neck, 0, 0.2, 0, 0.5, 0.03, 0.5, helm, 0.06);
      p(this.neck, 0, 0.27, 0.01, 0.23, 0.13, 0.25, helm);
    } else if (look?.cube) {
      p(this.neck, 0, 0.12, -0.01, 0.32, 0.32, 0.32, helm);
      p(this.neck, 0, 0.12, -0.01, 0.33, 0.025, 0.33, dark);
    } else {
      p(this.neck, 0.13, 0.1, 0.02, 0.04, 0.12, 0.12, metal);
      p(this.neck, 0.13, 0.27, 0.05, 0.015, 0.24, 0.015, dark);
    }
    p(this.neck, 0, 0.165, -0.13, 0.23, 0.03, 0.05, dark);
    // Pans du manteau
    p(this.skF, -0.09, -0.2, 0, 0.15, 0.42, 0.04, coat);
    p(this.skF, 0.09, -0.17, 0, 0.15, 0.36, 0.04, coat);
    p(this.skB, 0, -0.25, 0, 0.36, 0.52, 0.04, coat);
    if (look?.baton) p(this.gun, 0, -0.05, -0.1, 0.035, 0.035, 1.7, metal, 1.1);
    // Fusil
    else {
      p(this.gun, 0, 0, -0.12, 0.05, 0.09, 0.42, dark);
      p(this.gun, 0, 0.01, -0.45, 0.03, 0.03, 0.34, metal);
      p(this.gun, 0, -0.11, -0.14, 0.04, 0.16, 0.07, metal, 0.15);
      p(this.gun, 0, -0.01, 0.18, 0.045, 0.1, 0.2, dark);
      p(this.gun, 0, 0.07, -0.12, 0.04, 0.04, 0.13, vest);
      p(this.gun, 0, -0.09, 0.03, 0.04, 0.11, 0.05, dark, -0.3);
    }
    this.nr = this.parts.length;
    const cols = [...this.parts.map(q => q.col), coat, dark, coat, dark, pant, vest, pant, vest, skin, skin, dark, dark, metal, metal]; // os : 2 bras, 2 jambes ; puis gants, bottes, genouillères
    if (this.meca >= 0) {
      const o = this.parts.length;
      cols[o + this.meca * 2] = cols[o + this.meca * 2 + 1] = '#8d8a80';
      cols[o + 8 + this.meca] = '#55524c';
    }
    const mesh = (this.mesh = new THREE.InstancedMesh(boxGeo, env.mat, cols.length));
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    this.root.add(mesh);
    cols.forEach((q, k) => mesh.setColorAt(k, K.set(q).multiplyScalar(1.55)));
    this.visor = new THREE.Mesh(boxGeo, new THREE.MeshBasicNodeMaterial({ color: '#ffb43c' }));
    this.visor.matrixAutoUpdate = false;
    this.visM = new THREE.Matrix4().compose(V(0, 0.1, -0.13), new THREE.Quaternion(), V(0.17, 0.05, 0.02));
    this.root.add(this.visor);
    for (const k of ['pos', 'vel', 'knock', 'center', 'headP', 'muz', 't1', 't2', 'kn', 'ft']) this[k] = V();
    this.feet = [0, 1].map(() => ({ p: V(), from: V(), to: V(), sw: 0 }));
    this.home = [0, 0];
    this.low = 1;
  }
  spawn(x, z) {
    this.home = [x, z];
    this.pos.set(x, ground(x, z), z);
    this.vel.set(0, 0, 0);
    this.knock.set(0, 0, 0);
    this.root.visible = true;
    Object.assign(this, {
      hp: 70,
      dead: false,
      corpse: 0,
      heard: null,
      lost: 0,
      gourd: true,
      fouille: false,
      porte: false,
      yaw: Math.random() * 6.28,
      aimP: 0,
      state: 'ronde',
      t: 0,
      goal: [x, z],
      cool: 1,
      shots: 0,
      mag: 5,
      side: Math.random() < 0.5 ? 1 : -1,
      flip: 1,
      vy: 0,
      air: false,
      ph: Math.random(),
      flinch: 0,
      duck: 0,
      duckTo: 0,
      dash: 0,
      dashCd: 1,
      kick: 0,
      up: 0,
    });
    this.feet.forEach((f, k) => {
      this.rest(k, f.p);
      f.sw = 0;
    });
    this.pose(0);
  }
  rest(k, o, lead = 0) {
    const s = k ? 0.12 : -0.12;
    o.set(this.pos.x + Math.cos(this.yaw) * s + this.vel.x * lead, 0, this.pos.z - Math.sin(this.yaw) * s + this.vel.z * lead);
    o.y = this.env.floor(o.x, this.pos.y + 0.7, o.z);
    return o;
  }
  eye(o) {
    return o.copy(this.muz);
  }
  spheres(f) {
    f(this.headP, 0.21, true);
    f(this.center, 0.4, false);
    f(this.ft.copy(this.pos).setY(this.pos.y + 0.55), 0.36, false);
  }
  hit(dmg, dir, force) {
    this.hp -= dmg;
    this.flinch = 1;
    this.knock.addScaledVector(dir, force * 0.8);
    if (this.state === 'ronde') {
      this.state = 'alerte';
      this.t = 0.25;
    } else if (this.dashCd <= 0 && !this.air) {
      this.dash = 0.2;
      this.dashCd = 2.4;
      this.side *= -1;
    }
  }
  die(dir) {
    this.corpse = 0.001;
    this.back1 = Math.cos(this.yaw - Math.atan2(-dir.x, -dir.z)) > 0 ? -1 : 1;
    this.vel.set(dir.x * 2.5, 0, dir.z * 2.5);
    this.shots = 0;
  }
  update(dt, pl, sees, fire) {
    if (this.dead) return;
    const P = this.pos,
      dx = pl.x - P.x,
      dz = pl.z - P.z,
      L = Math.hypot(dx, dz) || 1,
      r = Math.random;
    this.t -= dt;
    this.cool -= dt;
    this.dashCd -= dt;
    this.flip -= dt;
    let wx = 0,
      wz = 0,
      face = this.yaw,
      jump = false;
    if (this.state === 'ronde') {
      // Escorte : le groupe marche autour de son robot
      if (this.heard) {
        this.goal = [this.heard.x, this.heard.z];
        this.heard.t -= dt;
        if (this.heard.t < 0 || Math.hypot(this.goal[0] - P.x, this.goal[1] - P.z) < 1.6) {
          this.heard = null;
          this.t = 2.5;
        }
      }
      const ld = !this.heard && this.leader && !this.leader.dead ? this.leader : null;
      if (ld) {
        const n = this.i * 2.4 + 1;
        this.goal = [ld.pos.x + Math.cos(n) * 3.4, ld.pos.z + Math.sin(n) * 3.4];
      }
      const gx = this.goal[0] - P.x,
        gz = this.goal[1] - P.z,
        g = Math.hypot(gx, gz);
      if (g > (ld ? 1.2 : 0.8)) {
        const s = this.court ? 5.2 : this.civil ? (g > 14 ? 2.1 : 1.4) : this.heard ? 3.8 : g > 8 ? 3.6 : 1.5;
        wx = (gx / g) * s;
        wz = (gz / g) * s;
        face = Math.atan2(-gx, -gz);
      } else if (!ld && this.t < 0) {
        const n = r() * 6.28;
        this.goal = [this.home[0] + Math.cos(n) * r() * 9, this.home[1] + Math.sin(n) * r() * 9];
        this.t = 4 + r() * 4;
      }
      if (this.arret) {
        wx = wz = 0;
        face = Math.atan2(-dx, -dz);
      }
      if (L < 34 && sees(this)) {
        this.state = 'alerte';
        this.t = 0.5;
        this.onAlert?.(this);
      }
    } else {
      face = Math.atan2(-dx, -dz);
      if (this.state === 'alerte') {
        if (this.t < 0) {
          this.state = 'combat';
          this.cool = 0.5;
        }
      } else {
        if (this.flip < 0) {
          this.flip = 0.8 + r() * 1.6;
          if (r() < 0.6) this.side *= -1;
          this.duckTo = r() < 0.35 && L > 9 ? 1 : 0;
          if (r() < 0.28 && !this.air) jump = true;
        }
        const want = L > 22 ? 1 : L < 8 ? -1 : 0.15,
          s = this.side,
          v = this.duckTo ? 1.6 : L > 26 ? 6 : 4;
        wx = ((dx / L) * want - (dz / L) * s * 0.8) * v;
        wz = ((dz / L) * want + (dx / L) * s * 0.8) * v;
        if (this.shots) {
          if (this.cool < 0) {
            this.shots--;
            this.kick = 1;
            fire(this);
            this.cool = this.shots ? 0.13 : 0.7 + r() * 0.7;
            if (!this.shots && --this.mag <= 0) {
              this.mag = 5;
              this.cool = 2.2;
            }
          }
        } else if (this.cool < 0 && L < 52) {
          if (sees(this)) {
            this.shots = 3 + ((r() * 3) | 0);
            this.cool = 0.22;
          } else {
            this.cool = 0.4;
            wx = (dx / L) * 4.5;
            wz = (dz / L) * 4.5;
          }
        }
        if (L > 85) {
          this.state = 'ronde';
          this.goal = this.home;
        }
      }
    }
    if (this.dash > 0) {
      this.dash -= dt;
      wx = (-dz / L) * this.side * 13;
      wz = (dx / L) * this.side * 13;
    }
    // Obstacle : saute s'il est bas, contourne sinon
    const w = Math.hypot(wx, wz);
    if (w > 0.4) {
      const X = wx / w,
        Z = wz / w;
      if (this.env.hit(P.x, P.y + 0.45, P.z, X, Z, 1)) {
        if (!this.env.hit(P.x, P.y + 1.75, P.z, X, Z, 1.4)) jump = true;
        else {
          this.side *= -1;
          const k = wx;
          wx = -wz * this.side;
          wz = k * this.side;
        }
      }
    }
    if (Math.hypot(P.x, P.z) > LIMIT) {
      wx = -P.x * 0.02;
      wz = -P.z * 0.02;
    }
    const k = 1 - Math.exp(-dt * (this.dash > 0 ? 25 : this.air ? 2 : 8));
    this.vel.x += (wx - this.vel.x) * k;
    this.vel.z += (wz - this.vel.z) * k;
    let nx = (this.vel.x + this.knock.x) * dt,
      nz = (this.vel.z + this.knock.z) * dt;
    this.knock.multiplyScalar(Math.exp(-dt * 6));
    const nl = Math.hypot(nx, nz);
    if (nl > 1e-5 && this.env.hit(P.x, P.y + 1, P.z, nx / nl, nz / nl, 0.42 + nl)) nx = nz = 0;
    P.x += nx;
    P.z += nz;
    const fl = this.env.floor(P.x, P.y + 0.75, P.z);
    if (jump && !this.air) {
      this.air = true;
      this.vy = 7.4;
    }
    if (this.air) {
      this.vy -= GRAV * dt;
      P.y += this.vy * dt;
      if (P.y <= fl) {
        P.y = fl;
        this.air = false;
        this.up = Math.min(0.3, -this.vy * 0.03);
      }
    } else if (P.y > fl + 0.6) {
      this.air = true;
      this.vy = 0;
    } else P.y += (fl - P.y) * (1 - Math.exp(-dt * 22));
    this.yaw += wrap(face - this.yaw) * (1 - Math.exp(-dt * 9));
    this.aimP += ((this.state === 'combat' ? Math.atan2(pl.y + 0.35 - P.y - 1.4, L) : -0.35) - this.aimP) * (1 - Math.exp(-dt * 10));
    this.duck += ((this.duckTo && this.state === 'combat' ? 1 : 0) - this.duck) * (1 - Math.exp(-dt * 7));
    this.pose(dt);
  }
  // Mort : s'écroule, puis reste au sol
  rot(dt) {
    this.corpse += dt;
    const P = this.pos;
    this.vel.multiplyScalar(Math.exp(-dt * 4));
    P.x += this.vel.x * dt;
    P.z += this.vel.z * dt;
    P.y += (this.env.floor(P.x, P.y + 0.75, P.z) - P.y) * (1 - Math.exp(-dt * 12));
    this.pose(dt);
    if (this.corpse > 40) this.root.visible = false;
  }
  bone(k, p, q, w) {
    c.copy(q).sub(p);
    const l = c.length() || 0.01;
    Q.setFromUnitVectors(UP, c.divideScalar(l));
    this.mesh.setMatrixAt(this.nr + k, M.compose(d.copy(p).add(q).multiplyScalar(0.5), Q, S.set(w, l + w * 0.3, w)));
  }
  // Membre à deux os. Renvoie le bout atteint ; o reçoit le coude ou le genou.
  limb(k, from, to, l1, l2, bx, by, bz, w1, w2, o) {
    a.copy(to).sub(from);
    let D = a.length() || 0.01;
    a.divideScalar(D);
    D = Math.min(D, l1 + l2 - 0.01);
    b.copy(from).addScaledVector(a, D);
    const t = (l1 * l1 - l2 * l2 + D * D) / (2 * D),
      h = Math.sqrt(Math.max(0, l1 * l1 - t * t)),
      u = bx * a.x + by * a.y + bz * a.z;
    c.set(bx - a.x * u, by - a.y * u, bz - a.z * u).normalize();
    o.copy(from).addScaledVector(a, t).addScaledVector(c, h);
    const m = this.corp.m * (this.meca * 2 === k ? 0.72 : 1);
    this.bone(k, from, o, w1 * m);
    this.bone(k + 1, o, b, w2 * m);
    return b;
  }
  // Ce que le corps PSX montre : la mort, la marche, le métier, la pause
  posePsx(dt) {
    const k = this.psx,
      P = this.pos,
      sp = Math.hypot(this.vel.x, this.vel.z),
      A = !this.corpse && sp < 0.3 && this.state === 'ronde' ? this.acte : null,
      arme = this.state !== 'ronde' && !this.sansArme;
    this.flinch *= Math.exp(-dt * 8);
    let a = 'Idle_Loop',
      v = 1;
    if (this.corpse) a = 'Death01';
    else if (this.flinch > 0.5) a = 'Hit_Chest';
    else if (sp > 0.3) {
      a = sp > 4.4 ? 'Sprint_Loop' : sp > 2.5 ? 'Jog_Fwd_Loop' : this.fier ? 'Walk_Formal_Loop' : 'Walk_Loop';
      v = sp / { Sprint_Loop: 6, Jog_Fwd_Loop: 3.9, Walk_Formal_Loop: 1.25, Walk_Loop: 1.45 }[a];
    } else if (arme) a = this.kick > 0.3 ? 'Pistol_Shoot' : 'Pistol_Idle_Loop';
    else if (this.arret) a = A?.assis ? 'Sitting_Talking_Loop' : A?.g === 'Fixing_Kneeling' ? 'Crouch_Idle_Loop' : 'Idle_Talking_Loop';
    else if (A) a = A.g;
    else if (this.cause > 0) a = 'Idle_Talking_Loop';
    this.kick *= Math.exp(-dt * 10);
    k.joue(a, this.corpse ? 0.12 : 0.28, v);
    if (k.main) {
      k.main.visible = arme && !this.corpse;
      k.dos.visible = !k.main.visible;
    }
    const L = A?.couche && !this.arret;
    this.root.rotation.set(L ? -Math.PI / 2 : 0, 0, 0);
    this.root.rotation.order = 'YXZ';
    this.root.rotation.y = this.yaw + Math.PI;
    this.root.position.set(P.x, P.y + (A?.y || 0), P.z);
    if (L) {
      // Couché sur le dos, la tête vers l'oreiller
      this.root.position.x += Math.sin(this.yaw) * -0.85;
      this.root.position.z += Math.cos(this.yaw) * -0.85;
    }
    if (this.root.visible) k.maj(dt, this.loin ?? 10);
    const h = k.haut * (this.corpse ? 0.12 : L ? 0 : A?.assis ? 0.74 : this.dort ? 0.6 : 1),
      fx = -Math.sin(this.yaw),
      fz = -Math.cos(this.yaw);
    this.center.set(P.x, P.y + (A?.y || 0) + (L ? 0.25 : h * 0.6), P.z);
    this.headP.set(P.x, P.y + (A?.y || 0) + (L ? 0.25 : h * 0.94), P.z);
    if (L) ((this.headP.x -= fx * 0.7), (this.headP.z -= fz * 0.7));
    this.muz.set(P.x + fx * 0.8, P.y + 1.38 * k.ech, P.z + fz * 0.8);
  }
  pose(dt) {
    if (this.psx) return this.posePsx(dt);
    const P = this.pos,
      sp = Math.hypot(this.vel.x, this.vel.z),
      cs = this.corpse ? clamp(this.corpse / 0.55, 0, 1) : 0,
      fe = cs * cs * (3 - 2 * cs),
      up = 1 - fe;
    this.flinch *= Math.exp(-dt * 8);
    this.kick *= Math.exp(-dt * 16);
    this.up *= Math.exp(-dt * 8);
    const T = performance.now() * 0.001 + this.i;
    const sy = Math.sin(this.yaw),
      cy = Math.cos(this.yaw),
      fx = -sy,
      fz = -cy,
      vf = this.vel.x * fx + this.vel.z * fz,
      hz = this.hips,
      go = Math.min(1, sp / 3);
    // Pas : pied d'appui figé au sol, l'autre passe devant
    const stride = 0.75 + sp * 0.22,
      st = stride / Math.max(sp, 0.5);
    if (sp > 0.35) this.ph = (this.ph + (sp / stride) * dt * 0.5) % 1;
    if (!cs)
      this.feet.forEach((f, k) => {
        if (this.air) {
          this.rest(k, f.to);
          f.to.y = P.y + (k ? 0.28 : 0.1);
          f.p.lerp(f.to, 1 - Math.exp(-dt * 14));
          f.sw = 0;
          return;
        }
        if (sp > 0.35) {
          const q = (this.ph + k * 0.5) % 1;
          if (q < 0.5) {
            if (f.sw) {
              f.sw = 0;
              f.p.copy(f.to);
              this.onStep?.(f.p.x, f.p.z, this.yaw, 0.14, 0.3);
            }
          } else {
            if (!f.sw) {
              f.sw = 1;
              f.from.copy(f.p);
            }
            this.rest(k, f.to, st * 0.5);
            const u = (q - 0.5) * 2;
            f.p.lerpVectors(f.from, f.to, u * u * (3 - 2 * u));
            f.p.y += Math.sin(u * Math.PI) * (0.1 + sp * 0.035);
          }
          if (f.p.distanceTo(P) > 1.5) {
            this.rest(k, f.p);
            f.sw = 0;
          }
        } else {
          this.rest(k, f.to);
          const D = f.p.distanceTo(f.to);
          if (f.sw || (D > 0.22 && !this.feet[1 - k].sw)) {
            f.sw = 1;
            f.p.lerp(f.to, 1 - Math.exp(-dt * 16));
            if (D < 0.03) f.sw = 0;
          }
        }
        f.p.y = Math.max(f.p.y, ground(f.p.x, f.p.z));
      });
    const step = Math.sin(this.ph * Math.PI * 2),
      bob = sp > 0.35 && !this.air ? Math.abs(step) * 0.035 * go : Math.sin(T * 1.7) * 0.006,
      tl = this.corp.t,
      H = 0.9 * tl - this.duck * 0.26 - this.up - bob - Math.min(0.06, sp * 0.01);
    hz.scale.setScalar(tl);
    hz.rotation.order = 'YXZ';
    hz.position.set(P.x, P.y + H * up + 0.17 * fe, P.z);
    hz.rotation.set(-clamp(vf * 0.035, -0.12, 0.2) * up + (this.back1 || 1) * fe * 1.5, this.yaw, 0);
    this.chest.rotation.set((-this.duck * 0.28 - this.flinch * 0.25 + this.aimP * 0.45) * up, step * 0.1 * go, Math.sin(T) * 0.01);
    this.neck.rotation.set(
      (this.aimP * 0.5 + this.duck * 0.25) * up + fe * 0.3,
      this.state === 'ronde' && !cs ? Math.sin(T * 0.6) * 0.5 : 0,
      fe * 0.4,
    );
    this.low += ((this.state === 'ronde' ? 1 : 0) - this.low) * (1 - Math.exp(-dt * 7));
    this.gun.position.set(0.1 - this.low * 0.02, 0.33 - this.low * 0.15, -0.3 + this.kick * 0.06 + this.low * 0.06);
    this.gun.rotation.set(this.aimP * 0.15 * (1 - this.low) - this.low * 0.55 + this.kick * 0.08, this.low * 0.6, 0);
    const sw = Math.sin(this.ph * Math.PI * 4) * 0.12 * go;
    this.skF.rotation.x = clamp(vf * 0.06, 0, 0.4) + sw * 0.6 + this.duck * 0.7;
    this.skB.rotation.x = clamp(vf * 0.11, -0.1, 0.65) + sw;
    this.tail.rotation.set(0.3 + clamp(sp * 0.12, 0, 0.9) + Math.sin(T * 7) * 0.1, 0, Math.sin(T * 5) * 0.15);
    hz.updateMatrixWorld(true);
    this.parts.forEach((q, k) => this.mesh.setMatrixAt(k, M.multiplyMatrices(q.j.matrixWorld, q.m)));
    this.visor.matrix.multiplyMatrices(this.neck.matrixWorld, this.visM);
    this.visor.matrixWorldNeedsUpdate = true;
    this.visor.visible = !this.civil && (!cs || this.corpse < 0.3);
    const W = (j, x, y, z, o) => o.set(x, y, z).applyMatrix4(j.matrixWorld),
      n = this.nr + 8,
      put = (k, p, s) => this.mesh.setMatrixAt(n + k, M.compose(p, Q.setFromEuler(E.set(0, this.yaw, 0)), s)),
      { t1, t2, kn } = this,
      rx = cy,
      rz = -sy;
    // Bras sur l'arme
    W(this.chest, 0.25 * this.corp.e, 0.36, 0, t1);
    W(this.gun, 0, -0.08, 0.04, t2);
    put(0, this.limb(0, t1, t2, 0.29 * tl, 0.28 * tl, rx * 0.5, -1, rz * 0.5, 0.12, 0.1, kn), GL);
    W(this.chest, -0.25 * this.corp.e, 0.36, 0, t1);
    W(this.gun, 0, -0.05, -0.3, t2);
    put(1, this.limb(2, t1, t2, 0.3 * tl, 0.32 * tl, -rx * 0.7, -1, -rz * 0.7, 0.12, 0.1, kn), GL);
    for (const k of [0, 1]) {
      const s = (k ? 0.1 : -0.1) * this.corp.h,
        f = this.feet[k];
      if (cs) {
        W(hz, s * 1.9, -0.86 + k * 0.14, k ? -0.12 : 0.06, t2);
        t2.y = Math.max(t2.y, ground(t2.x, t2.z) + 0.02);
        f.p.lerp(t2, 1 - Math.exp(-dt * 9));
      }
      W(hz, s, -0.04, 0, t1);
      t2.copy(f.p);
      t2.y += 0.1;
      const h = this.limb(4 + k * 2, t1, t2, 0.43 * tl, 0.43 * tl, fx + rx * s, 0.15, fz + rz * s, 0.15, 0.13, kn);
      t2.set(h.x + fx * 0.05, h.y - 0.035, h.z + fz * 0.05);
      put(2 + k, t2, BT);
      kn.x += fx * 0.05;
      kn.z += fz * 0.05;
      put(4 + k, kn, KN);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
    W(this.chest, 0, 0.2, 0, this.center);
    W(this.neck, 0, 0.1, 0, this.headP);
    W(this.gun, 0, 0.02, -0.64, this.muz);
  }
}
