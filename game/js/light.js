/* Light and picture: a colour table for every world and time of day, coloured glow, sun shafts, light cones, and thousands of small instanced things along the road. Looks only: nothing here changes the driving. */
'use strict';
/* ---------- 1. Colour grading: one 3D colour table per look ---------- */
/* s: shadow tint, m: middle tint, h: highlight tint (multipliers), lift, c: contrast, sat, vib: extra colour for pale tones, mag: how much purple is pulled to blue. */
const GRADES = {
  city0: { s: [.80, .88, 1.22], m: [.99, .97, 1.06], h: [1.07, 1, 0.97], lift: [.004, .000, .016], c: .30, sat: 1.05, vib: .16, mag: .34 },
  city1: { s: [.80, .92, 1.20], m: [1.02, .98, 1.0], h: [1.07, 1.01, 0.945], lift: [.004, .002, .018], c: .28, sat: 1.10, vib: .18, mag: .30 },
  city2: { s: [.78, .98, 1.14], m: [.97, 1.02, 1.03], h: [1.07, 1.02, 0.945], lift: [.000, .004, .013], c: .31, sat: 1.0, vib: .14, mag: .1 },
  city3: { s: [.90, .97, 1.12], m: [1.0, 1.01, 1.0], h: [1.03, 1.01, 0.97], lift: [.000, .002, .008], c: .26, sat: 1.10, vib: .25, mag: .2 },
  city4: { s: [.78, .93, 1.22], m: [1.03, 1.0, .96], h: [1.07, 1.02, 0.945], lift: [.000, .004, .018], c: .30, sat: 1.10, vib: .20, mag: .62 },
  city5: { s: [.74, .92, 1.20], m: [.98, 1.0, 1.02], h: [1.06, 1.01, .95], lift: [.000, .004, .012], c: .30, sat: 1.04, vib: .16, mag: 0 },
  coast0: { s: [.78, .94, 1.20], m: [1.03, 1.0, .97], h: [1.07, 1.01, 0.945], lift: [.000, .004, .016], c: .28, sat: 1.12, vib: .22, mag: .50 },
  coast1: { s: [.88, .98, 1.12], m: [.99, 1.02, 1.01], h: [1.04, 1.02, 0.95], lift: [.000, .003, .008], c: .26, sat: 1.12, vib: .28, mag: 0 },
  coast2: { s: [.76, .92, 1.20], m: [.95, 1.0, 1.08], h: [1.03, 1.02, 0.99], lift: [.000, .004, .014], c: .32, sat: 1.06, vib: .18, mag: 0 },
  canyon0: { s: [.84, .97, 1.14], m: [1.02, 1.0, .98], h: [1.06, 1.02, 0.945], lift: [.000, .003, .010], c: .27, sat: 1.10, vib: .22, mag: .2 },
  canyon1: { s: [.76, .92, 1.24], m: [1.03, .99, .97], h: [1.07, 1.01, 0.945], lift: [.000, .004, .018], c: .30, sat: 1.12, vib: .20, mag: .55 },
  canyon2: { s: [.88, .92, 1.02], m: [1.04, .99, .92], h: [1.07, 1, 0.945], lift: [.008, .002, .000], c: .30, sat: 1.06, vib: .12, mag: 0 },
  orbit0: { s: [.80, .94, 1.20], m: [.97, 1.01, 1.05], h: [1.05, 1.01, 0.97], lift: [.000, .003, .014], c: .30, sat: 1.10, vib: .24, mag: 0 },
  orbit1: { s: [.86, .86, 1.22], m: [1.02, .96, 1.06], h: [1.07, 0.99, 1], lift: [.006, .000, .018], c: .30, sat: 1.10, vib: .18, mag: 0 },
  orbit2: { s: [.80, .90, 1.18], m: [1.02, .99, .98], h: [1.07, 1.01, 0.945], lift: [.000, .002, .012], c: .32, sat: 1.12, vib: .20, mag: 0 },
  menu: { s: [.88, .95, 1.14], m: [1.0, 1.0, 1.0], h: [1.04, 1.01, 0.97], lift: [.000, .001, .008], c: .24, sat: 1.08, vib: .16, mag: 0 }
};
const Lut = {
  m: {}, N: 32,
  get(k) {
    if (this.m[k]) return this.m[k]; const G = GRADES[k] || GRADES.menu, N = this.N, d = new Uint8Array(N * N * N * 4), q = [0, 0, 0]; let i = 0;
    for (let b = 0; b < N; b++) for (let g = 0; g < N; g++) for (let r = 0; r < N; r++) {
      q[0] = r / (N - 1); q[1] = g / (N - 1); q[2] = b / (N - 1); let l = q[0] * .3 + q[1] * .59 + q[2] * .11;
      /* purple haze towards clean blue, the brand orange stays as it is */
      if (G.mag) { const p = Math.max(0, Math.min(q[0], q[2]) - q[1]) * G.mag; q[0] -= p * .95; q[1] += p * .30; q[2] -= p * .10; }
      const mx = Math.max(...q), mn = Math.min(...q), cs = mx - mn, sat = G.sat * 1.10 * (1 + G.vib * (1 - cs) * (cs > .02 ? 1 : cs / .02)); l = q[0] * .3 + q[1] * .59 + q[2] * .11;
      for (let j = 0; j < 3; j++) {
        let x = l + (q[j] - l) * sat; const sh = Math.pow(1 - l, 2.4), hi = Math.pow(l, 1.6), mi = Math.max(0, 1 - sh - hi);
        x *= G.s[j] * sh + G.m[j] * mi + G.h[j] * hi + (1 - sh - hi - mi); x += G.lift[j] * sh; x = clamp(x, 0, 1);
        const S = x * x * (3 - 2 * x); x += (S - x) * (G.c + .16); /* soft shoulder keeps detail in bright skies */ if (x > .66) x = .66 + (1 - Math.exp(-(x - .66) / .30)) * .30 * 1.42;
        d[i++] = clamp(x, 0, 1) * 255 + .5 | 0;
      } d[i++] = 255;
    }
    const t = new THREE.Data3DTexture(d, N, N, N); t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType; t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = t.wrapR = THREE.ClampToEdgeWrapping; t.unpackAlignment = 1; t.needsUpdate = true; return this.m[k] = t;
  }
};
/* ---------- 2. Glow: wide, tinted by the world, with long lens streaks at night ---------- */
const GLOW = {
  /* k: strength, wide: size of the soft part, tint of the widest rings, st: lens streak, ray: sun shafts on the screen */
  city0: { k: .50, tint: ['#ffd0ee', '#c890ff'], st: .34, ray: 0 }, city1: { k: .42, tint: ['#ffd9b8', '#ff9ab8'], st: .26, ray: .5 }, city2: { k: .54, tint: ['#c8fff4', '#78e8ff'], st: .36, ray: 0 }, city3: { k: .20, tint: ['#fff4e0', '#dceeff'], st: .05, ray: .5 }, city4: { k: .19, tint: ['#ffdca8', '#ffb070'], st: .12, ray: .9 },
  city5: { k: .46, tint: ['#ffe2c0', '#8ac4ff'], st: .24, ray: 0 },
  coast0: { k: .15, tint: ['#ffdcb0', '#ffb488'], st: .10, ray: .16 }, coast1: { k: .20, tint: ['#fff6e4', '#d8f0ff'], st: .05, ray: .5 }, coast2: { k: .36, tint: ['#d8ecff', '#8ac4ff'], st: .24, ray: .42 },
  canyon0: { k: .20, tint: ['#fff0d8', '#ffdcb8'], st: .05, ray: .5 }, canyon1: { k: .24, tint: ['#ffd0a0', '#ff9a68'], st: .12, ray: .7 }, canyon2: { k: .22, tint: ['#ffc890', '#ff9a58'], st: .08, ray: .34 },
  orbit0: { k: .32, tint: ['#d0f4ff', '#78c8ff'], st: .36, ray: .4 }, orbit1: { k: .40, tint: ['#ffd8f8', '#c088ff'], st: .36, ray: .4 }, orbit2: { k: .26, tint: ['#ffe0b8', '#ff9a58'], st: .34, ray: .3 }, menu: { k: .30, tint: ['#ffe8d0', '#c0d8ff'], st: .16, ray: 0 }
};
const Lit = {
  key(W) { return W ? W.id + (W.level.v || 0) : 'menu'; },
  /* Sets glow and colour table for this world, or for the garage. */
  set(W) {
    const k = this.key(W), g = GLOW[k] || GLOW.menu, u = Game.fin.uniforms, b = Game.bloom; u.lut.value = Lut.get(k); if (this.k !== k) { this.k = k; const A = new THREE.Color(g.tint[0]), B = new THREE.Color(g.tint[1]), T = b.bloomTintColors; T[0].set(1, 1, 1); T[1].set(1, 1, 1); T[2].set(A.r, A.g, A.b); T[3].set(A.r, A.g, A.b).lerp(this._v ||= new V3(), 0); T[4].set(B.r, B.g, B.b); b.compositeMaterial.uniforms.bloomFactors.value = [.95, .85, .72, .62, .55]; }
    b.strength = W ? g.k : .24; b.radius = .42; const on = b.enabled; u.bl.value = on ? b.renderTargetsVertical[2].texture : null; u.br.value = on ? b.renderTargetsVertical[1].texture : null; u.stk.value = on ? g.st : 0; this.ray = on ? g.ray : 0;
  }
};
/* ---------- 3. Light you can see in the air ---------- */
const Air = {
  noise: `float h2(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+1.),f.x),f.y);}`,
  /* Slanted beams of sun or moon light that turn to the camera around their own axis. */
  shaftMat(col, k, ax) {
    return new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { t: TIME, c: { value: col }, k: { value: k }, A: { value: ax } },
      vertexShader: 'uniform vec3 A;varying vec2 v;varying float d,s,r;void main(){vec4 o=instanceMatrix*vec4(0.,0.,0.,1.);float L=length(instanceMatrix[1].xyz),W=length(instanceMatrix[0].xyz);r=fract(o.x*.137+o.z*.071);vec3 p=o.xyz+A*(uv.y*L);vec3 E=normalize(cameraPosition-p);vec3 q=normalize(cross(A,E));p+=q*((uv.x-.5)*W*(1.+uv.y*.35));v=uv;d=length(p-cameraPosition);s=max(dot(-E,A),0.);gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}',
      fragmentShader: `uniform float t,k;uniform vec3 c;varying vec2 v;varying float d,s,r;${this.noise}void main(){float x=abs(v.x-.5)*2.;float a=smoothstep(1.,.15,x)*(.45+.55*n2(vec2(v.x*7.+r*40.,t*.12)))*(.7+.3*n2(vec2(v.x*3.+r*9.,v.y*5.-t*.10)));a*=smoothstep(0.,.10,v.y)*smoothstep(1.,.35,v.y)*smoothstep(5.,26.,d)*smoothstep(330.,130.,d);gl_FragColor=vec4(c*k*a*(.35+1.5*s*s),1.);}` });
  },
  coneMat(col, k, L) {
    return new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { t: TIME, c: { value: new THREE.Color(col) }, k: { value: k }, L: { value: L } },
      vertexShader: 'varying float f,d,z;varying vec3 w;void main(){\n#ifdef USE_INSTANCING\nvec4 q=instanceMatrix*vec4(position,1.);vec3 n=mat3(instanceMatrix)*normal;\n#else\nvec4 q=vec4(position,1.);vec3 n=normal;\n#endif\nvec4 m=modelViewMatrix*q;n=normalize(mat3(modelViewMatrix)*n);z=uv.y;w=(modelMatrix*q).xyz;f=abs(dot(n,normalize(-m.xyz)));d=-m.z;gl_Position=projectionMatrix*m;}',
      fragmentShader: `varying float f,d,z;varying vec3 w;uniform float t,k,L;uniform vec3 c;${this.noise}void main(){float a=f*f*pow(max(z,0.),1.7)*(.70+.5*n2(w.xz*.30+vec2(t*.5,w.y*.4)));gl_FragColor=vec4(c*k*a*smoothstep(1.5,9.,d)*smoothstep(L,L*.4,d),1.);}` });
  },
  /* Two headlight beams for a car at night. */
  beams(M, me) {
    const m = this._hb ||= this.coneMat('#dfeaff', .16, 420), key = M.id || 'x', G = this._hg ||= {}; if (!G[key]) { const one = x => new THREE.CylinderGeometry(.10, 1.55, 13, 16, 1, true).translate(0, -6.5, 0).rotateX(Math.PI / 2 - .035).rotateY(-Math.sign(x) * .03).translate(x, .58, M.nose + .34); const g = THREE.mergeGeometries([one(-M.hw * .72), one(M.hw * .72)]); g.userData.keep = 1; G[key] = g; }
    const o = new THREE.Mesh(G[key], m); o.renderOrder = 4; o.frustumCulled = false; return o;
  },
  /* Search lights that sweep the sky. */
  sky(W, col, P) {
    const g = new THREE.CylinderGeometry(9, .8, 240, 20, 1, true).translate(0, 120, 0), u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setY(i, 1 - u.getY(i)); const A = [];
    P.forEach(([s, x, y], i) => { const m = new THREE.Mesh(g, i < 2 ? this.coneMat(col[i % col.length], .11, 1500) : A[i % 2].m.material); m.renderOrder = 3; W.track.pos(s, x, y, m.position); W.scene.add(m); A.push({ m, s, p: i * 1.7 }); }); return A;
  }
};
