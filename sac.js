// Sac : poids, blocs ramassés, sac lâché ou enterré
import * as THREE from 'three/webgpu';
import { rnd, V3, partage } from './base.js';

export function sac(G) {
  const { phys, scene, D, gb, HALF, me, inp, buggy, mech, tab, env, say, snd, ton } = G;
  partage(G, {
    get weigh() {
      return weigh;
    },
    get loadK() {
      return loadK;
    },
    get grab() {
      return grab;
    },
    get sacs() {
      return sacs;
    },
    get putSac() {
      return putSac;
    },
    get freeSac() {
      return freeSac;
    },
    get listSacs() {
      return listSacs;
    },
    get dropSac() {
      return dropSac;
    },
  });
  const sum = L => Math.round(L.reduce((a, o) => a + o.kg, 0) * 10) / 10,
    weigh = () => {
      me.kg = sum(me.items);
      buggy.kg = sum(buggy.items);
      mech.kg = sum(mech.items);
    };
  const loadK = () => (me.kg <= 10 ? 1 : Math.max(0.42, 1 - (me.kg - 10) / 80));
  function grab() {
    const o = me.use?.o;
    if (!o || !D[o.k] || D[o.k] !== o) return;
    if (me.kg + o.res.kg > 70) {
      say('Trop lourd : 70 kg max', 1.6);
      inp.use = false;
      return;
    }
    me.items.push(o.res);
    phys.removeRigidBody(o.b);
    D[o.k] = null;
    weigh();
    me.gt = 0.28;
    ton(420, 520, 0.05, 0.1);
    snd(1300, 1, 0.08, 0.3, 'bandpass');
  }
  const sacs = [],
    sm1 = new THREE.MeshLambertNodeMaterial({ color: '#8a5a34' }),
    sm2 = new THREE.MeshLambertNodeMaterial({ color: '#4d3a2c' }),
    sm3 = new THREE.MeshLambertNodeMaterial({ color: '#d8bd94' }),
    sm4 = new THREE.MeshLambertNodeMaterial({ color: '#94552a' });
  function putSac(p, items) {
    const g = new THREE.Group(),
      a = new THREE.Group(),
      m = new THREE.Group();
    g.add(a, m);
    scene.add(g);
    gb(a, sm1, 0.5, 0.56, 0.32, 0, 0.3, 0, -0.1);
    gb(a, sm2, 0.4, 0.3, 0.1, 0, 0.24, 0.2, -0.1);
    gb(a, sm3, 0.56, 0.16, 0.17, 0, 0.64, 0.02);
    gb(a, sm2, 0.08, 0.5, 0.06, -0.16, 0.32, -0.18);
    gb(a, sm2, 0.08, 0.5, 0.06, 0.16, 0.32, -0.18);
    gb(m, sm4, 0.8, 0.1, 0.62, 0, 0.02, 0, 0.06, 0.05);
    gb(m, sm4, 0.46, 0.13, 0.6, 0.08, 0.05, 0.04, 0, -0.06);
    gb(m, sm2, 0.04, 0.5, 0.04, 0.3, 0.25, -0.2, 0.1, 0.12);
    m.visible = false;
    g.traverse(o => {
      o.castShadow = true;
    });
    const s = { g, a, m, items, p: p.clone(), kg: sum(items), dig: 0, buried: false, holder: null };
    s.p.y = env.floor(p.x, p.y + 0.3, p.z);
    g.position.copy(s.p);
    g.rotation.y = rnd(0, 6);
    sacs.push(s);
    listSacs();
    return s;
  }
  function freeSac(s) {
    scene.remove(s.g);
    sacs.splice(sacs.indexOf(s), 1);
    listSacs();
  }
  const listSacs = () => {
    tab.sacs = sacs.filter(s => !s.holder).map(s => ({ n: s.buried ? 'CACHE' : 'SAC', p: () => s.p, ok: () => sacs.includes(s) && !s.holder }));
  };
  function dropSac() {
    if (!me.items.length || me.dead || G.car.on || me.vault) return;
    if (!me.items.some(o => !G.corpsJ.garde1(o))) {
      say('Rien de lourd à poser', 1.4);
      return;
    }
    const f = V3(-Math.sin(me.yaw), 0, -Math.cos(me.yaw));
    putSac(V3(me.p.x + f.x * 0.9, me.p.y - HALF, me.p.z + f.z * 0.9), G.corpsJ.vide());
    weigh();
    say('Sac lâché', 1.4);
    snd(260, 0.8, 0.2, 0.5);
    G.noise(9);
  }
}
