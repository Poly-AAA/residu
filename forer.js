// Forage : maintenu, bruyant, la progression reste si on lâche
import { ORES } from './forage.js';
import { objet, nom } from './objets.js';
import { clamp, rnd, V3, partage } from './base.js';

export function forer(G) {
  const { cam, NC, D, bloc, puff, me, inp, buggy, tab, say, snd, ton, fwd, T1, T2, buzz, sacs, noise } = G;
  partage(G, {
    get fore() {
      return fore;
    },
    get lookAround() {
      return lookAround;
    },
  });
  let foreT = 0;
  function fore(v, dt) {
    const o = ORES[v.n];
    v.prog += (dt / o.t) * (G.a('PIOCHE') ? 1.5 : 1);
    me.prog = v.prog;
    me.shake = Math.max(me.shake || 0, 0.1);
    if ((foreT -= dt) < 0) {
      foreT = 0.16;
      noise(45);
      snd(rnd(130, 190), 2, 0.2, 0.4, 'lowpass', 90);
      ton(rnd(70, 84), 60, 0.17, 0.05, 'sawtooth');
      puff(T2.set(v.p.x + rnd(-0.3, 0.3), v.p.y + 0.15, v.p.z + rnd(-0.3, 0.3)).clone(), 5, '#e8a860', 2.6, 0.1, 9, 1.8);
    }
    if (v.prog < 1) return;
    v.prog = 0;
    v.left--;
    G.veins.show(v);
    buzz(25);
    if (v.n === 'EAU') {
      me.water = Math.min(100, me.water + 30);
      me.cap = Math.max(me.cap, 60);
      if (buggy.jerry < 3 && me.water >= 100 && me.p.distanceTo(buggy.root.position) < 12) {
        buggy.jerry++;
        say('Jerrican rempli', 1.6);
      } else say('Eau : +30 %', 1.6);
      snd(900, 3, 0.5, 0.35, 'bandpass', 500);
      puff(v.p.clone(), 16, '#9fc4c8', 3, 0.1, 9, 2);
    } else {
      const q = rnd(0, 6.28);
      bloc(V3(v.p.x, v.p.y + 0.5, v.p.z), V3(Math.cos(q) * 1.6, 4, Math.sin(q) * 1.6), objet(v.n));
      snd(1500, 1, 0.15, 0.4, 'bandpass');
      ton(420, 620, 0.08, 0.1);
    }
    if (v.left <= 0) {
      v.back = 360;
      inp.use = false;
      say('Gisement vide', 1.8);
      if (tab.target === v.mark) tab.target = null;
    }
  }
  // Ce qu'on regarde, hors véhicule
  function lookAround() {
    if (G.car.on || me.hook) return null;
    let best = null,
      bs = 0.2;
    const see = (x, y, z, r, L, u) => {
      T1.set(x, y, z).sub(cam.position);
      const l = T1.length();
      if (l > L) return;
      const a = Math.acos(clamp(T1.dot(fwd) / l, -1, 1)) - Math.atan(r / l);
      if (a < bs) {
        bs = a;
        best = u;
      }
    };
    for (let i = NC; i < D.length; i++) {
      const o = D[i];
      if (!o?.res) continue;
      const p = o.b.translation();
      if (Math.abs(p.x - me.p.x) + Math.abs(p.z - me.p.z) > 5) continue;
      see(p.x, p.y, p.z, 0.3, 2.7, { id: 'res', o, hold: 1, s: `Prendre ${nom(o.res.n)}${o.res.kg < 1 ? '' : ` (${o.res.kg} kg)`}` });
    }
    G.natureJ.regarde(see);
    G.atelierJ.regarde(see);
    G.gensJ.regarde(see);
    G.policeJ.regarde(see);
    G.missionsJ.regarde(see);
    for (const s of sacs)
      if (!s.holder)
        see(
          s.p.x,
          s.p.y + (s.buried ? 0.1 : 0.35),
          s.p.z,
          0.45,
          2.9,
          s.buried ? { id: 'unbury', sac: s, hold: 1, s: 'Déterrer la cache' } : { id: 'sac', sac: s, s: `Reprendre (${s.kg} kg)` },
        );
    for (const o of G.barils) if (o.n > 0) see(o.p.x, o.p.y + 0.5, o.p.z, 0.5, 3, { id: 'baril', b: o, s: `Remplir un bidon (reste ${o.n})` });
    if (G.ami.on && !G.ami.done) see(G.ami.h.center.x, G.ami.h.center.y, G.ami.h.center.z, 0.5, 3.4, { id: 'parler', s: 'Parler' });
    if (G.veins)
      for (const v of G.veins.list)
        if (v.left > 0 && Math.abs(v.p.x - me.p.x) + Math.abs(v.p.z - me.p.z) < 6)
          see(v.p.x, v.p.y + 0.15, v.p.z, 0.7, 3.2, {
            id: 'drill',
            sac: v,
            hold: 1,
            s: v.n === 'EAU' ? 'Forer : eau' : `Forer : ${nom(v.n)} (${v.left})`,
          });
    for (const o of G.gensJ.tous)
      if (o.dead && o.corpse && o.root.visible && !o.porte)
        see(
          o.center.x,
          o.center.y,
          o.center.z,
          0.5,
          3.1,
          o.gourd
            ? { id: 'gourd', r: o, s: 'Prendre sa gourde' }
            : !o.fouille
              ? { id: 'fouille', r: o, s: 'Fouiller' }
              : { id: 'porter', r: o, s: 'Porter le corps' },
        );
    {
      const o = G.corpsJ.dep;
      if (o.root.visible && !o.porte) see(o.center.x, o.center.y, o.center.z, 0.5, 3.1, { id: 'porter', r: o, s: 'Porter ton ancien corps' });
    }
    return best;
  }
}
