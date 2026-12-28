// Atelier : grille de fabrication, objets utilisables, sac de la tablette, établis
import * as THREE from 'three/webgpu';
import RAPIER from 'rapier';
import { ground } from './world.js';
import { OBJETS, RECETTES, nom, objet } from './objets.js';
import './contenu.js';
import { PARTS } from './robot.js';
import { fusion, image, maille, matiere } from './formes.js';
import { clamp, touch, V3, partage } from './base.js';

const AM = '#ffb43c',
  HI = '#ffe2b4',
  OR = '#ff8a5a',
  BR = '#1c0e07',
  SO = '#7a4a1c',
  TE = '#a86a2a';
// Un bloc brut se découpe : son poids divisé par le poids d'une unité
import { ARSENAL } from './arsenal.js';
export const UNITE = { FER: 1, CUIVRE: 0.8, CRISTAL: 0.4, ACIER: 1, CABLE: 0.3, PLAQUE: 1.2, ESSENCE: 0.8, VIS: 0.05, BALLES: 0.02, CARREAU: 0.05 };
const EAUX = { EAU_BOUILLIE: 30, EAU_FILTREE: 30, INFUSION: 25, JUS_PLANTE: 18, THE_NOIR: 25, BIERE_SABLE: 22 },
  LIEU = { main: 'MAINS', feu: 'FEU', atelier: 'ÉTABLI' };

export function atelier(G) {
  const { scene, phys, world, D, me, tab, mech, buggy, moto, feux, cam, say, snd, ton, corpsJ: C } = G;
  const a = n => me.items.some(o => o.n === n);

  // ---------- Établis ----------
  const etablis = [];
  const table = [
    [0, 0.86, 0, 1.7, 0.09, 0.8, 0, 0, 0, '#6b5338'],
    [-0.75, 0.42, -0.3, 0.09, 0.84, 0.09, 0, 0, 0, '#4a3626'],
    [0.75, 0.42, -0.3, 0.09, 0.84, 0.09, 0, 0, 0, '#4a3626'],
    [-0.75, 0.42, 0.3, 0.09, 0.84, 0.09, 0, 0, 0, '#4a3626'],
    [0.75, 0.42, 0.3, 0.09, 0.84, 0.09, 0, 0, 0, '#4a3626'],
    [0, 0.3, 0, 1.5, 0.05, 0.6, 0, 0, 0, '#5a4530'],
    [0, 1.32, -0.37, 1.6, 0.8, 0.05, 0, 0, 0, '#55432f'],
    [0.62, 0.99, 0.2, 0.18, 0.18, 0.24, 0, 0, 0, '#6a665e'],
    [0.62, 1.02, 0.36, 0.2, 0.12, 0.06, 0, 0, 0, '#55524c'],
    [-0.5, 1.4, -0.33, 0.05, 0.42, 0.04, 0, 0, 0, '#6a665e'],
    [-0.5, 1.58, -0.32, 0.2, 0.09, 0.05, 0, 0, 0, '#55524c'],
    [-0.2, 1.38, -0.33, 0.04, 0.4, 0.04, 0, 0, 14, '#7a5038'],
    [0.15, 1.42, -0.33, 0.3, 0.05, 0.04, 0, 0, 0, '#6a665e'],
    [-0.45, 0.42, 0, 0.4, 0.2, 0.36, 0, 0, 0, '#6e3e28'],
    [0.3, 0.4, 0.05, 0.3, 0.16, 0.3, 0, 0, 0, '#55524c'],
    [-0.35, 0.94, 0.1, 0.34, 0.07, 0.2, 0, 20, 0, '#7d6a58'],
  ];
  const geo = fusion(table, 1.45);
  for (const [x, z, r] of [
    [6.4, 45.4, -1.2],
    [world.cityPos.x + 9, world.cityPos.z + 9, 0.7],
  ]) {
    const m = new THREE.Mesh(geo, matiere),
      y = ground(x, z);
    m.position.set(x, y, z);
    m.rotation.y = r;
    m.castShadow = m.receiveShadow = true;
    scene.add(m);
    phys.createCollider(
      RAPIER.ColliderDesc.cuboid(0.85, 0.45, 0.4)
        .setTranslation(x, y + 0.45, z)
        .setRotation({ x: 0, y: Math.sin(r / 2), z: 0, w: Math.cos(r / 2) }),
    );
    etablis.push({ p: V3(x, y + 0.9, z) });
  }
  const pres = () => etablis.some(e => e.p.distanceTo(me.p) < 4),
    lieux = () => ({
      main: true,
      feu: !mech.on && feux.some(f => f.t > 0 && f.p.distanceTo(me.p) < 4.5),
      atelier: (mech.on && !mech.dark) || (!G.car.on && pres()),
    });

  // ---------- Stock ----------
  const dehors = () => !G.car.on,
    sources = () => [me.items, ...(mech.on ? [mech.items] : []), ...(!G.car.on && buggy.root.position.distanceTo(me.p) < 9 ? [buggy.items] : [])];
  function compte(n) {
    if (n === 'EAU') return Math.floor(me.water / 10);
    let c = n === 'SABLE' && dehors() ? 99 : 0;
    for (const L of sources()) for (const o of L) if (o.n === n) c += UNITE[n] ? Math.max(1, Math.floor(o.kg / UNITE[n] + 0.01)) : 1;
    return c;
  }
  function prend(n) {
    if (n === 'EAU') {
      if (me.water < 10) return false;
      me.water -= 10;
      return true;
    }
    for (const L of sources()) {
      // Le plus petit morceau d'abord
      let b = -1;
      L.forEach((o, i) => {
        if (o.n === n && (b < 0 || o.kg < L[b].kg)) b = i;
      });
      if (b < 0) continue;
      const o = L[b],
        u = UNITE[n];
      if (u && o.kg >= u * 2 - 0.01) o.kg = Math.round((o.kg - u) * 100) / 100;
      else L.splice(b, 1);
      return true;
    }
    return n === 'SABLE' && dehors();
  }
  // Sur soi seulement
  function prendSur(n) {
    const i = me.items.findIndex(o => o.n === n);
    if (i < 0) return false;
    const o = me.items[i],
      u = UNITE[n];
    if (u && o.kg >= u * 2 - 0.001) o.kg = Math.round((o.kg - u) * 100) / 100;
    else me.items.splice(i, 1);
    return true;
  }
  function donne(n, k = 1) {
    if (UNITE[n]) {
      const o = me.items.find(o => o.n === n);
      if (o) o.kg = Math.round((o.kg + UNITE[n] * k) * 100) / 100;
      else me.items.push({ n, kg: Math.round(UNITE[n] * k * 100) / 100 });
    } else for (let i = 0; i < k; i++) me.items.push(objet(n));
  }

  // ---------- Grille ----------
  const grille = Array(9).fill(null);
  let choisi = null,
    vue = 'stock',
    page = 0,
    flash = 0,
    mot = '',
    motT = 0;
  // Position dans la grille sans importance, ni la gauche ou la droite
  const cle = L => {
    let x0 = 3,
      x1 = -1,
      y0 = 3,
      y1 = -1;
    L.forEach((c, i) => {
      if (!c) return;
      x0 = Math.min(x0, i % 3);
      x1 = Math.max(x1, i % 3);
      y0 = Math.min(y0, (i / 3) | 0);
      y1 = Math.max(y1, (i / 3) | 0);
    });
    if (x1 < 0) return ['', ''];
    const l = m => {
      const o = [];
      for (let y = y0; y <= y1; y++) {
        const q = [];
        for (let x = x0; x <= x1; x++) q.push(L[y * 3 + x] || '.');
        o.push((m ? q.reverse() : q).join(','));
      }
      return o.join('/');
    };
    return [l(false), l(true)];
  };
  const livre = new Map();
  for (const r of RECETTES)
    for (const k of new Set(cle(r.grille))) {
      if (!livre.has(k)) livre.set(k, []);
      livre.get(k).push(r);
    }
  // Une même forme peut donner deux choses (une plante : du fil, ou une plante rôtie au feu)
  let voulu = null;
  const options = () => livre.get(cle(grille)[0]) || [];
  const trouve = () => {
    const L = options(),
      l = lieux();
    return L.includes(voulu) ? voulu : L.find(r => l[r.lieu]) || L[0] || null;
  };
  const besoin = L => {
    const o = {};
    for (const c of L) if (c) o[c] = (o[c] || 0) + 1;
    return o;
  };
  const manque = L =>
    Object.entries(besoin(L))
      .map(([n, k]) => [n, k - compte(n)])
      .filter(e => e[1] > 0);
  const dit = s => {
    mot = s;
    motT = 2.6;
  };
  function fabrique() {
    const r = trouve();
    if (!r) return dit(grille.some(Boolean) ? 'ÇA NE DONNE RIEN' : 'POSE DES MATÉRIAUX');
    if (!lieux()[r.lieu]) return dit(r.lieu === 'feu' ? 'IL FAUT UN FEU À CÔTÉ' : 'IL FAUT UN ÉTABLI OU LE ROBOT');
    const m = manque(grille);
    if (m.length) return dit(`IL MANQUE ${nom(m[0][0])}`);
    if (C.bras() < 1) return dit('IL FAUT UNE MAIN VALIDE');
    // Deux pièges à éviter : dépasser la charge, ou perdre un objet en route
    const kg = OBJETS[r.donne].kg;
    if (me.kg + (Array.isArray(kg) ? 1 : kg) * r.nombre > 71) return dit('SAC TROP LOURD');
    for (const c of grille) if (c) prend(c);
    donne(r.donne, r.nombre);
    // L'outil à filtrer ressert
    if (r.id === 'r_eau_filtree') me.items.push(objet('FILTRE_EAU'));
    G.weigh();
    flash = 1;
    dit(`${nom(r.donne)}${r.nombre > 1 ? ' x' + r.nombre : ''} : FAIT`);
    snd(r.lieu === 'atelier' ? 1700 : 700, r.lieu === 'atelier' ? 3 : 0.8, 0.22, 0.45, 'bandpass');
    ton(420, 760, 0.12, 0.12);
    G.noise(r.lieu === 'atelier' ? 22 : 6);
    G.buzz(25);
  }
  const vider = () => grille.fill(null);
  function case1(i) {
    if (choisi && grille[i] !== choisi) {
      const pose = grille.filter(c => c === choisi).length;
      if (compte(choisi) <= pose) return dit(`PLUS DE ${nom(choisi)}`);
      grille[i] = choisi;
    } else grille[i] = null;
    snd(600, 0.8, 0.06, 0.25);
  }
  const remplit = r => {
    r.grille.forEach((c, i) => (grille[i] = c));
    choisi = null;
    voulu = r;
    const m = manque(r.grille);
    if (m.length) dit('IL MANQUE ' + m.map(([n, k]) => `${nom(n)}${k > 1 ? ' x' + k : ''}`).join(', '));
    else if (!lieux()[r.lieu]) dit(r.lieu === 'feu' ? 'IL FAUT UN FEU À CÔTÉ' : 'IL FAUT UN ÉTABLI OU LE ROBOT');
  };
  const stock = () => {
    const o = new Set(['EAU']);
    if (dehors()) o.add('SABLE');
    for (const L of sources()) for (const q of L) o.add(q.n);
    return [...o].filter(n => compte(n) > 0 && RECETTES.some(r => r.grille.includes(n)));
  };
  const recettes = () => {
    const l = lieux(),
      note = r => (manque(r.grille).length ? 2 + manque(r.grille).length / 10 : 0) + (l[r.lieu] ? 0 : 1);
    return RECETTES.map(r => [r, note(r)])
      .sort((x, y) => x[1] - y[1])
      .map(q => q[0]);
  };
  let cacheT = 0,
    cacheR = [];
  const coupe = (g, s, w) => {
    while (s.length > 3 && g.measureText(s).width > w) s = s.slice(0, -2) + '…';
    return s;
  };

  tab.atelier = (g, x, y, w, h, zone, txt) => {
    const land = w > h,
      bw = land ? Math.floor(w * 0.5) : w,
      B = (X, Y, W, H, s, f, on, dim) => {
        g.fillStyle = on ? AM : BR;
        g.fillRect(X, Y, W, H);
        g.strokeStyle = dim ? SO : AM;
        g.strokeRect(X + 0.5, Y + 0.5, W - 1, H - 1);
        txt(s, X + W / 2, Y + H / 2 + 6, 'center', 18, on ? BR : dim ? TE : AM);
        if (f) zone(X, Y, W, H, f);
      };
    g.imageSmoothingEnabled = false;
    txt('ATELIER', x + 10, y + 25, 'left', 22, HI);
    const l = lieux();
    ['main', 'feu', 'atelier'].forEach((k, i) => {
      const X = x + 92 + i * 60;
      g.strokeStyle = l[k] ? AM : SO;
      g.strokeRect(X + 0.5, y + 9.5, 56, 20);
      txt(LIEU[k], X + 28, y + 24, 'center', 14, l[k] ? HI : TE);
    });
    B(x + w - 82, y + 6, 74, 30, 'RETOUR', () => {
      tab.page = 1;
    });
    // La grille
    const c = land ? Math.min(54, Math.floor((h - 118) / 3)) : 54,
      gx = x + 10,
      gy = y + 46;
    const vus = {};
    grille.forEach((n, i) => {
      const X = gx + (i % 3) * c,
        Y = gy + ((i / 3) | 0) * c;
      let ko = false;
      if (n) {
        vus[n] = (vus[n] || 0) + 1;
        ko = compte(n) < vus[n];
      }
      g.fillStyle = '#2a1509';
      g.fillRect(X, Y, c - 3, c - 3);
      g.strokeStyle = ko ? OR : AM;
      g.strokeRect(X + 0.5, Y + 0.5, c - 4, c - 4);
      if (n) {
        g.globalAlpha = ko ? 0.4 : 1;
        g.drawImage(image(n), X + (c - 39) / 2, Y + (c - 39) / 2);
        g.globalAlpha = 1;
      }
      zone(X, Y, c - 2, c - 2, () => case1(i));
    });
    // Le résultat
    const r = trouve(),
      rx = gx + c * 3 + 8,
      rw = x + bw - rx - 10,
      ok = r && l[r.lieu] && !manque(grille).length;
    g.fillStyle = flash > 0.5 ? '#7a4a1c' : '#2a1509';
    g.fillRect(rx, gy, rw, c * 2 - 6);
    g.strokeStyle = r ? AM : SO;
    g.strokeRect(rx + 0.5, gy + 0.5, rw - 1, c * 2 - 7);
    const alt = options();
    if (alt.length > 1) {
      txt('AUTRE >', rx + rw - 6, gy + 16, 'right', 14, HI);
      zone(rx, gy, rw, c * 2 - 6, () => {
        voulu = alt[(alt.indexOf(r) + 1) % alt.length];
      });
    }
    if (r) {
      const T = Math.min(60, c * 2 - 44);
      g.drawImage(image(r.donne, 60), rx + rw / 2 - T / 2, gy + 3, T, T);
      g.font = '18px VT323, monospace';
      txt(coupe(g, nom(r.donne) + (r.nombre > 1 ? ' x' + r.nombre : ''), rw - 8), rx + rw / 2, gy + c * 2 - 26, 'center', 18, HI);
      txt(LIEU[r.lieu], rx + rw / 2, gy + c * 2 - 11, 'center', 14, l[r.lieu] ? AM : OR);
    } else txt(grille.some(Boolean) ? '?' : 'RÉSULTAT', rx + rw / 2, gy + c, 'center', 20, TE);
    if (land) {
      B(rx, gy + c * 2, rw, c - 3, 'VIDER', vider);
      B(gx, gy + c * 3 + 26, bw - 20, Math.min(46, h - c * 3 - 84), 'FABRIQUER', fabrique, !!ok, !ok);
    } else {
      B(rx, gy + c * 2, rw - 52, c - 3, 'FABRIQUER', fabrique, !!ok, !ok);
      B(rx + rw - 46, gy + c * 2, 46, c - 3, 'VIDER', vider);
    }
    // Message ou description
    const my = gy + c * 3 + 14,
      ligne =
        motT > 0
          ? mot
          : choisi
            ? `${nom(choisi)} : TOUCHE UNE CASE`
            : r
              ? (OBJETS[r.donne].desc || '').toUpperCase()
              : 'CHOISIS UN MATÉRIAU OU UNE RECETTE';
    g.font = '16px VT323, monospace';
    txt(coupe(g, ligne, bw - 20), gx, my, 'left', 16, motT > 0 ? HI : AM);
    // Listes
    const lx = land ? x + bw : x + 8,
      lw = land ? w - bw - 8 : w - 16,
      ly = land ? y + 46 : my + 10,
      bas = y + h - 8,
      m2 = Math.floor((lw - 104) / 2);
    B(lx, ly, m2, 34, 'STOCK', () => ((vue = 'stock'), (page = 0)), vue === 'stock');
    B(lx + m2 + 4, ly, m2, 34, 'RECETTES', () => ((vue = 'recettes'), (page = 0)), vue === 'recettes');
    const y1 = ly + 40;
    let L, par;
    if (vue === 'stock') {
      L = stock();
      const col = land ? 2 : 3,
        cw = Math.floor(lw / col),
        ch = 46;
      par = col * Math.floor((bas - y1) / ch);
      page = clamp(page, 0, Math.max(0, Math.ceil(L.length / par) - 1));
      L.slice(page * par, page * par + par).forEach((n, i) => {
        const X = lx + (i % col) * cw,
          Y = y1 + ((i / col) | 0) * ch,
          reste = compte(n) - grille.filter(q => q === n).length,
          on = choisi === n;
        g.fillStyle = on ? '#7a4a1c' : '#2a1509';
        g.fillRect(X, Y, cw - 4, ch - 4);
        g.strokeStyle = on ? HI : SO;
        g.strokeRect(X + 0.5, Y + 0.5, cw - 5, ch - 5);
        g.drawImage(image(n), X + 2, Y + 3);
        g.font = '14px VT323, monospace';
        txt(coupe(g, nom(n), cw - 48), X + 41, Y + 18, 'left', 14, on ? HI : AM);
        txt(n === 'SABLE' && dehors() ? 'AU SOL' : 'x' + Math.max(0, reste), X + 41, Y + 34, 'left', 16, reste > 0 ? HI : OR);
        zone(X, Y, cw - 4, ch - 4, () => {
          choisi = on ? null : n;
          motT = 0;
          snd(700, 0.8, 0.05, 0.2);
        });
      });
      if (!L.length) txt('RIEN À UTILISER', lx + lw / 2, y1 + 40, 'center', 18);
    } else {
      if (G.clock > cacheT || !cacheR.length) {
        cacheR = recettes();
        cacheT = G.clock + 1;
      }
      L = cacheR;
      const rh = 38;
      par = Math.floor((bas - y1) / rh);
      page = clamp(page, 0, Math.max(0, Math.ceil(L.length / par) - 1));
      L.slice(page * par, page * par + par).forEach((q, i) => {
        const Y = y1 + i * rh,
          m = manque(q.grille),
          bon = !m.length && l[q.lieu];
        g.fillStyle = bon ? '#4a2812' : '#2a1509';
        g.fillRect(lx, Y, lw, rh - 4);
        g.strokeStyle = bon ? AM : SO;
        g.strokeRect(lx + 0.5, Y + 0.5, lw - 1, rh - 5);
        g.drawImage(image(q.donne), lx + 2, Y - 1);
        g.font = '16px VT323, monospace';
        txt(coupe(g, nom(q.donne) + (q.nombre > 1 ? ' x' + q.nombre : ''), lw - 100), lx + 42, Y + 15, 'left', 16, bon ? HI : AM);
        g.font = '14px VT323, monospace';
        const s = Object.entries(besoin(q.grille))
          .map(([n, k]) => (k > 1 ? k + ' ' : '') + nom(n))
          .join(', ');
        txt(coupe(g, s, lw - 104), lx + 42, Y + 29, 'left', 14, m.length ? TE : AM);
        txt(LIEU[q.lieu], lx + lw - 6, Y + 21, 'right', 14, l[q.lieu] ? HI : TE);
        zone(lx, Y, lw, rh - 3, () => remplit(q));
      });
    }
    const np = Math.max(1, Math.ceil(L.length / par));
    B(lx + lw - 96, ly, 30, 34, '<', page ? () => page-- : null, false, !page);
    txt(`${page + 1}/${np}`, lx + lw - 48, ly + 23, 'center', 16);
    B(lx + lw - 30, ly, 30, 34, '>', page < np - 1 ? () => page++ : null, false, page >= np - 1);
  };

  // ---------- Utiliser un objet ----------
  const robot = () => mech.on || Math.hypot(mech.pos.x - me.p.x, mech.pos.z - me.p.z) < 9;
  const USAGE = {
    DESINFECTANT: () => {
      if (!C.infecte()) return 'Aucune plaie infectée';
      for (const k in me.z) me.z[k].inf = Math.max(0, me.z[k].inf - 0.6);
      return ['Plaies désinfectées'];
    },
    BAUME: () => {
      const k = Object.keys(me.z)
        .filter(k => !me.z[k].perdu)
        .sort((p, q) => me.z[q].d - me.z[p].d)[0];
      if (!me.z[k] || me.z[k].d < 1) return 'Rien à soigner';
      me.z[k].d = Math.max(0, me.z[k].d - 18);
      return ['Baume étalé'];
    },
    GARROT: () => {
      const k = ['brasG', 'brasD', 'jambeG', 'jambeD'].filter(k => me.z[k].s > 0.02 && !me.z[k].g).sort((p, q) => me.z[q].s - me.z[p].s)[0];
      if (!k) return 'Aucun membre ne saigne';
      me.z[k].g = 0.01;
      return ['Garrot posé, sans attendre'];
    },
    KIT_SOIN: () => {
      if (!Object.values(me.z).some(Z => Z.d > 5 || Z.s)) return 'Rien à soigner';
      for (const Z of Object.values(me.z)) {
        if (Z.d > 5 || Z.s) Object.assign(Z, { s: 0, b: 1, g: 0, inf: 0 });
        if (!Z.perdu) Z.d = Math.max(0, Z.d - 25);
      }
      me.sang = Math.min(100, me.sang + 15);
      return ['Tout est recousu et bandé'];
    },
    PILE: () => courant(0.08),
    BATTERIE: () => courant(0.6),
    PANNEAU_SOLAIRE: () => {
      if (!robot()) return 'Approche-toi du robot';
      if ((mech.pan || 0) >= 2) return 'Deux panneaux au maximum';
      mech.pan = (mech.pan || 0) + 1;
      return [`Panneau monté sur le robot (${mech.pan}/2)`];
    },
    KIT_REPARATION: () => {
      if (!robot()) return 'Approche-toi du robot';
      const w = mech.worst();
      if (!w) return 'Le robot est en bon état';
      mech.hp[w] = Math.min(PARTS[w][1], mech.hp[w] + 160);
      return ['Robot réparé'];
    },
    PIEGE_LACET: () => piege('PIEGE_LACET'),
    PISTOLET: () => prendArme('PISTOLET'),
    FUSIL_SCIE: () => prendArme('FUSIL_SCIE'),
    CARABINE: () => prendArme('CARABINE'),
    AUTOMATIQUE: () => prendArme('AUTOMATIQUE'),
    PIEGE_MACHOIRE: () => piege('PIEGE_MACHOIRE'),
  };
  // L'arme reste dans le sac : on la prend en main
  function prendArme(k) {
    if (me.arme === k) return 'Déjà en main';
    G.armesJ.equipe(k);
    say(`${nom(k)} en main`, 2);
    dit(`${nom(k)} EN MAIN`);
    return null;
  }
  for (const k in ARSENAL) USAGE[k] = () => prendArme(k);
  function courant(q) {
    if (!robot()) return 'Approche-toi du robot';
    if (mech.bat > 0.97) return 'Batterie pleine';
    mech.bat = Math.min(1, mech.bat + q);
    return [`Batterie du robot : ${Math.round(mech.bat * 100)} %`];
  }
  function piege(k) {
    if (G.car.on || me.down) return 'Pose-le à pied';
    return G.natureJ.pose(k) === true
      ? [k === 'PIEGE_LACET' ? 'Lacet posé. Éloigne-toi, reviens plus tard' : 'Mâchoire posée. Ne marche pas dessus']
      : 'Six pièges au maximum';
  }
  const passif = {
    GOURDE: 'EN POCHE : SOIF -25 %',
    BIDON: 'EN POCHE : SOIF -20 %',
    MASQUE: 'PORTÉ : MOINS SOIF AU CHAUD',
    LUNETTES: 'PORTÉES : TIR PLUS PRÉCIS',
    VESTE_CUIR: 'PORTÉE : TORSE ET BRAS PROTÉGÉS',
    PIOCHE: 'EN POCHE : FORAGE PLUS RAPIDE',
    PELLE: 'EN POCHE : CREUSE PLUS VITE',
    COUTEAU: 'EN MAIN AU CORPS À CORPS. PREND LE CUIR',
    COUTEAU_OS: 'EN MAIN AU CORPS À CORPS. PREND LE CUIR',
    HACHETTE: 'CORPS À CORPS, ET PLUS DE BOIS',
    GOURDIN: 'CORPS À CORPS : FRAPPE FORT',
    LANCE: 'CORPS À CORPS : FRAPPE LOIN',
    LAMPE: 'EN POCHE : LAMPE PLUS FORTE LA NUIT',
    TORCHE: 'EN POCHE : TIENT CHAUD LA NUIT',
    CROCHET: 'EN POCHE : SERRURES PLUS FACILES',
    PIED_BICHE: 'EN POCHE : FORCE LES COFFRES, AVEC DU BRUIT',
    CARREAU: 'MUNITIONS DE L’ARBALÈTE',
    BALLES: 'MUNITIONS DES ARMES À FEU',
    MARTEAU: 'EN POCHE : RÉPARE MIEUX LE ROBOT',
    CLE: 'EN POCHE : PANNES PLUS RAPIDES',
    TOURNEVIS: 'EN POCHE : PANNES PLUS RAPIDES',
    PINCE: 'EN POCHE : PANNES PLUS RAPIDES',
  };
  const usable = n =>
    !!(
      USAGE[n] ||
      EAUX[n] ||
      OBJETS[n].type === 'repas' ||
      (OBJETS[n].type === 'soin' && ['BANDAGE_PROPRE', 'BANDAGE_SALE', 'COMPRESSE', 'ATTELLE'].includes(n))
    );
  function utilise(n) {
    if (me.dead || me.vite || !a(n)) return;
    if (OBJETS[n].type === 'repas') return C.mange(n);
    if (['BANDAGE_PROPRE', 'BANDAGE_SALE', 'COMPRESSE', 'ATTELLE'].includes(n)) return G.soinsJ.soigne();
    let r;
    if (EAUX[n]) {
      if (me.water > 97) r = 'Pas soif';
      else {
        me.water = Math.min(100, me.water + EAUX[n]);
        if (n === 'INFUSION') for (const k in me.z) me.z[k].inf = Math.max(0, me.z[k].inf - 0.15);
        r = [`Eau : ${Math.round(me.water)} %`];
      }
    } else r = USAGE[n]?.();
    if (!r) return;
    if (typeof r === 'string') {
      dit(r.toUpperCase());
      say(r, 2);
      ton(220, 180, 0.12, 0.1);
      return;
    }
    me.items.splice(
      me.items.findIndex(o => o.n === n),
      1,
    );
    G.weigh();
    say(r[0], 2.4);
    dit(r[0].toUpperCase());
    snd(EAUX[n] ? 900 : 700, EAUX[n] ? 3 : 0.8, 0.3, 0.35, 'bandpass');
    C.bilan();
  }

  // ---------- Page SAC ----------
  let sel = null,
    pageS = 0;
  tab.sac = (g, x, y, s, zone, txt) => {
    const T = {};
    for (const o of me.items) {
      const e = (T[o.n] ||= { n: 0, kg: 0 });
      e.n++;
      e.kg += o.kg;
    }
    const L = Object.entries(T).sort((p, q) => q[1].kg - p[1].kg);
    if (!T[sel]) sel = null;
    g.imageSmoothingEnabled = false;
    txt(`SAC ${me.kg} / 70 KG`, x + 10, y + 22, 'left', 20, HI);
    txt(`COFFRE ${buggy.kg} KG`, x + s - 10, y + 22, 'right', 16);
    g.fillStyle = '#46240f';
    g.fillRect(x + 10, y + 28, s - 20, 5);
    g.fillStyle = me.kg > 30 ? OR : AM;
    g.fillRect(x + 10, y + 28, (s - 20) * Math.min(1, me.kg / 70), 5);
    const B = (X, Y, W, H, n, f, on) => {
      g.fillStyle = on ? AM : BR;
      g.fillRect(X, Y, W, H);
      g.strokeStyle = f ? AM : SO;
      g.strokeRect(X + 0.5, Y + 0.5, W - 1, H - 1);
      txt(n, X + W / 2, Y + H / 2 + 5, 'center', 16, on ? BR : f ? AM : TE);
      if (f) zone(X, Y, W, H, f);
    };
    const col = 2,
      cw = Math.floor((s - 16) / col),
      ch = 40,
      y1 = y + 40,
      rows = Math.max(1, Math.floor((s - 40 - 94) / ch)),
      par = rows * col,
      np = Math.max(1, Math.ceil(L.length / par));
    pageS = clamp(pageS, 0, np - 1);
    L.slice(pageS * par, pageS * par + par).forEach(([n, e], i) => {
      const X = x + 8 + (i % col) * cw,
        Y = y1 + ((i / col) | 0) * ch;
      g.fillStyle = sel === n ? '#7a4a1c' : '#2a1509';
      g.fillRect(X, Y, cw - 4, ch - 4);
      g.strokeStyle = sel === n ? HI : SO;
      g.strokeRect(X + 0.5, Y + 0.5, cw - 5, ch - 5);
      g.drawImage(image(n), X + 2, Y);
      g.font = '15px VT323, monospace';
      txt(coupe(g, nom(n), cw - 48), X + 41, Y + 16, 'left', 15, sel === n ? HI : AM);
      txt((e.n > 1 ? `x${e.n}  ` : '') + Math.round(e.kg * 10) / 10 + ' KG', X + 41, Y + 31, 'left', 15, TE);
      zone(X, Y, cw - 4, ch - 4, () => {
        sel = sel === n ? null : n;
      });
    });
    if (!L.length) txt('SAC VIDE', x + s / 2, y + s / 2 - 20, 'center', 20);
    const yb = y + s - 88;
    g.font = '15px VT323, monospace';
    txt(
      coupe(g, sel ? passif[sel] || (OBJETS[sel].desc || '').toUpperCase() : 'TOUCHE UN OBJET', s - (np > 1 ? 110 : 20)),
      x + 10,
      yb + 12,
      'left',
      15,
    );
    if (np > 1) {
      B(x + s - 94, yb - 4, 28, 24, '<', pageS ? () => pageS-- : null);
      txt(`${pageS + 1}/${np}`, x + s - 51, yb + 13, 'center', 15);
      B(x + s - 36, yb - 4, 28, 24, '>', pageS < np - 1 ? () => pageS++ : null);
    }
    const w2 = Math.floor((s - 20) / 2);
    B(x + 8, yb + 24, w2, 28, 'UTILISER', sel && usable(sel) ? () => utilise(sel) : null);
    B(x + 12 + w2, yb + 24, w2, 28, 'JETER', sel ? () => tab.onThrow(sel) : null);
    B(x + 8, yb + 56, w2, 28, 'ALLUMER UN FEU', tab.canFire?.() ? () => tab.onFire() : null);
    B(
      x + 12 + w2,
      yb + 56,
      w2,
      28,
      'ATELIER',
      () => {
        tab.page = 4;
      },
      true,
    );
  };

  // ---------- Objets posés au sol avec leur vraie forme ----------
  const poses = new Map();
  function maj(dt) {
    flash = Math.max(0, flash - dt * 3);
    motT -= dt;
    for (const [o, m] of poses)
      if (D[o.k] !== o) {
        scene.remove(m);
        poses.delete(o);
      }
    for (const o of D)
      if (o?.res) {
        let m = poses.get(o);
        if (!m) {
          m = maille(o.res.n);
          if (UNITE[o.res.n]) m.scale.multiplyScalar(0.8 + Math.cbrt(o.res.kg) * 0.22);
          scene.add(m);
          poses.set(o, m);
          o.vrai = true;
        }
        const p = o.b.translation(),
          q = o.b.rotation();
        m.position.set(p.x, p.y, p.z);
        m.quaternion.set(q.x, q.y, q.z, q.w);
        m.visible = Math.hypot(p.x - cam.position.x, p.z - cam.position.z) < 60;
      }
  }
  const regarde = see => {
    for (const e of etablis) see(e.p.x, e.p.y, e.p.z, 0.8, 3.2, { id: 'etabli', s: 'Établi' });
    for (const f of feux) if (f.t > 0) see(f.p.x, f.p.y + 0.25, f.p.z, 0.4, 3, { id: 'etabli', s: 'Cuisiner' });
  };
  function ouvre() {
    if (!tab.open) G.tablet();
    if (tab.open) tab.page = 4;
  }
  // Ce que les outils changent ailleurs
  const F = {
    ouvre,
    maj,
    regarde,
    grille,
    fabrique,
    prend,
    prendSur,
    donne,
    trouve,
    remplit,
    compte,
    lieux,
    stock,
    recettes,
    utilise,
    vider,
    etablis,
    case1,
    choix: n => (choisi = n),
    soif: () => (a('GOURDE') ? 0.75 : 1) * (a('BIDON') ? 0.8 : 1),
    chaud: () => (a('MASQUE') ? 0.6 : 1),
    poing: () => (a('LANCE') ? 1.8 : a('GOURDIN') ? 1.7 : a('HACHETTE') ? 1.6 : a('COUTEAU') ? 1.5 : a('COUTEAU_OS') ? 1.3 : 1),
    panne: () => 1 + ['CLE', 'TOURNEVIS', 'PINCE'].filter(a).length * 0.35,
  };
  partage(G, {
    get a() {
      return a;
    },
    get atelierJ() {
      return F;
    },
  });
}
