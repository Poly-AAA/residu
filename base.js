// Outils et réglages communs à tous les fichiers
import * as THREE from 'three/webgpu';
import { uniform } from 'three/tsl';

const $ = id => document.getElementById(id),
  cv = $('vue'),
  clamp = (x, a, b) => Math.min(b, Math.max(a, x)),
  rnd = (a, b) => a + Math.random() * (b - a);
const touch = matchMedia('(pointer:coarse)').matches || /[?&#]tactile/.test(location.href);
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);

// ---------- Réglages ----------
const DEF = { pix: 2.6, lignes: 30, trame: 65, glitch: 50, brume: 100, sens: 100, foes: 1, mort: 0 };
let cfg = { ...DEF };
try {
  cfg = { ...DEF, ...JSON.parse(localStorage.getItem('sop-reglages') || '{}') };
} catch {}
cfg.foes = 1; // phase de test : ennemis passifs à chaque lancement
const U = {
  size: uniform(new THREE.Vector2(1, 1)),
  lignes: uniform(0.4),
  trame: uniform(0.6),
  glitch: uniform(0.5),
  mal: uniform(0),
  choc: uniform(0),
  flash: uniform(0),
};

// Chaque fichier partage ici ce que les autres utilisent
const partage = (G, o) => Object.defineProperties(G, Object.getOwnPropertyDescriptors(o));
export { $, cv, clamp, rnd, touch, V3, DEF, cfg, U, partage };
