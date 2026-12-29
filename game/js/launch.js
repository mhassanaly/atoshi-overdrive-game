/* The race start screen: gates slam shut over the menu, open into a launch tunnel, the player's car powers up, and it shoots away into the race. Everything that moves here runs on the graphics chip, so it stays smooth while the world is being built. */
'use strict';
const Launch = {
  C: { city: ['#ff7a1e', '#2fd0ff'], coast: ['#ff9a3d', '#48dcff'], canyon: ['#ff8a2a', '#ff4a24'], orbit: ['#3dffd6', '#9a6bff'] }, K: 1.5,
  /* The car in two lights, with its mirror image on the wet floor and turning wheels. */
  car(i, w, h, id) {
    const r = Game.r, [ca, cb] = this.C[id], S = this.S ||= (() => { const s = new THREE.Scene(), L = (c, x, y, z) => { const d = new THREE.DirectionalLight(c, 1); d.position.set(x, y, z); s.add(d); return d; }; s.environment = Game.show.environment; s.userData.l = [L('#fff', 1.5, 6, -4), L('#fff', -6, 2.2, 2.6), L('#fff', 6, 2.0, 3.2)]; return s; })(), l = S.userData.l, lk = LAMP.c.value.clone(); LAMP.c.value.setRGB(0, 0, 0); l[1].color.set(ca).lerp(new THREE.Color("#fff"), .45); l[2].color.set(cb);
    const a = Cars.mine(i, { head: 16, nk: 1.2, fill: .12 }), b = Cars.mine(i, { head: 9, nk: 1, logo: 0, neon: 0, fill: .12 }); a.sh.visible = b.sh.visible = false; b.g.scale.y = -1; S.add(a.g, b.g);
    const c = this.cam ||= new THREE.PerspectiveCamera(30, 1, .1, 60), wide = w / h > 1.45, M = a.M; c.aspect = w / h; c.fov = 21.5; const dz = Math.max(0, M.L - 4.6) * .8; c.position.set(2.9, 1.18, M.nose - 6.3 - dz); c.lookAt(.12, .62, M.nose + 1.5); c.updateProjectionMatrix();
    const t = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: 4 }), t2 = new THREE.WebGLRenderTarget(w, h), q = this.q ||= (() => { const s = new THREE.Scene(), m = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { t: { value: null }, e: { value: 1 } }, vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: 'varying vec2 v;uniform sampler2D t;uniform float e;void main(){vec4 c=texture2D(t,v);vec3 x=c.rgb/max(c.a,.001)*e;x=(x*(2.51*x+.03))/(x*(2.43*x+.59)+.14);float l=dot(x,vec3(.3,.59,.11));x=mix(vec3(l),x,1.2);gl_FragColor=vec4(pow(clamp(x,0.,1.),vec3(1./2.2)),c.a);}' }), o = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m); o.frustumCulled = false; s.add(o); return { s, m, c: new THREE.Camera() }; })();
    const cc = r.getClearColor(new THREE.Color()), al = r.getClearAlpha(), au = r.shadowMap.autoUpdate, px = new Uint8Array(w * h * 4), tmp = document.createElement('canvas'); tmp.width = w; tmp.height = h; const tg = tmp.getContext('2d'), im = tg.createImageData(w, h); r.shadowMap.autoUpdate = false; r.setClearColor(0, 0);
    const shot = (ev, li, e, mir) => { S.environmentIntensity = ev; l.forEach((d, k) => d.intensity = li[k]); a.g.visible = !mir; b.g.visible = !!mir; q.m.uniforms.e.value = e; r.setRenderTarget(t); r.clear(); r.render(S, c); q.m.uniforms.t.value = t.texture; r.setRenderTarget(t2); r.clear(); r.render(q.s, q.c); r.readRenderTargetPixels(t2, 0, 0, w, h, px); for (let y = 0; y < h; y++) im.data.set(px.subarray((h - 1 - y) * w * 4, (h - y) * w * 4), y * w * 4); tg.putImageData(im, 0, 0); };
    const turn = LITE ? 4 : 6, make = (ev, li, e, n) => { const o = document.createElement('canvas'); o.width = w; o.height = h; const g = o.getContext('2d'); for (let k = 0; k < n; k++) { Cars.spin(a, k ? M.R * 1.256 / turn : 0, .10, 1); shot(ev, li, e); g.globalCompositeOperation = k ? 'source-atop' : 'source-over'; g.globalAlpha = k ? 1 / (k + 1) : 1; g.drawImage(tmp, 0, 0); } return o; };
    const A = make(.34, [.8, .8, 1.3], .72, turn), B = make(.62, [1.7, 1.7, 2.6], .84, 2); shot(.42, [1.1, 1.8, 2], .8, 1); const R = document.createElement('canvas'); R.width = w; R.height = h; { const g = R.getContext('2d'); g.filter = 'blur(1.5px)'; g.drawImage(tmp, 0, 0); g.filter = 'none'; }
    /* where the headlamps and the wheels are on the picture */
    const P = (x, y, z) => { const v = new V3(x, y, z).project(c); return [(v.x * .5 + .5) * 100, (.5 - v.y * .5) * 100]; }, lamps = [P(-M.hw * .74, .56, M.nose + .42), P(M.hw * .74, .56, M.nose + .42)], foot = P(0, 0, M.nose + 1.2);
    r.setRenderTarget(null); r.setClearColor(cc, al); r.shadowMap.autoUpdate = au; S.remove(a.g, b.g); freeCar(a); freeCar(b); t.dispose(); t2.dispose(); LAMP.c.value.copy(lk); return { A, B, R, lamps, foot };
  },
  img: {},
  need(id) { return this.img[id] ||= Promise.all([0, 1].map(v => { const i = new Image(); i.src = `img/g/${id}${v}.webp`; return i.decode().catch(() => 0); })); },
  /* step 1: shut the gates over the menu */
  open(l, id, quick) {
    const e = $('#s-load'), T = this.C[id]; clearTimeout(this._o); this.t0 = performance.now(); this.quick = quick; this.fast = 0; this.n = 0; e.className = 'screen in' + (quick ? ' quick' : ''); e.dataset.w = id; e.style.setProperty('--a', T[0]); e.style.setProperty('--b', T[1]); $('#ldTun').innerHTML = ''; $('#ldCar').innerHTML = ''; $$('#ldSys i').forEach(q => q.className = ''); this.need(id); Sound.play('launch');
    e.onpointerdown = () => { this.fast = 1; };
  },
  /* step 2: fill the screen */
  fill(l, no) {
    const id = WORLDS[l.w].id, w = WORLDS[l.w], tall = View.w < View.h, D = Math.hypot(View.w, View.h), K = this.K, tun = $('#ldTun'), S0 = D * 2.35; let h = '';
    for (let s = S0, k = 0; s > 46; s /= K, k++) h += `<img src="img/g/${id}${k % 2}.webp" alt="" style="width:${s.toFixed(1)}px;height:${s.toFixed(1)}px">`; tun.innerHTML = `<div class="tz">${h}</div>`; $('#ldEye').src = UI.art(l.w, false, l.v);
    const cut = t => [...t].map((c, i) => c === ' ' ? ' ' : `<i style="--i:${i}">${esc(c)}</i>`).join(''), nm = tr(l.name); $('#ldName').innerHTML = nm.split(' ').map(q => `<span>${cut(q)}</span>`).join(' '); $('#ldName').setAttribute('aria-label', nm); $('#ldName').style.setProperty('--m', Math.max(8, nm.length)); $('#ldName').style.setProperty('--n', Math.max(7, ...nm.split(' ').map(q => q.length)));
    $('#ldWorld').innerHTML = `${ico(skyIco(l))}<b>${tr(w.name)}</b><span>${tr(TIMES[id][l.v].name)}</span>`; $('#ldNo').textContent = no; $('#ldKind').innerHTML = `${ico(l.mode)}<b>${tr(MODE_NAME[l.mode] || 'Street race')}</b>`;
    const goal = l.mode === 'team' ? tr('You and 5 against 6') : l.mode === 'tour' ? tr('Drive as far as you can') : l.mode === 'test' ? '' : finishText(l), chip = [[ico('road'), l.mode === 'tour' ? tr('Endless') : l.sp === 'drag' ? tr(distName(l.dist)) : kmOf(l)], l.rivals > 1 ? [ico('race'), tr('{n} rivals', { n: l.rivals })] : 0, l.pay ? [coinI, nf(l.pay)] : 0].filter(Boolean); $('#ldGoal').innerHTML = `${goal ? `<p>${goal}</p>` : ''}<ul>${chip.map(([a, b]) => `<li>${a}${b}</li>`).join('')}</ul>`;
    const c = Save.car; $('#ldStat').innerHTML = `<h3>${CARS[c].name}<em>${esc(Me.get().name)}</em></h3>` + UPS.map(([k, n], i) => `<div style="--v:${Math.min(1, carStat(c, k) / 1.1).toFixed(3)};--i:${i}"><span>${tr(n)}</span><b><i></i></b></div>`).join('');
  },
  paint(id) {
    const tall = View.w < View.h, b = $('#ldCar'), W = tall ? 940 : 1080, H = tall ? 620 : 640; b.innerHTML = ''; try { const o = this.car(Save.car, W, H, id); o.R.className = 'xr'; o.A.className = 'xa'; o.B.className = 'xb'; const s = document.createElement('i'); s.className = 'xs'; s.style.left = o.foot[0] + '%'; s.style.top = o.foot[1] + '%'; b.append(s, o.R, o.A, o.B); o.lamps.forEach((p, i) => { const f = document.createElement('i'); f.className = 'xl'; f.style.cssText = `left:${p[0]}%;top:${p[1]}%;--i:${i}`; b.append(f); }); } catch (e) { console.warn(e); }
  },
  on() { $('#s-load').classList.add('on'); },
  /* one more system is ready */
  step(n) { const q = $$('#ldSys i'); for (let i = this.n; i < n && i < q.length; i++) q[i].className = 'ok'; this.n = Math.max(this.n, n); $('#ldBar').style.transform = `scaleX(${n / 4})`; },
  wait(ms) { const T = this.t0 + ms; return new Promise(ok => { const f = () => { const n = performance.now(); if (n >= T || (this.fast && n > this.t0 + 1500)) ok(); else setTimeout(f, 40); }; f(); }); },
  /* step 3: the car shoots past the camera and the race appears behind it */
  async go() { const e = $('#s-load'); try { for (const a of e.getAnimations({ subtree: true })) if (a.animationName === 'tz' || a.animationName === 'stk') a.updatePlaybackRate ? a.updatePlaybackRate(3.6) : a.playbackRate = 3.6; } catch (x) { } Sound.play('blast'); buzz([20, 30, 60]); e.classList.add('go'); await new Promise(r => setTimeout(r, 430)); },
  bye() { const e = $('#s-load'); e.hidden = false; e.classList.add('bye'); e.onpointerdown = null; clearTimeout(this._o); this._o = setTimeout(() => this.clear(), 520); },
  clear() { const e = $('#s-load'); clearTimeout(this._o); if (document.body.dataset.screen !== 'load') { e.hidden = true; $('#ldTun').innerHTML = ''; $('#ldCar').innerHTML = ''; } e.classList.remove('in', 'on', 'go', 'bye'); }
};
Object.assign(ZH, { 'Tyres': '輪胎', 'Track': '賽道', 'Endless': '無盡', 'You and 5 against 6': '你和5位隊友對戰6人', 'Drive as far as you can': '盡你所能開得更遠' });
