// Vie à bord : cabine, pannes, batterie, feu, radio
import { objet } from './objets.js';
import * as THREE from 'three/webgpu';
import { ground } from './world.js';
import { POSTS, SEATS, SPOT } from './robot.js';
import { clamp, rnd, V3, partage } from './base.js';

export function bord(G) {
  const { scene, cam, gb, me, buggy, moto, mech, tab, env, say, snd, ton, fwd, T1, buzz, weigh, sit, order } = G;
  partage(G, {
    get cabLook() {
      return cabLook;
    },
    get fuelLook() {
      return fuelLook;
    },
    get cabUse() {
      return cabUse;
    },
    get panne() {
      return panne;
    },
    get fixed() {
      return fixed;
    },
    get come() {
      return come;
    },
    get barils() {
      return barils;
    },
    get feux() {
      return feux;
    },
  });
  const count = (L, n) => L.filter(o => o.n === n).length,
    take1 = n => {
      for (const L of [me.items, mech.items]) {
        const i = L.findIndex(o => o.n === n);
        if (i >= 0) {
          L.splice(i, 1);
          weigh();
          return true;
        }
      }
      return false;
    };
  function cabLook() {
    if (mech.me) return null;
    let best = null,
      bs = 0.16;
    const see = (v, r, L, u) => {
        mech.w(v.x, v.y, v.z, T1).sub(cam.position);
        const l = T1.length();
        if (l > L) return;
        const a = Math.acos(clamp(T1.dot(fwd) / l, -1, 1)) - Math.atan(r / l);
        if (a < bs) {
          bs = a;
          best = u;
        }
      },
      F = mech.fault;
    if (F)
      see(
        SPOT[F.id],
        0.3,
        F.id === 'ecran' ? 2.6 : 1.8,
        F.id === 'feu' && !me.ext
          ? { id: 'msg', s: 'Prends l’extincteur' }
          : { id: 'panne', hold: 1, s: { feu: 'Éteindre', fuite: 'Serrer le tuyau', ecran: 'Réparer l’écran' }[F.id] },
      );
    if (best) return best;
    const C = mech.cp;
    if (!mech.coAt || Math.hypot(C.x - mech.loc.x, C.z - mech.loc.z) < 1.5)
      see({ x: C.x, y: C.y - 0.1, z: C.z }, 0.2, 1.7, { id: 'ordre', s: 'Copilote : ' + G.next(mech.co).toLowerCase() });
    for (const p of POSTS)
      if (p !== mech.co || !mech.coAt)
        see(
          { x: SEATS[p].x + (p === 'RADAR' ? -0.5 : p === 'MÉCANO' ? 0.5 : 0), y: p === 'RADAR' || p === 'MÉCANO' ? 0.1 : -0.25, z: SEATS[p].z },
          0.28,
          2,
          {
            id: 'poste',
            p,
            s: { PILOTE: 'Piloter', CANON: 'Prendre le canon', PINCE: 'Prendre la pince', RADAR: 'Prendre le radar', MÉCANO: 'Poste mécano' }[p],
          },
        );
    see(SPOT.scan, 0.2, 1.7, me.scan ? { id: 'scan-', s: 'Raccrocher le scanner' } : { id: 'scan+', s: 'Prendre le scanner' });
    see(SPOT.radio, 0.24, 1.7, { id: 'radio', s: 'Radio' });
    if (F?.id === 'feu' || me.ext)
      see(SPOT.ext, 0.25, 1.8, me.ext ? { id: 'ext-', s: 'Reposer l’extincteur' } : { id: 'ext+', s: 'Prendre l’extincteur' });
    if (F?.id !== 'feu') {
      const c = count(me.items, 'CELLULE') + count(mech.items, 'CELLULE');
      see(
        SPOT.feu,
        0.3,
        1.7,
        c && mech.bat < 0.97 ? { id: 'cell', s: `Mettre une cellule (${c})` } : { id: 'msg', s: `Batterie ${Math.round(mech.bat * 100)} %` },
      );
    }
    see(SPOT.porte, 0.32, 1.7, { id: 'sortir', s: 'Sortir' });
    return best;
  }
  function fuelLook() {
    if (G.car.on || me.hook) return null;
    const n = G.car === mech ? 'CELLULE' : 'ESSENCE',
      q = G.car === mech ? mech.bat : G.car.fuel;
    if (q > (G.car === mech ? 0.6 : 0.72) || !count(me.items, n)) return null;
    T1.copy(G.car.root.position);
    if (G.car === mech) T1.y -= 0.7;
    T1.sub(cam.position);
    const l = T1.length();
    return l < (G.car === mech ? 6 : 3.6) && Math.acos(clamp(T1.dot(fwd) / l, -1, 1)) < Math.atan((G.car === mech ? 1.9 : 1) / l)
      ? {
          id: G.car === mech ? 'cell' : 'plein',
          s: G.car === mech ? `Recharger (${Math.round(q * 100)} %)` : `Faire le plein (${Math.round(q * 100)} %)`,
        }
      : null;
  }
  function cabUse(id, u) {
    if (id === 'poste') {
      sit(u.p);
      return true;
    }
    if (id === 'ordre') {
      order(G.next(mech.co));
      return true;
    }
    if (id === 'sortir') {
      me.out = 1;
      return true;
    }
    if (id === 'msg' || id === 'panne') return true;
    if (id === 'scan+') {
      me.scan = me.scan2 = true;
      say('Scanner en main', 1.6);
      snd(700, 1, 0.1, 0.3);
      return true;
    }
    if (id === 'scan-') {
      me.scan = me.scan2 = false;
      snd(400, 1, 0.1, 0.3);
      return true;
    }
    if (id === 'ext+' || id === 'ext-') {
      me.ext = id === 'ext+';
      snd(500, 1, 0.1, 0.3);
      return true;
    }
    if (id === 'radio') {
      tab.page = 2;
      if (!tab.open) G.tablet();
      return true;
    }
    if (id === 'cell') {
      if (take1('CELLULE')) {
        mech.bat = Math.min(1, mech.bat + 0.25);
        say(`Batterie ${Math.round(mech.bat * 100)} %`, 1.6);
        ton(200, 900, 0.3, 0.14);
      }
      return true;
    }
    if (id === 'plein') {
      const i = me.items.findIndex(o => o.n === 'ESSENCE');
      if (i >= 0) {
        const [o] = me.items.splice(i, 1);
        weigh();
        G.car.fuel = Math.min(1, G.car.fuel + 0.35 * Math.min(1, o.kg / 8));
        say(`Réservoir ${Math.round(G.car.fuel * 100)} %`, 1.6);
        snd(500, 2, 0.7, 0.35, 'bandpass', 300);
      }
      return true;
    }
    if (id === 'baril') {
      if (me.kg + 8 > 70) {
        say('Trop lourd', 1.4);
        return true;
      }
      u.b.n--;
      me.items.push(objet('ESSENCE'));
      weigh();
      say('Bidon rempli : 8 kg', 1.6);
      snd(500, 2, 0.6, 0.35, 'bandpass', 300);
      return true;
    }
    if (id === 'parler') {
      G.appel = {
        who: 'VOYAGEUR',
        st: 2,
        t: 20,
        ami: 1,
        txt: G.ami.need === 'ESSENCE' ? 'Il me faut un bidon d’essence. Je paie 8 pièces.' : 'Il me faut un bloc de métal. Je paie 8 pièces.',
        ch: ['DONNER', 'PLUS TARD'],
      };
      G.blah();
      return true;
    }
    return false;
  }
  // Pannes : une à la fois. Le copilote mécano se lève pour réparer
  function panne(id) {
    if (mech.fault || mech.dead) return;
    id ||= ['feu', 'fuite', 'ecran'][(Math.random() * 3) | 0];
    mech.fault = { id, p: 0 };
    ton(880, 600, 0.14, 0.16);
    setTimeout(() => ton(880, 600, 0.14, 0.16), 220);
    buzz([60, 60, 60]);
    say('Panne : ' + { feu: 'feu dans la cabine', fuite: 'fuite de courant', ecran: 'écran grillé' }[id], 2.6);
  }
  function fixed(by) {
    mech.fault = null;
    mech.coGo = null;
    mech.faultT = rnd(130, 220);
    me.ext = false;
    ton(500, 900, 0.12, 0.14);
    say(by + ' : panne réparée', 1.8);
  }
  const come = dt => {
    const x = me.p.x - mech.pos.x,
      z = me.p.z - mech.pos.z,
      d = Math.hypot(x, z);
    if (d < 8 || mech.dark || mech.dead) {
      mech.recall = false;
      mech.auto = null;
      if (d < 8) say('Copilote : je suis là', 1.8);
      mech.park(dt);
      return;
    }
    const c = G.cap((mech.auto ||= {}), me.p, dt);
    mech.walk(0, c.recul ? 0.7 : -1, c.a, dt);
  };
  mech.faultT = 100;
  for (const c of [buggy, moto]) c.fuel = c === buggy ? 0.8 : 0.85;
  // Barils d'essence, feux, voyageur
  const bg = new THREE.CylinderGeometry(0.3, 0.3, 0.92, 9),
    bm1 = new THREE.MeshLambertNodeMaterial({ color: '#7a3a1c' }),
    bm2 = new THREE.MeshLambertNodeMaterial({ color: '#c98a3c' }),
    barils = [
      [7.5, 50, 4],
      [-30, 8, 4],
      [40, -22, 4],
      [-90, 70, 3],
      [120, 40, 3],
      [70, -130, 3],
      [-110, -90, 3],
      [18, -165, 4],
    ].map(([x, z, n]) => {
      const p = V3(x, ground(x, z), z);
      for (let i = 0; i < 2; i++) {
        const o = new THREE.Mesh(bg, bm1),
          a = new THREE.Mesh(bg, bm2);
        o.position.set(x + i * 0.68, ground(x + i * 0.68, z + i * 0.2) + 0.44, z + i * 0.2);
        a.position.copy(o.position);
        a.scale.set(1.03, 0.12, 1.03);
        o.castShadow = true;
        scene.add(o, a);
      }
      return { p, n };
    });
  const feux = Array.from({ length: 3 }, () => {
    const g = new THREE.Group();
    g.visible = false;
    scene.add(g);
    for (let i = 0; i < 4; i++) {
      const o = gb(g, bm1, 0.1, 0.1, 0.7, 0, 0.07, 0);
      o.rotation.y = i * 0.8;
    }
    const f = Array.from({ length: 7 }, (_, i) =>
      gb(g, new THREE.MeshBasicNodeMaterial({ color: i % 3 ? '#ff7a24' : '#ffd890' }), 0.1, 0.1, 0.1, 0, 0, 0),
    );
    return { g, f, t: 0, p: g.position };
  });
  // Deux bois secs, sinon un câble, sinon un peu d'essence
  const combustible = () => ({ BOIS_SEC: 2, CABLE: 1, ESSENCE: 1 });
  const brule = () => Object.entries(combustible()).find(([n, k]) => G.atelierJ.compte(n) >= k);
  tab.canFire = () => !G.car.on && !!brule();
  tab.onFire = () => {
    const q = brule();
    if (!q) return;
    for (let i = 0; i < q[1]; i++) G.atelierJ.prend(q[0]);
    weigh();
    const f = feux.find(f => f.t <= 0) || feux[0],
      x = me.p.x - Math.sin(me.yaw) * 1.7,
      z = me.p.z - Math.cos(me.yaw) * 1.7;
    f.t = 180;
    f.p.set(x, env.floor(x, me.p.y, z), z);
    f.g.visible = true;
    G.tablet();
    snd(900, 0.7, 0.5, 0.4);
    say('Feu allumé : 3 minutes', 1.8);
  };
}
