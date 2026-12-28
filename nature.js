// Ce qui pousse et ce qui traîne : bois sec, plantes, os. Et les pièges posés
import * as THREE from 'three/webgpu';
import { ground, SPAWN } from './world.js';
import { nom, objet } from './objets.js';
import { fusion, forme, matiere, maille } from './formes.js';
import { rnd, V3, partage } from './base.js';

const BOIS = [
    [0, 0.35, 0, 0.08, 0.8, 0.08, 6, 0, 10, '#6b5338'],
    [0.18, 0.62, 0.04, 0.05, 0.5, 0.05, 0, 0, -44, '#5a4530'],
    [-0.12, 0.72, -0.08, 0.05, 0.46, 0.05, 28, 0, 34, '#6b5338'],
    [0.04, 0.8, 0.16, 0.04, 0.42, 0.04, 46, 0, 0, '#5a4530'],
    [0.24, 0.12, 0.1, 0.06, 0.06, 0.5, 0, 50, 0, '#7a6648'],
  ],
  PLANTE = [
    [0, 0.32, 0, 0.2, 0.7, 0.2, 0, 0, 0, '#6a6440'],
    [0.2, 0.36, 0, 0.24, 0.1, 0.1, 0, 0, 0, '#5a5638'],
    [0.29, 0.55, 0, 0.11, 0.36, 0.11, 0, 0, 0, '#6a6440'],
    [-0.17, 0.26, 0.02, 0.2, 0.09, 0.09, 0, 0, 0, '#5a5638'],
    [-0.24, 0.4, 0.02, 0.1, 0.28, 0.1, 0, 0, 0, '#6a6440'],
    [0, 0.7, 0, 0.09, 0.07, 0.09, 0, 0, 0, '#8a5a3c'],
  ],
  OS = [
    [0, 0.06, 0, 0.08, 0.08, 0.6, 0, 30, 0, '#a39680'],
    [0.1, 0.12, 0.05, 0.07, 0.07, 0.5, 0, -50, 8, '#8a7e68'],
    [-0.12, 0.14, -0.05, 0.26, 0.22, 0.3, 0, 20, 0, '#a39680'],
    [-0.16, 0.12, -0.2, 0.16, 0.12, 0.12, 0, 20, 0, '#8a7e68'],
  ],
  SORTES = { BOIS_SEC: [BOIS, 26, 'Ramasser du bois'], PLANTE: [PLANTE, 22, 'Couper la plante'], OS: [OS, 10, 'Prendre les os'] };

export function nature(G) {
  const { scene, env, world, me, bots, say, snd, ton, mech, puff } = G;
  let graine = 91;
  const r = () => (graine = (graine * 16807) % 2147483647) / 2147483647,
    spots = [];
  // Sur du sable à peu près plat, jamais sous un rocher. Les premiers sont près du départ
  for (const [n, [, nb]] of Object.entries(SORTES))
    for (let i = 0; i < nb; i++)
      for (let k = 0; k < 60; k++) {
        const pres = i < 4,
          a = r() * 6.283,
          d = pres ? 9 + r() * 26 : 30 + r() * 230,
          x = (pres ? SPAWN.x : 0) + Math.cos(a) * d,
          z = (pres ? SPAWN.z : 0) + Math.sin(a) * d,
          y = ground(x, z);
        if (Math.hypot(x, z) > 280 || Math.hypot(x - world.cityPos.x, z - world.cityPos.z) < 16) continue;
        if (Math.abs(ground(x + 1, z) - y) + Math.abs(ground(x, z + 1) - y) > 0.8) continue;
        if (env.floor(x, y + 6, z) > y + 0.05 || env.floor(x + 1, y + 6, z) > ground(x + 1, z) + 0.05) continue;
        if (spots.some(s => Math.hypot(s.p.x - x, s.p.z - z) < 5)) continue;
        if (Math.hypot(x - mech.pos.x, z - mech.pos.z) < 5 || Math.hypot(x - 3, z - 39) < 4) continue;
        spots.push({ n, p: V3(x, y, z), a: r() * 6.283, s: 0.8 + r() * 0.5, t: 0 });
        break;
      }
  const im = {},
    M = new THREE.Matrix4(),
    Q = new THREE.Quaternion(),
    S = V3(),
    UP = V3(0, 1, 0);
  for (const n in SORTES) {
    const L = spots.filter(s => s.n === n),
      m = new THREE.InstancedMesh(fusion(SORTES[n][0], 1.7), matiere, L.length);
    L.forEach((s, i) => (s.i = i));
    m.castShadow = m.receiveShadow = true;
    m.frustumCulled = false;
    scene.add(m);
    im[n] = m;
  }
  const montre = s => {
    const k = s.t > 0 ? 0 : s.s;
    im[s.n].setMatrixAt(s.i, M.compose(s.p, Q.setFromAxisAngle(UP, s.a), S.set(k, k, k)));
    im[s.n].instanceMatrix.needsUpdate = true;
  };
  spots.forEach(montre);
  function cueille(s) {
    const n = { BOIS_SEC: 2 + (G.a('HACHETTE') ? 2 : 0) + (Math.random() < 0.5 ? 1 : 0), PLANTE: 1 + (Math.random() < 0.6 ? 1 : 0), OS: 2 }[s.n];
    for (let i = 0; i < n; i++) me.items.push(objet(s.n));
    G.weigh();
    s.t = 600;
    montre(s);
    say(`${nom(s.n)} x${n}`, 1.6);
    snd(s.n === 'OS' ? 900 : 500, 0.8, 0.18, 0.4);
    puff(s.p.clone(), 8, '#e8a860', 2, 0.08, 6);
    G.noise(8);
  }

  // ---------- Pièges ----------
  const pieges = [];
  function pose(k, p = null, t = 0, pris = false) {
    if (pieges.length >= 6 && !p) return say('Six pièges au maximum', 1.8);
    const x = me.p.x - Math.sin(me.yaw) * 1.3,
      z = me.p.z - Math.cos(me.yaw) * 1.3,
      q = p || V3(x, env.floor(x, me.p.y + 0.4, z), z),
      m = maille(k);
    m.position.copy(q).setY(q.y + 0.16);
    scene.add(m);
    const o = { k, p: q, m, t, pris, fin: rnd(80, 190) };
    pieges.push(o);
    if (pris) proie(o);
    return true;
  }
  function proie(o) {
    if (o.k !== 'PIEGE_LACET') return;
    o.v = maille('VIANDE');
    o.v.scale.multiplyScalar(0.7);
    o.v.position.copy(o.p).setY(o.p.y + 0.12);
    scene.add(o.v);
  }
  function ote(o) {
    scene.remove(o.m);
    if (o.v) scene.remove(o.v);
    pieges.splice(pieges.indexOf(o), 1);
  }
  function releve(o) {
    const L = [];
    if (o.pris && o.k === 'PIEGE_LACET') L.push('VIANDE', 'VIANDE', 'OS', ...(Math.random() < 0.7 ? ['CUIR'] : []));
    if (!o.pris || Math.random() < 0.75) L.push(o.k);
    for (const n of L) me.items.push(objet(n));
    G.weigh();
    ote(o);
    say(o.pris && o.k === 'PIEGE_LACET' ? 'Prise : viande, os' + (L.includes('CUIR') ? ', cuir' : '') : 'Piège repris', 2.2);
    snd(600, 0.8, 0.2, 0.4);
  }
  function maj(dt) {
    for (const s of spots)
      if (s.t > 0 && (s.t -= dt) <= 0) {
        if (Math.hypot(s.p.x - me.p.x, s.p.z - me.p.z) < 25) s.t = 5;
        else montre(s);
      }
    for (const o of pieges)
      if (!o.pris) {
        if (o.k === 'PIEGE_LACET') {
          // Une bête vient quand tu n'es pas à côté
          if (Math.hypot(o.p.x - me.p.x, o.p.z - me.p.z) > 14 && (o.t += dt) > o.fin) {
            o.pris = true;
            proie(o);
          }
        } else
          for (const b of bots)
            if (!b.dead && b.human && Math.hypot(b.pos.x - o.p.x, b.pos.z - o.p.z) < 0.75 && Math.abs(b.pos.y - o.p.y) < 1) {
              o.pris = true;
              snd(1800, 2, 0.2, 0.8, 'bandpass');
              G.hurtBot(b, 55, V3(0, 0, 0.1), 1, b.center.clone());
              b.knock.set(0, 0, 0);
              break;
            }
      }
  }
  function regarde(see) {
    for (const s of spots)
      if (s.t <= 0 && Math.abs(s.p.x - me.p.x) + Math.abs(s.p.z - me.p.z) < 5)
        see(s.p.x, s.p.y + 0.35, s.p.z, 0.45, 2.9, { id: 'cueille', q: s, s: SORTES[s.n][2] });
    for (const o of pieges)
      see(o.p.x, o.p.y + 0.15, o.p.z, 0.4, 2.9, {
        id: 'piege',
        q: o,
        s: o.pris && o.k === 'PIEGE_LACET' ? 'Relever la prise' : 'Reprendre le piège',
      });
  }
  const range = () => ({
    pousse: spots.map(s => Math.round(Math.max(0, s.t))),
    pieges: pieges.map(o =>
      [o.k, o.p.x, o.p.y, o.p.z, Math.round(o.t), o.pris ? 1 : 0].map(v => (typeof v === 'number' ? Math.round(v * 100) / 100 : v)),
    ),
  });
  function reprend(d) {
    for (const o of [...pieges]) ote(o);
    spots.forEach((s, i) => {
      const t = d?.pousse?.[i];
      s.t = Number.isFinite(t) ? Math.min(600, Math.max(0, t)) : 0;
      montre(s);
    });
    for (const q of d?.pieges || [])
      if (['PIEGE_LACET', 'PIEGE_MACHOIRE'].includes(q[0]) && q.slice(1, 5).every(Number.isFinite)) pose(q[0], V3(q[1], q[2], q[3]), q[4], !!q[5]);
  }
  const prend = s => {
    s.t = 600;
    montre(s);
  };
  const F = { prend, spots, pieges, cueille, pose, releve, maj, regarde, range, reprend };
  partage(G, {
    get natureJ() {
      return F;
    },
  });
}
