// Panneau
import * as THREE from 'three/webgpu';
import { ground } from './world.js';
import { $, cv, touch, DEF, cfg, U } from './base.js';

export function panneau(G) {
  const {
    renderer,
    backend,
    phys,
    cam,
    lampe,
    lueur,
    climat,
    NC,
    D,
    bolts,
    loot,
    me,
    inp,
    bots,
    buggy,
    moto,
    mech,
    tab,
    tracks,
    env,
    humans,
    say,
    audio,
    spread,
    shoot,
    punch,
    hurt,
    leave,
    tow,
    callTow,
    board,
    weigh,
    sacs,
    listSacs,
    dropSac,
    noise,
    shells,
    holds,
    sit,
    stand,
    order,
    canon,
    pince,
    mechHit,
    patch,
    autoWalk,
    panne,
    barils,
    feux,
    ami,
    ring,
    answer,
    handScan,
    vie,
    use,
    cs,
    tablet,
    findLedge,
    leap,
    wheel,
    act,
    quad,
    resize,
    apply,
    step1,
    draw,
    frame,
  } = G;
  // Mode test : 0 normaux, 1 passifs, 2 retirés
  function setFoes() {
    const e = $('foes');
    if (e) e.textContent = 'Ennemis : ' + ['normaux', 'passifs', 'aucun'][cfg.foes];
    for (const o of bots) {
      if (cfg.foes) {
        o.heard = null;
        o.shots = 0;
      }
      if (cfg.foes === 2 && !o.civil) {
        if (o.sac) {
          const s = o.sac;
          o.sac = null;
          s.holder = null;
          s.p.set(o.pos.x, env.floor(o.pos.x, o.pos.y + 0.8, o.pos.z), o.pos.z);
          s.g.position.copy(s.p);
          s.g.visible = true;
          listSacs();
        }
        o.off = true;
        o.dead = true;
        o.corpse = 0;
        o.back = 1e12;
        o.root.visible = false;
      } else if (o.off) {
        o.off = false;
        if (Math.hypot(o.home[0] - me.p.x, o.home[1] - me.p.z) > 20) o.spawn(...o.home);
        else o.back = 0;
      }
    }
    if (cfg.foes) for (const q of bolts) q.on = 0;
  }
  const R = $('regl'),
    defs = [
      ['pix', 'Pixels', 1, 6, 0.2],
      ['lignes', 'Lignes', 0, 90, 1],
      ['trame', 'Trame', 0, 100, 1],
      ['glitch', 'Glitches', 0, 100, 1],
      ['brume', 'Brouillard', 20, 220, 1],
      ['sens', 'Sensibilité', 30, 250, 5],
    ];
  R.innerHTML =
    defs
      .map(
        ([k, n, a, b, s]) =>
          `<label for="r-${k}">${n}<input id="r-${k}" type="range" min="${a}" max="${b}" step="${s}"><output id="o-${k}"></output></label>`,
      )
      .join('') +
    '<div><button id="mort"></button><button id="foes"></button><button id="fermer">Fermer</button><button id="defaut">Par défaut</button><button id="plein">Plein écran</button></div><div><button id="e-blesse">Test : blessure</button><button id="e-terre">Test : à terre</button><button id="e-membre">Test : membre perdu</button><button id="e-soin">Test : remis à neuf</button></div><p id="info"></p>';
  const show = () =>
    defs.forEach(([k]) => {
      $('r-' + k).value = cfg[k];
      $('o-' + k).textContent = cfg[k];
    });
  show();
  const save = () => {
    try {
      localStorage.setItem('sop-reglages', JSON.stringify(cfg));
    } catch {}
  };
  defs.forEach(([k]) =>
    $('r-' + k).addEventListener('input', e => {
      cfg[k] = +e.target.value;
      $('o-' + k).textContent = cfg[k];
      if (k === 'pix') resize();
      apply();
      save();
    }),
  );
  $('foes').onclick = () => {
    cfg.foes = ((cfg.foes | 0) + 1) % 3;
    setFoes();
    save();
  };
  setFoes();
  const setMort = () => {
    $('mort').textContent = 'Mort définitive : ' + (cfg.mort ? 'oui' : 'non');
  };
  setMort();
  $('mort').onclick = () => {
    cfg.mort = cfg.mort ? 0 : 1;
    setMort();
    save();
  };
  for (const k of ['blesse', 'terre', 'membre', 'soin'])
    $('e-' + k).onclick = () => {
      if (!G.live || me.dead) return;
      R.hidden = true;
      G.soinsJ.essai[k]();
    };
  $('fermer').onclick = () => {
    R.hidden = true;
  };
  $('defaut').onclick = () => {
    Object.assign(cfg, DEF);
    setMort();
    show();
    setFoes();
    resize();
    apply();
    save();
  };
  $('plein').onclick = () => {
    (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.())?.catch?.(() => {});
  };
  $('ouvre').onclick = () => {
    R.hidden = !R.hidden;
  };
  setInterval(() => {
    if (!R.hidden)
      $('info').textContent =
        `${backend}, ${Math.round(G.fps)} images par seconde, image ${U.size.value.x} × ${U.size.value.y}. ${partie.marche() ? (partie.age() < 0 ? 'Pas encore sauvegardé' : `Sauvegardé il y a ${partie.age()} s`) : 'Sauvegarde impossible sur ce navigateur'}`;
  }, 400);
  if (!touch)
    $('aide').textContent +=
      ' ZQSD pour bouger, souris pour tirer, clic droit pour viser, X pour se baisser, B pour lâcher le sac, espace pour sauter ou grimper (deux fois : dash), Maj pour courir, E pour utiliser, G pour monter ou descendre, C pour la tablette, U pour ton corps.';
  // Reprendre la partie, ou en commencer une neuve (deux appuis pour effacer)
  const { partie } = G,
    ancienne = partie.lis(),
    neuf = $('neuf');
  let sur = false;
  neuf.hidden = !ancienne;
  neuf.onclick = () => {
    if (!sur) {
      sur = true;
      neuf.textContent = 'Effacer ma partie ?';
      setTimeout(() => {
        sur = false;
        neuf.textContent = 'Nouvelle partie';
      }, 4000);
      return;
    }
    partie.efface();
    neuf.hidden = true;
    go.textContent = 'Descendre';
  };
  const go = $('go');
  go.textContent = ancienne ? 'Reprendre' : 'Descendre';
  go.disabled = false;
  go.onclick = e => {
    audio();
    G.live = true;
    $('intro').hidden = true;
    $('ouvre').hidden = false;
    if (partie.lis()) {
      try {
        partie.charge();
        say('Partie reprise', 2.4);
      } catch (err) {
        console.error(err);
        say('Sauvegarde illisible : nouvelle partie', 4);
      }
    } else say('Marche vers la ville', 4);
    if (!touch) cv.requestPointerLock?.()?.catch?.(() => {});
  };
  window.jeu = {
    partie,
    route: G.route,
    kill: G.kill,
    atelier: G.atelierJ,
    nature: G.natureJ,
    gens: G.gensJ,
    ville: G.villeJ,
    police: G.policeJ,
    missions: G.missionsJ,
    ville2: G.vieJ,
    ia: G.iaJ,
    mobilier: G.mobilierJ,
    msg: G.msg,
    armes: G.armesJ,
    corps: G.corpsJ,
    soins: G.soinsJ,
    me,
    inp,
    bots,
    step: step1,
    draw,
    punch,
    shoot,
    D,
    get veins() {
      return G.veins;
    },
    sacs,
    tracks,
    noise,
    weigh,
    dropSac,
    NC,
    cfg,
    resize,
    apply,
    backend,
    U,
    start: () => {
      G.live = true;
      $('intro').hidden = true;
      $('ouvre').hidden = false;
    },
    stop: () => renderer.setAnimationLoop(null),
    hurt,
    loot,
    phys,
    ground,
    get car() {
      return G.car;
    },
    leap,
    findLedge,
    mech,
    canon,
    pince,
    shells,
    sit,
    stand,
    order,
    holds,
    panne,
    climat,
    barils,
    feux,
    ami,
    handScan,
    answer,
    ring,
    get appel() {
      return G.appel;
    },
    set appel(v) {
      G.appel = v;
    },
    set sonne(v) {
      G.sonne = v;
    },
    get colis() {
      return G.colis;
    },
    vie,
    lampe,
    lueur,
    patch,
    autoWalk,
    mechHit,
    act,
    wheel,
    tow,
    humans,
    callTow,
    buggy,
    moto,
    tab,
    use,
    board,
    mount: v => {
      G.car = v;
      v.down = false;
      me.use = { id: 'in' };
      use();
      me.tr = 1;
    },
    tablet,
    spread,
    get btns() {
      return G.btns;
    },
    say,
    leave,
    renderer,
    quad,
    THREE,
    cam: () => cam.position.clone(),
    camo: () => cam,
    pit: () => cs.p,
  };
  if (!/manuel/.test(location.hash)) renderer.setAnimationLoop(frame);
}
