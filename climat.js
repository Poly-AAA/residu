// Jour, nuit, soleil qui tourne, température.
import * as THREE from 'three/webgpu';
import { SUN, NIGHT, DUSK } from './world.js';
const clamp = (x, a, b) => Math.min(b, Math.max(a, x)),
  sst = (a, b, x) => {
    x = clamp((x - a) / (b - a), 0, 1);
    return x * x * (3 - 2 * x);
  },
  A = new THREE.Color(),
  B = new THREE.Color();
export const DAYLEN = 1080,
  SPLIT = 0.66; // 18 min : 12 de jour, 6 de nuit
export class Climate {
  constructor(sun, hemi) {
    Object.assign(this, { sun, hemi, t: 0.26 * SPLIT, night: 0, power: 1, temp: 35, wave: 0, waveIn: 0, jour: 0 });
    this.update(0);
  }
  get hour() {
    const u = this.t;
    return u < SPLIT ? 6 + (u / SPLIT) * 13 : (19 + ((u - SPLIT) / (1 - SPLIT)) * 11) % 24;
  }
  // Après minuit on est déjà le lendemain
  get jourVrai() {
    return (this.jour + (this.hour < 6 ? 1 : 0)) % 7;
  }
  get clock() {
    const h = this.hour;
    return String(h | 0).padStart(2, '0') + 'H' + String(((((h % 1) * 60) / 10) * 10) | 0).padStart(2, '0');
  }
  update(dt) {
    this.t += dt / DAYLEN;
    if (this.t >= 1) {
      this.t %= 1;
      this.jour = (this.jour + 1) % 7;
    }
    const day = this.t < SPLIT,
      u = day ? this.t / SPLIT : (this.t - SPLIT) / (1 - SPLIT),
      n = (this.night = day ? 1 - sst(0, 0.07, u) * (1 - sst(0.93, 1, u)) : 1),
      e = Math.sin(u * Math.PI);
    const az = 2.571 - (u - 0.26) * 2,
      y = day ? 0.07 + e * 0.31 : 0.3;
    SUN.set(-Math.sin(az), 0, Math.cos(az))
      .multiplyScalar(Math.sqrt(1 - y * y))
      .setY(y);
    this.power = (1 - n) * clamp(e * 1.5, 0, 1);
    NIGHT.value = n;
    DUSK.value = (1 - n) * (1 - sst(0.05, 0.3, e));
    this.sun.color.copy(A.set('#ffc27a')).lerp(B.set('#ff8a4a'), DUSK.value).lerp(B.set('#8f95a8'), n);
    this.sun.intensity = 5 * (1 - n) + 0.8 * n;
    this.hemi.intensity = 1.9 * (1 - n) + 0.5 * n;
    this.hemi.color.set('#f0a060').lerp(B.set('#6f7488'), n);
    this.hemi.groundColor.set('#8a4a22').lerp(B.set('#2a2228'), n);
    if (this.waveIn > 0 && (this.waveIn -= dt) <= 0) this.wave = 150;
    this.wave = Math.max(0, this.wave - dt);
    this.air = n * -5 + (1 - n) * (17 + e * 27) + (this.wave > 0 ? 11 : 0);
  }
}
