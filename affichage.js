// Affichage tête haute, dessiné dans le filtre
import * as THREE from 'three/webgpu';
import { PARTS, SHELLS } from './robot.js';
import { clamp, touch, partage } from './base.js';

export function affichage(G) {
  const { cam, me, MAG, bots, moto, mech, tab, armed, msg, fwd, T1, T2, spread, holds, wheel, vis } = G;
  partage(G, {
    get ht() {
      return ht;
    },
    set ht(v) {
      ht = v;
    },
    get setupHud() {
      return setupHud;
    },
    get fps() {
      return fps;
    },
    set fps(v) {
      fps = v;
    },
    get hud() {
      return hud;
    },
  });
  const hc = document.createElement('canvas'),
    hx = hc.getContext('2d');
  let ht = new THREE.CanvasTexture(hc);
  const AM = '#ffb43c';
  function setupHud() {
    hc.width = Math.round(G.W);
    hc.height = Math.round(G.HH);
    ht.dispose();
    ht = new THREE.CanvasTexture(hc);
    ht.minFilter = ht.magFilter = THREE.NearestFilter;
    ht.generateMipmaps = false;
    ht.colorSpace = THREE.NoColorSpace;
    G.hudTex.value = ht;
    const b = 26,
      land = G.W > G.HH;
    wheel.y = G.HH - 96;
    G.btns = [
      { id: 'copil', x: Math.round(G.W / 2), y: G.HH - 22, w: 150, h: 32 },
      { id: 'swap', x: G.W - 34, y: G.HH - b - 168, r: 20 },
      { id: 'scanb', x: G.W - 52, y: G.HH - b - 92, r: 33 },
      { id: 'r1', x: Math.round(G.W / 2) - 72, y: land ? 128 : 206, w: 136, h: 36 },
      { id: 'r2', x: Math.round(G.W / 2) + 72, y: land ? 128 : 206, w: 136, h: 36 },
      { id: 'canon', n: 'CANON', x: G.W - 52, y: G.HH - b - 92, r: 33 },
      { id: 'pince', n: 'PINCE', x: G.W - 128, y: G.HH - b - 52, r: 30 },
      { id: 'tir', n: 'TIR', x: G.W - 52, y: G.HH - b - 100, r: 29 },
      { id: 'visee', n: 'VISER', x: G.W - 116, y: G.HH - b - 66, r: 23 },
      { id: 'saut', n: 'SAUT', x: G.W - 50, y: G.HH - b - 32, r: 23 },
      { id: 'gaz', n: 'AVANCER', x: G.W - 56, y: G.HH - b - 84, r: 38 },
      { id: 'frein', n: 'FREINER', x: G.W - 146, y: G.HH - b - 38, r: 33 },
      { id: 'tir', car: 1, n: 'TIR', x: G.W - 46, y: G.HH - b - 166, r: 25 },
      { id: 'visee', car: 1, n: 'VISER', x: G.W - 108, y: G.HH - b - 142, r: 22 },
      { id: 'veh', x: G.W - 36, y: G.HH - b - 226, r: 24 },
      { id: 'pull', n: 'TREUIL', x: land ? 206 : 44, y: land ? G.HH - 60 : G.HH - 206, r: 32 },
      { id: 'range', x: G.W - 100, y: G.HH - b - 158, r: 21 },
      { id: 'tab', x: 32, y: 103, r: 19 },
      { id: 'corps', x: 72, y: 104, r: 17 },
      { id: 'vite', x: Math.round(G.W / 2), y: Math.round(G.HH / 2 + 70), w: 180, h: 48 },
      { id: 'g1', x: Math.round(G.W / 2) - (land ? 120 : 82), y: G.HH - (land ? 62 : 110), r: 46 },
      { id: 'g2', x: Math.round(G.W / 2) + (land ? 120 : 82), y: G.HH - (land ? 62 : 110), r: 46 },
      { id: 'g3', x: Math.round(G.W / 2), y: G.HH - (land ? 66 : 120), r: 52 },
      { id: 'gx', x: Math.round(G.W / 2), y: G.HH - (land ? 118 : 24), w: 110, h: 34 },
      { id: 's1', x: G.W - 78, y: G.HH - (land ? 206 : 300), w: 132, h: 44 },
      { id: 's2', x: G.W - 78, y: G.HH - (land ? 158 : 248), w: 132, h: 44 },
      { id: 's3', x: G.W - 78, y: G.HH - (land ? 110 : 196), w: 132, h: 44 },
      { id: 'sac', x: 52, y: 39, w: 86, h: 18 },
      { id: 'bas', n: 'BAS', x: G.W - 108, y: G.HH - b - 14, r: 20 },
      { id: 'use2', x: Math.round(G.W / 2), y: Math.round(G.HH / 2 + (land ? 108 : 132)), w: 190, h: 36 },
      { id: 'use', x: Math.round(G.W / 2), y: Math.round(G.HH / 2 + (land ? 62 : 84)), w: 190, h: 40 },
      { id: 'rech', x: 34, y: Math.round(G.HH / 2 - 26), w: 60, h: land ? 130 : 170 },
    ];
    const tw = Math.round(land ? Math.min(G.W - 150, 560) : Math.min(G.W - 28, 420)),
      th = Math.round(land ? G.HH - 74 : Math.min(tw + 160, G.HH - 264));
    tab.r = { x: Math.round((G.W - tw) / 2) + (land ? 44 : 0), y: land ? 62 : 126, w: tw, h: th };
  }
  function txt(s, x, y, a = 'left', z = 18, c = AM) {
    hx.font = z + 'px VT323, monospace';
    hx.textAlign = a;
    hx.fillStyle = c;
    hx.fillText(s, Math.round(x), Math.round(y));
  }
  let fps = 60;
  // Contacts et gisements marqués dans la vue après un scan
  function marks() {
    const mx = Math.round(G.W / 2),
      my = Math.round(G.HH / 2);
    for (const [L, col] of [
      [bots.filter(o => !o.dead).map(o => [o.name || 'FOUILLEUR', o.center]), '#ff8a5a'],
      [G.veins ? G.veins.list.filter(v => v.left > 0 && v.known > 1).map(v => [v.n, v.p]) : [], '#ffe2b4'],
    ])
      for (const [n, p] of L) {
        const d = p.distanceTo(cam.position);
        if (d > 130) continue;
        T2.copy(p).project(cam);
        if (T2.z > 1) continue;
        const x = mx + (T2.x * G.W) / 2,
          y = my - (T2.y * G.HH) / 2;
        if (x < 0 || x > G.W || y < 60 || y > G.HH) continue;
        hx.strokeStyle = col;
        hx.beginPath();
        hx.moveTo(x, y - 6);
        hx.lineTo(x + 6, y);
        hx.lineTo(x, y + 6);
        hx.lineTo(x - 6, y);
        hx.closePath();
        hx.stroke();
        txt(n + ' ' + Math.round(d) + 'M', x + 9, y + 5, 'left', 14, col);
      }
  }
  const wrap = (s, n) => {
    const o = [''];
    for (const w of s.split(' ')) {
      if ((o[o.length - 1] + ' ' + w).length > n) o.push(w);
      else o[o.length - 1] += (o[o.length - 1] ? ' ' : '') + w;
    }
    return o;
  };
  function hud() {
    hx.clearRect(0, 0, G.W, G.HH);
    if (!G.live) return;
    hx.strokeStyle = hx.fillStyle = AM;
    hx.lineWidth = 1;
    const mx = Math.round(G.W / 2),
      my = Math.round(G.HH / 2),
      land = G.W > G.HH;
    // Boussole
    const cy = 30,
      half = Math.min(150, G.W * 0.26);
    hx.lineWidth = 1;
    ['N', 'NO', 'O', 'SO', 'S', 'SE', 'E', 'NE'].forEach((n, i) => {
      let d = (i * Math.PI) / 4 - me.yaw;
      d = Math.atan2(Math.sin(d), Math.cos(d));
      const x = mx - d * 95;
      if (Math.abs(x - mx) < half) {
        txt(n, x, cy, 'center', 16);
        hx.fillRect(Math.round(x), cy + 4, 1, 5);
      }
    });
    hx.fillRect(mx - half, cy + 9, half * 2, 1);
    hx.beginPath();
    hx.moveTo(mx - 4, cy + 17);
    hx.lineTo(mx + 4, cy + 17);
    hx.lineTo(mx, cy + 11);
    hx.fill();
    if (tab.target) {
      const q = tab.target.p();
      let d = Math.atan2(-(q.x - me.p.x), -(q.z - me.p.z)) - me.yaw;
      d = Math.atan2(Math.sin(d), Math.cos(d));
      const vx = clamp(mx - d * 95, mx - half, mx + half),
        out = Math.abs(d * 95) > half,
        k = Math.sign(-d);
      hx.fillStyle = '#fff';
      hx.beginPath();
      if (out) {
        hx.moveTo(vx + k * 12, cy + 9);
        hx.lineTo(vx + k * 3, cy + 3);
        hx.lineTo(vx + k * 3, cy + 15);
      } else {
        hx.moveTo(vx, cy + 7);
        hx.lineTo(vx - 6, cy - 2 + 18);
        hx.lineTo(vx + 6, cy + 16);
      }
      hx.fill();
      txt(tab.target.n + ' ' + Math.round(Math.hypot(q.x - me.p.x, q.z - me.p.z)) + 'M', Math.max(vx, 156), cy + 32, 'center', 16, '#fff');
    }
    {
      const b = G.btns.find(b => b.id === 'tab');
      if (vis(b)) {
        hx.strokeStyle = hx.fillStyle = AM;
        if (tab.open) hx.fillRect(b.x - 12, b.y - 15, 24, 30);
        hx.strokeRect(b.x - 11.5, b.y - 14.5, 23, 29);
        hx.fillStyle = tab.open ? '#1c0e07' : AM;
        hx.fillRect(b.x - 7, b.y - 3, 4, 4);
        hx.fillRect(b.x + 2, b.y - 9, 4, 4);
        hx.fillRect(b.x + 1, b.y + 5, 4, 4);
        if (!touch) txt('C', b.x + 18, b.y + 6, 'left', 16);
      }
    }
    if (G.soinsJ.dessine(hx, txt)) return;
    if (tab.k > 0.02) tab.draw(hx, G.W, G.HH, txt);
    // Jauges
    const gh = land ? 90 : 120,
      gy = my - gh / 2 - 20,
      bar = (x, v, n, al, val, col = AM) => {
        hx.fillStyle = col;
        const N = 14;
        for (let i = 0; i < N; i++)
          if (i < Math.ceil(v * N)) hx.fillRect(x, gy + gh - ((i + 1) * gh) / N, 9, gh / N - 2);
          else hx.fillRect(al === 'left' ? x : x + 7, gy + gh - ((i + 1) * gh) / N, 2, 1);
        txt(val, al === 'left' ? x : x + 9, gy - 6, al, 18, col);
        txt(n, al === 'left' ? x : x + 9, gy + gh + 14, al, 16, col);
      };
    if (!tab.open) {
      if (armed() && !G.arme.mel) {
        const r = G.armesJ.reste();
        bar(
          14,
          me.rel ? 1 - me.rel / (me.enraye ? 0.9 : G.arme.rel) : me.ammo / G.arme.mag,
          me.rel ? (me.enraye ? 'ENRAYÉ' : 'RECHARGE') : me.inf || r > 900 ? 'BALLES' : `SAC ${r}`,
          'left',
          String(me.ammo).padStart(2, '0'),
          !me.ammo && !r ? '#ff4a24' : AM,
        );
      }
      if (mech.on) {
        bar(14, mech.load ? 1 - mech.load / 2.6 : mech.shells / SHELLS, mech.load ? 'CHARGE' : 'OBUS', 'left', String(mech.shells));
        const q = mech.hp.corps / PARTS.corps[1];
        bar(land ? 92 : G.W - 23, q, 'COQUE', land ? 'left' : 'right', Math.ceil(q * 100) + '%', q < 0.35 ? '#ff4a24' : AM);
      } else bar(land ? 92 : G.W - 23, me.hp / 100, 'SIGNAL', land ? 'left' : 'right', Math.ceil(me.hp) + '%', me.hp < 35 ? '#ff4a24' : AM);
    }
    txt('PIÈCES ' + me.bag, 14, 26, 'left', 18);
    {
      const P = G.policeJ,
        s =
          P.peine > 0
            ? `CELLULE ${Math.floor(P.peine / 60)}:${String(Math.floor(P.peine % 60)).padStart(2, '0')}`
            : P.prime >= P.SEUIL
              ? `RECHERCHÉ ${P.prime}`
              : '';
      if (s && !tab.open) txt(s, mx, land ? 86 : 112, 'center', 18, '#ff8a5a');
    }
    {
      const bl = (G.clock * 3) % 1 < 0.5,
        c1 = me.kg > 30 ? '#ff8a5a' : AM,
        c2 = me.water < 25 ? (me.water <= 0 && bl ? '#fff' : '#ff8a5a') : AM,
        y0 = 44;
      txt('SAC ' + me.kg + ' KG', 14, y0, 'left', 18, c1);
      txt('EAU ' + Math.ceil(me.water) + '%', 14, y0 + 18, 'left', 18, c2);
      {
        const T = Math.round(me.temp);
        txt(T + '°', 82, y0 + 18, 'left', 18, T > 38 || T < 4 ? '#ff8a5a' : AM);
      }
      if (G.car.on) {
        const q = G.car === mech ? mech.bat : G.car.fuel;
        txt((G.car === mech ? 'BATT ' : 'ESS ') + Math.ceil(q * 100) + '%', 98, y0 + 36, 'left', 18, q < 0.2 ? (bl ? '#fff' : '#ff8a5a') : AM);
      }
      if (mech.on && mech.fault && bl)
        txt(
          'PANNE : ' + { feu: 'FEU AU FOND À GAUCHE', fuite: 'FUITE À DROITE', ecran: 'ÉCRAN DU PUPITRE' }[mech.fault.id],
          mx,
          land ? 104 : 90,
          'center',
          18,
          '#ff8a5a',
        );
      txt('BRUIT', 14, y0 + 36, 'left', 18);
      for (let i = 0; i < 5; i++) {
        const on = me.noise > [2, 7, 14, 24, 38][i];
        hx.fillStyle = i > 2 ? '#ff4a24' : AM;
        if (on) hx.fillRect(56 + i * 7, y0 + 27, 5, 9);
        else hx.fillRect(56 + i * 7, y0 + 35, 5, 1);
      }
    }
    // Réticule
    hx.fillStyle = '#ffe9c0';
    if (mech.on && !tab.open && !me.dead) {
      for (const [id, a, c] of [['copil', 'COPILOTE', mech.co]]) {
        const q = G.btns.find(q => q.id === id);
        hx.fillStyle = '#1c0e07';
        hx.fillRect(q.x - q.w / 2, q.y - q.h / 2, q.w, q.h);
        hx.strokeStyle = AM;
        hx.strokeRect(q.x - q.w / 2 + 0.5, q.y - q.h / 2 + 0.5, q.w - 1, q.h - 1);
        if (id) txt((touch ? '' : id === 'poste' ? '1 ' : '2 ') + a, q.x, q.y - 3, 'center', 14, '#c98f4e');
        txt(c, q.x, q.y + 13, 'center', 18);
      }
      if (mech.ping > 0) marks();
      hx.fillStyle = '#ffe9c0';
      hx.strokeStyle = '#ffe9c0';
      hx.beginPath();
      for (const [a, c] of [
        [-1, -1],
        [1, -1],
        [-1, 1],
        [1, 1],
      ]) {
        hx.moveTo(mx + a * 16, my + c * 10);
        hx.lineTo(mx + a * 16, my + c * 16);
        hx.lineTo(mx + a * 10, my + c * 16);
      }
      hx.stroke();
      hx.strokeStyle = AM;
    }
    if (!armed() && !me.dead && !tab.open) hx.fillRect(mx - 1, my - 1, 3, 3);
    if (armed() && me.ads < 0.6 && !me.dead) {
      const g = Math.round(((Math.tan(spread()) / Math.tan((cam.fov * Math.PI) / 360)) * G.HH) / 2);
      hx.fillRect(mx - g - 6, my, 6, 1);
      hx.fillRect(mx + g + 1, my, 6, 1);
      hx.fillRect(mx, my - g - 6, 1, 6);
      hx.fillRect(mx, my + g + 1, 1, 6);
    }
    if (G.hitmark > 0) {
      hx.strokeStyle = '#fff';
      hx.beginPath();
      for (const [a, b] of [
        [1, 1],
        [1, -1],
        [-1, 1],
        [-1, -1],
      ]) {
        hx.moveTo(mx + a * 5, my + b * 5);
        hx.lineTo(mx + a * 11, my + b * 11);
      }
      hx.stroke();
    }
    // Repères des robots alertés ou visés
    cam.getWorldDirection(fwd);
    // Un seul nom à la fois : celui qu'on regarde le mieux
    let vise = null;
    if (!tab.open && !me.dead) {
      let m = 0;
      for (const r of bots)
        if (!r.dead && r.civil && r.state === 'ronde' && r.root.visible) {
          T1.copy(r.headP).sub(cam.position);
          const ds = T1.length();
          if (ds > 15) continue;
          T1.divideScalar(ds);
          const k = T1.dot(fwd);
          if (k > (ds < 5 ? 0.88 : 0.965) && k > m && !G.cast(cam.position, T1, Math.max(0.1, ds - 0.8))) ((m = k), (vise = r));
        }
    }
    if (!tab.open)
      for (const r of bots)
        if (!r.dead) {
          T1.copy(r.center).sub(cam.position);
          const ds = T1.length();
          if (r.civil && r.state === 'ronde') {
            // Un nom et un métier au-dessus de la tête de celui qu'on regarde
            if (r !== vise) continue;
            T2.copy(r.headP);
            T2.y += 0.34;

            T2.project(cam);
            if (T2.z > 1) continue;
            const x = mx + (T2.x * G.W) / 2,
              y = Math.max(land ? 96 : 122, my - (T2.y * G.HH) / 2),
              m = r.metier || '';
            hx.fillStyle = '#1c0e07c0';
            hx.font = '16px VT323, monospace';
            const w = Math.max(hx.measureText(r.name).width + 12, hx.measureText(m).width + 4);
            hx.fillRect(Math.round(x - w / 2) - 4, y - 32, w + 8, 34);
            txt(r.name, x, y - 17, 'center', 20, '#ffe2b4');
            txt(r.dort ? 'dort' : m, x, y - 3, 'center', 16, '#e0a860');
            continue;
          }
          if (ds > 60 || (r.state === 'ronde' && T1.dot(fwd) / ds < 0.985)) continue;
          T2.copy(r.center).project(cam);
          if (T2.z > 1) continue;
          const x = mx + (T2.x * G.W) / 2,
            y = my - (T2.y * G.HH) / 2,
            s = clamp(700 / ds, 14, 90),
            c = r.state === 'ronde' ? AM : '#ff4a24';
          hx.strokeStyle = c;
          hx.beginPath();
          for (const [a, b] of [
            [1, 1],
            [1, -1],
            [-1, 1],
            [-1, -1],
          ]) {
            hx.moveTo(x + a * s, y + b * (s - 6));
            hx.lineTo(x + a * s, y + b * s);
            hx.lineTo(x + a * (s - 6), y + b * s);
          }
          hx.stroke();
          txt((r.name || 'FOUILLEUR') + ' ' + Math.round(ds) + 'M', x + s + 4, y - s + 8, 'left', 16, c);
          hx.fillRect(x + s + 4, y - s + 12, Math.max(0, r.hp) * 0.5, 2);
        }
    if (vis(G.btns.find(b => b.id === 'use'))) {
      const b = G.btns.find(b => b.id === 'use');
      hx.fillStyle = '#1c0e07';
      hx.fillRect(b.x - b.w / 2, b.y - b.h / 2, b.w, b.h);
      hx.strokeStyle = AM;
      hx.strokeRect(b.x - b.w / 2 + 0.5, b.y - b.h / 2 + 0.5, b.w - 1, b.h - 1);
      if ((me.digging && me.dk !== 'bury') || me.use?.id === 'panne') {
        hx.fillStyle = '#7a4a1c';
        hx.fillRect(b.x - b.w / 2 + 2, b.y - b.h / 2 + 2, (b.w - 4) * me.prog, b.h - 4);
      }
      txt((touch ? '' : 'E  ') + me.use.s.toUpperCase(), b.x, b.y + 6, 'center', me.use.s.length > 24 ? 15 : 20);
    }
    if (!tab.open && !me.dead && G.car.on && G.car.sunk > 0.12) {
      const y = my + (land ? 26 : 34);
      txt(G.car.sunk > 0.95 ? 'ENSABLÉ' : 'LE SABLE CÈDE', mx, y, 'center', 20, '#ff4a24');
      hx.fillStyle = '#ff4a24';
      hx.fillRect(mx - 50, y + 6, 100 * G.car.sunk, 4);
      hx.strokeStyle = '#ff4a24';
      hx.strokeRect(mx - 50.5, y + 5.5, 101, 5);
      if (G.car.sunk > 0.95) txt(G.car === moto ? 'DESCENDS, SORS LA PELLE' : 'SORS LA PELLE OU LE TREUIL', mx, y + 28, 'center', 16);
    }
    {
      const v = G.btns.find(b => b.id === 'veh');
      if (vis(v)) {
        hx.strokeStyle = hx.fillStyle = AM;
        hx.beginPath();
        hx.arc(v.x, v.y, v.r, 0, 7);
        hx.stroke();
        const x = v.x,
          y = v.y;
        if (G.car === mech) {
          hx.fillRect(x - 9, y - 10, 18, 9);
          hx.fillRect(x + 6, y - 13, 3, 6);
          hx.beginPath();
          for (const s of [-1, 0, 1]) {
            hx.moveTo(x + s * 6, y - 1);
            hx.lineTo(x + s * 12 + (s ? 0 : 3), y + 3);
            hx.lineTo(x + s * 10, y + 12);
          }
          hx.lineWidth = 2;
          hx.stroke();
          hx.lineWidth = 1;
        } else if (G.car === moto) {
          hx.beginPath();
          hx.arc(x - 9, y + 5, 5.5, 0, 7);
          hx.moveTo(x + 14.5, y + 5);
          hx.arc(x + 9, y + 5, 5.5, 0, 7);
          hx.moveTo(x - 9, y + 5);
          hx.lineTo(x - 3, y - 2);
          hx.lineTo(x + 5, y - 2);
          hx.lineTo(x + 9, y + 5);
          hx.moveTo(x + 6, y - 1);
          hx.lineTo(x + 3, y - 9);
          hx.lineTo(x - 1, y - 9);
          hx.stroke();
          hx.fillRect(x - 10, y - 4, 11, 3);
        } else {
          hx.fillRect(x - 13, y - 1, 26, 6);
          hx.fillRect(x - 7, y - 8, 13, 2);
          hx.fillRect(x - 8, y - 8, 2, 8);
          hx.fillRect(x + 5, y - 8, 2, 8);
          hx.beginPath();
          hx.arc(x - 8, y + 6, 4, 0, 7);
          hx.arc(x + 8, y + 6, 4, 0, 7);
          hx.fill();
        }
        txt((touch ? '' : 'G ') + (G.car.on ? (mech.on && mech.me ? 'SE LEVER' : 'DESCENDRE') : 'MONTER'), v.x + v.r, v.y - v.r - 5, 'right', 16);
      }
    }
    {
      const b = G.btns.find(b => b.id === 'use2');
      if (vis(b)) {
        hx.fillStyle = '#1c0e07';
        hx.fillRect(b.x - b.w / 2, b.y - b.h / 2, b.w, b.h);
        hx.strokeStyle = AM;
        hx.strokeRect(b.x - b.w / 2 + 0.5, b.y - b.h / 2 + 0.5, b.w - 1, b.h - 1);
        if (me.digging && me.dk === 'bury') {
          hx.fillStyle = '#7a4a1c';
          hx.fillRect(b.x - b.w / 2 + 2, b.y - b.h / 2 + 2, (b.w - 4) * me.prog, b.h - 4);
        }
        txt((touch ? '' : 'V  ') + me.use2.s.toUpperCase(), b.x, b.y + 6, 'center', 18);
      }
    }
    // Un ennemi qui a entendu quelque chose
    if (!tab.open)
      for (const o of bots)
        if (!o.dead && o.heard && o.state === 'ronde') {
          T2.copy(o.center);
          T2.y += 1;
          if (T2.distanceTo(cam.position) > 55) continue;
          T2.project(cam);
          if (T2.z < 1) txt('?', mx + (T2.x * G.W) / 2, my - (T2.y * G.HH) / 2, 'center', 32, '#ffd890');
        }
    // Scanner en main, et échange scanner/arme
    for (const id of ['scanb', 'swap', 'range']) {
      const q = G.btns.find(q => q.id === id);
      if (!vis(q)) continue;
      hx.strokeStyle = AM;
      hx.beginPath();
      hx.arc(q.x, q.y, q.r, 0, 7);
      hx.stroke();
      txt(
        id === 'range'
          ? me.rangee
            ? 'SORTIR'
            : 'RANGER'
          : id === 'scanb'
            ? me.scanT > 0
              ? Math.ceil(me.scanT)
              : 'SCAN'
            : me.scan2
              ? 'ARME'
              : 'SCAN',
        q.x,
        q.y + 5,
        'center',
        id === 'scanb' ? 18 : 14,
      );
    }
    if (!mech.on && me.scanT > 2 && !tab.open) marks();
    // Appel radio
    if (G.appel?.st && !tab.open && !me.dead) {
      const y = land ? 66 : 128,
        w = Math.min(G.W - 24, 300),
        L = wrap(G.appel.st === 1 ? 'APPEL ENTRANT…' : G.appel.txt, 36).slice(0, 3),
        plus = L.length > 2 ? 16 : 0;
      hx.fillStyle = '#1c0e07';
      hx.fillRect(mx - w / 2, y, w, 100 + plus);
      hx.strokeStyle = AM;
      hx.strokeRect(mx - w / 2 + 0.5, y + 0.5, w - 1, 99 + plus);
      hx.fillStyle = G.appel.st === 1 && (G.clock * 3) % 1 < 0.5 ? '#fff' : AM;
      if (!G.appel.gens) for (let i = 0; i < 4; i++) hx.fillRect(mx - w / 2 + 10 + i * 5, y + 18 - i * 3, 3, 4 + i * 3);
      txt(G.appel.who, mx - w / 2 + (G.appel.gens ? 10 : 34), y + 20, 'left', 18, '#ffe2b4');
      if (G.appel.hum) txt(G.appel.hum, mx + w / 2 - 10, y + 20, 'right', 16, G.appel.hum === 'HOSTILE' ? '#ff4a24' : AM);
      L.forEach((l, i) => txt(l, mx, y + 38 + i * 16, 'center', 16));
      for (const [id, k] of [
        ['r1', 0],
        ['r2', 1],
      ]) {
        const q = G.btns.find(q => q.id === id);
        hx.strokeStyle = AM;
        hx.strokeRect(q.x - q.w / 2 + 0.5, y + 64.5 + plus, q.w - 1, 29);
        txt((touch ? '' : k ? 'P ' : 'O ') + (G.appel.st === 1 ? ['RÉPONDRE', 'IGNORER'] : G.appel.ch)[k], q.x, y + 84 + plus, 'center', 18);
        q.y = y + 79 + plus;
      }
    }
    if (msg.t > 0 && !tab.open && !me.dead) txt(msg.s.toUpperCase(), mx, my - (land ? 60 : 110), 'center', 20);
    if (me.dead) {
      hx.fillStyle = AM;
      txt((me.cause || '').toUpperCase(), mx, my - 78, 'center', 24, '#ff4a24');
      if (me.fin) txt(`VIE ${me.vies} TERMINÉE. TUÉS : ${me.kills}`, mx, my - 54, 'center', 18, '#ffe2b4');
      txt(me.fin ? 'QUELQU’UN D’AUTRE ARRIVE' : 'REDÉMARRAGE À LA BASE', mx, my - 30, 'center', 22);
      hx.strokeStyle = AM;
      hx.strokeRect(mx - 80.5, my - 18.5, 160, 9);
      hx.fillRect(mx - 78, my - 16, 156 * (1 - me.dead / (me.deadT || 3)), 5);
    }
    if (touch) {
      hx.strokeStyle = AM;
      for (const b of G.btns) {
        if (!b.n || !vis(b)) continue;
        const on = b.on || (b.id === 'visee' && me.aim) || (b.id === 'bas' && me.crouch),
          nm =
            b.id === 'canon' && !holds('CANON')
              ? mech.me === 'RADAR'
                ? 'SCAN'
                : 'RÉPARER'
              : b.id === 'pince' && mech.can
                ? 'PRENDRE'
                : b.id === 'tir' && (me.near || !armed())
                  ? 'POING'
                  : b.id === 'frein' && G.car.speed < 0.6
                    ? 'RECULER'
                    : b.id === 'saut' && me.ledge
                      ? 'GRIMPER'
                      : b.n;
        hx.beginPath();
        hx.arc(b.x, b.y, b.r, 0, 7);
        hx.stroke();
        if (on) {
          hx.fillStyle = AM;
          hx.fill();
        }
        txt(nm, b.x, b.y + 5, 'center', b.id === 'tir' ? 18 : nm === 'GRIMPER' ? 14 : 16, on ? '#201005' : AM);
      }
      if (G.car.on && G.car !== mech) {
        const w = wheel,
          R = w.r,
          on = w.id;
        hx.save();
        hx.translate(w.x, w.y);
        hx.rotate(w.a);
        hx.lineWidth = on ? 3 : 2;
        hx.strokeStyle = hx.fillStyle = AM;
        hx.beginPath();
        if (G.car === moto) {
          hx.moveTo(-R - 8, -14);
          hx.lineTo(-26, -4);
          hx.lineTo(26, -4);
          hx.lineTo(R + 8, -14);
          hx.moveTo(-11, -4);
          hx.lineTo(-11, 24);
          hx.moveTo(11, -4);
          hx.lineTo(11, 24);
          hx.stroke();
          hx.save();
          hx.rotate(0.13);
          hx.fillRect(R - 16, -26, 28, 10);
          hx.restore();
          hx.save();
          hx.rotate(-0.13);
          hx.fillRect(-R - 12, -26, 28, 10);
          hx.restore();
          hx.strokeRect(-9, -18, 18, 12);
        } else {
          hx.arc(0, 0, R, 0, 7);
          hx.moveTo(R - 9, 0);
          hx.arc(0, 0, R - 9, 0, 7);
          hx.moveTo(-R + 9, 0);
          hx.lineTo(-13, 0);
          hx.moveTo(R - 9, 0);
          hx.lineTo(13, 0);
          hx.moveTo(0, 13);
          hx.lineTo(0, R - 9);
          hx.moveTo(13, 0);
          hx.arc(0, 0, 13, 0, 7);
          hx.stroke();
          hx.fillRect(-3, -R, 6, 10);
        }
        hx.restore();
        hx.lineWidth = 1;
      } else if (!me.geste && !me.vite && !G.corpsJ.alterne()) {
        const jx = G.joy ? G.joy.x : 72,
          jy = G.joy ? G.joy.y : G.HH - 92;
        hx.strokeStyle = AM;
        hx.beginPath();
        hx.arc(jx, jy, G.joy ? 52 : 34, 0, 7);
        hx.stroke();
        hx.fillStyle = AM;
        const kx = G.joy ? G.joy.cx : jx,
          ky = G.joy ? G.joy.cy : jy;
        hx.beginPath();
        hx.arc(kx, ky, me.sprint ? 18 : 11, 0, 7);
        hx.fill();
      }
    }
  }
}
