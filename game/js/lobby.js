/* The drivers in the garage: yours beside the car on the home screen, your whole team in the room of the team race.
   Each driver is a finished picture (img/crew/ID_f.webp) that stands on the floor of the 3D garage. */
'use strict';
/* id: [width / height of the picture, height of the person in metres] */
const BODY = {kai: [0.3824, 1.891], juno: [0.3833, 1.852], rook: [0.4287, 1.93], mina: [0.3148, 1.821], blaze: [0.4083, 1.911], vex: [0.3102, 1.852], mako: [0.3991, 1.93], zara: [0.3861, 1.852], orin: [0.3139, 1.899], sable: [0.3944, 1.852], leo: [0.3676, 1.883], dante: [0.3556, 1.899], h0: [0.3565, 1.93], h1: [0.4167, 1.93], h2: [0.3778, 1.93], h3: [0.3519, 1.93], h4: [0.3528, 1.899], h5: [0.4, 1.899], h6: [0.3565, 1.899], h7: [0.4389, 1.899]};
const Lobby = {
  on: [], key: '',
  plan() {
    const s = UI.screen, me = Me.get(), t = View.tall(); if (s === 'team') { const P = Team.line(), n = P.length; return { a: 0, team: 1, L: P.map((p, i) => ({ ...p, x: (i - (n - 1) / 2) * .74, z: 3.1 + (i % 2 ? 0 : .5) })) }; }
    return { a: -.62, L: [{ id: me.ch && crew(me.ch) ? me.ch : 'kai', x: t ? .98 : 1.26, z: t ? 2.75 : 2.85, name: me.name, me: 1 }] };
  },
  sync() {
    const p = this.p = this.plan(), key = p.L.map(l => l.id).join(); if (key !== this.key) { this.key = key; const e = $('#lbP'); e.innerHTML = p.L.map((l, i) => `<div class="lp" data-i="${i}"><i class="sh"></i><img class="rf" src="img/crew/${l.id}_f.webp" alt=""><img class="bo" style="animation-delay:-${(i * 1.7) % 5}s" src="img/crew/${l.id}_f.webp" alt=""></div>`).join(''); this.on = p.L.map((l, i) => { const o = { id: l.id, el: e.children[i], h: (BODY[l.id] || [.4, 1.8])[1] }, im = o.el.lastChild, ok = () => o.el.classList.add('in'); im.decode ? im.decode().then(ok, ok) : ok(); return o; }); }
    this.on.forEach((o, i) => { const l = p.L[i], a = p.a; o.p = [-Math.cos(a) * l.x + Math.sin(a) * l.z, -Math.sin(a) * l.x - Math.cos(a) * l.z]; o.name = l.name; o.sub = l.sub; o.z = l.z; o.el.style.zIndex = Math.round(l.z * 10); });
  },
  wave(i) { const o = this.on[i]; if (!o) return; o.el.classList.remove('hi'); void o.el.offsetWidth; o.el.classList.add('hi'); },
  tick() { const show = UI.screen === 'home' || UI.screen === 'team', e = $('#lbP'); if (e.hidden === show) e.hidden = !show; },
  /* Camera for the home screen and for the team. */
  cam(dt, tall) {
    const p = this.p, c = Game.cam, W = View.w, H = View.h, b = UI.free(), rw = b[2] - b[0], rh = b[3] - b[1], F = c.fov = tall ? 38 : 30, T = 2 * Math.tan(F * Math.PI / 360), team = p.team, z = team ? 3.4 : 2.35, n = p.L.length, k = this.k ||= []; const wide = team ? n * .74 + .45 : tall ? 3.2 : 3.3, d = clamp(z + Math.max(wide * H / (T * rw), (team ? 2.15 : 2.2) * H / (T * rh)), 4.6, 17), q = this.ks === UI.screen + W + H ? 9 : 1e3; this.ks = UI.screen + W + H; [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2, d].forEach((v, i) => k[i] = damp(k[i] === undefined ? v : k[i], v, q, dt));
    const a = p.a + Math.sin(Game.mt * .17) * .035 + clamp(Game.yawLook, -.3, .04) * (team ? .5 : 1) + Game.tl * .2, l = this._l ||= new V3(), sx = team ? 0 : tall ? .06 : .28; c.position.set(Math.sin(a) * k[2], 1.22, -Math.cos(a) * k[2]); c.up.set(0, 1, 0); l.set(-Math.cos(a) * sx, .94, -Math.sin(a) * sx); c.lookAt(l); c.updateProjectionMatrix(); c.setViewOffset(W, H, W / 2 - k[0], H / 2 - k[1], W, H); c.updateMatrixWorld();
  },
  /* Places every driver on the floor, and the name above the head. */
  names() {
    const e = $('#lbT'), show = UI.screen === 'home' || UI.screen === 'team'; e.hidden = !show; if (!show) { $('#h360').hidden = true; return; } const v = this._v ||= new V3(), C = Game.cam, W = View.w, H = View.h; while (e.children.length < this.on.length) { const b = document.createElement('button'); b.dataset.do = 'lbTap'; b.dataset.i = e.children.length; e.append(b); } while (e.children.length > this.on.length) e.lastChild.remove();
    { const h = $('#h360'), on = UI.screen === 'home'; if (h.hidden === on) h.hidden = !on; if (on) { v.set(0, 0, 0).project(C); const b = UI.free(); h.style.transform = `translate(${((v.x * .5 + .5) * W).toFixed(1)}px,${Math.min((.5 - v.y * .5) * H + (View.tall() ? 58 : 46), b[3] - (View.tall() ? 34 : 16)).toFixed(1)}px) translate(-50%,-50%)`; h.classList.toggle('used', !!Save.h360); } }
    this.on.forEach((o, i) => {
      v.set(o.p[0], 0, o.p[1]).project(C); const x = (v.x * .5 + .5) * W, y = (.5 - v.y * .5) * H; v.set(o.p[0], o.h, o.p[1]).project(C); const h = y - (.5 - v.y * .5) * H, w = h * (BODY[o.id] || [.4])[0]; if (o.w0 !== Math.round(h)) { o.w0 = Math.round(h); o.el.style.width = w + 'px'; o.el.style.height = h + 'px'; } o.el.style.transform = `translate(${(x - w / 2).toFixed(2)}px,${(y - h).toFixed(2)}px)`;
      const b = e.children[i], c = crew(o.id), t = UI.screen === 'home' ? `<span>${ico('swap')}${tr('Change driver')}</span>` : `<b>${esc(o.name)}</b>${o.sub ? `<span>${esc(o.sub)}</span>` : ''}`; if (b._t !== t) { b.innerHTML = b._t = t; b.setAttribute('aria-label', UI.screen === 'home' ? tr('Change driver') : o.name); } const half = b.offsetWidth / 2 + 4; b.style.transform = `translate(${clamp(x, half, W - half)}px,${y - h - 3}px) translate(-50%,-100%)`;
    });
  }
};
