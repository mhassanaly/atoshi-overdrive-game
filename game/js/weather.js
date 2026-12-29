/* Weather that behaves: rain that comes and goes, stops under a roof, wets the road slowly, splashes on asphalt and cars, spray behind every wheel, fans of water from deep puddles, eyes that adapt to tunnels. Looks and feel only: no race rule is changed here. */
'use strict';
const Wx = {
  NC: 6, NP: 4, ri: 0, wk: 1, ex: 1, lens: 0, wind: 0, hz: 0,
  /* Shared with the road: roofs (from, to), deep puddles (s, x, half length, half width). */
  u: { cv: { value: Array.from({ length: 6 }, () => new THREE.Vector2(-9, -9)) }, px: { value: Array.from({ length: 4 }, () => new THREE.Vector4(-999, 0, 1, 1)) } },
  /* Before the road is laid. */
  plan(W) {
    const R = W.roofs = W.tunnels.map(t => ({ a: t[0], b: t[1], h: 9.6, wide: 1 })); W.pools ||= []; for (const [a, b, h] of W.covers || []) R.push({ a, b, h, wide: b - a > 20 ? 1 : 0 });
    const w = R.filter(q => q.wide); this.u.cv.value.forEach((v, i) => w[i] ? v.set(w[i].a, w[i].b) : v.set(-9, -9)); this.u.px.value.forEach((v, i) => W.pools[i] ? v.set(...W.pools[i]) : v.set(-999, 0, 1, 1));
  },
  /* Small roofs that rain also respects: footbridges and railway bridges. */
  late(W) { if (W.id === 'city') for (let s = 420; s < W.level.len - 100; s += 540) if (!W.inTunnel(s, 40)) W.roofs.push({ a: s - 4.9, b: s + 4.9, h: 14 }); if (W.scn) for (const q of W.scn.rail) W.roofs.push({ a: q.s - 4.6, b: q.s + 4.6, h: 12.5 }); W.roofs.sort((a, b) => a.a - b.a); },
  dry(W, s) { let k = 0; for (const r of W.roofs) if (r.wide) k = Math.max(k, smooth(r.a - 2, r.a + 16, s) * (1 - smooth(r.b - 16, r.b + 2, s))); return k; },
  roof(W, s) { return W.roofs.some(r => s > r.a && s < r.b); },
  /* How hard it rains at this point of the race, and how wet the road is. */
  plot(W, s) {
    const L = W.L, k = clamp(s / W.level.len, 0, 1), m = W.level.mode; if (L.rainAt) return L.rainAt(s); if (!L.drops) return [0, 1]; if (m === 'drag' || Game.demo) return [1, 1]; const g = .5 + .5 * Math.sin(s / 260 + W.level.len);
    if (L.storm) { const q = .66 + .34 * smooth(.06, .40, k); return [q * (.88 + .12 * g), .90 + .10 * smooth(.05, .4, k)]; }
    const q = 1 - .94 * smooth(.52, .74, k); return [q * (.80 + .20 * g), 1 - .40 * smooth(.62, 1, k)];
  },
  /* The same puddle picture that the road shader uses, for the wheels. */
  mask() { if (this.md) return this.md; const t = Tex.get('tex/road_d.webp'), im = t && t.image; if (!im || !(im.width || im.naturalWidth)) return null; const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0, 256, 256); const d = g.getImageData(0, 0, 256, 256).data, o = new Uint8Array(65536); for (let i = 0; i < 65536; i++) o[i] = d[i * 4 + 1]; return this.md = o; },
  g(u, v) { const m = (a) => ((a % 1) + 1) % 1; return this.md[(255 - (m(v) * 255 | 0)) * 256 + (m(u) * 255 | 0)] / 255; },
  /* Water under a wheel: [depth 0..1, is it a deep pool]. */
  water(W, s, x) {
    const wet = (W.L.wet || 0) * this.wk * (1 - .86 * this.dry(W, s)); if (wet < .2 || !this.mask()) return [0, 0]; const u = x / 22 + .5, v = s / 24; let p = this.g(u, v) * .62 + this.g(u * .7 + .13, v * .41 + .2) * .62, big = 0;
    for (const q of W.pools) { const a = (s - q[0]) / q[2], b = (x - q[1]) / q[3], e = Math.exp(-(a * a + b * b) * 1.4); p += .36 * e; big = Math.max(big, smooth(.35, .7, e)); }
    return [smooth(0, .075, p - lerp(.86, .585, wet)), big];
  },
  /* Splashes on the road: each one lives for a moment, then lands somewhere else. */
  build(W) {
    this.W = W; this.lens = 0; this.ex = 1; this.of = new V3(); const L = W.L; [this.ri, this.wk] = this.plot(W, 40); this.v0 = new V3(...L.streak.slice(0, 3)); W.splash = null; W.carSp = null; if ((this.fan = null, Save.quality === 'low' || Game.low || !(L.drops || L.rainAt))) return;
    const n = Math.round((LITE ? 150 : 300) * GFX.k('spl')), mk = (n, base) => { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-.5, 0, 0, .5, 0, 0, .5, 1, 0, -.5, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('b', new THREE.InstancedBufferAttribute(base, 4)); g.instanceCount = n; return g; }, r = rng(31), a = new Float32Array(n * 4); for (let i = 0; i < n; i++) a.set([r(), r(), r(), .7 + r() * .9], i * 4);
    this.su = { t: TIME, C: { value: new V3() }, F: { value: new V3() }, R: { value: new V3() }, U: { value: new V3() }, k: { value: 1 }, cl: this.cl, hp: HEAD.p, hd: HEAD.d, c: { value: new THREE.Color(L.streak[4]) } };
    const frag = 'varying vec2 v;varying float T,A;uniform vec3 c;void main(){vec2 p=vec2(v.x*2.-1.,v.y);float R=.25+.65*T;float ring=smoothstep(.16,.0,abs(length(vec2(p.x,(p.y-.12)*3.4))-R))*smoothstep(.75,.0,p.y);float col=smoothstep(.10,.0,abs(p.x))*smoothstep(1.-T*.4,.1,p.y)*(1.-T);float sp=smoothstep(.07,.0,length(vec2(abs(p.x)-R*.8,p.y-.35-.45*T*(1.-T)*2.)))*1.2;gl_FragColor=vec4(c*(ring*.75+col*.8+sp)*(1.-T)*A,0.);}';
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, side: THREE.DoubleSide, uniforms: this.su, fragmentShader: frag,
      vertexShader: 'attribute vec4 b;uniform float t,k;uniform vec3 C,F,R,U,hp,hd;uniform vec3 cl[3];varying vec2 v;varying float T,A;float h(float n){return fract(sin(n*12.9898)*43758.5453);}void main(){v=position.xy+vec2(.5,0.);float q=t*b.w*3.4+b.x*17.;T=fract(q);float id=floor(q)+b.y*91.;float a=h(id)*54.-7.,x=(h(id+.37)-.5)*30.;vec3 p=C+F*a+R*x+U*.012;float s=step(b.z,k);for(int i=0;i<3;i++)s*=1.-step(cl[i].x,a)*step(a,cl[i].y);vec3 h2=p-hp;float z=dot(h2,hd),o=dot(h2,cross(hd,vec3(0.,1.,0.)));float w=(.10+.17*T)*(.7+h(id+.7)*.7);vec4 m=viewMatrix*vec4(p,1.);A=s*smoothstep(1.5,4.,-m.z)*smoothstep(52.,14.,-m.z)*(.42+1.5*step(0.,z)*exp(-o*o/(2.+z*z*.05))*exp(-z*.04));m.xyz+=vec3(position.x*w*1.7,position.y*w*1.1,0.)*s;gl_Position=projectionMatrix*m;}' });
    const o = W.splash = new THREE.Mesh(mk(n, a), m); o.frustumCulled = false; o.renderOrder = 3; W.noRef.push(o); W.scene.add(o);
    this.frag = frag; this.mk = mk; this.fans(W);
  },
  /* Drops that burst on the roof, the bonnet and the wing of the player's car. */
  car(W, car) {
    if (!W.splash || !car.shell) return; const g = car.shell.geometry, P = g.attributes.position, N = g.attributes.normal, r = rng(8), n = LITE ? 34 : 60, a = new Float32Array(n * 4); if (!P || !N) return; let k = 0; for (let i = 0; i < 9000 && k < n; i++) { const j = r() * P.count | 0; if (N.getY(j) < .72 || P.getY(j) < .5) continue; a.set([P.getX(j), P.getY(j) + .004, P.getZ(j), r()], k++ * 4); } if (!k) return;
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, uniforms: { t: TIME, k: { value: 1 }, c: { value: new THREE.Color(W.L.streak[4]).multiplyScalar(.62) } }, fragmentShader: this.frag, vertexShader: 'attribute vec4 b;uniform float t,k;varying vec2 v;varying float T,A;void main(){v=position.xy+vec2(.5,0.);float q=t*(4.+b.w*3.)+b.w*31.;T=fract(q);float on=step(fract(sin(floor(q)*7.13+b.w*91.)*431.7),.55*k);vec4 m=modelViewMatrix*vec4(b.xyz,1.);float w=(.035+.075*T)*on;A=on;m.xy+=vec2(position.x*w*1.6,position.y*w);gl_Position=projectionMatrix*m;}' });
    const o = W.carSp = new THREE.Mesh(this.mk(k, a), m); o.frustumCulled = false; o.renderOrder = 5; W.noRef.push(o); car.shell.add(o);
  },
  cl: { value: [new V3(-999, -999, 0), new V3(-999, -999, 0), new V3(-999, -999, 0)] },
  /* Every frame. */
  step(G, dt) {
    const W = G.world, p = G.p, L = W.L, T = W.track; if (this.W !== W) return; const [ri, wk] = this.plot(W, p.s), race = G.state === 'race'; this.ri = damp(this.ri, ri, .9, dt); this.wk += clamp(wk - this.wk, -dt * .05, dt * .08);
    const under = this.roof(W, p.s), f = T.at(p.s);
    /* Roofs near the car, for rain and splashes, measured along the road. */
    let n = 0; for (const r of W.roofs) if (r.b > p.s - 60 && r.a < p.s + 90 && n < 3) this.cl.value[n++].set(r.a - p.s, r.b - p.s, r.h); while (n < 3) this.cl.value[n++].set(-999, -999, 0);
    /* Wind comes in gusts and pushes the drops sideways. */
    this.wind = damp(this.wind, (L.storm ? 15 : 7) * (Math.sin(G.time * .31) * .6 + Math.sin(G.time * .83 + 2) * .4), 1.2, dt); const RU = W.rainU, v = RU.v.value; v.copy(this.v0); if (L.drops || L.rainAt) v.x += this.wind; this.of.addScaledVector(v, dt); this.of.x %= 600; this.of.y %= 400; this.of.z %= 600; RU.of.value.copy(this.of); RU.ri.value = L.drops || L.rainAt ? this.ri : 1; RU.P.value.copy(f.p); RU.F.value.copy(f.F);
    const U = W.roadU; if (U && U.wet) { U.wet.value = (L.wet || 0) * this.wk; U.rain.value = this.ri; }
    if (W.splash) { const q = this.su; q.C.value.copy(f.p); q.F.value.copy(f.F); q.R.value.copy(f.R); q.U.value.copy(f.U); q.k.value = this.ri; W.splash.visible = this.ri > .04; } if (W.carSp) { W.carSp.material.uniforms.k.value = under ? 0 : this.ri; W.carSp.visible = !under && this.ri > .04 && G.camMode < 2; }
    /* Eyes need a moment: dark at first in a tunnel, dazzled at the exit. */
    const deep = W.roofs.some(r => r.wide && p.s > r.a + 6 && p.s < r.b - 4), want = Save.quality === 'low' ? 1 : deep ? (L.night ? .93 : 1.34) : 1; this.ex = damp(this.ex, want, want > this.ex ? 1.0 : 1.7, dt);
    this.lens = damp(this.lens, 0, .8, dt);
    if (Save.quality !== 'low' && !G.low && (race || G.state === 'done' || G.demo)) { this.spray(G, p, dt, 1); for (const e of G.ents) if (!e.dead && e.car.g.visible) { const d = e.s - p.s; if (d > -14 && d < (LITE ? 95 : 150)) this.spray(G, e, dt, 0); } if (!LITE) for (const e of G.traffic) { const d = e.s - p.s; if (!e.fly && d > -6 && d < 80) this.spray(G, e, dt * .5, 0); } }
    if (this.fan) for (const m of this.fan) { const e = m.e, u = m.material.uniforms; if (!e || G.time - u.t1.value > 1) { m.visible = false; m.e = null; continue; } const f = T.at(e.s); u.t.value = G.time; u.C.value.copy(f.p).addScaledVector(f.R, e.x).addScaledVector(f.F, .9); u.F.value.copy(f.F); u.R.value.copy(f.R); u.U.value.copy(f.U); u.v.value = e.v; m.visible = !(e.y > .3); }
    this.haze(G, dt);
  },
  /* A sheet of water thrown up by the wheels: every point flies on its own path from the moment the tyre hit it. */
  fans(W) {
    const NX = LITE ? 22 : 34, NY = LITE ? 9 : 14, P = [], I = []; for (const sd of [-1, 1]) { const b = P.length / 3; for (let i = 0; i <= NX; i++) for (let j = 0; j <= NY; j++) { P.push(i / NX, j / NY, sd); if (i < NX && j < NY) { const k = b + i * (NY + 1) + j; I.push(k, k + 1, k + NY + 1, k + 1, k + NY + 2, k + NY + 1); } } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); this.fan = [];
    for (let n = 0; n < (LITE ? 4 : 7); n++) { const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { t: { value: 0 }, t0: { value: -9 }, t1: { value: -9 }, C: { value: new V3() }, F: { value: new V3() }, R: { value: new V3() }, U: { value: new V3() }, v: { value: 0 }, K: { value: 1 }, c: { value: new THREE.Color() }, a0: { value: 1 } },
      vertexShader: 'uniform float t,t0,t1,v,K;uniform vec3 C,F,R,U;varying vec2 q;varying float a,h;void main(){float T=position.x*.95,w=position.y,s=position.z,e=t-T;float o=mix(2.6,13.5,w)*K,u=mix(9.2,2.0,w*w)*K;float y=u*T-6.6*T*T;a=smoothstep(t0,t0+.03,e)*(1.-smoothstep(t1,t1+.05,e))*step(-.05,y)*(1.-smoothstep(.45,.95,T));h=y;q=vec2(w,e);vec3 p=C-F*(v*.20*T)+R*s*(.95+o*T)+U*max(y,.02);vec4 m=viewMatrix*vec4(p,1.);a*=smoothstep(1.6,5.,-m.z);gl_Position=projectionMatrix*m;}',
      fragmentShader: 'uniform vec3 c;uniform float t,a0;varying vec2 q;varying float a,h;float H(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(H(i),H(i+vec2(1,0)),f.x),mix(H(i+vec2(0,1)),H(i+1.),f.x),f.y);}void main(){float T=clamp(t-q.y,0.,1.);float br=n(vec2(q.x*5.+3.,q.y*9.));float k=n(vec2(q.x*34.,q.y*64.))*.45+n(vec2(q.x*90.,q.y*170.))*.35+n(vec2(q.x*210.,q.y*380.))*.20;float ed=smoothstep(0.,.12,q.x)*smoothstep(1.,.62,q.x)*(.45+.8*br);float A=smoothstep(.30+T*.30,.62+T*.34,k)*ed*a*mix(.80,.42,smoothstep(0.,.45,T));float veil=ed*a*.21*smoothstep(.55,.05,T);vec2 dc=vec2(q.x*85.,q.y*150.),di=floor(dc),df=fract(dc)-.5;float dr=step(.80,H(di))*smoothstep(.32,.08,length(df+(vec2(H(di+3.),H(di+7.))-.5)*.4))*a*ed;float al=clamp(A+veil,0.,1.);gl_FragColor=vec4(c*(A*(.45+.8*k)+veil*.8+dr*.75)*a0,al*a0*.85);}' })); m.frustumCulled = false; m.visible = false; m.renderOrder = 4; W.noRef.push(m); W.scene.add(m); this.fan.push(m); }
  },
  /* Water from the back wheels. More speed, more water, more spray. */
  spray(G, e, dt, me) {
    if ((e.y || 0) > .12 || e.v < 14) { e._w = 0; return; } const W = G.world, L = W.L, wet = (L.wet || 0) * this.wk * (1 - .86 * this.dry(W, e.s)); if (wet < .28) { e._w = 0; return; }
    const F = this._F ||= new V3(), R = this._R ||= new V3(), f = W.track.at(e.s); this._P ||= new V3(); F.copy(f.F); R.copy(f.R); const v = clamp((e.v - 12) / 72, 0, 1.25), c = L.fogC, lit = e.s > G.p.s + 2 && e.s < G.p.s + 46 && L.night ? Math.exp(-((e.x - G.p.x) ** 2) / 26) * clamp(1.2 - (e.s - G.p.s) / 46, 0, 1) : 0, b = (c.r + c.g + c.b) / 3, m = L.night ? b * .8 + .13 + lit * .42 : b * .9 + .06, col = [lerp(c.r, m, .72), lerp(c.g, m, .72), lerp(c.b, m * 1.05, .72)], fx = G.fx, rnd = Math.random; let deep = 0, big = 0;
    for (const sd of [-1, 1]) {
      const [d, bg] = this.water(W, e.s, e.x + sd * .82); if (d > .3) deep++; big = Math.max(big, bg); const rate = (me ? 24 : 21) * v * v * wet * (1 + d * 1.6) * GFX.k('fx'); let k = rate * dt + (e['_q' + sd] || 0); while (k > 1) { k--; const q = W.track.pos(e.s - 1.6 - rnd() * .8, e.x + sd * (.72 + rnd() * .25), .14, this._P ||= new V3()), j = e.v * (.62 + rnd() * .16); fx.emit(q.x, q.y, q.z, F.x * j + R.x * sd * rnd() * 2.2 + (rnd() - .5) * 1.6, 1.3 + rnd() * 2.4 * v, F.z * j + R.z * sd * rnd() * 2.2 + (rnd() - .5) * 1.6, .45 + rnd() * .35, .55 + .35 * v, col, { grow: 2.9, a: (me ? .12 : .15) + d * .03, drag: .5 }); } e['_q' + sd] = k;
    }
    /* A wheel that enters deep water throws a fan to both sides. */
    const now = G.time; if (this.fan && e.v > 22 && deep) { let m = this.fan.find(q => q.e === e && q.material.uniforms.t1.value > now - .07); const K = big > .3 ? 1 : .42; if (m && (K < 1 || m.K === 1)) { m.material.uniforms.t1.value = now; m.material.uniforms.K.value = Math.max(m.material.uniforms.K.value, K * (.62 + .38 * v)); } else if (K === 1 || Math.abs(e.s - G.p.s) < 60) { /* small puddles never take the last places, deep water always gets one */ m = this.fan.find((q, i) => !q.e && (K === 1 || i < this.fan.length - 2)) || (K === 1 && this.fan.find(q => q.K < 1)); if (m) { m.e = e; m.K = K; const u = m.material.uniforms; u.t0.value = u.t1.value = now; u.K.value = K * (.62 + .38 * v); u.a0.value = (K === 1 ? 1 : .55) * (me ? .6 : 1); u.c.value.setRGB(col[0] * 1.5 + .06 + lit * .34, col[1] * 1.55 + .07 + lit * .37, col[2] * 1.6 + .09 + lit * .41); } } }
    const hit = deep && !(e._w > 0) && now - (e._wt || -9) > .32; e._w = deep; if (hit || (big > .45 && now - (e._wf || -9) > .05)) { e._wt = now; e._wf = now; const K = big > .45 ? 1 : .30, N = Math.max(2, Math.round((LITE ? 3 : 5) * K * GFX.k('fx'))); if (e.v > 24) for (const sd of [-1, 1]) for (let i = 0; i < N; i++) { const a = rnd(), q = W.track.pos(e.s + 1.1 - rnd() * 2.2, e.x + sd * 1.0, .08, this._P), o = (4 + a * 10) * (.45 + .55 * K) * (.6 + v * .5), up = (2.2 + rnd() * 5.6) * (.45 + .55 * K) * (.55 + v * .5), j = e.v * (.72 + rnd() * .2), dl = big > .45 && rnd() < .30; fx.emit(q.x, q.y, q.z, F.x * j + R.x * sd * o, up, F.z * j + R.z * sd * o, .5 + rnd() * .5, dl ? .06 + rnd() * .07 : .30 + rnd() * .5 * K, dl ? [col[0] * 1.8 + .2, col[1] * 1.9 + .22, col[2] * 2 + .25] : [col[0] * 1.25 + .03, col[1] * 1.3 + .035, col[2] * 1.35 + .04], dl ? { add: 1, g: 15, drag: .5 } : { grow: 2.1, a: .20 + .06 * K, g: 13, drag: .7 }); }
      if (hit || big > .45 && now - (e._ws || -9) > .5) { e._ws = now; const ds = e.s - G.p.s; Sound.at('splash', clamp((K * .55 + .2) * (me ? .8 : 1.1 - Math.abs(ds) / 70), 0, 1), clamp((e.x - G.p.x) / 7, -.8, .8)); } if (me) { this.lens = Math.max(this.lens, .25 + .35 * K); if (big > .45) G.shake = Math.max(G.shake, .12); } }
    /* Driving through the mist of a rival puts drops on the lens. */
    if (!me && e.s > G.p.s + 3 && e.s < G.p.s + 24 && Math.abs(e.x - G.p.x) < 2.4) this.lens = Math.max(this.lens, .5 * v * wet);
  },
  /* Hot air behind the exhaust while nitro burns. */
  haze(G, dt) { const u = G.fin.uniforms.ht.value, p = G.p, on = p.nOn && G.state === 'race' && G.camMode < 2 && Save.quality !== 'low'; this.hz = damp(this.hz, on ? 1 : 0, on ? 5 : 2.2, dt); if (this.hz < .02 || !p.car) return u.set(0, 0, 0); const v = this._h ||= new V3(); G.T.pos(p.s - 3.4, p.x, p.y + .62, v).project(G.cam); u.set(v.x * .5 + .5, v.y * .5 + .5, v.z < 1 ? this.hz : 0); }
};
