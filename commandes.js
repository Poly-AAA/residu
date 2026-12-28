// Entrées
import { POSTS } from './robot.js';
import { cv, clamp, touch, partage } from './base.js';

export function commandes(G) {
  const {
    me,
    inp,
    buggy,
    moto,
    mech,
    tab,
    armed,
    audio,
    snd,
    ton,
    reload,
    punch,
    nearCar,
    board,
    dropSac,
    holds,
    stand,
    order,
    pince,
    job,
    answer,
    handScan,
    use,
    tablet,
    leap,
  } = G;
  partage(G, {
    get wheel() {
      return wheel;
    },
    get ptr() {
      return ptr;
    },
    get W() {
      return W;
    },
    set W(v) {
      W = v;
    },
    get HH() {
      return HH;
    },
    set HH(v) {
      HH = v;
    },
    get btns() {
      return btns;
    },
    set btns(v) {
      btns = v;
    },
    get joy() {
      return joy;
    },
    set joy(v) {
      joy = v;
    },
    get next() {
      return next;
    },
    get act() {
      return act;
    },
    get vis() {
      return vis;
    },
  });
  // Volant (buggy) ou guidon (moto) à l'écran : on le tourne avec le pouce, il revient tout seul
  const wheel = { a: 0, x: 88, y: 0, r: 60, id: 0, pa: 0, max: () => (G.car === moto ? 0.72 : 1.8) };
  const ptr = new Map();
  let W = 1,
    HH = 1,
    btns = [],
    joy = null,
    tap = 0;
  const next = p => POSTS[(POSTS.indexOf(p) + 1) % 5],
    act = {
      scanb: () => handScan(),
      swap: () => {
        me.scan2 = !me.scan2;
        snd(700, 1, 0.08, 0.25);
      },
      corps: () => {
        if (!tab.open) tablet();
        tab.page = 3;
      },
      range: () => {
        me.rangee = !me.rangee;
        me.aim = false;
        inp.fire = false;
        snd(me.rangee ? 420 : 900, 1, 0.14, 0.35);
      },
      g1: () => {
        inp.g1 = true;
        G.soinsJ.presse(0);
      },
      g2: () => G.soinsJ.presse(1),
      g3: () => {
        inp.g1 = true;
        G.soinsJ.presse(0);
      },
      gx: () => {
        me.geste = null;
      },
      s1: () => G.soinsJ.soigne(),
      s2: () => G.soinsJ.appelle(),
      s3: () => (G.corpsJ.peut() ? G.corpsJ.leve() : G.corpsJ.patiente()),
      vite: () => G.corpsJ.reveil(),
      r1: () => answer(0),
      r2: () => answer(1),
      canon: () => {
        if (holds('CANON')) inp.fire = true;
        else job();
      },
      pince: () => pince(),
      copil: () => order(next(mech.co)),
      sac: dropSac,
      bas: () => {
        me.crouch = !me.crouch;
      },
      use2: () => {
        inp.use2 = true;
      },
      tir: () => {
        inp.fire = true;
      },
      gaz: () => {
        inp.go = true;
      },
      frein: () => {
        inp.stop = true;
      },
      saut: () => {
        if (G.car.on) inp.brake = true;
        else leap();
      },
      rech: reload,
      visee: () => {
        me.aim = !me.aim;
      },
      use: () => {
        inp.use = true;
        use();
      },
      tab: tablet,
      veh: board,
      pull: () => {
        inp.pull = true;
      },
    };
  const hitBtn = (x, y) =>
    btns.find(b => vis(b) && (b.w ? Math.abs(b.x - x) < b.w / 2 + 6 && Math.abs(b.y - y) < b.h / 2 + 8 : Math.hypot(b.x - x, b.y - y) < b.r + 11));
  const vis = b => {
    const id = b.id,
      q = me.geste;
    if (me.vite) return id === 'vite';
    if (id === 'vite') return false;
    if (id === 'corps') return !me.dead;
    if (id === 'g1' || id === 'g2')
      return !me.dead && !tab.open && !me.ko && (q ? q.mode === 'alterne' : touch && G.corpsJ.alterne() && (id === 'g1' || G.corpsJ.bras() > 1));
    if (id === 'g3') return !me.dead && !tab.open && !!q && q.mode !== 'alterne';
    if (id === 'gx') return !me.dead && !tab.open && !!q;
    if (id === 's1' || id === 's2' || id === 's3')
      return me.down && !me.dead && !tab.open && !me.ko && !q && !(id !== 's1' && G.appel?.st && G.W > G.HH);
    if (q && !['tab', 'r1', 'r2'].includes(id)) return false;
    if (me.down && !['tab', 'r1', 'r2', 'use'].includes(id)) return false;
    if (id === 'visee' && !armed()) return false;
    if (id === 'range')
      return !me.dead && !tab.open && !G.car.on && !me.port && !me.scan2 && !me.digging && !me.hook && touch && (me.inf || G.armesJ.possede());
    if (me.port && ['saut', 'bas', 'veh', 'swap'].includes(id)) return id === 'bas' && touch;
    return vis0(b);
  };
  const vis0 = b =>
    (b.id === 'r1' || b.id === 'r2') && tab.open
      ? false
      : b.id === 'tab'
        ? !me.dead
        : b.id === 'sac'
          ? !me.dead && !G.car.on && !tab.open && me.kg > 0
          : b.id === 'use2'
            ? !!me.use2 && !tab.open && !me.dead
            : b.id === 'bas'
              ? touch && !G.car.on && !me.dead && !tab.open
              : b.id === 'use'
                ? !!me.use && !tab.open && !me.dead
                : tab.open
                  ? false
                  : b.id === 'rech'
                    ? armed() && touch
                    : b.id === 'veh'
                      ? !me.dead && !tab.open && (G.car.on || nearCar())
                      : b.id === 'pull'
                        ? !me.dead && !tab.open && buggy.on && !!buggy.win?.p && touch
                        : b.id === 'canon'
                          ? touch && mech.on && !me.dead && (holds('CANON') || mech.me === 'RADAR' || mech.me === 'MÉCANO')
                          : b.id === 'pince'
                            ? touch && mech.on && !me.dead && holds('PINCE')
                            : b.id === 'copil'
                              ? mech.on && !me.dead
                              : b.id === 'scanb'
                                ? touch && me.scan2 && !me.dead && !(mech.on && mech.me)
                                : b.id === 'swap'
                                  ? touch && me.scan && !me.dead && !(G.car.on && G.car !== mech) && !(mech.on && mech.me)
                                  : b.id === 'r1' || b.id === 'r2'
                                    ? !me.dead && !!G.appel?.st
                                    : b.id === 'gaz' || b.id === 'frein'
                                      ? touch && G.car.on && G.car !== mech
                                      : b.id === 'saut'
                                        ? touch && !G.car.on && !me.dead
                                        : touch && (armed() || G.poings()) && !!b.car === G.car.on;
  cv.addEventListener('pointerdown', e => {
    if (!G.live) return;
    audio();
    if (tab.open && (e.pointerType === 'mouse' || !(e.clientY > tab.r.y + tab.r.h && e.clientX < W * 0.45))) {
      const b = hitBtn(e.clientX, e.clientY);
      if (b) act[b.id]();
      else if (tab.press(e.clientX, e.clientY)) ton(900, 900, 0.03, 0.06);
      else if (e.clientY < tab.r.y + tab.r.h) tablet();
      return;
    }
    if (e.pointerType === 'mouse') {
      if (document.pointerLockElement !== cv) {
        cv.requestPointerLock?.()?.catch?.(() => {});
        return;
      }
      if (e.button === 0) {
        if (me.geste && me.geste.mode !== 'alterne') act.g3();
        else inp.fire = true;
      }
      if (e.button === 2) {
        if (mech.on) pince();
        else me.aim = true;
      }
      return;
    }
    cv.setPointerCapture?.(e.pointerId);
    const x = e.clientX,
      y = e.clientY,
      b = hitBtn(x, y),
      o = { x, y, lx: x, ly: y, b: b?.id, o: b };
    ptr.set(e.pointerId, o);
    if (b) {
      b.on = 1;
      act[b.id]();
    } else if (G.car.on && G.car !== mech && x < W * 0.5 && y > HH * 0.35 && !wheel.id && !tab.open) {
      o.wh = true;
      wheel.id = e.pointerId;
      wheel.pa = Math.atan2(y - wheel.y, x - wheel.x);
    } else if (x < W * 0.45 && !joy && (!G.car.on || G.car === mech)) {
      o.joy = true;
      joy = { x, y, cx: x, cy: y };
    }
  });
  addEventListener('pointermove', e => {
    if (e.pointerType === 'mouse') {
      if (document.pointerLockElement === cv) {
        me.turn = 0;
        inp.dx += e.movementX * 0.0022;
        inp.dy += e.movementY * 0.0022;
      }
      return;
    }
    const o = ptr.get(e.pointerId);
    if (!o) return;
    if (o.wh) {
      const dx = e.clientX - wheel.x,
        dy = e.clientY - wheel.y,
        m = wheel.max(),
        rr = Math.hypot(dx, dy);
      if (rr > 16) {
        const a = Math.atan2(dy, dx);
        wheel.a = clamp(wheel.a + Math.atan2(Math.sin(a - wheel.pa), Math.cos(a - wheel.pa)), -m, m);
        wheel.pa = a;
      } else {
        wheel.a = clamp(wheel.a + (e.clientX - o.lx) * 0.02, -m, m);
        wheel.pa = Math.atan2(dy, dx);
      }
    } else if (o.joy) {
      const R = 52;
      let dx = e.clientX - joy.x,
        dy = e.clientY - joy.y,
        l = Math.hypot(dx, dy);
      if (l > R) {
        joy.x += dx * (1 - R / l);
        joy.y += dy * (1 - R / l);
        dx *= R / l;
        dy *= R / l;
        l = R;
      }
      joy.cx = joy.x + dx;
      joy.cy = joy.y + dy;
      const k = l < 6 ? 0 : 1 / R;
      inp.x = dx * k;
      inp.y = dy * k;
    } else if (!tab.open && !['gaz', 'frein', 'pull', 'veh', 'use', 'use2', 'bas', 'sac', 'g1', 'g2', 'g3', 'gx', 's1', 's2', 's3'].includes(o.b)) {
      me.turn = 0;
      inp.dx += (e.clientX - o.lx) * 0.0058;
      inp.dy += (e.clientY - o.ly) * 0.0058;
    }
    o.lx = e.clientX;
    o.ly = e.clientY;
  });
  const up = e => {
    if (e.pointerType === 'mouse') {
      if (e.button === 0) inp.fire = inp.g1 = false;
      if (e.button === 2) me.aim = false;
      return;
    }
    const o = ptr.get(e.pointerId);
    if (!o) return;
    ptr.delete(e.pointerId);
    if (o.wh) wheel.id = 0;
    if (o.joy) {
      joy = null;
      inp.x = inp.y = 0;
    }
    if (o.b) {
      o.o.on = 0;
      if (o.b === 'gaz') inp.go = false;
      if (o.b === 'use') inp.use = false;
      if (o.b === 'use2') inp.use2 = false;
      if (o.b === 'g1' || o.b === 'g3') inp.g1 = false;
      if (o.b === 'pull') inp.pull = false;
      if (o.b === 'frein') inp.stop = false;
      if (o.b === 'tir' || o.b === 'canon') inp.fire = false;
      if (o.b === 'saut') inp.brake = false;
    }
  };
  addEventListener('pointerup', up);
  addEventListener('pointercancel', up);
  addEventListener('contextmenu', e => e.preventDefault());
  addEventListener('blur', () => {
    inp.keys = {};
    inp.fire = inp.go = inp.stop = inp.brake = inp.use = inp.use2 = inp.pull = inp.g1 = false;
  });
  addEventListener('keydown', e => {
    if (e.repeat || !G.live) return;
    inp.keys[e.code] = 1;
    // Soins au clavier : 1 2 3 au sol, E et R pour les gestes, U pour la page du corps
    if (me.vite) {
      G.corpsJ.reveil();
      return;
    }
    if (me.geste || (me.down && G.corpsJ.alterne() && !tab.open)) {
      if (e.code === 'KeyE') return act.g1();
      if (e.code === 'KeyR') return act.g2();
      if (e.code === 'Escape' || e.code === 'KeyX') return act.gx();
    }
    if (me.down && !me.ko && !tab.open && !me.geste) {
      const s = { Digit1: 's1', Digit2: 's2', Digit3: 's3' }[e.code];
      if (s) return act[s]();
    }
    if (e.code === 'KeyU') return act.corps();
    if (e.code === 'Space') {
      e.preventDefault();
      act.saut();
    }
    if (e.code === 'KeyR') reload();
    if (e.code === 'KeyN' && me.scan) act.swap();
    if (e.code === 'KeyO' && G.appel) answer(0);
    if (e.code === 'KeyP' && G.appel) answer(1);
    if (e.code === 'KeyH' && me.scan2) handScan();
    if (e.code === 'KeyF') mech.on ? pince() : punch();
    if (mech.on && !me.dead && !tab.open) {
      if (e.code === 'Digit1' && mech.me) stand();
      if (e.code === 'Digit2') act.copil();
    }
    if (e.code === 'KeyE') {
      inp.use = true;
      use();
    }
    if (e.code === 'KeyG') board();
    if (e.code === 'KeyQ' && !G.car.on && (me.inf || G.armesJ.possede())) act.range();
    if (e.code === 'KeyX') me.crouch = !me.crouch;
    if (e.code === 'KeyB') dropSac();
    if (e.code === 'KeyV') inp.use2 = true;
    if (e.code === 'KeyT') inp.pull = true;
    if (e.code === 'KeyC' || e.code === 'Tab') {
      e.preventDefault();
      tablet();
    }
  });
  addEventListener('keyup', e => {
    delete inp.keys[e.code];
    if (e.code === 'Space') inp.brake = false;
    if (e.code === 'KeyE') inp.use = inp.g1 = false;
    if (e.code === 'KeyV') inp.use2 = false;
    if (e.code === 'KeyT') inp.pull = false;
  });
}
