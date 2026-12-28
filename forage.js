// Gisements : cachés dans le sable, trouvés au scanner, vidés à la foreuse.
import * as THREE from 'three/webgpu';
import { ground, boxGeo, SPAWN } from './world.js';
import { OBJETS } from './objets.js';
// Secondes de forage par bloc
export const ORES = { FER: { t: 3.2 }, CUIVRE: { t: 3.4 }, CRISTAL: { t: 5 }, EAU: { t: 2.6 } };
const PLAN = ['FER', 'EAU', 'CUIVRE', 'FER', 'CRISTAL', 'FER', 'CUIVRE', 'EAU', 'FER', 'CUIVRE', 'CRISTAL', 'FER', 'EAU', 'CUIVRE', 'FER', 'CRISTAL'];
export class Veins {
  constructor(scene, floor, city) {
    this.list = [];
    let s = 7;
    const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
    const mats = {};
    for (const k in ORES) mats[k] = new THREE.MeshLambertNodeMaterial({ color: OBJETS[k].couleur });
    const dark = new THREE.MeshLambertNodeMaterial({ color: '#4a2412' });
    PLAN.forEach((n, i) => {
      // Les deux premiers sont proches du départ, les autres de plus en plus loin
      for (let k = 0; k < 300; k++) {
        const a = r() * 6.283,
          d = i < 2 ? 34 + r() * 22 : 50 + r() * 190,
          x = (i < 2 ? SPAWN.x : 0) + Math.cos(a) * d,
          z = (i < 2 ? SPAWN.z : 0) + Math.sin(a) * d,
          y = ground(x, z);
        if (Math.hypot(x, z) > 265 || Math.hypot(x - city.x, z - city.z) < 30 || Math.hypot(x - SPAWN.x, z - SPAWN.z) < 28) continue;
        if (
          Math.max(
            ...[
              [1.6, 0],
              [-1.6, 0],
              [0, 1.6],
              [0, -1.6],
            ].map(([p, q]) => Math.abs(ground(x + p, z + q) - y)),
          ) > 0.8
        )
          continue;
        if (
          [
            [0, 0],
            [2, 0],
            [-2, 0],
            [0, 2],
            [0, -2],
          ].some(([p, q]) => floor(x + p, ground(x + p, z + q) + 5, z + q) > ground(x + p, z + q) + 0.05)
        )
          continue;
        if (this.list.some(v => Math.hypot(v.p.x - x, v.p.z - z) < 32)) continue;
        const g = new THREE.Group();
        g.position.set(x, y, z);
        scene.add(g);
        const rocks = [];
        for (let j = 0; j < 6; j++) {
          const m = new THREE.Mesh(boxGeo, j % 3 === 2 ? dark : mats[n]),
            b = j * 1.05 + r(),
            l = j ? 0.35 + r() * 0.5 : 0,
            h = 0.16 + r() * (n === 'CRISTAL' ? 0.55 : 0.26);
          m.scale.set(0.2 + r() * 0.3, h, 0.2 + r() * 0.3);
          m.position.set(Math.cos(b) * l, ground(x + Math.cos(b) * l, z + Math.sin(b) * l) - y + h * 0.25, Math.sin(b) * l);
          m.rotation.set(r() * 0.5 - 0.25, r() * 3, r() * 0.5 - 0.25);
          m.castShadow = true;
          g.add(m);
          rocks.push(m);
        }
        const max = 4 + ((r() * 5) | 0),
          q = r() * 6.283,
          off = 5 + r() * 9;
        this.list.push({
          n,
          p: new THREE.Vector3(x, y, z),
          g,
          rocks,
          left: max,
          max,
          prog: 0,
          known: 0,
          back: 0,
          zone: { x: x + Math.cos(q) * off, z: z + Math.sin(q) * off },
        });
        return;
      }
    });
    for (const v of this.list) v.mark = { n: v.n, v, p: () => (v.known > 1 ? v.p : v.zone), ok: () => v.left > 0 };
  }
  show(v) {
    v.rocks.forEach((m, i) => {
      m.visible = i < Math.ceil((v.left / v.max) * v.rocks.length);
    });
  }
  // Une onde : loin, une zone ; près, le point exact
  scan(P, near = 55, far = 150) {
    let n = 0;
    for (const v of this.list) {
      if (v.left <= 0) continue;
      const d = Math.hypot(v.p.x - P.x, v.p.z - P.z);
      if (d < near) {
        if (v.known < 2) n++;
        v.known = 2;
      } else if (d < far && !v.known) {
        v.known = 1;
        n++;
      }
    }
    return n;
  }
  update(dt, P) {
    for (const v of this.list) {
      v.g.visible = Math.hypot(v.p.x - P.x, v.p.z - P.z) < 110;
      if (v.left <= 0) {
        if ((v.back -= dt) < 0 && Math.hypot(v.p.x - P.x, v.p.z - P.z) > 60) {
          v.left = v.max;
          v.known = 0;
          this.show(v);
        }
      } else if (v.known < 2 && Math.hypot(v.p.x - P.x, v.p.z - P.z) < 9) v.known = 2;
    }
  }
  get marks() {
    return this.list.filter(v => v.known && v.left > 0).map(v => v.mark);
  }
}
