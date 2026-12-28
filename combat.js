// Combat
import RAPIER from 'rapier';
import { clamp, rnd, V3, cfg, U, partage } from './base.js';

export function combat(G) {
  const { phys, cam, P, byCol, debris, puff, tracer, bolts, drop, fl, capsule, HALF, me, MAG, inp, bots, mech, tab, armed, env, say, snd, ton } = G;
  partage(G, {
    get ray() {
      return ray;
    },
    get fwd() {
      return fwd;
    },
    get T1() {
      return T1;
    },
    get T2() {
      return T2;
    },
    get T3() {
      return T3;
    },
    get cast() {
      return cast;
    },
    get castMe() {
      return castMe;
    },
    get sees() {
      return sees;
    },
    get blocked() {
      return blocked;
    },
    get botFire() {
      return botFire;
    },
    get kill() {
      return kill;
    },
    get hurtBot() {
      return hurtBot;
    },
    get hitmark() {
      return hitmark;
    },
    set hitmark(v) {
      hitmark = v;
    },
    get target() {
      return target;
    },
    get spread() {
      return spread;
    },
    get shoot() {
      return shoot;
    },
    get reload() {
      return reload;
    },
    get punch() {
      return punch;
    },
    get strike() {
      return strike;
    },
    get hurt() {
      return hurt;
    },
    get stop() {
      return stop;
    },
    set stop(v) {
      stop = v;
    },
  });
  const ray = new RAPIER.Ray({ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 1 }),
    fwd = V3(),
    T1 = V3(),
    T2 = V3(),
    T3 = V3();
  function cast(o, d, max) {
    ray.origin = o;
    ray.dir = d;
    return phys.castRay(ray, max, true, undefined, undefined, capsule);
  }
  function castMe(o, d, max) {
    ray.origin = o;
    ray.dir = d;
    return phys.castRay(ray, max, true, undefined, undefined, capsule, G.car.on ? G.car.body : undefined);
  }
  function sphere(o, d, c, r) {
    T3.copy(c).sub(o);
    const t = T3.dot(d);
    if (t < 0) return -1;
    const m = T3.lengthSq() - t * t;
    return m > r * r ? -1 : t - Math.sqrt(r * r - m);
  }
  const eyeOf = (r, o) => (r.human ? r.eye(o) : o.set(0, 0.08, -0.7).applyEuler(r.head.rotation).add(r.center));
  const sees = r => {
    if (me.calm || cfg.foes || me.ko) return false;
    if (r.human && !G.gensJ.hostile(r)) return false;
    // À terre et immobile, on passe pour mort
    if (me.down && (me.still > 0.6 || Math.hypot(me.p.x - r.pos.x, me.p.z - r.pos.z) > 11)) return false;
    if (r.state === 'ronde') {
      const X = me.p.x - r.pos.x,
        Z1 = me.p.z - r.pos.z,
        L = Math.hypot(X, Z1) || 1,
        mv = Math.hypot(me.v.x, me.v.z),
        k = G.car.on ? 1.15 : me.crouch ? (mv > 0.4 ? 0.5 : 0.36) : 1;
      if (L > (r.human ? 34 : 42) * k) return false;
      if (L > 5 && (-Math.sin(r.yaw) * X - Math.cos(r.yaw) * Z1) / L < -0.15) return false;
    } else if (Math.hypot(me.p.x - r.pos.x, me.p.z - r.pos.z) > 60) return false;
    eyeOf(r, T1);
    T2.set(me.p.x, me.p.y + 0.4 - me.cr * 0.55, me.p.z).sub(T1);
    const d = T2.length();
    const w = me.dead ? null : cast(T1, T2.divideScalar(d), d - 0.4);
    return !me.dead && (!w || (mech.on && w.collider.handle === mech.col.handle));
  };
  const blocked = (r, x, z) => {
    const l = Math.hypot(x, z);
    return !!cast({ x: r.pos.x, y: r.pos.y + 1.7, z: r.pos.z }, { x: x / l, y: 0, z: z / l }, 2.4);
  };
  const botFire = r => {
    const low = mech.on ? rnd(0, 3.2) : 0,
      sd = mech.on ? rnd(-1.3, 1.3) : 0;
    if (r.human) {
      const b = bolts.find(b => !b.on);
      if (!b) return;
      b.p.copy(r.muz);
      b.vs = r.cible || null;
      T2.set(me.p.x + me.v.x * 0.22 + sd, me.p.y + 0.3 - low, me.p.z + me.v.z * 0.22 + sd)
        .sub(b.p)
        .normalize();
      if (r.cible) T2.copy(r.cible.center).sub(b.p).normalize();
      const s = 0.044 + Math.min(0.035, Math.hypot(me.v.x, me.v.z) * 0.003);
      T2.x += rnd(-s, s);
      T2.y += rnd(-s, s) * 0.7;
      T2.z += rnd(-s, s);
      b.v.copy(T2).normalize().multiplyScalar(46);
      b.on = 2;
      b.dmg = 6;
      const q = clamp(1.3 - r.pos.distanceTo(me.p) / 60, 0.12, 1);
      snd(2200, 0.6, 0.13, 0.4 * q);
      ton(170, 50, 0.08, 0.2 * q);
      puff(b.p.clone(), 2, '#ffd890', 1, 0.06, 0);
      return;
    }
    const b = bolts.find(b => !b.on);
    if (!b) return;
    eyeOf(r, b.p);
    T2.set(me.p.x + me.v.x * 0.18 + sd, me.p.y + 0.35 - low, me.p.z + me.v.z * 0.18 + sd)
      .sub(b.p)
      .normalize();
    T2.x += rnd(-0.035, 0.035);
    T2.y += rnd(-0.02, 0.03);
    T2.z += rnd(-0.035, 0.035);
    b.v.copy(T2).normalize().multiplyScalar(34);
    b.on = 2.5;
    b.dmg = 9;
    b.vs = null;
    ton(620, 140, 0.16, 0.1 * clamp(1.3 - r.pos.distanceTo(me.p) / 50, 0.1, 1));
  };
  function kill(r, dir, autre) {
    if (r.human) {
      if (r.sac) {
        const s = r.sac;
        r.sac = null;
        s.holder = null;
        s.p.set(r.pos.x + 0.5, env.floor(r.pos.x + 0.5, r.pos.y + 0.8, r.pos.z), r.pos.z);
        s.g.position.copy(s.p);
        s.g.visible = true;
        G.listSacs();
      }
      r.dead = true;
      r.back = 45;
      if (!autre) me.kills++;
      r.cible = null;
      G.gensJ.mort(r, !autre);
      r.die(dir);
      drop(r.center, 2);
      puff(r.center, 10, '#a8703f', 3, 0.08);
      snd(300, 0.7, 0.25, 0.7);
      if (!autre) say(r.groupe === 'PILLARD' ? 'Pillard abattu' : `${r.name.charAt(0)}${r.name.slice(1).toLowerCase()} est mort`, 1.6);
      return;
    }
    r.dead = true;
    r.root.visible = false;
    r.back = 22;
    me.kills++;
    debris(r.center, dir);
    puff(r.center, 34, '#ffb43c', 8, 0.1);
    puff(r.center, 14, '#3a2013', 4, 0.3, 2);
    drop(r.center, 3);
    snd(900, 0.6, 0.7, 0.9);
    ton(160, 30, 0.5, 0.35, 'sawtooth');
    me.shake = Math.max(me.shake, 0.5);
    say('Fouilleur détruit', 1.6);
  }
  function hurtBot(r, dmg, dir, f, at) {
    r.hit(dmg, dir, f);
    G.gensJ.coup(r);
    puff(at, 7, '#ffcf70', 5, 0.05);
    hitmark = 1;
    if (r.hp <= 0) kill(r, dir);
  }
  let hitmark = 0;
  function target(o, d, max, pad = 0) {
    let best = null,
      bt = max;
    for (const r of bots)
      if (!r.dead && r.human)
        r.spheres((c, R, head) => {
          const t = sphere(o, d, c, R + pad * (head ? 0.3 : 0.6));
          if (t >= 0 && t < bt - (head ? 0 : 0.12)) {
            best = { r, t, eye: head };
            bt = t;
          }
        });
      else if (!r.dead) {
        const e = sphere(o, d, eyeOf(r, T1), 0.24 + pad * 0.5),
          t = sphere(o, d, r.center, 0.82 + pad);
        if (e >= 0 && e < bt) {
          best = { r, t: e, eye: true };
          bt = e;
        } else if (t >= 0 && t < bt) {
          best = { r, t, eye: false };
          bt = t;
        }
      }
    return best;
  }
  // Demi-angle du cône de tir : large sans viser, pire en courant et en rafale
  const spread = () => {
    const h = 0.066 + (G.car.on ? 0 : Math.min(0.05, Math.hypot(me.v.x, me.v.z) * 0.0052)) + me.heat * 0.055 + (me.ground || G.car.on ? 0 : 0.03),
      a = 0.0022 + me.heat * 0.006;
    return (h + (a - h) * me.ads) * G.arme.disp * (G.corpsJ.bras() < 2 ? 2.2 : 1) * (me.forme < 10 ? 1.4 : 1) * (G.a('LUNETTES') ? 0.8 : 1);
  };
  function shoot() {
    if (me.scan2 && !(mech.on && mech.me)) return G.handScan();
    if (G.car === mech && mech.on) return G.canon();
    if (me.rel || me.cool > 0 || me.dead || !armed()) return;
    const A = G.arme;
    if (A.mel) {
      if (me.pt <= 0) {
        me.cool = A.cad;
        punch();
      }
      return;
    }
    if (!me.ammo) return reload();
    // Une arme de récup s'enraye : on perd du temps, pas la balle
    if (Math.random() * 100 < A.enr) {
      me.rel = 0.9;
      me.relK = 1;
      me.enraye = true;
      say('Enrayé', 0.9);
      snd(500, 2, 0.08, 0.5);
      return;
    }
    me.ammo--;
    G.noise(A.br);
    me.cool = A.cad;
    me.rec = Math.min(1.5, me.rec + 0.55 * A.rec);
    {
      const h = (1 - me.ads * 0.62) * A.rec,
        up = rnd(0.013, 0.021) * h;
      me.kick += up;
      me.climb += up * 0.7;
      me.kx += rnd(-0.015, 0.015) * h;
      me.jx = rnd(-1, 1) * h;
      me.jy = rnd(0.4, 1) * h;
      me.shake = Math.min(0.6, me.shake + 0.16 * h);
    }
    me.idle = 0;
    me.calm = false;
    const sp = spread();
    me.heat = Math.min(1, me.heat + 0.15);
    const o = cam.position;
    fl.getWorldPosition(P);
    const depart = P.clone();
    if (!A.doux) {
      fl.visible = true;
      fl.rotation.z = rnd(0, 3);
      U.flash.value = 1;
    }
    for (let i = 0; i < A.n; i++) {
      cam.getWorldDirection(fwd);
      const a = rnd(0, 6.283),
        k = Math.sqrt(Math.random()) * Math.max(sp, A.n > 1 ? 0.055 : 0);
      T1.set(Math.cos(a) * k, Math.sin(a) * k, 0).applyQuaternion(cam.quaternion);
      fwd.add(T1).normalize();
      const w = castMe(o, fwd, 220),
        wt = w ? w.timeOfImpact : 220,
        h = target(o, fwd, wt),
        t = h ? h.t : wt;
      T2.copy(fwd).multiplyScalar(t).add(o);
      if (i < 3) tracer(depart, T2, '#ffd890');
      if (h) {
        if (!h.r.dead) hurtBot(h.r, h.eye ? A.d * 2.6 : A.d, fwd, h.eye ? 1.4 : 0.6, T2.clone());
      } else if (w) {
        puff(T2.clone(), A.n > 1 ? 3 : 6, '#e8b070', 3, 0.07);
        const c = byCol.get(w.collider.handle);
        if (c) c.b.applyImpulseAtPoint({ x: fwd.x * 1.6, y: 0.4, z: fwd.z * 1.6 }, T2, true);
      }
    }
    snd(A.son, 0.5, 0.16, A.doux ? 0.2 : 0.55);
    ton(190, 45, 0.1, A.doux ? 0.08 : 0.3);
    if (!me.ammo) reload();
  }
  function reload() {
    if (me.rel || me.ammo >= G.arme.mag || me.dead || me.down) return;
    if (!G.armesJ.reste()) {
      if (!me.ammo && !(me.videT > G.clock)) {
        me.videT = G.clock + 1.2;
        say(G.arme.mun ? `Plus de ${G.arme.mun === 'VIS' ? 'vis' : 'carreaux'}` : 'Plus de balles', 1.4);
        snd(1800, 3, 0.05, 0.3);
      }
      return;
    }
    me.rel = G.arme.rel;
    me.enraye = false;
    me.relK = G.corpsJ.bras() < 2 ? 0.45 : 1;
    ton(300, 200, 0.05, 0.12);
  }
  function punch() {
    if (me.dead || me.down || me.geste || me.port || !G.corpsJ.bras() || G.car.on || tab.open || (me.pt > 0 && me.punch < 0.2)) return;
    me.side = me.punch < 0.75 ? (me.side + 1) % 3 : 0;
    me.punch = 0;
    me.pt = 0.36;
    me.hitOn = false;
    if (me.rel) me.rel = 0;
    snd(700, 1, 0.12, 0.25, 'bandpass', 1500);
    cam.getWorldDirection(fwd);
    const h = target(cam.position, fwd, 4.2, 0.35);
    if (h && h.t > 1.2) {
      me.v.x += fwd.x * 5;
      me.v.z += fwd.z * 5;
    }
  }
  function strike() {
    me.hitOn = true;
    const A = G.arme.mel && armed() ? G.arme : null;
    G.noise(A ? 5 + A.br : 12);
    cam.getWorldDirection(fwd);
    const last = me.side === 2,
      h = target(cam.position, fwd, A ? A.long : G.a('LANCE') ? 3.6 : 2.7, 0.35);
    if (h) {
      T2.copy(fwd).multiplyScalar(h.t).add(cam.position);
      hurtBot(h.r, A ? A.d * (last ? 4.2 : 2.6) : (last ? 60 : 34) * G.atelierJ.poing(), fwd, last ? 13 : 5, T2.clone());
      stop = last ? 0.1 : 0.055;
      me.shake = last ? 0.6 : 0.3;
      snd(420, 0.8, 0.2, 0.9);
      ton(110, 40, 0.16, 0.5, 'triangle');
      return;
    }
    const w = castMe(cam.position, fwd, 2.4);
    if (w) {
      T2.copy(fwd).multiplyScalar(w.timeOfImpact).add(cam.position);
      puff(T2.clone(), 9, '#e8b070', 3, 0.08);
      me.shake = 0.22;
      snd(300, 0.8, 0.14, 0.6);
      const c = byCol.get(w.collider.handle);
      if (c) {
        const k = last ? 9 : 5;
        c.b.applyImpulseAtPoint({ x: fwd.x * k, y: k * 0.45, z: fwd.z * k }, T2, true);
        stop = 0.04;
      }
    }
  }
  const hurt = (n, ou) => G.corpsJ.blesse(n, ou);
  let stop = 0;
}
