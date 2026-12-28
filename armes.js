// Armes : la récup d'abord. Statistiques, formes en main, et le changement d'arme
import * as THREE from 'three/webgpu';
import { boxGeo } from './world.js';
import { partage } from './base.js';
import { ARSENAL } from './arsenal.js';
import { UNITE } from './atelier.js';

// d dégâts, n plombs, mag chargeur, cad secondes entre deux tirs, rel recharge, disp dispersion, enr pannes en %, rec recul, br bruit
export const ARMES = {
  PISTOLET: { d: 15, n: 1, mag: 5, cad: 0.42, rel: 2.3, disp: 1.7, enr: 9, rec: 1.5, br: 46, son: 1700 },
  FUSIL_SCIE: { d: 9, n: 7, mag: 2, cad: 0.55, rel: 2.8, disp: 2.6, enr: 5, rec: 2.6, br: 66, son: 900 },
  CARABINE: { d: 34, n: 1, mag: 4, cad: 0.9, rel: 2.6, disp: 0.7, enr: 3, rec: 2.2, br: 64, son: 2100 },
  AUTOMATIQUE: { d: 13, n: 1, mag: 28, cad: 0.105, rel: 1.25, disp: 1, enr: 0.4, rec: 1, br: 58, son: 2600 },
  ...ARSENAL,
};
// Même repère que l'arme d'origine : poignée vers z = 0.14, canon vers -z
const NOIR = 'gm',
  ACIER = 'gs',
  BOIS = 'bois',
  ROUILLE = 'rouille',
  FORMES = {
    PISTOLET: [
      [ACIER, 0.05, 0.055, 0.34, 0, 0.02, -0.12],
      [ROUILLE, 0.06, 0.06, 0.12, 0, 0.0, 0.02],
      [NOIR, 0.026, 0.026, 0.1, 0, 0.025, -0.33],
      [BOIS, 0.045, 0.17, 0.075, 0, -0.1, 0.1, -0.3],
      [NOIR, 0.012, 0.05, 0.05, 0, -0.045, 0.0],
      [BOIS, 0.056, 0.02, 0.16, 0, -0.018, -0.13],
      [ROUILLE, 0.02, 0.03, 0.02, 0, 0.062, 0.03],
      [NOIR, 0.008, 0.022, 0.012, 0, 0.058, -0.27],
      [ACIER, 0.09, 0.09, 0.12, 0.015, -0.13, 0.14, 0.3],
      [NOIR, 0.1, 0.1, 0.42, 0.06, -0.21, 0.36, 0.4],
    ],
    FUSIL_SCIE: [
      [ACIER, 0.035, 0.035, 0.46, -0.02, 0.025, -0.22],
      [ACIER, 0.035, 0.035, 0.46, 0.02, 0.025, -0.22],
      [ROUILLE, 0.08, 0.075, 0.16, 0, 0.0, 0.03],
      [BOIS, 0.07, 0.045, 0.2, 0, -0.03, -0.2],
      [BOIS, 0.05, 0.13, 0.2, 0, -0.07, 0.19, -0.5],
      [NOIR, 0.012, 0.03, 0.03, 0.02, 0.05, 0.08],
      [NOIR, 0.012, 0.03, 0.03, -0.02, 0.05, 0.08],
      [NOIR, 0.008, 0.016, 0.012, 0, 0.05, -0.43],
      [ACIER, 0.09, 0.09, 0.12, 0.015, -0.13, 0.17, 0.3],
      [NOIR, 0.1, 0.1, 0.42, 0.06, -0.21, 0.39, 0.4],
      [ACIER, 0.1, 0.08, 0.12, -0.01, -0.06, -0.2, 0.1],
    ],
    CARABINE: [
      [ACIER, 0.03, 0.03, 0.72, 0, 0.03, -0.42],
      [BOIS, 0.055, 0.055, 0.5, 0, -0.005, -0.24],
      [ROUILLE, 0.06, 0.07, 0.2, 0, 0.02, 0.06],
      [BOIS, 0.05, 0.12, 0.26, 0, -0.045, 0.28, 0.12],
      [NOIR, 0.06, 0.016, 0.016, 0.05, 0.03, 0.1],
      [NOIR, 0.03, 0.03, 0.16, 0, 0.085, 0.02],
      [NOIR, 0.008, 0.03, 0.012, 0, 0.06, -0.74],
      [BOIS, 0.045, 0.12, 0.06, 0, -0.08, 0.14, -0.35],
      [ACIER, 0.09, 0.09, 0.12, 0.015, -0.12, 0.15, 0.3],
      [NOIR, 0.1, 0.1, 0.42, 0.06, -0.2, 0.37, 0.4],
    ],
  },
  BOUCHE = { PISTOLET: -0.42, FUSIL_SCIE: -0.5, CARABINE: -0.84, AUTOMATIQUE: -0.8 };

export function armes(G) {
  const { gun, gm, gs, fl, mag, me, say, snd, ton } = G;
  const M = {
    gm,
    gs,
    bois: new THREE.MeshLambertNodeMaterial({ color: '#4d3320', fog: false }),
    rouille: new THREE.MeshLambertNodeMaterial({ color: '#6a351c', fog: false }),
  };
  // L'arme d'origine reste telle quelle, les autres sont à côté
  const base = new THREE.Group();
  for (const o of [...gun.children]) if (o !== fl) base.add(o);
  gun.add(base);
  const vues = { AUTOMATIQUE: base };
  for (const [k, L] of Object.entries(FORMES)) {
    const g = new THREE.Group();
    for (const [m, sx, sy, sz, x, y, z, rx = 0] of L) {
      const o = new THREE.Mesh(boxGeo, M[m]);
      o.scale.set(sx, sy, sz);
      o.position.set(x, y, z);
      o.rotation.x = rx;
      g.add(o);
    }
    gun.add(g);
    vues[k] = g;
  }
  // Celles de Grok : la main est à zéro, on les cale dans la nôtre
  const teinte = {};
  const mat = c => (teinte[c] ||= new THREE.MeshLambertNodeMaterial({ color: new THREE.Color(c).multiplyScalar(0.62), fog: false }));
  for (const [k, A] of Object.entries(ARSENAL)) {
    const g = new THREE.Group(),
      bloc = (m, sx, sy, sz, x, y, z, rx = 0) => {
        const o = new THREE.Mesh(boxGeo, m);
        o.scale.set(sx, sy, sz);
        o.position.set(x, y, z);
        o.rotation.x = rx;
        g.add(o);
      };
    for (const b of A.blocs) bloc(mat(b[9]), b[3], b[4], b[5], b[0], b[1] - 0.06, b[2] + 0.1, (b[6] * Math.PI) / 180);
    bloc(M.gs, 0.09, 0.09, 0.12, 0.015, -0.1, 0.12, 0.3);
    bloc(M.gm, 0.1, 0.1, 0.42, 0.06, -0.18, 0.34, 0.4);
    if (A.mel) g.rotation.set(0.75, 0.15, 0);
    g.visible = false;
    gun.add(g);
    vues[k] = g;
    BOUCHE[k] = Math.min(...A.blocs.map(b => b[2] - b[5] / 2)) + 0.06;
  }
  function montre() {
    for (const k in vues) vues[k].visible = k === me.arme;
    fl.position.z = BOUCHE[me.arme];
    fl.scale.setScalar(me.arme === 'FUSIL_SCIE' ? 0.24 : 0.14);
  }
  const mun = () => ARMES[me.arme].mun || 'BALLES',
    // Seulement ce qu'on a sur soi. Des cailloux, il y en a partout
    reste = () => (me.inf || mun() === 'CAILLOU' ? 999 : Math.round(me.items.reduce((s, o) => s + (o.n === mun() ? o.kg / UNITE[o.n] : 0), 0))),
    possede = () => me.items.some(o => o.n === me.arme);
  // Équiper : les balles du chargeur retournent dans le sac
  function equipe(k, muet) {
    if (!ARMES[k]) return;
    if (!muet && me.ammo > 0 && !me.inf && k !== me.arme && mun() !== 'CAILLOU') G.atelierJ.donne(mun(), me.ammo);
    if (k !== me.arme) me.ammo = 0;
    me.arme = k;
    me.rel = 0;
    montre();
    if (!muet) {
      snd(900, 1, 0.16, 0.4);
      ton(260, 340, 0.08, 0.1);
      G.reload();
      G.weigh();
    }
  }
  // Prend ce qu'il faut dans le sac pour remplir le chargeur
  function remplit() {
    const a = ARMES[me.arme];
    if (me.inf || mun() === 'CAILLOU') {
      me.ammo = a.mag;
      return;
    }
    while (me.ammo < a.mag && G.atelierJ.prendSur(mun())) me.ammo++;
    G.weigh();
  }
  const F = {
    equipe,
    montre,
    remplit,
    reste,
    possede,
    // Affaires rendues ou arme perdue : la première qui reste
    revient: () => {
      if (possede()) return;
      const o = me.items.find(o => ARMES[o.n]);
      if (o) equipe(o.n, true);
    },
  };
  partage(G, {
    get arme() {
      return ARMES[me.arme];
    },
    get armesJ() {
      return F;
    },
  });
  montre();
}
