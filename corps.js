// Corps : sept zones, sang, faim, sommeil, infections, état au sol, mort. Règles seulement, l'écran est dans soins.js
import { Human } from './humains.js';
import { ground, SPAWN } from './world.js';
import { OBJETS, objet } from './objets.js';
import { clamp, rnd, V3, cfg, U, partage } from './base.js';

// p : chance d'être touché. vital : compte pour la chute. x, y, w, h : dessin de la silhouette
export const ZONES = {
  tete: { n: 'TÊTE', p: 8, vital: 1, r: [-3, -16, 6, 6] },
  torse: { n: 'TORSE', p: 26, vital: 1, r: [-5, -9, 10, 7] },
  ventre: { n: 'VENTRE', p: 16, vital: 0.85, r: [-4, -1, 8, 4] },
  brasG: { n: 'BRAS G', p: 12, r: [-9, -9, 3, 12] },
  brasD: { n: 'BRAS D', p: 12, r: [6, -9, 3, 12] },
  jambeG: { n: 'JAMBE G', p: 13, r: [-4, 4, 3, 12] },
  jambeD: { n: 'JAMBE D', p: 13, r: [1, 4, 3, 12] },
};
export const IDS = Object.keys(ZONES);
const MEMBRES = ['brasG', 'brasD', 'jambeG', 'jambeD'];
const PRISES = ['PISTOLET', 'PISTOLET', 'PETOIRE', 'PETOIRE', 'FUSIL_SCIE', 'CRACHE_FER', 'POIVRIERE', 'TOUSSEUSE', 'LAME_SCIE', 'MASSE_PLAQUE'];
export const REPAS = {
  VIANDE: 12,
  RATION: 60,
  VIANDE_SECHEE: 35,
  VIANDE_GRILLEE: 45,
  BOUILLON: 40,
  RAGOUT: 75,
  PLANTE_ROTIE: 20,
  PAIN_SEC: 25,
  GALETTE: 30,
  BROCHETTE: 45,
  SOUPE_VILLE: 55,
  RAGOUT_EPICE: 80,
  BISCUIT: 15,
};
const HORS = 80, // au-delà, un membre ne sert plus
  SOLIDE = 125; // même seuil, avec une attelle
const neuve = () => ({ d: 0, s: 0, b: 0, inf: 0, att: false, perdu: false, g: 0 });

export function corps(G) {
  const { scene, env, me, inp, bots, mech, tab, climat, say, snd, ton, drop, HALF, body } = G;
  Object.assign(me, {
    z: {},
    sang: 100,
    faim: 100,
    forme: 100,
    dur: 0,
    down: false,
    sol: 0,
    elan: 0,
    cote: 0,
    vite: 0,
    port: null,
    ko: 0,
    aide: 0,
    aideT: 0,
    radioT: 0,
    still: 0,
    vies: 1,
  });
  const guerir = () => {
    for (const k of IDS) me.z[k] = neuve();
    Object.assign(me, { sang: 100, down: false, geste: null, vite: 0, ko: 0, aide: 0, aideT: 0, radioT: 0, elan: 0, hp: 100 });
  };
  guerir();
  // Début dur : un pistolet bricolé et quinze balles
  me.items.push(
    objet('PISTOLET'),
    { n: 'BALLES', kg: 0.3 },
    objet('BANDAGE_PROPRE'),
    objet('BANDAGE_PROPRE'),
    objet('ATTELLE'),
    objet('RATION'),
    objet('RATION'),
  );
  me.ammo = 5;

  const marche = k => {
    const Z = me.z[k];
    return !Z.perdu && Z.d < (Z.att ? SOLIDE : HORS);
  };
  const bras = (sauf = '') => ['brasG', 'brasD'].filter(k => k !== sauf && marche(k)).length,
    jambes = () => ['jambeG', 'jambeD'].filter(marche).length,
    saigne = () => IDS.reduce((a, k) => a + (me.z[k].g ? me.z[k].s * 0.08 : me.z[k].s), 0),
    stable = () => saigne() < 0.03,
    infecte = () => Math.max(...IDS.map(k => me.z[k].inf));

  // Vitesse à pied : une jambe touchée fait boiter
  const allure = () => {
    let k = 0;
    for (const j of ['jambeG', 'jambeD']) {
      const Z = me.z[j];
      k += marche(j) ? 1 - (Z.d / 200) * (Z.att ? 0.5 : 1) : 0;
    }
    k = jambes() < 2 ? 0.42 : k / 2;
    return k * (me.port ? 0.55 : 1) * (me.geste ? 0.25 : 1) * (me.forme < 10 || me.faim <= 0 ? 0.85 : 1);
  };
  const court = () => jambes() === 2 && allure() > 0.72 && me.forme > 5 && !me.port && !me.geste;
  // Au sol : les bras tirent, les jambes poussent. Sans jambes, il faut alterner les deux bras
  const alterne = () => me.down && jambes() === 0 && bras() > 0;
  const rampe = () => (alterne() ? (me.elan > 0 ? 1.2 : 0) : [0.32, 0.55, 0.95][bras()] * (jambes() || bras() ? 1 : 0));
  function tire(c) {
    if (!alterne() || (bras() === 2 && c === me.cote)) return;
    me.cote = c;
    me.elan = bras() === 2 ? 0.45 : 0.3;
    snd(260, 0.8, 0.16, 0.25);
    G.noise(4);
  }

  // ---------- Prendre un coup ----------
  function coup(k, d, fort = 1) {
    let Z = me.z[k];
    if (Z.perdu) Z = me.z[(k = 'torse')];
    if (G.a('VESTE_CUIR') && ['torse', 'brasG', 'brasD'].includes(k)) d *= 0.72;
    const avant = Z.d;
    Z.d = Math.min(200, Z.d + d);
    if (d > 8) Z.b = 0;
    Z.s = Math.min(0.32, Z.s + d ** 1.5 * 0.0009 * fort);
    if (MEMBRES.includes(k)) {
      if (avant >= 85 && d >= 18 && Math.random() < 0.12) perd(k);
      else if (avant < HORS && Z.d >= HORS) {
        Z.att = false;
        say(`${ZONES[k].n} hors service`, 2.2);
      }
    }
  }
  function perd(k) {
    const Z = me.z[k];
    Object.assign(Z, { perdu: true, d: 60, s: 0.5, b: 0, g: 0, att: false, inf: 0 });
    me.shake = 1;
    G.buzz([80, 40, 160]);
    say(`${ZONES[k].n} arrachée : garrot, vite`.replace('BRAS G arrachée', 'BRAS G arraché').replace('BRAS D arrachée', 'BRAS D arraché'), 3.4);
  }
  const hasard = () => {
    let r = Math.random() * 100;
    for (const k of IDS) if ((r -= ZONES[k].p) < 0) return k;
    return 'torse';
  };
  function blesse(n, ou = 'balle') {
    if (me.dead || n <= 0) return;
    reveil();
    me.safe = 5;
    U.choc.value = 1;
    me.shake = 0.5;
    snd(1400, 2, 0.2, 0.5, 'bandpass');
    G.buzz(30);
    if (me.geste) {
      me.geste = null;
      say('Geste interrompu', 1.2);
    }
    if (ou === 'chute') {
      coup('jambeG', n * rnd(0.3, 1), 0.3);
      coup('jambeD', n * rnd(0.3, 1), 0.3);
      coup(Math.random() < 0.6 ? 'torse' : hasard(), n * 0.5, 0.4);
    } else if (ou === 'choc') {
      coup(hasard(), n, 0.5);
      coup(hasard(), n, 0.5);
    } else coup(ZONES[ou] ? ou : hasard(), n * 2.2);
    bilan();
  }
  const brule = n => {
    me.z.torse.d = Math.min(95, me.z.torse.d + n);
    me.safe = 5;
  };
  // Ce qui reste de forces, puis chute ou mort
  function bilan() {
    const res = 1 + me.dur / 100;
    let v = 0,
      m = 0;
    for (const k of IDS) {
      const Z = me.z[k];
      if (ZONES[k].vital) v = Math.max(v, Z.d * ZONES[k].vital);
      else m += Z.d;
    }
    me.hp = Math.min(100 - v / res - Math.min(25, m * 0.1), (me.sang - 25) / 0.75, Math.max(15, me.cap - infecte() * 45));
    const cause = me.sang <= 0 ? 'Vidé de ton sang' : v >= Math.min(195, 180 * res) ? 'Blessure mortelle' : null;
    if (cause) return mort(cause);
    if (!me.down && (me.hp <= 0 || (jambes() === 0 && !mech.on))) tombe();
    me.hp = clamp(me.hp, me.down ? 0 : 1, 100);
  }

  // ---------- À terre ----------
  function tombe() {
    reveil();
    inp.fire = inp.use = inp.use2 = false;
    me.aim = false;
    me.vault = null;
    me.crouch = false;
    tab.open = false;
    pose();
    if (mech.on) {
      if (mech.me) G.stand();
      me.ko = 4;
      say('Copilote : tiens bon, j’arrive', 3);
    } else {
      G.leave(true);
      G.stow();
      if (!jambes()) say('Tes jambes ne portent plus', 2.6);
    }
    me.down = true;
    me.geste = null;
    me.still = 0;
    ton(200, 50, 0.8, 0.3, 'sawtooth');
    for (const o of bots)
      if (!o.dead && o.state !== 'ronde') {
        o.state = 'ronde';
        o.shots = 0;
        o.heard = null;
        o.t = 0;
      }
  }
  const peut = () => me.down && !me.ko && me.hp >= 10 && jambes() > 0 && stable();
  function leve() {
    if (!peut()) {
      say(!jambes() ? 'Tes jambes ne portent plus' : !stable() ? 'Arrête le sang d’abord' : 'Trop faible, repose-toi', 2);
      return;
    }
    reveil();
    me.down = false;
    me.aide = 0;
    me.dur = Math.min(30, me.dur + 4);
    say('Debout. Endurance +4', 2.2);
    snd(300, 0.8, 0.2, 0.4);
  }
  // Quelqu'un te soigne : sang arrêté, blessures bandées, de quoi tenir debout
  function secours(qui) {
    const res = 1 + me.dur / 100;
    for (const k of IDS) {
      const Z = me.z[k];
      if (Z.d > 8 || Z.s) Object.assign(Z, { s: 0, b: 1, g: 0 });
      if (ZONES[k].vital) Z.d = Math.min(Z.d, 72 * res);
      else if (!Z.perdu && Z.d >= HORS) Z.att = true;
      if (!Z.perdu && Z.d >= SOLIDE) Z.d = SOLIDE - 5;
    }
    me.sang = Math.max(me.sang, 45);
    me.ko = 0;
    me.aide = 0;
    me.dur = Math.min(30, me.dur + 4);
    me.down = jambes() === 0 && !mech.on;
    bilan();
    say(`${qui} : c’est bandé, doucement`, 3);
  }

  // ---------- Mort ----------
  const dep = new Human(scene, 2, env); // ton ancien corps
  dep.root.visible = false;
  dep.mien = true;
  function depouille(x, z, dt0 = 0.001) {
    dep.spawn(x, z);
    dep.state = 'mort';
    dep.gourd = false;
    dep.fouille = true;
    dep.dead = true;
    dep.die({ x: 0, y: 0, z: 0.1 });
    dep.corpse = dt0;
  }
  function mort(cause) {
    if (me.dead) return;
    reveil();
    G.leave(true);
    G.stow();
    pose();
    tab.open = false;
    Object.assign(me, { hp: 0, vault: null, geste: null, down: false, ko: 0, aide: 0, cause, fin: !!cfg.mort });
    me.dead = me.deadT = cfg.mort ? 7 : 3.4;
    inp.fire = false;
    if (me.items.length) {
      G.putSac(V3(me.p.x + 0.6, me.p.y - HALF, me.p.z), me.items.splice(0));
      G.weigh();
    }
    if (me.bag) {
      const n = Math.min(12, me.bag);
      drop(me.p, n, me.bag / n);
    }
    me.bag = 0;
    depouille(me.p.x, me.p.z);
    dep.pos.y = me.p.y - HALF;
    ton(300, 25, 1.4, 0.4, 'sawtooth');
  }
  function renait() {
    const fin = me.fin;
    guerir();
    Object.assign(me, { cold: 0, cap: 100, water: 100, faim: 100, forme: 100, fin: false });
    if (!fin) {
      me.items.push(objet('PISTOLET'), { n: 'BALLES', kg: 0.2 }, objet('BANDAGE_PROPRE'), objet('BANDAGE_PROPRE'), objet('RATION'));
      G.armesJ.equipe('PISTOLET', true);
      me.ammo = 5;
      G.weigh();
      return 'Kit de base fourni';
    }
    // Quelqu'un d'autre, ailleurs, avec presque rien
    for (let i = 0; i < 80; i++) {
      const a = rnd(0, 6.28),
        d = rnd(60, 190),
        x = Math.cos(a) * d,
        z = Math.sin(a) * d,
        y = ground(x, z);
      if (
        env.floor(x, y + 5, z) < y + 0.05 &&
        Math.hypot(x - dep.pos.x, z - dep.pos.z) > 50 &&
        Math.abs(ground(x + 2, z) - y) < 1 &&
        Math.abs(ground(x, z + 2) - y) < 1
      ) {
        me.p.set(x, y + HALF + 0.1, z);
        break;
      }
    }
    me.yaw = Math.atan2(me.p.x - SPAWN.x, me.p.z - SPAWN.z);
    body.setTranslation(me.p, true);
    body.setNextKinematicTranslation(me.p);
    Object.assign(me, { scan: false, scan2: false, dur: 0, kills: 0, water: 55, faim: 60, forme: 70, vies: me.vies + 1 });
    me.items.push(objet('PISTOLET'), { n: 'BALLES', kg: 0.1 }, objet('BANDAGE_SALE'), objet('RATION'));
    G.armesJ.equipe('PISTOLET', true);
    me.ammo = 2;
    G.weigh();
    G.gensJ.oublie();
    return 'Un nouveau venu, ailleurs dans le désert';
  }

  // ---------- Porter un corps ----------
  function porte(h) {
    if (bras() < 2) return say('Il faut deux bras', 1.8);
    me.port = h;
    h.porte = true;
    me.aim = false;
    say('Lourd : tu avances lentement', 2);
    snd(300, 0.8, 0.2, 0.4);
  }
  function pose() {
    const h = me.port;
    if (!h) return;
    me.port = null;
    h.porte = false;
    h.pos.set(me.p.x - Math.sin(me.yaw) * 0.9, me.p.y - HALF, me.p.z - Math.cos(me.yaw) * 0.9);
    h.vel.set(0, 0, 0);
    h.corpse = 1;
    snd(240, 0.7, 0.25, 0.5);
  }
  function fouille(h) {
    h.fouille = true;
    const lame = G.a('COUTEAU') || G.a('COUTEAU_OS'),
      L = ['BANDAGE_SALE', 'TISSU', 'TISSU'];
    if (lame) L.push('CUIR', 'CUIR', 'TISSU');
    else if (Math.random() < 0.4) L.push('CUIR');
    if (Math.random() < 0.6) L.push('BANDAGE_SALE');
    if (Math.random() < 0.5) L.push('VIANDE_SECHEE');
    if (Math.random() < 0.2) L.push('BANDAGE_PROPRE');
    L.push(...G.gensJ.poches(h));
    if (h.groupe === 'PILLARD' || h.groupe === 'INQUISITEUR') {
      G.atelierJ.donne('BALLES', 4 + ((Math.random() * 6) | 0));
      if (Math.random() < 0.15) L.push(PRISES[(Math.random() * PRISES.length) | 0]);
    }
    for (const n of L) me.items.push(objet(n));
    G.weigh();
    say('Trouvé : ' + [...new Set(L)].map(n => OBJETS[n].nom.toLowerCase()).join(', '), 2.6);
    snd(700, 0.8, 0.25, 0.3);
  }

  // ---------- Manger, dormir, patienter ----------
  function mange(n) {
    const i = me.items.findIndex(o => (n ? o.n === n : o.n !== 'VIANDE' && REPAS[o.n]));
    if (i < 0) return say('Rien à manger', 1.8);
    const [o] = me.items.splice(i, 1);
    G.weigh();
    me.faim = Math.min(100, me.faim + REPAS[o.n]);
    say(`${OBJETS[o.n].nom} : faim ${Math.round(me.faim)} %`, 2);
    snd(700, 0.9, 0.1, 0.3);
    setTimeout(() => snd(620, 0.9, 0.1, 0.3), 220);
  }
  const danger = () =>
    bots.some(
      o =>
        !o.dead &&
        !o.cible &&
        (!o.human || G.gensJ.hostile(o)) &&
        !o.off &&
        !cfg.foes &&
        (o.state !== 'ronde' || o.heard) &&
        Math.hypot(o.pos.x - me.p.x, o.pos.z - me.p.z) < 45,
    );
  function dort() {
    const non = me.down
      ? 'Relève-toi d’abord'
      : G.car.on && !mech.on
        ? 'Descends pour dormir'
        : !stable()
          ? 'Tu saignes : soigne-toi d’abord'
          : danger()
            ? 'Trop dangereux ici'
            : me.water < 8
              ? 'Trop soif pour dormir'
              : me.forme > 85
                ? 'Pas fatigué'
                : null;
    if (non) return say(non, 2);
    pose();
    tab.open = false;
    me.geste = null;
    me.vite = 45;
    me.dodo = true;
  }
  function patiente() {
    if (me.vite) return reveil();
    if (!stable()) return say('Arrête le sang d’abord', 1.8);
    if (danger()) return say('On te cherche encore', 1.8);
    me.vite = 10;
    me.dodo = false;
  }
  function reveil(s) {
    if (!me.vite) return;
    me.vite = 0;
    me.dodo = false;
    if (s) say(s, 2.6);
  }

  // ---------- Le temps qui passe ----------
  function use(dt) {
    const repos = me.down || me.dodo ? 3 : 1,
      nourri = me.faim > 0 && me.water > 0 ? 1 : 0.25;
    let perte = 0;
    for (const k of IDS) {
      const Z = me.z[k];
      if (Z.s > 0) {
        perte += Z.s * (Z.g ? 0.08 : 1);
        if (Z.s < 0.09) Z.s = Math.max(0, Z.s - dt * 0.00014);
      }
      if (Z.g) {
        const g = Z.g;
        Z.g += dt;
        if (g < 240 && Z.g >= 240) say(`Garrot trop long : ${ZONES[k].n}`, 3);
        if (Z.g > 300) Z.d = Math.min(120, Z.d + dt * 0.1);
      }
      if (Z.d > 0) {
        const min = Z.perdu ? 20 : 0;
        if (Z.b) {
          Z.d = Math.max(min, Z.d - dt * 0.1 * repos * nourri * (Z.att ? 1.5 : 1) * (Z.inf > 0.2 ? 0 : 1));
          if (Z.b === 2 && Z.d > 12 && !Z.inf && Math.random() < dt * 0.0018) malade(k);
        } else if (Z.d > 25) {
          if (Z.d < 140 && !Z.perdu) Z.d += dt * 0.022;
          if (!Z.inf && Math.random() < dt * 0.0007) malade(k);
        } else Z.d = Math.max(min, Z.d - dt * 0.04 * repos * nourri);
        if (Z.d <= 0) Object.assign(Z, { b: 0, att: false, s: 0, g: 0 });
      }
      if (Z.inf > 0) {
        Z.inf = clamp(Z.inf + dt * (Z.b === 1 ? -1 / 380 : 1 / 850), 0, 1);
        if (Z.inf > 0.5 && !Z.perdu) Z.d = Math.min(170, Z.d + dt * 0.05);
      }
    }
    perte = Math.min(perte, 0.5); // au pire, un peu plus de 3 minutes
    me.sang = clamp(me.sang + dt * (perte > 0.002 ? -perte : 0.07 * repos * nourri), 0, 100);
    const f0 = me.faim,
      s0 = me.forme;
    me.faim = Math.max(0, me.faim - dt * 0.042 * (me.dodo ? 0.5 : 1));
    if (!me.dodo && !me.down) me.forme = Math.max(0, me.forme - dt * 0.037);
    if (f0 > 25 && me.faim <= 25) say('Tu as faim', 2.4);
    if (f0 > 0 && !me.faim) say('Ventre vide : tu ne guéris presque plus', 3);
    if (s0 > 20 && me.forme <= 20) say('Fatigué : trouve où dormir', 2.6);
  }
  function malade(k) {
    me.z[k].inf = 0.02;
    say(`${ZONES[k].n} : la plaie s’infecte`, 3);
  }
  const vivre = dt => {
    if (dep.root.visible && !dep.porte && dep.corpse < 4) {
      dep.corpse = Math.max(dep.corpse, 0.001);
      dep.rot(dt);
    }
    if (me.port) {
      const h = me.port;
      h.pos.set(me.p.x - Math.sin(me.yaw) * 0.55, me.p.y - 0.42 - me.cr * 0.4, me.p.z - Math.cos(me.yaw) * 0.55);
      h.yaw = me.yaw + 1.57;
      h.vel.set(0, 0, 0);
      h.corpse = 1;
      h.pose(dt);
    }
    me.sol += ((me.down || me.dodo ? 1 : 0) - me.sol) * (1 - Math.exp(-dt * 5));
    if (me.dead || !G.live) return;
    me.elan -= dt;
    me.radioT -= dt;
    me.still = me.down && Math.hypot(me.v.x, me.v.z) < 0.15 && !me.geste ? me.still + dt : 0;
    if (me.ko > 0 && (me.ko -= dt) <= 0) {
      if (mech.on) secours('Copilote');
      else me.ko = 0;
    }
    // Dans le robot, le copilote s'occupe de toi ; sans jambes, on reste assis aux postes
    if (me.down && mech.on && !me.ko) {
      if (me.hp < 10) me.ko = 4;
      else me.down = false;
    }
    use(dt);
    if (me.vite) {
      const e = dt * (me.vite - 1);
      climat.update(e);
      if (me.dodo) me.forme = Math.min(100, me.forme + e / 3.3);
      me.water = Math.max(0, me.water - e * 0.05);
      if (me.temp < 3) me.cold = clamp(me.cold + (e * (3 - me.temp)) / 640, 0, 1);
      for (const q of G.feux) if (q.t > 0) q.t = Math.max(0.01, q.t - e);
      use(e);
      if (danger()) reveil('Quelqu’un approche');
      else if (!stable()) reveil('Tu saignes');
      else if (me.water <= 0) reveil('La soif te réveille');
      else if (me.cold > 0.5) reveil('Le froid te réveille');
      else if (me.dodo && me.forme >= 100) reveil('Bien dormi');
      else if (G.policeJ.peine > 0) me.dodo = false;
      else if (!me.dodo && peut()) reveil('Tu peux te relever');
      else if (!me.dodo && !me.down) reveil();
    }
    // Le copilote vient te chercher
    if (me.aide && me.down && !mech.on) {
      if (mech.dead || mech.dark) {
        me.aide = 0;
        say('Le robot est en panne, il ne viendra pas', 3);
      } else if (Math.hypot(me.p.x - mech.pos.x, me.p.z - mech.pos.z) < 10) {
        if (!me.aideT) say('Copilote : je te porte', 3);
        if ((me.aideT += dt) > 3.2) {
          me.aideT = 0;
          reveil();
          mech.recall = false;
          secours('Copilote');
          G.glide();
          G.car = mech;
          me.use = { id: 'in' };
          G.use();
        }
      } else if (!mech.recall) mech.recall = true;
    }
    bilan();
  };

  // ---------- Sauvegarde ----------
  const range = () => ({
    z: IDS.map(k => {
      const { d, s, b, inf, att, perdu, g } = me.z[k];
      return [Math.round(d * 10) / 10, Math.round(s * 1e3) / 1e3, b, Math.round(inf * 1e3) / 1e3, att ? 1 : 0, perdu ? 1 : 0, Math.round(g)];
    }),
    sang: Math.round(me.sang * 10) / 10,
    faim: Math.round(me.faim * 10) / 10,
    forme: Math.round(me.forme * 10) / 10,
    dur: me.dur,
    down: me.down ? 1 : 0,
    vies: me.vies,
    aide: me.aide ? 1 : 0,
    dep: dep.root.visible ? [dep.pos.x, dep.pos.z].map(x => Math.round(x * 100) / 100) : null,
  });
  function reprend(c) {
    guerir();
    if (!c) {
      me.items.push(objet('BANDAGE_PROPRE'), objet('BANDAGE_PROPRE'), objet('ATTELLE'), objet('RATION'), objet('RATION'));
      return;
    }
    const n = (x, d, a, b) => (Number.isFinite(x) ? clamp(x, a, b) : d);
    IDS.forEach((k, i) => {
      const q = c.z?.[i];
      if (Array.isArray(q))
        me.z[k] = {
          d: n(q[0], 0, 0, 200),
          s: n(q[1], 0, 0, 0.9),
          b: n(q[2], 0, 0, 2),
          inf: n(q[3], 0, 0, 1),
          att: !!q[4],
          perdu: !!q[5],
          g: n(q[6], 0, 0, 9999),
        };
    });
    me.sang = n(c.sang, 100, 1, 100);
    me.faim = n(c.faim, 100, 0, 100);
    me.forme = n(c.forme, 100, 0, 100);
    me.dur = n(c.dur, 0, 0, 30);
    me.vies = n(c.vies, 1, 1, 9999);
    me.down = !!c.down;
    me.aide = c.aide ? 1 : 0;
    if (Array.isArray(c.dep) && c.dep.every(Number.isFinite) && c.dep.length === 2) depouille(...c.dep, 1);
  }

  // Ce qu'on garde sur soi quand on pose ou range le sac
  const garde1 = o => !['matiere', 'energie', 'piece'].includes(OBJETS[o.n]?.type);
  const vide = () => {
    const L = me.items.filter(o => !garde1(o));
    me.items = me.items.filter(garde1);
    return L;
  };
  const F = {
    guerir,
    marche,
    bras,
    jambes,
    saigne,
    stable,
    infecte,
    allure,
    court,
    alterne,
    rampe,
    tire,
    blesse,
    coup,
    perd,
    brule,
    bilan,
    tombe,
    peut,
    leve,
    secours,
    mort,
    renait,
    porte,
    pose,
    fouille,
    mange,
    dort,
    patiente,
    reveil,
    vivre,
    range,
    reprend,
    vide,
    garde1,
    dep,
    HORS,
  };
  partage(G, {
    get corpsJ() {
      return F;
    },
  });
}
