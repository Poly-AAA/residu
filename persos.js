// Les habitants : corps PSX, gestes partagés, et des variantes (taille, peau, tissu, saleté)
import * as THREE from 'three/webgpu';
import { fusion, matiere } from './formes.js';

const oct = s => Uint8Array.from(atob(s), c => c.charCodeAt(0)),
  lire = (s, T) => new T(oct(s).buffer);
let D = null;
const geo = {},
  images = {},
  gestes = {};

export async function chargePersos() {
  D = await (await fetch('persos.json')).json();
  for (const [k, c] of Object.entries(D.corps)) {
    const g = new THREE.BufferGeometry(),
      p = lire(c.pos, Int16Array),
      f = new Float32Array(p.length);
    for (let i = 0; i < p.length; i++) f[i] = p[i] / 10000;
    // Trois octets par normale passent mal sur certains téléphones : on repasse en décimal
    const n8 = lire(c.nor, Int8Array),
      n = Float32Array.from(n8, x => x / 127),
      u = Float32Array.from(lire(c.uv, Uint16Array), x => x / 65535);
    g.setAttribute('position', new THREE.BufferAttribute(f, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(n, 3));
    g.setAttribute('uv', new THREE.BufferAttribute(u, 2));
    g.setAttribute('skinIndex', new THREE.BufferAttribute(Uint16Array.from(lire(c.j, Uint8Array)), 4));
    g.setAttribute(
      'skinWeight',
      new THREE.BufferAttribute(
        Float32Array.from(lire(c.w, Uint8Array), x => x / 255),
        4,
      ),
    );
    g.setIndex(new THREE.BufferAttribute(lire(c.i, Uint16Array), 1));
    geo[k] = g;
    const b = await createImageBitmap(new Blob([oct(c.tex)], { type: 'image/png' })),
      cv = document.createElement('canvas');
    cv.width = cv.height = 256;
    const x = cv.getContext('2d', { willReadFrequently: true });
    x.drawImage(b, 0, 0);
    images[k] = x.getImageData(0, 0, 256, 256);
  }
  const NB = D.noms.length;
  for (const [nom, a] of Object.entries(D.gestes)) {
    const r = lire(a.r, Int16Array),
      h = lire(a.h, Int16Array),
      t = Float32Array.from({ length: a.n }, (_, i) => (i / (a.n - 1)) * a.T),
      L = [];
    for (let b = 0; b < NB; b++) {
      const v = new Float32Array(a.n * 4);
      for (let i = 0; i < v.length; i++) v[i] = r[b * a.n * 4 + i] / 32767;
      L.push(new THREE.QuaternionKeyframeTrack(D.noms[b].replace(/\./g, '_') + '.quaternion', t, v));
    }
    L.push(
      new THREE.VectorKeyframeTrack(
        'DEF-hips.position',
        t,
        Float32Array.from(h, x => x / 10000),
      ),
    );
    gestes[nom] = new THREE.AnimationClip(nom, a.T, L);
  }
}

// ---------- Variantes ----------
const peau1 = (r, g, b, x, y) => {
  // Mains en bas à gauche, tête à droite : ailleurs c'est du tissu
  const zone =
    x > 158 || (y > 198 && x > 92) || (y > 88 && y < 122 && x < 40) || (y < 62 && x > 84 && x < 126) || (y > 28 && y < 58 && (x < 18 || x > 168));
  if (!zone || r < 70 || r < g || g < b * 0.92) return false;
  const s = (r - b) / r,
    h = (g - b) / Math.max(1, r - b);
  return s > 0.12 && s < 0.66 && h > 0.05 && h < 0.72;
};
const rgb = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
function habille(k, { haut, bas, peau = 1, sale = 0.4, graine = 1 }) {
  const src = images[k].data,
    o = new ImageData(256, 256),
    d = o.data;
  let s = graine * 7919 + 13;
  const al = () => (s = (s * 16807) % 2147483647) / 2147483647;
  // Taches : une grille grossière, lissée une fois
  const T = new Float32Array(33 * 33);
  for (let i = 0; i < T.length; i++) T[i] = al();
  const tache = (x, y) => {
    const X = x / 8,
      Y = y / 8,
      i = X | 0,
      j = Y | 0,
      u = X - i,
      v = Y - j;
    return (T[j * 33 + i] * (1 - u) + T[j * 33 + i + 1] * u) * (1 - v) + (T[(j + 1) * 33 + i] * (1 - u) + T[(j + 1) * 33 + i + 1] * u) * v;
  };
  // Couleur moyenne du haut et du bas, pour reteindre en gardant les plis
  const moy = [
    [0, 0],
    [0, 0],
  ];
  for (let y = 8; y < 205; y++)
    for (let x = 20; x < 158; x++) {
      const i = (y * 256 + x) * 4,
        l = src[i] * 0.3 + src[i + 1] * 0.59 + src[i + 2] * 0.11;
      if (l < 6 || peau1(src[i], src[i + 1], src[i + 2], x, y)) continue;
      const m = moy[y < 134 ? 0 : 1];
      m[0] += l;
      m[1]++;
    }
  const cH = haut && rgb(haut),
    cB = bas && rgb(bas),
    // Teinte du haut d'origine : une casquette de la même couleur suit
    ref = [0, 0, 0];
  for (let y = 40; y < 120; y += 3) for (let x = 60; x < 130; x += 3) for (let c = 0; c < 3; c++) ref[c] += src[(y * 256 + x) * 4 + c];
  const rs = Math.max(...ref) || 1,
    vif = 1 - Math.min(...ref) / rs;
  for (let y = 0; y < 256; y++)
    for (let x = 0; x < 256; x++) {
      const i = (y * 256 + x) * 4;
      let r = src[i],
        g = src[i + 1],
        b = src[i + 2];
      d[i + 3] = 255;
      if (r + g + b < 8) continue;
      const pe = peau1(r, g, b, x, y),
        l = r * 0.3 + g * 0.59 + b * 0.11;
      if (pe) {
        r *= 0.25 + 0.75 * peau;
        g *= 0.16 + 0.84 * peau;
        b *= 0.12 + 0.88 * peau;
      } else {
        const M = Math.max(r, g, b),
          meme = vif > 0.45 && M > 40 && Math.abs(r / M - ref[0] / rs) + Math.abs(g / M - ref[1] / rs) + Math.abs(b / M - ref[2] / rs) < 0.42,
          c = x < 186 && y < 134 ? cH : x < 160 && y < 212 ? cB : meme && x > 150 ? cH : null;
        if (c) {
          const m = moy[c === cH ? 0 : 1],
            q = Math.min(2.1, l / (m[0] / Math.max(1, m[1])));
          // On garde un peu de l'original : sangles et boutons restent lisibles
          r = r * 0.12 + c[0] * q * 0.88;
          g = g * 0.12 + c[1] * q * 0.88;
          b = b * 0.12 + c[2] * q * 0.88;
        }
      }
      // Poussière ocre et taches sombres, surtout en bas
      const bas1 = x < 160 ? Math.min(1, y / 230) : 0.35,
        t = tache(x, y),
        t2 = tache((x * 3 + 70) % 256, (y * 3 + 31) % 256),
        po = Math.min(0.75, Math.max(0, t - 0.62 + bas1 * 0.22 + sale * 0.24) * sale * (pe ? 0.7 : 1.9)),
        ta = Math.max(0, t2 - 0.7) * sale * (pe ? 0.8 : 1.7);
      r += (150 - r) * po;
      g += (108 - g) * po;
      b += (66 - b) * po;
      const k1 = Math.max(0.35, 1 - ta);
      d[i] = r * k1;
      d[i + 1] = g * k1;
      d[i + 2] = b * k1;
    }
  const cv = document.createElement('canvas');
  cv.width = cv.height = 256;
  cv.getContext('2d').putImageData(o, 0, 0);
  const t = new THREE.CanvasTexture(cv);
  t.flipY = false;
  t.magFilter = t.minFilter = THREE.NearestFilter;
  t.generateMipmaps = false;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// ---------- Un corps ----------
const FUSIL = [
  [0, 0, -0.12, 0.05, 0.09, 0.42, 0, 0, 0, '#33261f'],
  [0, 0.01, -0.45, 0.03, 0.03, 0.34, 0, 0, 0, '#7d6a58'],
  [0, -0.11, -0.14, 0.04, 0.16, 0.07, 9, 0, 0, '#7d6a58'],
  [0, -0.02, 0.2, 0.045, 0.1, 0.24, 0, 0, 0, '#5a4530'],
  [0, 0.07, -0.12, 0.04, 0.04, 0.13, 0, 0, 0, '#6b5338'],
  [0, -0.09, 0.03, 0.04, 0.11, 0.05, -17, 0, 0, '#33261f'],
];
export class Corps {
  constructor(scene, v) {
    const c = D.corps[v.modele];
    this.v = v;
    this.t = 0;
    this.haut = 1.72 * c.e * (v.t || 1);
    this.root = new THREE.Group();
    this.os = c.os.map(([, x, y, z, a, b, e, w], i) => {
      const o = new THREE.Bone();
      o.name = D.noms[i].replace(/\./g, '_');
      o.position.set(x, y, z);
      o.quaternion.set(a, b, e, w);
      return o;
    });
    c.os.forEach(([p], i) => p >= 0 && this.os[p].add(this.os[i]));
    const base = this.os[c.os.findIndex(o => o[0] < 0)],
      ib = lire(c.ibm, Float32Array),
      sk = new THREE.Skeleton(
        this.os,
        this.os.map((_, i) => new THREE.Matrix4().fromArray(ib, i * 16)),
      ),
      m = new THREE.MeshLambertNodeMaterial({ map: habille(v.modele, v) });
    m.color.setScalar(1.5);
    this.mesh = new THREE.SkinnedMesh(geo[v.modele], m);
    this.mesh.add(base);
    this.mesh.bind(sk, new THREE.Matrix4());
    this.mesh.castShadow = this.mesh.receiveShadow = true;
    this.mesh.frustumCulled = false;
    this.root.add(this.mesh);
    const l = v.l || 1;
    this.ech = c.e * (v.t || 1);
    this.root.scale.set(this.ech * l, this.ech, this.ech * l);
    this.mix = new THREE.AnimationMixer(base);
    this.act = {};
    this.a = null;
    this.reste = 0;
    if (v.arme) {
      const f = () => {
        const o = new THREE.Mesh(fusion(FUSIL, 1.45), matiere);
        o.castShadow = true;
        return o;
      };
      this.main = f();
      this.main.rotation.set(Math.PI / 2, 0, 0);
      this.main.position.set(0, 0.12, 0.03);
      this.osDe('DEF-hand_R').add(this.main);
      this.dos = f();
      this.dos.position.set(0.02, 0.1, -0.19);
      this.dos.rotation.set(1.57, 0.55, 0, 'ZXY');
      this.osDe('DEF-spine_003').add(this.dos);
    }
    this.joue('Idle_Loop', 0);
    this.mix.update(Math.random() * 2);
  }
  osDe(n) {
    return this.os.find(o => o.name === n);
  }
  tient(o) {
    if (this.obj === o) return;
    if (this.obj) this.obj.parent?.remove(this.obj);
    this.obj = o;
    if (o) this.osDe('DEF-hand_R').add(o);
  }
  joue(n, fondu = 0.25, v = 1) {
    if (!gestes[n]) n = 'Idle_Loop';
    const a = (this.act[n] ||= this.mix.clipAction(gestes[n]));
    a.timeScale = v;
    if (this.a === a) return;
    a.reset();
    if (n === 'Death01') {
      a.setLoop(THREE.LoopOnce);
      a.clampWhenFinished = true;
    } else if (n !== 'Interact') a.time = Math.random() * gestes[n].duration;
    a.enabled = true;
    a.setEffectiveWeight(1);
    a.play();
    if (this.a && fondu) a.crossFadeFrom(this.a, fondu, false);
    else this.a?.stop();
    this.a = a;
    this.nom = n;
  }
  // d : distance au joueur. Loin, on saute des images
  maj(dt, d) {
    this.reste += dt;
    const pas = d < 22 ? 0 : d < 45 ? 0.05 : 0.12;
    if (this.reste < pas) return;
    this.mix.update(this.reste);
    this.reste = 0;
  }
}
