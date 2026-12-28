// Utiliser
import RAPIER from 'rapier';
import { ground } from './world.js';
import { Tow, COST } from './depanneur.js';
import { partage } from './base.js';

export function vehicules(G) {
  const { phys, scene, cam, puff, body, capsule, HALF, me, inp, buggy, moto, mech, tab, env, say, snd, ton, ray, T1, T2, T3, hurt } = G;
  partage(G, {
    get eng() {
      return eng;
    },
    set eng(v) {
      eng = v;
    },
    get eg() {
      return eg;
    },
    set eg(v) {
      eg = v;
    },
    get ef() {
      return ef;
    },
    set ef(v) {
      ef = v;
    },
    get engine() {
      return engine;
    },
    get leave() {
      return leave;
    },
    get buzz() {
      return buzz;
    },
    get fall() {
      return fall;
    },
    get tow() {
      return tow;
    },
    get callTow() {
      return callTow;
    },
    get stow() {
      return stow;
    },
    get nearCar() {
      return nearCar;
    },
    get glide() {
      return glide;
    },
    get board() {
      return board;
    },
  });
  let eng, eg, ef;
  function engine() {
    if (!G.ac || eng) return;
    eng = G.ac.createOscillator();
    eg = G.ac.createGain();
    ef = G.ac.createBiquadFilter();
    const o2 = G.ac.createOscillator();
    eng.type = 'sawtooth';
    o2.type = 'square';
    o2.frequency.value = 27;
    eng.o2 = o2;
    ef.type = 'lowpass';
    ef.frequency.value = 300;
    eg.gain.value = 0;
    eng.connect(ef);
    o2.connect(ef);
    ef.connect(eg).connect(G.master);
    eng.start();
    o2.start();
  }
  function leave(force) {
    if (!G.car.on) return;
    const spots = [
      [-G.car.exit, 0.3],
      [G.car.exit, 0.3],
      [0, 2.9],
    ];
    let q = null;
    G.car.w(G.car.seat.x, G.car.seat.y, G.car.seat.z, T1);
    for (const [x, z] of spots) {
      G.car.w(x, 0.3, z, T2);
      const d = T3.copy(T2).sub(T1),
        l = d.length();
      ray.origin = T1;
      ray.dir = d.divideScalar(l);
      if (!phys.castRay(ray, l + 0.4, true, undefined, undefined, capsule, G.car.body)) {
        q = T2.clone();
        break;
      }
    }
    q ||= G.car.w(0, 2.4, 0);
    if (G.car === mech) {
      let g = null;
      for (const [x, z] of [
        [0, 3.2],
        [-3, -0.6],
        [3, -0.6],
        [0, -3.2],
      ]) {
        mech.w(x, 0, z, T2);
        T2.y = env.floor(T2.x, mech.pos.y + 3, T2.z) + HALF + 0.1;
        if (
          !phys.intersectionWithShape(
            T2,
            { x: 0, y: 0, z: 0, w: 1 },
            new RAPIER.Capsule(0.45, 0.36),
            undefined,
            undefined,
            undefined,
            undefined,
            c => c.shapeType() !== 6 && c.handle !== capsule.handle,
          )
        ) {
          g = T2.clone();
          break;
        }
      }
      q = g || q;
    }
    G.car.on = false;
    inp.go = inp.stop = inp.brake = false;
    capsule.setEnabled(true);
    me.p.set(q.x, Math.max(q.y, ground(q.x, q.z) + HALF + 0.05), q.z);
    body.setTranslation(me.p, true);
    me.v.set(0, 0, 0);
    inp.y = G.joy ? inp.y : 0;
    me.out = 0;
    inp.pull = false;
  }
  const buzz = n => {
    try {
      navigator.vibrate?.(n);
    } catch {}
  };
  function fall(v, k) {
    buzz([70, 40, 110]);
    moto.crash = 0;
    moto.low = false;
    const c = G.car;
    glide();
    leave(true);
    c.down = true;
    me.p.y += 0.5;
    me.v.set(v.x * 0.45, 4.5, v.z * 0.45);
    me.ground = false;
    c.body.setLinvel({ x: v.x * 0.25, y: 1, z: v.z * 0.25 }, true);
    me.shake = 0.8;
    snd(300, 0.7, 0.4, 1);
    puff(c.root.position.clone(), 26, '#e8a860', 5, 0.16, 8, 1.4);
    say('Chute', 1.4);
    hurt(Math.min(55, k * 2.6), 'chute');
  }
  // Dépanneur : payé en pièces, sac d'abord, coffre ensuite
  const tow = new Tow(scene, buggy);
  tow.free = (x, y, z) =>
    !phys.intersectionWithShape(
      { x, y: y + 1.3, z },
      { x: 0, y: 0, z: 0, w: 1 },
      new RAPIER.Ball(1.5),
      undefined,
      undefined,
      undefined,
      undefined,
      c => c.shapeType() !== 6 && c.parent()?.handle !== buggy.body.handle,
    );
  function callTow() {
    tab.open = false;
    if (tow.busy || me.dead) return;
    const have = me.bag + buggy.cargo;
    if (have < COST) {
      say(`Dépanneur : ${COST} pièces. T'en as ${have}`, 3);
      ton(220, 160, 0.2, 0.14);
      return;
    }
    if (buggy.on) leave(true);
    if (buggy.win) stow();
    const a = Math.min(me.bag, COST);
    me.bag -= a;
    buggy.cargo -= COST - a;
    tow.call();
    say('Dépanneur en route', 3);
    ton(600, 900, 0.1, 0.1);
  }
  tab.onTow = callTow;
  function stow() {
    me.hook = false;
    buggy.win = null;
    inp.pull = false;
  }
  // Un seul bouton : monte à quelques mètres, descend n'importe quand (freine d'abord si on roule)
  const nearCar = () =>
    !me.down &&
    !me.geste &&
    !me.port &&
    !(G.car === mech && mech.dead) &&
    !(tow.t > 4.5 && tow.t < 11.2 && G.car === buggy) &&
    !G.car.on &&
    !G.car.flipped &&
    !me.digging &&
    (G.car === mech ? Math.hypot(me.p.x - mech.pos.x, me.p.z - mech.pos.z) < 8 : me.p.distanceTo(G.car.root.position) < 6.5);
  const glide = () => {
    me.tr = 0;
    G.camFrom.copy(cam.position);
    G.quatFrom.copy(cam.quaternion);
  };
  function board() {
    if (me.dead || me.down || me.vite || me.tr < 1 || tab.open) return;
    if (mech.on && mech.me) {
      G.stand();
      return;
    }
    if (G.car.on) {
      me.out = 1;
      return;
    }
    if (!nearCar()) return;
    if (me.hook) stow();
    glide();
    G.car.down = false;
    if (G.car === buggy) {
      G.car.doorTo = 1;
      me.shut = 0.75;
    }
    me.use = { id: 'in' };
    G.use();
    snd(900, 1, 0.14, 0.45);
  }
}
