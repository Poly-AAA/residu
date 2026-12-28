// Police de la ville : prime sur ta tête, amende, prison, vol en boutique, serrures
import RAPIER from 'rapier';
import { V3, rnd, partage } from './base.js';
import { OBJETS, objet } from './objets.js';
import { UNITE } from './atelier.js';
import { ground } from './world.js';

const SEUIL = 4, // en dessous, les gardes laissent passer
  TARIF = { vol: 5, poche: 4, attaque: 10, meurtre: 30, evasion: 8 },
  // Étagères où l'on peut se servir, dans le repère de la boutique
  RAYONS = {
    bar: [
      [-1, 1.2, 2.8],
      [1.4, 1.2, 2.8],
    ],
    armurerie: [
      [-1.4, 1.2, 2.4],
      [1.4, 1.2, 2.4],
      [-2.7, 1.5, -0.2],
    ],
    garage: [
      [-3, 1.2, 3],
      [-3.6, 0.9, -0.6],
    ],
    soigneur: [[1.6, 1.2, 2.3]],
    auberge: [[0, 1.1, -0.5]],
  };
export function police(G) {
  const { me, tab, phys, climat, inp, say, snd, ton, weigh, corpsJ: C, villeJ: V } = G,
    { tous, civils, voit, pense, N1, crimeVol, valeur } = G.gensJ,
    S = V.shops.prison;
  let prime = 0,
    peine = 0, // secondes qui restent, 0 : libre
    saisie = null, // tes affaires dans le coffre
    lutte = 0,
    refus = 0,
    fuite = 0,
    lit = null;
  const vole = []; // ce que tu as volé et pas encore rendu
  const recus = new Set();
  const nom = n => OBJETS[n].nom.toLowerCase(),
    enVille = p => Math.hypot(p.x - V.C.x, p.z - V.C.z) < 48,
    gardes = () => civils.filter(h => ['vigile', 'geolier', 'patrouille'].includes(h.role) && !h.dead && !h.off),
    geolier = () => civils.find(h => h.role === 'geolier' && !h.dead && !h.off);

  // ---------- Prime ----------
  function ajoute(n, dire = true) {
    prime = Math.min(99, prime + n);
    if (dire && prime >= SEUIL) say(`Recherché en ville : ${prime} pièces`, 2.8);
  }
  // Un crime vu en ville arrive aux oreilles des gardes, si le témoin vit assez longtemps
  const signale = (quoi, h) => (enVille(me.p) ? { cr: G.clock | 0, prime: TARIF[quoi] || 5 } : null);
  function recu(b) {
    const k = b.police.cr + b.quoi;
    if (recus.has(k)) return;
    recus.add(k);
    if (recus.size > 40) recus.delete([...recus][0]);
    ajoute(b.police.prime);
  }

  // ---------- Porte de la cellule ----------
  const porte = V.cellule;
  function ouvre(o) {
    porte.ouvert = o;
    porte.m.rotation.y = S.a + (o ? 1.4 : 0);
    porte.col.setEnabled(!o);
  }
  const dedans = (p = me.p) => {
    const q = p
      .clone()
      .sub(S.p)
      .applyAxisAngle(V3(0, 1, 0), -S.a);
    return q.x > -3.9 && q.x < -2 && q.z > -0.45 && q.z < 3.4 && Math.abs(p.y - S.p.y) < 3;
  };
  function enferme(qui) {
    const n = Math.round(Math.min(240, 40 + prime * 5));
    G.gensJ.fin();
    G.missionsJ?.M && G.missionsJ.genre() === 'escorte' && G.missionsJ.finit(false, undefined, true);
    if (G.car.on) return;
    // Le volé est repris, le reste attend dans le coffre
    for (const n of vole.splice(0)) {
      const i = me.items.findIndex(o => o.n === n);
      if (i >= 0) me.items.splice(i, 1);
    }
    if (me.ammo > 0 && !me.inf && G.arme.mun !== 'CAILLOU') G.atelierJ.donne(G.arme.mun || 'BALLES', me.ammo);
    saisie = [...(saisie || []), ...me.items];
    me.items = [];
    me.ammo = 0;
    weigh();
    if (me.down || Object.values(me.z).some(z => z.s > 0.02)) C.secours('Garde');
    me.geste = null;
    peine = n;
    prime = 0;
    lutte = refus = fuite = fois = 0;
    ouvre(false);
    const p = S.en(-2.95, 0.7);
    pose(p, S.a + Math.PI);
    for (const h of tous) if (h.civil) Object.assign(h, { ordre: null, colere: 0, shots: 0, state: h.dead ? h.state : 'ronde', temoin: h.temoin });
    for (let i = G.gensJ.bruits.length - 1; i >= 0; i--) if (G.gensJ.bruits[i].police) G.gensJ.bruits[i].police = null;
    ton(120, 60, 0.6, 0.3, 'sawtooth');
    snd(300, 0.8, 0.5, 0.6);
    say(`${qui ? N1(qui) + ' : a' : 'A'}u trou. ${duree(n)}`, 4);
  }
  function pose(p, yaw) {
    me.p.set(p.x, ground(p.x, p.z) + 0.92, p.z);
    me.v.set(0, 0, 0);
    if (yaw !== undefined) {
      me.yaw = yaw;
      me.pitch = 0;
    }
    G.body.setTranslation(me.p, true);
    G.body.setNextKinematicTranslation(me.p);
  }
  const duree = s => (s >= 60 ? `${Math.floor(s / 60)} min ${String(Math.round(s % 60)).padStart(2, '0')}` : `${Math.round(s)} secondes`);
  function rends() {
    if (!saisie) return false;
    me.items.push(...saisie);
    saisie = null;
    weigh();
    G.armesJ.revient();
    return true;
  }
  function libere() {
    peine = 0;
    C.reveil();
    ouvre(true);
    rends();
    snd(900, 0.8, 0.3, 0.4);
    say('T’as payé. Tes affaires sont dans ton sac, sors', 4);
  }
  function evade(vu) {
    peine = 0;
    ouvre(true);
    ajoute(TARIF.evasion, false);
    fuite = vu ? 0 : 25;
    if (vu) alerte();
    say(vu ? 'Le garde t’a vu !' : 'Ouvert. Tes affaires sont dans le coffre', 3.4);
  }
  function alerte() {
    fuite = 0;
    refus = 1;
    const g = geolier();
    if (g) g.eveil = G.clock + 60;
    snd(700, 3, 0.8, 0.4);
  }

  // ---------- Serrures : le même geste que les soins ----------
  function serrure(n, f, rate) {
    if (me.geste || me.dead || me.down) return;
    if (!C.bras()) return say('Il te faut une main', 2);
    C.reveil();
    tab.open = false;
    me.aim = false;
    const outil = G.a('CROCHET');
    me.geste = { k: 'serrure', mode: 'moment', n: Math.max(2, n - (outil ? 1 : 0)), i: 0, t: Math.random(), p: 0, last: -1, f: 0, ok: f, non: rate };
    if (!outil && n > 2) say('Avec un crochet, ce serait plus facile', 2);
  }
  // ---------- Vol ----------
  const pris = new Map(); // étagère : quand elle se regarnit
  const marchand = id => civils.find(h => h.metier1 === id && !h.dead && !h.off);
  function article(id, i) {
    const h = marchand(id);
    if (!h) return null;
    if (!h.stock) G.gensJ.garnit(h);
    const L = Object.keys(h.stock).sort((a, b) => valeur({ n: b, kg: 1 }) - valeur({ n: a, kg: 1 }));
    return L[(i * 3 + Math.floor((pris.get(id + i + 'n') || 0) * 2)) % Math.max(1, L.length)];
  }
  function sers(u) {
    const h = marchand(u.id1),
      n = u.n,
      k = n === 'BALLES' ? Math.min(10, h.stock[n]) : 1;
    if ((h.stock[n] -= k) <= 0) delete h.stock[n];
    UNITE[n] && n !== 'ESSENCE' ? G.atelierJ.donne(n, k) : me.items.push(n === 'ESSENCE' ? { n, kg: 8 } : objet(n));
    vole.push(n);
    weigh();
    pris.set(u.id1 + u.i, G.clock + 45);
    pris.set(u.id1 + u.i + 'n', (pris.get(u.id1 + u.i + 'n') || 0) + 1);
    snd(420, 0.8, 0.15, 0.25);
    G.noise(me.crouch ? 3 : 9);
    if (voit(h, me.p)) {
      h.temoin = 'vol';
      h.faits.add('vol');
      pense(h, -30);
    }
    const v = crimeVol(h);
    setTimeout(() => say(`Volé : ${nom(n)}`, 2), v ? 2400 : 0);
  }
  function poche(h) {
    h.pocheT = G.clock + 200;
    const k = Math.min(h.pieces, 1 + ((Math.random() * 5) | 0));
    if (Math.random() < 0.28 + (h.dort ? -0.2 : 0)) {
      h.eveil = G.clock + 40;
      h.temoin = 'vol';
      pense(h, -28);
      say(`${N1(h)} : hé ! Ma poche !`, 2.6);
      if (enVille(me.p)) G.gensJ.bruits.push({ h, c: null, quoi: 'poche', d: 0, t: 6, police: { cr: G.clock | 0, prime: TARIF.poche } });
      return;
    }
    h.pieces -= k;
    me.bag += k;
    snd(800, 0.8, 0.08, 0.2);
    say(k ? `Poche : +${k} ${k > 1 ? 'pièces' : 'pièce'}` : 'Poche vide', 2);
  }
  // Coffres fermés, avec de vraies prises
  const BUTIN = ['BAGUE', 'MONTRE', 'COLLIER', 'STATUETTE', 'LINGOT', 'CIRCUIT', 'PUCE', 'CRISTAL', 'KIT_SOIN', 'BATTERIE'];
  function force(c) {
    const barre = G.a('PIED_BICHE');
    if (barre) G.noise(30);
    serrure(
      barre ? 2 : c.n,
      () => {
        c.t = 1500;
        const p = 8 + ((Math.random() * (c.riche ? 26 : 14)) | 0),
          L = Array.from({ length: c.riche ? 3 : 2 }, () => BUTIN[(Math.random() * BUTIN.length) | 0]);
        me.bag += p;
        for (const n of L) {
          UNITE[n] ? G.atelierJ.donne(n, 1) : me.items.push(objet(n));
          vole.push(n);
        }
        weigh();
        snd(600, 0.8, 0.3, 0.4);
        const v = crimeVol(c.chez ? marchand(c.chez) : null);
        setTimeout(() => say(`+${p} pièces, ${[...new Set(L)].map(nom).join(', ')}`, 3.6), v ? 2400 : 0);
      },
      () => {
        G.noise(14);
        const h = c.chez && marchand(c.chez);
        if (h?.dort && Math.random() < 0.35) {
          h.eveil = G.clock + 25;
          say(`${N1(h)} se réveille`, 2);
        }
      },
    );
  }

  // ---------- Ce qu'on peut toucher ----------
  function regarde(see) {
    if (!enVille(me.p)) return;
    for (const id in RAYONS) {
      const s = V.shops[id];
      if (s.p.distanceTo(me.p) > 8) continue;
      RAYONS[id].forEach(([x, y, z], i) => {
        if (pris.get(id + i) > G.clock) return;
        const n = article(id, i),
          p = s.en(x, z);
        if (n) see(p.x, p.y + y, p.z, 0.35, 2.4, { id: 'rayon', id1: id, i, n, s: `Voler : ${nom(n)}` });
      });
    }
    for (const c of V.coffres) if (!(c.t > 0)) see(c.p.x, c.p.y + 0.4, c.p.z, 0.45, 2.6, { id: 'coffre', c, s: 'Forcer le coffre' });
    if (S.p.distanceTo(me.p) > 9) return;
    const d = S.en(-2.9, -0.3),
      b = S.en(-3, 2.5),
      k = S.en(1, 2.5);
    if (peine > 0) {
      see(d.x, d.y + 1.1, d.z, 0.5, 2.6, { id: 'cellule', s: 'Crocheter la serrure' });
      see(b.x, b.y + 0.4, b.z, 0.6, 2.8, { id: 'peine', s: `Attendre (${duree(peine)})` });
    } else if (saisie) see(k.x, k.y + 0.9, k.z, 0.5, 2.8, { id: 'saisie', s: 'Forcer le coffre des saisies' });
  }
  function action(id, u) {
    if (id === 'rayon') sers(u);
    if (id === 'coffre') force(u.c);
    if (id === 'poche') poche(u.h);
    if (id === 'cellule')
      serrure(
        4,
        () => {
          const g = geolier();
          evade(!!g && voit(g, me.p));
        },
        () => {
          const g = geolier();
          if (!g) return;
          const pres = g.pos.distanceTo(me.p) < 9;
          if (g.dort ? Math.random() < 0.25 : pres) {
            g.eveil = G.clock + 30;
            peine = Math.min(300, peine + 15);
            say(`${N1(g)} : lâche cette serrure ! +15 secondes`, 2.8);
          }
        },
      );
    if (id === 'peine') {
      me.vite = 10;
      me.dodo = false;
      say('Tu attends que ça passe', 2);
    }
    if (id === 'saisie')
      serrure(3, () => {
        rends();
        const g = geolier();
        if (g && voit(g, me.p)) alerte();
        say('Tes affaires sont dans ton sac', 2.6);
      });
  }

  // ---------- Arrestation ----------
  let tic = 0,
    fois = 0;
  function arrete(g) {
    // Filer sans répondre, c'est refuser
    if (++fois > 2) {
      refus = 1;
      fois = 0;
      return say(`${N1(g)} : attrapez-le !`, 2.6);
    }
    const n = Math.max(3, prime),
      peut = me.bag >= n;
    G.gensJ.ouvre(g, `T’es recherché. ${n} pièces d’amende, ou la cellule.`, peut ? [`PAYER (${n})`, 'CELLULE'] : ['CELLULE', 'NON'], k => {
      G.gensJ.fin();
      if (peut && !k) {
        me.bag -= n;
        prime = 0;
        refus = lutte = fois = 0;
        vole.length = 0;
        for (const h of civils) h.ordre = null;
        ton(700, 500, 0.12, 0.12);
        return say(`${N1(g)} : c’est réglé. Refais pas ça`, 3);
      }
      if (!peut && k) {
        refus = 1;
        ajoute(3, false);
        return say(`${N1(g)} : attrapez-le !`, 2.6);
      }
      enferme(g);
    });
  }
  function maj(dt) {
    const v = Math.max(1, me.vite || 1);
    for (const c of V.coffres) if (c.t > 0) c.t -= dt * v;
    V.coffres.forEach(c => (c.m.rotation.x = c.t > 0 ? 1.1 : 0));
    if (me.dead) return;
    // La peine court, plus vite quand on attend
    if (peine > 0) {
      peine -= dt * v;
      if (!dedans() && !me.geste) {
        // Sorti sans passer par la porte : on le remet dedans
        pose(S.en(-2.95, 1.2));
      }
      if (peine <= 0) libere();
    }
    if (fuite > 0) fuite -= dt;
    if ((tic -= dt) > 0) return;
    tic = 0.3;
    // La nuit, les marchands et le geôlier dorment. Le bruit les réveille
    const nuit = climat.night > 0.5;
    for (const h of civils) {
      const dormeur = h.role === 'etal' || (h.role === 'geolier' && h.enPoste);
      h.dort = ((dormeur && nuit) || (h.arrive && (h.acte?.couche || h.acte?.t === 'somme'))) && !(h.eveil > G.clock) && !h.arret && h.colere <= 0;
      if (h.dort && me.noise > (h.pos.distanceTo(me.p) < 5 ? 9 : 24) && h.pos.distanceTo(me.p) < me.noise * 0.7 && !me.vite) {
        h.eveil = G.clock + 30;
        if (h.pos.distanceTo(me.p) < 9) say(`${N1(h)} se réveille`, 1.8);
      }
    }
    if (peine > 0) return;
    if (prime > 0 && !enVille(me.p)) {
      // Loin de la ville, on t'oublie doucement
      prime = Math.max(0, prime - (0.3 * v) / 40);
      lutte = 0;
      for (const h of civils) h.ordre = null;
      return;
    }
    if (prime < SEUIL || fuite > 0) {
      for (const h of civils) h.ordre = null;
      return;
    }
    const L = gardes().sort((a, b) => a.pos.distanceTo(me.p) - b.pos.distanceTo(me.p));
    let pres = null;
    for (const g of L.slice(0, 3)) {
      if (g.dort) continue;
      const d = g.pos.distanceTo(me.p);
      // Ils te cherchent s'ils t'ont vu, et te perdent si tu te caches
      if (d < 40 && voit(g, me.p)) g.vuT = G.clock + 9;
      g.ordre = g.vuT > G.clock ? me.p : null;
      if (g.ordre && d < 3.1) pres ||= g;
    }
    if (!pres) {
      lutte = Math.max(0, lutte - 0.15);
      return;
    }
    if (me.down) {
      if ((lutte += 0.3) > 2) enferme(pres);
      return;
    }
    if (G.car.on) {
      if (!(me.descT > G.clock)) {
        me.descT = G.clock + 7;
        say(`${N1(pres)} : descends de là !`, 2.4);
      }
      return;
    }
    if (!refus) {
      if (!G.appel && !tab.open && !me.geste) arrete(pres);
      return;
    }
    // Tu as refusé : ils te plaquent s'ils restent sur toi
    if ((lutte += 0.3) > 1.6) {
      me.shake = 0.6;
      say('Ils te plaquent au sol', 2);
      enferme(pres);
    }
  }
  const F = {
    maj,
    regarde,
    action,
    signale,
    recu,
    ajoute,
    enferme,
    libere,
    article,
    dedans,
    alerte,
    ouvre,
    serrure,
    SEUIL,
    vole,
    enVille,
    get prime() {
      return Math.round(prime);
    },
    get peine() {
      return peine;
    },
    get saisie() {
      return saisie;
    },
    range: () => ({
      prime: Math.round(prime * 10) / 10,
      peine: Math.round(peine),
      saisie: saisie?.map(o => [o.n, o.kg]) || null,
      vole: [...vole],
      coffres: V.coffres.map(c => Math.round(Math.max(0, c.t || 0))),
    }),
    reprend(d) {
      F.oublie();
      if (!d) return;
      const num = (x, m) => Math.min(m, Math.max(0, Number.isFinite(x) ? x : 0));
      prime = num(d.prime, 99);
      peine = num(d.peine, 300);
      saisie = Array.isArray(d.saisie) ? d.saisie.filter(o => OBJETS[o?.[0]] && o[1] >= 0).map(([n, kg]) => ({ n, kg })) : null;
      vole.push(...(Array.isArray(d.vole) ? d.vole.filter(n => OBJETS[n]) : []));
      (d.coffres || []).forEach((t, i) => V.coffres[i] && (V.coffres[i].t = num(t, 1500)));
      ouvre(peine <= 0);
    },
    oublie() {
      prime = peine = lutte = refus = fuite = 0;
      saisie = null;
      vole.length = 0;
      recus.clear();
      ouvre(true);
      for (const h of civils) h.ordre = null;
    },
  };
  ouvre(true);
  partage(G, {
    get policeJ() {
      return F;
    },
  });
}
