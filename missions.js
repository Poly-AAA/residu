// Missions : une à la fois. On te la donne en parlant, tu la fais, tu la trahis ou tu la rates
import { V3, rnd, partage, cfg } from './base.js';
import { Human } from './humains.js';
import { ground } from './world.js';
import { MISSIONS, ANNONCES } from './histoires.js';
import { OBJETS, objet } from './objets.js';
import { UNITE } from './atelier.js';

const TUE = ['mission_21', 'mission_22'],
  OU = { mission_1: 'camp', mission_2: 'ville', mission_3: 'cube', mission_4: 'bande', mission_5: 'prison', mission_6: 'camp' },
  DUREE = 720;
export function missions(G) {
  const { scene, env, me, tab, humans, bots, tracks, say, ton, snd } = G,
    { tous, civils, camp, etal, cube, decors, pense, reput, humeur, N1, clan } = G.gensJ;
  const V = G.villeJ;
  let M = null;
  const faites = [];
  const nom = n => OBJETS[n].nom.toLowerCase(),
    surMoi = n => Math.round(me.items.reduce((s, o) => s + (o.n !== n ? 0 : UNITE[n] && n !== 'ESSENCE' ? Math.max(1, o.kg / UNITE[n]) : 1), 0)),
    besoin = L => Object.entries(L.reduce((t, n) => ((t[n] = (t[n] || 0) + 1), t), {})),
    complet = L => besoin(L).every(([n, k]) => surMoi(n) >= k),
    rends = L => {
      for (const n of L) G.atelierJ.prendSur(n);
      G.weigh();
    },
    recois = L => {
      for (const n of L) UNITE[n] && n !== 'ESSENCE' ? G.atelierJ.donne(n, 1) : me.items.push(n === 'ESSENCE' ? { n, kg: 8 } : objet(n));
      G.weigh();
    };
  // Celui qu'on accompagne : il suit à pied et monte avec toi
  const esc = new Human(scene, 1, env);
  esc.root.visible = false;
  esc.onStep = (x, z, y, w, l) => tracks.add(G.clock, x, z, y, w, l);

  const wrap = (t, n) => {
    const L = [''];
    for (const m of t.split(' ')) (L[L.length - 1] + ' ' + m).trim().length > n ? L.push(m) : (L[L.length - 1] = (L[L.length - 1] + ' ' + m).trim());
    return L;
  };
  const def = () => MISSIONS[M.i],
    genre = q => (q[2] !== 'chasse' ? q[2] : TUE.includes(q[0]) ? 'tue' : q[0] === 'mission_23' ? 'machine' : 'rapporte');
  // Où aller maintenant
  function cap() {
    if (!M) return me.p;
    const g = genre(def()),
      donneur = tous[M.h].pos;
    if (M.st) return donneur;
    if (g === 'livraison' || g === 'dette' || g === 'tue') return tous[M.c]?.pos || donneur;
    if (g === 'machine') return bots[M.c]?.pos || donneur;
    if (g === 'recherche') return M.p;
    if (g === 'escorte') return M.p;
    return donneur;
  }
  const mark = { n: 'MISSION', big: 1, p: () => cap(), ok: () => !!M };
  const vivant = h => h && !h.dead && !h.off;
  function dest(q, h) {
    const o = OU[q[0]],
      L = tous.filter(
        t =>
          t !== h &&
          vivant(t) &&
          (o === 'camp'
            ? t.chez === camp
            : o === 'cube'
              ? t.chez === cube
              : o === 'ville'
                ? t.role === 'boutique' || t.role === 'flane'
                : o === 'prison'
                  ? t.role === 'geolier'
                  : humans.includes(t)),
      );
    return L.sort((a, b) => a.pos.distanceTo(me.p) - b.pos.distanceTo(me.p))[o === 'bande' ? 0 : (Math.random() * L.length) | 0];
  }
  // Prépare une mission pour lui. Rien si ce n'est pas possible
  function prepare(i, h) {
    const q = MISSIONS[i],
      g = genre(q),
      m = { i, h: tous.indexOf(h), st: 0, t: DUREE, c: -1, p: null };
    if (g === 'livraison') {
      const d = dest(q, h);
      if (!d || d.pos.distanceTo(h.pos) < 25) return null;
      m.c = tous.indexOf(d);
    } else if (g === 'dette') {
      const L = civils.filter(
        t => t !== h && vivant(t) && clan(t) !== clan(h) && t.pos.distanceTo(h.pos) > 20 && t.role !== 'vigile' && t.role !== 'geolier',
      );
      if (!L.length) return null;
      m.c = tous.indexOf(L[(Math.random() * L.length) | 0]);
    } else if (g === 'tue' || g === 'machine') {
      const L = (g === 'tue' ? humans : bots.filter(b => !b.human))
        .filter(b => b !== h && vivant(b))
        .sort((a, b) => a.pos.distanceTo(me.p) - b.pos.distanceTo(me.p));
      if (!L.length) return null;
      m.c = (g === 'tue' ? tous : bots).indexOf(L[Math.min(1, L.length - 1)]);
    } else if (g === 'recherche') {
      const L = decors.filter(l => l.p.distanceTo(me.p) > 40).sort((a, b) => a.p.distanceTo(me.p) - b.p.distanceTo(me.p)),
        l = L[(Math.random() * Math.min(5, L.length)) | 0];
      m.p = l.en(l.q.gens[0]?.[0] ?? 0.5, l.q.gens[0]?.[2] ?? -2.6);
      m.p.y = env.floor(m.p.x, l.p.y + 1.2, m.p.z);
    } else if (g === 'escorte') {
      const L = [camp.p, etal.p, cube.p, V.C].filter(p => p.distanceTo(h.pos) > 70);
      m.p = (q[0] === 'mission_15' && cube.p.distanceTo(h.pos) > 70 ? cube.p : L[(Math.random() * L.length) | 0]).clone();
    }
    return m;
  }
  const repos = new Map(); // celui qui vient d'en donner une attend
  function offre(h) {
    if (M || h.dead || h.fuit > 0 || humeur(h) === 'hostile' || repos.get(h) > G.clock) return null;
    const L = MISSIONS.map((q, i) => i).filter(i => MISSIONS[i][1] === h.groupe);
    L.sort((a, b) => faites.lastIndexOf(a) - faites.lastIndexOf(b) || ((a * 7 + h.qui) % 5) - ((b * 7 + h.qui) % 5));
    for (const i of L) {
      const m = prepare(i, h);
      if (m) return m;
    }
    return null;
  }
  function propose(h) {
    const m = offre(h);
    if (!m) return false;
    const q = MISSIONS[m.i];
    G.gensJ.ouvre(h, `${q[4]} ${q[6]} pièces.`, ['J’ACCEPTE', 'NON'], k => {
      if (k) {
        repos.set(h, G.clock + 90);
        G.gensJ.fin();
        return say(`${N1(h)} : tant pis`, 1.8);
      }
      M = m;
      const g = genre(q);
      if (g === 'livraison') recois(q[5]);
      if (g === 'escorte') {
        esc.spawn(h.pos.x + 1.2, h.pos.z + 1.2);
        esc.root.visible = true;
        M.e = [esc.pos.x, esc.pos.z];
        M.bord = false;
      }
      tab.target = mark;
      ton(520, 880, 0.12, 0.12);
      G.gensJ.fin();
      say(`Mission : ${q[3].toLowerCase()}. ${ou()}`, 4);
    });
    return true;
  }
  const ou = () => {
    const g = genre(def()),
      d = Math.round(cap().distanceTo?.(me.p) ?? 0);
    if (M.st) return `Retourne voir ${N1(tous[M.h])}`;
    if (g === 'rapporte') return `Rapporte : ${[...new Set(def()[5])].map(nom).join(', ')}`;
    if (g === 'livraison' || g === 'dette') return `Va voir ${N1(tous[M.c])}, à ${d} m`;
    if (g === 'tue') return `Cible à ${d} m`;
    if (g === 'machine') return `Machine à ${d} m`;
    if (g === 'escorte') return `Emmène-le à ${d} m`;
    return `Cherche à ${d} m`;
  };
  function finit(ok, h = tous[M.h], silence) {
    const q = def(),
      d = tous[M.h];
    faites.push(M.i);
    if (faites.length > 24) faites.shift();
    repos.set(d, G.clock + 120);
    if (ok) {
      me.bag += q[6];
      pense(d, 18);
      reput(clan(d), 3, false);
      d.faits.add('mission');
      ton(660, 1320, 0.25, 0.14);
      say(`${N1(h)} : ${q[8]} +${q[6]} pièces`, 4.4);
    } else {
      pense(d, genre(q) === 'livraison' ? -30 : -16);
      reput(clan(d), genre(q) === 'livraison' ? -6 : -3, false);
      ton(300, 120, 0.3, 0.14);
      if (!silence) say(`${N1(d)} : ${q[9]}`, 4);
    }
    esc.root.visible = false;
    M = null;
    if (tab.target === mark) tab.target = null;
  }
  // Parler à quelqu'un qui compte pour la mission. Vrai si c'est réglé ici
  function parle(h) {
    if (!M) return false;
    const q = def(),
      g = genre(q),
      i = tous.indexOf(h);
    if (i === M.h) {
      const rapporte = ['recherche', 'dette', 'rapporte'].includes(g);
      if (rapporte ? complet(q[5]) && (g === 'rapporte' || M.st || g === 'recherche') : M.st) {
        G.gensJ.ouvre(
          h,
          rapporte ? 'Alors, t’as ce que j’ai demandé ?' : 'Alors, c’est fait ?',
          [rapporte ? 'VOILÀ' : 'C’EST FAIT', 'PAS ENCORE'],
          k => {
            G.gensJ.fin();
            if (k) return;
            if (rapporte) rends(q[5]);
            finit(true, h);
          },
        );
        return true;
      }
      G.gensJ.ouvre(h, `T’as pas fini. ${ou()}.`, ['J’Y VAIS', 'J’ABANDONNE'], k => {
        G.gensJ.fin();
        if (k) finit(false);
      });
      return true;
    }
    if (i !== M.c || M.st) return false;
    if (g === 'livraison') {
      const L = q[5];
      if (!complet(L)) {
        G.gensJ.ouvre(h, 'Il manque des choses. On m’avait promis tout le lot.', ['JE REVIENS', 'C’EST PERDU'], k => {
          G.gensJ.fin();
          if (k) finit(false);
        });
        return true;
      }
      G.gensJ.ouvre(
        h,
        `C’est pour moi, ça ? ${besoin(L)
          .map(([n, k]) => `${k > 1 ? k + ' ' : ''}${nom(n)}`)
          .join(', ')}.`,
        ['TIENS', 'PLUS TARD'],
        k => {
          G.gensJ.fin();
          if (k) return;
          rends(L);
          pense(h, 8);
          finit(true, h);
        },
      );
      return true;
    }
    if (g === 'dette') {
      const prix = Math.ceil(q[6] / 2);
      G.gensJ.ouvre(
        h,
        M.ref ? 'Je t’ai dit non. Me fais pas répéter.' : 'La dette ? J’ai presque rien, tu sais.',
        [M.ref ? 'JE RIGOLE PAS' : 'PAIE', `JE PAIE (${prix})`],
        k => {
          G.gensJ.fin();
          if (k) {
            if (me.bag < prix) return say('T’as pas assez de pièces', 2);
            me.bag -= prix;
            recois(q[5]);
            M.st = 1;
            pense(h, 20);
            return say(`${N1(h)} : j’oublierai pas ça`, 3);
          }
          const cede = Math.random() * 10 + (M.ref ? 3 : 0) > h.courage;
          pense(h, M.ref ? -18 : -5);
          if (cede) {
            recois(q[5]);
            M.st = 1;
            return say(`${N1(h)} : tiens, prends. Et va-t’en`, 3);
          }
          M.ref = 1;
          say(`${N1(h)} : non. J’ai rien pour toi`, 3);
        },
      );
      return true;
    }
    return false;
  }
  function regarde(see) {
    if (M && !M.st && genre(def()) === 'recherche' && M.p.distanceTo(me.p) < 6)
      see(M.p.x, M.p.y + 0.35, M.p.z, 0.5, 3, { id: 'mission', s: 'Récupérer' });
  }
  function ramasse() {
    recois(def()[5]);
    M.st = 1;
    colis.visible = false;
    snd(500, 0.8, 0.25, 0.35);
    say(`Trouvé : ${[...new Set(def()[5])].map(nom).join(', ')}. ${ou()}`, 4);
  }
  // Le paquet à retrouver
  const colis = G.villeJ.paquet();
  function mort(h) {
    if (!M) return;
    if (genre(def()) === 'tue' && tous.indexOf(h) === M.c && !M.st) {
      M.st = 1;
      setTimeout(() => M && say(`C’est fait. ${ou()}`, 3.4), 1500);
    } else if (tous.indexOf(h) === M.h) {
      M.h0 = 1;
      setTimeout(() => {
        if (!M) return;
        say(`${N1(h)} est mort. Plus personne pour te payer`, 3.4);
        faites.push(M.i);
        esc.root.visible = false;
        M = null;
        if (tab.target === mark) tab.target = null;
      }, 0);
    } else if (tous.indexOf(h) === M.c && !M.st) setTimeout(() => M && finit(false), 1200);
  }
  let tic = 0;
  function maj(dt) {
    radio(dt);
    colis.visible = !!M && !M.st && genre(def()) === 'recherche' && M.p.distanceTo(me.p) < 90;
    if (colis.visible) colis.position.copy(M.p);
    if (!M || me.dead) return;
    const g = genre(def());
    M.t -= dt * Math.max(1, me.vite || 1);
    if (M.t <= 0) return finit(false);
    if (M.t < 120 && !M.dit) {
      M.dit = 1;
      say('Mission : plus que deux minutes', 2.6);
    }
    if (g === 'machine' && !M.st && bots[M.c]?.dead) {
      M.st = 1;
      say(`Machine détruite. ${ou()}`, 3.4);
    }
    if (g !== 'escorte') return;
    // L'escorté
    const d = esc.pos.distanceTo(me.p);
    if (M.bord) {
      esc.pos.copy(me.p).setY(ground(me.p.x, me.p.z));
      esc.center.copy(me.p);
      if (!G.car.on) {
        const p = G.car.root?.position || me.p;
        esc.spawn(me.p.x + Math.sign(me.p.x - p.x || 1) * 1.1, me.p.z + 0.8);
        esc.root.visible = true;
        M.bord = false;
      }
    } else if (G.car.on && d < 9) {
      M.bord = true;
      esc.root.visible = false;
      say('Il monte avec toi', 1.8);
    } else {
      if ((tic -= dt) < 0) {
        tic = 0.4;
        esc.goal = d > 3 ? [me.p.x + rnd(-0.8, 0.8), me.p.z + rnd(-0.8, 0.8)] : [esc.pos.x, esc.pos.z];
        esc.t = 5;
        esc.court = d > 7;
        // Coincé loin derrière : il te rattrape hors de vue
        if (d > 34 && !(M.perdu > 0)) M.perdu = 14;
      }
      if (d > 34) {
        if ((M.perdu -= dt) < 0) {
          const a = me.yaw + rnd(-0.5, 0.5),
            x = me.p.x + Math.sin(a) * 9,
            z = me.p.z + Math.cos(a) * 9;
          if (env.floor(x, ground(x, z) + 4, z) < ground(x, z) + 0.05) esc.spawn(x, z);
          M.perdu = 0;
        }
      } else M.perdu = 0;
      esc.civil = true;
      esc.update(
        dt,
        me.p,
        () => false,
        () => {},
      );
    }
    M.e = [esc.pos.x, esc.pos.z];
    // Des pillards guettent, seulement hors mode test
    const reste = Math.hypot(M.p.x - me.p.x, M.p.z - me.p.z);
    if (!M.guet && def()[7] > 1 && !cfg.foes && reste < 90) {
      M.guet = 1;
      humans
        .filter(h => !h.dead && !h.off && h.pos.distanceTo(me.p) > 45)
        .sort((a, b) => a.pos.distanceTo(me.p) - b.pos.distanceTo(me.p))
        .slice(0, def()[7])
        .forEach(h => {
          h.leader = null;
          h.heard = { x: me.p.x, z: me.p.z, t: 60 };
        });
      say('Quelqu’un vous suit', 2.6);
    }
    if (reste < 16 && (M.bord || d < 14)) finit(true, tous[M.h]);
  }

  // ---------- Stations de radio ----------
  const STATIONS = ['', 'VILLE', 'NOMADES', 'MARCHANDS', 'PILLARDS', 'CULTE'];
  let station = 0,
    prochaine = 0;
  const dernieres = [];
  function radio(dt) {
    if (!station || me.dead || me.down || (prochaine -= dt) > 0 || G.msg.t > 0 || G.appel || tab.open) return;
    const L = ANNONCES.filter(a => a[0] === STATIONS[station] && !dernieres.includes(a[1])),
      a = L[(Math.random() * L.length) | 0];
    if (!a) return dernieres.splice(0, 6);
    dernieres.push(a[1]);
    if (dernieres.length > 9) dernieres.shift();
    prochaine = rnd(22, 40);
    snd(2400, 1, 0.5, 0.05, 'bandpass', 2000);
    G.blah();
    say(`Radio : ${a[1]}`, 5);
  }
  const change = () => {
    station = (station + 1) % STATIONS.length;
    prochaine = 1.5;
    ton(300 + station * 90, 500 + station * 90, 0.08, 0.1);
  };

  // Page MISSION de la tablette
  tab.mission = (g, x, y, s, zone, txt) => {
    if (!M) {
      txt('AUCUNE MISSION', x + 10, y + 26, 'left', 20, '#ffe2b4');
      txt('PARLE AUX GENS, ILS ONT DU TRAVAIL', x + 10, y + 50, 'left', 16);
      return;
    }
    const q = def();
    let Y = y + 26;
    txt(q[3], x + 10, Y, 'left', 22, '#ffe2b4');
    const mn = Math.floor(M.t / 60),
      sc = String(Math.floor(M.t % 60)).padStart(2, '0');
    txt(`${mn}:${sc}`, x + s - 10, Y, 'right', 20, M.t < 120 ? '#ff4a24' : '#ffb43c');
    Y += 24;
    const bloc = (t, c) => {
      for (const l of wrap(t.toUpperCase(), Math.floor((s - 20) / 6.7))) {
        txt(l, x + 10, Y, 'left', 16, c);
        Y += 17;
      }
      Y += 6;
    };
    bloc(q[4]);
    bloc(`${ou()}. Gain : ${q[6]} pièces`, '#ffe2b4');
    if (['recherche', 'dette', 'rapporte', 'livraison'].includes(genre(q)))
      bloc(
        'Objets : ' +
          besoin(q[5])
            .map(([n, k]) => `${nom(n)} ${Math.min(k, surMoi(n))}/${k}`)
            .join(', '),
      );
    bloc('Ou alors : ' + q[10], '#c98a3a');
    const w = Math.floor((s - 26) / 2),
      B = (X, n, f) => {
        g.strokeStyle = '#ffb43c';
        g.strokeRect(X + 0.5, y + s - 43.5, w, 34);
        txt(n, X + w / 2, y + s - 20, 'center', 18);
        zone(X, y + s - 44, w, 35, f);
      };
    B(x + 9, 'SUIVRE', () => {
      tab.target = mark;
      tab.page = 0;
    });
    B(x + 15 + w, 'ABANDONNER', () => {
      G.tablet();
      finit(false);
    });
  };
  const F = {
    propose,
    parle,
    offre,
    regarde,
    ramasse,
    mort,
    maj,
    change,
    mark,
    esc,
    finit,
    genre: () => M && genre(def()),
    station: () => STATIONS[station] || 'ÉTEINTE',
    titre: () => (M ? def()[3] : 'AUCUNE'),
    get M() {
      return M;
    },
    lance(i, h) {
      const m = prepare(i, h);
      M = m;
      if (!m) return null;
      if (genre(def()) === 'livraison') recois(def()[5]);
      if (genre(def()) === 'escorte') {
        esc.spawn(h.pos.x + 1.2, h.pos.z + 1.2);
        esc.root.visible = true;
      }
      return m;
    },
    range: () => ({
      m: M && {
        i: M.i,
        h: M.h,
        st: M.st,
        t: Math.round(M.t),
        c: M.c,
        p: M.p && [M.p.x, M.p.y, M.p.z],
        e: M.e,
        ref: M.ref,
        guet: M.guet,
        qui: tous[M.h].qui,
        bord: M.bord,
      },
      faites: [...faites],
      station,
    }),
    reprend(d) {
      M = null;
      faites.length = 0;
      esc.root.visible = false;
      station = STATIONS[d?.station] ? d.station : 0;
      for (const i of Array.isArray(d?.faites) ? d.faites : []) if (MISSIONS[i]) faites.push(i);
      const m = d?.m;
      if (!m || !MISSIONS[m.i] || !tous[m.h] || tous[m.h].qui !== m.qui) return;
      const g = genre(MISSIONS[m.i]);
      if (['recherche', 'escorte'].includes(g) && !(Array.isArray(m.p) && m.p.every(Number.isFinite))) return;
      if (['livraison', 'dette', 'tue'].includes(g) && !tous[m.c]) return;
      if (g === 'machine' && !bots[m.c]) return;
      M = { ...m, st: m.st ? 1 : 0, t: Math.min(DUREE, Math.max(5, +m.t || 60)), p: m.p ? V3(...m.p) : null };
      if (g === 'escorte') {
        const e = Array.isArray(m.e) && m.e.every(Number.isFinite) ? m.e : [me.p.x + 1.5, me.p.z];
        esc.spawn(e[0], e[1]);
        esc.root.visible = !M.bord;
      }
    },
    oublie() {
      M = null;
      faites.length = 0;
      esc.root.visible = false;
      if (tab.target === mark) tab.target = null;
    },
  };
  partage(G, {
    get missionsJ() {
      return F;
    },
  });
}
