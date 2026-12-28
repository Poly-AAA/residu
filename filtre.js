// Filtre final
import * as THREE from 'three/webgpu';
import { Fn, vec2, vec3, vec4, float, uv, texture, floor, fract, step, hash, mix, time } from 'three/tsl';
import { fogK } from './world.js';
import { cfg, U, partage } from './base.js';

export function filtre(G) {
  const { renderer, cam, setupHud } = G;
  partage(G, {
    get rt() {
      return rt;
    },
    get hudTex() {
      return hudTex;
    },
    get quad() {
      return quad;
    },
    get auto() {
      return auto;
    },
    set auto(v) {
      auto = v;
    },
    get resize() {
      return resize;
    },
    get apply() {
      return apply;
    },
  });
  const rt = new THREE.RenderTarget(4, 4, {
      minFilter: THREE.NearestFilter,
      magFilter: THREE.NearestFilter,
      depthBuffer: true,
      type: THREE.HalfFloatType,
    }),
    rtTex = texture(rt.texture),
    hudTex = texture(G.ht);
  const post = new THREE.MeshBasicNodeMaterial({ fog: false, depthTest: false, depthWrite: false });
  post.fragmentNode = Fn(() => {
    const u = uv(),
      px = floor(u.mul(U.size)),
      t12 = floor(time.mul(14)),
      bad = U.mal.mul(0.8).add(U.choc).mul(U.glitch.mul(1.6)).add(U.glitch.mul(0.12)).toVar();
    // Bandes décalées
    const band = floor(u.y.mul(46)),
      n = hash(band.add(t12.mul(61))),
      n2 = hash(floor(u.y.mul(9)).add(floor(time.mul(5)).mul(17)));
    const off = step(float(1).sub(bad.mul(0.22)), n)
      .mul(hash(band.add(t12.mul(7)).add(300)).sub(0.5))
      .mul(bad.mul(0.22).add(0.02))
      .add(
        step(float(1).sub(bad.mul(0.12)), n2)
          .mul(hash(px.y.add(t12.mul(13))).sub(0.5))
          .mul(bad.mul(0.07).add(0.012)),
      );
    const v = vec2(u.x.add(off).clamp(0.001, 0.999), u.y).toVar(),
      ab = U.mal.mul(0.006).add(U.choc.mul(0.012)).mul(U.glitch.mul(2));
    const mid = rtTex.sample(v),
      col = vec3(rtTex.sample(v.add(vec2(ab, 0))).r, mid.g, rtTex.sample(v.sub(vec2(ab, 0))).b).toVar();
    col.assign(
      col
        .mul(1.05)
        .add(vec3(0.05, 0.025, 0.008).mul(U.flash))
        .max(0),
    );
    col.assign(col.div(col.mul(0.28).add(0.86)));
    col.g.assign(col.g.min(col.r.mul(0.72).add(0.02)));
    col.assign(col.clamp(0, 1).pow(1 / 2.2));
    // Parasites carrés
    const cell = floor(u.mul(U.size).div(5)),
      sq = step(float(1).sub(bad.mul(0.012)), hash(cell.x.add(cell.y.mul(431)).add(floor(time.mul(7)).mul(97))));
    col.assign(mix(col, vec3(0.72, 0.55, 0.38), sq.mul(0.7)));
    // Coins assombris puis trame de Bayer 4x4
    const q = u.sub(0.5);
    col.mulAssign(float(1).sub(q.dot(q).mul(0.6)));
    const b2 = a => {
        const f = floor(a);
        return fract(f.x.mul(0.5).add(f.y.mul(f.y).mul(0.75)));
      },
      by = b2(px.mul(0.5)).mul(0.25).add(b2(px)).sub(0.47),
      lv = mix(float(40), float(7), U.trame);
    col.assign(floor(col.mul(lv).add(by).add(0.5)).div(lv));
    // Lignes, un pixel sur deux en bas
    col.mulAssign(float(1).sub(step(0.5, fract(u.y.mul(U.size.y))).mul(U.lignes)));
    const h = hudTex.sample(vec2(v.x, u.y.oneMinus())),
      on = step(0.42, h.a);
    col.assign(mix(col, h.rgb.div(h.a.max(0.01)).mul(float(1).sub(step(0.5, fract(u.y.mul(U.size.y))).mul(U.lignes.mul(0.55)))), on.mul(0.92)));
    return vec4(col.clamp(0, 1), 1);
  })();
  const quad = new THREE.QuadMesh(post);
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace; // le filtre sort déjà en sRGB
  let auto = 1;
  function resize() {
    G.W = innerWidth;
    G.HH = innerHeight;
    const p = cfg.pix * auto,
      w = Math.max(80, Math.round(G.W / p)),
      h = Math.max(80, Math.round(G.HH / p));
    renderer.setPixelRatio(Math.min(2.5, devicePixelRatio || 1));
    renderer.setSize(G.W, G.HH, false);
    rt.setSize(w, h);
    U.size.value.set(w, h);
    cam.aspect = G.W / G.HH;
    setupHud();
  }
  function apply() {
    U.lignes.value = cfg.lignes / 100;
    U.trame.value = cfg.trame / 100;
    U.glitch.value = cfg.glitch / 100;
    fogK.value = cfg.brume / 10000;
  }
  addEventListener('resize', resize);
  apply();
  resize();
}
