// Bruit : tout ce qui s'entend passe par ici
import { rnd, cfg, partage } from './base.js';

export function bruit(G) {
  const { me, bots } = G;
  partage(G, {
    get noise() {
      return noise;
    },
  });
  function noise(R, x = me.p.x, z = me.p.z) {
    me.noise = Math.max(me.noise, R);
    for (const o of bots)
      if (!o.dead && !o.civil && o.state === 'ronde') {
        const d = Math.hypot(o.pos.x - x, o.pos.z - z);
        if (d < R && !me.calm && !cfg.foes) o.heard = { x: x + rnd(-1, 1) * d * 0.15, z: z + rnd(-1, 1) * d * 0.15, t: 14 };
      }
  }
}
