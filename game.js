// Démarrage : crée le monde, puis branche chaque partie du jeu dans l'ordre
import * as THREE from 'three/webgpu';
import RAPIER from 'rapier';
import { buildWorld } from './world.js';
import { Climate } from './climat.js';
import { cv, partage, $ } from './base.js';
import { physique } from './physique.js';
import { particules } from './particules.js';
import { mains } from './mains.js';
import { joueur } from './joueur.js';
import { son } from './son.js';
import { combat } from './combat.js';
import { corps } from './corps.js';
import { soins } from './soins.js';
import { vehicules } from './vehicules.js';
import { sac } from './sac.js';
import { bruit } from './bruit.js';
import { forer } from './forer.js';
import { chemin } from './chemin.js';
import { equipage } from './equipage.js';
import { bord } from './bord.js';
import { nature } from './nature.js';
import { armes } from './armes.js';
import { ville } from './ville.js';
import { police } from './police.js';
import { missions } from './missions.js';
import { gens } from './gens.js';
import { atelier } from './atelier.js';
import { appels } from './appels.js';
import { saut } from './saut.js';
import { commandes } from './commandes.js';
import { affichage } from './affichage.js';
import { filtre } from './filtre.js';
import { boucle } from './boucle.js';
import { panneau } from './panneau.js';
import { chargePersos } from './persos.js';
import { chargeMobilier, mobilier } from './mobilier.js';
import { vie } from './vie.js';
import { ia } from './ia.js';
import { sauvegarde } from './sauvegarde.js';

async function boot() {
  const G = {};
  partage(G, {
    get renderer() {
      return renderer;
    },
    get backend() {
      return backend;
    },
    get phys() {
      return phys;
    },
    get scene() {
      return scene;
    },
    get cam() {
      return cam;
    },
    get world() {
      return world;
    },
    get lampe() {
      return lampe;
    },
    get lueur() {
      return lueur;
    },
    get sun() {
      return sun;
    },
    get climat() {
      return climat;
    },
  });

  const renderer = new THREE.WebGPURenderer({
    canvas: cv,
    antialias: false,
    powerPreference: 'high-performance',
    forceWebGL: /webgl/.test(location.hash),
  });
  await Promise.all([renderer.init(), RAPIER.init(), document.fonts.load('20px VT323').catch(() => {}), chargePersos(), chargeMobilier()]);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.BasicShadowMap;
  renderer.toneMapping = THREE.NoToneMapping;
  const backend = renderer.backend.isWebGPUBackend ? 'WebGPU' : 'WebGL 2';

  const phys = new RAPIER.World({ x: 0, y: -18, z: 0 }),
    scene = new THREE.Scene(),
    cam = new THREE.PerspectiveCamera(74, 1, 0.04, 1400);
  cam.rotation.order = 'YXZ';
  scene.add(cam);
  const world = buildWorld(scene, RAPIER, phys);
  const hemi = new THREE.HemisphereLight('#f0a060', '#8a4a22', 1.9);
  scene.add(hemi);
  const lampe = new THREE.SpotLight('#ffdca8', 0, 60, 0.5, 0.7, 1),
    lueur = new THREE.PointLight('#ff9a4a', 0, 9, 1.2);
  cam.add(lampe, lampe.target);
  lampe.position.set(0.1, 0.1, 0);
  lampe.target.position.set(0, -0.12, -4);
  scene.add(lueur);
  const sun = new THREE.DirectionalLight('#ffc27a', 5);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.bias = -0.002;
  sun.shadow.normalBias = 0.12;
  Object.assign(sun.shadow.camera, { left: -46, right: 46, top: 46, bottom: -46, near: 1, far: 190 });
  scene.add(sun, sun.target);
  const climat = new Climate(sun, hemi);

  for (const partie of [
    physique,
    particules,
    mains,
    joueur,
    son,
    combat,
    corps,
    vehicules,
    sac,
    bruit,
    forer,
    chemin,
    equipage,
    bord,
    appels,
    nature,
    armes,
    atelier,
    ville,
    mobilier,
    gens,
    vie,
    police,
    missions,
    ia,
    saut,
    soins,
    commandes,
    affichage,
    filtre,
    boucle,
    sauvegarde,
    panneau,
  ])
    partie(G);
}
boot().catch(e => {
  console.error(e);
  $('go').textContent = 'Impossible de lancer la 3D';
  $('aide').textContent = 'Ce navigateur bloque la 3D ou le chargement du moteur. Ouvre la page dans Chrome à jour. Détail : ' + (e?.message || e);
});
