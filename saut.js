// Un seul bouton : saut, grimper devant un rebord, dash en deux coups
import * as THREE from 'three/webgpu';
import RAPIER from 'rapier';
import { V3, partage } from './base.js';

export function saut(G) {
  const { phys, scene, byCol, puff, gm, gs, gb, capsule, HALF, me, inp, tab, snd, ray, cast } = G;
  partage(G, {
    get wish() {
      return wish;
    },
    get lw() {
      return lw;
    },
    get findLedge() {
      return findLedge;
    },
    get climb() {
      return climb;
    },
    get leap() {
      return leap;
    },
    get grip() {
      return grip;
    },
  });
  const wish = o => {
    const K = inp.keys,
      x = inp.x + (K.KeyD || K.ArrowRight ? 1 : 0) - (K.KeyA || K.ArrowLeft ? 1 : 0),
      z = inp.y + (K.KeyS || K.ArrowDown ? 1 : 0) - (K.KeyW || K.ArrowUp ? 1 : 0),
      l = Math.hypot(x, z),
      s = Math.sin(me.yaw),
      c = Math.cos(me.yaw);
    if (l < 0.25) {
      o.set(-s, 0, -c);
      return 0;
    }
    o.set((x * c + z * s) / l, 0, (-x * s + z * c) / l);
    return l;
  };
  const lw = V3(),
    body0 = new RAPIER.Capsule(0.46, 0.34),
    noRot = { x: 0, y: 0, z: 0, w: 1 },
    solid = c => c.shapeType() === 1 && (!c.parent() || byCol.has(c.handle));
  function findLedge(lo, hi) {
    if (G.car.on || me.down || me.geste || me.port || !G.corpsJ.bras() || me.dead || me.vault || me.hook || me.digging || tab.open) return null;
    wish(lw);
    const feet = me.p.y - HALF;
    let d = 9;
    for (const h of [0.3, 0.75, 1.2, 1.7, 2.1]) {
      const w = cast({ x: me.p.x, y: feet + h, z: me.p.z }, lw, 1.25);
      if (w && solid(w.collider)) d = Math.min(d, w.timeOfImpact);
    }
    if (d > 1.25) return null;
    for (const e of [0.4, 0.75]) {
      const x = me.p.x + lw.x * (d + e),
        z = me.p.z + lw.z * (d + e);
      ray.origin = { x, y: feet + hi + 0.3, z };
      ray.dir = { x: 0, y: -1, z: 0 };
      const w = phys.castRayAndGetNormal(ray, hi + 0.3, true, undefined, undefined, capsule);
      if (!w || w.timeOfImpact < 0.02 || w.normal.y < 0.72) continue;
      const top = feet + hi + 0.3 - w.timeOfImpact,
        h = top - feet;
      if (h < lo || h > hi) continue;
      const to = V3(x, top + HALF + 0.04, z),
        free = c => c.handle !== capsule.handle;
      if (phys.intersectionWithShape({ x, y: to.y + 0.06, z }, noRot, body0, undefined, undefined, undefined, undefined, free)) continue;
      const up = cast({ x: me.p.x, y: me.p.y + 0.8, z: me.p.z }, { x: 0, y: 1, z: 0 }, h);
      if (up) continue;
      return { to, h, x: me.p.x + lw.x * d, y: top, z: me.p.z + lw.z * d, dx: lw.x, dz: lw.z };
    }
    return null;
  }
  function climb(l) {
    me.vault = { ...l, t: 0, T: 0.26 + l.h * 0.2, from: me.p.clone() };
    me.aim = false;
    me.jbuf = 0;
    me.dash = 0;
    snd(520, 0.8, 0.16, 0.4);
  }
  function leap() {
    if (me.dead || me.down || me.geste || me.vite || me.vault || !G.live) return;
    const twice = G.clock - me.tapT < 0.32;
    me.tapT = G.clock;
    const l = findLedge(0.5, 2.35);
    if (l) {
      me.tapT = -9;
      climb(l);
      return;
    }
    if (twice && me.dashCd <= 0 && !me.hook && G.corpsJ.court()) {
      wish(lw);
      me.dashX = lw.x;
      me.dashZ = lw.z;
      me.dash = 0.17;
      me.dashCd = 0.9;
      me.tapT = -9;
      me.jbuf = 0;
      me.v.y = Math.min(me.v.y, 1.2);
      me.shake = Math.max(me.shake, 0.14);
      snd(1500, 0.7, 0.2, 0.4, 'bandpass', 500);
      puff(V3(me.p.x, me.p.y - HALF + 0.1, me.p.z), 12, '#e8a860', 3, 0.1, 8);
      return;
    }
    me.jbuf = 0.14;
  }
  const grip = new THREE.Group();
  scene.add(grip);
  grip.visible = false;
  for (const s of [-1, 1]) {
    gb(grip, gs, 0.13, 0.1, 0.16, s * 0.24, 0.04, 0.04);
    gb(grip, gm, 0.12, 0.04, 0.06, s * 0.24, 0.06, -0.06);
    gb(grip, gm, 0.11, 0.5, 0.11, s * 0.25, -0.22, 0.17, -0.35);
  }
}
