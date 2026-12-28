// Chemin du robot : une grille de ce qui bloque, le plus court passage, puis un cap à suivre
import RAPIER from 'rapier';
import { ground, LIMIT } from './world.js';
import { partage } from './base.js';

const C = 3, // mètres par case
  N = Math.ceil((LIMIT * 2) / C),
  L = N * N;

export function chemin(G) {
  const { phys, mech, buggy, moto } = G;
  const id = (x, z) => {
      const i = Math.floor((x + LIMIT) / C),
        j = Math.floor((z + LIMIT) / C);
      return i < 0 || j < 0 || i >= N || j >= N ? -1 : j * N + i;
    },
    cx = k => (k % N) * C + C / 2 - LIMIT,
    cz = k => Math.floor(k / N) * C + C / 2 - LIMIT;
  let prix = null, // 0 : bloqué, sinon coût de la case
    alt = null; // hauteur du sol
  // Monter raide coûte du temps, descendre non
  const raide = p => (p > 0.45 ? (p - 0.45) * 9 : 0);
  function carte() {
    prix = new Float32Array(L);
    alt = new Float32Array(L);
    const rot = { x: 0, y: 0, z: 0, w: 1 },
      gros = new RAPIER.Cylinder(1.5, 2.1),
      large = new RAPIER.Cylinder(1.5, 3.6),
      mur = c => c.shapeType() !== 6 && !c.parent();
    for (let k = 0; k < L; k++) {
      const x = cx(k),
        z = cz(k);
      if (Math.hypot(x, z) > LIMIT - 4) continue;
      const y = (alt[k] = ground(x, z)),
        p = { x, y: y + 2.5, z },
        s = Math.max(Math.abs(ground(x + 1.5, z) - ground(x - 1.5, z)), Math.abs(ground(x, z + 1.5) - ground(x, z - 1.5))) / 3;
      const T = (f, q) => phys.intersectionWithShape(q, rot, f, undefined, undefined, undefined, undefined, mur);
      if (T(gros, p)) continue;
      prix[k] = 1 + s * 0.5 + (T(large, p) ? 3 : 0);
    }
  }
  const gene = new Map(); // cases où il est resté coincé, avec l'heure
  const cout = (k, but) => {
    if (!prix[k]) return 0;
    let c = prix[k];
    const t = gene.get(k);
    if (t !== undefined) {
      if (G.clock < t) c += 14;
      else gene.delete(k);
    }
    for (const v of [buggy, moto]) {
      const p = v.root.position;
      if (Math.hypot(p.x - cx(k), p.z - cz(k)) < 4.2 && Math.hypot(p.x - but.x, p.z - but.z) > 3) c += 12;
    }
    return c;
  };
  const libre = k => {
    if (k >= 0 && prix[k]) return k;
    for (let r = 1; r < 14; r++) {
      let b = -1,
        m = 1e9;
      for (let j = -r; j <= r; j++)
        for (let i = -r; i <= r; i++) {
          const q = k + j * N + i;
          if (q < 0 || q >= L || !prix[q]) continue;
          const d = i * i + j * j;
          if (d < m) {
            m = d;
            b = q;
          }
        }
      if (b >= 0) return b;
    }
    return -1;
  };
  const g = new Float32Array(L),
    de = new Int32Array(L),
    vu = new Int32Array(L),
    fini = new Int32Array(L);
  let tour = 0;
  function cherche(a, b, but) {
    tour++;
    const tas = [],
      h = k => Math.hypot(cx(k) - cx(b), cz(k) - cz(b)) / C;
    const met = (k, f) => {
      let i = tas.push([f, k]) - 1;
      while (i) {
        const p = (i - 1) >> 1;
        if (tas[p][0] <= tas[i][0]) break;
        [tas[p], tas[i]] = [tas[i], tas[p]];
        i = p;
      }
    };
    const sort = () => {
      const t = tas[0],
        q = tas.pop();
      if (tas.length) {
        tas[0] = q;
        let i = 0;
        for (;;) {
          let m = i;
          for (const c of [2 * i + 1, 2 * i + 2]) if (c < tas.length && tas[c][0] < tas[m][0]) m = c;
          if (m === i) break;
          [tas[m], tas[i]] = [tas[i], tas[m]];
          i = m;
        }
      }
      return t[1];
    };
    g[a] = 0;
    vu[a] = tour;
    de[a] = -1;
    met(a, h(a));
    let pres = a,
      pd = h(a);
    while (tas.length) {
      const k = sort();
      if (fini[k] === tour) continue;
      fini[k] = tour;
      if (h(k) < pd) {
        pd = h(k);
        pres = k;
      }
      if (k === b) {
        const o = [];
        for (let q = b; q >= 0; q = de[q]) o.push(q);
        return o.reverse();
      }
      for (let j = -1; j <= 1; j++)
        for (let i = -1; i <= 1; i++) {
          if (!i && !j) continue;
          const q = k + j * N + i;
          if (q < 0 || q >= L || fini[q] === tour || !prix[q]) continue;
          if (i && j && (!prix[k + i] || !prix[k + j * N])) continue; // ne coupe pas les coins
          const l = i && j ? 1.414 : 1,
            n = g[k] + l * (cout(q, but) + raide((alt[q] - alt[k]) / (l * C)));
          if (vu[q] !== tour || n < g[q]) {
            vu[q] = tour;
            g[q] = n;
            de[q] = k;
            met(q, n + h(q));
          }
        }
    }
    // Trop serré pour aller au bout : on s'arrête au plus près
    if (pres === a || pd * C > 45) return null;
    const o = [];
    for (let q = pres; q >= 0; q = de[q]) o.push(q);
    o.reverse().court = true;
    return o;
  }
  // Ligne droite sans rien toucher ?
  function droit(x, z, k, but) {
    const X = cx(k) - x,
      Z = cz(k) - z,
      d = Math.hypot(X, Z),
      n = Math.ceil(d / 1.2);
    let y = ground(x, z);
    for (let i = 1; i <= n; i++) {
      const q = id(x + (X * i) / n, z + (Z * i) / n);
      const h = ground(x + (X * i) / n, z + (Z * i) / n);
      if (q < 0 || !prix[q] || (cout(q, but) > 3.4 && i > 2) || (h - y) / (d / n) > 0.62) return false;
      y = h;
    }
    return true;
  }
  // Cap à prendre pour aller à p, par rapport au corps. A garde la mémoire du trajet
  function cap(A, p, dt) {
    if (!prix) carte();
    const P = mech.pos;
    A.t = (A.t || 0) + dt;
    A.re = (A.re || 0) - dt;
    if (A.t > 1.2) {
      if (A.x !== undefined && Math.hypot(P.x - A.x, P.z - A.z) < 1 && mech.wake >= 1) {
        // Coincé quand même : cet endroit devient cher et on recule un peu
        const f = mech.yaw + (A.dernier || 0);
        for (const r of [1.5, 4]) {
          const k = id(P.x - Math.sin(f) * r, P.z - Math.cos(f) * r);
          if (k >= 0) gene.set(k, G.clock + 40);
        }
        A.recul = 1;
        A.re = 0;
      }
      A.t = 0;
      A.x = P.x;
      A.z = P.z;
    }
    if (!A.route || A.re <= 0 || Math.hypot(p.x - A.bx, p.z - A.bz) > 5) {
      const a = libre(id(P.x, P.z)),
        b = libre(id(p.x, p.z));
      A.route = a >= 0 && b >= 0 ? cherche(a, b, p) : null;
      A.i = 0;
      A.bx = p.x;
      A.bz = p.z;
      A.re = 5;
    }
    let vx = p.x,
      vz = p.z;
    const R = A.route;
    if (R?.length) {
      // Avance dans la route, puis vise le point le plus loin qu'on voit en ligne droite
      let m = 1e9;
      for (let i = A.i; i < Math.min(R.length, A.i + 8); i++) {
        const d = Math.hypot(cx(R[i]) - P.x, cz(R[i]) - P.z);
        if (d < m) {
          m = d;
          A.i = i;
        }
      }
      let v = Math.min(R.length - 1, A.i + 1);
      for (let i = Math.min(R.length - 1, A.i + 14); i > v; i--)
        if (droit(P.x, P.z, R[i], p)) {
          v = i;
          break;
        }
      if (R.court && v === R.length - 1 && Math.hypot(cx(R[v]) - P.x, cz(R[v]) - P.z) < 5) A.bout = true;
      if (v < R.length - 1 || Math.hypot(cx(R[v]) - P.x, cz(R[v]) - P.z) > 4) {
        vx = cx(R[v]);
        vz = cz(R[v]);
      }
    }
    const a = Math.atan2(-(vx - P.x), -(vz - P.z)) - mech.yaw;
    A.dernier = Math.atan2(Math.sin(a), Math.cos(a));
    A.recul = Math.max(0, (A.recul || 0) - dt);
    return { a: A.dernier, recul: A.recul > 0 };
  }
  // Calculée pendant l'écran d'accueil pour ne pas figer l'image en jeu
  setTimeout(() => prix || carte(), 900);
  // Pour les gens à pied : les points de passage d'un long trajet
  function trajet(x0, z0, p) {
    if (!prix) carte();
    const a = libre(id(x0, z0)),
      b = libre(id(p.x, p.z)),
      R = a >= 0 && b >= 0 ? cherche(a, b, p) : null;
    return R ? R.filter((k, i) => i % 3 === 0 || i === R.length - 1).map(k => [cx(k), cz(k)]) : null;
  }
  partage(G, {
    get trajet() {
      return trajet;
    },
    get cap() {
      return cap;
    },
    get route() {
      return { carte, bloque: (x, z) => (prix || carte(), !prix[id(x, z)]) };
    },
  });
}
