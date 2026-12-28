// La vie de la ville : où chacun va, à quelle heure, et ce qu'il y fait
import RAPIER from 'rapier';
import { clamp, rnd, V3, cfg, partage } from './base.js';
import { seul } from './mobilier.js';
import { FOYERS, SEMAINE, programme } from './semaine.js';
import { PORTES } from './ville.js';

const PAS = 0.24, // une case
  DEMI = 62, // la grille couvre la ville et les maisons autour
  N = Math.round((DEMI * 2) / PAS);

export function vie(G) {
  const { phys, me, climat, villeJ: V, gensJ, say } = G,
    C = V.C,
    ground = V.sol,
    sh = V.shops,
    { civils, N1, voit, pense } = gensJ;

  // ---------- Se déplacer : portes, meubles et murs compris ----------
  let libre = null;
  const cx = i => C.x - DEMI + (i % N) * PAS + PAS / 2,
    cz = i => C.z - DEMI + Math.floor(i / N) * PAS + PAS / 2,
    id = (x, z) => {
      const i = Math.floor((x - C.x + DEMI) / PAS),
        j = Math.floor((z - C.z + DEMI) / PAS);
      return i < 0 || j < 0 || i >= N || j >= N ? -1 : j * N + i;
    };
  function carte() {
    libre = new Uint8Array(N * N);
    const f = new RAPIER.Cylinder(0.42, 0.17),
      rot = { x: 0, y: 0, z: 0, w: 1 },
      mur = c => c.shapeType() !== 6 && !c.parent();
    // On ne teste que ce qui est près d'un obstacle, le reste est libre
    const doute = new Uint8Array(N * N);
    phys.colliders.forEach(c => {
      if (!mur(c)) return;
      const p = c.translation(),
        h = c.halfExtents?.() || { x: 3, y: 3, z: 3 },
        r = Math.hypot(h.x, h.y, h.z) + 0.5;
      if (Math.abs(p.x - C.x) > DEMI + r || Math.abs(p.z - C.z) > DEMI + r) return;
      const i0 = Math.max(0, Math.floor((p.x - r - C.x + DEMI) / PAS)),
        i1 = Math.min(N - 1, Math.ceil((p.x + r - C.x + DEMI) / PAS)),
        j0 = Math.max(0, Math.floor((p.z - r - C.z + DEMI) / PAS)),
        j1 = Math.min(N - 1, Math.ceil((p.z + r - C.z + DEMI) / PAS));
      for (let j = j0; j <= j1; j++) doute.fill(1, j * N + i0, j * N + i1 + 1);
    });
    libre.fill(1);
    for (let k = 0; k < N * N; k++) {
      if (!doute[k]) continue;
      const x = cx(k),
        z = cz(k);
      libre[k] = phys.intersectionWithShape({ x, y: ground(x, z) + 1.13, z }, rot, f, undefined, undefined, undefined, undefined, mur) ? 0 : 1;
    }
    // Ce qui n'est pas relié à la place ne compte pas
    const pile = [id(C.x + 3, C.z + 12)],
      ok = new Uint8Array(N * N);
    ok[pile[0]] = 1;
    while (pile.length) {
      const k = pile.pop(),
        i = k % N;
      for (const q of [i ? k - 1 : -1, i < N - 1 ? k + 1 : -1, k - N, k + N])
        if (q >= 0 && q < N * N && libre[q] && !ok[q]) {
          ok[q] = 1;
          pile.push(q);
        }
    }
    libre.set(ok);
    // Cases à côté d'un mur : praticables, mais on préfère le milieu
    const c = libre.slice();
    for (let k = N; k < N * N - N; k++) if (c[k] && !(c[k - 1] && c[k + 1] && c[k - N] && c[k + N])) libre[k] = 2;
  }
  const proche = k => {
    if (k < 0) return -1;
    if (libre[k]) return k;
    for (let r = 1; r < 11; r++) {
      let b = -1,
        m = 1e9;
      for (let j = -r; j <= r; j++)
        for (let i = -r; i <= r; i++) {
          const q = k + j * N + i,
            d = i * i + j * j;
          if (q >= 0 && q < N * N && libre[q] && d < m) {
            m = d;
            b = q;
          }
        }
      if (b >= 0) return b;
    }
    return -1;
  };
  const gc = new Float32Array(N * N),
    de = new Int32Array(N * N),
    vu = new Int32Array(N * N),
    clos = new Int32Array(N * N);
  let tour = 0;
  // Pour passer la palissade on vise d'abord la bonne porte : bien plus court à calculer
  const portes = [0, Math.PI, ...PORTES].map(a => [C.x + Math.sin(a) * 25.6, C.z + Math.cos(a) * 25.6]),
    dans = (x, z) => Math.hypot(x - C.x, z - C.z) < 25.6;
  function trajet(x0, z0, x1, z1) {
    if (dans(x0, z0) !== dans(x1, z1)) {
      const g = portes.map(p => [Math.hypot(p[0] - x0, p[1] - z0) + Math.hypot(p[0] - x1, p[1] - z1), p]).sort((a, b) => a[0] - b[0])[0][1];
      if (Math.hypot(g[0] - x0, g[1] - z0) > 0.8 && Math.hypot(g[0] - x1, g[1] - z1) > 0.8) {
        const u = trajet1(x0, z0, ...g),
          v = u && trajet1(...g, x1, z1);
        if (v) return [...u, ...v];
      }
    }
    return trajet1(x0, z0, x1, z1);
  }
  function trajet1(x0, z0, x1, z1) {
    if (!libre) {
      const t = performance.now();
      carte();
      F.cout = performance.now() - t;
    }
    const a = proche(id(x0, z0)),
      b = proche(id(x1, z1));
    if (a < 0 || b < 0) return null;
    tour++;
    const T = [], // tas : [coût estimé, case]
      h = k => 1.35 * Math.hypot((k % N) - (b % N), ((k / N) | 0) - ((b / N) | 0));
    const met = (c, k) => {
      let i = T.push([c, k]) - 1;
      while (i) {
        const p = (i - 1) >> 1;
        if (T[p][0] <= T[i][0]) break;
        [T[p], T[i]] = [T[i], T[p]];
        i = p;
      }
    };
    const sort = () => {
      const r = T[0],
        z = T.pop();
      if (T.length) {
        T[0] = z;
        for (let i = 0; ;) {
          let l = i * 2 + 1;
          if (l >= T.length) break;
          if (l + 1 < T.length && T[l + 1][0] < T[l][0]) l++;
          if (T[i][0] <= T[l][0]) break;
          [T[l], T[i]] = [T[i], T[l]];
          i = l;
        }
      }
      return r[1];
    };
    gc[a] = 0;
    vu[a] = tour;
    de[a] = -1;
    met(h(a), a);
    let n = 0;
    while (T.length && n++ < 400000) {
      const k = sort();
      if (clos[k] === tour) continue;
      clos[k] = tour;
      if (k === b) {
        const L = [];
        for (let q = b; q >= 0; q = de[q]) L.push([cx(q), cz(q)]);
        L.reverse();
        // On coupe les zigzags quand la ligne droite est libre
        const o = [];
        for (let i = 0; i < L.length - 1;) {
          let j = Math.min(L.length - 1, i + 44);
          while (j > i + 1 && !droit(L[i], L[j])) j--;
          o.push(L[j]);
          i = j;
        }
        return o;
      }
      const i = k % N;
      for (const [dx, dz, c] of [
        [1, 0, 1],
        [-1, 0, 1],
        [0, 1, 1],
        [0, -1, 1],
        [1, 1, 1.41],
        [1, -1, 1.41],
        [-1, 1, 1.41],
        [-1, -1, 1.41],
      ]) {
        const q = k + dx + dz * N;
        if (i + dx < 0 || i + dx >= N || q < 0 || q >= N * N || !libre[q]) continue;
        if (dx && dz && (!libre[k + dx] || !libre[k + dz * N])) continue;
        const g = gc[k] + c * (libre[q] > 1 ? 1.9 : 1);
        if (vu[q] === tour && g >= gc[q]) continue;
        vu[q] = tour;
        gc[q] = g;
        de[q] = k;
        met(g + h(q), q);
      }
    }
    return null;
  }
  function droit(a, b) {
    const d = Math.hypot(b[0] - a[0], b[1] - a[1]),
      n = Math.ceil(d / 0.14);
    for (let i = 1; i < n; i++) if (libre[id(a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n)] !== 1) return false;
    return true;
  }

  // ---------- Les endroits où l'on fait quelque chose ----------
  // t : genre, p : place, a : où on regarde, g : geste
  const lieux = [],
    versLe = (p, q) => Math.atan2(-(q.x - p.x), -(q.z - p.z));
  const ici = (x, z) => V3(C.x + x, 0, C.z + z);
  function met(t, p, vers, g, o = {}) {
    p.y = ground(p.x, p.z);
    lieux.push({ t, p, a: typeof vers === 'number' ? vers : versLe(p, vers), g, ...o });
  }
  const ASSIS = { assis: 1, y: 0 };
  {
    const feu = ici(0, 1);
    for (const [x, z] of [
      [0, 3.5],
      [1.9, 2.7],
      [-1.9, 2.6],
      [1.5, -1.2],
      [-1.4, -1.2],
    ])
      met('feu', ici(x, z), feu, 'Sitting_Idle_Loop', { ...ASSIS, cause: 1 });
    const b = sh.bar;
    met('bar', b.en(-2.75, -2.1), b.en(-2.75, 0), 'Sitting_Idle_Loop', { ...ASSIS, cause: 1 });
    met('bar', b.en(-2.75, -0.3), b.en(-2.75, -2), 'Sitting_Idle_Loop', { ...ASSIS, cause: 1 });
    met('bar', b.en(1.85, -1.2), b.en(4, -1.2), 'Sitting_Idle_Loop', { ...ASSIS, cause: 1 });
    met('bar', b.en(3.6, -1.2), b.en(1, -1.2), 'Sitting_Idle_Loop', { ...ASSIS, cause: 1 });
    met('bar', b.en(-0.7, 0.85), b.en(-0.7, 3), 'Idle_Talking_Loop');
    met('bar', b.en(0.8, 0.85), b.en(0.8, 3), 'Idle_Loop');
    const T = ici(9.6, 7.4);
    for (const [x, z] of [
      [8.7, 8],
      [10.6, 6.8],
      [9, 6.3],
    ])
      met('table', ici(x, z), T, 'Sitting_Idle_Loop', { ...ASSIS, cause: 1 });
    met('cuisine', ici(9.7, 4.1), ici(10.4, 4.6), 'Fixing_Kneeling');
    met('cuisine', ici(11.4, 5.7), ici(12.4, 5.3), 'Interact');
    met('tri', ici(-9.4, 4.2), ici(-10.6, 4.2), 'PickUp_Table', { lent: 0.5 });
    met('tri', ici(-8.6, 1.4), ici(-10, 1.4), 'Interact');
    met('tri', ici(-8.7, 5.2), ici(-9.6, 5.9), 'Fixing_Kneeling');
    met('tri', ici(-9.7, 2.8), ici(-11, 2.6), 'Fixing_Kneeling');
    met('eau', ici(-6, -2.7), ici(-6, -5), 'Interact');
    met('eau', ici(-4, -5), ici(-6, -5), 'Interact');
    met('repare', sh.garage.en(1.95, 1.7), sh.garage.en(3, 2), 'Fixing_Kneeling');
    met('repare', sh.garage.en(2.6, -1.4), sh.garage.en(3.8, -1.5), 'Interact');
    met(
      'repare',
      V3(C.x + Math.sin(0.6) * 12.6, 0, C.z + Math.cos(0.6) * 12.6),
      V3(C.x + Math.sin(0.6) * 14, 0, C.z + Math.cos(0.6) * 14),
      'Fixing_Kneeling',
    );
    met(
      'repare',
      V3(C.x + Math.sin(-2.02) * 13.4, 0, C.z + Math.cos(-2.02) * 13.4),
      V3(C.x + Math.sin(-2.02) * 16, 0, C.z + Math.cos(-2.02) * 16),
      'Interact',
    );
    met('etal', ici(6.5, -3.1), ici(6.5, -5), 'Interact');
    met('etal', ici(5.4, -3.1), ici(5.4, -5), 'Idle_Loop');
    // Le nettoyage tourne un peu partout
    for (const [x, z] of [
      [4, 9],
      [-4, 10],
      [-11, -1],
      [10, -1],
      [1, -9],
      [-2, 15],
    ])
      met('balaie', ici(x, z), rnd(-3, 3), 'Interact');
    // Clients devant les comptoirs
    met('client', sh.armurerie.en(0.4, -0.1), sh.armurerie.en(0.4, 2), 'Idle_Talking_Loop');
    met('client', sh.garage.en(0.2, 1.6), sh.garage.en(0.2, 4), 'Idle_Talking_Loop');
    met('client', sh.soigneur.en(0.3, 0.9), sh.soigneur.en(0.3, 3), 'Idle_Talking_Loop');
    met('client', sh.auberge.en(0.4, -1.4), sh.auberge.en(0.4, 1), 'Idle_Talking_Loop');
    // À deux, face à face
    for (const [x, z, a] of [
      [5, 11, 0.4],
      [-6, 11, 2],
      [11, -7, 1.2],
      [-10, -9, 0],
    ]) {
      const k = lieux.length;
      met('parle', ici(x, z), ici(x + Math.sin(a), z + Math.cos(a)), 'Idle_Loop', { deux: k + 1, cause: 1 });
      met('parle', ici(x + Math.sin(a) * 1.25, z + Math.cos(a) * 1.25), ici(x, z), 'Idle_Loop', { deux: k, cause: 1 });
    }
    // Le marché, la lessive, la fête, le repas du dimanche, la veillée
    for (const [x, z, vx, vz, g] of [
      [6.5, -5.9, 6.5, -3, 'Idle_Talking_Loop'],
      [7.6, -3, 7.6, -5, 'Idle_Talking_Loop'],
      [6.6, -2.7, 6.6, -5, 'Interact'],
      [5.3, -2.8, 5.6, -5, 'Idle_Loop'],
      [11.9, -3.4, 10, -3.4, 'Idle_Talking_Loop'],
      [9.1, -2.8, 11, -2.8, 'Interact'],
      [9.1, -4, 11, -4, 'Idle_Loop'],
      [2.6, -8.6, 2.6, -6, 'Idle_Talking_Loop'],
      [3, -6, 3, -8, 'Interact'],
      [1.8, -6, 1.8, -8, 'Idle_Loop'],
    ])
      met('marche', ici(x, z), ici(vx, vz), g, { cause: g === 'Idle_Loop' ? 1 : 0 });
    for (const [x, z] of [
      [-4.2, -3.6],
      [-7.9, -3.6],
      [-8, -6.2],
      [-5.2, -7],
      [-6.9, -7],
    ])
      met('lessive', ici(x, z), ici(-6, -5), 'Fixing_Kneeling');
    const piste = sh.bar.en(0, -7.6);
    for (let i = 0; i < 7; i++) {
      const p = piste.clone().add(V3(Math.sin(i * 0.9) * 2.4, 0, Math.cos(i * 0.9) * 2.4));
      met('fete', p, piste, i % 3 === 2 ? 'Idle_Talking_Loop' : 'Dance_Loop');
    }
    for (let i = 0; i < 7; i++) {
      const u = 0.45 + i * 0.9,
        p = ici(Math.sin(u) * 4.1, 1 + Math.cos(u) * 4.1);
      met(i % 2 ? 'conte' : 'repas', p, feu, i % 3 ? 'Idle_Loop' : 'Idle_Talking_Loop', { cause: 1 });
    }
    met('conte', ici(0.2, -1.9), feu, 'Idle_Talking_Loop', { de: 'Selma' });
    for (const [x, z] of [
      [11.9, 6.9],
      [8, 5.4],
      [7.4, 7],
    ])
      met('repas', ici(x, z), T, 'Idle_Talking_Loop');
    // Les lits : la tête au fond
    const lit = (s, x, z) => met('lit', s.en(x, z - 0.05), s.a, 'Idle_Loop', { couche: 1, y: 0.62, pied: s.en(x, z - 1.3) });
    lit(sh.auberge, -3.3, 1.9);
    lieux[lieux.length - 1].de = 'Joss'; // il loue ce lit au dortoir
    // Chez eux : un lit chacun, la table, la cuisine, le pas de la porte
    for (const F1 of FOYERS) {
      const s = sh[F1.ou || F1.id],
        X = { maison: [-1.85, 1.8], maison_riche: [-3.3, 3.3] }[F1.ou] || [-2.35, 2.35, 0],
        z = { maison: 1.35, maison_riche: 2.6 }[F1.ou] || 1.65;
      F1.qui.forEach((q, i) => {
        lit(s, X[i], z);
        lieux[lieux.length - 1].de = q;
      });
      const chez = (x, z, X, Z, g, o) => met('maison', s.en(x, z), s.en(X, Z), g, { foyer: F1.id, cause: 1, ...o });
      if (F1.ou === 'maison') {
        chez(2, -1.6, 0, -1.2, 'Sitting_Idle_Loop', ASSIS);
        chez(-1.3, -1.7, -3, -1.7, 'Interact');
      } else if (F1.ou) {
        chez(0, -0.5, 0, 1, 'Sitting_Idle_Loop', ASSIS);
        chez(0, 1.7, 0, 0, 'Sitting_Idle_Loop', ASSIS);
        chez(2.7, -2, 4, -2, 'Interact');
      } else {
        chez(0.85, -1.25, 3, -1.25, 'Sitting_Idle_Loop', ASSIS);
        chez(1.75, -2.15, 1.75, 0, 'Sitting_Idle_Loop', ASSIS);
        chez(-1.75, -1.5, -3, -1.5, 'Interact');
        if (F1.qui.length > 2) chez(2.6, -1.25, 0, -1.25, 'Sitting_Idle_Loop', ASSIS);
        chez(1.6, -3.9, 1.6, -8, 'Sitting_Idle_Loop', ASSIS);
      }
    }
    met('chasse', ici(26, 72), ici(34, 84), 'Fixing_Kneeling', { loin: 1 });
    met('chasse', ici(-8, 76), ici(-8, 90), 'Idle_Loop', { loin: 1 });
    met('chasse', ici(9, 70), ici(14, 84), 'Crouch_Idle_Loop', { loin: 1 });
    met('chasse', ici(-22, 68), ici(-30, 80), 'Crouch_Idle_Loop', { loin: 1 });
  }
  // ---------- La semaine, heure par heure ----------
  const PROG = Object.fromEntries(Object.entries(SEMAINE).map(([q, p]) => [q, programme(p)])),
    // Quand tout est pris, on se rabat
    SINON = {
      bar: ['table', 'feu'],
      table: ['bar', 'feu'],
      fete: ['bar', 'feu', 'parle'],
      repas: ['table', 'feu', 'bar', 'parle'],
      conte: ['feu', 'parle'],
      marche: ['client', 'parle'],
      lessive: ['eau', 'parle'],
      tri: ['repare'],
      repare: ['tri'],
      client: ['parle', 'marche'],
      parle: ['feu', 'balaie'],
      eau: ['balaie'],
      cuisine: ['table'],
      chasse: ['tri'],
      feu: ['parle'],
    };
  function veut(h) {
    const t = (climat.hour + h.decale + 24) % 24,
      P = PROG[h.vie] || PROG.Milo;
    // Quelqu'un est en cellule : le geôlier reste
    if (h.role === 'geolier' && (G.policeJ.peine > 0 || G.policeJ.saisie)) return GARDE;
    return P[climat.jourVrai][t | 0];
  }
  const GARDE = ['poste'];
  // Prochaine heure d'ouverture d'une boutique
  const ouvre = h => {
    const P = PROG[h.vie],
      t = climat.hour | 0;
    for (let i = 1; i < 60; i++) if (P[(climat.jourVrai + (((t + i) / 24) | 0)) % 7][(t + i) % 24].includes('poste')) return (t + i) % 24;
    return 7;
  };
  const occupe = new Map(); // place : qui
  const quitte = h => {
    if (h.place && occupe.get(h.place) === h) occupe.delete(h.place);
    h.place = null;
    h.acte = null;
    h.cause = 0;
  };
  function choisit(h) {
    const T = veut(h);
    h.cle = T.join();
    if (T.includes('poste')) {
      quitte(h);
      h.enPoste = true;
      h.tenu = null;
      return service(h);
    }
    h.enPoste = false;
    h.tenu = h.gVeut = null;
    h.psx?.tient(null);
    const t0 = T[(Math.random() * T.length) | 0];
    for (const t of [t0, ...T, ...(SINON[t0] || []), 'balaie']) {
      const L = lieux.filter(l => l.t === t && !occupe.has(l) && l !== h.derniere && (!l.de || l.de === h.vie) && (!l.foyer || l.foyer === h.foyer));
      if (!L.length && t === 'lit') continue;
      if (!L.length) continue;
      // On rejoint plutôt celui qui attend quelqu'un pour parler. Sa place à soi passe avant
      const q = L.find(l => l.de) || L.find(l => l.deux !== undefined && occupe.has(lieux[l.deux])) || L[(Math.random() * L.length) | 0];
      quitte(h);
      h.place = q;
      h.derniere = q.couche || q.de ? null : q;
      occupe.set(q, h);
      h.dure = q.couche ? 1e9 : { chasse: 100, maison: 70, fete: 60, conte: 90, repas: 70, table: 60, bar: 60 }[q.t] || 40;
      h.dure *= rnd(0.7, 1.2);
      va(h, q.p, q.pied);
      return;
    }
    h.dure = 5;
  }
  const va = (h, p, pied = p) => {
    h.pied = pied;
    h.but1 = p;
    h.pas = null;
    h.acte = null;
  };

  // ---------- Rondes et postes ----------
  const RONDE = [
    [-7, 9],
    [8, 10],
    [0, 20],
    [12.5, -1],
    [9, -9],
    [0, -10.5],
    [-11.5, -7],
    [-12, 6],
    [2, 29],
    [-9, 30],
  ].map(([x, z]) => ici(x, z));
  function service(h) {
    const nuit = climat.night > 0.5;
    if (h.role === 'boutique') {
      h.tenu = h.chez.poste;
      h.regard = h.chez.a;
      h.gVeut = null;
    } else if (h.role === 'geolier') {
      const dehors = !h.dort && G.clock % 75 > 50;
      h.tenu = dehors ? h.chez.tour : h.chez.poste;
      h.regard = h.chez.a + (dehors ? 0 : 0);
      h.gVeut = dehors ? null : 'Sitting_Idle_Loop';
    } else if (h.role === 'vigile') {
      // Un poste chacun. De temps en temps, l'un traverse pour parler à l'autre ou va voir la palissade
      if (!h.tenu || (h.dure -= 0.4) < 0) {
        const s = Math.sign(h.chez.p.x - C.x),
          r = Math.random();
        h.dure = rnd(20, 55);
        if (r < 0.62) ((h.tenu = h.chez.p), (h.regard = Math.PI + rnd(-0.5, 0.5)));
        else if (r < 0.8) ((h.tenu = ici(-s * 1.4, 23)), (h.regard = versLe(h.tenu, ici(-s * 3, 23))));
        else ((h.tenu = ici(s * rnd(7, 13), rnd(17, 20))), (h.regard = rnd(-3, 3)));
        if (r >= 0.62) h.dure = rnd(9, 18);
      }
    } else if (h.role === 'patrouille') {
      // Jamais deux fois le même tour, et il s'arrête pour regarder
      if (!h.tenu || (h.arrive && (h.dure -= 0.4) < 0)) {
        const L = RONDE.filter(p => p !== h.tenu && p.distanceTo(h.pos) > 6);
        h.tenu = Math.random() < 0.18 ? sh[Math.random() < 0.5 ? 'bar' : 'armurerie'].en(0.9, -1.8) : L[(Math.random() * L.length) | 0];
        h.regard = rnd(-3.1, 3.1);
        h.dure = rnd(4, 14);
      }
    }
    if (h.but1 !== h.tenu) {
      h.arrive = false;
      va(h, h.tenu);
    }
    // Une lanterne pour ceux qui gardent la nuit
    if (h.psx && ['vigile', 'patrouille'].includes(h.role)) {
      h.lampe ||= (() => {
        const o = seul('lantern', 1.1);
        o.position.set(0, 0.1, 0);
        o.rotation.set(Math.PI, 0, 0);
        return o;
      })();
      h.psx.tient(nuit && h.state === 'ronde' ? h.lampe : null);
    }
  }

  // ---------- À chaque image ----------
  const tourne = (h, a, dt, v = 7) => {
    const d = Math.atan2(Math.sin(a - h.yaw), Math.cos(a - h.yaw));
    h.yaw += d * (1 - Math.exp(-dt * v));
  };
  function marche(h, dt) {
    const P = h.pos,
      d = (h.loin = Math.hypot(P.x - me.p.x, P.z - me.p.z)),
      place = h.place;
    h.t = 6;
    let vx = 0,
      vz = 0;
    if (h.arret && !(h.acte && (h.acte.couche || h.acte.assis))) tourne(h, versLe(P, me.p), dt);
    else if (h.arret && !h.acte?.couche) {
      // Assis : il tourne juste un peu vers toi
    } else if (h.but1 && !h.arrive) {
      h.pas ||= dansGrille(P) && dansGrille(h.but1) ? trajet(P.x, P.z, h.pied.x, h.pied.z) || [] : sortie(P, h.but1);
      const w = h.pas[0] || [h.but1.x, h.but1.z],
        X = w[0] - P.x,
        Z = w[1] - P.z,
        L = Math.hypot(X, Z);
      if (h.pas.length && L < 0.35) h.pas.shift();
      else if (!h.pas.length && L < 0.12) {
        h.arrive = true;
        h.t0 = G.clock;
        P.x = h.but1.x;
        P.z = h.but1.z;
      } else {
        // On laisse passer celui d'en face, et toi
        let v = h.compagnon ? (d > 6 ? 5.4 : 2.4) : h.train;
        const ux = X / L,
          uz = Z / L;
        if (h.pas.length)
          for (const q of [me, ...civils]) {
            if (q === h || q.dead || q.acte) continue;
            const p = q.p || q.pos,
              ax = p.x - P.x,
              az = p.z - P.z,
              r = Math.hypot(ax, az);
            if (!(r < 1.3) || r < 0.01) continue;
            const f = (ax * ux + az * uz) / r;
            if (f < 0.3) continue;
            // Un pas sur la droite
            const k = (1.3 - r) * 1.5;
            vx += -uz * k;
            vz += ux * k;
            v *= q === me ? 0.35 : 0.7;
          }
        const lib = id(P.x + vx * 0.4, P.z + vz * 0.4);
        if (lib >= 0 && libre && !libre[lib]) vx = vz = 0;
        v = Math.min(v, L * 5 + 0.35);
        vx += ux * v;
        vz += uz * v;
        tourne(h, Math.atan2(-vx, -vz), dt, 6);
      }
    } else if (h.arrive) {
      const a = place ? place.a : h.regard;
      if (a !== undefined) tourne(h, a, dt, 5);
      if (place && !h.acte) h.acte = place;
      else if (!place && h.gVeut) h.acte = { g: h.gVeut, assis: 1, y: 0 };
      else if (!place) h.acte = null;
      // Il parle si quelqu'un est assis ou debout tout près
      if (h.acte?.cause) {
        const q = Math.floor((G.clock + h.i * 3.7) / 5.3),
          autre = civils.find(o => o !== h && !o.dead && o.arrive && o.acte && o.pos.distanceTo(P) < 3.4);
        h.cause = autre && (q + h.i) % 2 ? 1 : 0;
      }
    }
    const k = 1 - Math.exp(-dt * 9);
    h.vel.x += (vx - h.vel.x) * k;
    h.vel.z += (vz - h.vel.z) * k;
    if (h.arrive || h.arret) h.vel.set(0, 0, 0);
    P.x += h.vel.x * dt;
    P.z += h.vel.z * dt;
    P.y += (ground(P.x, P.z) - P.y) * (1 - Math.exp(-dt * 12));
    h.knock.set(0, 0, 0);
    h.root.visible = d < 110;
    if (h.root.visible) {
      const av = h.bob || 0;
      h.bob = av + h.vel.length() * dt;
      if (Math.floor(av / 0.7) !== Math.floor(h.bob / 0.7) && d < 70) {
        const s = Math.floor(h.bob / 0.7) % 2 ? 0.12 : -0.12;
        h.onStep?.(P.x + Math.cos(h.yaw) * s, P.z - Math.sin(h.yaw) * s, h.yaw, 0.14, 0.3);
      }
      h.pose(dt);
    } else (h.center.copy(P).setY(P.y + 1), h.headP.copy(P).setY(P.y + 1.6));
  }
  const dansGrille = p => Math.abs(p.x - C.x) < DEMI - 1 && Math.abs(p.z - C.z) < DEMI - 1;
  // Pour la chasse : par le portail sud, puis tout droit
  function sortie(a, b) {
    const porte = [C.x, C.z + 27],
      dehors = [C.x + 2, C.z + 32];
    if (dansGrille(a)) return [...(trajet(a.x, a.z, ...dehors) || [porte, dehors]), [b.x, b.z]];
    if (dansGrille(b)) return [dehors, ...(trajet(...dehors, b.x, b.z) || [porte])];
    return [[b.x, b.z]];
  }
  const suitIci = h => dansGrille(h.pos) && dansGrille(me.p) && !h.abord;
  // Est-ce que la vie ordinaire suit son cours, ou est-ce que quelque chose le presse ?
  const tranquille = h =>
    h.vie !== undefined &&
    (!h.compagnon || suitIci(h)) &&
    !h.dead &&
    h.state === 'ronde' &&
    !h.ordre &&
    !(h.fuit > 0) &&
    !(h.vient > 0) &&
    !h.cible &&
    !(h.butT > G.clock - 0.9);
  let pret = false;
  function maj(dt) {
    if (!pret) {
      pret = true;
      if (!libre) carte();
      installe();
    }
    for (const h of civils) {
      if (h.vie === undefined || h.dead) {
        if (h.place) quitte(h);
        continue;
      }
      h.vt = (h.vt ?? Math.random() * 0.4) - dt * Math.max(1, Math.min(4, me.vite || 1));
      if (h.vt > 0) continue;
      h.vt = 0.4;
      if (!tranquille(h)) {
        // Dérangé : il repartira d'où il est
        h.pas = null;
        h.arrive = false;
        h.acte = null;
        continue;
      }
      if (h.arret) continue;
      if (h.compagnon) {
        // Il te suit par les portes et entre les meubles, sans te coller
        if (h.place) quitte(h);
        h.enPoste = false;
        h.cle = '';
        if (h.pos.distanceTo(me.p) < 3) {
          h.arrive = true;
          h.but1 = h.pos;
          h.regard = versLe(h.pos, me.p);
        } else if (h.arrive || !h.but1 || h.but1.distanceTo(me.p) > 2.4) {
          h.arrive = false;
          va(h, me.p.clone());
        }
        continue;
      }
      {
        const T = veut(h);
        if (h.enPoste && T.includes('poste')) {
          service(h);
          if (h.but1 && h.arrive && h.pos.distanceTo(h.but1) > 1) h.arrive = false;
          continue;
        }
        if (h.arrive) h.dure -= 0.4;
        // Changement d'heure : chacun finit ce qu'il fait, puis bouge
        if ((!h.place && !(h.dure > 0)) || (h.arrive && h.dure < 0) || (h.cle !== T.join() && G.clock > (h.change ||= G.clock + rnd(0.5, 9)))) {
          h.change = 0;
          h.arrive = false;
          choisit(h);
        }
      }
      if (h.but1 && h.arrive && h.pos.distanceTo(h.but1) > 1) h.arrive = false;
    }
    menace(dt);
    ferme(dt);
  }
  // Une boutique vide : on te dit quand elle ouvre
  let fm = 0;
  function ferme(dt) {
    if ((fm -= dt) > 0) return;
    fm = 1;
    for (const h of civils) {
      if (h.role !== 'boutique' || h.dead) continue;
      const d = Math.hypot(h.chez.p.x - me.p.x, h.chez.p.z - me.p.z);
      if (d > 14) h.prevenu = false;
      if (d < 6.5 && !h.prevenu && !h.enPoste && G.msg.t <= 0) {
        h.prevenu = true;
        say(`Fermé. ${N1(h)} ouvre à ${ouvre(h)} h`, 3);
      }
    }
  }
  // Nouveau départ : chacun est déjà à sa place, pas en train d'y aller
  function installe() {
    for (const h of civils) {
      if (h.vie === undefined || h.dead) continue;
      choisit(h);
      if (!h.but1) continue;
      h.pos.copy(h.but1).setY(ground(h.but1.x, h.but1.z));
      h.arrive = true;
      h.dure = rnd(4, 50);
    }
  }

  // ---------- Arme au poing en ville ----------
  let men = 0,
    dit = 0,
    mt = 0;
  function menace(dt) {
    if ((mt -= dt) > 0) return;
    mt = 0.4;
    const sortie = !F.calme && G.armed() && !G.car.on && V.dedans(me.p) && !(G.policeJ.peine > 0);
    if (!sortie) {
      if (dit && men > 0 && !G.armed()) say('C’est mieux. Bienvenue', 2.2);
      dit = 0;
      men = Math.max(0, men - 1.2);
      return;
    }
    // Ceux que tu vises prennent peur
    if (me.aim || G.inp.fire) {
      const q = G.target(G.cam.position, G.fwd, 14, 0.4)?.r;
      if (q?.civil && !q.dead && !(q.peurT > G.clock)) {
        q.peurT = G.clock + 20;
        pense(q, -8);
        if (q.psx && q.sansArme) {
          q.fuit = 7;
          say(`${N1(q)} : pose ça ! Au secours !`, 2.4);
        }
        men += 4;
      }
    }
    if (G.policeJ.prime >= G.policeJ.SEUIL) return;
    const g = civils
      .filter(h => ['vigile', 'patrouille', 'geolier'].includes(h.role) && !h.dead && !h.dort && h.pos.distanceTo(me.p) < 18 && voit(h, me.p))
      .sort((a, b) => a.pos.distanceTo(me.p) - b.pos.distanceTo(me.p))[0];
    if (!g) return;
    men += 0.4;
    g.regard = versLe(g.pos, me.p);
    if (dit < 1) {
      dit = 1;
      say(`${N1(g)} : range ton arme. Ici on se balade pas avec`, 4);
      G.blah();
    } else if (dit < 2 && men > 8) {
      dit = 2;
      say(`${N1(g)} : dernière fois. Range ça, ou on te tombe dessus`, 4);
      G.blah();
    } else if (dit < 3 && men > 15) {
      dit = 3;
      say(`${N1(g)} : attrapez-le !`, 3);
      G.policeJ.ajoute(6, false);
      G.policeJ.alerte();
      if (!cfg.foes) for (const h of civils) if (['vigile', 'patrouille'].includes(h.role) && !h.dead) h.colere = 40;
    }
  }

  const F = {
    suitIci,
    calme: false, // pour les essais
    maj,
    marche,
    tranquille,
    installe,
    trajet,
    lieux,
    occupe,
    veut,
    ouvre,
    PROG,
    get libre() {
      return libre;
    },
    get menace() {
      return men;
    },
  };
  partage(G, {
    get vieJ() {
      return F;
    },
  });
}
