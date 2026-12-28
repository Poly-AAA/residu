// Radio
import { JOURS } from './semaine.js';
import * as THREE from 'three/webgpu';
import { ground, SUN } from './world.js';
import { CABLE } from './buggy.js';
import { PARTS, HOLD, SPOT, DOOR } from './robot.js';
import { metal, objet, nom } from './objets.js';
import { Human } from './humains.js';
import { APPELS } from './paroles.js';
import { clamp, rnd, touch, V3, cfg, partage } from './base.js';

export function appels(G) {
  const {
    phys,
    scene,
    cam,
    world,
    lampe,
    lueur,
    climat,
    bloc,
    puff,
    gm,
    gs,
    gb,
    capsule,
    me,
    inp,
    buggy,
    moto,
    mech,
    cars,
    tab,
    tracks,
    env,
    humans,
    say,
    snd,
    ton,
    ray,
    T1,
    engine,
    tow,
    callTow,
    stow,
    weigh,
    grab,
    freeSac,
    noise,
    inMech,
    cabUse,
    panne,
    fixed,
    barils,
    feux,
  } = G;
  partage(G, {
    get appel() {
      return appel;
    },
    set appel(v) {
      appel = v;
    },
    get sonne() {
      return sonne;
    },
    set sonne(v) {
      sonne = v;
    },
    get colis() {
      return colis;
    },
    set colis(v) {
      colis = v;
    },
    get ami() {
      return ami;
    },
    get blah() {
      return blah;
    },
    get ring() {
      return ring;
    },
    get answer() {
      return answer;
    },
    get handScan() {
      return handScan;
    },
    get vie() {
      return vie;
    },
    get use() {
      return use;
    },
    get hQ2() {
      return hQ2;
    },
    get camFrom() {
      return camFrom;
    },
    get quatFrom() {
      return quatFrom;
    },
    get cs() {
      return cs;
    },
    get camQ() {
      return camQ;
    },
    get headQ() {
      return headQ;
    },
    get hE() {
      return hE;
    },
    get tablet() {
      return tablet;
    },
  });
  let appel = null,
    sonne = 45,
    colis = null;
  const ami = { h: new Human(scene, 1, env), on: false, done: false, need: 'ESSENCE', trap: false, p: V3() };
  ami.h.root.visible = false;
  ami.h.onStep = (x, z, y, w, l) => tracks.add(G.clock, x, z, y, w, l);
  const blah = () => {
    for (let i = 0; i < 9; i++) setTimeout(() => ton(rnd(180, 300), rnd(150, 260), 0.06, 0.07, 'sawtooth'), i * 75);
    snd(2400, 1, 0.7, 0.05, 'bandpass', 2000);
  };
  const far = (a, b2) => {
    for (let k = 0; k < 60; k++) {
      const q = rnd(0, 6.28),
        d = rnd(a, b2),
        x = me.p.x + Math.cos(q) * d,
        z = me.p.z + Math.sin(q) * d;
      if (Math.hypot(x, z) < 255 && env.floor(x, ground(x, z) + 5, z) < ground(x, z) + 0.05) return V3(x, ground(x, z), z);
    }
    return me.p.clone();
  };
  function ring() {
    const nuit = climat.night > 0.5,
      L = APPELS.filter(
        a =>
          (a[7] === 'toujours' || (a[7] === 'nuit') === nuit) &&
          !(a[0] === 'detresse' && ami.on) &&
          !(a[0] === 'vente' && colis) &&
          !ouis.includes(a[2]),
      );
    // Un type au hasard d'abord, pour varier, puis une phrase pas entendue récemment
    const T = [...new Set(L.map(a => a[0]))],
      t = T[(Math.random() * T.length) | 0],
      M = L.filter(a => a[0] === t),
      a = M[(Math.random() * M.length) | 0];
    if (!a) return;
    ouis.push(a[2]);
    if (ouis.length > 14) ouis.shift();
    const [k, who, txt, ch, oui, non, piege] = a,
      q =
        k === 'vente'
          ? /essence/i.test(txt) && /eau/i.test(txt)
            ? ['ESSENCE', 'EAU_FILTREE']
            : /essence/i.test(txt)
              ? ['ESSENCE', 'ESSENCE']
              : /eau/i.test(txt)
                ? ['EAU_FILTREE', 'EAU_FILTREE']
                : /bandage/i.test(txt)
                  ? ['BANDAGE_PROPRE', 'BANDAGE_PROPRE', 'BANDAGE_PROPRE']
                  : ['RATION', 'RATION']
          : null;
    appel = { k, st: 1, t: 16, who, txt, ch: q ? [ch[0] + ' (3)', ch[1]] : ch, oui, non, piege: !!piege, q, chaud: /chaud|brûle|chaleur/i.test(txt) };
  }
  const ouis = [];
  function livre(q) {
    if (me.bag < 3) {
      say('Il faut 3 pièces, t’en as ' + me.bag, 2.4);
      return;
    }
    me.bag -= 3;
    const p = far(18, 32);
    colis = { p, t: 200, y: p.y + 60, q };
    say('Livraison en route', 2);
  }
  function answer(k) {
    const a = appel;
    if (!a) return;
    if (a.st === 1) {
      if (k) {
        appel = null;
        return;
      }
      a.st = 2;
      a.t = 16;
      blah();
      return;
    }
    appel = null;
    ton(500, 300, 0.06, 0.1);
    if (a.f) {
      a.f(k);
      return;
    }
    if (a.oui) say(`${a.who.charAt(0)}${a.who.slice(1).toLowerCase()} : ${k ? a.non : a.oui}`, 3.4);
    if (a.k === 'meteo' && !k && a.chaud) climat.waveIn = 60;
    // Répondre aux pillards les attire toujours. Refuser, une fois sur trois
    if (a.k === 'menace' && (!k || Math.random() < 0.34)) {
      let n = 0;
      for (const h of [...humans].sort((p, q) => p.pos.distanceTo(me.p) - q.pos.distanceTo(me.p)))
        if (n < 2 && !h.dead && !h.off && !cfg.foes) {
          h.leader = null;
          h.heard = { x: me.p.x, z: me.p.z, t: 90 };
          n++;
        }
    }
    if (k) return;
    if (a.ami) {
      const i = me.items.findIndex(o => (ami.need === 'ESSENCE' ? o.n === 'ESSENCE' : metal(o)));
      if (i < 0) {
        say('Voyageur : t’as rien pour moi', 2);
        return;
      }
      me.items.splice(i, 1);
      weigh();
      me.bag += 8;
      ami.done = true;
      ami.t = 90;
      ton(700, 1100, 0.1, 0.12);
      say('Voyageur : merci ! +8 pièces', 2.6);
      return;
    }
    if (a.k === 'vente') livre(a.q);
    if (a.k === 'prospecteur') {
      let v = null,
        m = 1e9;
      for (const q of G.veins?.list || [])
        if (q.left > 0 && q.known < 2) {
          const d = q.p.distanceTo(me.p);
          if (d < m) {
            m = d;
            v = q;
          }
        }
      if (v) {
        v.known = 2;
        tab.target = v.mark;
        say(`${nom(v.n)} à ${Math.round(m)} m, noté`, 2.4);
      }
    }
    if (a.k === 'detresse') {
      ami.on = true;
      ami.done = false;
      ami.trap = a.piege;
      ami.sprung = false;
      ami.need = Math.random() < 0.5 ? 'ESSENCE' : 'MÉTAL';
      ami.p.copy(far(70, 130));
      ami.h.root.visible = !ami.trap;
      if (!ami.trap) ami.h.spawn(ami.p.x, ami.p.z);
      ami.mark ||= { n: 'DÉTRESSE', big: 1, p: () => ami.p, ok: () => ami.on };
      tab.target = ami.mark;
      say('Point noté sur la tablette', 2.2);
    }
  }
  tab.calls = () => [
    [
      'MISSION',
      G.missionsJ.titre(),
      () => {
        tab.page = 7;
      },
      true,
    ],
    ['STATION', G.missionsJ.station(), G.missionsJ.change, true],
    [
      'RÉPUTATION',
      'VOIR',
      () => {
        tab.page = 6;
      },
      true,
    ],
    ['DÉPANNEUR', '5 PIÈCES', callTow, !tow.busy],
    [
      'BIDONS D’ESSENCE',
      '3 PIÈCES',
      () => {
        tablet();
        livre();
      },
      !colis,
    ],
    [
      'KIT DE SOIN',
      '4 PIÈCES',
      () => {
        tablet();
        G.soinsJ.kit();
      },
      !colis,
    ],
    [
      'COPILOTE, VIENS',
      mech.on ? 'À BORD' : mech.dead ? 'HS' : mech.dark ? 'BATTERIE' : 'GRATUIT',
      () => {
        tablet();
        mech.recall = true;
        mech.auto = null;
        say('Copilote : j’arrive', 2);
      },
      !mech.on && !mech.dead && !mech.dark && !mech.recall,
    ],
    [
      'MÉTÉO',
      climat.clock,
      () => {
        tablet();
        say(
          `${climat.clock}. ${Math.round(climat.air)} degrés. ${climat.wave > 0 ? 'Vague de chaud' : climat.night > 0.5 ? 'Nuit froide' : 'Temps clair'}`,
          3,
        );
      },
      true,
    ],
  ];
  function handScan() {
    if (me.scanT > 0 || !G.veins || !me.scan2 || me.dead || tab.open) return;
    me.scanT = 10;
    const n = G.veins.scan(me.p, 100, 260);
    noise(26);
    ton(300, 1500, 0.9, 0.12, 'sine');
    snd(900, 3, 0.9, 0.1, 'bandpass', 2600);
    say(n ? n + (n > 1 ? ' gisements trouvés' : ' gisement trouvé') : 'Rien de nouveau', 2);
  }
  function vie(dt) {
    climat.update(G.live ? dt : 0);
    tab.clock = `${JOURS[climat.jourVrai]} ${climat.clock}`;
    tab.extra = [
      ...barils.filter(o => o.n > 0 && (o.seen ||= o.p.distanceTo(me.p) < 45)).map(o => (o.mk ||= { n: 'ESSENCE', p: () => o.p, ok: () => o.n > 0 })),
      ...(ami.on ? [ami.mark] : []),
      ...tab.reperes(),
      ...(colis ? [(colis.mk ||= { n: 'COLIS', big: 1, p: () => colis?.p || me.p, ok: () => !!colis })] : []),
    ];
    me.scanT = Math.max(0, me.scanT - dt);
    if (tab.onFound && !tab.wide) {
      tab.wide = 1;
      const f = tab.onFound;
      tab.onFound = () => {
        f();
        for (const o of barils) if (o.p.distanceTo(me.p) < 150) o.seen = true;
      };
    }
    // Énergie : l'essence se boit en roulant, le robot se recharge au soleil
    if (G.car.on && G.car !== mech && G.live) {
      G.car.fuel = Math.max(0, G.car.fuel - dt * (0.00012 + Math.abs(G.car.gas) * (G.car === moto ? 0.0015 : 0.0012)));
      if (G.car.fuel < 0.2 && !G.car.low20) {
        G.car.low20 = 1;
        say('Réserve : bientôt en panne', 2.4);
      }
      if (G.car.fuel > 0.3) G.car.low20 = 0;
    }
    for (const c of cars) {
      c.warm = Math.max(0, (c.warm || 0) - dt / 60);
      if (c.on) c.warm = 1;
      if (c !== mech && c.root.position.distanceTo(world.cityPos) < 26) c.fuel = Math.min(1, c.fuel + dt * 0.1);
    }
    {
      mech.sun = climat.power;
      const w = mech.wake > 0.5 ? 0.00022 + (mech.speed / 6.6) * 0.0014 : 0,
        leak = mech.fault?.id === 'fuite' ? 0.004 : 0;
      if (G.live)
        mech.bat = clamp(
          mech.bat +
            dt * (climat.power * 0.0009 * (1 + (mech.pan || 0) * 0.7) - w - leak + (mech.root.position.distanceTo(world.cityPos) < 26 ? 0.05 : 0)),
          0,
          1,
        );
      if (mech.bat <= 0 && !mech.dark) {
        mech.dark = true;
        mech.recall = false;
        if (mech.on) {
          say('Batterie vide : attends le soleil ou mets une cellule', 4);
          ton(300, 30, 1.2, 0.3, 'sawtooth');
        }
      }
      if (mech.dark && mech.bat > 0.06) {
        mech.dark = false;
        if (mech.on) {
          say('Courant revenu', 1.8);
          ton(60, 300, 0.8, 0.16, 'sawtooth');
        }
      }
      if (mech.bat < 0.2 && !mech.low20 && mech.on) {
        mech.low20 = 1;
        say('Batterie faible', 2);
      }
      if (mech.bat > 0.3) mech.low20 = 0;
    }
    // Pannes
    mech.prop.scan.visible = !me.scan;
    mech.prop.ext.visible = !me.ext;
    if (!mech.on) me.ext = false;
    if (inMech() && !mech.fault && (mech.faultT -= dt) < 0) panne();
    const F = mech.fault;
    if (F && mech.on && G.live && !me.dead) {
      if (F.id === 'feu') {
        mech.hp.corps = Math.max(1, mech.hp.corps - dt * 2.5);
        if (Math.random() < dt * 12) snd(rnd(400, 1200), 0.8, 0.12, 0.14);
        if (mech.w(SPOT.feu.x, SPOT.feu.y, SPOT.feu.z, T1).distanceTo(cam.position) < 0.8 && !me.ext) G.corpsJ.brule(dt * 5);
      }
      if (F.id === 'fuite' && Math.random() < dt * 8) snd(2600, 0.8, 0.16, 0.1, 'bandpass', 3000);
      if (me.use?.id === 'panne') me.prog = F.p;
      if (me.use?.id === 'panne' && inp.use) {
        F.p += (dt / 2.6) * G.atelierJ.panne();
        me.prog = F.p;
        if (Math.random() < dt * 10) snd(F.id === 'feu' ? 3000 : 1600, 1, 0.1, 0.25, 'bandpass');
        if (F.p >= 1) {
          inp.use = false;
          me.use = null;
          fixed('Toi');
        }
      } else if (mech.co === 'MÉCANO') {
        const g = { feu: { x: -0.55, z: 1.35, r: 3.14 }, fuite: { x: 0.95, z: 1.12, r: -1.57 }, ecran: { x: -0.35, z: 0.05, r: 0 } }[F.id];
        mech.coGo = g;
        if (mech.coThere) {
          F.p += dt / 4.5;
          if (F.p >= 1) fixed('Copilote');
        }
      }
    }
    // Température : ombre, feu, moteur chaud, cabine
    me.tT = (me.tT || 0) - dt;
    if (me.tT < 0) {
      me.tT = 0.3;
      let T = climat.air;
      if (mech.on) {
        me.want = mech.dark ? T * 0.6 + 8 : 21;
      } else {
        if (climat.night < 0.5) {
          ray.origin = { x: me.p.x, y: me.p.y + 0.5, z: me.p.z };
          ray.dir = SUN;
          me.shade = !!phys.castRay(ray, 60, true, undefined, undefined, capsule, G.car.on ? G.car.body : undefined);
          if (me.shade) T -= 13;
        }
        for (const f of feux) if (f.t > 0 && f.p.distanceTo(me.p) < 5.5) T = Math.max(T, 24);
        for (const c of cars) if (c.warm > 0 && c.root.position.distanceTo(me.p) < (c === mech ? 6 : 3.4)) T = Math.max(T, 12 * c.warm);
        if (me.p.distanceTo(world.cityPos) < 20) T = Math.max(T, 18);
        if (T < 12 && G.a('TORCHE')) T += 7;
        if (T < 12 && G.a('VESTE_CUIR')) T += 3;
        me.want = T;
      }
    }
    me.temp += ((me.want ?? me.temp) - me.temp) * (1 - Math.exp(-dt * 0.5));
    if (G.live && !me.dead) {
      if (me.temp > 27) me.water = Math.max(0, me.water - (dt * 0.19 * (me.temp - 27) * G.atelierJ.chaud()) / 22);
      if (me.temp > 41 && !me.hot) {
        me.hot = 1;
        say('Trop chaud : cherche de l’ombre', 2.6);
      }
      if (me.temp < 36) me.hot = 0;
      me.cold = clamp(me.cold + dt * (me.temp < 3 ? (3 - me.temp) / 640 : -0.05), 0, 1);
      if (me.temp < 3 && !me.coldS) {
        me.coldS = 1;
        say('Tu gèles : feu, moteur chaud ou robot', 3);
      }
      if (me.temp > 8) me.coldS = 0;
      if (me.cold > 0) {
        me.cap = Math.min(me.cap, 100 - me.cold * 60);
        me.hp = Math.min(me.hp, me.cap);
      }
    }
    // Feux, lampe, lueur
    let near = null,
      nd = 14;
    for (const f of feux)
      if (f.t > 0) {
        f.t -= dt;
        f.f.forEach((o, i) => {
          const u = (G.clock * 1.5 + i * 0.37) % 1,
            h = 0.26 * (1 - u) * Math.min(1, f.t / 20);
          o.position.set(Math.sin(i * 2.4) * 0.16, 0.12 + u * 0.8, Math.cos(i * 3.1) * 0.16);
          o.scale.set(h, h * 1.4, h);
        });
        if (f.t <= 0) f.g.visible = false;
        const d = f.p.distanceTo(cam.position);
        if (d < nd) {
          nd = d;
          near = f;
        }
        if (Math.random() < dt * 1.2) noise(20, f.p.x, f.p.z);
      }
    if (mech.on) {
      mech.w(mech.fault?.id === 'feu' ? -0.4 : 0, 0.75, mech.fault?.id === 'feu' ? 1.4 : 0.3, lueur.position);
      lueur.intensity = mech.dark || mech.dead ? 0 : mech.fault?.id === 'feu' ? rnd(3, 5) : 1.1 + climat.night * 0.5;
      lueur.color.set(mech.fault?.id === 'feu' ? '#ff6a20' : '#ffb060');
    } else if (near) {
      lueur.position.copy(near.p).setY(near.p.y + 0.8);
      lueur.intensity = rnd(9, 12) * (0.35 + climat.night * 0.65);
      lueur.color.set('#ff8a3a');
    } else lueur.intensity = 0;
    lampe.intensity = me.dead ? 0 : climat.night * (mech.on ? (mech.me && !mech.dark ? 26 : 0) : G.car.on ? 26 : G.a('LAMPE') ? 24 : 13);
    // Radio
    if (G.live && !me.dead) {
      if (appel) {
        if ((appel.t -= dt) < 0) appel = null;
        else if (appel.st === 1 && (appel.b = (appel.b || 0) - dt) < 0) {
          appel.b = 1.6;
          ton(620, 620, 0.09, 0.1);
          setTimeout(() => ton(760, 760, 0.09, 0.1), 130);
        }
      } else if ((sonne -= dt) < 0) {
        sonne = rnd(110, 190);
        ring();
      }
    }
    if (colis) {
      colis.t -= dt;
      colis.y = Math.max(colis.p.y, colis.y - dt * 14);
      if (Math.random() < dt * 12) puff(V3(colis.p.x, colis.y + 1, colis.p.z), 1, '#ffd890', 0.5, 0.1, 0);
      if (colis.y <= colis.p.y && !colis.ok) {
        colis.ok = true;
        (colis.q || ['ESSENCE', 'ESSENCE']).forEach((n, i) =>
          bloc(V3(colis.p.x + (i % 3) * 0.6 - 0.3, colis.p.y + 0.6, colis.p.z + ((i / 3) | 0) * 0.6), V3(0, 2, 0), objet(n)),
        );
        puff(colis.p.clone(), 20, '#e8a860', 4, 0.16, 8, 1);
        snd(260, 0.7, 0.3, 0.6);
        say(!colis.q ? 'Colis posé : deux bidons' : colis.q.length > 3 ? 'Kit de soin posé près de toi' : 'Colis posé', 2.2);
        if (!tab.target || tab.target.n === 'VILLE') tab.target = tab.extra.find(e => e.n === 'COLIS') || tab.target;
      }
      if (colis.t < 0 || (colis.ok && me.p.distanceTo(colis.p) < 3)) {
        colis = null;
        if (tab.target?.n === 'COLIS') tab.target = null;
      }
    }
    if (ami.on) {
      const d = ami.p.distanceTo(me.p);
      if (!ami.trap)
        ami.h.update(
          dt,
          me.p,
          () => false,
          () => {},
        );
      if (ami.trap && !ami.sprung && d < 38) {
        ami.sprung = true;
        say('C’était un piège !', 2.6);
        let k = 0;
        for (const h of humans)
          if (k < 3 && !h.off && h.pos.distanceTo(me.p) > 45) {
            h.leader = null;
            h.spawn(ami.p.x + k * 3 - 3, ami.p.z + k * 2);
            h.heard = { x: me.p.x, z: me.p.z, t: 14 };
            k++;
          }
        ami.on = false;
        if (tab.target === ami.mark) tab.target = null;
      }
      if ((ami.done && (ami.t -= dt) < 0) || d > 260) {
        ami.on = false;
        ami.h.root.visible = false;
        if (tab.target === ami.mark) tab.target = null;
      }
    }
    // Objets en main
    const inCab = mech.on && mech.me;
    hsc.visible = me.scan2 && !tab.open && !inCab && !me.dead && !(G.car.on && G.car !== mech);
    hex.visible = me.ext && mech.on;
    if (G.car.on && G.car !== mech) me.scan2 = false;
    if (hsc.visible && (hsc.t = (hsc.t || 0) - dt) < 0) {
      hsc.t = 0.1;
      hsc.draw();
    }
  }
  const hsc = new THREE.Group(),
    hex = new THREE.Group();
  cam.add(hsc, hex);
  gb(hsc, gm, 0.17, 0.14, 0.04, 0, 0, 0);
  gb(hsc, gs, 0.05, 0.13, 0.05, 0, -0.12, 0.02);
  gb(hsc, gs, 0.19, 0.02, 0.05, 0, 0.075, 0);
  {
    const c = document.createElement('canvas');
    c.width = 72;
    c.height = 56;
    const t = new THREE.CanvasTexture(c);
    t.magFilter = t.minFilter = THREE.NearestFilter;
    t.generateMipmaps = false;
    t.colorSpace = THREE.SRGBColorSpace;
    const o = new THREE.Mesh(new THREE.PlaneGeometry(0.145, 0.113), new THREE.MeshBasicNodeMaterial({ map: t, fog: false }));
    o.position.z = 0.0215;
    hsc.add(o);
    const g = c.getContext('2d');
    hsc.draw = () => {
      g.fillStyle = '#1a0d05';
      g.fillRect(0, 0, 72, 56);
      g.strokeStyle = '#6a4216';
      for (const r of [10, 20]) {
        g.beginPath();
        g.arc(36, 30, r, 0, 7);
        g.stroke();
      }
      if (me.scanT > 9) {
        g.strokeStyle = '#ffe2b4';
        g.beginPath();
        g.arc(36, 30, (10 - me.scanT) * 26, 0, 7);
        g.stroke();
      }
      const C = Math.cos(me.yaw),
        N = Math.sin(me.yaw);
      let b = null,
        m = 1e9;
      for (const v of G.veins?.list || [])
        if (v.left > 0 && v.known) {
          const X = v.p.x - me.p.x,
            Z = v.p.z - me.p.z,
            d = Math.hypot(X, Z),
            k = Math.min(22, (d * 22) / 200) / (d || 1);
          g.fillStyle = v.known > 1 ? '#ffe2b4' : '#a86a2a';
          g.fillRect(Math.round(36 + (X * C - Z * N) * k) - 1, Math.round(30 + (X * N + Z * C) * k) - 1, 3, 3);
          if (d < m) {
            m = d;
            b = v;
          }
        }
      g.fillStyle = '#fff';
      g.fillRect(35, 29, 2, 2);
      g.font = '12px VT323, monospace';
      g.fillStyle = '#ffb43c';
      g.textAlign = 'left';
      if (b) g.fillText(b.n + ' ' + Math.round(m), 2, 9);
      else g.fillText('RIEN', 2, 9);
      t.needsUpdate = true;
    };
  }
  hsc.position.set(0.1, -0.13, -0.36);
  hsc.rotation.set(-0.25, -0.12, 0);
  gb(hex, new THREE.MeshLambertNodeMaterial({ color: '#8a2f14', fog: false }), 0.1, 0.3, 0.1, 0, -0.1, 0);
  gb(hex, gm, 0.05, 0.07, 0.05, 0, 0.08, 0);
  gb(hex, gs, 0.03, 0.03, 0.16, 0, 0.1, -0.08);
  hex.position.set(0.16, -0.16, -0.42);
  function use() {
    if (!me.use || me.dead) return;
    const id = me.use.id;
    if (id === 'open' || id === 'close') {
      G.car.doorTo = id === 'open' ? 1 : 0;
      snd(id === 'open' ? 900 : 420, 1, 0.14, 0.45);
    }
    if (id === 'lid1' || id === 'lid0') {
      G.car.lidTo = id === 'lid1' ? 1 : 0;
      snd(id === 'lid1' ? 800 : 340, 1, 0.16, 0.45);
    }
    if (id === 'store') {
      buggy.items.push(...G.corpsJ.vide());
      buggy.cargo += me.bag;
      me.bag = 0;
      weigh();
      say(buggy.kg > 150 ? 'Buggy très chargé : il s’enfonce' : 'Rangé dans le coffre', 1.8);
      ton(500, 300, 0.1, 0.14);
      snd(300, 0.8, 0.15, 0.5);
    }
    if (id === 'take') {
      me.items.push(...buggy.items.splice(0));
      me.bag += buggy.cargo;
      buggy.cargo = 0;
      weigh();
      ton(700, 1100, 0.08, 0.1);
    }
    if (id === 'drink') {
      buggy.jerry--;
      me.water = 100;
      me.cap = 100;
      say('Gourde pleine', 1.4);
      snd(900, 3, 0.5, 0.3, 'bandpass', 500);
    }
    if (id === 'gourd') {
      me.use.r.gourd = false;
      me.water = Math.min(100, me.water + 35);
      say('Gourde récupérée : +35 % d’eau', 1.8);
      snd(900, 3, 0.4, 0.3, 'bandpass', 500);
    }
    if (id === 'gens') G.gensJ.aborde(me.use.h);
    if (id === 'butin') G.gensJ.butin(me.use.l, me.use.i);
    if (['rayon', 'coffre', 'poche', 'cellule', 'peine', 'saisie'].includes(id)) G.policeJ.action(id, me.use);
    if (id === 'mission') G.missionsJ.ramasse();
    if (id === 'voler') G.gensJ.vole(me.use.l);
    if (id === 'cueille') G.natureJ.cueille(me.use.q);
    if (id === 'piege') G.natureJ.releve(me.use.q);
    if (id === 'etabli') G.atelierJ.ouvre();
    if (id === 'fouille') G.corpsJ.fouille(me.use.r);
    if (id === 'porter') G.corpsJ.porte(me.use.r);
    if (id === 'poser') G.corpsJ.pose();
    if (id === 'res') grab();
    if (id === 'sac') {
      const s = me.use.sac;
      me.items.push(...s.items.splice(0));
      freeSac(s);
      weigh();
      say('Sac repris : ' + me.kg + ' kg', 1.6);
      snd(500, 0.8, 0.2, 0.4);
    }
    if (id === 'unbury' || id === 'bury' || id === 'drill') return;
    if (id === 'tow') callTow();
    if (id === 'hook') {
      me.hook = true;
      me.aim = false;
      buggy.win = { p: null, L: CABLE, pull: false };
      snd(1200, 2, 0.12, 0.3, 'bandpass');
      say('Accroche-le à un rocher', 2.6);
    }
    if (id === 'stow') {
      stow();
      say('Treuil rangé', 1.2);
    }
    if (id === 'anchor') {
      buggy.win = { p: me.use.p.clone(), L: 0, pull: false };
      buggy.win.L = buggy.hookPoint(V3()).distanceTo(buggy.win.p) + 0.6;
      me.hook = false;
      snd(500, 1, 0.16, 0.7);
      ton(240, 90, 0.12, 0.25);
      puff(buggy.win.p.clone(), 10, '#e8b070', 3, 0.08);
      say('Accroché. Monte, puis TREUIL', 3);
    }
    if (id === 'dig') return;
    if (id === 'none') return;
    if (cabUse(id, me.use)) {
      if (id !== 'panne') me.use = null;
      return;
    }
    if (id === 'fix') {
      const w = mech.worst(),
        L = me.items.some(o => metal(o)) ? me.items : mech.items,
        i = L.findIndex(o => metal(o));
      if (w && i >= 0) {
        const [o] = L.splice(i, 1);
        mech.hp[w] = Math.min(PARTS[w][1], mech.hp[w] + (40 + o.kg * 8) * (G.a('MARTEAU') ? 1.5 : 1));
        weigh();
        snd(1600, 3, 0.3, 0.4, 'bandpass');
        ton(300, 700, 0.12, 0.12);
        puff(mech.root.position.clone().setY(mech.root.position.y - 0.8), 12, '#ffd890', 3, 0.05);
        say(`${PARTS[w][0]} : ${Math.round((mech.hp[w] / PARTS[w][1]) * 100)} %`, 1.4);
      }
    }
    if (id === 'mstore') {
      let n = 0;
      const L = G.corpsJ.vide();
      while (L.length && mech.kg + n + L[0].kg <= HOLD) {
        const o = L.shift();
        n += o.kg;
        mech.items.push(o);
      }
      me.items.push(...L);
      weigh();
      say(n ? 'Rangé dans la soute' : 'Soute pleine', 1.6);
      snd(300, 0.8, 0.15, 0.5);
    }
    if (id === 'mtake') {
      let n = 0;
      for (let i = mech.items.length - 1; i >= 0; i--)
        if (me.kg + n + mech.items[i].kg <= 70) {
          const [o] = mech.items.splice(i, 1);
          n += o.kg;
          me.items.push(o);
        }
      weigh();
      say(n ? `Pris ${n} kg` : 'Sac plein', 1.6);
      ton(700, 1100, 0.08, 0.1);
    }
    if (id === 'in') {
      G.car.on = true;
      G.wheel.a = 0;
      G.wheel.id = 0;
      if (G.joy) {
        G.joy = null;
        for (const o of G.ptr.values()) o.joy = false;
      }
      inp.x = inp.y = 0;
      capsule.setEnabled(false);
      me.aim = false;
      me.hy = 0;
      me.pitch = -0.05;
      me.v.set(0, 0, 0);
      cs.y = Math.atan2(-G.car.dir.x, -G.car.dir.z);
      cs.p = cs.r = 0;
      cs.h = G.car.w(G.car.seat.x, G.car.seat.y, G.car.seat.z, T1).y;
      engine();
      snd(240, 1, 0.5, 0.5);
      if (G.car === mech) {
        mech.me = null;
        mech.recall = false;
        mech.loc.x = DOOR[0];
        mech.loc.z = DOOR[1];
        mech.sync(0);
        cs.h = G.car.w(G.car.seat.x, G.car.seat.y, G.car.seat.z, T1).y;
        mech.scT = 0;
        mech.aimY = mech.aimP = 0;
        snd(120, 1, 1, 0.6);
        ton(40, 90, 1, 0.16, 'sawtooth');
      }
      say(
        G.car === mech
          ? 'Avance et regarde un poste'
          : touch
            ? G.car === moto
              ? 'Tourne le guidon'
              : 'Tourne le volant'
            : 'ZQSD : conduire, espace : frein à main, T : treuil',
        3,
      );
    }
    me.use = null;
  }
  const hQ2 = new THREE.Quaternion(),
    camFrom = V3(),
    quatFrom = new THREE.Quaternion(),
    cs = { dip: 0, p: 0, r: 0, y: 0, h: 0 },
    camQ = new THREE.Quaternion(),
    headQ = new THREE.Quaternion(),
    hE = new THREE.Euler(0, 0, 0, 'YXZ');
  function tablet() {
    if (me.dead || me.vite || me.ko) return;
    tab.open = !tab.open;
    me.aim = false;
    inp.fire = false;
    ton(tab.open ? 500 : 700, tab.open ? 900 : 400, 0.07, 0.08);
    if (tab.open && document.pointerLockElement) document.exitPointerLock();
  }
}
