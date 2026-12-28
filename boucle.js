// Boucle
import * as THREE from 'three/webgpu';
import { ground, SUN, SPAWN, LIMIT } from './world.js';
import { CABLE } from './buggy.js';
import { metal } from './objets.js';
import { Veins } from './forage.js';
import { clamp, rnd, touch, V3, cfg, U, partage } from './base.js';

export function boucle(G) {
  // Sans arme, le bouton TIR donne un coup de poing
  const mains = () => G.poings();
  const {
    renderer,
    phys,
    scene,
    cam,
    world,
    sun,
    dyn,
    D,
    M,
    Q,
    P,
    S,
    byCol,
    fx,
    F,
    ID,
    Z,
    puff,
    sand,
    NB,
    blm,
    bolts,
    NL,
    lm,
    loot,
    gun,
    fist,
    mag,
    fl,
    slate,
    slB,
    slG,
    slH,
    drill,
    bit,
    spade,
    heap,
    claw,
    cable,
    drawCable,
    body,
    capsule,
    kc,
    HALF,
    EYE,
    me,
    MAG,
    inp,
    spawn,
    bots,
    buggy,
    moto,
    mech,
    cars,
    tab,
    armed,
    tracks,
    env,
    msg,
    say,
    snd,
    ton,
    fwd,
    T1,
    T2,
    cast,
    castMe,
    sees,
    blocked,
    botFire,
    hurtBot,
    target,
    shoot,
    reload,
    punch,
    strike,
    hurt,
    leave,
    buzz,
    fall,
    tow,
    glide,
    loadK,
    grab,
    sacs,
    listSacs,
    noise,
    fore,
    lookAround,
    holds,
    mechGrab,
    mechHit,
    autoWalk,
    mechTick,
    cabLook,
    fuelLook,
    come,
    hQ2,
    camFrom,
    quatFrom,
    cs,
    camQ,
    headQ,
    hE,
    wish,
    lw,
    findLedge,
    climb,
    grip,
    wheel,
    ptr,
    hud,
    rt,
    quad,
    resize,
  } = G;
  partage(G, {
    get live() {
      return live;
    },
    set live(v) {
      live = v;
    },
    get clock() {
      return clock;
    },
    set clock(v) {
      clock = v;
    },
    get step1() {
      return step1;
    },
    get draw() {
      return draw;
    },
    get frame() {
      return frame;
    },
  });
  let live = false,
    clock = 0;
  function step1(dt) {
    clock += dt;
    G.garde();
    if (G.stop > 0) {
      G.stop -= dt;
      dt *= 0.06;
    }
    // Regard, avec une aide légère quand la visée passe sur un robot
    cam.getWorldDirection(fwd);
    const aide = me.imp.visee,
      near = aide > 0 && live && target(cam.position, fwd, 60, 0.5),
      slow = near && touch ? 1 - 0.4 * aide : 1,
      s = (cfg.sens / 100) * slow * (1 - me.ads * 0.4);
    if (G.car.on) {
      me.hy -= inp.dx * s;
      me.hy = mech.on && !mech.me ? Math.atan2(Math.sin(me.hy), Math.cos(me.hy)) : clamp(me.hy, -2.6, 2.6);
    } else me.yaw -= inp.dx * s;
    if (inp.dy > 0) me.climb = Math.max(0, me.climb - inp.dy * s);
    me.pitch = clamp(me.pitch - inp.dy * s, -1.45, 1.45);
    inp.dx = inp.dy = 0;
    if (near && touch && inp.fire && !G.car.on) {
      T1.copy(near.r.center).sub(cam.position);
      let dy = Math.atan2(-T1.x, -T1.z) - me.yaw;
      dy = Math.atan2(Math.sin(dy), Math.cos(dy));
      me.yaw += dy * dt * 3 * aide;
      me.pitch += (Math.atan2(T1.y, Math.hypot(T1.x, T1.z)) - me.pitch) * dt * 3;
    }
    if (me.shut > 0 && (me.shut -= dt) <= 0) {
      buggy.doorTo = 0;
      snd(380, 1, 0.14, 0.45);
    }
    {
      const e = tow.update(dt),
        q = clamp(1.3 - buggy.root.position.distanceTo(me.p) / 70, 0.1, 1);
      tab.towBusy = tow.busy;
      if (tow.busy && Math.random() < dt * 9) snd(rnd(110, 170), 0.8, 0.4, 0.5 * q, 'lowpass', 90);
      if (e === 'accroche') snd(900, 2, 0.2, 0.6 * q, 'bandpass');
      if (e === 'pose') {
        snd(260, 0.7, 0.3, 0.8 * q);
        puff(buggy.root.position.clone(), 24, '#e8a860', 5, 0.14, 8, 0.7);
        say('Buggy remis sur ses roues', 2.4);
      }
    }
    if (buggy.win) {
      buggy.win.pull = !!(buggy.on && buggy.win.p && inp.pull);
      if (buggy.win.pull && Math.random() < dt * 14) ton(rnd(70, 90), 60, 0.07, 0.05, 'sawtooth');
    }
    // Déplacement
    const K = inp.keys;
    let ix = inp.x + (K.KeyD || K.ArrowRight ? 1 : 0) - (K.KeyA || K.ArrowLeft ? 1 : 0),
      iz = inp.y + (K.KeyS || K.ArrowDown ? 1 : 0) - (K.KeyW || K.ArrowUp ? 1 : 0),
      l = Math.hypot(ix, iz);
    if (l > 1) {
      ix /= l;
      iz /= l;
      l = 1;
    }
    if (me.dead || !live || me.vite || me.ko) ix = iz = l = 0;
    if (G.corpsJ.alterne()) {
      ix = 0;
      iz = me.elan > 0 ? -1 : 0;
      l = Math.abs(iz);
    }
    // Pédales : freiner, puis marche arrière si on garde appuyé une fois arrêté
    if (G.car.on && !me.dead && live) {
      const go = inp.go || K.KeyW || K.ArrowUp,
        st = inp.stop || K.KeyS || K.ArrowDown;
      inp.wait = st && Math.abs(G.car.speed) < 0.7 ? (inp.wait || 0) + dt : st && G.car.speed < 0 ? 1 : 0;
      inp.gas = go ? 1 : st && inp.wait > 0.22 ? -1 : 0;
      if (G.car !== mech && G.car.fuel <= 0) {
        if (inp.gas && msg.t <= 0) say('Panne sèche : il faut un bidon', 2);
        inp.gas = 0;
      }
      inp.pedal = st && !inp.gas && !go;
      if (me.out) {
        inp.gas = 0;
        inp.pedal = true;
        if (Math.abs(G.car.speed) < 1.6 || (me.out += dt) > 3.5) {
          glide();
          if (G.car === buggy) {
            G.car.doorTo = 1;
            me.shut = 0.9;
          }
          leave();
          snd(420, 1, 0.14, 0.4);
        }
      }
    } else {
      inp.gas = 0;
      inp.pedal = false;
    }
    const sy = Math.sin(me.yaw),
      cy = Math.cos(me.yaw);
    if (mech.on) {
      me.calm = false;
      me.sprint = false;
      me.run = 0;
      me.ground = true;
      me.crouch = false;
      me.aim = false;
      const o = !me.out && !me.dead && !me.down && !me.vite && !me.geste && live;
      const pil = mech.me === 'PILOTE';
      if (!mech.me && o && mech.stroll(ix, iz, me.hy, dt)) snd(620, 1.5, 0.07, 0.16, 'bandpass', 300);
      const gz = pil || mech.me === 'CANON' || mech.me === 'PINCE';
      if (pil) me.hy -= mech.walk(o ? ix : 0, o ? iz : 0, me.hy, dt);
      else {
        const a = o && mech.co === 'PILOTE' && mech.coAt ? autoWalk(dt) : null,
          tu = a === null ? mech.walk(0, 0, gz ? me.hy : 0, dt) : mech.walk(0, a.recul ? 0.7 : -1, a.a, dt);
        if (gz) me.hy -= tu;
      }
      if (holds('CANON')) mech.aim(me.hy, me.pitch, dt);
      else if (mech.co !== 'CANON') mech.aim(0, -0.05, dt);
      if (!mech.gripA || !mech.grip) {
        if (holds('PINCE')) mech.aimC(me.hy, me.pitch, dt);
        else if (mech.co !== 'PINCE') mech.aimC(0, -0.1, dt);
      }
    } else if (G.car.on) {
      me.calm = false;
      me.sprint = false;
      me.run = 0;
      me.ground = true;
      me.turn += dt;
      {
        if (!wheel.id) wheel.a *= Math.exp(-dt * 9);
        const jv = wheel.a / wheel.max() + (K.KeyD || K.ArrowRight ? 1 : 0) - (K.KeyA || K.ArrowLeft ? 1 : 0),
          q = clamp(jv, -1, 1),
          z = me.dead || !live || Math.abs(q) < 0.08 ? 0 : Math.sign(q) * Math.abs(q) ** 1.2;
        G.car.drive(G.car === moto ? q * Math.min(1, Math.abs(q) * 1.15) : z, inp.gas, inp.brake ? 1 : inp.pedal ? 2 : 0, dt);
      }
      {
        let held = false;
        for (const o of ptr.values()) if (!o.joy && !o.wh && !['gaz', 'frein', 'pull', 'veh', 'use', 'use2', 'bas', 'sac'].includes(o.b)) held = true;
        if (held) me.turn = 0;
        if (me.turn > (touch ? 0.3 : 1.4) && !me.aim && me.idle > 2 && !tab.open) {
          const k = 1 - Math.exp(-dt * 5.5);
          me.hy -= me.hy * k;
          me.pitch += (-0.05 - me.pitch) * k;
        }
      }
    } else {
      me.sprint =
        l > 0.92 && iz < -0.6 && me.ads < 0.3 && !inp.fire && (K.ShiftLeft || K.ShiftRight || G.joy) && !tab.open && G.corpsJ.court() ? true : false;
      me.run += ((me.sprint ? 1 : 0) - me.run) * (1 - Math.exp(-dt * (me.sprint ? 1.6 : 5)));
      if (me.sprint && me.crouch) me.crouch = false;
      me.cr += ((me.crouch ? 1 : 0) - me.cr) * (1 - Math.exp(-dt * 11));
      const sp = me.down
          ? G.corpsJ.rampe()
          : (4.6 + me.run * 4.6 * (me.water > 0 ? 1 : 0.35)) * (1 - me.ads * 0.45) * loadK() * (1 - me.cr * 0.5) * G.corpsJ.allure(),
        tx = (ix * cy + iz * sy) * sp,
        tz = (-ix * sy + iz * cy) * sp,
        k = 1 - Math.exp(-dt * (me.ground ? 11 : 2.6));
      me.v.x += (tx - me.v.x) * k;
      me.v.z += (tz - me.v.z) * k;
      if (me.calm && Math.hypot(me.p.x - SPAWN.x, me.p.z - SPAWN.z) > 12) me.calm = false;
      me.dashCd -= dt;
      if (me.dash > 0) {
        me.dash -= dt;
        const s = me.dash > 0 ? 19 : 8;
        me.v.x = me.dashX * s;
        me.v.z = me.dashZ * s;
        me.v.y = Math.max(me.v.y, -0.6);
      }
      me.coy = me.ground ? 0.12 : me.coy - dt;
      me.jbuf -= dt;
      if (me.jbuf > 0 && me.coy > 0 && !me.dead) {
        me.crouch = false;
        me.v.y = (me.kg > 30 ? 6.4 : 7.6) * (G.corpsJ.jambes() < 2 ? 0.75 : 1) * (me.port ? 0.6 : 1);
        me.jbuf = me.coy = 0;
        me.ground = false;
        snd(500, 0.7, 0.12, 0.18);
      } else if (me.ground && me.v.y <= 0) me.v.y = -1.5;
      else me.v.y -= 19 * dt;
      // Rebord : repéré au sol pour le bouton, et attrapé tout seul en plein saut si on pousse vers lui
      me.lt -= dt;
      if (me.lt <= 0 && !me.vault) {
        me.lt = 0.1;
        me.ledge = me.ground ? findLedge(0.5, 2.35) : null;
        if (!me.ground && me.v.y < 4 && wish(lw) > 0.5) {
          const l = findLedge(0.35, 1.75);
          if (l) climb(l);
        }
      }
      if (me.vault) {
        const q = me.vault;
        q.t += dt;
        const u = Math.min(1, q.t / q.T),
          a = Math.min(1, u / 0.68),
          e = clamp((u - 0.5) / 0.5, 0, 1),
          sa = 1 - (1 - a) ** 2,
          se = e * e * (3 - 2 * e);
        me.p.set(q.from.x + (q.to.x - q.from.x) * se, q.from.y + (q.to.y - q.from.y) * sa, q.from.z + (q.to.z - q.from.z) * se);
        me.v.set(0, 0, 0);
        me.ground = false;
        if (u >= 1) {
          me.vault = null;
          me.ground = true;
          me.ledge = null;
          me.v.set(q.dx * 3.2, -1, q.dz * 3.2);
          me.land = 0.22;
          snd(300, 0.8, 0.12, 0.3);
        }
      } else {
        const fall = me.v.y;
        kc.computeColliderMovement(capsule, { x: me.v.x * dt, y: me.v.y * dt, z: me.v.z * dt });
        const m = kc.computedMovement();
        me.p.x += m.x;
        me.p.y += m.y;
        me.p.z += m.z;
        const was = me.ground;
        me.ground = kc.computedGrounded();
        if (me.ground && !was && fall < -5) {
          me.land = Math.min(1, -fall / 14);
          if (fall < -7) noise(10 - fall);
          if (fall < -16) hurt((-fall - 14) * 4, 'chute');
          if (fall < -9) buzz(Math.min(60, -fall * 3));
          snd(260, 0.7, 0.18, 0.4);
          puff(V3(me.p.x, me.p.y - HALF, me.p.z), 10, '#e8b070', 2.5, 0.09, 5);
        }
        if (!me.ground && me.v.y > 0 && m.y < me.v.y * dt * 0.3) me.v.y = 0;
      }
      const R = Math.hypot(me.p.x, me.p.z);
      if (R > LIMIT) {
        me.p.x *= LIMIT / R;
        me.p.z *= LIMIT / R;
        if (msg.t <= 0) say('Tempête : demi-tour');
      }
      const gy = ground(me.p.x, me.p.z) + HALF - 0.05;
      if (me.p.y < gy) me.p.y = gy;
      for (const r of bots)
        if (!r.dead) {
          const x = me.p.x - r.pos.x,
            z = me.p.z - r.pos.z,
            q = Math.hypot(x, z),
            R = r.human ? 0.75 : 1.25;
          if (q < R && q > 0.01 && Math.abs(me.p.y - 0.9 - r.pos.y) < 1.7) {
            me.p.x += (x / q) * (R - q);
            me.p.z += (z / q) * (R - q);
          }
        }
    }
    if (!G.car.on) body.setNextKinematicTranslation(me.p);
    if (!G.car.on && me.tr >= 1 && !me.digging) {
      const d = v => Math.hypot(me.p.x - v.root.position.x, me.p.z - v.root.position.z) - (v === mech ? 2.8 : v === buggy ? 1.4 : 0.5);
      G.car = me.hook || d(buggy) <= Math.min(d(moto), d(mech)) ? buggy : d(moto) <= d(mech) ? moto : mech;
    }
    if (moto.frozen && Math.abs(buggy.speed) > 2 && buggy.root.position.distanceTo(moto.root.position) < 4.5) moto.wake();
    for (const v of cars) {
      if (!v.on) {
        if (v === mech && mech.recall) come(dt);
        else v.park(dt);
      }
      if (v !== buggy || !tow.held) v.assist(dt);
    }
    {
      const n = Math.ceil(clamp(dt, 0.001, 0.05) / 0.0175);
      phys.timestep = clamp(dt, 0.001, 0.05) / n;
      for (let i = 0; i < n; i++) {
        for (const v of cars) v.phys1(phys.timestep, capsule.handle);
        phys.step();
      }
    }
    for (const c of cars) {
      c.sync(dt);
      const p = c.root.position,
        R = Math.hypot(p.x, p.z);
      if (R > LIMIT) {
        const v = c.body.linvel(),
          o = (v.x * p.x + v.z * p.z) / R;
        if (o > 0) c.body.setLinvel({ x: v.x - (p.x / R) * o * 1.2, y: v.y, z: v.z - (p.z / R) * o * 1.2 }, true);
        if (c.on && msg.t <= 0) say('Tempête : demi-tour');
      }
      if (p.y < ground(p.x, p.z) - 1.5 && !tow.held) c.flip();
    }
    for (const c of cars)
      if (c.landed > 0.12) {
        const h = c.landed,
          p = c.root.position;
        for (const z of [-1.1, 1.1]) puff(c.w(0, -0.75, z, V3()), (5 + h * 12) | 0, '#e8a860', 2 + h * 4, 0.1 + h * 0.1, 8, 1.2);
        if (c.on) {
          buzz((20 + h * 70) | 0);
          cs.dip = Math.max(cs.dip, h * 0.34);
          me.shake = Math.max(me.shake, h * 0.5);
          snd(240, 0.7, 0.18, 0.3 + h * 0.6);
        }
      }
    for (const c of cars) {
      const v = Math.abs(c.speed);
      if (v > 0.6 && c.air) {
        c.td = (c.td || 0) + v * dt;
        const L = v > 7 ? 1.7 : 0.8;
        if (c.td > L) {
          c.td = 0;
          const y = Math.atan2(-c.dir.x, -c.dir.z);
          for (const s of c === moto ? [0] : [-1.02, 1.02]) {
            c.w(s, -0.5, c === moto ? 0.74 : 1.32, T1);
            tracks.add(clock, T1.x, T1.z, y, c === moto ? 0.15 : 0.34, L + 0.12);
          }
          if (c.on) tracks.mark(clock, c.root.position.x, c.root.position.z);
        }
      }
      if (c.on && (me.nt -= dt) < 0) {
        me.nt = 0.3;
        noise(c === mech ? 12 : (c === moto ? 30 : 26) + Math.abs(c.gas) * 14 + v * 0.4);
      }
    }
    mechTick(dt);
    // Oreilles, piste et perte de vue
    for (const o of bots)
      if (!o.dead) {
        o.chk = (o.chk ?? Math.random()) - dt;
        if (o.chk > 0) continue;
        o.chk = 0.45;
        if (o.state === 'ronde') {
          if (o.human && !o.civil && !o.heard && !me.calm && !cfg.foes && G.gensJ.hostile(o)) {
            const f = tracks.follow(clock, o.pos.x, o.pos.z);
            if (f) o.heard = { x: f.x, z: f.z, t: 10 };
          }
          if (o.human && !o.civil && !o.sac && !cfg.foes)
            for (const s of sacs)
              if (!s.buried && !s.holder && !s.dig) {
                const d = Math.hypot(s.p.x - o.pos.x, s.p.z - o.pos.z);
                if (d < 1.9) {
                  s.holder = o;
                  o.sac = s;
                  s.g.visible = false;
                  listSacs();
                  if (Math.hypot(o.pos.x - me.p.x, o.pos.z - me.p.z) < 70) say('Un pillard a pris ton sac', 2.4);
                } else if (d < 14) o.heard = { x: s.p.x, z: s.p.z, t: 10 };
              }
        } else if (o.state === 'combat' && !o.cible) {
          if (sees(o)) {
            o.lost = 0;
            o.last = [me.p.x, me.p.z];
          } else if ((o.lost += 0.45) > 6) {
            o.state = 'ronde';
            o.lost = 0;
            o.shots = 0;
            o.t = 0;
            o.goal = o.home;
            if (o.last) o.heard = { x: o.last[0], z: o.last[1], t: 12 };
          }
        }
      }
    if (moto.on && moto.crash) {
      const v = moto.body.linvel();
      fall({ x: v.x, y: 0, z: v.z }, 10);
      say('Mauvaise réception', 1.6);
    }
    if (moto.on && moto.low) {
      const v = moto.body.linvel();
      fall({ x: v.x, y: 0, z: v.z }, 4);
    }
    // La moto éjecte son pilote au choc
    if (moto.on) {
      const v = moto.body.linvel(),
        q = me.pv;
      if (q && dt > 0.004 && G.stop <= 0) {
        const h = Math.hypot(v.x - q.x, v.z - q.z),
          y = v.y - q.y;
        if (h > 6.5 || y > 11) {
          let hard = false;
          for (let i = 0; i < 2; i++)
            phys.contactPairsWith(moto.body.collider(i), c => {
              if (c.shapeType() === 1 && !byCol.has(c.handle)) hard = true;
            });
          if (hard ? h > 6.5 : h > 15 || y > 17) fall(q, hard ? h : Math.max(h, y) * 0.7);
          else {
            me.shake = Math.max(me.shake, 0.4);
            snd(260, 0.7, 0.2, 0.6);
          }
        }
      }
      me.pv = moto.on ? { x: v.x, y: v.y, z: v.z } : null;
    } else me.pv = null;
    if (G.car.on) {
      G.car.w(G.car.seat.x, G.car.seat.y - EYE, G.car.seat.z, me.p);
      const v = G.car.body.linvel();
      me.v.set(v.x, v.y, v.z);
      const vs = Math.abs(G.car.speed),
        slip = Math.min(
          1,
          Math.abs(G.car.steer) * vs * 0.14 +
            (G.car === moto ? moto.slide : 0) +
            (inp.pedal || inp.brake ? 0.6 : 0) +
            (inp.gas && vs < 5 ? 0.8 : 0.25 * Math.abs(inp.gas)),
        );
      if (G.car.air > 0 && vs > 0.8)
        for (const s of G.car === moto ? [0] : [-1, 1])
          if (Math.random() < dt * (8 + vs * 2.4) * (0.3 + slip)) sand(G.car.w(s * G.car.jet[0], G.car.jet[1], G.car.jet[2], T1), slip);
    }
    for (const c of cars)
      for (const r of bots)
        if (!r.dead) {
          T1.copy(r.pos).sub(c.root.position);
          T1.y = 0;
          const d = T1.length(),
            rr = c.ram;
          if (d < rr && d > 0.01 && Math.abs(r.pos.y - c.root.position.y) < 3) {
            T1.divideScalar(d);
            const v = c.body.linvel(),
              hit = v.x * T1.x + v.z * T1.z;
            if (hit > 5 && !(r.ram > clock)) {
              r.ram = clock + 0.5;
              const at = r.center.clone();
              hurtBot(r, hit * (c === moto ? 3.5 : 7), T1.clone(), hit * 0.9, at);
              me.shake = Math.max(me.shake, 0.45);
              snd(380, 0.8, 0.3, 0.9);
              if (c === moto && c.on && hit > (r.human ? 23 : 9)) {
                fall({ x: v.x, y: v.y, z: v.z }, hit * 0.6);
                break;
              }
              const k = r.human ? 0.93 : c === moto ? 0.5 : 0.75;
              c.body.setLinvel({ x: v.x * k, y: v.y, z: v.z * k }, true);
              if (c === moto) me.pv = null;
            }
            r.pos.x += T1.x * (rr - d);
            r.pos.z += T1.z * (rr - d);
          }
        }
    if (G.eng) {
      const t = G.ac.currentTime,
        v = Math.abs(G.car.speed);
      G.eg.gain.setTargetAtTime(G.car.on ? 0.07 + Math.abs(G.car.gas) * 0.06 : 0, t, 0.12);
      const mt = G.car === moto,
        rp = moto.rpm;
      G.eng.frequency.setTargetAtTime(mt ? 42 + rp * 150 : 38 + v * 5.5 + Math.abs(G.car.gas) * 16, t, mt ? 0.035 : 0.09);
      G.eng.o2.frequency.setTargetAtTime(mt ? 21 + rp * 75 : 27 + v * 2.7, t, mt ? 0.035 : 0.1);
      G.ef.frequency.setTargetAtTime(mt ? 260 + rp * 700 + Math.max(0, G.car.gas) * 700 : 260 + v * 30 + Math.abs(G.car.gas) * 380, t, 0.06);
    }
    // Vie
    if (me.dead) {
      me.dead -= dt;
      if (me.dead <= 0) {
        spawn();
        for (const r of bots) if (r.state !== 'ronde') r.state = 'ronde';
        say(G.corpsJ.renait(), 3);
      }
    } else {
      me.safe -= dt;
      if (live && !me.dead) {
        const w0 = me.water;
        me.water = Math.max(0, me.water - dt * 0.19 * G.atelierJ.soif() * (G.car.on ? 0.8 : 1 + me.run * 0.8 + Math.min(0.6, me.kg / 90)));
        if (w0 > 25 && me.water <= 25) say('Gourde presque vide', 2.4);
        if (w0 > 0 && !me.water) say('Plus d’eau : rentre à la ville', 3);
        if (me.water <= 0) me.cap = Math.max(30, me.cap - dt * 1.1);
        else if (me.cold <= 0) me.cap = Math.min(100, me.cap + dt * 10);
        if (Math.hypot(me.p.x - world.cityPos.x, me.p.z - world.cityPos.z) < 15 && (me.water < 98 || buggy.jerry < 3)) {
          const f = buggy.jerry < 3 && buggy.root.position.distanceTo(world.cityPos) < 24;
          if (me.water < 98 || f) {
            const soif = me.water < 85 || f;
            me.water = 100;
            if (f) buggy.jerry = 3;
            if (soif) {
              say(f ? 'Gourde et jerrican pleins' : 'Gourde pleine', 2);
              snd(900, 3, 0.6, 0.3, 'bandpass', 500);
            }
          }
        }
      }
      mech.can = holds('PINCE') && !!mechGrab();
      me.noise *= Math.exp(-dt * 1.7);
      tracks.update(clock);
      moto.kg = me.kg;
    }
    G.corpsJ.vivre(dt);
    G.natureJ.maj(dt);
    G.atelierJ.maj(dt);
    G.gensJ.maj(dt);
    G.villeJ.maj();
    G.mobilierJ.maj();
    G.vieJ.maj(dt);
    G.iaJ.maj();
    G.policeJ.maj(dt);
    G.missionsJ.maj(dt);
    G.soinsJ.maj(dt);
    // Arme et poings
    me.cool -= dt;
    me.idle += dt;
    if (!G.veins && clock > 0.05) G.veins = new Veins(scene, env.floor, world.cityPos);
    if (G.veins) {
      G.veins.update(dt, me.p);
      tab.ores = G.veins.marks;
    }
    tab.update(dt);
    cam.getWorldDirection(fwd);
    {
      me.near = false;
      if (live && !me.dead && !G.car.on && !me.aim && !tab.open) {
        if (target(cam.position, fwd, 2.7, 0.35)) me.near = true;
        else {
          const w = castMe(cam.position, fwd, 2.1);
          me.near = !!w && byCol.has(w.collider.handle);
        }
      }
      me.use =
        live && !me.dead && !tab.open && me.tr >= 1 && !me.out
          ? mech.on
            ? cabLook()
            : fuelLook() ||
              G.car.look(
                cam.position,
                fwd,
                G.car.on,
                { n: me.bag, kg: me.kg, water: me.water, metal: G.car === mech && (me.items.some(o => metal(o)) || mech.items.some(o => metal(o))) },
                me.hook,
              ) ||
              lookAround()
          : null;
      if (me.vite || me.geste || me.ko) me.use = null;
      else if (me.port) me.use = { id: 'poser', s: 'Poser le corps' };
      else if (me.down && !(['res', 'gourd', 'fouille', 'sac'].includes(me.use?.id) && G.corpsJ.bras())) me.use = null;
      me.use2 =
        !me.down &&
        me.use?.id === 'sac' &&
        env.floor(me.use.sac.p.x, me.use.sac.p.y + 0.4, me.use.sac.p.z) < ground(me.use.sac.p.x, me.use.sac.p.z) + 0.1
          ? { id: 'bury', sac: me.use.sac, s: 'Enterrer le sac' }
          : null;
      me.gt = (me.gt || 0) - dt;
      if (inp.use && me.use?.id === 'res' && me.gt < 0) grab();
      if (me.hook) {
        me.near = false;
        if (!me.use && !me.dead) {
          const w = castMe(cam.position, fwd, 3.6);
          if (w && !w.collider.parent()) {
            const p = T2.copy(fwd).multiplyScalar(w.timeOfImpact).add(cam.position).clone(),
              sand = w.collider.shapeType() !== 1,
              far = p.distanceTo(buggy.root.position);
            if (!sand || far > 5) me.use = { id: 'anchor', s: sand ? "Planter l'ancre" : 'Accrocher', p };
          }
        }
        const h = buggy.hookPoint(T1),
          d = Math.hypot(me.p.x - h.x, me.p.z - h.z);
        if (d > CABLE - 1) {
          const k = (CABLE - 1) / d;
          me.p.x = h.x + (me.p.x - h.x) * k;
          me.p.z = h.z + (me.p.z - h.z) * k;
          if (msg.t <= 0) say('Câble au bout : 30 m', 1.2);
        }
      }
      {
        const u =
            inp.use2 && me.use2 ? me.use2 : inp.use && (me.use?.id === 'dig' || me.use?.id === 'unbury' || me.use?.id === 'drill') ? me.use : null,
          keep =
            !u &&
            me.digging &&
            me.job &&
            (me.dk === 'bury' ? inp.use2 : inp.use) &&
            (me.dk === 'dig' ? G.car.sunk > 0 && me.p.distanceTo(G.car.root.position) < 3.8 : me.p.distanceTo(me.job.sac.p) < 3.4),
          job = me.dead ? null : u || (keep ? me.job : null);
        me.digging = !!job;
        me.job = job;
        me.dk = job?.id;
      }
      if (me.digging) {
        const a = me.dig,
          s = me.job.sac;
        if (me.dk === 'bury') me.use2 = me.job;
        else me.use = me.job;
        const vif = G.a('PELLE') ? 1.6 : 1;
        me.dig += dt * 1.25 * vif;
        if (me.dk === 'drill') fore(s, dt);
        else if (Math.floor(a) !== Math.floor(me.dig)) {
          noise(24);
          snd(900, 0.8, 0.22, 0.4, 'bandpass', 300);
          puff(T2.copy(fwd).multiplyScalar(1.5).add(cam.position).clone(), 12, '#e8a860', 3.2, 0.12, 9, 1.6);
        }
        if (me.dk === 'dig') {
          G.car.sunk = Math.max(0, G.car.sunk - dt * 0.26 * vif);
          me.prog = 1 - G.car.sunk;
          if (G.car.sunk <= 0.02) {
            G.car.sunk = 0;
            inp.use = false;
            say('Dégagé', 1.6);
            ton(500, 800, 0.12, 0.12);
          }
        } else if (me.dk !== 'drill') {
          s.dig += (dt / 2.8) * vif;
          me.prog = s.dig;
          s.g.position.y = s.p.y - (me.dk === 'bury' ? s.dig : 1 - s.dig) * 0.62;
          s.a.visible = true;
          s.m.visible = s.dig > 0.4 || s.buried;
          if (s.dig >= 1) {
            s.dig = 0;
            s.buried = me.dk === 'bury';
            s.a.visible = !s.buried;
            s.m.visible = s.buried;
            s.g.position.y = s.p.y;
            inp.use = inp.use2 = false;
            me.digging = false;
            me.job = null;
            listSacs();
            say(s.buried ? 'Cache enterrée, notée sur la tablette' : 'Cache déterrée', 2.4);
            ton(500, 800, 0.12, 0.12);
          }
        }
      } else {
        if (me.dig)
          for (const s of sacs)
            if (s.dig) {
              s.dig = 0;
              s.a.visible = !s.buried;
              s.m.visible = s.buried;
              s.g.position.y = s.p.y;
            }
        me.dig = 0;
      }
    }
    if (inp.fire && live && !me.vault) {
      if (me.near) {
        if (me.pt <= 0) punch();
      } else if (me.pt <= 0) (mains() ? punch : shoot)();
    }
    if (me.idle > 2 && me.ammo < G.arme.mag * 0.6 && !me.rel && G.armesJ.reste()) reload();
    me.rec *= Math.exp(-dt * 11);
    const kk = me.kick * (1 - Math.exp(-dt * 26));
    me.pitch = Math.min(1.45, me.pitch + kk);
    me.kick -= kk;
    {
      const q = me.kx * (1 - Math.exp(-dt * 26));
      if (G.car.on) me.hy += q;
      else me.yaw += q;
      me.kx -= q;
      me.heat *= Math.exp(-dt * (inp.fire ? 0.8 : 4));
      if (me.idle > 0.13) {
        const c = me.climb * (1 - Math.exp(-dt * 6));
        me.pitch -= c;
        me.climb -= c;
      }
    }
    if (me.rel > 0) {
      me.rel -= dt * (me.relK || 1);
      if (me.rel <= 0) {
        me.rel = 0;
        if (me.enraye) me.enraye = false;
        else G.armesJ.remplit();
        ton(420, 520, 0.06, 0.14);
      }
    }
    me.ads += ((me.aim && !me.rel && me.pt <= 0 ? 1 : 0) - me.ads) * (1 - Math.exp(-dt * 14));
    me.punch += dt;
    me.pt -= dt;
    if (me.pt > 0 && me.punch > 0.1 && !me.hitOn) strike();
    const hs = G.car.on ? 0 : Math.hypot(me.v.x, me.v.z);
    if (me.ground && hs > 0.6) {
      const b = me.bob;
      me.bob += dt * (3.2 + hs * 0.72);
      if (Math.floor(b / Math.PI) !== Math.floor(me.bob / Math.PI)) {
        snd(420, 0.6, 0.09, (0.07 + hs * 0.012) * (1 - me.cr * 0.7), 'bandpass', 200);
        me.step *= -1;
        const ox = Math.cos(me.yaw) * 0.13 * me.step,
          oz = -Math.sin(me.yaw) * 0.13 * me.step,
          mv = Math.atan2(-me.v.x, -me.v.z);
        if (me.p.y - HALF < ground(me.p.x, me.p.z) + 0.15) {
          tracks.add(clock, me.p.x + ox, me.p.z + oz, mv, 0.14, 0.31);
          tracks.mark(clock, me.p.x, me.p.z);
        }
        noise(me.crouch || me.down ? 2.5 : me.run > 0.5 ? 19 + me.kg * 0.22 : 8 + me.kg * 0.08);
      }
    }
    // Caméra et mains
    me.land *= Math.exp(-dt * 9);
    me.shake *= Math.exp(-dt * 8);
    const ba = clamp(hs / 9, 0, 1) * (1 - me.ads * 0.85),
      bx = Math.cos(me.bob) * ba,
      bY = Math.abs(Math.sin(me.bob)) * ba,
      dp = me.dead ? clamp(((me.deadT || 2.6) - me.dead) * 3, 0, 1) : 0;
    cam.position.set(
      me.p.x + bx * 0.03 * cy,
      me.p.y + EYE - me.cr * 0.56 - me.land * 0.3 + bY * 0.07 * (1 - me.sol * 0.5) - Math.max(dp * 1.25, me.sol * 1.2),
      me.p.z - bx * 0.03 * sy,
    );
    cam.rotation.set(
      me.pitch - (me.vault ? Math.sin(Math.min(1, me.vault.t / me.vault.T) * Math.PI) * 0.34 : 0) + rnd(-1, 1) * me.shake * 0.02,
      me.yaw + rnd(-1, 1) * me.shake * 0.02,
      -ix * 0.015 + dp * 0.6 + me.sol * 0.1 + Math.sin(me.bob) * me.sol * 0.05 + rnd(-1, 1) * me.shake * 0.015,
    );
    if (G.car.on) {
      {
        const d = G.car.dir,
          hy = Math.atan2(-d.x, -d.z),
          L = Math.hypot(d.x, d.z) || 1,
          p = G.car.root.position,
          g0 = ground(p.x, p.z),
          pt = Math.atan2(ground(p.x + (d.x / L) * 11, p.z + (d.z / L) * 11) - g0, 11) - clamp((p.y - g0 - 1.2) * 0.05, 0, 0.2),
          rt = Math.asin(clamp(T1.set(1, 0, 0).applyQuaternion(G.car.root.quaternion).y, -1, 1)),
          fl = G.car.up.y > 0.2 ? 1 : 0;
        cs.p +=
          (clamp(pt * 0.6 + (G.car === moto ? moto.wh * 0.45 : 0), -0.3, 0.3) * (G.car === mech ? 0 : fl) + (G.car === mech ? mech.nod : 0) - cs.p) *
          (1 - Math.exp(-dt * 3.2));
        cs.r += (clamp(rt * G.car.rollK, -G.car.rollMax, G.car.rollMax) * fl - cs.r) * (1 - Math.exp(-dt * 4));
        let dy = hy - cs.y;
        dy = Math.atan2(Math.sin(dy), Math.cos(dy));
        cs.y += dy * (G.car === mech ? 1 : 1 - Math.exp(-dt * 14));
        camQ.setFromEuler(hE.set(cs.p, cs.y, cs.r));
        G.car.cabin(camQ);
      }
      headQ.setFromEuler(hE.set(me.pitch - cs.dip * 0.5, me.hy, 0));
      G.car.w(G.car.seat.x, G.car.seat.y, G.car.seat.z, cam.position);
      {
        const y = cam.position.y;
        cs.h = clamp(cs.h + (y - cs.h) * (1 - Math.exp(-dt * 10)), y - 0.16, y + 0.16);
        cs.dip *= Math.exp(-dt * 6.5);
        cam.position.y = cs.h - cs.dip * 0.55;
      }
      cam.quaternion.copy(camQ).multiply(headQ);
      if (me.shake > 0.02) cam.position.y += rnd(-1, 1) * me.shake * 0.04;
      cam.getWorldDirection(fwd);
      me.yaw = Math.atan2(-fwd.x, -fwd.z);
      G.car.screen();
    }
    if (me.tr < 1) {
      me.tr = Math.min(1, me.tr + dt / 0.55);
      const s = me.tr * me.tr * (3 - 2 * me.tr);
      T1.copy(cam.position);
      cam.position.lerpVectors(camFrom, T1, s);
      hQ2.copy(cam.quaternion);
      cam.quaternion.copy(quatFrom).slerp(hQ2, s);
    }
    const port = G.W < G.HH,
      fv = (port ? 78 : 66) + me.run * 7 + Math.max(0, me.dash) * 60 + (moto.on ? Math.min(12, Math.abs(moto.speed) * 0.45) : 0) - me.ads * 24;
    if (Math.abs(fv - cam.fov) > 0.05 || cam.userData.a !== cam.aspect) {
      cam.fov = fv;
      cam.userData.a = cam.aspect;
      cam.updateProjectionMatrix();
    }
    cam.updateMatrixWorld();
    const ax = port ? 0.115 : 0.2,
      pk = me.pt > 0 ? Math.sin(clamp(me.punch / 0.3, 0, 1) * Math.PI) : 0,
      rl = me.rel ? Math.sin(clamp(1 - me.rel / (me.enraye ? 0.9 : G.arme.rel), 0, 1) * Math.PI) : 0,
      butt = me.side === 2 ? pk : 0,
      L = (a, b) => a + (b - a) * me.ads,
      cp = G.arme.mel ? pk : 0;
    gun.scale.setScalar(L(0.8, 1));
    gun.position.set(
      L(ax, 0) + bx * 0.012 - butt * 0.1,
      L(-0.2, -0.115) - bY * 0.014 - rl * 0.16 - me.run * 0.05 - me.land * 0.05 + me.v.y * -0.003 * (me.ground ? 0 : 1),
      L(-0.52, -0.42) + me.rec * L(0.085, 0.04) - butt * 0.28,
    );
    gun.rotation.set(
      me.rec * (L(0.1, 0.012) + me.jy * 0.05) - rl * 0.7 + butt * 0.2,
      me.run * 0.45 + butt * 1.2 + me.jx * me.rec * 0.05,
      rl * 0.5 + me.run * 0.15 + bx * 0.02 + me.jx * me.rec * 0.09,
    );
    gun.position.y += me.rec * L(0.018, 0.002);
    if (cp) {
      gun.rotation.x -= cp * 1.25;
      gun.rotation.z += cp * (me.side ? 0.5 : -0.4);
      gun.position.z -= cp * 0.16;
      gun.position.x -= cp * 0.12;
    }
    mag.visible = !(me.rel > 0.35 && me.rel < 0.95);
    gun.visible = armed() && tab.k < 0.5 && (!G.car.on || me.aim || me.idle < 2);
    for (const c of cars) for (const h of c.hands) h.visible = c.on && !gun.visible && !tab.open;
    slate.visible = tab.k > 0.02;
    claw.visible = me.hook && !tab.open;
    spade.visible = !!me.digging && me.dk !== 'drill';
    drill.visible = me.digging && me.dk === 'drill';
    if (drill.visible) {
      drill.position.set((port ? 0.07 : 0.13) + rnd(-0.004, 0.004), -0.2 + rnd(-0.004, 0.004), -0.52);
      drill.rotation.set(0.3, port ? 0.12 : 0.2, 0);
      bit.rotation.z -= dt * 26;
    }
    if (spade.visible) {
      const t = me.dig % 1,
        a = t < 0.45 ? t / 0.45 : 1 - (t - 0.45) / 0.55;
      spade.position.set(port ? 0.06 : 0.14, -0.3 + (t < 0.45 ? 0 : Math.sin(((t - 0.45) / 0.55) * 3.14) * 0.14), -0.55 - a * 0.16);
      spade.rotation.set(-0.75 + (t < 0.45 ? 0 : Math.sin(((t - 0.45) / 0.55) * 3.14) * 0.9), 0.15, t > 0.6 ? (t - 0.6) * 1.6 : 0);
      heap.visible = t > 0.45 && t < 0.85;
    }
    cable.visible = !!buggy.win;
    if (buggy.win) {
      const h = buggy.hookPoint(V3());
      if (buggy.win.p) drawCable(h, buggy.win.p, buggy.win.L);
      else {
        cam.updateMatrixWorld();
        const e = V3(0.1, -0.14, -0.53).applyMatrix4(cam.matrixWorld);
        drawCable(h, e, h.distanceTo(e) + 0.6, true);
      }
    }
    grip.visible = !!me.vault && me.vault.t < me.vault.T * 0.82;
    if (grip.visible) {
      grip.position.set(me.vault.x, me.vault.y, me.vault.z);
      grip.rotation.y = Math.atan2(-me.vault.dx, -me.vault.dz);
    }
    const hook = me.side === 1;
    fist.visible = me.pt > 0 && me.side < 2;
    fist.scale.setScalar(0.72);
    fist.position.set(-0.26 + pk * (hook ? 0.3 : 0.22), -0.36 + pk * (hook ? 0.25 : 0.23), -0.28 - pk * 0.5);
    fist.rotation.set(0.35 - pk * 0.3, hook ? -1.1 * pk : -0.25 * pk, hook ? 0.9 : 0.2);
    if (me.cool < 0.06) fl.visible = false;
    U.flash.value *= Math.exp(-dt * 25);
    G.hitmark -= dt * 7;
    msg.t -= dt;
    if (slate.visible) {
      const z = 0.5,
        h = 2 * z * Math.tan((cam.fov * Math.PI) / 360),
        u = h / G.HH,
        t = tab.r,
        b = 9;
      slate.position.set((t.x + t.w / 2 - G.W / 2) * u, -(t.y + t.h / 2 - G.HH / 2) * u - (1 - tab.k) * h, -z);
      slB.scale.set((t.w + b * 2) * u, (t.h + b * 2) * u, 0.012);
      slB.position.z = -0.007;
      const hs = 46 * u;
      for (const [o, s] of [
        [slG, -1],
        [slH, 1],
      ]) {
        o.scale.set(hs, hs * 1.7, hs * 0.5);
        o.position.set(s * (t.w / 2 + b) * u, -t.h * 0.3 * u, -0.01);
      }
    }
    // Robots
    for (const r of bots) {
      if (cfg.foes === 1 && !r.dead && r.state !== 'ronde') {
        r.state = 'ronde';
        r.shots = 0;
        r.heard = null;
        r.t = 0;
        r.goal = r.home;
      }
      if (r.porte) continue;
      if (r.dead) {
        r.back -= dt;
        if (r.back < 0 && Math.hypot(r.home[0] - me.p.x, r.home[1] - me.p.z) > 40) r.spawn(...r.home);
        else if (r.human && r.root.visible) r.rot(dt);
      } else if (live) {
        const c = r.cible;
        if (c && !c.dead)
          r.update(
            dt,
            T1.copy(c.pos)
              .setY(c.pos.y + 0.9)
              .clone(),
            h => G.gensJ.ligne(h, c),
            botFire,
            blocked,
          );
        else r.update(dt, me.p, sees, botFire, blocked);
      } else r.pose(dt);
    }
    for (let i = 0; i < NB; i++) {
      const b = bolts[i];
      if (b.on > 0) {
        b.on -= dt;
        const vb = b.v.length(),
          d = vb * dt;
        T1.copy(b.v).divideScalar(vb);
        const w = cast(b.p, T1, d);
        T2.copy(me.p);
        T2.y = clamp(b.p.y, me.p.y - 0.5, me.p.y + 0.6 - me.cr * 0.62 - me.sol * 0.95);
        if (b.vs && (b.vs.dead || b.vs.center.distanceTo(b.p) < 0.65)) {
          if (!b.vs.dead) {
            b.on = 0;
            G.gensJ.touche(b.vs, b.dmg * 1.5, T1.clone());
          }
          b.vs = null;
        } else if (mech.on && mech.hitAt(b.p)) {
          b.on = 0;
          mechHit(b.p, b.dmg);
        } else if (T2.distanceTo(b.p) < 0.55) {
          b.on = 0;
          hurt(b.dmg);
        } else if (w) {
          b.on = 0;
          puff(b.p.clone(), 6, '#ff7a3a', 3, 0.06);
        }
        b.p.addScaledVector(b.v, dt);
        Q.setFromUnitVectors(Z, T1);
        S.set(0.07, 0.07, 1.1);
      } else S.set(0, 0, 0);
      blm.setMatrixAt(i, M.compose(b.p, Q, S));
    }
    blm.instanceMatrix.needsUpdate = true;
    // Pièces
    for (let i = 0; i < NL; i++) {
      const o = loot[i];
      if (o.n) {
        T1.copy(me.p).sub(o.p);
        const d = T1.length();
        if (!me.dead && d < (mech.on ? 6 : 3.2) && o.v.y <= 0.1) o.p.addScaledVector(T1, (dt * 9) / Math.max(0.4, d));
        else {
          o.v.y -= 14 * dt;
          o.p.addScaledVector(o.v, dt);
          const g = ground(o.p.x, o.p.z) + 0.2;
          if (o.p.y < g) {
            o.p.y = g;
            o.v.multiplyScalar(0.4);
            o.v.y = Math.abs(o.v.y) > 0.6 ? Math.abs(o.v.y) : 0;
          }
        }
        if (!me.dead && d < 1) {
          me.bag += Math.round(o.n);
          o.n = 0;
          ton(700, 1100, 0.08, 0.1);
        }
        Q.setFromEuler(new THREE.Euler(0.4, clock * 2 + i, 0));
        S.set(0.24, 0.1, 0.24);
      } else S.set(0, 0, 0);
      lm.setMatrixAt(i, M.compose(o.p, Q, S));
    }
    lm.instanceMatrix.needsUpdate = true;
    // Particules
    for (const f of F) {
      if (f.dust) {
        f.p.addScaledVector(f.v, dt);
        for (const a of ['x', 'z']) {
          const d = f.p[a] - me.p[a];
          if (d > 20) f.p[a] -= 40;
          else if (d < -20) f.p[a] += 40;
        }
        const g = ground(f.p.x, f.p.z);
        if (f.p.y < g || f.p.y > g + 9) f.p.y = g + rnd(0.1, 8);
        M.compose(f.p, ID, f.s);
      } else if (f.life > 0) {
        f.life -= dt;
        f.v.y -= f.g * dt;
        f.p.addScaledVector(f.v, dt);
        S.copy(f.s);
        if (!f.dir) S.multiplyScalar(Math.max(0, f.life / f.max));
        M.compose(f.p, f.dir || ID, S);
      } else M.makeScale(0, 0, 0);
      fx.setMatrixAt(f.i, M);
    }
    fx.instanceMatrix.needsUpdate = true;
    if (fx.instanceColor) fx.instanceColor.needsUpdate = true;
    for (let i = 0; i < D.length; i++) {
      const o = D[i];
      if (o && o.life !== undefined && (o.life -= dt) < 0) {
        phys.removeRigidBody(o.b);
        D[i] = null;
      }
      if (D[i]) {
        const p = o.b.translation(),
          q = o.b.rotation();
        S.copy(o.s);
        if (o.vrai) S.set(0, 0, 0);
        if (o.life < 1) S.multiplyScalar(o.life);
        M.compose(P.set(p.x, p.y, p.z), Q.set(q.x, q.y, q.z, q.w), S);
      } else M.makeScale(0, 0, 0);
      dyn.setMatrixAt(i, M);
    }
    dyn.instanceMatrix.needsUpdate = true;
    // Soleil calé sur une grille pour éviter que les ombres tremblent
    const sx = Math.round(me.p.x / 4) * 4,
      sz = Math.round((me.p.z - Math.cos(me.yaw) * 16) / 4) * 4;
    sun.target.position.set(sx, me.p.y, sz);
    sun.position.copy(SUN).multiplyScalar(95).add(sun.target.position);
    world.sky.position.copy(cam.position);
    U.mal.value += ((me.dead ? 1.6 : 1 - me.hp / 100) - U.mal.value) * (1 - Math.exp(-dt * 6));
    U.choc.value *= Math.exp(-dt * 5);
  }
  function draw() {
    hud();
    G.ht.needsUpdate = true;
    renderer.setRenderTarget(rt);
    renderer.render(scene, cam);
    renderer.setRenderTarget(null);
    quad.render(renderer);
  }
  let last = 0,
    slowT = 0;
  function frame(t) {
    const real = (t - last) / 1000;
    last = t;
    if (real > 0.5) return;
    G.fps += (1 / Math.max(real, 0.001) - G.fps) * 0.05;
    step1(clamp(real, 0.001, 0.05));
    draw();
    // Téléphone trop lent : pixels un peu plus gros
    if (live) {
      slowT = G.fps < 40 ? slowT + real : 0;
      if (slowT > 3 && G.auto < 1.6) {
        G.auto += 0.2;
        slowT = 0;
        resize();
      }
    }
  }
}
