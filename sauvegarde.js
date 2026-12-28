// Sauvegarde continue : une seule partie, pas de retour en arrière
import { V3, partage } from './base.js';
import { POSTS } from './robot.js';
import { OBJETS } from './objets.js';
const CLE = 'sop-partie',
  VERSION = 1;
const a2 = x => Math.round(x * 100) / 100,
  v3 = p => [a2(p.x), a2(p.y), a2(p.z)],
  num = (x, d, a = -1e9, b = 1e9) => (Number.isFinite(x) ? Math.min(b, Math.max(a, x)) : d),
  liste = L => (Array.isArray(L) ? L.filter(o => OBJETS[o?.[0]] && o[1] >= 0).map(([n, kg]) => ({ n, kg })) : []),
  plat = L => L.map(o => [o.n, o.kg]);

export function sauvegarde(G) {
  const { me, body, buggy, moto, mech, bots, sacs, putSac, listSacs, weigh, barils, feux, ami, loot, D, bloc, climat, tab, phys, use, sit, say } = G;
  let derniere = 0,
    ok = true,
    suite = null;

  // ---------- Écrire ----------
  function etat() {
    const T = tab.target,
      veh = c => {
        const p = c.body.translation(),
          q = c.body.rotation();
        return { p: v3(p), q: [q.x, q.y, q.z, q.w].map(x => Math.round(x * 1e4) / 1e4), fuel: a2(c.fuel * 100) / 100, sunk: a2(c.sunk) };
      };
    return {
      v: VERSION,
      date: Date.now(),
      moi: {
        p: v3(me.p),
        yaw: a2(me.yaw),
        hp: a2(me.hp),
        eau: a2(me.water),
        froid: a2(me.cold),
        temp: a2(me.temp),
        pieces: me.bag,
        tues: me.kills,
        balles: me.ammo,
        arme: me.arme,
        rangee: me.rangee ? 1 : 0,
        sac: plat(me.items),
        scan: me.scan,
        corps: G.corpsJ.range(),
        dans: buggy.on ? 'buggy' : moto.on ? 'moto' : mech.on ? 'robot' : null,
      },
      buggy: { ...veh(buggy), droit: !!G.tow.held, sac: plat(buggy.items), pieces: buggy.cargo, jerry: buggy.jerry },
      moto: { ...veh(moto), couchee: moto.down },
      robot: {
        p: v3(mech.pos),
        yaw: a2(mech.yaw),
        hp: { ...mech.hp },
        pan: mech.pan || 0,
        bat: Math.round(mech.bat * 1e4) / 1e4,
        sac: plat(mech.items),
        co: mech.co,
        moi: mech.me,
        loc: [a2(mech.loc.x), a2(mech.loc.z)],
        panne: mech.fault?.id || null,
        obus: mech.shells,
      },
      monde: { t: climat.t, jour: climat.jour, vague: a2(climat.wave), dans: a2(climat.waveIn), appel: a2(G.sonne) },
      gisements: suite?.gisements || G.veins?.list.map(v => [v.left, v.known, a2(v.prog), a2(v.back)]) || null,
      barils: barils.map(b => [b.n, b.seen ? 1 : 0]),
      sacs: sacs.map(s => ({ p: v3(s.holder ? s.holder.pos : s.p), e: s.buried ? 1 : 0, sac: plat(s.items) })),
      blocs: D.filter(o => o?.res && o.life > 5).map(o => [...v3(o.b.translation()), o.res.n, o.res.kg, Math.round(o.life)]),
      pieces: loot.filter(l => l.n > 0).map(l => [...v3(l.p), a2(l.n)]),
      gens: bots.map(o => [o.dead ? 1 : 0, o.back > 1e6 ? 0 : a2(o.back || 0), a2(o.hp), a2(o.pos.x), a2(o.pos.z), a2(o.home[0]), a2(o.home[1])]),
      feux: feux.filter(f => f.t > 0 && !f.perm).map(f => [...v3(f.p), Math.round(f.t)]),
      voyageur: ami.on ? { p: v3(ami.p), besoin: ami.need, piege: ami.trap, fait: ami.done, t: a2(ami.t || 0) } : null,
      colis: G.colis && !G.colis.ok ? v3(G.colis.p) : null,
      colisQ: G.colis?.q || null,
      nature: G.natureJ.range(),
      autres: G.gensJ.range(),
      police: G.policeJ.range(),
      joss: G.iaJ.range(),
      mission: G.missionsJ.range(),
      cible: !T
        ? null
        : T.v
          ? { g: G.veins.list.indexOf(T.v) }
          : ['VILLE', 'BUGGY', 'MOTO', 'ROBOT', 'DÉTRESSE', 'MISSION'].includes(T.n)
            ? T.n
            : T.n === 'REPÈRE'
              ? v3({ y: 0, ...T.p() })
              : null,
    };
  }
  function sauve() {
    if (me.dead) return false;
    try {
      localStorage.setItem(CLE, JSON.stringify(etat()));
      derniere = Date.now();
      return (ok = true);
    } catch (e) {
      return (ok = false);
    }
  }
  function lis() {
    try {
      const s = JSON.parse(localStorage.getItem(CLE) || 'null');
      return s?.v === VERSION && s.moi ? s : null;
    } catch {
      return null;
    }
  }
  function efface() {
    try {
      localStorage.removeItem(CLE);
    } catch {}
    ok = true;
    derniere = 0;
  }

  // ---------- Relire ----------
  const point = (p, d) => (Array.isArray(p) && p.length === 3 && p.every(Number.isFinite) ? V3(...p) : d);
  function charge(s = lis()) {
    if (!s) return false;
    const m = s.moi;
    climat.t = num(s.monde?.t, climat.t, 0, 0.9999);
    climat.jour = Math.floor(num(s.monde?.jour, 0, 0, 6));
    climat.wave = num(s.monde?.vague, 0, 0, 200);
    climat.waveIn = num(s.monde?.dans, 0, 0, 200);
    climat.update(0);
    G.sonne = num(s.monde?.appel, 45, 5, 300);
    // Véhicules
    const pose = (c, d) => {
      if (!d) return;
      if (c === moto) moto.wake();
      const p = point(d.p, null),
        q = d.q;
      if (p) c.body.setTranslation({ x: p.x, y: p.y + 0.06, z: p.z }, true);
      if (Array.isArray(q) && q.length === 4 && q.every(Number.isFinite)) c.body.setRotation({ x: q[0], y: q[1], z: q[2], w: q[3] }, true);
      c.body.setLinvel({ x: 0, y: 0, z: 0 }, true);
      c.body.setAngvel({ x: 0, y: 0, z: 0 }, true);
      c.fuel = num(d.fuel, 0.8, 0, 1);
      c.sunk = num(d.sunk, 0, 0, 1);
      c.sync(0);
      if (d.droit) c.flip();
    };
    pose(buggy, s.buggy);
    pose(moto, s.moto);
    moto.down = !!s.moto?.couchee;
    buggy.items = liste(s.buggy?.sac);
    buggy.cargo = num(s.buggy?.pieces, 0, 0);
    buggy.jerry = num(s.buggy?.jerry, 3, 0, 3);
    if (s.robot) {
      const r = s.robot;
      mech.pos.copy(point(r.p, mech.pos));
      mech.yaw = num(r.yaw, mech.yaw);
      mech.body.setTranslation({ x: mech.pos.x, y: mech.pos.y + 2.1, z: mech.pos.z }, true);
      for (const k in mech.hp) mech.hp[k] = num(r.hp?.[k], mech.hp[k], 0, 600);
      mech.bat = num(r.bat, 1, 0, 1);
      mech.dark = mech.bat <= 0;
      mech.pan = num(r.pan, 0, 0, 2);
      mech.items = liste(r.sac);
      if (POSTS.includes(r.co)) mech.co = r.co;
      mech.shells = num(r.obus, 6, 0, 6);
      if (!mech.shells) mech.load = 2.6;
      mech.vel.set(0, 0, 0);
      mech.yy = undefined;
      mech.grd = false;
      for (const l of mech.legs) {
        mech.goal(l, l.foot);
        l.t = 1;
      }
      if (['feu', 'fuite', 'ecran'].includes(r.panne)) mech.fault = { id: r.panne, p: 0 };
      mech.sync(0);
    }
    // Gens et machines
    (s.gens || []).forEach((g, i) => {
      const o = bots[i];
      if (!o || !Array.isArray(g)) return;
      const [mort, back, hp, x, z, hx, hz] = g;
      if (![x, z, hx, hz].every(Number.isFinite)) return;
      o.spawn(x, z);
      o.home = [hx, hz];
      o.hp = num(hp, o.hp, 1, 100);
      if (mort) {
        o.dead = true;
        o.back = num(back, 10, 0, 60);
        o.root.visible = false;
        if (o.human) o.corpse = 0;
      }
    });
    // Objets posés
    for (const q of [...sacs]) G.freeSac(q);
    for (const q of s.sacs || []) {
      const p = point(q.p, null);
      if (!p) continue;
      const n = putSac(p, liste(q.sac));
      if (q.e) {
        n.buried = true;
        n.a.visible = false;
        n.m.visible = true;
      }
    }
    listSacs();
    for (const q of s.blocs || []) {
      const p = point(q.slice(0, 3), null);
      if (p && OBJETS[q[3]]) bloc(p.setY(p.y + 0.05), V3(0, 0, 0), { n: q[3], kg: num(q[4], 1, 0, 70) }).life = num(q[5], 100, 5, 420);
    }
    (s.pieces || []).forEach((q, i) => {
      const p = point(q.slice(0, 3), null);
      if (p && loot[i]) {
        loot[i].n = num(q[3], 1, 0);
        loot[i].p.copy(p);
        loot[i].v.set(0, 0, 0);
      }
    });
    (s.barils || []).forEach((q, i) => {
      if (barils[i]) {
        barils[i].n = num(q[0], barils[i].n, 0, 9);
        barils[i].seen = !!q[1];
      }
    });
    (s.feux || []).forEach((q, i) => {
      const p = point(q.slice(0, 3), null);
      if (p && feux[i]) {
        feux[i].p.copy(p);
        feux[i].t = num(q[3], 0, 0, 180);
        feux[i].g.visible = feux[i].t > 0;
      }
    });
    const y = s.voyageur && point(s.voyageur.p, null);
    if (y) {
      Object.assign(ami, {
        on: true,
        sprung: false,
        trap: !!s.voyageur.piege,
        done: !!s.voyageur.fait,
        need: s.voyageur.besoin,
        t: num(s.voyageur.t, 60),
      });
      ami.p.copy(y);
      ami.mark ||= { n: 'DÉTRESSE', big: 1, p: () => ami.p, ok: () => ami.on };
      ami.h.root.visible = !ami.trap;
      if (!ami.trap) ami.h.spawn(y.x, y.z);
    }
    const c = point(s.colis, null);
    if (c) G.colis = { p: c, t: 200, y: c.y + 30, q: Array.isArray(s.colisQ) ? s.colisQ.filter(n => OBJETS[n]) : undefined };
    G.natureJ.reprend(s.nature);
    G.gensJ.reprend(s.autres);
    G.policeJ.reprend(s.police);
    G.iaJ.reprend(s.joss);
    G.vieJ.installe();
    // Joueur
    me.items = liste(m.sac);
    me.p.copy(point(m.p, me.p));
    me.v.set(0, 0, 0);
    me.yaw = num(m.yaw, 0);
    me.pitch = 0;
    G.corpsJ.reprend(m.corps);
    me.hp = num(m.hp, 100, 0, 100);
    me.water = num(m.eau, 100, 0, 100);
    me.cold = num(m.froid, 0, 0, 1);
    me.temp = num(m.temp, 25);
    me.bag = num(m.pieces, 0, 0);
    me.kills = num(m.tues, 0, 0);
    // Une vieille partie garde son fusil automatique
    if (!m.arme) me.items.push({ n: 'AUTOMATIQUE', kg: 3.9 }, { n: 'BALLES', kg: 1.2 });
    G.armesJ.equipe(OBJETS[m.arme]?.type === 'arme' ? m.arme : m.arme ? 'PISTOLET' : 'AUTOMATIQUE', true);
    me.ammo = num(m.balles, 0, 0, G.arme.mag);
    G.armesJ.revient();
    me.rangee = !!m.rangee;
    G.missionsJ.reprend(s.mission);
    me.scan = !!m.scan;
    me.scan2 = false;
    me.calm = false;
    body.setTranslation(me.p, true);
    body.setNextKinematicTranslation(me.p);
    weigh();
    const dans = { buggy, moto, robot: mech }[m.dans];
    if (dans) {
      G.car = dans;
      me.use = { id: 'in' };
      use();
      me.tr = 1;
      if (dans === mech) {
        if (POSTS.includes(s.robot?.moi)) sit(s.robot.moi);
        else if (s.robot?.loc) {
          mech.loc.x = num(s.robot.loc[0], 0, -1.12, 1.12);
          mech.loc.z = num(s.robot.loc[1], 1.5, 0.02, 1.66);
        }
        me.tr = 1;
      }
    }
    suite = s;
    finis();
    return true;
  }
  // Les gisements naissent à la première image : on attend qu'ils soient là
  function finis() {
    if (!suite || !G.veins) return;
    const s = suite;
    suite = null;
    (s.gisements || []).forEach((q, i) => {
      const v = G.veins.list[i];
      if (!v) return;
      v.left = num(q[0], v.left, 0, v.max);
      v.known = num(q[1], 0, 0, 2);
      v.prog = num(q[2], 0, 0, 0.99);
      v.back = num(q[3], 0);
      G.veins.show(v);
    });
    const T = s.cible;
    if (Array.isArray(T)) {
      const p = { x: T[0], z: T[2] };
      tab.target = { n: 'REPÈRE', p: () => p };
    } else if (T?.g >= 0) tab.target = G.veins.list[T.g]?.mark || tab.city;
    else
      tab.target =
        {
          VILLE: tab.city,
          BUGGY: tab.carT,
          MOTO: tab.motoT,
          ROBOT: tab.mechT,
          DÉTRESSE: ami.on ? ami.mark : null,
          MISSION: G.missionsJ.M ? G.missionsJ.mark : null,
        }[T] || null;
  }

  // ---------- Toutes les 4 secondes, et dès qu'on quitte la page ----------
  const auto = !/manuel/.test(location.hash);
  function minute() {
    if (!auto || !G.live || document.hidden) return;
    if (!sauve() && !me.dead && !G.prevenu) {
      G.prevenu = true;
      say('Sauvegarde impossible sur ce navigateur', 4);
    }
  }
  setInterval(minute, 4000);
  const quitte = () => {
    if (auto && G.live) sauve();
  };
  addEventListener('pagehide', quitte);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) quitte();
  });
  partage(G, {
    get garde() {
      return finis;
    },
    get partie() {
      return { sauve, charge, lis, efface, etat, age: () => (derniere ? Math.round((Date.now() - derniere) / 1000) : -1), marche: () => ok };
    },
  });
}
