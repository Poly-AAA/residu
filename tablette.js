// Tablette tenue en main : carte, scanner, choix de la destination. Dessinée en pixels d'affichage.
import { ground } from './world.js';
import { nom } from './objets.js';
const AM = '#ffb43c',
  BG = '#1c0e07',
  RED = '#ff4a24',
  HI = '#ffe2b4',
  R = 300,
  N = 150;
export class Tablet {
  constructor(car, moto, bots, loot, city, me) {
    Object.assign(this, { car, bots, loot, me, open: false, k: 0, zoom: 1, scan: 0, sweep: 0, found: [], ores: [], page: 0, z: [], r: null });
    this.places = [
      ['ÉPAVE', -34, -4],
      ['TOUR', 46, -30],
    ];
    this.city = { n: 'VILLE', p: () => city };
    this.carT = { n: 'BUGGY', p: () => car.root.position };
    this.motoT = { n: 'MOTO', p: () => moto.root.position };
    this.target = this.city;
    // Relief en quelques teintes, calculé une fois
    const c = (this.map = document.createElement('canvas'));
    c.width = c.height = N;
    const x = c.getContext('2d'),
      pal = ['#241208', '#341a0b', '#46240f', '#5c3014', '#77401b', '#955424'];
    for (let j = 0; j < N; j++)
      for (let i = 0; i < N; i++) {
        const a = ((i / N) * 2 - 1) * R,
          b = ((j / N) * 2 - 1) * R;
        if (Math.hypot(a, b) > R) continue;
        const h = ground(a, b),
          s = h - ground(a - 5, b - 5);
        x.fillStyle = pal[Math.max(0, Math.min(5, Math.floor(h / 4.2 + s * 0.35 + ((i + j) % 2) * 0.5)))];
        x.fillRect(i, j, 1, 1);
      }
  }
  near(list) {
    let b = null,
      m = 1e9;
    for (const o of list) {
      const p = o.p(),
        d = Math.hypot(p.x - this.me.p.x, p.z - this.me.p.z);
      if (d < m) {
        m = d;
        b = o;
      }
    }
    return b;
  }
  doScan() {
    if (this.sweep > 0) return false;
    this.sweep = 1.6;
    this.found = [];
    return true;
  }
  update(dt) {
    this.k += ((this.open ? 1 : 0) - this.k) * (1 - Math.exp(-dt * 13));
    if (this.sweep > 0 && (this.sweep -= dt) <= 0) {
      const P = this.me.p,
        ok = p => Math.hypot(p.x - P.x, p.z - P.z) < 150;
      this.scan = 40;
      this.onFound?.();
      this.found = [
        ...this.bots
          .filter(b => !b.dead && ok(b.pos))
          .map(b => ({ t: b.civil ? 'gens' : 'robot', n: b.civil ? 'QUELQU’UN' : 'ENNEMI', p: () => b.pos, ok: () => !b.dead })),
        ...this.loot.filter(l => l.n && ok(l.p)).map(l => ({ t: 'piece', n: 'PIÈCES', p: () => l.p, ok: () => l.n > 0 })),
      ];
    }
    if (this.scan > 0 && (this.scan -= dt) <= 0) this.found = [];
    this.found = this.found.filter(f => f.ok());
    if (this.target?.ok && !this.target.ok()) this.target = null;
  }
  press(x, y) {
    for (const b of this.z)
      if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) {
        b.f(x, y);
        return true;
      }
    return false;
  }
  draw(g, W, H, txt) {
    const { x, y, w, h } = this.r,
      dy = Math.round((1 - this.k) * H),
      Y = y + dy,
      land = w > h;
    this.z = [];
    const zone = (x, y, w, h, f) => this.z.push({ x, y, w, h, f });
    g.fillStyle = BG;
    g.fillRect(x, Y, w, h);
    g.strokeStyle = AM;
    g.lineWidth = 1;
    g.strokeRect(x + 0.5, Y + 0.5, w - 1, h - 1);
    if (this.page === 5) {
      this.boutique(g, x, Y, w, h, zone, txt);
      return;
    }
    if (this.page === 4) {
      this.atelier(g, x, Y, w, h, zone, txt);
      return;
    }
    const s = Math.round(land ? h - 16 : Math.min(w - 16, h - 176)),
      mx = Math.round(land ? x + 8 : x + (w - s) / 2),
      my = Y + 8,
      P = this.me.p,
      half = [70, 150, 300][this.zoom],
      px = n => (s / 2 / half) * n;
    g.save();
    g.beginPath();
    g.rect(mx, my, s, s);
    g.clip();
    g.fillStyle = '#120903';
    g.fillRect(mx, my, s, s);
    g.imageSmoothingEnabled = false;
    const cx = mx + s / 2,
      cy = my + s / 2,
      D = px(R * 2);
    g.drawImage(this.map, cx - px(P.x + R), cy - px(P.z + R), D, D);
    const at = p => [cx + px(p.x - P.x), cy + px(p.z - P.z)];
    g.strokeStyle = '#ffb43c';
    g.fillStyle = AM;
    for (const [n, a, b] of this.places) {
      const [u, v] = at({ x: a, z: b });
      g.strokeRect(Math.round(u) - 4.5, Math.round(v) - 4.5, 9, 9);
      txt(n, u + 8, v + 5, 'left', 16);
    }
    {
      const [u, v] = at(this.city.p());
      g.fillStyle = HI;
      g.fillRect(u - px(75) / 1, v - 3, px(150), 6);
      txt('VILLE', u, v - 8, 'center', 16, HI);
    }
    {
      const [u, v] = at(this.carT.p());
      g.fillStyle = HI;
      g.fillRect(Math.round(u) - 4, Math.round(v) - 6, 8, 12);
      g.fillStyle = BG;
      g.fillRect(Math.round(u) - 2, Math.round(v) - 2, 4, 5);
      txt('BUGGY', u + 8, v + 14, 'left', 16, HI);
    }
    {
      const [u, v] = at(this.motoT.p());
      g.fillStyle = HI;
      g.fillRect(Math.round(u) - 2, Math.round(v) - 6, 4, 12);
      txt('MOTO', u - 6, v + 4, 'right', 16, HI);
    }
    if (this.mechT) {
      const [u, v] = at(this.mechT.p());
      g.fillStyle = HI;
      g.fillRect(Math.round(u) - 4, Math.round(v) - 4, 8, 6);
      for (const q of [-6, -1, 4]) g.fillRect(Math.round(u) + q, Math.round(v) + 2, 2, 5);
      txt('ROBOT', u - 9, v + 4, 'right', 16, HI);
    }
    for (const o of this.extra || []) {
      const [u, v] = at(o.p());
      g.strokeStyle = HI;
      g.strokeRect(Math.round(u) - 3.5, Math.round(v) - 3.5, 7, 7);
      if (this.zoom < 2 || this.target === o || o.big) txt(o.n, u + 7, v + 5, 'left', 16, HI);
    }
    for (const f of this.found) {
      const [u, v] = at(f.p());
      g.fillStyle = f.t === 'robot' ? RED : AM;
      g.fillRect(Math.round(u) - 3, Math.round(v) - 3, 6, 6);
    }
    for (const s of this.sacs || []) {
      const [u, v] = at(s.p());
      g.strokeStyle = HI;
      g.fillStyle = BG;
      g.fillRect(Math.round(u) - 5, Math.round(v) - 5, 10, 10);
      g.strokeRect(Math.round(u) - 4.5, Math.round(v) - 4.5, 9, 9);
      g.beginPath();
      g.moveTo(u - 4, v - 4);
      g.lineTo(u + 4, v + 4);
      g.moveTo(u + 4, v - 4);
      g.lineTo(u - 4, v + 4);
      g.stroke();
      txt(s.n, u + 9, v + 5, 'left', 16, HI);
    }
    for (const o of this.ores) {
      const [u, v] = at(o.p()),
        k = o.v.known > 1;
      g.strokeStyle = g.fillStyle = HI;
      if (k) {
        g.beginPath();
        g.moveTo(u, v - 6);
        g.lineTo(u + 6, v);
        g.lineTo(u, v + 6);
        g.lineTo(u - 6, v);
        g.fill();
      } else {
        g.setLineDash([3, 3]);
        g.beginPath();
        g.arc(u, v, Math.max(7, px(15)), 0, 7);
        g.stroke();
        g.setLineDash([]);
      }
      if (this.zoom < 2 || this.target === o) txt(k ? o.n + ' ' + o.v.left : o.n + ' ?', u, v - (k ? 9 : Math.max(9, px(15) + 3)), 'center', 16, HI);
    }
    if (this.target) {
      const [u, v] = at(this.target.p());
      g.strokeStyle = '#fff';
      g.beginPath();
      g.arc(u, v, 11, 0, 7);
      g.stroke();
      g.setLineDash([4, 4]);
      g.beginPath();
      g.moveTo(cx, cy);
      g.lineTo(u, v);
      g.stroke();
      g.setLineDash([]);
    }
    if (this.sweep > 0) {
      g.strokeStyle = AM;
      for (const o of [0, 0.18]) {
        const q = 1 - this.sweep / 1.6 - o;
        if (q > 0) {
          g.beginPath();
          g.arc(cx, cy, q * px(150), 0, 7);
          g.stroke();
        }
      }
    }
    g.save();
    g.translate(cx, cy);
    g.rotate(-this.me.yaw);
    g.fillStyle = '#fff';
    g.beginPath();
    g.moveTo(0, -9);
    g.lineTo(6, 7);
    g.lineTo(0, 3);
    g.lineTo(-6, 7);
    g.fill();
    g.restore();
    g.restore();
    g.strokeStyle = AM;
    g.strokeRect(mx + 0.5, my + 0.5, s - 1, s - 1);
    const zb = [
      ['+', -1, my + 4],
      ['-', 1, my + 48],
    ];
    for (const [n, d, by] of zb) {
      g.fillStyle = BG;
      g.fillRect(mx + s - 42, by, 38, 38);
      g.strokeRect(mx + s - 41.5, by + 0.5, 37, 37);
      txt(n, mx + s - 23, by + 27, 'center', 28);
      zone(mx + s - 46, by - 3, 46, 44, () => {
        this.zoom = Math.max(0, Math.min(2, this.zoom + d));
      });
    }
    zone(mx, my, s, s, (a, b) => {
      const X = P.x + (a - cx) / px(1),
        Z = P.z + (b - cy) / px(1);
      for (const f of [
        ...(this.sacs || []),
        ...(this.extra || []),
        ...this.ores,
        ...(this.mechT ? [this.mechT] : []),
        this.carT,
        this.motoT,
        this.city,
        ...this.found,
      ]) {
        const [u, v] = at(f.p());
        if (Math.hypot(u - a, v - b) < 20) {
          this.target = f;
          return;
        }
      }
      if (Math.hypot(X, Z) < R) {
        const p = { x: X, z: Z };
        this.target = { n: 'REPÈRE', p: () => p };
      }
    });
    if (this.page === 2) {
      this.z.length = 0;
      g.fillStyle = BG;
      g.fillRect(mx, my, s, s);
      g.strokeStyle = AM;
      g.strokeRect(mx + 0.5, my + 0.5, s - 1, s - 1);
      txt('RADIO', mx + 10, my + 24, 'left', 20, HI);
      txt(this.clock || '', mx + s - 10, my + 24, 'right', 20);
      const L = this.calls?.() || [],
        rh = Math.min(50, Math.floor((s - 44) / Math.max(4, L.length)));
      L.forEach(([n, d, f, ok], i) => {
        const Yy = my + 36 + i * rh;
        g.strokeStyle = ok ? AM : '#7a4a1c';
        g.strokeRect(mx + 8.5, Yy + 1.5, s - 17, rh - 6);
        txt(n, mx + 16, Yy + rh / 2 + 3, 'left', 18, ok ? AM : '#a86a2a');
        txt(d, mx + s - 16, Yy + rh / 2 + 3, 'right', 16, ok ? HI : '#a86a2a');
        if (ok) zone(mx + 6, Yy, s - 12, rh, f);
      });
    }
    if (this.page === 6) {
      this.z.length = 0;
      g.fillStyle = BG;
      g.fillRect(mx, my, s, s);
      g.strokeStyle = AM;
      g.strokeRect(mx + 0.5, my + 0.5, s - 1, s - 1);
      this.gens(g, mx, my, s, zone, txt);
    }
    if (this.page === 7) {
      this.z.length = 0;
      g.fillStyle = BG;
      g.fillRect(mx, my, s, s);
      g.strokeStyle = AM;
      g.strokeRect(mx + 0.5, my + 0.5, s - 1, s - 1);
      this.mission(g, mx, my, s, zone, txt);
    }
    if (this.page === 3) {
      this.z.length = 0;
      g.fillStyle = BG;
      g.fillRect(mx, my, s, s);
      g.strokeStyle = AM;
      g.strokeRect(mx + 0.5, my + 0.5, s - 1, s - 1);
      this.corps(g, mx, my, s, zone, txt);
    }
    if (this.page === 1) {
      this.z.length = 0;
      g.fillStyle = BG;
      g.fillRect(mx, my, s, s);
      g.strokeStyle = AM;
      g.strokeRect(mx + 0.5, my + 0.5, s - 1, s - 1);
      this.sac(g, mx, my, s, zone, txt);
    }
    // Scanner puis destinations
    const bx = land ? mx + s + 8 : x + 8,
      bw = land ? w - s - 24 : w - 16;
    let by = land ? my : my + s + 8;
    const btn = (n, X, Yy, ww, hh, f, on, dim) => {
      g.fillStyle = on ? AM : BG;
      g.fillRect(X, Yy, ww, hh);
      g.strokeStyle = dim ? '#7a4a1c' : AM;
      g.strokeRect(X + 0.5, Yy + 0.5, ww - 1, hh - 1);
      txt(n, X + ww / 2, Yy + hh / 2 + 6, 'center', 20, on ? BG : dim ? '#a86a2a' : AM);
      if (!dim) zone(X, Yy, ww, hh, f);
    };
    const sw = Math.round(bw * 0.3),
      rw = Math.floor((bw - sw - 18) / 3);
    btn(
      this.sweep > 0 ? 'SCAN…' : 'SCANNER',
      bx,
      by,
      sw,
      44,
      () => {
        this.page = 0;
        this.onScan();
      },
      this.sweep > 0,
    );
    btn(
      this.page === 1 ? 'CARTE' : 'SAC',
      bx + sw + 6,
      by,
      rw,
      44,
      () => {
        this.page = this.page === 1 ? 0 : 1;
      },
      this.page === 1,
    );
    btn(
      this.page === 2 ? 'CARTE' : 'RADIO',
      bx + sw + 12 + rw,
      by,
      rw,
      44,
      () => {
        this.page = this.page === 2 ? 0 : 2;
      },
      this.page === 2,
    );
    btn(
      this.page === 3 ? 'CARTE' : 'CORPS',
      bx + sw + 18 + rw * 2,
      by,
      rw,
      44,
      () => {
        this.page = this.page === 3 ? 0 : 3;
      },
      this.page === 3,
    );
    by += 50;
    const ro = this.found.filter(f => f.t === 'robot'),
      gi = this.ores,
      T = this.target,
      half2 = Math.floor((bw - 12) / 3);
    [
      ['VILLE', () => this.city, true],
      ['BUGGY', () => this.carT, true],
      ['MOTO', () => this.motoT, true],
      ['ENNEMI', () => this.near(ro), ro.length],
      ['GISEMENT', () => this.near(gi), gi.length],
      ['ROBOT', () => this.mechT, true],
    ].forEach(([n, f, ok], i) =>
      btn(
        n,
        bx + (i % 3) * (half2 + 6),
        by + ((i / 3) | 0) * 48,
        half2,
        42,
        () => {
          if (!f) {
            this.onTow();
            return;
          }
          const on = T && (T.n === n || (n === 'GISEMENT' && T.v));
          this.page = 0;
          this.target = on ? null : f();
        },
        T && (T.n === n || (n === 'GISEMENT' && !!T.v)),
        !ok,
      ),
    );
  }
}
