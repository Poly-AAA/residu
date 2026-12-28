// Soins à l'écran : gestes, menu au sol, silhouette, page CORPS de la tablette
import { ZONES, IDS, REPAS } from './corps.js';
import { clamp, touch, partage } from './base.js';
import { objet } from './objets.js';

const AM = '#ffb43c',
  HI = '#ffe2b4',
  OR = '#ff8a5a',
  RG = '#ff4a24',
  BR = '#1c0e07';

export function soins(G) {
  const { me, inp, tab, mech, say, snd, ton, corpsJ: C } = G;
  const a = n => me.items.findIndex(o => o.n === n),
    membre = k => !ZONES[k].vital;
  // Quel soin pour cette zone ? null si rien à faire
  function besoin(k) {
    const Z = me.z[k],
      bon = a('BANDAGE_PROPRE') >= 0 || a('COMPRESSE') >= 0,
      sale = a('BANDAGE_SALE') >= 0;
    if (Z.s > 0.22 && membre(k) && !Z.g) return 'garrot';
    if (Z.s > 0.02 || Z.g || (Z.d > 12 && !Z.b)) return bon || sale ? 'bandage' : Z.s > 0.02 ? (membre(k) && !Z.g ? 'garrot' : 'appuie') : 'manque';
    if (Z.inf > 0 && Z.b === 2) return bon ? 'bandage' : 'manque';
    if (membre(k) && !Z.perdu && Z.d >= C.HORS && !Z.att) return a('ATTELLE') >= 0 ? 'attelle' : 'manque2';
    return null;
  }
  const NOM = { bandage: 'BANDAGE', garrot: 'GARROT', attelle: 'ATTELLE', appuie: 'APPUIE FORT', appel: 'RADIO AU MENTON', serrure: 'SERRURE' };
  function soigne(k) {
    if (me.dead || me.ko || me.geste) return;
    if (!k) {
      const L = IDS.map(k => [k, besoin(k)]).filter(q => q[1]);
      if (!L.length) return say('Rien à soigner', 1.6);
      const poids = ([k, b]) =>
        me.z[k].s * (me.z[k].g ? 0.1 : 1) * 1000 + (b.startsWith('manque') ? -500 : 0) + me.z[k].inf * 100 + me.z[k].d * (ZONES[k].vital ? 1 : 0.4);
      L.sort((x, y) => poids(y) - poids(x));
      k = L[0][0];
    }
    const b = besoin(k);
    if (!b) return say(`${ZONES[k].n} : rien à faire`, 1.6);
    if (b === 'manque') return say('Plus de bandage : fouille un mort, ou commande un kit', 3);
    if (b === 'manque2') return say('Il faut une attelle', 2);
    if (G.car.on && G.car !== mech) return say('Arrête-toi et descends pour te soigner', 2);
    const m = C.bras(k);
    if (!m) return say('Aucun bras valide : appelle à l’aide', 2.6);
    C.pose();
    C.reveil();
    tab.open = false;
    me.aim = false;
    me.geste = {
      k: b,
      z: k,
      mode: b === 'attelle' || b === 'appuie' ? 'tenir' : m === 2 ? 'moment' : 'alterne',
      n: m === 2 ? 3 : 8,
      i: 0,
      t: Math.random(),
      p: 0,
      last: -1,
      f: 0,
    };
  }
  function presse(c) {
    const q = me.geste;
    if (!q) return C.tire(c);
    if (q.mode === 'moment') {
      const x = curseur(q);
      if (Math.abs(x - 0.5) < 0.15) {
        q.i++;
        q.f = 1;
        q.t = q.i % 2 ? Math.PI / 3.1 : 0; // repart du bord : pas de triple appui
        snd(900, 0.8, 0.12, 0.4);
        G.buzz(20);
      } else {
        q.f = -1;
        if (q.z) me.sang = Math.max(1, me.sang - me.z[q.z].s * 2);
        q.i = q.k === 'serrure' ? Math.max(0, q.i - 1) : q.i;
        q.non?.();
        snd(260, 0.8, 0.12, 0.4);
      }
    } else if (q.mode === 'alterne') {
      if (c === q.last) return;
      q.last = c;
      q.i++;
      q.f = 1;
      snd(c ? 700 : 480, 0.8, 0.08, 0.35);
    }
    if (q.i >= q.n) fini(q);
  }
  const curseur = q => 0.5 - 0.5 * Math.cos(q.t * 3.1); // une serrure va aussi vite qu'un bandage
  function fini(q) {
    me.geste = null;
    inp.g1 = inp.g2 = false;
    if (q.k === 'appel') return radio();
    if (q.ok) {
      ton(900, 1400, 0.1, 0.1);
      return q.ok();
    }
    const Z = me.z[q.z],
      prend = n => {
        const i = a(n);
        if (i < 0) return false;
        me.items.splice(i, 1);
        G.weigh();
        return true;
      };
    if (q.k === 'garrot') Z.g = 0.01;
    if (q.k === 'appuie') Z.s = Z.s > 0.12 ? Z.s * 0.45 : 0;
    if (q.k === 'attelle' && prend('ATTELLE')) Z.att = true;
    if (q.k === 'bandage') {
      const net = (Z.inf > 0 || a('BANDAGE_PROPRE') < 0) && prend('COMPRESSE');
      if (net) Z.inf = Math.max(0, Z.inf - 0.5);
      const b = net || prend('BANDAGE_PROPRE') ? 1 : prend('BANDAGE_SALE') ? 2 : 0;
      if (b) Object.assign(Z, { b, s: 0, g: 0 });
      if (b === 2) say('Bandage sale : ça peut s’infecter', 2.4);
    }
    if (q.k === 'garrot') say('Garrot posé : bande la plaie vite', 2.6);
    ton(500, 800, 0.12, 0.12);
    C.bilan();
  }
  function maj(dt) {
    const q = me.geste;
    if (!q) return;
    q.t += dt;
    q.f *= Math.exp(-dt * 5);
    if (q.mode === 'tenir') {
      q.p = clamp(q.p + (inp.g1 ? dt / 2.6 : -dt * 0.4), 0, 1);
      if (q.p >= 1) fini(q);
    }
  }

  // ---------- Appeler à l'aide ----------
  function appelle() {
    if (me.ko || me.geste) return;
    if (me.radioT > 0) return say(me.aide ? 'Copilote : j’arrive, tiens bon' : 'Personne ne répond', 1.8);
    if (!C.bras()) me.geste = { k: 'appel', mode: 'tenir', p: 0, i: 0, n: 1, t: 0, f: 0 };
    else radio();
  }
  const robot = () => !mech.dead && !mech.dark && !mech.on;
  function radio() {
    G.appel = {
      k: 'aide',
      st: 2,
      t: 25,
      who: 'APPEL À L’AIDE',
      txt: robot()
        ? 'Copilote : je t’entends. Je viens ? Un drone de soin coûte 4 pièces.'
        : 'Le robot ne répond pas. Un drone de soin coûte 4 pièces.',
      ch: [robot() ? 'VIENS' : 'CRIER', 'DRONE (4)'],
      f: c => {
        me.radioT = 12;
        if (c) return kit();
        if (robot()) {
          me.aide = 1;
          mech.recall = true;
          mech.auto = null;
          return say('Copilote : j’arrive, tiens bon', 3);
        }
        G.noise(60);
        snd(500, 2, 0.6, 0.6, 'bandpass', 300);
        const A = G.ami;
        if (A.on && !A.trap && A.p.distanceTo(me.p) < 60) setTimeout(() => me.down && C.secours('Voyageur'), 6000);
        else say('Personne à portée de voix', 2.4);
      },
    };
  }
  function kit() {
    if (G.colis) return say('Un drone est déjà en route', 2);
    if (me.bag < 4) return say('Il faut 4 pièces, t’en as ' + me.bag, 2.4);
    me.bag -= 4;
    const x = me.p.x - Math.sin(me.yaw) * 1.8,
      z = me.p.z - Math.cos(me.yaw) * 1.8,
      p = me.p.clone().set(x, G.env.floor(x, me.p.y + 0.6, z), z);
    G.colis = { p, t: 200, y: p.y + 80, q: ['BANDAGE_PROPRE', 'BANDAGE_PROPRE', 'BANDAGE_PROPRE', 'ATTELLE', 'RATION'] };
    say('Drone de soin en route', 2.4);
  }

  // ---------- Dessin ----------
  const teinte = k => {
    const Z = me.z[k];
    return Z.s > 0.02 && !Z.g && (G.clock * 3) % 1 < 0.5
      ? '#fff'
      : Z.d >= C.HORS || Z.inf > 0.5
        ? RG
        : Z.d > 25 || Z.inf
          ? OR
          : Z.b
            ? HI
            : Z.d > 4
              ? '#c98f4e'
              : AM;
  };
  function silhouette(g, x, y, e) {
    for (const k of IDS) {
      const [i, j, w, h] = ZONES[k].r;
      g.fillStyle = g.strokeStyle = teinte(k);
      if (me.z[k].perdu) g.fillRect(x + i * e, y + j * e, w * e, Math.max(1, 2 * e));
      else g.fillRect(x + i * e, y + j * e, w * e, h * e);
    }
  }
  const boite = (g, txt, b, s, plein) => {
    g.fillStyle = plein ? AM : BR;
    g.fillRect(b.x - b.w / 2, b.y - b.h / 2, b.w, b.h);
    g.strokeStyle = AM;
    g.strokeRect(b.x - b.w / 2 + 0.5, b.y - b.h / 2 + 0.5, b.w - 1, b.h - 1);
    txt(s, b.x, b.y + 6, 'center', 18, plein ? BR : AM);
  };
  function dessine(g, txt) {
    const mx = Math.round(G.W / 2),
      my = Math.round(G.HH / 2),
      B = id => G.btns.find(b => b.id === id),
      clig = (G.clock * 3) % 1 < 0.5,
      land = G.W > G.HH;
    if (me.vite) {
      g.fillStyle = me.dodo ? '#0b0502' : '#0b0502b0';
      g.fillRect(0, 0, G.W, G.HH);
      txt(me.dodo ? 'TU DORS' : 'LE TEMPS PASSE', mx, my - 30, 'center', 26, HI);
      txt(G.climat.clock, mx, my + 2, 'center', 24);
      if (!me.dodo) txt(G.policeJ.peine > 0 ? `ENCORE ${Math.ceil(G.policeJ.peine)} S` : `FORCES ${Math.round(me.hp)} %`, mx, my + 26, 'center', 18);
      boite(g, txt, B('vite'), me.dodo ? 'SE RÉVEILLER' : 'ARRÊTER');
      return true;
    }
    const s = B('corps');
    if (G.vis(s)) {
      silhouette(g, s.x, s.y, 0.95);
      const sg = C.saigne();
      if (!tab.open) {
        if (sg > 0.03) txt('SANG ' + Math.round(me.sang) + '%', s.x + 17, s.y - 1, 'left', 16, clig ? '#fff' : RG);
        else if (me.sang < 70) txt('SANG ' + Math.round(me.sang) + '%', s.x + 17, s.y - 1, 'left', 16, OR);
        if (me.faim < 25 || me.forme < 20)
          txt([me.faim < 25 && 'FAIM', me.forme < 20 && 'FATIGUE'].filter(Boolean).join(' '), s.x + 17, s.y + 14, 'left', 16, OR);
      }
    }
    if (me.dead) return false;
    if (me.down && !tab.open) {
      const y = my - (land ? 78 : 70);
      if (!me.geste) {
        txt('À TERRE', mx, y, 'center', 26, RG);
        txt(
          me.ko ? 'LE COPILOTE TE SOIGNE' : !C.stable() ? 'TU SAIGNES' : me.still > 1 ? 'STABLE. TU FAIS LE MORT' : 'STABLE',
          mx,
          y + 20,
          'center',
          18,
          !C.stable() && clig ? '#fff' : AM,
        );
        if (me.aide) txt(`COPILOTE À ${Math.round(Math.hypot(me.p.x - mech.pos.x, me.p.z - mech.pos.z))} M`, mx, y + 38, 'center', 16, HI);
      }
      for (const [id, n] of [
        ['s1', 'SOIGNER'],
        ['s2', 'APPELER'],
        ['s3', C.peut() ? 'SE RELEVER' : 'PATIENTER'],
      ])
        if (G.vis(B(id))) boite(g, txt, B(id), (touch ? '' : { s1: '1 ', s2: '2 ', s3: '3 ' }[id]) + n, id === 's3' && C.peut());
    }
    const q = me.geste,
      rond = (b, n, on) => {
        g.strokeStyle = AM;
        g.lineWidth = 2;
        g.beginPath();
        g.arc(b.x, b.y, b.r, 0, 7);
        g.fillStyle = on ? AM : BR;
        g.fill();
        g.stroke();
        g.lineWidth = 1;
        txt(n, b.x, b.y + 6, 'center', 20, on ? BR : AM);
      };
    if (q && !tab.open) {
      const y = my + (land ? 0 : 60),
        w = 230,
        x = mx - w / 2;
      g.fillStyle = BR;
      g.fillRect(x - 10, y - 34, w + 20, 74);
      g.strokeStyle = AM;
      g.strokeRect(x - 9.5, y - 33.5, w + 19, 73);
      txt(NOM[q.k] + (q.z ? ' : ' + ZONES[q.z].n : ''), mx, y - 15, 'center', 20, HI);
      g.strokeRect(x + 0.5, y - 5.5, w - 1, 16);
      if (q.mode === 'moment') {
        g.fillStyle = q.f > 0.2 ? HI : '#7a4a1c';
        g.fillRect(x + w * 0.35, y - 4, w * 0.3, 13);
        g.fillStyle = q.f < -0.2 ? RG : '#fff';
        g.fillRect(x + 2 + curseur(q) * (w - 8), y - 8, 4, 21);
        txt(`APPUIE DANS LA ZONE  ${q.i}/${q.n}`, mx, y + 30, 'center', 16);
      } else {
        g.fillStyle = AM;
        g.fillRect(x + 2, y - 4, (w - 4) * (q.mode === 'tenir' ? q.p : q.i / q.n), 13);
        txt(q.mode === 'tenir' ? 'GARDE APPUYÉ' : 'ALTERNE DENTS ET MAIN', mx, y + 30, 'center', 16);
      }
      if (q.mode === 'alterne') {
        rond(B('g1'), 'DENTS', B('g1').on);
        rond(B('g2'), 'MAIN', B('g2').on);
      } else rond(B('g3'), q.mode === 'tenir' ? 'TENIR' : 'SERRER', B('g3').on);
      boite(g, txt, B('gx'), 'ANNULER');
    } else if (C.alterne() && !tab.open) {
      rond(B('g1'), 'GAUCHE', B('g1').on);
      if (C.bras() > 1) rond(B('g2'), 'DROITE', B('g2').on);
      txt('TIRE-TOI AVEC LES BRAS', mx, G.HH - (land ? 6 : 34), 'center', 16);
    }
    return false;
  }
  // Page CORPS de la tablette
  tab.corps = (g, x, y, s, zone, txt) => {
    txt('CORPS', x + 10, y + 24, 'left', 20, HI);
    if (me.dur) txt('ENDURANCE +' + me.dur, x + s - 10, y + 24, 'right', 16);
    const L = [
      ['SANG', me.sang],
      ['FAIM', me.faim],
      ['FORME', me.forme],
    ];
    L.forEach(([n, v], i) => {
      const w = (s - 20) / 3,
        X = x + 10 + i * w;
      txt(`${n} ${Math.round(v)}%`, X, y + 42, 'left', 16, v < 25 ? RG : AM);
      g.fillStyle = '#46240f';
      g.fillRect(X, y + 46, w - 8, 5);
      g.fillStyle = v < 25 ? RG : AM;
      g.fillRect(X, y + 46, ((w - 8) * v) / 100, 5);
    });
    const bas = 40,
      y0 = y + 58,
      rh = Math.floor((s - 58 - bas) / 7),
      e = Math.min(2.6, (rh * 7) / 38);
    silhouette(g, x + 34, y0 + (rh * 7) / 2, e);
    IDS.forEach((k, i) => {
      const Z = me.z[k],
        Y = y0 + i * rh,
        X = x + 72,
        w = s - 80,
        ok = Z.d > 4 || Z.s || Z.perdu || Z.inf;
      const e = [
        Z.perdu && 'PERDU',
        Z.s > 0.02 && (Z.g ? 'GARROT' : Z.s > 0.22 ? 'HÉMORRAGIE' : 'SAIGNE'),
        Z.inf > 0 && 'INFECTÉ',
        Z.b === 1 ? 'BANDÉ' : Z.b === 2 && 'BANDÉ SALE',
        Z.att && 'ATTELLE',
        !Z.perdu && Z.d >= C.HORS && !ZONES[k].vital && 'HORS SERVICE',
      ].filter(Boolean);
      g.strokeStyle = besoin(k) ? AM : '#7a4a1c';
      g.strokeRect(X + 0.5, Y + 1.5, w - 1, rh - 4);
      txt(ZONES[k].n, X + 6, Y + rh / 2 + 5, 'left', 16, teinte(k));
      txt(
        ok ? (e.slice(0, 2).join(', ') || 'TOUCHÉ') + ' ' + Math.round(Math.max(0, 100 - Z.d / (ZONES[k].vital ? 1 : 1.25))) + '%' : 'OK',
        X + w - 6,
        Y + rh / 2 + 5,
        'right',
        14,
        ok ? HI : '#a86a2a',
      );
      zone(X, Y, w, rh, () => soigne(k));
    });
    const n = me.items.filter(o => o.n.startsWith('BANDAGE') || o.n === 'COMPRESSE').length,
      r = me.items.filter(o => REPAS[o.n] && o.n !== 'VIANDE').length;
    [
      [`SOIGNER (${n})`, () => soigne()],
      [`MANGER (${r})`, () => C.mange()],
      ['DORMIR', C.dort],
    ].forEach(([t, f], i) => {
      const w = Math.floor((s - 20) / 3),
        X = x + 8 + i * (w + 2),
        Y = y + s - 36;
      g.strokeStyle = AM;
      g.strokeRect(X + 0.5, Y + 0.5, w - 1, 29);
      txt(t, X + w / 2, Y + 20, 'center', 16);
      zone(X, Y - 4, w, 38, f);
    });
  };
  const essai = {
    blesse: () => G.corpsJ.blesse(9),
    terre: () => {
      if (me.down) return;
      const T = me.z.torse;
      C.coup('torse', Math.max(0, 112 * (1 + me.dur / 100) - T.d));
      if (!me.z.jambeG.perdu) C.coup('jambeG', Math.max(0, 90 - me.z.jambeG.d));
      C.bilan();
    },
    membre: () => {
      const L = ['brasG', 'brasD', 'jambeG', 'jambeD'].filter(k => !me.z[k].perdu);
      if (L.length) C.perd(L[(Math.random() * L.length) | 0]);
      C.bilan();
    },
    soin: () => {
      C.guerir();
      me.faim = me.forme = me.water = me.cap = 100;
      me.cold = 0;
      for (const n of ['BANDAGE_PROPRE', 'BANDAGE_PROPRE', 'ATTELLE', 'RATION']) me.items.push(objet(n));
      G.weigh();
      say('Remis à neuf', 1.8);
    },
  };
  const F = { soigne, presse, maj, appelle, kit, dessine, besoin, essai };
  partage(G, {
    get soinsJ() {
      return F;
    },
  });
}
