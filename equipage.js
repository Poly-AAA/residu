// Robot pilotable : canon, pince, dégâts par pièce
import * as THREE from 'three/webgpu';
import RAPIER from 'rapier';
import { ground, boxGeo } from './world.js';
import { PARTS, HOLD, POSTS, FACE } from './robot.js';
import { ORES } from './forage.js';
import { metal, objet } from './objets.js';
import { clamp, rnd, V3, U, partage } from './base.js';

export function equipage(G) {
  const {
    phys,
    scene,
    cam,
    climat,
    NC,
    D,
    M,
    Q,
    S,
    byCol,
    bloc,
    Z,
    puff,
    capsule,
    me,
    inp,
    bots,
    mech,
    tab,
    tracks,
    msg,
    say,
    snd,
    ton,
    fwd,
    T1,
    T2,
    T3,
    castMe,
    hurtBot,
    target,
    hurt,
    leave,
    buzz,
    glide,
    weigh,
    noise,
    fore,
  } = G;
  partage(G, {
    get shells() {
      return shells;
    },
    get inMech() {
      return inMech;
    },
    get holds() {
      return holds;
    },
    get sit() {
      return sit;
    },
    get stand() {
      return stand;
    },
    get order() {
      return order;
    },
    get canon() {
      return canon;
    },
    get mechGrab() {
      return mechGrab;
    },
    get pince() {
      return pince;
    },
    get mechHit() {
      return mechHit;
    },
    get patch() {
      return patch;
    },
    get job() {
      return job;
    },
    get autoWalk() {
      return autoWalk;
    },
    get mechTick() {
      return mechTick;
    },
  });
  const shells = Array.from({ length: 6 }, () => ({ on: 0, p: V3(), v: V3() })),
    shm = new THREE.InstancedMesh(boxGeo, new THREE.MeshBasicNodeMaterial({ color: '#ffd890' }), 6);
  shm.frustumCulled = false;
  scene.add(shm);
  const inMech = () => mech.on && !me.dead && G.live && !tab.open && mech.wake >= 1;
  // Seul au manche, le pilote a aussi le canon et la pince, sauf si le copilote les tient
  const holds = p => mech.on && (mech.me === p || (mech.me === 'PILOTE' && (p === 'CANON' || p === 'PINCE') && mech.co !== p)),
    POSTX = { PILOTE: [0, -0.05], CANON: [0, -0.05], PINCE: [0, -0.05], RADAR: [1.57, 0], MÉCANO: [-1.57, 0] };
  function sit(p) {
    if (mech.co === p) order(POSTS.find(q => q !== p && q !== 'PILOTE' && q !== 'CANON'));
    mech.me = p;
    me.hy = FACE[p];
    me.pitch = -0.05;
    glide();
    mech.auto = null;
    snd(500, 1, 0.12, 0.3);
    mech.scT = 0;
    say('Poste : ' + p, 1.6);
  }
  function stand() {
    mech.stand();
    glide();
    inp.fire = false;
    snd(420, 1, 0.12, 0.25);
    say('Debout', 1);
  }
  function order(p) {
    if (p === mech.me) p = POSTS[(POSTS.indexOf(p) + 1) % 5];
    mech.co = p;
    mech.coGo = null;
    mech.auto = null;
    mech.fixT = 1;
    mech.scT = 0;
    ton(700, 900, 0.06, 0.1);
    say(
      'Copilote : ' +
        {
          PILOTE: tab.target && tab.target.n !== 'ROBOT' ? 'je vais vers ' + tab.target.n : 'donne une destination sur la tablette',
          CANON: 'je prends le canon',
          PINCE: 'je ramasse',
          RADAR: 'je surveille',
          MÉCANO: 'je répare',
        }[p],
      2.6,
    );
  }
  function canon(at) {
    if (!at && !holds('CANON')) return;
    if (!inMech() || mech.cool > 0 || mech.load) return;
    if (mech.hp.canon <= 0) {
      if (msg.t <= 0) say('Canon arraché', 1.4);
      mech.cool = 0.6;
      return;
    }
    const s = shells.find(s => !s.on);
    if (!s) return;
    mech.cool = 0.62;
    mech.rec = 1;
    mech.shells--;
    mech.bat = Math.max(0, mech.bat - 0.006);
    me.calm = false;
    me.idle = 0;
    noise(95);
    mech.muzzle(s.p);
    if (at) T2.copy(at).sub(s.p);
    else {
      cam.getWorldDirection(fwd);
      const w = castMe(cam.position, fwd, 160),
        h = target(cam.position, fwd, w ? w.timeOfImpact : 160, 0.4),
        t = Math.max(6, h ? h.t : w ? w.timeOfImpact : 160);
      T2.copy(fwd).multiplyScalar(t).add(cam.position).sub(s.p);
    }
    const tt = T2.length() / 72;
    s.v.copy(T2).divideScalar(tt);
    s.v.y += 3 * tt;
    s.on = 3;
    puff(s.p.clone(), 14, '#ffd890', 4, 0.12, 1);
    puff(s.p.clone(), 8, '#4a2a18', 3, 0.2, 0);
    U.flash.value = 1.4;
    me.shake = Math.max(me.shake, 0.6);
    G.cs.dip = Math.max(G.cs.dip, 0.05);
    if (!at) me.kick += 0.02;
    buzz(35);
    snd(700, 0.5, 0.4, 0.95);
    ton(110, 28, 0.3, 0.5, 'triangle');
    if (mech.shells <= 0) {
      mech.load = 2.6;
      snd(500, 2, 0.5, 0.2, 'bandpass');
    }
  }
  function boom(p) {
    const R = 4.2;
    puff(p.clone(), 34, '#ffb43c', 9, 0.16);
    puff(p.clone(), 20, '#3a2013', 5, 0.4, 1, 1.6);
    puff(p.clone(), 14, '#e8a860', 7, 0.2, 12, 1.6);
    const q = clamp(1.4 - p.distanceTo(me.p) / 80, 0.1, 1);
    snd(420, 0.5, 0.9, q);
    ton(90, 24, 0.6, 0.5 * q, 'triangle');
    me.shake = Math.max(me.shake, q * 0.5);
    noise(70, p.x, p.z);
    for (const o of bots)
      if (!o.dead) {
        const c = o.center,
          d = c.distanceTo(p);
        if (d < R) {
          T1.copy(c).sub(p).setY(0).normalize();
          hurtBot(o, 115 * (1 - (d / R) * 0.7), T1.clone(), 12 * (1 - d / R), c.clone());
        }
      }
    for (const o of D)
      if (o) {
        const t = o.b.translation();
        T1.set(t.x, t.y, t.z).sub(p);
        const d = T1.length();
        if (d < R * 1.3) {
          const m = o.b.mass(),
            k = (m * 9 * (1 - d / R / 1.3)) / Math.max(0.5, d);
          o.b.applyImpulse({ x: T1.x * k, y: Math.abs(T1.y) * k + m * 3, z: T1.z * k }, true);
        }
      }
  }
  // Ce que la pince peut attraper : le bloc le plus au centre, à portée
  function mechGrab() {
    let b = null,
      m = 0.24;
    for (let i = NC; i < D.length; i++) {
      const o = D[i];
      if (!o?.res) continue;
      const t = o.b.translation();
      T1.set(t.x, t.y, t.z).sub(cam.position);
      const l = T1.length();
      if (l > 11) continue;
      const a = Math.acos(clamp(T1.dot(fwd) / l, -1, 1));
      if (a < m) {
        m = a;
        b = o;
      }
    }
    return b;
  }
  function pince(at) {
    if (!at && !holds('PINCE')) return;
    if (!inMech() || mech.grip) return;
    if (mech.hp.pince <= 0) {
      if (msg.t <= 0) say('Pince arrachée', 1.4);
      return;
    }
    mech.gripA = at || null;
    mech.gripT = at ? at.o || null : mechGrab();
    mech.grip = 0.62;
    mech.did = false;
    mech.bat = Math.max(0, mech.bat - 0.002);
    snd(240, 1.2, 0.3, 0.5, 'bandpass');
    ton(80, 130, 0.25, 0.1, 'sawtooth');
  }
  function smash() {
    const o = mech.gripT;
    if (o) {
      if (!D.includes(o)) return;
      if (mech.kg + o.res.kg > HOLD) {
        say('Soute pleine : 300 kg', 1.6);
        return;
      }
      mech.items.push(o.res);
      phys.removeRigidBody(o.b);
      D[o.k] = null;
      weigh();
      snd(1300, 1, 0.12, 0.4, 'bandpass');
      ton(300, 380, 0.07, 0.14);
      return;
    }
    noise(40);
    const at = mech.gripA,
      src = at ? mech.root.position : cam.position;
    if (at) fwd.copy(at.p).sub(src).normalize();
    else cam.getWorldDirection(fwd);
    // Un coup de pince sur un gisement casse la roche
    if (G.veins)
      for (const v of G.veins.list)
        if (v.left > 0) {
          T1.copy(v.p).sub(src);
          const l = T1.length();
          if (l < 10.5 && Math.acos(clamp(T1.dot(fwd) / l, -1, 1)) < 0.3) {
            fore(v, ORES[v.n].t * 0.55);
            v.known = 2;
            me.shake = Math.max(me.shake, 0.4);
            snd(240, 0.7, 0.25, 0.8);
            puff(v.p.clone(), 14, '#e8b070', 4, 0.14);
            return;
          }
        }
    const h = target(src, fwd, 9, 0.9);
    if (h) {
      T2.copy(fwd).multiplyScalar(h.t).add(src);
      hurtBot(h.r, 130, fwd.clone(), 16, T2.clone());
      G.stop = 0.09;
      me.shake = 0.6;
      snd(300, 0.7, 0.35, 1);
      ton(80, 30, 0.25, 0.6, 'triangle');
      return;
    }
    const w = castMe(src, fwd, 8);
    if (w) {
      T2.copy(fwd).multiplyScalar(w.timeOfImpact).add(src);
      puff(T2.clone(), 16, '#e8b070', 4, 0.14);
      me.shake = 0.45;
      snd(240, 0.7, 0.25, 0.8);
      const c = byCol.get(w.collider.handle);
      if (c) c.b.applyImpulseAtPoint({ x: fwd.x * 40, y: 14, z: fwd.z * 40 }, T2, true);
    }
  }
  function mechHit(p, n) {
    if (!mech.fault && Math.random() < 0.06) G.panne();
    const k = mech.hitAt(p) || 'corps',
      out = mech.damage(k, n);
    puff(p.clone(), 6, '#ffcf70', 4, 0.06);
    me.shake = Math.max(me.shake, 0.22);
    me.safe = 5;
    snd(1900, 3, 0.12, 0.4, 'bandpass');
    if (!out) return;
    me.shake = 0.8;
    buzz(80);
    U.choc.value = 1;
    snd(500, 0.6, 0.6, 0.9);
    ton(200, 30, 0.6, 0.4, 'sawtooth');
    puff(p.clone(), 26, '#ffb43c', 6, 0.12);
    puff(p.clone(), 14, '#3a2013', 4, 0.3, 2);
    if (out === 'corps') {
      glide();
      leave(true);
      say('Robot HS : répare-le avec du métal', 3.4);
      me.shake = 1;
      puff(mech.root.position.clone(), 40, '#3a2013', 5, 0.4, 1, 1.8);
      hurt(20, 'choc');
    } else {
      say({ canon: 'Canon arraché', pince: 'Pince arrachée' }[out] || 'Patte cassée : il boite', 2.6);
      if (out === 'canon' || out === 'pince') bloc(p.clone(), V3(rnd(-3, 3), 4, rnd(-3, 3)), objet('ACIER'));
    }
  }
  // Réparer depuis la soute : un bloc de métal, la pièce la plus abîmée
  function patch() {
    const w = mech.worst(),
      i = mech.items.findIndex(o => metal(o));
    if (!w) return 'rien';
    if (i < 0) return 'métal';
    const [o] = mech.items.splice(i, 1);
    mech.hp[w] = Math.min(PARTS[w][1], mech.hp[w] + 40 + o.kg * 8);
    weigh();
    snd(1600, 3, 0.3, 0.4, 'bandpass');
    ton(300, 700, 0.12, 0.12);
    return `${PARTS[w][0]} ${Math.round((mech.hp[w] / PARTS[w][1]) * 100)} %`;
  }
  function ping() {
    if (!G.veins || mech.ping > 6) return;
    mech.ping = 9;
    const n = G.veins.scan(me.p, 100, 260);
    mech.bat = Math.max(0, mech.bat - 0.015);
    ton(300, 1400, 0.8, 0.1, 'sine');
    noise(28);
    if (n) say(n + (n > 1 ? ' gisements trouvés' : ' gisement trouvé'), 2);
  }
  // Le bouton d'action dépend du poste
  function job() {
    if (!inMech()) return;
    if (mech.me === 'RADAR') {
      if (mech.ping > 6) say('Radar en charge', 1);
      ping();
    }
    if (mech.me === 'MÉCANO') {
      const q = patch();
      say(q === 'rien' ? 'Tout est en état' : q === 'métal' ? 'Pas de métal en soute' : q, 1.6);
    }
  }
  // Copilote : il tient un poste et agit seul
  function copilot(dt) {
    const c = mech.co;
    if (!mech.coAt) return;
    if (c === 'RADAR' && (mech.pt = (mech.pt || 0) - dt) < 0) {
      mech.pt = 9;
      ping();
    }
    if (c === 'MÉCANO' && (mech.fixT = (mech.fixT || 0) - dt) < 0) {
      mech.fixT = 3.5;
      const q = patch();
      if (q !== 'rien' && q !== 'métal') say('Copilote : ' + q.toLowerCase(), 1.4);
      else if (q === 'métal' && !mech.told) {
        mech.told = true;
        say('Copilote : il me faut du métal', 2.4);
      }
      if (q !== 'métal') mech.told = false;
    }
    if (c === 'CANON') {
      mech.seeT = (mech.seeT || 0) - dt;
      if (mech.seeT < 0) {
        mech.seeT = 0.3;
        mech.foe = null;
        let m = 48;
        for (const o of bots)
          if (!o.dead) {
            const [a, , d] = mech.bear(o.center);
            if (d < m && d > 6 && Math.abs(a) < 1.6) {
              T1.copy(mech.root.position);
              T1.y += 0.6;
              T2.copy(o.center).sub(T1);
              const l = T2.length();
              const w = phys.castRay(new RAPIER.Ray(T1, T2.divideScalar(l)), l - 1, true, undefined, undefined, capsule, mech.body);
              if (!w) {
                m = d;
                mech.foe = o;
              }
            }
          }
      }
      const o = mech.foe;
      if (o && !o.dead) {
        const [a, p] = mech.bear(o.center);
        mech.aim(a, p, dt);
        if (Math.abs(mech.aimY - clamp(a, -1.7, 0.95)) < 0.08 && mech.cool < -0.5)
          canon(
            T3.copy(o.center)
              .addScaledVector(o.vel || ID0, 0.3)
              .clone(),
          );
      } else mech.aim(0, -0.05, dt);
    }
    if (c === 'PINCE' && !mech.grip) {
      let b = null,
        m = 8;
      if (mech.kg < HOLD - 14)
        for (let i = NC; i < D.length; i++) {
          const o = D[i];
          if (!o?.res) continue;
          const t = o.b.translation();
          T1.set(t.x, t.y, t.z);
          const d = Math.hypot(t.x - mech.pos.x, t.z - mech.pos.z);
          if (d < m && Math.abs(mech.bear(T1)[0]) < 1.9) {
            m = d;
            b = { p: T1.clone(), o };
          }
        }
      if (!b) for (const o of bots) if (!o.dead && o.center.distanceTo(mech.root.position) < 6) b = { p: o.center.clone() };
      if (!b && G.veins && mech.kg < HOLD - 14)
        for (const v of G.veins.list)
          if (v.left > 0 && v.n !== 'EAU' && Math.hypot(v.p.x - mech.pos.x, v.p.z - mech.pos.z) < 6 && Math.abs(mech.bear(v.p)[0]) < 1.9)
            b = { p: v.p.clone() };
      mech.gT = (mech.gT || 0) - dt;
      if (b) {
        const [a, p] = mech.bear(b.p);
        mech.aimC(a, p, dt);
        if (mech.gT < 0) {
          mech.gT = 0.8;
          pince(b);
        }
      } else mech.aimC(0, -0.1, dt);
    }
  }
  // Copilote au manche : il marche vers le repère de la tablette, et contourne s'il bute
  function autoWalk(dt) {
    const t = tab.target;
    if (!t || t.n === 'ROBOT') return null;
    const p = t.p(),
      x = p.x - mech.pos.x,
      z = p.z - mech.pos.z,
      d = Math.hypot(x, z),
      stop = t.v ? 5 : 8,
      A = (mech.auto ||= { n: t });
    if (A.n !== t) {
      mech.auto = null;
      return null;
    }
    if (d < stop || A.bout) {
      A.bout = false;
      if (!A.ok) {
        A.ok = true;
        say('Copilote : arrivé, ' + t.n, 2.2);
      }
      return null;
    }
    if (d > stop + 5) A.ok = false;
    if (A.ok) return null;
    return G.cap(A, p, dt);
  }
  const ID0 = V3();
  function mechTick(dt) {
    mech.ping = Math.max(0, mech.ping - dt);
    if (inMech()) copilot(dt);
    G.vie(dt);
    if (mech.grip && mech.gripA) mech.aimC(...mech.bear(mech.gripA.p).slice(0, 2), dt);
    if (mech.grip && !mech.did && mech.grip < 0.34) {
      mech.did = true;
      smash();
    }
    if (mech.reloaded) {
      mech.reloaded = false;
      if (mech.on) ton(420, 520, 0.06, 0.14);
    }
    if (mech.stepped) {
      const f = mech.stepped.foot,
        q = clamp(1.2 - f.distanceTo(me.p) / 50, 0.1, 1);
      snd(170, 0.7, 0.3, 0.85 * q);
      ton(62, 30, 0.2, 0.35 * q, 'triangle');
      puff(f.clone().setY(f.y + 0.1), 9, '#e8a860', 3, 0.14, 8, 0.8);
      if (f.y < ground(f.x, f.z) + 0.1) tracks.add(G.clock, f.x, f.z, mech.yaw, 0.95, 0.95);
      if (mech.on) {
        noise(55);
        G.cs.dip = Math.max(G.cs.dip, 0.045);
        me.shake = Math.max(me.shake, 0.14);
        tracks.mark(G.clock, f.x, f.z);
      }
      for (const o of bots)
        if (!o.dead && o.human && Math.hypot(o.pos.x - f.x, o.pos.z - f.z) < 1.1 && mech.on && (!o.civil || mech.me === 'PILOTE'))
          hurtBot(o, 200, V3(0, 0, 1), 4, o.center.clone());
    }
    for (const o of bots)
      if (!o.dead) {
        const x = o.pos.x - mech.pos.x,
          z = o.pos.z - mech.pos.z,
          d = Math.hypot(x, z),
          R = o.human ? 1.9 : 2.9;
        if (d < R && d > 0.01 && Math.abs(o.pos.y - mech.pos.y) < 3) {
          o.pos.x += (x / d) * (R - d);
          o.pos.z += (z / d) * (R - d);
        }
      }
    for (let i = 0; i < shells.length; i++) {
      const s = shells[i];
      if (s.on > 0) {
        s.on -= dt;
        const v = s.v.length(),
          d = v * dt;
        T1.copy(s.v).divideScalar(v);
        const w = castMe(s.p, T1, d),
          h = target(s.p, T1, d + 0.3, 0.3),
          t = Math.min(w ? w.timeOfImpact : 1e9, h ? h.t : 1e9);
        if (t <= d + 0.3 && t < 1e8) {
          s.on = 0;
          s.p.addScaledVector(T1, Math.max(0, t - 0.1));
          boom(s.p.clone());
        } else {
          s.p.addScaledVector(s.v, dt);
          s.v.y -= 6 * dt;
          if (s.on <= 0) boom(s.p.clone());
        }
        Q.setFromUnitVectors(Z, T1);
        S.set(0.16, 0.16, 0.9);
      }
      if (s.on <= 0) {
        s.on = 0;
        S.set(0, 0, 0);
      }
      shm.setMatrixAt(i, M.compose(s.p, Q, S));
    }
    shm.instanceMatrix.needsUpdate = true;
    if (mech.on && (mech.scT -= dt) < 0) {
      mech.scT = 0.1;
      mech.draw(
        bots.filter(o => !o.dead).map(o => o.pos),
        G.veins ? G.veins.list.filter(v => v.known > 1 && v.left > 0).map(v => ({ x: v.p.x, z: v.p.z, n: v.n })) : [],
        mech.pos,
        me.water,
        G.clock,
        climat.air,
      );
    }
  }
}
