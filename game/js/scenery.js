/* Landmarks and roadside details modelled in Blender (models/scene_<world>.json). Looks only: nothing here can be hit,
   and it uses its own random numbers, so driving, traffic and pick-ups stay exactly as they were. */
'use strict';
const Scenery = {
  m: {}, busy: {},
  SETS: { city: ['city', 'rail', 'wheel', 'city2'], coast: ['coast', 'wheel', 'balloon', 'coast2'], canyon: ['canyon', 'rail', 'balloon', 'canyon2'], orbit: ['orbit', 'orbit2'] },
  file(n) { return this.busy[n] ||= fetch(`models/scene_${n}.json`).then(r => { if (!r.ok) throw new Error('scene ' + n); return r.json(); }).then(d => { const o = {}; for (const k in d) o[k] = this.geo(d[k]); return o; }).catch(e => { delete this.busy[n]; throw e; }); },
  /* A world without its landmarks still works, so a failed download never stops a race. */
  need(id) { return this.m[id] ? Promise.resolve() : Promise.all(this.SETS[id].map(n => this.file(n))).then(a => { this.m[id] = Object.assign({}, ...a); }).catch(() => 0); },
  geo(d) {
    const B = s => Uint8Array.from(atob(s), c => c.charCodeAt(0)).buffer, q = new Int16Array(B(d.p)), p = new Float32Array(q.length), g = new THREE.BufferGeometry(); for (let i = 0; i < q.length; i++) p[i] = q[i] * d.s;
    g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(B(d.n)), 4, true)); g.setAttribute('color', new THREE.BufferAttribute(new Uint8Array(B(d.c)), 4, true)); g.setIndex(new THREE.BufferAttribute(new Uint16Array(B(d.i)), 1)); g.computeBoundingSphere(); return g;
  },
  /* One material for everything. The fourth colour number says what a surface is: 0 matte, .2 metal, .5 window, 1 light. */
  mat(L) {
    const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .78, metalness: 0 }), u = { lf: { value: L.pic ? (L.night ? .02 : 0) : .10 }, gl: { value: L.night ? 2.6 : 1.05 }, wn: { value: L.night ? 1.25 : L.warm || L.pic === 'coast0' || L.pic === 'canyon1' ? .5 : .03 } };
    m.onBeforeCompile = s => { Object.assign(s.uniforms, u); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float gl,wn,lf;').replace('#include <color_fragment>', 'vec3 vc=pow(max(vColor.rgb,vec3(0.)),vec3(2.2));float vk=vColor.a,isL=step(.9,vk),isW=step(.35,vk)*(1.-isL),isM=step(.1,vk)*(1.-step(.35,vk));diffuseColor.rgb*=mix(vc,mix(vc*.25,vec3(.05,.08,.11),.6),isW);').replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=mix(mix(roughnessFactor,.42,isM),.12,isW);').replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor=isM*.35;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=vc*(isL*gl+isW*wn+lf);'); };
    return m;
  },
  /* Before the world is filled: choose the places and keep them free. */
  plan(W) {
    const id = W.id, S = this.m[id]; if (!S) return; const T = W.track, len = W.level.len, r = rng(5100 + W.level.len % 997), low = Save.quality === 'low', Z = [], P = { S, r, low, rail: [], big: [], spots: [] };
    const mod = (s, a, b) => Math.abs((s - a + b / 2 + b * 9) % b - b / 2), free = (s, m) => !W.inTunnel(s, m) && mod(s, 780, 820) > 34 && (id !== 'city' || mod(s, 420, 540) > 44) && s < len - 170 && s > 200;
    const find = (s, m) => { for (let k = 0; k < 60; k++, s += 12) if (free(s, m)) return s; return 0; };
    const zone = (s, x, rad) => { const p = T.pos(s, x, 0, new V3()); Z.push([p.x, p.z, rad]); };
    if (W.level.harbour) { const s = Harbour.A + 9, f = T.at(s); P.rail.push({ s, p: f.p.clone(), R: new V3(f.R.x, 0, f.R.z).normalize(), F: new V3(f.F.x, 0, f.F.z).normalize() }); }
    else if (W.level.mode !== 'drag' && (id === 'city' || id === 'canyon')) for (let s = id === 'city' ? 560 : 900; s < len - 250; s += id === 'city' ? 1500 : 2300) { s = find(s, 46); if (!s) break; const f = T.at(s); P.rail.push({ s, p: f.p.clone(), R: new V3(f.R.x, 0, f.R.z).normalize(), F: new V3(f.F.x, 0, f.F.z).normalize() }); }
    const spot = (k, s, x, rad, m = 30) => { s = find(s, m); if (!s || P.rail.some(q => Math.abs(q.s - s) < rad + 26) || P.spots.some(q => Math.abs(q.s - s) < rad + q.rad && q.x * x > 0)) return; P.spots.push({ k, s, x, rad }); zone(s, x, rad); };
    if (id === 'city') for (let s = 1050, i = 0; s < len - 200; s += 2400, i++) spot('wheel', s, (i % 2 ? -1 : 1) * 54, 39);
    if (id === 'coast') { spot('light', 420, 42, 16, 10); for (let s = 1000, i = 0; s < len; s += 1700, i++) spot(i % 2 ? 'light' : 'pier', s, i % 2 ? 42 : 113, 16, 10); }
    if (id === 'canyon') { for (let s = 330, i = 0; s < len; s += 520, i++) { const sd = r() < .5 ? -1 : 1, k = ['gas', 'turb', 'pump', 'plane', 'turb', 'wtow'][i % 6]; if (k === 'turb') for (let j = 0; j < 3; j++) spot(k, s + j * 90, sd * (62 + r() * 46), 22, 0); else spot(k, s, sd * ({ gas: 34, pump: 30, plane: 34, wtow: 27 }[k]), { gas: 26, pump: 13, plane: 19, wtow: 9 }[k]); } }
    if (id === 'orbit') { for (let s = 260, i = 0; s < len + 300; s += 150, i++) spot(i % 5 === 2 ? 'pad' : 'solar', s, (i % 2 ? -1 : 1) * (i % 5 === 2 ? 26 : 19), i % 5 === 2 ? 13 : 9, 4); for (let s = 420, i = 0; s < len; s += 1500, i++) P.big.push({ s, x: (i % 2 ? 1 : -1) * 150 }), zone(s, (i % 2 ? 1 : -1) * 150, 76); }
    W.scn = P; const tall = /^(bld|cor|rf|awn|trunk|palm|house|win|mesa|cac|rock|ast|bush|tr[TL]|neon|sat|grs)/;
    /* Things that stood in a chosen place are left out. */
    W.B.skip = (k, m) => {
      const e = m.elements, x = e[12], z = e[14]; if (k === 'boat') return true; if (k === 'pk1') { const c = Math.floor(P.r() * 5); W.B.add(c < 2 ? 'sVanA' : c < 4 ? 'sVanB' : 'sVanC', W.track.nearest(x, z).i * STEP, m); return true; } if (!tall.test(k)) { if (/^(ppl)/.test(k)) return P.stall && P.stall.some(q => (q.x - x) ** 2 + (q.z - z) ** 2 < 16); return false; }
      const w = k === 'mesa' ? Math.hypot(e[0], e[2]) * 1.15 : k === 'bld' || k === 'cor' ? Math.max(Math.hypot(e[0], e[2]), Math.hypot(e[8], e[10])) * .6 : k[0] === 'r' && k !== 'rf0' && k !== 'rf1' ? Math.hypot(e[0], e[2]) : k === 'awn' || k[0] === 'r' ? 12 : 3;
      for (const q of P.rail) { const dx = x - q.p.x, dz = z - q.p.z; if (Math.abs(dx * q.F.x + dz * q.F.z) < w + 6 && Math.abs(dx * q.R.x + dz * q.R.z) < 340) return true; }
      for (const q of Z) if ((x - q[0]) ** 2 + (z - q[1]) ** 2 < (w * .8 + q[2]) ** 2) return true;
      if (k === 'house' || k === 'win') { if (k === 'house') this.villa(W, m); return true; }
      if (id === 'city' && !low) this.dress(W, k, m); return false;
    };
  },
  /* The old box houses become real villas that look at the road. */
  villa(W, m) {
    const P = W.scn, e = m.elements, L = P.houses ||= [], x = e[12], z = e[14]; if (L.some(q => (q[0] - x) ** 2 + (q[1] - z) ** 2 < 24 * 24)) return; const q = W.track.nearest(x, z); if (q.d < 42) return; L.push([x, z]);
    const o = P.o ||= new THREE.Object3D(), h = W.track.h[q.i]; o.position.set(x, W.height(x, z) + .3, z); o.rotation.set(0, -h + (q.side > 0 ? -1 : 1) * Math.PI / 2 + (P.r() - .5) * .7, 0); o.scale.setScalar(.92 + P.r() * .28); o.updateMatrix(); W.B.add(L.length % 5 < 3 ? 'sVillaA' : 'sVillaB', q.i * STEP, o.matrix);
  },
  /* Fire escapes over the shop roofs, cranes on some towers. */
  dress(W, k, m) {
    const P = W.scn, e = m.elements;
    if (k === 'bld') { P.top = e[13] + e[5]; P.brick = 0; P.bx = e[12]; P.bz = e[14]; }
    if (k === 'awn' && P.top - e[13] > 17 && P.r() < (LITE ? .13 : .3)) { const o = P.o ||= new THREE.Object3D(); m.decompose(o.position, o.quaternion, o.scale); o.scale.setScalar(1); o.position.y -= 2.3; o.updateMatrix(); W.B.add('sEsc', W.track.nearest(e[12], e[14]).i * STEP, o.matrix); }
    if (k === 'cor' && e[13] > 62 && e[13] < 120 && P.r() < .16) { const o = P.o ||= new THREE.Object3D(); o.position.set(e[12], e[13] + .3, e[14]); o.rotation.set(0, P.r() * 6.28, 0); o.scale.setScalar(1.1); o.updateMatrix(); W.B.add('sCrane', W.track.nearest(e[12], e[14]).i * STEP, o.matrix); }
  },
  live(W, s, g, step, near = 330, far = 1000) { W.scene.add(g); W.scn.live.push({ s, g, step, near, far }); return g; },
  /* After the world is filled. */
  place(W) {
    const P = W.scn; if (!P) return; const { S, r, low } = P, T = W.track, B = W.B, L = W.L, id = W.id, len = W.level.len, mt = this.mat(L), day = !L.night, o = new THREE.Object3D(), M = g => { const m = new THREE.Mesh(g, mt); m.castShadow = day; return m; }; P.live = [];
    for (const [k, g] of [['sVillaA', 'villaA'], ['sVillaB', 'villaB'], ['sEsc', 'fesc'], ['sCrane', 'crane'], ['sRailA', 'railA'], ['sBench', 'bench'], ['sNews', 'news'], ['sTruck', 'ftruck'], ['sSail', 'sail'], ['sYacht', 'yacht'], ['sBeach', 'beach'], ['sSolar', 'solar'], ['sPad', 'pad'], ['sVanA', 'vanA'], ['sVanB', 'vanB'], ['sVanC', 'vanC'], ...['tlight', 'garl', 'bus', 'cafe', 'metro', 'neoA', 'neoB', 'neoC', 'neoD', 'guard', 'camp', 'bar', 'flowA', 'flowB', 'west', 'tele', 'motel', 'pear', 'dead', 'cryst', 'habit', 'dome'].map(k => ['s2' + k, k])]) if (S[g]) B.type(k, S[g], mt, day && k !== 'sSail' && k !== 'sYacht');
    const at = (k, s, x, y, yaw) => { T.put(o, s, x, y, yaw); o.updateMatrix(); B.add(k, s, o.matrix); };
    /* Railway over the road with a train that keeps passing. */
    for (const q of P.rail) {
      const g = new THREE.Group(); g.position.copy(q.p); g.rotation.y = Math.atan2(-q.R.z, q.R.x); g.add(M(S.railB)); const N = low ? 7 : 11, im = new THREE.InstancedMesh(S.railA, mt, N * 2); im.frustumCulled = false; im.castShadow = day; for (let i = 0; i < N; i++) for (const sd of [-1, 1]) { o.position.set(sd * (40 + i * 20), 0, 0); o.rotation.set(0, sd > 0 ? 0 : Math.PI, 0); o.scale.setScalar(1); o.updateMatrix(); im.setMatrixAt(i * 2 + (sd > 0 ? 1 : 0), o.matrix); } g.add(im);
      const tr = new THREE.Group(), n = 6; for (let i = 0; i < n; i++) { const c = M(i === 0 || i === n - 1 ? S.thead : S.tcar); c.position.set((n / 2 - .5 - i) * 17.9, 13.35, 0); if (i === n - 1) c.rotation.y = Math.PI; tr.add(c); } g.add(tr); const X = 40 + N * 20 + 60, dir = r() < .5 ? -1 : 1; let on = -1;
      this.live(W, q.s, g, (t, s) => { const d = q.s - s; if (d > 420) on = -1; else if (on < 0 && d < 330) on = t; /* It starts when the player comes near, so that it crosses in front of the car. */ const w = on < 0 ? 0 : (t - on) * 38, u = dir * ((w - 150 + X) % (X * 2) - X); tr.position.x = u; for (const c of tr.children) c.visible = Math.abs(u + c.position.x) < 30 + N * 20; }, 60, 900);
    }
    const wheel = (s, set, near, far) => {
      const g = new THREE.Group(); set(g); g.add(M(S.fwBase)); const rim = M(S.fwRim), cb = new THREE.InstancedMesh(S.fwCab, mt, 20); cb.frustumCulled = false; cb.castShadow = day; rim.position.y = cb.position.y = 30; g.add(rim, cb); const mx = new THREE.Matrix4();
      return this.live(W, s, g, t => { const a = t * .16; rim.rotation.z = a; for (let i = 0; i < 20; i++) { const b = a + i / 20 * Math.PI * 2; cb.setMatrixAt(i, mx.makeTranslation(Math.cos(b) * 25, Math.sin(b) * 25, 0)); } cb.instanceMatrix.needsUpdate = true; }, near, far);
    };
    const yawAt = s => -T.h[Math.min(T.n, s / STEP | 0)], G = (s, x, k = .4) => { const p = T.pos(s, x, 0, new V3()); p.y = W.height(p.x, p.z) - k; return p; };
    for (const q of P.spots) {
      const { k, s, x } = q, sd = Math.sign(x);
      if (k === 'wheel') wheel(s, g => { T.pos(s, x, 0, g.position); g.position.y -= .1; g.rotation.y = yawAt(s); const pz = M(S.plaza); pz.receiveShadow = day; T.put(pz, s, x, .1); g.updateMatrixWorld(true); g.attach(pz); }, 60, 1000);
      else if (k === 'pier') { const p = T.pos(s, x, 0, new V3()), pr = M(S.pier); p.y = 5; pr.position.copy(p); pr.rotation.y = yawAt(s); this.live(W, s, pr, 0, 200, 1500); wheel(s, g => { g.position.copy(p); g.rotation.y = yawAt(s); g.position.add(new V3(8, 0, 0).applyAxisAngle(o.up, yawAt(s))); }, 200, 1500); }
      else if (k === 'light') {
        const g = new THREE.Group(), p = G(s, x, .2); g.position.copy(p); g.rotation.y = yawAt(s) - Math.PI / 2; g.add(M(S.light)); const b = new THREE.Group(); b.position.y = 29.2; if (L.night || L.pic === 'coast0') { const cg = new THREE.CylinderGeometry(9, .7, 120, 18, 1, true).translate(0, 60, 0).rotateZ(-Math.PI / 2), cm = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { k: { value: L.night ? .34 : .16 } }, vertexShader: 'varying float h,f;void main(){vec4 m=modelViewMatrix*vec4(position,1.);f=abs(dot(normalize(normalMatrix*normal),normalize(-m.xyz)));h=position.x/120.;gl_Position=projectionMatrix*m;}', fragmentShader: 'varying float h,f;uniform float k;void main(){gl_FragColor=vec4(vec3(1.,.93,.74)*k*f*f*(1.-h)*(1.-h),1.);}' }); const c1 = new THREE.Mesh(cg, cm), c2 = new THREE.Mesh(cg, cm); c2.rotation.y = Math.PI; b.add(c1, c2); } g.add(b); this.live(W, s, g, t => { b.rotation.y = t * .7; }, 80, 1500);
      } else if (k === 'turb') { const g = new THREE.Group(); g.position.copy(G(s, x, 0)); g.rotation.y = yawAt(s) + (r() - .5) * .5; g.add(M(S.turb)); const b = M(S.turbR); b.position.set(0, 61.1, 3.2); g.add(b); const v = .9 + r() * .4, a0 = r() * 6; this.live(W, s, g, t => { b.rotation.z = a0 - t * v; }, 60, 1500); }
      else if (k === 'pump') for (let j = 0; j < 3; j++) { const g = new THREE.Group(); g.position.copy(G(s + (j - 1) * 17, x + sd * j * 5, .1)); g.rotation.y = yawAt(s) + .5 * sd; g.add(M(S.pumpB)); const b = M(S.pumpT); b.position.y = 5.6; g.add(b); const a0 = j * 2.1; this.live(W, s, g, t => { b.rotation.z = Math.sin(t * 1.5 + a0) * .26; }, 60, 700); }
      else if (k === 'solar') at('sSolar', s, x, 0, sd > 0 ? -.35 : .35); else if (k === 'pad') at('sPad', s, x, .4, sd * -.7);
      else { const g = M(S[k]); g.position.copy(G(s, x, k === 'gas' ? -.15 : .1)); if (k === 'gas') g.position.y = Math.max(g.position.y, T.at(s).p.y - 1.8); g.rotation.y = yawAt(s) - sd * Math.PI / 2 + (k === 'plane' ? .6 : 0); this.live(W, s, g, 0, 60, 1000); }
    }
    if (S.tlight || S.varch || S.tele || S.gateA) this.more(W, M);
    if (id === 'city') { P.stall = []; for (let s = 70, i = 0; s < len + 200; s += low ? 110 : LITE ? 46 : 34, i++) { if (W.inTunnel(s, 12) || P.rail.some(q => Math.abs(q.s - s) < 12)) continue; const sd = r() < .5 ? -1 : 1; if (P.busy2 && P.busy2.some(q => q[1] === sd && Math.abs(q[0] - s) < q[2])) continue; const k = i % 7 === 2 ? 'sTruck' : i % 7 === 5 ? 'sNews' : 'sBench'; at(k, s, sd * (ROAD_W + (k === 'sBench' ? 7.4 : 7.2)), .12, -sd * Math.PI / 2); if (k !== 'sBench') P.stall.push(o.position.clone()); } }
    if (id === 'coast') {
      for (let s = 60, i = 0; s < len + 900; s += 95, i++) { const x = 130 + r() * 260, p = T.pos(s, x, 0, new V3()); if (T.nearest(p.x, p.z).d < 110 || P.spots.some(q => q.k === 'pier' && Math.abs(q.s - s) < 60 && x < 200)) continue; o.position.set(p.x, 0, p.z); o.rotation.set(0, r() * 6.28, 0); o.scale.setScalar(1.25 + r() * .5); o.updateMatrix(); B.add(i % 4 === 3 ? 'sYacht' : 'sSail', s, o.matrix); }
      for (let s = 90; s < len + 500; s += low ? 60 : 30) for (let x = 40; x < 78; x += 3) { const p = T.pos(s, x, 0, new V3()), h = W.height(p.x, p.z); if (h < 2.6) { if (h > .7 && T.nearest(p.x, p.z).d > 34) { o.position.set(p.x, h - .1, p.z); o.rotation.set(0, yawAt(s) + Math.PI / 2 + (r() - .5), 0); o.scale.setScalar(1.25); o.updateMatrix(); B.add('sBeach', s, o.matrix); } break; } }
    }
    if ((id === 'coast' && day) || (id === 'canyon' && W.level.v !== 2)) { const gb = S.balloon; for (let s = 260; s < len + 500; s += 330) { const sd = id === 'coast' ? (r() < .6 ? 1 : -1) : r() < .5 ? -1 : 1, g = M(gb), y = T.at(s).p.y + 46 + r() * 55, a = r() * 6; g.castShadow = false; T.pos(s, sd * (52 + r() * 90), 0, g.position); g.scale.setScalar(.9 + r() * .5); this.live(W, s, g, t => { g.position.y = y + Math.sin(t * .35 + a) * 3; g.rotation.y = a + t * .08; }, 60, 1500); } }
    if (id === 'orbit') {
      for (const q of P.big) { const g = new THREE.Group(), b = M(S.ringst); T.pos(q.s, q.x, 0, g.position); g.position.y += 46; g.rotation.set(-.9, yawAt(q.s), q.x > 0 ? .5 : -.5); g.add(b); this.live(W, q.s, g, t => { b.rotation.y = t * .09; }, 160, 1500); }
      const N = low ? 2 : 4; for (let i = 0; i < N; i++) { const g = M(S.cargo); W.scene.add(g); P.fly = P.fly || []; P.fly.push({ g, x: (i % 2 ? -1 : 1) * (34 + i * 17), y: 15 + i * 8, v: 74 + i * 15, d: i * 260, sc: 1 + i * .25 }); g.scale.setScalar(1 + i * .25); }
    }
  },
  /* Second set: things beside and over the road that rise above the barriers. */
  more(W, M) {
    const P = W.scn, { S, low } = P, T = W.track, B = W.B, L = W.L, id = W.id, len = W.level.len, r = rng(9200 + len % 991), o = new THREE.Object3D(), drag = W.level.mode === 'drag', yw = s => -T.h[Math.min(T.n, s / STEP | 0)];
    const mod = (s, a, b) => Math.abs((s - a + b / 2 + b * 9) % b - b / 2), rail = (s, m) => P.rail.some(q => Math.abs(q.s - s) < m), spot = (s, x, m) => P.spots.some(q => q.x * x > 0 && Math.abs(q.s - s) < q.rad + m), clear = (s, m) => !W.inTunnel(s, m) && !rail(s, m + 4) && mod(s, 780, 820) > m && (id !== 'city' || mod(s, 420, 540) > m) && s < len - 130;
    const at = (k, s, x, y, yaw, sc = 1) => { T.put(o, s, x, y, yaw); o.scale.setScalar(sc); o.updateMatrix(); B.add('s2' + k, s, o.matrix); };
    /* On open ground: stands on the land, upright, turned to the road. */
    const land = (k, s, x, yaw, sc = 1, sink = .15) => { const p = T.pos(s, x, 0, new V3()); if (T.nearest(p.x, p.z).d < Math.abs(x) * .82) return; { const y = p.y; p.y = Math.max(W.height(p.x, p.z), y - (Math.abs(x) < 20 ? .9 : 2.2)) - sink; } o.position.copy(p); o.rotation.set(0, yw(s) + yaw, 0); o.scale.setScalar(sc); o.updateMatrix(); B.add('s2' + k, s, o.matrix); };
    const over = (g, s, far = 700) => { const m = M(g); T.put(m, s, 0, 0); this.live(W, s, m, 0, 40, far); return m; };
    if (id === 'city') {
      const used = P.busy2 = [];
      for (let s = 210; s < len; s += 285) if (clear(s, 16)) at('tlight', s, 0, 0, 0);
      if (!drag) for (let s = 330; s < len; s += 300) for (let j = 0; j < (low ? 1 : 3); j++) if (clear(s + j * 13, 9)) at('garl', s + j * 13, 0, 0, 0);
      for (let s = 118, i = 0; s < len; s += low ? 170 : LITE ? 92 : 68, i++) { const sd = i % 2 ? -1 : 1, k = ['cafe', 'neoA', 'bus', 'neoD', 'metro', 'neoB', 'cafe', 'neoC'][i % 8], neo = k[0] === 'n'; if (!clear(s, 8) || spot(s, sd, 4)) continue; at(k, s, sd * (ROAD_W + (neo ? 5.4 : k === 'bus' ? 4.9 : k === 'metro' ? 6.4 : 5.6)), .12, neo ? sd * -.12 : k === 'metro' ? 0 : -sd * Math.PI / 2); used.push([s, sd, neo ? 3 : 7]); }
    }
    if (id === 'coast') {
      if (!drag) for (let s = 560; s < len; s += 1240) { let q = s; for (let i = 0; i < 20 && !clear(q, 22); i++) q += 12; if (clear(q, 20)) over(S.varch, q, 1000); }
      for (let s = 34, i = 0; s < len + 200; s += low ? 40 : LITE ? 22 : 15, i++) for (const sd of [-1, 1]) if (r() < .7 && !W.inTunnel(s, 8)) land(r() < .6 ? 'flowA' : 'flowB', s + r() * 8, sd * (ROAD_W + 4 + r() * 2.6), r() * 6, .8 + r() * .6, .3);
      for (let s = 170, i = 0; s < len + 100; s += low ? 240 : 135, i++) { const k = ['camp', 'bar', 'guard'][i % 3], sd = 1; if (W.inTunnel(s, 16) || spot(s, sd, 6)) continue; land(k, s, sd * (ROAD_W + { camp: 8.5, bar: 12, guard: 11 }[k]), k === 'camp' ? .25 : -Math.PI / 2 + Math.PI * 0, 1, k === 'bar' ? -.1 : .1); }
    }
    if (id === 'canyon') {
      for (let s = 20; s < len + 300; s += 45) if (!W.inTunnel(s, 50) && !rail(s, 30)) land('tele', s, -(ROAD_W + 7), 0, 1, 0);
      for (let s = 30, i = 0; s < len + 200; s += low ? 44 : LITE ? 24 : 17, i++) for (const sd of [-1, 1]) if (r() < .5 && !W.inTunnel(s, 8) && !spot(s, sd, 0)) land(i % 5 === 3 ? 'dead' : 'pear', s, sd * (ROAD_W + 4.4 + r() * (i % 5 === 3 ? 12 : 7)), r() * 6, .9 + r() * .7, .1);
      for (let s = 240, i = 0; s < len; s += 420, i++) { const sd = i % 2 ? 1 : -1; if (W.inTunnel(s, 30) || rail(s, 34) || spot(s, sd, 16)) continue; if (i % 3 === 1) { const g = new THREE.Group(), p = T.pos(s, sd * 27, 0, new V3()); p.y = W.height(p.x, p.z); g.position.copy(p); g.rotation.y = yw(s) + .2 * sd; g.add(M(S.wpB)); const b = M(S.wpR); b.position.set(0, 10.6, .85); g.add(b); this.live(W, s, g, t => { b.rotation.z = -t * 1.7; }, 40, 700); } else { land('west', s + 24, sd * 25, -sd * Math.PI / 2, 1, .1); land('motel', s + 52, sd * 17.5, -sd * .15, 1, 0); } }
    }
    if (id === 'orbit') {
      if (!drag) for (let s = 340, i = 0; s < len; s += 460, i++) if (clear(s, 14)) { const g = over(i % 2 ? S.gateB : S.gateA, s, 900); g.castShadow = false; }
      for (let s = 70, i = 0; s < len + 300; s += low ? 75 : 38, i++) { const sd = r() < .5 ? -1 : 1; if (!spot(s, sd, 3)) at('cryst', s, sd * (ROAD_W + 6 + r() * 16), -1 - r() * 2, r() * 6, .8 + r() * .8); }
      for (let s = 190, i = 0; s < len + 300; s += low ? 260 : 150, i++) { const sd = i % 2 ? 1 : -1, k = i % 3 ? 'habit' : 'dome'; if (!spot(s, sd, 13)) at(k, s, sd * (k === 'dome' ? 25 : 27 + r() * 10), k === 'dome' ? -.6 : -2 - r() * 4, r() * 6, k === 'dome' ? 1 : .9 + r() * .4); }
    }
  },
  update(W, s) {
    const P = W.scn; if (!P || !P.live) return; const t = TIME.value, k = LITE ? .72 : 1;
    for (const q of P.live) { const v = q.s > s - q.near && q.s < s + q.far * k; if (q.g.visible !== v) q.g.visible = v; if (v && q.step) q.step(t, s); }
    /* Cargo ships overtake beside the road, then start again far behind. */
    if (P.fly) for (const f of P.fly) { const T = W.track, d = ((t * f.v * .8 + f.d - s) % 1100 + 1100) % 1100 - 180, z = clamp(s + d, 0, T.n * STEP - 8); T.put(f.g, z, f.x, f.y + Math.sin(t * .5 + f.d) * 1.5, 0, 0, Math.sin(t * .4 + f.d) * .08); f.g.visible = d > -170 && s + d < T.n * STEP - 20; }
  }
};
