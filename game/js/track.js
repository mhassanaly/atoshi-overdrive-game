/* The road. A point-to-point track described by distance s (metres along) and x (metres right of centre). */
'use strict';
const ROAD_W = 11, STEP = 4;
class Track {
  constructor(len, seed, o) {
    this.len = len; this.o = o; const r = rng(seed);
    const n = this.n = Math.ceil((len + 1100) / STEP);
    const A = k => this[k] = new Float32Array(n + 1);
    ['px', 'py', 'pz', 'h', 'pt', 'bk', 'k'].forEach(A);
    // Heading: ease between random headings, always staying within +-1 radian so the road never crosses itself.
    const hd = this.h; let i = 0, cur = 0, side = r() < .5 ? -1 : 1;
    const flat = m => { for (let e = Math.min(n, i + Math.round(m / STEP)); i <= e; i++) hd[i] = cur; };
    if (o.path) for (; i <= n; i++) hd[i] = o.path(i * STEP); else flat(260);
    while (i <= n) {
      const target = i * STEP > len - 200 ? cur : side * (.25 + r() * .75) * o.twist; side = r() < .8 ? -side : side;
      const d = Math.abs(target - cur), L = Math.max(120, d * (o.radius + r() * 160) * 1.5), c0 = cur, i0 = i, m = Math.round(L / STEP);
      for (; i <= n && i - i0 < m; i++) { const t = (i - i0) / m; hd[i] = c0 + (target - c0) * t * t * (3 - 2 * t); }
      cur = target; flat(40 + r() * 140);
    }
    const p1 = r() * 6, p2 = r() * 6;
    const Y = o.path ? o.yf : s => o.base + (Math.sin(s / 150 + p1) * .45 + Math.sin(s / 71 + p2) * .16 + Math.sin(s / 330 + p2) * .6) * o.hill * smooth(120, 500, s) * (1 - smooth(len - 300, len, s) * .7);
    let x = 0, z = 0;
    for (let j = 0; j <= n; j++) {
      this.px[j] = x; this.pz[j] = z; this.py[j] = Y(j * STEP);
      x += Math.sin(hd[j]) * STEP; z -= Math.cos(hd[j]) * STEP;
    }
    for (let j = 0; j <= n; j++) {
      const a = Math.max(0, j - 1), b = Math.min(n, j + 1);
      this.pt[j] = Math.atan2(this.py[b] - this.py[a], (b - a) * STEP);
      this.k[j] = (hd[b] - hd[a]) / ((b - a) * STEP);
    }
    for (let j = 0; j <= n; j++) this.bk[j] = -clamp(this.k[j] * 22, -.1, .1);
    this.f = { p: new V3(), F: new V3(), R: new V3(), U: new V3(), k: 0, pt: 0 };
    this._m = new THREE.Matrix4(); this._q = new THREE.Quaternion(); this._e = new THREE.Euler(0, 0, 0, 'YXZ'); this._z = new V3();
  }
  at(s, f = this.f) {
    const q = clamp(s / STEP, 0, this.n - 1.001), i = q | 0, t = q - i, L = a => a[i] + (a[i + 1] - a[i]) * t;
    const h = L(this.h), p = L(this.pt), b = L(this.bk), sh = Math.sin(h), ch = Math.cos(h), sp = Math.sin(p), cp = Math.cos(p), sb = Math.sin(b), cb = Math.cos(b);
    f.p.set(L(this.px), L(this.py), L(this.pz)); f.F.set(sh * cp, sp, -ch * cp);
    const ux = -sh * sp, uy = cp, uz = ch * sp;
    f.R.set(ch * cb + ux * sb, uy * sb, sh * cb + uz * sb);
    f.U.set(ux * cb - ch * sb, uy * cb, uz * cb - sh * sb);
    f.k = L(this.k); f.pt = p; f.s = s; return f;
  }
  pos(s, x, y, out) { const f = this.at(s); return out.copy(f.p).addScaledVector(f.R, x).addScaledVector(f.U, y); }
  put(o, s, x, y = 0, yaw = 0, pitch = 0, roll = 0) {
    const f = this.at(s); o.position.copy(f.p).addScaledVector(f.R, x).addScaledVector(f.U, y);
    this._z.copy(f.F).negate(); this._m.makeBasis(f.R, f.U, this._z); o.quaternion.setFromRotationMatrix(this._m);
    if (yaw || pitch || roll) { this._e.set(pitch, yaw, roll); o.quaternion.multiply(this._q.setFromEuler(this._e)); }
    return f;
  }
  nearest(X, Z) {
    let a = 0, b = this.n; while (b - a > 1) { const m = a + b >> 1; if (this.pz[m] > Z) a = m; else b = m; }
    let best = 1e12, bi = a; const D = i => { const dx = X - this.px[i], dz = Z - this.pz[i]; return dx * dx + dz * dz; };
    for (let i = Math.max(0, a - 96); i <= Math.min(this.n, a + 96); i += 4) { const d = D(i); if (d < best) { best = d; bi = i; } }
    for (let i = Math.max(0, bi - 3); i <= Math.min(this.n, bi + 3); i++) { const d = D(i); if (d < best) { best = d; bi = i; } }
    const h = this.h[bi], side = (X - this.px[bi]) * Math.cos(h) + (Z - this.pz[bi]) * Math.sin(h);
    return { d: Math.sqrt(best), side, i: bi, y: this.py[bi] };
  }
  /* A strip following the road. prof: list of [x, y]; vRep: metres per texture repeat. */
  strip(s0, s1, prof, vRep, step = STEP) {
    const pos = [], uv = [], idx = [], n = Math.max(1, Math.round((s1 - s0) / step)), m = prof.length, f = this.f; let L = 0; const us = [0];
    for (let j = 1; j < m; j++) us.push(L += Math.hypot(prof[j][0] - prof[j - 1][0], prof[j][1] - prof[j - 1][1]));
    for (let i = 0; i <= n; i++) {
      const s = s0 + (s1 - s0) * i / n; this.at(s);
      for (let j = 0; j < m; j++) { const [x, y] = prof[j]; pos.push(f.p.x + f.R.x * x + f.U.x * y, f.p.y + f.R.y * x + f.U.y * y, f.p.z + f.R.z * x + f.U.z * y); uv.push(us[j] / L, s / vRep); }
      if (i < n) for (let j = 0; j < m - 1; j++) { const a = i * m + j; idx.push(a, a + 1, a + m, a + 1, a + m + 1, a + m); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
  }
}
