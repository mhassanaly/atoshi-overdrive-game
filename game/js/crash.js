/* Accidents: bent metal where the car was hit, broken pieces on the road, a body that rocks on its springs,
   traffic that slides or rolls with its wheels, and a real crash for the player instead of a blinking car. */
'use strict';
const DENT_V = `uniform vec4 uDm[4];varying float vDm;
  float dh(vec3 p){p=fract(p*vec3(.1031,.1030,.0973)*17.);p+=dot(p,p.yxz+33.33);return fract((p.x+p.y)*p.z);}
  float dn(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(dh(i),dh(i+vec3(1,0,0)),f.x),mix(dh(i+vec3(0,1,0)),dh(i+vec3(1,1,0)),f.x),f.y),mix(mix(dh(i+vec3(0,0,1)),dh(i+vec3(1,0,1)),f.x),mix(dh(i+vec3(0,1,1)),dh(i+vec3(1,1,1)),f.x),f.y),f.z);}
  vec3 dent(vec3 p){vec3 o=vec3(0.);vDm=0.;for(int i=0;i<4;i++){vec4 d=uDm[i];if(d.w<=0.)continue;vec3 e=(p-d.xyz)*vec3(1.,1.25,1.);float r=.34+d.w*1.5,k=exp(-dot(e,e)/(r*r));vec3 n=normalize(vec3(0.,.42,0.)-d.xyz);float a=dn(p*6.5+d.xyz*3.),b=dn(p*15.);o+=(n*(.55+.9*a)+vec3(b-.5,a-.62,b-.5)*.42)*k*d.w*.55;vDm=max(vDm,k*min(1.,d.w*5.));}return p+o;}`;
const DENT_F = `varying float vDm;float dq(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}`;
/* Puts the bent metal into a car paint. */
const dentShader = (s, U, far) => {
  s.uniforms.uDm = U; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + DENT_V).replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed=dent(transformed);');
  s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + DENT_F).replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>' ).replace('#include <lights_physical_fragment>', `if(vDm>.04){vec3 fn=normalize(cross(dFdx(vViewPosition),dFdy(vViewPosition)));if(dot(fn,normal)<0.)fn=-fn;float k=smoothstep(.04,.45,vDm);normal=normalize(mix(normal,fn,k*.42));${far ? '' : 'float hx=(abs(vN0.x)>.6?vP.z:vP.x),hy=vP.y+hx*.13,ro=floor(hy*170.),of=dq(vec2(ro,3.)),ln=smoothstep(.5,.12,abs(fract(hy*170.)-.5)),sg=step(.60,dq(vec2(ro,floor(hx*(1.2+of*2.)+of*9.))));float sc=ln*sg*smoothstep(.12,.55,vDm)*(1.-smoothstep(.004,.012,fwidth(hy)));diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.34,.34,.36),sc*.28);float bz=smoothstep(.45,.95,vDm+(dq(floor(vP.zy*90.))-.5)*.12);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.05,.05,.055),bz*.55);'}diffuseColor.rgb*=1.-k*.38;roughnessFactor=mix(roughnessFactor,max(roughnessFactor,.55),k);}\n#include <lights_physical_fragment>`);
  if (!far) s.fragmentShader = s.fragmentShader.replace('material.clearcoat*=', 'material.clearcoat*=(1.-smoothstep(.1,.6,vDm)*.8);material.clearcoat*=');
};
const newDents = () => ({ value: [0, 1, 2, 3].map(() => new THREE.Vector4(0, 0, 0, 0)) });
Object.assign(Game, {
  /* A hit on a car. lx, lz: place on the car in metres (right, back), k: strength 0 to 1. */
  dent(e, lx, lz, k, ly = .52) {
    const c = e.car; if (!c || !c.dents) return; const M = c.M, D = c.dents.value, x = clamp(lx, -M.hw, M.hw), z = clamp(lz, M.nose + .05, M.tail - .05), w = .05 + .21 * clamp(k, 0, 1); let b = D.find(d => d.w > 0 && Math.hypot(d.x - x, d.z - z) < .55) || D.find(d => d.w <= 0) || D.reduce((a, d) => d.w < a.w ? d : a); b.set(x, ly, z, Math.min(.30, Math.max(b.w > 0 && Math.hypot(b.x - x, b.z - z) < .55 ? b.w + w * .45 : w, w)));
  },
  fix(e) { if (e.car && e.car.dents) e.car.dents.value.forEach(d => d.set(0, 0, 0, 0)); },
  /* The body rocks on its springs and the nose turns away from the hit. */
  jolt(e, roll, pitch, turn) { e.jr = clamp((e.jr || 0) + roll, -4, 4); e.jp = clamp((e.jp || 0) + pitch, -3, 3); e.js = clamp((e.js || 0) + turn, -9, 9); },
  rock(e, dt) { if (!dt) return; dt = Math.min(dt, .04); e.r1 = e.r1 || 0; e.p1 = e.p1 || 0; e.jr = (e.jr || 0) + (-e.r1 * 170 - (e.jr || 0) * 8.5) * dt; e.r1 = clamp(e.r1 + e.jr * dt, -.2, .2); e.jp = (e.jp || 0) + (-e.p1 * 190 - (e.jp || 0) * 9.5) * dt; e.p1 = clamp(e.p1 + e.jp * dt, -.13, .13); if (e.js || Math.abs(e.sp2 || 0) > .001) { e.js = (e.js || 0) + (-(e.sp2 || 0) * 17 - (e.js || 0) * 5.2) * dt; e.sp2 = (e.sp2 || 0) + e.js * dt; } },
  /* Rolling cars turn round their middle, together with the wheels, and never sink into the road. */
  roll(e) {
    const g = e.car.g, f = e.fly, q = this._rq ||= new THREE.Quaternion(), E = this._re ||= new THREE.Euler(), v = this._rv ||= new V3(), u = this._ru ||= new V3(), M = e.car.M; q.setFromEuler(E.set(f.a, 0, f.b, 'ZXY')); u.set(0, 1, 0); const h = .62; let low = 0; for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) { v.set(x * M.hw * .92, y * h * .92, z * M.L * .44).applyQuaternion(q); low = Math.min(low, v.y); } v.set(0, h, 0).applyQuaternion(q).multiplyScalar(-1); v.y += Math.max(h, -low * (1 - smooth(0, .9, e.y)) + h * smooth(0, .9, e.y)); g.position.add(v.applyQuaternion(g.quaternion)); g.quaternion.multiply(q); e.car.sh.visible = Math.abs(f.a) + Math.abs(f.b) < .25 && e.y < 3;
  },
  /* A crashed car in the air or on its roof: falls, bounces a little, scrapes and stops. */
  tumble(e, dt, sf = 1) {
    const f = e.fly; f.vy -= 23 * dt; e.y += f.vy * dt; if (e.y <= 0) { e.y = 0; if (f.vy < -2.5) { const k = clamp(-f.vy / 9, .2, 1); if (Math.abs(e.s - this.p.s) < 160) { this.scrap(e, 0, 0, 3 + k * 5 | 0); this.dent(e, (Math.random() - .5) * 2, (Math.random() - .5) * 4, k * .8, Math.random() * .5 + .5); if (Math.abs(e.s - this.p.s) < 60) Sound.play('land'); } f.vy *= -.28; } else f.vy = 0; const s = Math.exp(-2.1 * dt); f.rx *= s * s * s; f.rz *= s; f.a = damp(f.a, 0, 7, dt); if (Math.abs(f.rz) < 2.4) { const to = (v, n) => Math.round(v / n) * n; f.b = damp(f.b, to(f.b, Math.PI), 5, dt); } if (e.v > 7 && Math.random() < dt * 40 && Math.abs(e.s - this.p.s) < 120) this.scrape(e); }
    f.a += f.rx * dt; f.b += f.rz * dt; if (f.w) { f.w *= Math.exp(-1.2 * dt); e.yaw = (e.yaw || 0) + f.w * dt; }
  },
  scrape(e) { const q = this.T.pos(e.s + (Math.random() - .5) * 3, e.x + (Math.random() - .5) * 1.4, .1, this._sv2 ||= new V3()), F = this.T.f.F; for (let i = 0; i < 3; i++) this.fx.emit(q.x, q.y, q.z, F.x * e.v * (.5 + Math.random() * .4) + (Math.random() - .5) * 5, 1 + Math.random() * 3.5, F.z * e.v * (.5 + Math.random() * .4) + (Math.random() - .5) * 5, .25 + Math.random() * .35, .13, [3.6, 2, .7], { add: 1, g: 19 }); },
  /* ---- Broken pieces: paint, black plastic, glass and lamps ---- */
  bits(S) {
    const N = LITE ? 36 : 72, g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-.5, 0, -.4, .45, .06, -.5, .5, 0, .35, -.3, .10, .5, 0, .16, 0], 3)); g.setIndex([0, 4, 1, 1, 4, 2, 2, 4, 3, 3, 4, 0, 0, 1, 2, 0, 2, 3]); const n = g.toNonIndexed(); n.computeVertexNormals(); g.dispose(); const m = this.scr = new THREE.InstancedMesh(n, new THREE.MeshStandardMaterial({ roughness: .35, metalness: .35, side: THREE.DoubleSide }), N); m.frustumCulled = false; m.count = N; for (let i = 0; i < N; i++) { m.setColorAt(i, new THREE.Color('#111')); m.setMatrixAt(i, new THREE.Matrix4().makeScale(0, 0, 0)); } S.add(m); this.sc2 = Array.from({ length: N }, () => ({ t: 0 })); this.sci = 0;
  },
  scrap(e, lx, lz, n) {
    if (!this.scr || Save.quality === 'low' && n > 5) n = Math.min(n, 5); if (!this.scr) return; const pc = e.me ? carPaint(Save.car) : e.car.spec.paint || e.car.paintM.userData.u.paint.value, C = [pc, '#0c0d11', '#1a1c22', pc, '#dfe9f5']; for (let i = 0; i < n; i++) { const k = this.sci = (this.sci + 1) % this.sc2.length, o = this.sc2[k], z = i < 2 && n > 7 ? .42 : .07 + Math.random() * .17; Object.assign(o, { t: 2.2 + Math.random() * 1.4, s: e.s - lz + (Math.random() - .5) * .8, x: e.x + lx + (Math.random() - .5) * .8, y: e.y + .25 + Math.random() * .6, vs: e.v * (.55 + Math.random() * .5), vx: lx * 2.2 + (Math.random() - .5) * 9, vy: 1.5 + Math.random() * 5, a: Math.random() * 6, b: Math.random() * 6, wa: (Math.random() - .5) * 26, wb: (Math.random() - .5) * 26, z, zz: z * (.35 + Math.random() * .9) }); this.scr.setColorAt(k, (this._sc3 ||= new THREE.Color()).set(C[Math.random() * 5 | 0])); } this.scr.instanceColor.needsUpdate = true;
  },
  scrapStep(dt) {
    const m = this.scr; if (!m) return; const o = this._so ||= new THREE.Object3D(); let on = 0; this.sc2.forEach((q, i) => { if (q.t <= 0) return; on = 1; q.t -= dt; q.vy -= 20 * dt; q.y += q.vy * dt; q.s += q.vs * dt; q.x = clamp(q.x + q.vx * dt, -10.8, 10.8); if (q.y < .03) { q.y = .03; q.vy = q.vy < -1.5 ? -q.vy * .36 : 0; const k = Math.exp(-3.2 * dt); q.vs *= k; q.vx *= k; q.wa *= k * k; q.wb *= k * k; if (!q.vy) { q.a = damp(q.a, Math.round(q.a / Math.PI) * Math.PI, 9, dt); q.b = damp(q.b, Math.round(q.b / Math.PI) * Math.PI, 9, dt); } } q.a += q.wa * dt; q.b += q.wb * dt; this.T.put(o, Math.max(0, q.s), q.x, q.y, q.b * .3, q.a, q.b); const z = q.t < .3 ? Math.max(0, q.t / .3) : 1; o.scale.set(q.z * z, q.z * z, q.zz * z); o.updateMatrix(); m.setMatrixAt(i, o.matrix); }); if (on) m.instanceMatrix.needsUpdate = true;
  },
  /* Everything that a hard touch does: bent metal, pieces, sparks, rocking. side -1 left, 1 right, 0 front. */
  impact(e, lx, lz, k) {
    const sx = Math.abs(lx) > .55 ? Math.sign(lx) : 0, near = Math.abs(e.s - this.p.s) < 140; this.dent(e, lx, lz, k); if (near) this.scrap(e, lx, lz, Math.round(3 + k * 13)); this.jolt(e, sx * k * 2.8 + lx * k, lz < 0 ? k * 1.9 : -k * 1.6, (lz < 0 ? -1 : 1) * (lx || (Math.random() - .5)) * k * 3.6);
    if (near) { const q = this.T.pos(e.s - lz, e.x + lx, e.y + .5, this._iv ||= new V3()), F = this.T.f.F, v = e.v; for (let i = 0; i < 6 + k * 16; i++) this.fx.emit(q.x, q.y, q.z, F.x * v * (.6 + Math.random() * .4) + (Math.random() - .5) * 13, 1 + Math.random() * 6, F.z * v * (.6 + Math.random() * .4) + (Math.random() - .5) * 13, .2 + Math.random() * .45, .10 + Math.random() * .10, [3.6, 2.1 + Math.random() * .6, .8], { add: 1, g: 20 }); for (let i = 0; i < 2 + k * 5; i++) this.fx.emit(q.x, q.y, q.z, F.x * v * .8 + (Math.random() - .5) * 4, 1 + Math.random() * 1.5, F.z * v * .8 + (Math.random() - .5) * 4, .7 + Math.random() * .5, .7, [.30, .29, .30], { grow: 2.6, a: .26 }); }
  },
  /* A car of the traffic was hit from behind at closing speed c. */
  hitTraffic(t, dx, c, hard) {
    const sd = Math.sign(dx || 1), p = this.p, k = clamp((c - 10) / 55, .15, 1); this.impact(t, clamp(-dx * .55, -.8, .8), t.half * .95, k); t.s = Math.max(t.s, p.s + t.half + 2.35); if (hard && c > 44) { t.fly = { vy: 3.2 + k * 3.4, rx: -(.25 + Math.random() * .4), rz: -sd * (3.2 + Math.random() * 2.2), a: 0, b: 0, w: sd * 1.2 }; t.v = p.v * .74; t.vx = sd * (3.5 + Math.random() * 3); } else { t.fly = { vy: 0, rx: 0, rz: 0, a: 0, b: 0, w: sd * (1.4 + 3.2 * k) * (hard ? 1 : 1.25), g: 1 }; t.v = lerp(t.v, p.v, .62); t.vx = sd * (3 + 4 * k); }
  },
  trafficFly(t, dt) {
    const f = t.fly; if (f.g) { t.yaw = (t.yaw || 0) + f.w * dt; f.w *= Math.exp(-1.15 * dt); t.v = Math.max(0, t.v - (8 + 13 * Math.min(1, Math.abs(Math.sin(t.yaw)))) * dt); if (t.v > 8 && Math.random() < dt * 34 && Math.abs(t.s - this.p.s) < 130) this.burn(t, .9); } else { this.tumble(t, dt); if (t.y === 0) t.v = Math.max(0, t.v - 15 * dt); } t.x += t.vx * dt; t.vx *= Math.exp(-.9 * dt); const W = ROAD_W - 1.1; if (Math.abs(t.x) > W) { const sd = Math.sign(t.x); t.x = sd * W; if (t.vx * sd > 2) { this.dent(t, sd * .9, -1.6, .4); f.w = -f.w * .6; } t.vx *= -.3; if (Math.random() < dt * 30) this.scrape(t); }
  },
  /* The player is wrecked: the car breaks loose, slides, smokes and stops. Then it is back, repaired. */
  smash(end) {
    const p = this.p; if (p.crash > 0) return; p.crash = p.crash0 = end ? 99 : 2.15; p.cw = (p.vx >= 0 ? 1 : -1) * (2.3 + Math.random() * .7); p.cy = 0; p.drift = p.nOn = false; p.v = Math.min(p.v, 62); p.vx = clamp(p.vx * .6 + p.cw * 1.4, -6, 6); this.impact(p, p.cw > 0 ? -.75 : .75, p.car.M.nose + .3, 1); this.impact(p, p.cw > 0 ? .8 : -.8, .6, .6); this.scrap(p, 0, -1.6, 12); this.shake = 1; this.fin.uniforms.hurt.value = 1; Sound.play('hit'); setTimeout(() => Sound.play('boom'), 60); buzz([60, 40, 120]);
  },
  smashStep(dt) {
    const p = this.p, W = ROAD_W - 1.15; if (this.state === 'race') this.raceT += dt; p.crash -= dt; p.cy += p.cw * dt; p.cw *= Math.exp(-1.25 * dt); p.v = Math.max(0, p.v - (15 + 21 * Math.abs(Math.sin(p.cy))) * dt); p.s += p.v * dt; p.x += p.vx * dt; p.vx *= Math.exp(-.8 * dt); if (Math.abs(p.x) > W) { const sd = Math.sign(p.x); p.x = sd * W; if (p.vx * sd > 1) { this.impact(p, sd * .9, -1.3, .5); Sound.play('hit'); this.shake = .5; p.cw *= -.5; } p.vx *= -.3; }
    p.y = 0; p.air = false; p.st = 0; this.skidStep(p.v > 6 ? .9 : 0); if (p.v > 7) { if (Math.random() < dt * 70) this.burn(p, 1.15); if (Math.random() < dt * 24) this.scrape(p); } if (Math.random() < dt * 34) { const q = this.world3(p, (Math.random() - .5) * .7, .9, -1.4 * Math.cos(p.cy)), F = this.T.f.F; this.fx.emit(q.x, q.y, q.z, F.x * p.v * .7, 1.7 + Math.random() * 1.5, F.z * p.v * .7, 1.2, .8, [.05, .048, .05], { grow: 2.2, a: .42 }); }
    this.entsStep(dt); this.trafficStep(dt); if (p.crash < .22 && !p.cf && p.crash0 < 90) { p.cf = 1; UI.fade(); } if (p.crash <= 0) { p.crash = 0; p.cf = 0; p.cy = 0; p.v = 24; p.vx = 0; p.x = clamp(p.x, -5.5, 5.5); for (const t of this.traffic) if (Math.abs(t.s - p.s) < 26) this.respawnTraffic(t); p.r1 = p.p1 = p.jr = p.jp = p.js = p.sp2 = 0; p.yaw = 0; p.inv = 2.4; p.armor = 60; p.dT = 0; this.fix(p); this.camPos = null; }
    return p.crash > 0;
  }
});
UI.fade = function () { const e = document.querySelector('#blk'); e.className = ''; void e.offsetWidth; e.className = 'on'; };
