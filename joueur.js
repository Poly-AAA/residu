// Joueur
import * as THREE from 'three/webgpu';
import RAPIER from 'rapier';
import { ground, SPAWN } from './world.js';
import { Robot } from './robots.js';
import { Buggy } from './buggy.js';
import { Moto } from './moto.js';
import { Mech } from './robot.js';
import { Tablet } from './tablette.js';
import { Human } from './humains.js';
import { Tracks } from './traces.js';
import { V3, partage } from './base.js';

export function joueur(G) {
  const { phys, scene, world, bloc, loot } = G;
  partage(G, {
    get body() {
      return body;
    },
    get capsule() {
      return capsule;
    },
    get kc() {
      return kc;
    },
    get HALF() {
      return HALF;
    },
    get EYE() {
      return EYE;
    },
    get me() {
      return me;
    },
    get MAG() {
      return MAG;
    },
    get inp() {
      return inp;
    },
    get spawn() {
      return spawn;
    },
    get bots() {
      return bots;
    },
    get buggy() {
      return buggy;
    },
    get moto() {
      return moto;
    },
    get mech() {
      return mech;
    },
    get cars() {
      return cars;
    },
    get car() {
      return car;
    },
    set car(v) {
      car = v;
    },
    get tab() {
      return tab;
    },
    get veins() {
      return veins;
    },
    set veins(v) {
      veins = v;
    },
    get armed() {
      return armed;
    },
    get tracks() {
      return tracks;
    },
    get env() {
      return env;
    },
    get humans() {
      return humans;
    },
    get msg() {
      return msg;
    },
    get say() {
      return say;
    },
  });
  const body = phys.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased()),
    capsule = phys.createCollider(RAPIER.ColliderDesc.capsule(0.5, 0.38), body);
  const kc = phys.createCharacterController(0.03);
  kc.enableAutostep(0.55, 0.2, false);
  kc.enableSnapToGround(0.45);
  kc.setMaxSlopeClimbAngle(1.05);
  kc.setMinSlopeSlideAngle(1.15);
  kc.setApplyImpulsesToDynamicBodies(true);
  kc.setCharacterMass(60);
  const HALF = 0.88,
    EYE = 0.74; // centre de la capsule au sol, puis à l'œil
  const me = {
    items: [],
    kg: 0,
    water: 100,
    cap: 100,
    scan: false,
    scan2: false,
    scanT: 0,
    ext: false,
    cold: 0,
    temp: 25,
    crouch: false,
    cr: 0,
    noise: 0,
    nt: 0,
    step: 1,
    p: V3(),
    v: V3(),
    yaw: 0,
    pitch: 0,
    hp: 100,
    safe: 0,
    ground: false,
    coy: 0,
    jbuf: 0,
    bob: 0,
    run: 0,
    ammo: 0,
    arme: 'PISTOLET',
    rangee: false,
    inf: false,
    rel: 0,
    cool: 0,
    ads: 0,
    aim: false,
    rec: 0,
    kick: 0,
    land: 0,
    punch: 9,
    side: 0,
    pt: 0,
    hitOn: false,
    bag: 0,
    dead: 0,
    shake: 0,
    kills: 0,
    sprint: false,
    hy: 0,
    imp: { visee: 0 },
    near: false,
    heat: 0,
    climb: 0,
    tr: 1,
    hook: false,
    vault: null,
    ledge: null,
    lt: 0,
    tapT: -9,
    dash: 0,
    dashCd: 0,
    dashX: 0,
    dashZ: 0,
    dig: 0,
    out: 0,
    kx: 0,
    jx: 0,
    jy: 0,
    use: null,
    idle: 0,
    turn: 0,
  };
  const MAG = 28, // chargeur de l'arme d'origine
    inp = { x: 0, y: 0, fire: false, keys: {}, dx: 0, dy: 0 };
  function spawn() {
    me.calm = true;
    me.water = 100;
    me.cap = 100;
    me.cold = 0;
    me.crouch = false;
    me.p.set(SPAWN.x, ground(SPAWN.x, SPAWN.z) + HALF + 0.1, SPAWN.z);
    me.v.set(0, 0, 0);
    me.yaw = 0;
    me.pitch = 0.03;
    me.hp = 100;

    me.rel = 0;
    me.dead = 0;
    body.setTranslation(me.p, true);
    body.setNextKinematicTranslation(me.p);
  }
  spawn();
  const bots = [
    [-14, 4],
    [16, -4],
    [-30, -34],
    [36, -56],
    [2, -88],
    [20, -132],
  ].map(([x, z]) => new Robot(scene, x, z));
  const buggy = new Buggy(scene, RAPIER, phys, 3.2, 38, -0.5),
    moto = new Moto(scene, RAPIER, phys, -0.9, 40.2, -0.35),
    mech = new Mech(scene, RAPIER, phys, -15, 34, -0.35, c => c.handle !== capsule.handle && c.parent()?.handle !== mech.body.handle),
    cars = [buggy, moto, mech];
  mech.foot = (x, y, z) => {
    const g = ground(x, z),
      w = phys.castRay(
        new RAPIER.Ray({ x, y, z }, { x: 0, y: -1, z: 0 }),
        5,
        true,
        undefined,
        undefined,
        undefined,
        undefined,
        c => c.shapeType() === 1 && !c.parent(),
      );
    return w && w.timeOfImpact > 0.01 ? Math.max(g, y - w.timeOfImpact) : g;
  };
  let car = buggy; // car : véhicule conduit, sinon le plus proche
  const tab = new Tablet(buggy, moto, bots, loot, world.cityPos, me);
  tab.mechT = { n: 'ROBOT', p: () => mech.root.position };
  tab.onScan = () => {
    if (veins && tab.doScan()) {
      G.ton(300, 1500, 1.2, 0.1, 'sine');
      G.snd(900, 3, 1.2, 0.12, 'bandpass', 2600);
      G.noise(28);
    }
  };
  let veins = null;
  tab.onFound = () => {
    const n = veins.scan(me.p);
    G.ton(n ? 700 : 260, n ? 1400 : 200, 0.16, 0.1);
  };
  tab.onThrow = n => {
    if (car.on) {
      say('Descends pour jeter', 1.6);
      return;
    }
    const i = me.items.findIndex(o => o.n === n);
    if (i < 0) return;
    const [o] = me.items.splice(i, 1);
    G.weigh();
    bloc(V3(me.p.x - Math.sin(me.yaw) * 0.8, me.p.y, me.p.z - Math.cos(me.yaw) * 0.8), V3(-Math.sin(me.yaw) * 2.5, 1.5, -Math.cos(me.yaw) * 2.5), o);
    G.snd(300, 0.8, 0.12, 0.3);
  };
  G.poings = () =>
    !G.car.on &&
    !me.dead &&
    !me.down &&
    !tab.open &&
    !me.geste &&
    !me.vite &&
    !me.port &&
    !me.scan2 &&
    !me.digging &&
    !me.hook &&
    (me.rangee || (!me.inf && !G.armesJ.possede())) &&
    G.corpsJ.bras() > 0;
  const seated = () => car.on,
    armed = () =>
      !tab.open &&
      !me.dead &&
      !me.down &&
      !me.geste &&
      !me.port &&
      !me.vite &&
      G.corpsJ.bras() > 0 &&
      !me.scan2 &&
      !me.rangee &&
      !me.digging &&
      !me.vault &&
      !me.hook &&
      me.tr >= 1 &&
      (me.inf || G.car.on || G.armesJ.possede()) &&
      !me.out &&
      (!car.on || (car !== mech && Math.abs(car.speed) < 1.5 && !inp.gas && !inp.pedal));
  const hray = new RAPIER.Ray({ x: 0, y: 0, z: 0 }, { x: 0, y: -1, z: 0 }),
    hard = c => c.shapeType() !== 6 && c.handle !== capsule.handle,
    hmat = new THREE.MeshLambertNodeMaterial();
  hmat.emissive = new THREE.Color('#3b2616');
  const tracks = new Tracks(scene);
  const env = {
    mat: hmat,
    floor: (x, y, z) => {
      hray.origin = { x, y, z };
      hray.dir = { x: 0, y: -1, z: 0 };
      const g = ground(x, z),
        w = phys.castRay(hray, 6, true, undefined, undefined, undefined, undefined, c => hard(c) && !c.parent());
      return w && w.timeOfImpact > 0.01 ? Math.max(g, y - w.timeOfImpact) : g;
    },
    hit: (x, y, z, dx, dz, l) => {
      hray.origin = { x, y, z };
      hray.dir = { x: dx, y: 0, z: dz };
      return !!phys.castRay(hray, l, true, undefined, undefined, undefined, undefined, hard);
    },
  };
  const humans = [
    [19, -7, 1],
    [13, -8, 1],
    [39, -58, 3],
    [33, -60, 3],
    [-34, -12, -1],
    [5, -91, 4],
  ].map(([x, z, l], i) => {
    const h = new Human(scene, i, env);
    h.leader = bots[l] || null;
    h.spawn(x, z);
    return h;
  });
  bots.push(...humans);
  for (const o of bots)
    o.onStep = (x, z, y, w, l) => {
      if (Math.hypot(x - me.p.x, z - me.p.z) < 90) tracks.add(G.clock, x, z, y, w, l);
    };
  // Un allié alerté prévient ceux d'à côté
  for (const r of bots)
    r.onAlert = q => {
      for (const o of bots)
        if (o !== q && !o.dead && !o.civil && !q.civil && !q.cible && o.state === 'ronde' && o.pos.distanceTo(q.pos) < 18) {
          o.state = 'alerte';
          o.t = 0.3 + Math.random() * 0.7;
        }
    };
  const msg = { t: 0, s: '' },
    say = (s, t = 2.4) => {
      msg.s = s;
      msg.t = t;
    };
}
