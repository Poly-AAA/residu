// Les autres : qui vit là, ce qu'ils pensent de toi, ce qu'ils ont vu, ce qu'ils se rappellent
import * as THREE from 'three/webgpu';
import RAPIER from 'rapier';
import { ground, SPAWN } from './world.js';
import { Human } from './humains.js';
import { OBJETS, RECETTES, nom, objet, metal } from './objets.js';
import { UNITE } from './atelier.js';
import { REPAS } from './corps.js';
import { fusion, image, matiere } from './formes.js';
import { ARSENAL } from './arsenal.js';
import { PARTS } from './robot.js';
import { DIALOGUES, HABITANTS, RAGOTS, AMBIANCE } from './paroles.js';
import { LIEUX } from './lieux.js';
import { FOYERS } from './semaine.js';
import { clamp, rnd, V3, cfg, partage } from './base.js';

export const CLANS = { NOMADE: 'NOMADES', MARCHAND: 'MARCHANDS', PILLARD: 'PILLARDS', CULTE: 'CULTE DU CUBE' };
const DEPART = { NOMADE: 0, MARCHAND: 5, PILLARD: -50, CULTE: 0 },
  clan = h => (h.groupe === 'FIDELE' || h.groupe === 'INQUISITEUR' ? 'CULTE' : h.groupe || 'PILLARD');
// Qui attaque qui, quand tu n'y es pour rien
const GUERRE = { PILLARD: ['NOMADE', 'MARCHAND'], NOMADE: ['PILLARD'], MARCHAND: ['PILLARD'], CULTE: [] };
// Manteau, gilet, pantalon, tissu, casque
const LOOK = {
  NOMADE: { wear: ['#8a7350', '#6b5a40', '#5a4a36', '#cbb488', '#a08a62'], capuche: true },
  MARCHAND: { wear: ['#6f4a34', '#8a6a3c', '#4d4038', '#d0a868', '#5c4330'], chapeau: true },
  FIDELE: { wear: ['#c2b8a4', '#a89e8a', '#8f8676', '#d8d0be', '#b0a692'], capuche: true, baton: true },
  INQUISITEUR: { wear: ['#2e2a2c', '#4a4446', '#262325', '#6a2f22', '#77716c'], cube: true },
};
// Les gens de la ville : modèle, taille, carrure, haut, bas, teint, saleté. arme : un garde
const ALLURES = {
    Corvel: { modele: 'chasseur', t: 1, l: 1, haut: '#7a4a2c', bas: '#4a4438', peau: 0.8, sale: 0.5 },
    Toban: { modele: 'elec', t: 1.02, l: 1.05, haut: '#9a7a34', bas: '#3c3a36', peau: 0.7, sale: 0.9 },
    Ulma: { modele: 'docteur', t: 0.97, l: 0.95, sale: 0.35 },
    Dalmi: { modele: 'baba', t: 1.04, l: 1.08, haut: '#7a5a3a', bas: '#4a3830', peau: 0.85, sale: 0.3 },
    Risa: { modele: 'recup', t: 0.96, l: 0.94, haut: '#6a5668', bas: '#4a443c', peau: 0.75, sale: 0.25 },
    Ilva: { modele: 'recup', t: 1.02, l: 1.02, haut: '#5a5346', bas: '#3a362f', peau: 0.9, sale: 0.5, arme: 1 },
    Gorek: { modele: 'chef', t: 1.02, l: 1.16, haut: '#6a4a34', bas: '#46382c', peau: 0.55, sale: 0.6, arme: 1 },
    Haska: { modele: 'elec', t: 0.98, l: 1.08, haut: '#6e6248', bas: '#3e3a32', peau: 0.7, sale: 0.8, arme: 1 },
    Ruvin: { modele: 'chef', t: 0.95, l: 1.08, haut: '#4c4a46', bas: '#3a3630', peau: 0.8, sale: 0.4 },
    Selma: { modele: 'baba', t: 0.98, l: 1.16, haut: '#8a4a3a', bas: '#5a4a3a', peau: 0.6, sale: 0.4, train: 1.1 },
    Doran: { modele: 'agent', t: 1.02, l: 1, haut: '#8a8272', bas: '#4c463c', peau: 0.9, sale: 0.5 },
    Pelu: { modele: 'recup', t: 0.95, l: 0.96, haut: '#6d7050', bas: '#5a4c3a', peau: 0.95, sale: 0.95, train: 1.5 },
  },
  HABITE = {
    Nima: { modele: 'recup', t: 1, l: 1, peau: 1, sale: 0.7 },
    Weska: { modele: 'recup', t: 1.05, l: 1.04, haut: '#8a5a36', bas: '#46413a', peau: 0.45, sale: 0.85, train: 1.45 },
    Ferro: { modele: 'agent', t: 0.96, l: 1.1, haut: '#4f6a66', bas: '#3e3a34', peau: 0.85, sale: 0.75, train: 1.2 },
    Milo: { modele: 'agent', t: 1.05, l: 0.92, haut: '#94703e', bas: '#4e4436', peau: 0.45, sale: 0.5 },
    Sunn: { modele: 'elec', t: 0.97, l: 0.95, haut: '#a8904a', bas: '#464238', peau: 1, sale: 0.45 },
    Radek: { modele: 'chasseur', t: 1.04, l: 1.06, haut: '#a0582c', bas: '#4a4a3c', peau: 0.95, sale: 0.8, train: 1.6 },
    Yelva: { modele: 'baba', t: 0.93, l: 1, peau: 1, sale: 0.35, train: 1 },
    Brann: { modele: 'chef', t: 1.06, l: 1.12, peau: 0.95, sale: 0.55, train: 1.25, fier: 1 },
    Tarn: { modele: 'chasseur', t: 0.95, l: 0.94, haut: '#5e6a4c', bas: '#5a4a38', peau: 0.6, sale: 0.6 },
    // Réservé à lui : personne d'autre n'a ce modèle
    Joss: { modele: 'garde', t: 1.02, l: 1.02, peau: 0.85, sale: 0.75, arme: 1, train: 1.45 },
  };
// Une phrase qui parle du passé n'est dite que si c'est vraiment arrivé
const VRAI = {
  nomade_retour_1: 'eau',
  nomade_retour_2: 'refus_eau',
  nomade_retour_4: 'vol',
  nomade_retour_5: 'eau',
  marchand_retour_1: 'achat',
  marchand_retour_2: 'dette',
  marchand_retour_3: 'vente',
  marchand_retour_4: 'achat',
  marchand_retour_5: 'nourriture',
  pillard_retour_1: 'attaque',
  pillard_retour_2: 'treve',
  pillard_retour_4: 'pieces',
  pillard_retour_5: 'fuite',
  fidele_retour_1: 'metal',
  fidele_retour_3: 'blaspheme',
  nomade_temoin_1: 'vol',
  nomade_temoin_2: 'meurtre',
  nomade_temoin_5: 'vol',
  marchand_temoin_1: 'vol',
  marchand_temoin_2: 'meurtre',
  marchand_temoin_5: 'vol',
  pillard_temoin_2: 'vol',
  pillard_temoin_3: 'meurtre',
  pillard_temoin_4: 'vol',
  pillard_temoin_5: 'meurtre',
  fidele_temoin_1: 'vol',
  fidele_temoin_2: 'meurtre',
  fidele_temoin_3: 'vol',
  inquisiteur_temoin_1: 'vol',
  inquisiteur_temoin_2: 'meurtre',
  inquisiteur_temoin_4: 'meurtre',
};
const HUMEURS = ['ami', 'neutre', 'mefiant', 'hostile'],
  AM = '#ffb43c',
  HI = '#ffe2b4',
  OR = '#ff8a5a',
  RG = '#ff4a24',
  BR = '#1c0e07',
  SO = '#7a4a1c',
  TE = '#a86a2a';

// ---------- Prix ----------
const BRUT = {
  BALLES: 0.3,
  CARREAU: 0.3,
  BAGUE: 6,
  MONTRE: 9,
  COLLIER: 5,
  STATUETTE: 22,
  CIRCUIT: 5,
  PUCE: 12,
  CROCHET: 1.2,
  PIED_BICHE: 5,
  ...Object.fromEntries(Object.entries(ARSENAL).map(([k, a]) => [k, a.val])),
  PISTOLET: 7,
  FUSIL_SCIE: 16,
  CARABINE: 32,
  AUTOMATIQUE: 75,
  FER: 0.35,
  CUIVRE: 0.45,
  CRISTAL: 1.2,
  ACIER: 0.6,
  CABLE: 0.3,
  PLAQUE: 0.5,
  CELLULE: 5,
  ESSENCE: 0.18,
  EAU: 0.3,
  TISSU: 0.3,
  CUIR: 0.6,
  BOIS_SEC: 0.15,
  OS: 0.15,
  VIANDE: 0.8,
  PLANTE: 0.15,
  SABLE: 0,
  VIS: 0.1,
  VERRE: 0.4,
};
const val = {};
function valeur1(n, prof = 0) {
  if (BRUT[n] !== undefined) return BRUT[n];
  if (val[n]) return val[n];
  const r = RECETTES.find(r => r.donne === n);
  if (!r || prof > 6) return 1;
  return (val[n] = (r.grille.reduce((s, c) => s + (c ? valeur1(c, prof + 1) : 0), 0) * 1.3 + 0.15) / r.nombre);
}
const valeur = o => valeur1(o.n) * (UNITE[o.n] ? Math.max(1, o.kg / UNITE[o.n]) : 1);

export function gens(G) {
  const { scene, phys, env, world, me, bots, humans, tab, mech, buggy, cars, tracks, climat, say, snd, ton, cam, corpsJ: C, inp } = G;
  const rep = { ...DEPART };

  // ---------- Lieux ----------
  let graine = 4177;
  const r = () => (graine = (graine * 16807) % 2147483647) / 2147483647;
  const lieux = [];
  function trouve(cx, cz, a, b, R) {
    for (let k = 0; k < 900; k++) {
      const q = r() * 6.283,
        d = a + r() * (b - a),
        x = cx + Math.cos(q) * d,
        z = cz + Math.sin(q) * d,
        y = ground(x, z);
      if (Math.hypot(x, z) > 270 || Math.hypot(x - world.cityPos.x, z - world.cityPos.z) < 34) continue;
      if (G.villeJ.dehors.some(q => Math.hypot(q.p.x - x, q.p.z - z) < (q.famille ? 8 : 16))) continue;
      // Ni dans l'épave, ni sous la tour, ni entre les côtes de la carcasse
      if (Math.hypot(x + 34, z + 4) < 30 || Math.hypot(x - 46, z + 30) < 28 || (Math.abs(x + 4) < 20 && z < -40 && z > -128)) continue;
      if (Math.hypot(x - mech.pos.x, z - mech.pos.z) < 14) continue;
      if (lieux.some(l => Math.hypot(l.p.x - x, l.p.z - z) < 45)) continue;
      let ok = true;
      for (let i = 0; i < 10 && ok; i++) {
        const u = i * 0.628,
          l = i % 2 ? R : R * 0.5,
          X = x + Math.cos(u) * l,
          Z = z + Math.sin(u) * l;
        if (Math.abs(ground(X, Z) - y) > 0.9 || env.floor(X, ground(X, Z) + 7, Z) > ground(X, Z) + 0.05) ok = false;
      }
      if (ok) return V3(x, y, z);
    }
    return V3(cx + b, ground(cx + b, cz), cz);
  }
  const toile = '#b09a72',
    bois = '#6b5338',
    MODELE = {
      CAMP: [
        [-3, 1.05, -1.5, 3.2, 0.08, 2, 0, 0, 40, toile],
        [-1.1, 1.05, -1.5, 3.2, 0.08, 2, 0, 0, -40, '#a08a62'],
        [-2.05, 1.1, -2.4, 0.08, 2.2, 0.08, 0, 0, 0, bois],
        [-2.05, 1.1, -0.6, 0.08, 2.2, 0.08, 0, 0, 0, bois],
        [2.4, 0.9, 1.6, 2.7, 0.08, 1.8, 0, 0, 40, '#a08a62'],
        [4, 0.9, 1.6, 2.7, 0.08, 1.8, 0, 0, -40, toile],
        [3.2, 0.95, 0.8, 0.08, 1.9, 0.08, 0, 0, 0, bois],
        [3.2, 0.95, 2.4, 0.08, 1.9, 0.08, 0, 0, 0, bois],
        [-0.6, 0.18, 3.2, 1.6, 0.12, 0.6, 0, 20, 0, '#7a4a30'],
        [1.4, 0.2, -2.8, 0.7, 0.4, 0.5, 0, 12, 0, bois],
      ],
      ETAL: [
        [0, 0.95, 0, 3, 0.1, 1, 0, 0, 0, bois],
        [-1.4, 0.47, 0, 0.1, 0.94, 0.9, 0, 0, 0, '#4a3626'],
        [1.4, 0.47, 0, 0.1, 0.94, 0.9, 0, 0, 0, '#4a3626'],
        [-1.45, 1.3, 0.9, 0.08, 2.6, 0.08, 0, 0, 0, bois],
        [1.45, 1.3, 0.9, 0.08, 2.6, 0.08, 0, 0, 0, bois],
        [-1.45, 1.15, -0.9, 0.08, 2.3, 0.08, 0, 0, 0, bois],
        [1.45, 1.15, -0.9, 0.08, 2.3, 0.08, 0, 0, 0, bois],
        [0, 2.45, 0, 3.3, 0.06, 2.3, -8, 0, 0, '#9a4a2e'],
        [-0.8, 1.12, 0, 0.5, 0.24, 0.4, 0, 10, 0, '#6e3e28'],
        [0.2, 1.1, 0.1, 0.4, 0.2, 0.3, 0, -14, 0, '#8d7f72'],
        [0.95, 1.16, -0.1, 0.3, 0.32, 0.3, 0, 0, 0, '#5c7f86'],
        [3.1, 0.75, 0.6, 1.5, 0.12, 2.4, 0, 0, 0, '#5a4530'],
        [2.35, 0.45, 0.6, 0.1, 0.9, 0.9, 0, 0, 0, '#4a3626'],
        [3.85, 0.45, 0.6, 0.1, 0.9, 0.9, 0, 0, 0, '#4a3626'],
        [3.1, 1.05, 0.9, 1.2, 0.5, 1.4, 0, 6, 0, '#a08a62'],
      ],
      CUBE: [
        [0, 0.2, 0, 4.4, 0.4, 4.4, 0, 0, 0, '#55524c'],
        [0, 0.55, 0, 3, 0.3, 3, 0, 0, 0, '#3e3b37'],
        [0, 2.3, 0, 2, 2, 2, 0, 0, 0, '#24211f'],
        [0, 1.0, 0, 0.6, 0.7, 0.6, 0, 0, 0, '#3e3b37'],
        [0, 2.3, 0, 2.06, 0.08, 2.06, 0, 0, 0, '#77716c'],
        [0, 2.3, 0, 0.08, 2.06, 2.06, 0, 0, 0, '#77716c'],
        [-1.7, 0.55, 1.6, 0.5, 0.3, 0.3, 0, 30, 0, '#6e3e28'],
        [1.6, 0.52, 1.7, 0.4, 0.25, 0.4, 0, 0, 0, '#8d7f72'],
        [1.8, 0.5, -1.5, 0.3, 0.2, 0.6, 0, 20, 0, '#7d5344'],
      ],
    };
  function batit(type, n, p, a, blocs = MODELE[type]) {
    const m = new THREE.Mesh(fusion(blocs, 1.45), matiere);
    m.position.copy(p);
    m.rotation.y = a;
    m.castShadow = m.receiveShadow = true;
    scene.add(m);
    for (const b of blocs) {
      if (b[3] * b[4] * b[5] < 0.12 || b[1] > 3) continue;
      const q = new THREE.Quaternion()
          .setFromEuler(new THREE.Euler((b[6] * Math.PI) / 180, (b[7] * Math.PI) / 180, (b[8] * Math.PI) / 180))
          .premultiply(new THREE.Quaternion().setFromAxisAngle(V3(0, 1, 0), a)),
        c = V3(b[0], b[1], b[2])
          .applyAxisAngle(V3(0, 1, 0), a)
          .add(p);
      phys.createCollider(
        RAPIER.ColliderDesc.cuboid(b[3] / 2, b[4] / 2, b[5] / 2)
          .setTranslation(c.x, c.y, c.z)
          .setRotation(q),
      );
    }
    const l = {
      type,
      n,
      p,
      a,
      vu: false,
      caisse: 0,
      en: (x, z) =>
        V3(x, 0, z)
          .applyAxisAngle(V3(0, 1, 0), a)
          .add(p),
    };
    l.mark = { n, big: 1, p: () => p, ok: () => l.vu };
    l.maille = m;
    lieux.push(l);
    return l;
  }
  const camp = batit('CAMP', 'CAMP', trouve(SPAWN.x, SPAWN.z, 48, 85, 6), 0.4),
    etal = batit('ETAL', 'MARCHAND', trouve(SPAWN.x, SPAWN.z, 32, 62, 5), 2.2),
    cube = batit('CUBE', 'CUBE', trouve(SPAWN.x, SPAWN.z, 85, 140, 5), 0.7);

  // Seize petits lieux, éparpillés. Les dangereux sont plus loin
  const decors = LIEUX.map((q, i) => {
    const l = batit('DECOR', q.nom, trouve(0, 0, 60 + q.danger * 25, 150 + q.danger * 35, 4.6), r() * 6.283, q.blocs);
    l.q = q;
    l.pris = 0;
    return l;
  });

  // ---------- Les gens ----------
  const civils = [];
  // Chacun est une vraie personne de la liste. À sa mort, quelqu'un d'autre du même groupe arrive
  function identite(h, i) {
    const q = HABITANTS[i];
    h.qui = i;
    h.name = q[1].toUpperCase();
    [h.metier, h.trait, h.courage, h.but, h.secret, h.aime, h.deteste, h.sac0] = [q[4], q[5], q[6], q[7], q[8], q[9], q[10], q[11]];
    Object.assign(h, {
      op: 0,
      n: 0,
      faits: new Set(),
      vu1: new Set(),
      colere: 0,
      fuit: 0,
      treve: 0,
      temoin: null,
      file: null,
      repos: 0,
      pieces: q[12] + (h.groupe === 'MARCHAND' ? 20 : 0),
      stock: null,
    });
  }
  const pris = new Set(); // déjà nés
  function personne(groupe, sorte, qui) {
    const L = HABITANTS.map((q, i) => i).filter(i => HABITANTS[i][0] === groupe),
      N = L.filter(i => !pris.has(i));
    const i = N.find(i => HABITANTS[i][1] === qui) ?? N.find(i => HABITANTS[i][2] === sorte) ?? N[0] ?? L[(Math.random() * L.length) | 0];
    pris.add(i);
    return i;
  }
  const allure = i => ({ corps: HABITANTS[i][2], meca: HABITANTS[i][3] });
  function nait(groupe, x, z, role, chez, nomme, psx) {
    // Jamais né dans un meuble
    for (let k = 0; k < 30 && env.floor(x, ground(x, z) + 4, z) > ground(x, z) + 0.05; k++) {
      x += Math.cos(k * 2.4) * 0.9;
      z += Math.sin(k * 2.4) * 0.9;
    }
    const qui = personne(groupe, null, nomme),
      h = new Human(scene, civils.length, env, { ...LOOK[groupe], ...allure(qui), psx: psx || ALLURES[nomme] });
    Object.assign(h, { civil: true, groupe, role, chez, chk: Math.random() });
    identite(h, qui);
    h.spawn(x, z);
    if (h.psx) {
      const A = h.psx.v;
      h.vie = nomme;
      h.foyer = FOYERS.find(f => f.qui.includes(nomme))?.id;
      h.train = A.train || 1.35;
      h.fier = A.fier;
      h.decale = (((civils.length * 7) % 11) - 5) / 16;
    }
    h.onStep = (x, z, y, w, l) => Math.hypot(x - me.p.x, z - me.p.z) < 70 && tracks.add(G.clock, x, z, y, w, l);
    h.onAlert = () => {};
    civils.push(h);
    bots.push(h);
    // Loin de toi, on ne calcule que la position
    const plein = h.update;
    h.update = function (dt, ...a) {
      if (G.vieJ?.tranquille(this)) return G.vieJ.marche(this, dt);
      this.acte = null;
      if (Math.hypot(this.pos.x - me.p.x, this.pos.z - me.p.z) < 125) {
        if (!this.root.visible) {
          this.root.visible = true;
          this.feet.forEach((f, k) => (this.rest(k, f.p), (f.sw = 0)));
        }
        return plein.call(this, dt, ...a);
      }
      this.root.visible = false;
      const X = this.goal[0] - this.pos.x,
        Z = this.goal[1] - this.pos.z,
        d = Math.hypot(X, Z);
      if (d > 1) {
        this.pos.x += (X / d) * dt * 1.6;
        this.pos.z += (Z / d) * dt * 1.6;
        this.pos.y = ground(this.pos.x, this.pos.z);
      }
      this.center.copy(this.pos).setY(this.pos.y + 1);
    };
    return h;
  }
  const autour = (l, d, a) => l.en(Math.cos(a) * d, Math.sin(a) * d);
  for (let i = 0; i < 4; i++) {
    const p = autour(camp, 3.4, i * 1.6 + 0.8);
    nait('NOMADE', p.x, p.z, i === 3 ? 'chef' : 'cueille', camp);
  }
  {
    const p = etal.en(0, 1.5);
    nait('MARCHAND', p.x, p.z, 'etal', etal);
    nait('MARCHAND', etal.p.x + 4, etal.p.z + 5, 'route', etal);
    nait('NOMADE', etal.p.x + 6, etal.p.z + 6, 'garde', etal).suit = civils[civils.length - 1 - 1];
    for (let i = 0; i < 2; i++) {
      const q = autour(cube, 4, i * 2.4);
      nait('FIDELE', q.x, q.z, i ? 'preche' : 'prie', cube);
    }
    const q = autour(cube, 5, 4);
    nait('INQUISITEUR', q.x, q.z, 'controle', cube);
  }
  // La ville : chacun dans sa boutique, des gardes à l'entrée, des passants
  const V = G.villeJ,
    sh = V.shops;
  for (const [id, qui] of [
    ['armurerie', 'Corvel'],
    ['garage', 'Toban'],
    ['soigneur', 'Ulma'],
    ['bar', 'Dalmi'],
    ['auberge', 'Risa'],
  ]) {
    const s = sh[id],
      z = { bar: 2.4, armurerie: 1.7, garage: 3.4, soigneur: 2.5, auberge: 0.45 }[id],
      p = s.en(0, z);
    s.poste = p;
    nait('MARCHAND', p.x, p.z, 'boutique', s, qui).metier1 = id;
  }
  for (const [qui, dx] of [
    ['Ilva', -3],
    ['Gorek', 3],
  ])
    nait('NOMADE', V.C.x + dx, V.C.z + 23, 'vigile', { p: V3(V.C.x + dx, V.C.y, V.C.z + 23), en: () => V.C.clone() }, qui);
  for (const qui of ['Selma', 'Doran', 'Pelu']) nait('NOMADE', V.C.x + 3, V.C.z + 6, 'flane', { p: V.C, en: () => V.C.clone() }, qui);
  // La police : un geôlier dans la prison, une patrouille autour
  {
    const s = sh.prison,
      p = (s.poste = s.en(0.4, 1.4));
    s.tour = s.en(0, -7);
    nait('NOMADE', p.x, p.z, 'geolier', s, 'Ruvin');
    nait('NOMADE', V.C.x + 9, V.C.z + 9, 'patrouille', { p: V.C, en: () => V.C.clone() }, 'Haska');
    // Les habitants sans arme, chacun son métier
    for (const [qui, psx] of Object.entries(HABITE))
      nait('NOMADE', V.C.x + rnd(-6, 6), V.C.z + 8 + rnd(-3, 3), 'habitant', { p: V.C, en: () => V.C.clone() }, qui, psx);
  }
  humans.forEach((h, i) => {
    h.groupe = 'PILLARD';
    identite(h, personne('PILLARD', h.sorte));
  });
  const tous = [...humans, ...civils];

  // ---------- Opinion ----------
  const note = h => h.op + rep[clan(h)] * 0.5,
    humeur = h => {
      const s = h.colere > 0 ? -99 : note(h);
      return s >= 25 ? 'ami' : s >= -12 ? 'neutre' : s >= -42 ? 'mefiant' : 'hostile';
    },
    hostile = h => h.treve <= 0 && (h.colere > 0 || (h.groupe === 'PILLARD' ? note(h) < -14 : note(h) < -48));
  const pense = (h, d) => {
    h.op = clamp(h.op + d, -100, 100);
  };
  function reput(c, d, dire = true) {
    const a = Math.round(rep[c]);
    rep[c] = clamp(rep[c] + d, -100, 100);
    const e = Math.round(rep[c]) - a;
    if (dire && e) say(`${CLANS[c].toLowerCase().replace(/^./, x => x.toUpperCase())} : réputation ${e > 0 ? '+' : ''}${e}`, 2.6);
  }

  // ---------- Témoins : ce qui est vu se raconte, si le témoin vit assez longtemps ----------
  const bruits = [],
    garde = h => ['vigile', 'geolier', 'patrouille'].includes(h.role);
  const haut = V3();
  // Tu es dans son dos ?
  const dos = h => {
    const x = me.p.x - h.pos.x,
      z = me.p.z - h.pos.z;
    return (-Math.sin(h.yaw) * x - Math.cos(h.yaw) * z) / (Math.hypot(x, z) || 1) < -0.35;
  };
  function voit(h, p) {
    haut.copy(p).sub(h.headP);
    const d = haut.length();
    if (d > 45) return false;
    // Endormi, il ne voit que ce qui le touche presque
    if (h.dort && (d > 1.6 || me.crouch)) return false;
    if (d > 6) {
      const dev = (-Math.sin(h.yaw) * haut.x - Math.cos(h.yaw) * haut.z) / d;
      if (dev < -0.35) return false;
      if (climat.night > 0.5 && d > 22) return false;
    }
    const w = G.cast(h.headP, haut.divideScalar(d), d - 0.6);
    return !w || !!w.collider.parent();
  }
  function crime(quoi, victime) {
    const T = tous.filter(h => h !== victime && !h.dead && !h.off && h.root.visible && voit(h, victime ? victime.center : me.p));
    const c = victime ? clan(victime) : null,
      poids = { vol: 12, attaque: 14, meurtre: 34 }[quoi];
    for (const h of T) {
      const sien = c && clan(h) === c,
        ennemi = c && GUERRE[clan(h)].includes(c);
      h.temoin = quoi === 'attaque' ? h.temoin : quoi;
      pense(h, ennemi ? poids * 0.5 : sien ? -poids * 1.6 : -poids * 0.5);
      if (sien && quoi !== 'vol' && h.courage >= 3) colere(h);
      if (!bruits.some(b => b.h === h && b.c === c && b.quoi === quoi))
        bruits.push({
          h,
          c,
          quoi,
          d: (ennemi ? poids * 0.3 : -poids * (sien ? 1 : 0.4)) * (bruits.some(b => b.c === c && b.quoi === quoi) ? 0.25 : 1),
          t: garde(h) ? 3 : 25,
          police: c === 'PILLARD' ? null : G.policeJ?.signale(quoi, h),
        });
    }
    if (victime && !victime.dead && quoi !== 'meurtre' && !bruits.some(b => b.h === victime && b.quoi === quoi))
      bruits.push({ h: victime, c, quoi, d: -poids, t: 25, police: c === 'PILLARD' ? null : G.policeJ?.signale(quoi, victime) });
    if (quoi !== 'attaque')
      say(
        T.length
          ? `${T.length > 1 ? T.length + ' personnes t’ont vu' : T[0].name.charAt(0) + T[0].name.slice(1).toLowerCase() + ' t’a vu'}`
          : 'Personne n’a rien vu',
        2.6,
      );
    return T.length;
  }
  const colere = h => {
    h.colere = 60;
    if (h.courage < 3 || h.groupe === 'FIDELE' || h.sansArme) h.fuit = 14;
    else if (!cfg.foes) {
      h.state = 'alerte';
      h.t = 0.4;
      h.cible = null;
    }
  };
  // Tu l'as touché
  function coup(h) {
    if (!h.human || h.dead || !tous.includes(h)) return;
    fin(h);
    h.treve = 0;
    if (!(h.coupT > G.clock)) {
      const deja = hostile(h);
      if (!deja || h.civil) {
        pense(h, -45);
        h.faits.add('attaque');
        crime('attaque', h);
      }
    }
    h.coupT = G.clock + 6;
    if (h.civil) colere(h);
  }
  function mort(h, moi) {
    if (!tous.includes(h)) return;
    fin(h);
    h.back = h.civil ? 420 : 90;
    h.perdu = true;
    for (let i = bruits.length - 1; i >= 0; i--) if (bruits[i].h === h) bruits.splice(i, 1);
    if (moi) setTimeout(() => crime('meurtre', h), 0);
    G.missionsJ?.mort(h);
  }
  // Entre eux : les tirs partent vraiment, mais ne comptent pas pour toi
  function touche(h, d, dir) {
    h.hp -= d;
    h.flinch = 1;
    h.knock.addScaledVector(dir, 0.4);
    if (h.hp <= 0) G.kill(h, dir, true);
  }

  // ---------- Parler ----------
  let parle = null;
  const N1 = h => h.name.charAt(0) + h.name.slice(1).toLowerCase();
  function phrase(h, quand) {
    const m = HUMEURS.indexOf(humeur(h)),
      L = DIALOGUES.filter(
        d => d[1] === h.groupe && d[2] === quand && (!VRAI[d[0]] || h.faits.has(VRAI[d[0]]) || (quand === 'temoin' && h.temoin === VRAI[d[0]])),
      );
    if (!L.length) return null;
    return L.map(d => [d, Math.abs(HUMEURS.indexOf(d[3]) - m) * 2 + (h.vu1.has(d[0]) ? 3 : 0) + Math.random()]).sort((a, b) => a[1] - b[1])[0][0];
  }
  // Les rumeurs montrent un vrai gisement : la direction dite est la bonne
  const dirs = [
    ['nord', 0, -1],
    ['est', 1, 0],
    ['sud', 0, 1],
    ['ouest', -1, 0],
  ];
  function oriente(s, v) {
    if (!v) return s;
    const X = v.p.x - me.p.x,
      Z = v.p.z - me.p.z,
      d = [...dirs].sort((a, b) => b[1] * X + b[2] * Z - (a[1] * X + a[2] * Z))[0][0],
      v1 = d === 'est' || d === 'ouest';
    return s.replace(/(vers le |vers l['’]|au |à l['’]|du |de l['’])(nord|sud|est|ouest)\b/gi, (_, a) => {
      const q = a.toLowerCase(),
        t = q.startsWith('vers') ? (v1 ? 'vers l’' : 'vers le ') : q[0] === 'd' ? (v1 ? 'de l’' : 'du ') : v1 ? 'à l’' : 'au ';
      return (a[0] === a[0].toUpperCase() && a[0] !== a[0].toLowerCase() ? t.charAt(0).toUpperCase() + t.slice(1) : t) + d;
    });
  }
  function dit(h, quand) {
    if (quand === 'travail') return G.missionsJ.propose(h);
    const d = phrase(h, quand);
    if (!d) return false;
    h.vu1.add(d[0]);
    let v = null;
    if (quand === 'rumeur') {
      const w = /eau|source|citerne|puits/i.test(d[4]) ? ['EAU'] : /cuivre|épave|convoi|métal/i.test(d[4]) ? ['CUIVRE', 'FER'] : null;
      if (w)
        v =
          (G.veins?.list || [])
            .filter(q => q.left > 0 && q.known < 2 && w.includes(q.n))
            .sort((a, b) => a.p.distanceTo(me.p) - b.p.distanceTo(me.p))[0] || null;
    }
    parle = { h, d, v, quand };
    panneau(
      oriente(d[4], v),
      d[5].map(c => c[0]),
      k => choisit(k),
    );
    G.blah();
    return true;
  }
  function panneau(txt, ch, f) {
    const h = parle.h;
    G.appel = {
      k: 'gens',
      gens: h,
      st: 2,
      t: 45,
      who: `${h.name}, ${(h.groupe === 'PILLARD' && h.n < 2 ? 'pillard' : h.groupe === 'INQUISITEUR' ? 'inquisiteur' : h.metier).toUpperCase()}`,
      hum: { ami: 'AMI', neutre: 'NEUTRE', mefiant: 'MÉFIANT', hostile: 'HOSTILE' }[humeur(h)],
      txt,
      ch,
      f,
    };
  }
  // Une question posée par une mission ou un garde
  function ouvre(h, txt, ch, f) {
    parle = { h, d: null, v: null, quand: 'mission' };
    panneau(txt, ch, f);
    G.blah();
  }
  function fin(h) {
    if (!parle || (h && parle.h !== h)) return;
    parle.h.repos = 30;
    parle = null;
    if (G.appel?.k === 'gens') G.appel = null;
  }
  const blesse = () => me.down || Object.values(me.z).some(Z => Z.d > 20 || Z.s > 0.03);
  function aborde(h) {
    if (h.dead || (G.appel && G.appel.k !== 'gens')) return;
    if (h.vie === 'Joss' && !me.down && !G.car.on && !(h.fuit > 0) && humeur(h) !== 'hostile') {
      if (G.missionsJ.parle(h)) return;
      return G.iaJ.ouvre(h);
    }
    if (G.car.on) return;
    if (h.fuit > 0) return say(`${N1(h)} a trop peur de toi`, 1.8);
    const c = clan(h) === 'CULTE';
    h.file = (h.groupe === 'MARCHAND' ? ['commerce', 'rumeur'] : c ? ['sermon', 'controle', 'commerce', 'rumeur'] : ['rumeur', 'commerce']).slice();
    if (h.groupe === 'INQUISITEUR') h.file = ['controle', 'sermon', 'commerce', 'rumeur'];
    const q = me.down ? 'blesse' : h.temoin ? 'temoin' : humeur(h) === 'hostile' ? 'menace' : !h.n ? 'rencontre' : 'retour';
    h.n++;
    if (h.dort) {
      h.eveil = G.clock + 60;
      pense(h, -4);
      say(`${N1(h)} : hein ? Quoi ?`, 2);
    }
    if (G.missionsJ.parle(h)) return;
    if (!me.down) h.file.unshift('travail');
    if (!dit(h, q) && !dit(h, 'retour') && !dit(h, h.file.shift())) dit(h, 'rencontre');
  }
  const a1 = f => me.items.findIndex(f);
  function donneUn(f, h) {
    // Ce qu'il aime d'abord, et ça compte plus
    let i = h ? a1(o => o.n === h.aime && f(o)) : -1;
    if (i >= 0) {
      pense(h, 12);
      setTimeout(() => say(`${N1(h)} adore ça`, 2), 900);
    } else i = a1(f);
    if (i < 0) return null;
    const o = me.items[i],
      u = UNITE[o.n];
    if (u && o.kg > u * 2) o.kg = Math.round((o.kg - u) * 100) / 100;
    else me.items.splice(i, 1);
    G.weigh();
    return o.n;
  }
  // Ce que ton choix change vraiment. Rend une phrase si ça n'a pas pu se faire
  function effet(h, e) {
    const c = clan(h),
      plus = (d, f) => {
        pense(h, d);
        reput(c, d * 0.2, Math.abs(d) >= 15);
        if (f) h.faits.add(f);
      };
    switch (e) {
      case 'donne_eau':
        if (me.water < 25) return 'T’en as presque plus toi-même.';
        me.water -= 20;
        h.faits.delete('refus_eau');
        plus(25, 'eau');
        break;
      case 'donne_nourriture': {
        if (!donneUn(o => REPAS[o.n] && o.n !== 'VIANDE', h)) return 'T’as rien à manger sur toi.';
        plus(22, 'nourriture');
        break;
      }
      case 'donne_pieces': {
        if (me.bag < 3) return 'T’as même pas 3 pièces.';
        me.bag -= 3;
        h.pieces += 3;
        plus(14, 'pieces');
        h.faits.delete('dette');
        h.temoin = null;
        for (const b of bruits) if (b.h === h) b.t = -1;
        break;
      }
      case 'donne_metal':
        if (!donneUn(o => metal(o), h)) return 'T’as pas de métal sur toi.';
        plus(18, 'metal');
        h.temoin = null;
        break;
      case 'demande_soin': {
        if (!blesse()) return 'T’as rien de grave.';
        const pr = humeur(h) === 'ami' ? 0 : 3;
        if (humeur(h) === 'hostile') return null;
        if (me.bag < pr) {
          h.faits.add('dette');
          pense(h, -6);
        } else {
          me.bag -= pr;
          h.pieces += pr;
        }
        C.secours(N1(h));
        break;
      }
      case 'menace':
        plus(-22);
        if (h.courage < 4) {
          h.fuit = 12;
          return 'D’accord, d’accord. Je m’en vais.';
        }
        if (h.courage > 6 && Math.random() < 0.5) colere(h);
        break;
      case 'insulte':
        plus(-16);
        if (h.courage > 6 && Math.random() < 0.3) colere(h);
        break;
      case 'excuse':
        if (!h.faits.has('excuse')) plus(8, 'excuse');
        if (h.temoin === 'vol') h.temoin = null;
        break;
      case 'refuse':
        if (parle?.d[5].some(q => q[1] === 'donne_eau')) h.faits.add('refus_eau');
        pense(h, -5);
        break;
      case 'info':
        if (parle?.v) {
          parle.v.known = 2;
          tab.target = parle.v.mark;
          say(`${nom(parle.v.n)} à ${Math.round(parle.v.p.distanceTo(me.p))} m, noté`, 2.6);
        }
        pense(h, 2);
        break;
      case 'combat':
        pense(h, -30);
        h.faits.add('attaque');
        colere(h);
        break;
      case 'fuite':
        h.faits.add('fuite');
        break;
      case 'prie':
        plus(c === 'CULTE' ? 10 : 0);
        break;
      case 'blaspheme':
        plus(-28, 'blaspheme');
        if (h.groupe === 'INQUISITEUR') colere(h);
        break;
      case 'avoue':
        pense(h, h.temoin ? 6 : -4);
        h.temoin = null;
        break;
      case 'ment':
        if (Math.random() < 0.5) plus(-12);
        break;
      case 'fouille':
        if (humeur(h) === 'hostile' || humeur(h) === 'mefiant') {
          const n = donneUn(o => metal(o));
          if (n) say(`Confisqué : ${nom(n)}`, 2.4);
        }
        plus(8);
        break;
    }
    if (h.groupe === 'PILLARD' && ['donne_eau', 'donne_nourriture', 'donne_pieces'].includes(e))
      for (const q of humans) if (q.pos.distanceTo(h.pos) < 25) (Object.assign(q, { treve: 240, colere: 0 }), q.faits.add('treve'));
    return null;
  }
  function choisit(k) {
    const { h, d } = parle,
      [, e, rp] = d[5][k],
      non = effet(h, e);
    if (!parle) return;
    if (['combat', 'fuite'].includes(e) || h.fuit > 0 || h.colere > 0) {
      say(`${N1(h)} : ${non || rp}`, 3.2);
      return fin();
    }
    if (parle.quand === 'adieu') {
      say(`${N1(h)} : ${rp}`, 3);
      return fin();
    }
    const vend = ['achete', 'vend'].includes(e);
    panneau(
      oriente(non || rp, parle.v),
      [vend ? 'VOIR' : h.file[0] === 'travail' && G.missionsJ.offre(h) ? 'DU TRAVAIL ?' : 'AUTRE CHOSE', 'ADIEU'],
      j => {
        if (j) return Math.random() < 0.5 && dit(h, 'adieu') ? 0 : fin();
        if (vend) return commerce(h);
        if (h.file[0] === 'travail' && dit(h, h.file.shift())) return;
        if (humeur(h) === 'ami' && ragot(h)) return;
        while (h.file.length) if (dit(h, h.file.shift())) return;
        if (!dit(h, 'adieu')) fin();
      },
    );
  }

  // Un ami raconte le secret d'un autre
  const sus = new Set();
  // Ce qui se dit au comptoir ou au camp, vrai ou pas
  const rumeur = h => {
    const L = RAGOTS.filter(q => q[1] === h.groupe && q[0] !== N1(h) && !dits.has(q[2]));
    if (!L.length) return null;
    const q = L[(Math.random() * L.length) | 0];
    dits.add(q[2]);
    return q[2];
  };
  const dits = new Set(),
    entendu = [];
  let murmure = 8;
  function ragot(h) {
    const L = tous.filter(q => q !== h && !q.dead && !sus.has(q.qui) && (clan(q) === clan(h) || h.groupe === 'MARCHAND'));
    if (h.ragotT > G.clock) return false;
    const on = Math.random() < 0.6 && rumeur(h);
    if (on) {
      h.ragotT = G.clock + 240;
      panneau(`On dit que... ${on}`, ['AUTRE CHOSE', 'ADIEU'], j => {
        if (j) return fin();
        while (h.file.length) if (dit(h, h.file.shift())) return;
        if (!dit(h, 'adieu')) fin();
      });
      return true;
    }
    if (!L.length) return false;
    const q = L[(Math.random() * L.length) | 0];
    h.ragotT = G.clock + 240;
    sus.add(q.qui);
    q.n ||= 1;
    panneau(`Entre nous. ${N1(q)}, ${q.metier} : ${q.secret.charAt(0).toLowerCase()}${q.secret.slice(1)}`, ['AUTRE CHOSE', 'ADIEU'], j => {
      if (j) return fin();
      while (h.file.length) if (dit(h, h.file.shift())) return;
      if (!dit(h, 'adieu')) fin();
    });
    return true;
  }

  // ---------- Commerce ----------
  const VITRINE = [
    'BANDAGE_PROPRE',
    'ATTELLE',
    'RATION',
    'VIANDE_SECHEE',
    'EAU_FILTREE',
    'CORDE',
    'TISSU',
    'CUIR',
    'VERRE',
    'VIS',
    'PILE',
    'ESSENCE',
    'COUTEAU',
    'PELLE',
    'TORCHE',
    'LAMPE',
    'GOURDE',
    'FILTRE_EAU',
    'DESINFECTANT',
    'KIT_REPARATION',
    'CLE',
    'MASQUE',
    'LUNETTES',
    'PIEGE_LACET',
  ];
  const garnit = (h, n) => {
    if (h.metier1) {
      h.stock = { ...RAYONS[h.metier1] };
      return;
    }
    h.stock = {};
    while (Object.keys(h.stock).length < n) h.stock[VITRINE[(Math.random() * VITRINE.length) | 0]] = 1 + ((Math.random() * 3) | 0);
    for (const o of h.sac0) if (o !== 'EAU') h.stock[o] = (h.stock[o] || 0) + (h.groupe === 'MARCHAND' ? 4 : 1);
    if (h.groupe === 'MARCHAND') Object.assign(h.stock, { BANDAGE_PROPRE: 4, RATION: 3 });
  };
  const RAYONS = {
    armurerie: {
      BALLES: 60,
      CARREAU: 16,
      PETOIRE: 1,
      POIVRIERE: 1,
      FUSIL_SOUDE: 1,
      TONNEAU: 1,
      ARBALETE_RECUP: 1,
      LAME_SCIE: 1,
      MASSE_PLAQUE: 1,
      PISTOLET: 2,
      FUSIL_SCIE: 1,
      CARABINE: 1,
      AUTOMATIQUE: 1,
      COUTEAU: 2,
      LANCE: 2,
      GOURDIN: 2,
      HACHETTE: 1,
      PIEGE_MACHOIRE: 2,
      VESTE_CUIR: 1,
    },
    garage: {
      ESSENCE: 5,
      KIT_REPARATION: 2,
      CLE: 2,
      TOURNEVIS: 2,
      PINCE: 1,
      VIS: 20,
      JOINT: 6,
      TUYAU: 4,
      RESSORT: 3,
      ENGRENAGE: 3,
      BATTERIE: 1,
      PANNEAU_SOLAIRE: 1,
      PILE: 5,
      CABLE: 12,
    },
    soigneur: { BANDAGE_PROPRE: 8, COMPRESSE: 4, ATTELLE: 3, GARROT: 3, DESINFECTANT: 3, BAUME: 4, KIT_SOIN: 1, INFUSION: 3 },
    bar: {
      BIERE_SABLE: 6,
      SOUPE_VILLE: 3,
      PAIN_SEC: 6,
      RATION: 6,
      VIANDE_SECHEE: 6,
      RAGOUT: 3,
      BOUILLON: 4,
      EAU_FILTREE: 8,
      EAU_BOUILLIE: 6,
      JUS_PLANTE: 4,
    },
    auberge: {
      CROCHET: 3,
      PIED_BICHE: 1,
      TORCHE: 3,
      LAMPE: 2,
      GOURDE: 2,
      BIDON: 1,
      CORDE: 4,
      TISSU: 8,
      CUIR: 5,
      MASQUE: 2,
      LUNETTES: 1,
      PIOCHE: 1,
      PELLE: 1,
    },
  };
  // Ce qu'on ne trouve qu'en ville : [bouton, prix, action qui rend un refus ou rien]
  const SERVICES = {
    soigneur: [
      'SOINS COMPLETS',
      8,
      () => {
        if (!blesse() && !C.infecte()) return 'T’as rien';
        for (const Z of Object.values(me.z)) Object.assign(Z, { s: 0, g: 0, inf: 0, b: Z.d > 4 ? 1 : 0, d: Z.perdu ? Z.d : Math.min(Z.d, 20) });
        me.sang = 100;
        C.bilan();
      },
    ],
    garage: [
      'RÉPARER ET PLEIN',
      10,
      () => {
        const pres = cars.filter(c => Math.hypot(c.root.position.x - V.C.x, c.root.position.z - V.C.z) < 45);
        if (!pres.length) return 'Amène ton engin en ville';
        for (const c of pres)
          if (c === mech) {
            for (const k in mech.hp) mech.hp[k] = PARTS[k] ? PARTS[k][1] : mech.hp[k];
            mech.bat = 1;
          } else c.fuel = 1;
      },
    ],
    bar: [
      'REPAS CHAUD',
      3,
      () => {
        if (me.faim > 90) return 'T’as pas faim';
        me.faim = 100;
        me.water = 100;
      },
    ],
    auberge: [
      'UN LIT',
      3,
      () => {
        if (me.forme > 85) return 'T’es pas fatigué';
        C.dort();
        if (!me.dodo) return true;
      },
    ],
  };
  function service() {
    const [n, p, f] = SERVICES[boutique.metier1];
    if (me.bag < p) return say(`${p} pièces, t’en as ${me.bag}`, 2);
    const h = boutique,
      non = f();
    if (non) return non !== true && say(non, 2);
    me.bag -= p;
    h.pieces += p;
    pense(h, 2);
    const on = h.metier1 === 'bar' && rumeur(h);
    if (on) say(`${N1(h)} : ${on}`, 5);
    else if (n !== 'UN LIT') say(n.charAt(0) + n.slice(1).toLowerCase() + ' : fait', 2);
    ton(700, 1100, 0.08, 0.1);
  }
  let boutique = null,
    onglet = 0,
    pg = 0,
    sel = null;
  function commerce(h) {
    // Hors de sa boutique, il ne vend pas
    if (h.metier1 && h.vie && !h.enPoste) {
      fin();
      return say(`${N1(h)} : la boutique ouvre à ${G.vieJ.ouvre(h)} h`, 3);
    }
    if (!h.stock) garnit(h, h.groupe === 'MARCHAND' ? 9 : 1);
    boutique = h;
    onglet = pg = 0;
    sel = null;
    G.appel = null;
    if (!tab.open) G.tablet();
    tab.page = 5;
  }
  const taux = h => ({ ami: 0.85, neutre: 1, mefiant: 1.25, hostile: 1.7 })[humeur(h)];
  // Les petites choses se vendent par lot, pour faire au moins une pièce
  function lot(n, achat, max) {
    const o = achat ? { n, kg: n === 'ESSENCE' ? 8 : UNITE[n] || 1 } : me.items.find(q => q.n === n),
      v = valeur(o) * (achat ? 1.35 * taux(boutique) : (boutique.aime === n ? 1.1 : boutique.deteste === n ? 0.4 : 0.7) / Math.sqrt(taux(boutique)));
    let k = n === 'BALLES' ? Math.min(10, max) : 1;
    while (v * k < 0.95 && k < max) k++;
    return { k, prix: achat ? Math.max(1, Math.round(v * k)) : Math.floor(v * k + 0.06) };
  }
  function echange() {
    const h = boutique,
      n = sel;
    if (!n) return;
    if (!onglet) {
      const { k, prix } = lot(n, true, h.stock[n]);
      if (me.bag < prix) return say(`Il te faut ${prix} pièces, t’en as ${me.bag}`, 2);
      me.bag -= prix;
      h.pieces += prix;
      if ((h.stock[n] -= k) <= 0) {
        delete h.stock[n];
        sel = null;
      }
      if (UNITE[n] && n !== 'ESSENCE') G.atelierJ.donne(n, k);
      else for (let i = 0; i < k; i++) me.items.push(n === 'ESSENCE' ? { n, kg: 8 } : objet(n));
      h.faits.add('achat');
      pense(h, 3);
    } else {
      const nb = me.items.filter(o => o.n === n).length,
        { k, prix } = lot(n, false, nb);
      if (!prix) return say('Ça vaut rien, même en lot', 1.8);
      if (h.pieces < prix) return say(`${N1(h)} n’a plus que ${h.pieces} pièces`, 2);
      for (let i = 0; i < k; i++)
        me.items.splice(
          a1(o => o.n === n),
          1,
        );
      h.stock[n] = (h.stock[n] || 0) + k;
      me.bag += prix;
      h.pieces -= prix;
      h.faits.add('vente');
      pense(h, 2);
      if (nb <= k) sel = null;
    }
    G.weigh();
    ton(700, 1100, 0.08, 0.1);
  }
  const coupe = (g, s, w) => {
    while (s.length > 3 && g.measureText(s).width > w) s = s.slice(0, -2) + '…';
    return s;
  };
  const bouton = (g, txt, zone, X, Y, W, H, s, f, on) => {
    g.fillStyle = on ? AM : BR;
    g.fillRect(X, Y, W, H);
    g.strokeStyle = f ? AM : SO;
    g.strokeRect(X + 0.5, Y + 0.5, W - 1, H - 1);
    txt(s, X + W / 2, Y + H / 2 + 6, 'center', 18, on ? BR : f ? AM : TE);
    if (f) zone(X, Y, W, H, f);
  };
  tab.boutique = (g, x, y, w, h, zone, txt) => {
    const q = boutique;
    if (!q || q.dead) {
      tab.page = 0;
      return;
    }
    const B = (...a) => bouton(g, txt, zone, ...a);
    g.imageSmoothingEnabled = false;
    txt(q.name, x + 10, y + 25, 'left', 22, HI);
    txt(`SES PIÈCES ${q.pieces}`, x + 10, y + 43, 'left', 16);
    txt(`TES PIÈCES ${me.bag}`, x + 140, y + 43, 'left', 16, HI);
    B(x + w - 82, y + 6, 74, 32, 'FERMER', () => {
      tab.page = 0;
      G.tablet();
    });
    const ow = Math.floor((w - 130) / 2);
    B(x + 8, y + 52, ow, 34, 'ACHETER', () => ((onglet = 0), (pg = 0), (sel = null)), !onglet);
    B(x + 12 + ow, y + 52, ow, 34, 'VENDRE', () => ((onglet = 1), (pg = 0), (sel = null)), !!onglet);
    const T = {};
    if (onglet) for (const o of me.items) T[o.n] = (T[o.n] || 0) + 1;
    const L = onglet ? Object.entries(T) : Object.entries(q.stock),
      col = w > 460 ? 3 : 2,
      cw = Math.floor((w - 16) / col),
      ch = 44,
      y1 = y + 92,
      par = col * Math.max(1, Math.floor((h - 92 - 66) / ch)),
      np = Math.max(1, Math.ceil(L.length / par));
    pg = clamp(pg, 0, np - 1);
    B(x + w - 106, y + 52, 30, 34, '<', pg ? () => pg-- : null);
    txt(`${pg + 1}/${np}`, x + w - 57, y + 75, 'center', 16);
    B(x + w - 38, y + 52, 30, 34, '>', pg < np - 1 ? () => pg++ : null);
    L.slice(pg * par, pg * par + par).forEach(([n, k], i) => {
      const X = x + 8 + (i % col) * cw,
        Y = y1 + ((i / col) | 0) * ch,
        p = lot(n, !onglet, k);
      g.fillStyle = sel === n ? '#7a4a1c' : '#2a1509';
      g.fillRect(X, Y, cw - 4, ch - 4);
      g.strokeStyle = sel === n ? HI : SO;
      g.strokeRect(X + 0.5, Y + 0.5, cw - 5, ch - 5);
      g.drawImage(image(n), X + 2, Y + 2);
      g.font = '15px VT323, monospace';
      txt(coupe(g, nom(n), cw - 48), X + 41, Y + 17, 'left', 15, sel === n ? HI : AM);
      txt(`x${k}`, X + 41, Y + 33, 'left', 15, TE);
      txt(p.prix ? `${p.k > 1 ? p.k + ' POUR ' : ''}${p.prix} P.` : 'RIEN', X + cw - 10, Y + 33, 'right', 15, p.prix ? HI : TE);
      zone(X, Y, cw - 4, ch - 4, () => (sel = sel === n ? null : n));
    });
    if (!L.length) txt(onglet ? 'SAC VIDE' : 'PLUS RIEN À VENDRE', x + w / 2, y1 + 40, 'center', 18);
    g.font = '16px VT323, monospace';
    const p = sel && lot(sel, !onglet, onglet ? T[sel] : q.stock[sel]),
      sv = SERVICES[q.metier1],
      lg = sv ? Math.floor((w - 20) / 2) : w - 16;
    txt(coupe(g, sel ? (OBJETS[sel].desc || '').toUpperCase() : 'TOUCHE UN OBJET', w - 20), x + 10, y + h - 50, 'left', 16);
    B(
      x + 8,
      y + h - 42,
      lg,
      34,
      sel ? `${onglet ? 'VENDRE' : 'ACHETER'} ${p.k > 1 ? p.k + ' ' : ''}: ${p.prix}` : onglet ? 'VENDRE' : 'ACHETER',
      sel ? echange : null,
      !!sel,
    );
    if (sv) B(x + 12 + lg, y + h - 42, lg, 34, `${sv[0]} : ${sv[1]}`, service);
  };
  // Page GENS : ce que chaque groupe pense de toi, et ceux que tu connais
  tab.gens = (g, x, y, s, zone, txt) => {
    txt('RÉPUTATION', x + 10, y + 24, 'left', 20, HI);
    Object.entries(rep).forEach(([c, v], i) => {
      const Y = y + 36 + i * 30,
        m = x + s / 2 + 55,
        w = s / 2 - 100;
      txt(CLANS[c], x + 10, Y + 16, 'left', 16);
      g.fillStyle = '#46240f';
      g.fillRect(m - w, Y + 6, w * 2, 9);
      g.fillStyle = v < 0 ? RG : AM;
      g.fillRect(v < 0 ? m + (w * v) / 100 : m, Y + 6, Math.abs((w * v) / 100), 9);
      g.fillStyle = HI;
      g.fillRect(m, Y + 3, 1, 15);
      txt((v > 0 ? '+' : '') + Math.round(v), x + s - 8, Y + 16, 'right', 16, v < -20 ? RG : HI);
    });
    const y1 = y + 166;
    txt('CEUX QUE TU CONNAIS', x + 10, y1, 'left', 18, HI);
    const L = tous.filter(h => h.n).sort((a, b) => b.n - a.n),
      par = Math.floor((s - 176) / 24);
    if (!L.length) txt('PERSONNE POUR L’INSTANT', x + 10, y1 + 26, 'left', 16);
    L.slice(0, par).forEach((h, i) => {
      const Y = y1 + 24 + i * 24;
      txt(h.name, x + 10, Y, 'left', 16, h.dead ? TE : AM);
      txt(h.metier.toUpperCase(), x + 90, Y, 'left', 14, TE);
      txt(
        h.dead ? 'MORT' : { ami: 'AMI', neutre: 'NEUTRE', mefiant: 'MÉFIANT', hostile: 'HOSTILE' }[humeur(h)],
        x + s - 10,
        Y,
        'right',
        16,
        h.dead ? TE : HI,
      );
    });
  };

  // ---------- Vie de tous les jours ----------
  const but = (h, p, d = 1.5) => {
    h.t = 6;
    h.butT = G.clock;
    // Coincé contre quelque chose : un pas de côté, ou un saut discret si tu es loin
    const bouge = Math.hypot(h.pos.x - (h.ax ?? 1e9), h.pos.z - (h.az ?? 1e9));
    if (bouge > 0.35) {
      h.ax = h.pos.x;
      h.az = h.pos.z;
      h.bloque = 0;
    } else if (Math.hypot(h.goal[0] - h.pos.x, h.goal[1] - h.pos.z) > 1.6 && !h.arret) h.bloque = (h.bloque || 0) + 0.4;
    if (h.cote > 0) {
      h.cote -= 0.4;
      return;
    }
    if (h.bloque > 1.8) {
      const a = Math.atan2(h.goal[1] - h.pos.z, h.goal[0] - h.pos.x) + (Math.random() < 0.5 ? 1.5 : -1.5);
      if (h.bloque > 7 && h.pos.distanceTo(me.p) > 14) {
        h.pos.x += Math.cos(a) * 3;
        h.pos.z += Math.sin(a) * 3;
        h.pos.y = ground(h.pos.x, h.pos.z);
        h.bloque = 0;
        h.ch = null;
      }
      h.goal = [h.pos.x + Math.cos(a) * 3, h.pos.z + Math.sin(a) * 3];
      h.cote = 1.6;
      return;
    }
    // Long trajet : on contourne les rochers et les ruines
    if (Math.hypot(p.x - h.pos.x, p.z - h.pos.z) > 14) {
      if (!h.ch?.length || Math.hypot(p.x - h.vers.x, p.z - h.vers.z) > 6) {
        h.ch = G.trajet(h.pos.x, h.pos.z, p);
        h.vers = { x: p.x, z: p.z };
      }
      while (h.ch?.length > 1 && Math.hypot(h.ch[0][0] - h.pos.x, h.ch[0][1] - h.pos.z) < 5) h.ch.shift();
      if (h.ch?.length > 1) {
        h.goal = [...h.ch[0]];
        return;
      }
    }
    h.ch = null;
    const a = rnd(0, 6.28);
    h.goal = [p.x + Math.cos(a) * d * Math.random(), p.z + Math.sin(a) * d * Math.random()];
  };
  function emploi(h) {
    if (h.compagnon && !h.ordre) {
      if (G.vieJ.suitIci(h)) return;
      // Il te colle aux talons, et court si tu prends de l'avance
      const d = h.pos.distanceTo(me.p);
      h.court = d > 7;
      return but(h, d > 3.4 ? me.p : h.pos, d > 3.4 ? 1.4 : 0.1);
    }
    if (h.vie !== undefined && !h.ordre) return;
    if (h.ordre) {
      h.court = true;
      return but(h, h.ordre, 0.5);
    }
    if (h.role === 'geolier') {
      // À son bureau, avec un tour dehors de temps en temps : c'est le moment d'agir
      const l = h.chez,
        dehors = !h.dort && G.clock % 75 > 50,
        d = Math.hypot(h.pos.x - l.poste.x, h.pos.z - l.poste.z);
      if (!dehors && d < 0.8) h.yaw = l.a + Math.PI + 0.9;
      return but(h, dehors ? l.tour : l.poste, 0.2);
    }
    if (h.role === 'patrouille') {
      h.etape ??= 0;
      const p = h.ronde[h.etape % h.ronde.length];
      if (Math.hypot(p.x - h.pos.x, p.z - h.pos.z) < 2.5) h.etape++;
      return but(h, h.ronde[h.etape % h.ronde.length], 0.8);
    }
    const nuit = climat.night > 0.5,
      l = h.chez;
    h.leader = null;
    if (h.suit && !h.suit.dead) return but(h, h.suit.pos, 3);
    if (h.role === 'cueille' && !nuit) {
      // Va vers une plante, la cueille, revient au camp
      if (h.sac1) {
        if (h.pos.distanceTo(l.p) < 6) h.sac1 = 0;
        else return but(h, l.p, 4);
      }
      const q = (h.vise ||= G.natureJ.spots.filter(s => s.t <= 0 && s.p.distanceTo(l.p) < 75).sort(() => Math.random() - 0.5)[0]);
      if (!q || q.t > 0) h.vise = null;
      else if (Math.hypot(q.p.x - h.pos.x, q.p.z - h.pos.z) < 1.8) {
        G.natureJ.prend(q);
        h.sac1 = 1;
        h.vise = null;
      } else return but(h, q.p, 0.5);
      return but(h, l.p, 4);
    }
    if (h.role === 'route') {
      const R = (h.route ||= [etal.p, camp.p, V3(SPAWN.x + 6, 0, SPAWN.z + 4), V3(20, 0, -60), V3(8, 0, -166), V3(20, 0, -60)]);
      h.etape ??= 0;
      const p = R[h.etape % R.length];
      if (Math.hypot(p.x - h.pos.x, p.z - h.pos.z) < 7) {
        if ((h.pause = (h.pause ?? 60) - 0.4) < 0) {
          h.etape++;
          h.pause = 60;
        }
      } else if (nuit && h.pos.distanceTo(camp.p) < 60) return but(h, camp.p, 5);
      return but(h, R[h.etape % R.length], 4);
    }
    if (h.role === 'etal') return but(h, l.en(0, 1.5), 0.5);
    if (h.role === 'boutique') {
      // Derrière son comptoir, jamais dessus
      const d = Math.hypot(h.pos.x - l.poste.x, h.pos.z - l.poste.z);
      if (d < 2.4 && (d > 0.6 || h.pos.y > ground(h.pos.x, h.pos.z) + 0.3)) h.pos.set(l.poste.x, ground(l.poste.x, l.poste.z), l.poste.z);
      return but(h, l.poste, 0.2);
    }
    if (h.role === 'vigile') return but(h, l.p, 1.2);
    if (h.role === 'flane') {
      // D'une boutique à l'autre, autour du feu la nuit
      if (h.t > 0 && Math.hypot(h.goal[0] - h.pos.x, h.goal[1] - h.pos.z) > 1.4) {
        h.t = 6;
        return but(h, h.la || V.C, 0.6);
      }
      if ((h.pause = (h.pause ?? 6) - 0.4) > 0) return;
      h.pause = rnd(6, 24);
      const L = Object.values(sh);
      h.la = nuit ? V.C.clone().add(V3(rnd(-3, 3), 0, rnd(-1, 4))) : Math.random() < 0.6 ? L[(Math.random() * L.length) | 0].en(0, -6) : V.rnd();
      return but(h, h.la, 0.6);
    }
    if (h.role === 'prie') return but(h, l.en(0, 3.6), 0.6);
    if (h.role === 'preche' && !nuit) {
      h.etape ??= 0;
      const p = [cube.p, camp.p, cube.p, etal.p][h.etape % 4];
      if (Math.hypot(p.x - h.pos.x, p.z - h.pos.z) < 9 && (h.pause = (h.pause ?? 80) - 0.4) < 0) {
        h.etape++;
        h.pause = 80;
      }
      return but(h, p, 8);
    }
    if (h.t < 0) but(h, l.p, h.role === 'controle' ? 22 : 6);
  }
  // Est-ce que l'œil de h voit h2 ?
  const ligne = (h, c) => {
    haut.copy(c.center).sub(h.headP);
    const d = haut.length();
    return d < 34 && !G.cast(h.headP, haut.divideScalar(d), d - 0.6);
  };
  function maj(dt) {
    for (const l of lieux) {
      l.caisse -= dt;
      if (l.maille && l.type === 'DECOR') l.maille.visible = l.p.distanceTo(me.p) < 140;
      if (l.pris > 0 && (l.pris -= dt) <= 0) l.vides = null;
      if (!l.vu && l.p.distanceTo(me.p) < (l.q ? 11 : 55)) {
        l.vu = true;
        say(l.q ? l.q.histoire : { CAMP: 'Un camp de nomades', ETAL: 'Un marchand', CUBE: 'Un cube noir. Des gens autour' }[l.type], l.q ? 4 : 2.6);
      }
    }
    for (let i = bruits.length - 1; i >= 0; i--) {
      const b = bruits[i];
      if ((b.t -= dt) > 0) continue;
      bruits.splice(i, 1);
      if (b.t > -0.9 && b.c) reput(b.c, b.d);
      if (b.t > -0.9 && b.police) G.policeJ.recu(b);
    }
    if (parle && (parle.h.dead || G.appel?.gens !== parle.h || parle.h.pos.distanceTo(me.p) > 7) && !(tab.open && boutique === parle.h)) fin();
    if (tab.page === 5 && !tab.open) tab.page = 0;
    if (boutique && !tab.open) boutique = null;
    // Une phrase en passant près de quelqu'un, jamais par-dessus un autre message
    if ((murmure -= dt) <= 0 && !parle && !tab.open && G.msg.t <= 0) {
      murmure = 2;
      const h = tous.find(h => !h.dead && !h.off && !h.dort && h.pos.distanceTo(me.p) < 7);
      if (h) {
        const m = h.colere > 0 ? ['combat'] : [climat.night > 0.5 ? 'nuit' : 'jour', 'travail', 'repas'];
        if (h.colere <= 0 && me.temp > 33) m.push('chaud');
        if (h.colere <= 0 && me.temp < 8) m.push('froid');
        const L = AMBIANCE.filter(q => q[0] === h.groupe && m.includes(q[1]) && !entendu.includes(q[2]));
        if (L.length) {
          const q = L[(Math.random() * L.length) | 0];
          entendu.push(q[2]);
          if (entendu.length > 12) entendu.shift();
          say(`${N1(h)} : ${q[2]}`, 3.4);
          murmure = rnd(18, 40);
        }
      }
    }
    let aide = null,
      ad = 55;
    for (const h of tous) {
      h.arret = parle?.h === h || boutique === h || G.iaJ?.h === h;
      if (h.dead || h.off) continue;
      if (h.perdu) {
        // Quelqu'un d'autre a pris sa place
        h.perdu = false;
        identite(h, personne(h.groupe, h.sorte));
      }
      h.colere = Math.max(0, h.colere - dt);
      h.treve = Math.max(0, h.treve - dt);
      h.repos -= dt;
      h.fuit -= dt;
      if (h.fuit > 0) {
        h.state = 'ronde';
        h.cible = null;
        h.shots = 0;
      }
      h.tic = (h.tic ?? Math.random()) - dt;
      if (h.tic > 0) continue;
      h.tic = 0.4;
      const d = h.pos.distanceTo(me.p);
      if (h.civil && h.state === 'ronde') {
        if (h.fuit > 0) {
          const x = h.pos.x - me.p.x,
            z = h.pos.z - me.p.z,
            l = Math.hypot(x, z) || 1;
          h.goal = [h.pos.x + (x / l) * 20, h.pos.z + (z / l) * 20];
          h.t = 3;
          h.court = true;
          continue;
        }
        h.court = false;
        if (me.down && !me.ko && !me.dead && !h.arret && note(h) > -12 && h.repos < 0 && d < ad) {
          ad = d;
          aide = h;
        }
        if (h.vient > 0 && !me.down && !G.car.on && !me.dead) {
          h.vient -= 0.4;
          if (d < 3) {
            h.vient = 0;
            if (!G.appel && !tab.open) aborde(h);
          } else but(h, me.p, 0.5);
          continue;
        }
        emploi(h);
        // L'inquisiteur contrôle, le prêcheur prêche. Pas trop souvent
        if ((h.role === 'controle' || h.role === 'preche') && d < 30 && h.repos < -20 && !G.car.on && !parle && !G.appel && Math.random() < 0.06) {
          h.vient = 14;
          h.repos = 200;
        }
      }
      // Bagarres entre groupes, seulement quand tu es dans le coin et hors mode test
      if (h.cible && (h.cible.dead || cfg.foes || h.cible.pos.distanceTo(h.pos) > 50)) {
        h.cible = null;
        h.state = 'ronde';
        h.shots = 0;
      }
      if (!cfg.foes && !h.cible && d < 120 && h.state === 'ronde' && h.courage >= 3 && !h.arret)
        for (const q of tous)
          if (q !== h && !q.dead && !q.off && GUERRE[clan(h)].includes(clan(q)) && q.pos.distanceTo(h.pos) < 28 && ligne(h, q)) {
            h.cible = q;
            h.state = 'alerte';
            h.t = 0.4;
            break;
          }
    }
    if (aide) {
      but(aide, me.p, 0.3);
      aide.court = true;
      if (ad < 2.8 && !G.appel) aborde(aide);
    }
    if (G.marksT > G.clock) return;
    G.marksT = G.clock + 1;
  }
  const regarde = see => {
    for (const l of decors) {
      if (l.pris > 0 || l.p.distanceTo(me.p) > 12) continue;
      l.q.butin.forEach(([q, o], i) => {
        if (l.vides?.has(i)) return;
        const p = l.en(q[0], q[2]);
        see(p.x, p.y + q[1], p.z, 0.4, 3, { id: 'butin', l, i, s: 'Fouiller' });
      });
    }
    for (const h of tous)
      if (!h.dead && !h.off && h.root.visible && h.state === 'ronde' && !(h.fuit > 0)) {
        const pres = h.pos.distanceTo(me.p) < 2.6 && me.crouch && h.civil && !(h.pocheT > G.clock) && (h.dort || dos(h));
        see(
          h.center.x,
          h.center.y + 0.15,
          h.center.z,
          0.45,
          3.4,
          pres ? { id: 'poche', h, s: 'Faire les poches' } : { id: 'gens', h, s: h.dort ? `Réveiller ${N1(h)}` : `Parler à ${N1(h)}` },
        );
      }
    const e = etal.en(3.1, 0.6),
      c = camp.en(1.4, -2.8);
    if (etal.caisse <= 0) see(e.x, e.y + 1, e.z, 0.6, 3, { id: 'voler', l: etal, s: 'Voler le marchand' });
    if (camp.caisse <= 0) see(c.x, c.y + 0.3, c.z, 0.4, 3, { id: 'voler', l: camp, s: 'Voler le camp' });
  };
  function butin(l, i) {
    (l.vides ||= new Set()).add(i);
    const L = l.q.butin[i][1];
    for (const n of L)
      n === 'EAU' ? (me.water = Math.min(100, me.water + 30)) : UNITE[n] ? G.atelierJ.donne(n, n === 'ESSENCE' ? 10 : 4) : me.items.push(objet(n));
    if (l.q.danger > 1 && Math.random() < 0.5) G.atelierJ.donne('BALLES', 5);
    if (l.vides.size >= l.q.butin.length) l.pris = 1500;
    G.weigh();
    say('Trouvé : ' + L.map(n => nom(n).toLowerCase()).join(', '), 2.6);
    snd(600, 0.8, 0.25, 0.35);
    G.noise(7);
  }
  function vole(l) {
    l.caisse = 500;
    const L = l === etal ? ['ESSENCE', 'BANDAGE_PROPRE', 'CORDE', 'PILE', 'VERRE'] : ['RATION', 'VIANDE_SECHEE', 'TISSU', 'CUIR', 'CORDE'],
      p = [];
    for (let i = 0; i < 3; i++) p.push(L[(Math.random() * L.length) | 0]);
    for (const n of p) me.items.push(n === 'ESSENCE' ? { n, kg: 8 } : objet(n));
    G.weigh();
    snd(420, 0.8, 0.2, 0.3);
    G.noise(6);
    const V = civils.find(h => h.chez === l && !h.dead) || null;
    // La victime compte aussi si elle regarde
    if (V && voit(V, me.p)) {
      V.temoin = 'vol';
      V.faits.add('vol');
      pense(V, -30);
    }
    const n = crimeVol(V);
    setTimeout(() => say('Volé : ' + [...new Set(p)].map(n => nom(n).toLowerCase()).join(', '), 2.4), n ? 2600 : 0);
  }
  function crimeVol(V) {
    const T = tous.filter(h => !h.dead && !h.off && h.root.visible && voit(h, me.p));
    for (const h of T) {
      const sien = V && clan(h) === clan(V);
      h.temoin = 'vol';
      if (h !== V) pense(h, sien ? -20 : -6);
      if (sien) h.faits.add('vol');
      bruits.push({
        h,
        c: V ? clan(V) : 'NOMADE',
        quoi: 'vol',
        d: (sien ? -10 : -5) * (h === T[0] ? 1 : 0.3),
        t: garde(h) ? 3 : 25,
        police: G.policeJ?.signale('vol', h),
      });
    }
    say(T.length ? (T.length > 1 ? `${T.length} personnes t’ont vu` : `${N1(T[0])} t’a vu`) : 'Personne n’a rien vu', 2.4);
    return T.length;
  }
  tab.reperes = () => lieux.filter(l => l.vu).map(l => l.mark);

  // ---------- Sauvegarde ----------
  const range = () => ({
    rep: { ...rep },
    pris: [...pris],
    sus: [...sus],
    lieux: lieux.map(l => [l.vu ? 1 : 0, Math.round(Math.max(0, l.caisse)), Math.round(l.pris || 0), [...(l.vides || [])]]),
    qui: tous.map(h => [h.qui, Math.round(h.op), h.n, [...h.faits], h.temoin, h.pieces, h.stock, Math.round(h.treve), h.perdu ? 1 : 0, [...h.vu1]]),
  });
  // Ce qu'on trouve sur lui
  const poches = h => h.sac0?.filter(n => n !== 'EAU') || [];
  function reprend(d) {
    fin();
    sus.clear();
    for (const i of d?.sus || []) sus.add(i);
    bruits.length = 0;
    Object.assign(rep, DEPART);
    if (!d) return;
    for (const c in rep) if (Number.isFinite(d.rep?.[c])) rep[c] = clamp(d.rep[c], -100, 100);
    if (Array.isArray(d.pris)) {
      pris.clear();
      for (const i of d.pris) if (HABITANTS[i]) pris.add(i);
    }
    (d.lieux || []).forEach(
      (q, i) =>
        lieux[i] &&
        ((lieux[i].vu = !!q[0]),
        (lieux[i].caisse = +q[1] || 0),
        (lieux[i].pris = +q[2] || 0),
        (lieux[i].vides = Array.isArray(q[3]) && q[3].length ? new Set(q[3]) : null)),
    );
    (d.qui || []).forEach((q, i) => {
      const h = tous[i];
      if (!h || !Array.isArray(q) || HABITANTS[q[0]]?.[0] !== h.groupe) return;
      identite(h, q[0]);
      h.op = clamp(+q[1] || 0, -100, 100);
      h.n = +q[2] || 0;
      h.faits = new Set(Array.isArray(q[3]) ? q[3] : []);
      h.temoin = ['vol', 'meurtre'].includes(q[4]) ? q[4] : null;
      h.pieces = clamp(+q[5] || 0, 0, 999);
      h.stock = q[6] && typeof q[6] === 'object' ? Object.fromEntries(Object.entries(q[6]).filter(([n, k]) => OBJETS[n] && k > 0)) : null;
      h.treve = clamp(+q[7] || 0, 0, 240);
      h.perdu = !!q[8];
      h.vu1 = new Set(Array.isArray(q[9]) ? q[9] : []);
    });
  }
  // Nouveau personnage : personne ne te connaît
  function oublie() {
    fin();
    bruits.length = 0;
    Object.assign(rep, DEPART);
    G.policeJ?.oublie();
    G.missionsJ?.oublie();
    G.iaJ?.oublie();
    for (const h of tous) Object.assign(h, { op: 0, n: 0, faits: new Set(), vu1: new Set(), colere: 0, treve: 0, temoin: null });
  }
  const F = {
    ouvre,
    voit,
    crimeVol,
    N1,
    clan,
    garnit,
    butin,
    decors,
    service,
    poches,
    sus,
    ragot,
    rep,
    civils,
    tous,
    lieux,
    camp,
    etal,
    cube,
    humeur,
    hostile,
    note,
    aborde,
    dit,
    choisit,
    commerce,
    echange,
    coup,
    mort,
    touche,
    crime,
    vole,
    maj,
    regarde,
    range,
    reprend,
    oublie,
    effet,
    pense,
    reput,
    ligne,
    bruits,
    valeur,
    fin,
    lot,
    choix: n => (sel = n),
    onglet: n => (onglet = n),
    parle: () => parle,
  };
  partage(G, {
    get gensJ() {
      return F;
    },
  });
}
