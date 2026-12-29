/* Realistic materials: baked car models, road, rock and ground, glass buildings and the wet-road mirror. */
'use strict';
const Tex = {
  c: {}, defs: {},
  /* Loads a picture once. srgb: colours. Otherwise raw data such as surface normals. */
  get(n, srgb, o = {}) { const k = n + (srgb ? 's' : 'd'); if (this.c[k]) return this.c[k]; const t = new THREE.Texture(); t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; if (o.clamp !== 1) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = o.aniso || (LITE ? 4 : 8); if (o.nomip) { t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; } t.flipY = o.flip !== 0; t.ready = Assets.img(n).then(i => { t.image = i; t.needsUpdate = true; }).catch(() => { const c = document.createElement('canvas'); c.width = c.height = 2; const g = c.getContext('2d'); g.fillStyle = srgb ? '#888' : '#8080ff'; g.fillRect(0, 0, 2, 2); t.image = c; t.needsUpdate = true; }); return this.c[k] = t; },
  drop(re) { for (const k in this.c) if (re.test(k)) { this.c[k].dispose(); delete this.c[k]; } }
};
const Models = {
  m: {}, NAMES: ['nova', 'spartan', 'comet', 'zenith', 'patrol', 'sedan', 'van', 'truck', 'wheel0', 'wheel1', 'wheel2', 'wheel3', 'rocks'],
  bytes(s) { const b = atob(s), a = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) a[i] = b.charCodeAt(i); return a.buffer; },
  /* Models store one half of the car. mirror: build the other half. */
  geo(d, mirror) {
    const n = d.n, P = new Int16Array(this.bytes(d.p)), N = new Int8Array(this.bytes(d.m)), I = new Uint16Array(this.bytes(d.i)), U = d.u && new Uint16Array(this.bytes(d.u)), C = d.c && new Uint8Array(this.bytes(d.c)), O = d.o && new Uint8Array(this.bytes(d.o)), k = mirror ? 2 : 1, g = new THREE.BufferGeometry();
    const p = new Float32Array(n * 3 * k), m = new Float32Array(n * 3 * k), u = new Float32Array(n * 2 * k), ix = new Uint32Array(I.length * k), s = d.s / 32767;
    for (let h = 0; h < k; h++) { const q = h ? -1 : 1, o = h * n; for (let i = 0; i < n; i++) { p[(o + i) * 3] = P[i * 3] * s * q; p[(o + i) * 3 + 1] = P[i * 3 + 1] * s; p[(o + i) * 3 + 2] = P[i * 3 + 2] * s; m[(o + i) * 3] = N[i * 3] / 127 * q; m[(o + i) * 3 + 1] = N[i * 3 + 1] / 127; m[(o + i) * 3 + 2] = N[i * 3 + 2] / 127; if (!N[i * 3] && !N[i * 3 + 1] && !N[i * 3 + 2]) m[(o + i) * 3 + 1] = 1; if (U) { u[(o + i) * 2] = U[i * 2] / 65535; u[(o + i) * 2 + 1] = U[i * 2 + 1] / 65535; } } for (let i = 0; i < I.length; i += 3) { ix[h * I.length + i] = I[i] + o; ix[h * I.length + i + 1] = I[i + (h ? 2 : 1)] + o; ix[h * I.length + i + 2] = I[i + (h ? 1 : 2)] + o; } }
    const dbl = (A, w) => { const r = new Uint8Array(A.length * k); for (let h = 0; h < k; h++) r.set(A, h * A.length); return new THREE.BufferAttribute(r, w, true); };
    g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(m, 3)); if (U) g.setAttribute(C ? 'uv2f' : 'uv', new THREE.BufferAttribute(u, 2)); if (C) { g.setAttribute('aC', dbl(C, 4)); g.setAttribute('aO', dbl(O, 2)); } g.setIndex(new THREE.BufferAttribute(ix, 1)); g.userData.keep = 1; return g;
  },
  one(n) { return this.busy[n] ||= (async () => { const r = await fetch(`models/${n}.json`); if (!r.ok) throw new Error('model ' + n); const d = await r.json(); if (n === 'rocks') { this.m.rocks = Object.values(d).map(q => this.geo(q)); return; } const m = { ...d, near: this.geo(d.lods[0], !n.startsWith('wheel')), far: d.far && this.geo(d.far, true), lods: 0, far0: 0 }; m.tex = ['c', 'd', 'n'].map((t, i) => Tex.get(`models/${n}_${t}.webp`, i === 0, { clamp: 1 })); m.id = n; this.m[n] = m; })().catch(e => { delete this.busy[n]; throw e; }); }, busy: {},
  async load(step) { let k = 0; const L = this.NAMES.concat(CARS[Save.car].id).filter((n, i, a) => a.indexOf(n) === i); await Promise.all(L.map(async n => { await this.one(n); step(++k / L.length); })); },
  /* The light version alone, for cars that stand at the back of the showroom. */
  fr: {}, async small(id) { if (this.m[id]) return this.m[id].far; return this.fr[id] ||= fetch(`models/${id}.json`).then(r => r.json()).then(d => this.geo(d.far, true)); },
  /* Collection cars load the first time they are looked at or driven. */
  async need(id) { await this.one(id); await Promise.all(this.m[id].tex.map(t => t.ready)); },
  /* Frees collection cars that are not in use, so phones keep their memory for the race. */
  trim(keep) { for (const c of CARS) { const n = c.id; if (this.NAMES.includes(n) || !this.m[n] || keep.includes(n)) continue; const m = this.m[n]; m.near.dispose(); m.far.dispose(); Tex.drop(new RegExp(`models/${n}_`)); delete this.m[n]; delete this.busy[n]; } }
};

/* ---------- Car paint, glass, lamps and wheels: one material each, driven by baked textures ---------- */
const LOGO_T = () => LOGO_T.t ||= (() => { const t = canvasTex(256, 256, (g, w) => drawLogo(g, 6, 6, w - 12)); t.anisotropy = 8; return t; })();
/* The body lines of each car, in metres: grille, cabin, lamps, side window and door. The shader draws them sharp at any distance. */
const SHAPE = {
  nova: [[.36, .075, .27, -.92, 1.62, .8, .36, .55, -1.98, .86, -1.42, .05], [-.7, .865, -.3, 1.035, .1, 1.085, .42, 1.065, .66, .98, .56, .9, .2, .872], [-.86, .79, -.8, .5, -.66, .27, .36, .27, .47, .45, .52, .79, .56, .86, -.7, .84]],
  spartan: [[.5, .11, .36, -.62, 1.98, .9, .42, .6, -2.14, .9, -1.72, .055], [-.36, .965, .02, 1.165, .42, 1.235, .86, 1.2, 1.16, 1.08, 1.02, .985, .4, .965], [-.56, .9, -.52, .55, -.42, .3, .7, .3, .8, .5, .84, .9, .8, .96, -.38, .94]],
  comet: [[.44, .075, .27, -1.02, 1.55, .74, .33, .6, -1.92, .88, -1.3, .052], [-.78, .81, -.38, .98, .02, 1.03, .34, 1.01, .58, .925, .48, .845, .12, .817], [-.91, .74, -.85, .45, -.71, .22, .31, .22, .42, .4, .47, .74, .51, .81, -.75, .79]],
  zenith: [[.36, .075, .27, -1.08, 1.8, .755, .325, .5, -2.06, .87, -1.44, .04], [-.84, .82, -.42, .985, -.02, 1.028, .36, 1.01, .66, .93, .52, .86, .1, .83], [-.91, .745, -.85, .455, -.71, .225, .31, .225, .42, .405, .47, .745, .51, .815, -.75, .795]],
  bandit: [[.58, .075, .43, -.44, 1.86, .9, .4, .66, -2.3, .9, -1.98, .05], [-.18, .955, .18, 1.145, .52, 1.215, .9, 1.185, 1.12, 1.06, 1.02, .985, .5, .955], [-.42, .89, -.4, .55, -.32, .3, .78, .3, .86, .5, .88, .9, .84, .955, -.24, .94]],
  scout: [[.46, .115, .4, -.78, 1.8, .9, .5, .6, -1.88, .86, -1.5, .07], [-.52, .97, -.06, 1.235, .42, 1.305, 1.08, 1.28, 1.36, 1.14, 1.28, 1, .4, .97], [-.7, .9, -.68, .58, -.6, .32, .42, .32, .52, .55, .55, .93, .5, .97, -.56, .95]],
  monsoon: [[.46, .1, .34, -.66, 2.02, .835, .385, .62, -2.2, .9, -1.52, .04], [-.4, .895, -.02, 1.08, .36, 1.14, .8, 1.105, 1.18, .985, 1.02, .92, .4, .895], [-.6, .83, -.56, .5, -.45, .28, .62, .28, .74, .47, .78, .84, .8, .9, -.42, .875]],
  vortex: [[.5, .055, .225, -1.22, 1.55, .7, .33, .44, -2.02, .9, -1.62, .034], [-.96, .765, -.54, .93, -.14, .975, .22, .95, .5, .87, .38, .8, 0, .775], [-1.02, .7, -.96, .41, -.82, .18, .2, .18, .31, .36, .36, .7, .4, .77, -.86, .75]],
  ronin: [[.52, .12, .3, -.62, 1.86, .86, .41, .62, -2.1, .9, -1.7, .058], [-.36, .92, .04, 1.12, .42, 1.185, .84, 1.15, 1.16, 1.02, 1.02, .95, .4, .92], [-.56, .86, -.53, .52, -.43, .27, .66, .27, .77, .48, .8, .87, .8, .92, -.38, .9]],
  dart: [[.46, .085, .38, -.3, 1.98, .865, .345, .62, -2.5, .86, -2.12, .046], [-.04, .925, .32, 1.08, .66, 1.135, 1.02, 1.1, 1.28, 1, 1.16, .95, .62, .925], [-.3, .86, -.28, .52, -.2, .29, .84, .29, .94, .5, .96, .9, .94, .945, -.1, .92]],
  titan: [[.6, .135, .66, -.92, 2.12, 1.12, .56, .6, -2.13, .92, -1.78, .075], [-.66, 1.2, -.22, 1.53, .26, 1.615, 1.42, 1.59, 1.66, 1.45, 1.6, 1.21, .4, 1.195], [-.82, 1.11, -.8, .76, -.7, .46, .34, .46, .44, .7, .47, 1.14, .42, 1.19, -.66, 1.17]],
  aero: [[.42, .085, .245, -1.16, 1.7, .735, .35, .46, -1.98, .9, -1.34, .046], [-.92, .8, -.5, .98, -.09, 1.035, .28, 1.01, .58, .925, .45, .84, .05, .81], [-1, .735, -.94, .445, -.8, .215, .22, .215, .34, .395, .39, .735, .43, .8, -.84, .785]]
};
/* Street lamps and tunnel lights that slide over the car. p: distance into the gap, gap (negative: rings of a tunnel), height, side. */
const LAMP = { p: { value: new THREE.Vector4(0, 44, 8.9, 8.6) }, c: { value: new THREE.Color(0, 0, 0) }, x: { value: 0 } };
const LAMP_GLSL = `uniform vec4 lmp;uniform vec3 lmc;uniform float lmx;
  vec3 lamps(vec3 P,vec3 R,float soft){if(lmc.g<=0.||R.y<.03)return vec3(0.);float t=(lmp.z-P.y)/R.y;vec2 q=P.xz+R.xz*t;float g=abs(lmp.y),z=mod(q.y-lmp.x+g*.5,g)-g*.5,k=smoothstep(170.,60.,abs(q.y))*smoothstep(.03,.12,R.y);if(lmp.y<0.)return lmc*smoothstep(.5+soft*2.,.1,abs(z))*k;float x=abs(q.x+lmx)-lmp.w,s=.18+soft+t*.006;return lmc*smoothstep(s,0.,max(abs(x)-.8,0.))*smoothstep(s,0.,max(abs(z)-.25,0.))*k;}`;
const HERO_GLSL = LAMP_GLSL + `
  uniform vec4 fin,gt;uniform vec3 fsh;
  uniform vec4 G0,G1,G2;uniform vec2 SW[7],DR[8];uniform vec4 bx;uniform vec3 bz;uniform sampler2D dec;uniform vec3 suit;varying vec3 vCam;float gEdg,gLine,gGlass,gCarb,gCoat;
  uniform float wr;
  float fb(vec2 p){float a=0.,k=.5;for(int i=0;i<4;i++){vec2 q=floor(p),f=fract(p);f=f*f*(3.-2.*f);vec4 h=fract(sin(vec4(dot(q,vec2(127.1,311.7)),dot(q+vec2(1.,0.),vec2(127.1,311.7)),dot(q+vec2(0.,1.),vec2(127.1,311.7)),dot(q+1.,vec2(127.1,311.7))))*43758.5);a+=k*mix(mix(h.x,h.y,f.x),mix(h.z,h.w,f.x),f.y);p=p*2.1+7.;k*=.5;}return a;}
  float h31(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.x+p.y)*p.z);}
  float sg(vec2 p,vec2 a,vec2 b){vec2 d=b-a,q=p-a;return length(q-d*clamp(dot(q,d)/dot(d,d),0.,1.));}
  float pS(vec2 p){float d=9.,s=1.;for(int i=0;i<7;i++){vec2 a=SW[i],b=SW[i==0?6:i-1];d=min(d,sg(p,a,b));if((a.y>p.y)!=(b.y>p.y)&&p.x<(b.x-a.x)*(p.y-a.y)/(b.y-a.y)+a.x)s=-s;}return d*s;}
  float pD(vec2 p){float d=9.;for(int i=0;i<8;i++)d=min(d,sg(p,DR[i],DR[i==0?7:i-1]));return d;}
  float hexa(vec2 p){p.x*=1.1547;p.y+=mod(floor(p.x),2.)*.5;p=abs(fract(p)-.5);return abs(max(p.x*1.5+p.y,p.y*2.)-1.);}
  float bxI(vec3 o,vec3 iv,vec3 c,vec3 h,out vec3 n){vec3 t0=(c-h-o)*iv,t1=(c+h-o)*iv,a=min(t0,t1),b=max(t0,t1);float N=max(a.x,max(a.y,a.z)),F=min(b.x,min(b.y,b.z));n=step(vec3(N),a);return N<F&&N>0.?N:99.;}
  float spI(vec3 o,vec3 d,vec3 c,vec3 r){vec3 q=(o-c)/r,e=d/r;float a=dot(e,e),b=dot(q,e),k=b*b-a*(dot(q,q)-1.);return k<0.?99.:max(0.,-b-sqrt(k))/a;}
  /* The cabin behind the glass: seats, dashboard, wheel, roll bar and the driver. */
  /* The wraps of the style shop, drawn over the paint. */
  vec3 wrapC(vec3 c,vec3 b,vec3 p,vec3 n,float w){float s=smoothstep(.42,.58,abs(n.x)),L=(p.z-bx.x)/(bx.y-bx.x);vec2 q=mix(p.xz,p.zy+vec2(0.,.35),step(.5,s));
    if(wr<1.5)return c;
    if(wr<2.5){float d=p.y*.9+p.z*.42-.42,e=abs(p.x)*.9-p.z*.5-.30;float k=s>.5?smoothstep(w,-w,abs(d)-.10)+smoothstep(w,-w,abs(d+.19)-.025):smoothstep(w,-w,abs(e)-.12);return mix(c,b,clamp(k,0.,1.));}
    if(wr<3.5){vec2 i=floor(q*11.);float a=h31(vec3(floor(q*3.7),3.))*.62+h31(vec3(i,5.))*.38;return a>.58?c*.22:a>.44?mix(c,b,.75):a>.30?c*.62:c;}
    if(wr<4.5){vec2 i=floor(q*7.);float k=smoothstep(.36,.80,L+(h31(vec3(i,1.))-.5)*.34);return mix(c,mix(vec3(.012),vec3(.9),mod(i.x+i.y,2.)),step(.5,k));}
    if(wr<5.5){float k=max(smoothstep(.55,.7,n.y),smoothstep(.02,-.02,p.y-.36));return mix(c,vec3(.010,.011,.013),k);}
    if(wr<6.5){float k=smoothstep(.12,.95,L),h=hexa(q*5.6),W=.06+.86*k*k;return mix(c,b,smoothstep(W+w*9.,W-w*9.,h)*step(.10,L));}
    if(wr<7.5){float a=s>.5?p.y*1.25:abs(p.x),n1=fb(vec2(a*6.,L*4.)),k=.16+.50*pow(abs(sin(a*12.5+n1*3.4)),.8)+.10*n1-L*1.02;vec3 h=mix(vec3(1.,.70,.06),vec3(.95,.20,.01),smoothstep(.0,.16,k));h=mix(h,vec3(.42,.012,.006),smoothstep(.16,.50,k));return mix(c,mix(vec3(.012,.004,.0),h,smoothstep(.0,.014,k)),smoothstep(-.018,-.010,k));}
    if(wr<8.5){float f=fb(q*2.6+3.),g=fb(q*5.2+9.);vec3 a=mix(vec3(.008,.006,.04),vec3(.22,.03,.50),smoothstep(.35,.7,f));a=mix(a,vec3(.02,.34,.75),smoothstep(.48,.78,g)*.8);a+=vec3(.8,.25,.5)*smoothstep(.60,.80,f*g*2.1)*.7;vec2 i=floor(q*46.);float t=h31(vec3(i,2.));a+=step(.972,t)*smoothstep(.42,.1,length(fract(q*46.)-.5))*2.2;return a;}
    float k=smoothstep(.0,.03,abs(fract((p.z*.9+p.y*1.4)*1.1)-.5)-.36)*s;vec3 a=vec3(1.,.52,.07);return mix(a,vec3(.012,.012,.016),max(k,smoothstep(w,-w,p.y-.34)));}
  vec3 cabin(vec3 o,vec3 d){vec3 iv=1./(d+1e-5),n,m,c=vec3(.012,.013,.016);float by=G1.y,z0=G0.w+1.28,t=9.,q;
    for(int i=0;i<2;i++){float x=i==0?-.35:.35;q=bxI(o,iv,vec3(x,by-.16,z0),vec3(.21,.36,.07),n);if(q<t){t=q;vec3 p=o+d*q;float e=abs(p.x-x);c=mix(vec3(.035),suit*.34,smoothstep(.12,.13,e)*smoothstep(.19,.18,e));c*=.55+.45*n.y+.35*abs(n.z);}q=bxI(o,iv,vec3(x,by+.235,z0+.01),vec3(.11,.075,.05),n);if(q<t){t=q;c=vec3(.05)*(.6+n.y);}}
    q=bxI(o,iv,vec3(0.,by-.13,G0.w+.50),vec3(.68,.12,.22),n);if(q<t){t=q;vec3 p=o+d*q;c=vec3(.03)*(.4+n.y);if(n.z>.5&&abs(p.x+.35)<.17&&p.y>by-.10)c=vec3(.10,.35,.8)*(.6+.4*sin(p.x*140.));}
    q=(G0.w+.86-o.z)*iv.z;if(q>0.&&q<t){vec3 p=o+d*q;float r=length((p.xy-vec2(-.35,by-.04))*vec2(1.,1.1));if(abs(r-.165)<.017||(r<.16&&(abs(p.y-by+.04)<.02||r<.045))){t=q;c=vec3(.05);if(r>.13&&p.y>by+.09)c=vec3(.9,.35,.05);}}
    q=(G0.w+1.62-o.z)*iv.z;if(q>0.&&q<t){vec3 p=o+d*q;float r=max(abs(p.x)-.50,p.y-(by+G1.z-.10));if(abs(r)<.022&&p.y>by-.3||abs(abs(p.x)-.9*(by+G1.z-.1-p.y))<.02&&p.y<by+G1.z-.1){t=q;c=vec3(.16,.17,.19);}}
    q=spI(o,d,vec3(-.35,by-.13,z0-.17),vec3(.235,.29,.16));if(q<t){t=q;vec3 p=o+d*q;c=suit*.42*(.55+.8*smoothstep(by-.35,by+.15,p.y));if(abs(abs(p.x+.35)-.10)<.028)c=vec3(.02);}
    q=spI(o,d,vec3(-.35,by+.245,z0-.19),vec3(.128,.142,.15));if(q<t){t=q;vec3 p=o+d*q-vec3(-.35,by+.245,z0-.19);c=mix(vec3(.75),suit,smoothstep(.035,.03,abs(p.x)));if(p.z<-.03&&abs(p.y-.01)<.045)c=vec3(.01,.02,.05);c*=.55+.5*smoothstep(-.12,.12,p.y);}
    return c;}`;
const decalTex = no => {
  if (no) return decalTex['n' + no] ||= canvasTex(512, 256, (g, w, h) => { g.scale(.5, .5); decalDraw(g, no, ['TURBO', 'APEX', 'VOLT', 'NITRO', 'RALLY'][no % 5]); });
  const P = Save.me || {}, k = (P.no || 7) + '|' + (P.plate || ''); if (decalTex.k === k) return decalTex.t; decalTex.k = k; const o = decalTex.t; decalTex.t = canvasTex(1024, 512, g => decalDraw(g, P.no || 7, 'ATOSHI')); decalTex.t.anisotropy = 8; if (o) o.dispose(); return decalTex.t;
};
function decalDraw(g, no, top) {
    g.textBaseline = 'middle'; g.textAlign = 'center'; g.fillStyle = '#fff'; g.font = '700 150px "Goldman",Arial'; g.fillText(top, 512, 74, 960); g.font = '700 84px "Goldman",Arial'; g.fillText('OVERDRIVE', 700, 210, 620); drawLogo(g, 20, 158, 100); g.fillStyle = '#fff'; g.font = '700 60px "Goldman",Arial'; g.fillText('RACING', 250, 212, 230);
    g.beginPath(); g.arc(128, 384, 122, 0, 7); g.fill(); g.fillStyle = '#10131c'; g.font = '700 150px "Goldman",Arial'; g.fillText(String(no), 128, 392, 205); g.lineWidth = 7; g.strokeStyle = '#10131c'; g.beginPath(); g.arc(128, 384, 110, 0, 7); g.stroke();
}
function carMat(M, o) {
  const [c, d, n] = M.tex, H = (o.logo || o.no) && SHAPE[M.id] && !o.wheel, m = new THREE.MeshPhysicalMaterial({ map: c, normalMap: n, metalness: 1, roughness: 1, clearcoat: o.wheel ? 0 : 1, clearcoatRoughness: .035, envMapIntensity: o.env || 1.32 });
  const U = m.userData.u = { dMap: { value: d }, paint: { value: new THREE.Color(o.paint || '#fff') }, stripe: { value: new THREE.Color(o.stripe || '#fff') }, sk: { value: o.stripe && !(o.wrap > 0) ? 1 : 0 }, head: { value: o.head || 1 }, tail: { value: o.tail || 1 }, fill: { value: o.fill || 0 }, logo: { value: LOGO_T() }, lk: { value: o.logo ? 1 : 0 }, hz: { value: new THREE.Vector4(M.nose + .78, .25, .02, .57) }, rimc: { value: new THREE.Color(o.rim || '#fff') }, rk: { value: o.rim ? 1 : 0 } };
  if (H) { const [g, s, r] = SHAPE[M.id], v2 = a => a.reduce((l, _, i) => i % 2 ? l : l.concat(new THREE.Vector2(a[i], a[i + 1])), []), V4 = i => ({ value: new THREE.Vector4(g[i], g[i + 1], g[i + 2], g[i + 3]) }); Object.assign(U, { G0: V4(0), G1: V4(4), G2: V4(8), SW: { value: v2(s) }, DR: { value: v2(r) }, bx: { value: new THREE.Vector4(M.nose, M.tail, M.hw, M.tailY) }, bz: { value: new THREE.Vector3(M.zf, M.zr, M.R) }, wr: { value: o.wrap || 0 }, fin: { value: new THREE.Vector4(...(o.fin || [.46, 1, 1, 0])) }, fsh: { value: new THREE.Color(o.fshift || o.paint || '#fff') }, gt: { value: new THREE.Vector4(...(o.tint || [0, 0, 0, 0])) }, lmp: LAMP.p, lmc: LAMP.c, dec: { value: decalTex(o.no) }, suit: { value: new THREE.Color(o.stripe || '#ff8a1f').lerp(new THREE.Color('#ff6a10'), .5) } }); }
  const DM = o.wheel ? null : m.userData.dm = newDents();
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vP,vN0;' + (H ? 'varying vec3 vCam;' : '')).replace('#include <begin_vertex>', '#include <begin_vertex>\nvP=position;vN0=normal;' + (H ? 'vCam=(inverse(modelMatrix)*vec4(cameraPosition,1.)).xyz;' : ''));
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vP,vN0;uniform sampler2D dMap,logo;uniform vec3 paint,stripe;uniform vec4 hz;uniform float sk,head,tail,lk,fill;uniform vec3 rimc;uniform float rk;vec3 dx,pc;float pm,em,pa;' + (H ? HERO_GLSL : ''))
      .replace('#include <map_fragment>', `vec3 cx=texture2D(map,vMapUv).rgb;dx=texture2D(dMap,vMapUv).rgb;pm=smoothstep(.55,.95,dx.b);em=1.-smoothstep(.08,.42,dx.b);${o.wheel ? 'cx=mix(cx,rimc*clamp(dot(cx,vec3(.5))*1.15+.10,0.,1.1),rk*step(.5,pm));cx=mix(cx,vec3(dot(cx,vec3(.3,.5,.2))*.8),step(max(cx.r,max(cx.g,cx.b)),.09));if(pm>.5)dx.g=max(dx.g,.23);diffuseColor.rgb=cx;' : `
        pc=paint;float ax=abs(vP.x);float st=smoothstep(.095,.102,ax)*smoothstep(.245,.238,ax)*smoothstep(.25,.45,vN0.y)*sk;pc=mix(pc,stripe,st);${H ? 'if(wr>1.5)pc=wrapC(paint,stripe,vP,vN0,fwidth(vP.y)+fwidth(vP.z)+.0008);' : ''}
        ${H ? `float x=vP.x,y=vP.y,z=vP.z,hw=bx.z,sf=smoothstep(.45,.6,abs(vN0.x)),tf=smoothstep(.45,.6,vN0.y),w=fwidth(y)+fwidth(z)+fwidth(x)*.5;vec3 V0=normalize(vCam-vP);
        float gp=9.;if(sf>0.&&y<G1.y+.06){gp=pD(vec2(z,y));if(y<.62)gp=min(gp,abs(z-bx.x-.62+.25*(y-.5)));if(y<.70)gp=min(gp,abs(z-bx.y+.40-.25*(y-.5)));gp=min(gp,abs(length(vec2(z-1.02,y-.80))-.062));}
        if(tf>0.&&z<G0.w+.02)gp=min(gp,abs(max(max(bx.x+.36+.25*ax*ax/(hw*hw)-z,z-G0.w+.03),ax-.60*hw+.10*(1.-smoothstep(bx.x+.3,G0.w,z)))));
        if(tf>0.&&z>G1.x-.70)gp=min(gp,abs(max(max(G1.x-.62-z,z-bx.y+.26),ax-.56*hw)));
        float cl=pm;pa=clamp((dx.b-.5)*2.,0.,1.);if(em<.2&&dx.g>.10){float k=smoothstep(.030,.016,gp);pa=max(pa,k);pm=max(pm,k);}
        float hd=sf*(length(max(abs(vec2(y-.60,z-.36))-vec2(.004,.075),0.))-.009);if(sf>.5&&hd<.012&&pm>.5)gp=min(gp,abs(hd-.004));
        if(z<-.9&&vN0.y>.15&&y>G0.z+G0.y+.03){vec2 a=vec2(G1.w,G2.x),d=vec2(G2.y,G2.z)-a,q=vec2(ax,z)-a;float t=clamp(dot(q,d)/dot(d,d),0.,1.),e=length(q-d*t)-G2.w*(1.05-.45*t);if(abs(e)<.03&&dx.r>.2){float k=smoothstep(-w,w,e-.007);pa=pm=k;em=e<0.?1.:0.;cx=vec3(k>.5?1.:.006);dx.g=mix(.12,.26,k);}}
        if(z<bx.x+.7&&vN0.z<-.25){float v=y-G0.z,c=ax-.755*hw,q=min(max(abs(v)-G0.y,ax-G0.x-v*.35),max(abs(v-.015+.25*c)-G0.y*.92,abs(c)-.115+v*.25))-.014;if(abs(q)<.022&&em<.3){float k=smoothstep(-w,w,q);pa=pm=k;cx=vec3(k>.5?1.:.012);dx.g=mix(.4,.26,k);}}
        gLine=smoothstep(.0024+w*.7,.0010,gp)*pm;gEdg=smoothstep(.0045+w*1.6,.0030+w*.7,gp)*(1.-gLine)*pm;
        /* side window edge */
        gGlass=(1.-pm)*(1.-em)*smoothstep(.14,.07,dx.g);if(sf>.5&&y>G1.y-.02){float q=pS(vec2(z,y))-.035;if(abs(q)<.05){float g=smoothstep(w,-w,q),t=smoothstep(w,-w,abs(q-.009)-.009);gGlass=g*(1.-t);float o=1.-smoothstep(.018,.018+w*2.,q);pm=mix(1.,0.,max(g,t))*step(0.,q)*smoothstep(.0,.01,q);pa=pm;cx=mix(vec3(.004),vec3(.02),t);dx.g=mix(.03,.22,t);if(pm>.5){dx.g=.26;cx=vec3(1.);}}}
        gCoat=1.;gCarb=0.;
        if(gGlass>.5){cx=mix(cabin(vP-V0*.02,-V0)*.36,gt.rgb,gt.a);cx=mix(cx,vec3(dot(cx,vec3(.3,.6,.1))),.45);if(z<0.&&vN0.y>.3&&y>G1.y+G1.z-.135){vec2 q=vec2(x/.92+.5,(y-(G1.y+G1.z-.135))/.075);cx=vec3(.012);if(q.x>0.&&q.x<1.&&q.y>0.&&q.y<1.){float a=texture2D(dec,vec2(1.-q.x,1.-(1.-q.y)*.29)).a;cx=mix(cx,vec3(.9),a);}dx.g=.2;}}
        /* lamps: three projectors and a light guide in front, blocks of light at the back */
        else if(em>.35&&z<0.){vec2 a=vec2(G1.w,G2.x),b=vec2(G2.y,G2.z),d=b-a,q=vec2(ax,z)-a;float L=length(d),t=dot(q,d)/(L*L),e=(q.x*d.y-q.y*d.x)/L,W=G2.w*(1.05-.45*clamp(t,0.,1.));cx=vec3(.006);float g=0.;for(int i=0;i<3;i++){float c=(.20+.27*float(i));vec2 p=vec2((t-c)*L,e+W*.12)/(W*.60);float r=length(p);g+=smoothstep(.62,.30,r)*.55+smoothstep(.10,.0,abs(r-.80))*.10;}g+=smoothstep(W*.13,W*.05,abs(abs(e)-W*.80))*smoothstep(-.12,0.,t)*.75;cx=mix(vec3(.010,.012,.016),vec3(.92,.96,1.),clamp(g,0.,1.));em=1.;}
        else if(em>.35){float v=(y-bx.w)/.045;float b=smoothstep(.07,.13,abs(fract(ax*15.)-.5)*2.*.5+.02);float g=smoothstep(.16,.06,abs(v-.62))+smoothstep(.55,.45,abs(v+.35))*b*(.35+.65*step(.42,ax));cx=mix(vec3(.05,.0,.002),vec3(1.,.03,.02),clamp(g,0.,1.));em=1.;}
        /* honeycomb grilles, then carbon on everything black */
        else if(pm<.5){bool f=z<bx.x+.75&&max(abs(y-G0.z)-G0.y,ax-G0.x-(y-G0.z)*.35)<.0,r=z>bx.y-.30&&y<bx.w-.085&&y>.30&&ax<hw*.8&&vN0.z>.4,sd=z<bx.x+.8&&vN0.z<-.25&&y<G0.z+G0.y&&y>.16;if(f||r||sd){float k=max(w*26.,.10),q=smoothstep(.16+k,.16,hexa(vP.xy*vec2(1.,1.)/.034)*.75);float fd=smoothstep(.028,.012,w);cx=mix(vec3(.012),mix(vec3(.002),vec3(.055,.057,.062),q),fd);dx.g=mix(.55,.28,q*fd);}
        else if(dx.r>.12&&max(cx.r,cx.b)<.10){vec3 an=abs(vN0);vec2 q=(an.y>an.x&&an.y>an.z?vP.xz:an.x>an.z?vP.zy:vP.xy)*72.;vec2 i=floor(q),f2=fract(q);float tw=mod(i.x+i.y,4.);bool h=tw<2.;float c=h?f2.y:f2.x;float s=sqrt(max(0.,1.-(c*2.-1.)*(c*2.-1.)));float fd=smoothstep(.016,.005,w);cx=vec3(mix(.020,(h?.034:.012)*(.45+.75*s),fd));gCarb=smoothstep(.45,.85,dx.r);dx.g=.36;cx*=.25+.75*gCarb;}}
        /* paint: metal flakes and a deeper tone at the edges */
        if(pm>.5){float nv=clamp(dot(normalize(vN0),V0),0.,1.);pc=mix(pc,fsh,fin.w*pow(1.-nv,1.35));pc*=mix(.62,1.06,smoothstep(.0,.75,nv));dx.g=clamp(dx.g*fin.y,.03,.7);}
        if(ax>.6&&sf>.3&&pm>.5){float sx=x>0.?-1.:1.;vec2 c=vec2(-.10,.555),q=(vec2(z,y)-c)/.40;q.x*=sx;q+=.5;if(q.x>0.&&q.x<1.&&q.y>0.&&q.y<1.){vec4 a=texture2D(dec,vec2(q.x*.25,q.y*.5));pc=mix(pc,a.rgb,a.a);}
          q=(vec2(z,y)-vec2(.02,.262))/vec2(1.30,.105);q.x*=sx;q+=.5;if(q.x>0.&&q.x<1.&&q.y>0.&&q.y<1.){vec4 a=texture2D(dec,vec2(q.x,.5+q.y*.19));pc=mix(pc,a.rgb,a.a);}
          float sw=smoothstep(.0,.0+w,.018-abs(y-.345-.09*(z+.6)))*step(-.80,z)*step(z,.62);pc=mix(pc,stripe,sw*sk);}` : ''}
        if(lk>0.){vec2 q=(vP.xz-vec2(0.,hz.x))/(hz.y*2.)+.5;if(vN0.y>.5){pc=mix(pc,vec3(.95),smoothstep(.57,.56,length(q-.5)));}if(vN0.y>.5&&q.x>0.&&q.x<1.&&q.y>0.&&q.y<1.){vec4 l=texture2D(logo,vec2(q.x,1.-q.y));pc=mix(pc,l.rgb,l.a);}${H ? '' : 'q=vec2(vP.x>0.?-(vP.z-hz.z):(vP.z-hz.z),vP.y-hz.w)/.42+.5;q.x=1.-q.x;if(ax>.6&&abs(vN0.x)>.6)pc=mix(pc,vec3(.95),smoothstep(.57,.56,length(q-.5)));if(ax>.6&&abs(vN0.x)>.6&&q.x>0.&&q.x<1.&&q.y>0.&&q.y<1.){vec4 l=texture2D(logo,q);pc=mix(pc,l.rgb,l.a);}'}}
        ${H ? 'diffuseColor.rgb=mix(max(cx-pa,0.)+pa*pc,vec3(.004),gLine*.92);diffuseColor.rgb*=1.+gEdg*.55;if(gLine>.5)dx.g=.7;' : 'pa=clamp((dx.b-.5)*2.,0.,1.);diffuseColor.rgb=max(cx-pa,0.)+pa*pc;'}`}`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=dx.g;').replace('#include <metalnessmap_fragment>', `float metalnessFactor=pm*${o.wheel ? '.95' : H ? 'fin.x*(1.-gLine)' : '.38'};`)
      .replace('#include <emissivemap_fragment>', o.wheel ? '' : 'totalEmissiveRadiance+=cx*em*(vP.z<0.?head*vec3(1.):tail*vec3(1.,.55,.5))+pa*pc*fill*(.35+.65*max(vN0.y,0.));')
      .replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>\n#ifdef USE_CLEARCOAT\n${H ? 'material.clearcoat*=max(max(pm*fin.z,gGlass*.62),max(gCarb*.28,step(.5,em)))*(1.-gLine);' : 'material.clearcoat*=max(pm,1.-smoothstep(.08,.17,dx.g));'}\n#endif`)
      .replace('#include <aomap_fragment>', 'reflectedLight.indirectDiffuse*=dx.r;reflectedLight.indirectSpecular*=dx.r;reflectedLight.directDiffuse*=mix(1.,dx.r,.45);\n#ifdef USE_CLEARCOAT\nclearcoatSpecularIndirect*=smoothstep(.08,.62,dx.r);\n#endif');
    if (H) { s.uniforms.lmx = LAMP.x; s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', 'if(lmc.g>0.){if(lmp.y<0.){float gz=abs(lmp.y),bz=mod(vP.z-lmp.x+gz*.5,gz)-gz*.5;outgoingLight+=diffuseColor.rgb*lmc*.085*exp(-bz*bz*.09)*(.35+.65*clamp(normalize(vN0).y,0.,1.));}vec3 vv=normalize(vP-vCam),nn=normalize(vN0),rr=reflect(vv,nn);float f=.05+.95*pow(1.-clamp(-dot(vv,nn),0.,1.),5.);outgoingLight+=lamps(vP,rr,.10+.5*(1.-fin.z)*pm)*f*(pm>.5?mix(.25,1.,fin.z):gGlass>.5?1.:.12)*smoothstep(.08,.5,dx.r);}\n#include <opaque_fragment>'); } if (H) s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_maps>', `vec3 bn=texture2D(normalMap,vNormalMapUv,2.4).xyz*2.-1.;if(pm<.5&&em<.35&&gGlass<.5&&gCarb<.5)bn=mix(bn,texture2D(normalMap,vNormalMapUv).xyz*2.-1.,.5);normal=normalize(tbn*bn);if(pm>.5)nonPerturbedNormal=normal;
      if(pm>.5){vec3 c=vP*430.;float f=1.-smoothstep(.35,1.1,length(fwidth(c)));if(f>0.){vec3 i=floor(c);vec3 r=vec3(h31(i),h31(i+17.),h31(i+31.))-.5;normal=normalize(normal+r*.34*f);}}`);
    if (DM) dentShader(s, DM);
  }; m.customProgramCacheKey = () => 'car' + (o.wheel ? 'w' : H ? 'h' : ''); return m;
}
function farMat(o = {}) {
  const m = new THREE.MeshStandardMaterial({ metalness: .3, roughness: .3, envMapIntensity: 1.1 }), U = m.userData.u = { paint: { value: new THREE.Color(o.paint || '#fff') }, lamp: { value: o.lamp === undefined ? 1 : o.lamp }, tx: { value: o.tex ? 1 : 0 }, cM: { value: o.tex ? o.tex[0] : null }, dM: { value: o.tex ? o.tex[1] : null } };
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aC;attribute vec2 aO,uv2f;varying vec4 vC4;varying vec2 vO2,vT2;varying vec3 vPt;varying float vZ;uniform vec3 paint;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvC4=vec4(pow(aC.rgb,vec3(2.2)),aC.a);vO2=aO;vT2=uv2f;vZ=position.z;vPt=paint;\n#ifdef USE_INSTANCING_COLOR\nvPt*=instanceColor;\n#endif');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vC4;varying vec2 vO2,vT2;varying vec3 vPt;varying float vZ;uniform float lamp,tx;uniform sampler2D cM,dM;vec4 kC;vec2 kO;').replace('#include <map_fragment>', 'kC=vC4;kO=vO2;if(tx>.5&&vT2.x<.9995){vec3 dd=texture2D(dM,vT2).rgb;kC=vec4(texture2D(cM,vT2).rgb,dd.b);kO=vec2(dd.g,dd.r);}float pm=smoothstep(.55,.95,kC.a),em=1.-smoothstep(.08,.42,kC.a);').replace('#include <color_fragment>', 'float pa=clamp((kC.a-.5)*2.,0.,1.);diffuseColor.rgb=max(kC.rgb-pa,0.)+pa*vPt;')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=max(.12,kO.x);').replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=kC.rgb*em*lamp*(vZ<0.?2.5:2.2);').replace('#include <aomap_fragment>', 'reflectedLight.indirectDiffuse*=kO.y;reflectedLight.indirectSpecular*=kO.y;');
    dentShader(s, m.userData.dm, 1);
  }; m.userData.dm = o.dm || newDents(); m.customProgramCacheKey = () => 'carfar2'; return m;
}

/* ---------- Ground, cliffs and boulders: textures laid in world space, so nothing stretches ---------- */
const WORLD_V = s => s.replace('#include <common>', '#include <common>\nvarying vec3 vWP,vWN;').replace('#include <project_vertex>', `#include <project_vertex>
  {vec4 gw=vec4(transformed,1.);vec3 gn=objectNormal;
  #ifdef USE_INSTANCING
  gw=instanceMatrix*gw;mat3 gm=mat3(instanceMatrix);gn=gm*(gn/vec3(dot(gm[0],gm[0]),dot(gm[1],gm[1]),dot(gm[2],gm[2])));
  #endif
  vWP=(modelMatrix*gw).xyz;vWN=normalize(mat3(modelMatrix)*gn);}`);
function groundMat(o) {
  const m = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0, vertexColors: !!o.vc, envMapIntensity: .5 }), U = { fc: { value: Tex.get(`tex/${o.flat}_c.webp`, true) }, fn: { value: Tex.get(`tex/${o.flat}_n.webp`) }, rc: { value: Tex.get('tex/rock_c.webp', true) }, rn: { value: Tex.get('tex/rock_n.webp') }, sc: { value: Tex.get('tex/sand_c.webp', true) }, tint: { value: new THREE.Color(o.tint || '#fff') }, rt: { value: new THREE.Color(o.rockTint || '#fff') }, S: { value: new THREE.Vector4(o.fs || .25, o.rs || .1, o.beach || -999, o.cut || .7) } };
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U); s.vertexShader = WORLD_V(s.vertexShader);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vWP,vWN;uniform sampler2D fc,fn,rc,rn,sc;uniform vec3 tint,rt;uniform vec4 S;vec3 gN;`)
      .replace('#include <map_fragment>', `vec3 n0=normalize(vWN);float far=smoothstep(30.,170.,length(vWP-cameraPosition));vec2 a=vWP.xz*S.x,a2=vWP.xz*S.x*.19+.37;
        vec3 mac=texture2D(rc,vWP.xz*.011).rgb;float mv=.72+.95*mac.g;vec3 f=mix(texture2D(fc,a).rgb,texture2D(fc,a2).rgb,.35+.5*far)*mv;vec3 nf=mix(texture2D(fn,a).xyz,texture2D(fn,a2).xyz,.3+.5*far)*2.-1.;
        float bz=smoothstep(S.z+2.4,S.z,vWP.y+mac.r*2.);if(bz>0.)f=mix(f,texture2D(sc,a*.8).rgb*1.05,bz);
        vec2 kx=vec2(vWP.z,vWP.y)*S.y,kz=vec2(vWP.x,vWP.y)*S.y;float wx=smoothstep(.35,.65,abs(n0.x)/(abs(n0.x)+abs(n0.z)+1e-4));vec3 r1=mix(texture2D(rc,kz).rgb,texture2D(rc,kx).rgb,wx),r2=mix(texture2D(rc,kz*3.7).rgb,texture2D(rc,kx*3.7).rgb,wx);vec3 r=r1*mix(r2*2.6,vec3(1.),.45+.4*far)*rt*(.86+.28*sin(vWP.y*.33+mac.r*5.));
        vec3 m1=texture2D(rn,kz).xyz*2.-1.,m2=texture2D(rn,kx).xyz*2.-1.,m3=texture2D(rn,kz*3.7).xyz*2.-1.,m4=texture2D(rn,kx*3.7).xyz*2.-1.;vec2 rz=m1.xy+m3.xy*(1.-far)*.8,rx=m2.xy+m4.xy*(1.-far)*.8;
        float k=smoothstep(S.w-.09,S.w+.09,n0.y+(mac.r-.4)*.28);diffuseColor.rgb*=mix(r,f*tint,k);
        vec3 nF=normalize(vec3(n0.x+nf.x*1.1,n0.y,n0.z-nf.y*1.1)),nR=normalize(n0+1.25*mix(vec3(rz.x*sign(n0.z+1e-4)*0.+rz.x,rz.y,0.),vec3(0.,rx.y,rx.x),wx));gN=normalize(mix(nR,nF,k));`)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal=normalize((viewMatrix*vec4(gN,0.)).xyz);');
  }; m.customProgramCacheKey = () => 'ground' + (o.vc ? 1 : 0); return m;
}

/* ---------- The road: worn asphalt, stones, paint, puddles, raindrop rings and a mirror ---------- */
const HEAD = { p: { value: new V3() }, d: { value: new V3(0, 0, -1) } };
function roadMat(L, mirror, extra) {
  const m = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0, emissive: '#fff', emissiveMap: extra.em, emissiveIntensity: extra.ek }), U = m.userData.u = { rC: { value: Tex.get('tex/road_c.webp', true) }, rD: { value: Tex.get('tex/road_d.webp') }, rX: { value: Tex.get('tex/road_x.webp') }, aC: { value: Tex.get('tex/asph_c.webp') }, aN: { value: Tex.get('tex/asph_n.webp') }, tint: { value: new THREE.Color(L.road || '#fff') }, wet: { value: L.wet || 0 }, rain: { value: L.drops ? 1 : 0 }, tm: TIME, hp: HEAD.p, hd: HEAD.d, hk: { value: L.night ? 1 : 0 }, lift: { value: L.lift || 1 }, mir: { value: mirror ? mirror.rt.texture : null }, mM: { value: mirror ? mirror.mat : new THREE.Matrix4() }, mk: { value: mirror ? 1 : 0 }, dust: { value: new THREE.Color(L.dust || '#000') }, dk: { value: L.dust ? .5 : 0 }, cv: Wx.u.cv, px: Wx.u.px, gr: { value: extra.grime ? 1 : 0 } }, HB = extra.harbour; if (HB) Object.assign(U, HB.u);
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U); s.vertexShader = WORLD_V(s.vertexShader).replace('varying vec3 vWP,vWN;', 'varying vec3 vWP,vWN;varying vec2 vR;varying vec4 vM;varying float vDry;uniform mat4 mM;uniform vec2 cv[6];').replace('#include <uv_vertex>', '#include <uv_vertex>\nvR=uv;vDry=0.;{float sS=uv.y*24.;for(int i=0;i<6;i++)vDry=max(vDry,smoothstep(cv[i].x-2.,cv[i].x+16.,sS)*(1.-smoothstep(cv[i].y-16.,cv[i].y+2.,sS)));}').replace('vWN=normalize(mat3(modelMatrix)*gn);', 'vWN=normalize(mat3(modelMatrix)*gn);vM=mM*vec4(vWP,1.);');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vWP,vWN;varying vec2 vR;varying vec4 vM;varying float vDry;uniform float gr;${HB ? 'uniform vec4 px[4];uniform vec4 um;uniform vec3 uc;' : ''}uniform sampler2D rC,rD,aC,aN,mir,rX;uniform vec3 tint,dust;uniform float wet,rain,tm,mk,dk,hk,lift;uniform vec3 hp,hd;vec3 gN;float pud,damp;
      float hr(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
      vec2 rings(vec2 p){vec2 o=vec2(0.);for(int k=0;k<2;k++){vec2 q=p*(k==0?2.3:3.7)+float(k)*5.3;vec2 i=floor(q),f=fract(q)-.5;float r=hr(i+float(k)*9.),T=fract(tm*(1.3+r)+r*9.);vec2 c=f-(vec2(hr(i+2.),hr(i+5.))-.5)*.5;float d=length(c);float w=sin((d-T*.42)*62.)*smoothstep(.06,.0,abs(d-T*.42))*(1.-T);o+=c/(d+.001)*w;}return o;}`)
      .replace('#include <map_fragment>', `vec2 me=vec2(vR.x*22.,vR.y*24.);float dist=length(vWP-cameraPosition),far=smoothstep(14.,70.,dist);vec3 b=texture2D(rC,vR).rgb,q=texture2D(rD,vR).rgb;b*=.455;{vec3 bl=texture2D(rC,vR,3.5).rgb*.455;b=mix(b,max(b,bl),.62);}vec2 u1=me/1.6,u2=vec2(me.y,-me.x)/4.3;
        float g=1.+(texture2D(aC,u1).g*1.25+texture2D(aC,u2).g*.75-1.)*.62;float gr=mix(g,1.,q.b*.45);float mac=texture2D(rD,vec2(vR.x*.5+.2,vR.y*.083)).r-texture2D(rD,vec2(vR.x*.31,vR.y*.047+.4)).g*.35;
        float lp=abs(abs(fract(vR.x*4.)-.5)-.235),tyre=exp(-lp*lp*210.)*(.75+.5*q.g)*(1.-q.b);vec3 al=b*gr*tint*(.72+.5*clamp(mac,0.,1.))*lift*(1.-.30*tyre);al=mix(al,dust*(.35+.4*g),dk*smoothstep(.36,.5,abs(vR.x-.5)+q.g*.10-.03));
        vec3 wx=texture2D(rX,vec2(vR.x,vR.y*.5)).rgb;float wn=1.-q.b;al*=1.-wx.r*.26*wn;al=mix(al,al*.42,wx.g*.8*wn);al*=1.-wx.b*.34;al*=1.+(texture2D(aC,u1*2.7).g-.5)*.55*(1.-smoothstep(3.,22.,dist));float pl=q.g*.62+texture2D(rD,vec2(vR.x*.7+.13,vR.y*.41+.2)).g*.62;float wt=wet*(1.-.86*vDry)*mix(.88,1.06,clamp(mac+.5,0.,1.));${HB ? 'for(int i=0;i<4;i++){vec2 e=vec2(vR.y*24.-px[i].x,(vR.x-.5)*22.-px[i].y)/px[i].zw;pl+=.36*exp(-dot(e,e)*1.4);}' : ''}pud=wt>.02?smoothstep(.0,.075,pl-mix(.86,.585,wt)):0.;damp=wt>0.?clamp(wt*1.15-tyre*.30*(1.-rain),0.,1.):0.;{float eg=smoothstep(.415,.485,abs(vR.x-.5)+q.g*.045-.02)*gr;al*=1.-.42*eg*(.6+.8*q.g);}al*=mix(1.,.46,max(damp*.9,pud));diffuseColor.rgb=al;
        vec3 n1=texture2D(aN,u1).xyz*2.-1.,n2=texture2D(aN,u2).xyz*2.-1.;vec2 nn=(n1.xy+n2.xy*.6)*(1.-far)*mix(1.,.45,damp)*(1.-pud);if(rain>.02)nn+=rings(me)*.42*rain*(1.-vDry)*(1.-smoothstep(8.,34.,dist))*max(pud,.25);
        gN=normalize(vec3(vWN.x+nn.x,vWN.y,vWN.z+nn.y));`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(mix(q.r-.20*tyre,.36+.12*q.r,damp),.035,pud);roughnessFactor=clamp(roughnessFactor-(wx.g*.38+wx.b*.22+wx.r*.08)*(1.-pud),.03,1.);')
      .replace('#include <normal_fragment_maps>', 'normal=normalize((viewMatrix*vec4(gN,0.)).xyz);')
      .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.directSpecular=min(reflectedLight.directSpecular,vec3(.42));')
      .replace('#include <opaque_fragment>', `if(hk>0.){vec3 hv=vWP-hp;float z=dot(hv,hd);vec3 sd=normalize(cross(hd,vec3(0.,1.,0.)));float x=dot(hv,sd);float a=0.;for(int i=0;i<2;i++){float o=(x-(i==0?-.62:.62))/max(z*.20+.35,.1);a+=exp(-o*o*1.7);}a*=smoothstep(1.5,7.,z)*exp(-z*.030)*step(0.,z);outgoingLight+=diffuseColor.rgb*vec3(1.,.95,.86)*a*1.3;}${HB ? HB.glsl : ''}
        if(mk>0.){vec3 V=normalize(cameraPosition-vWP);vec3 dn=gN-vWN;float fr=.03+.97*pow(1.-clamp(dot(V,normalize(vWN+dn*.25)),0.,1.),4.2);vec2 mu=vM.xy/vM.w+vec2(dn.x,dn.z)*vec2(.10,.16);float ro=mix(.075,.006,pud)*(.35+.65*smoothstep(2.,40.,dist))*mix(1.25,1.,damp);vec3 R=vec3(0.);float W=0.;for(int i=-3;i<4;i++){float w=exp(-float(i*i)*.16);R+=min(texture2D(mir,mu+vec2(float(i&1)*.0016,float(i)*ro*.36)).rgb,vec3(9.))*w;W+=w;}R/=W;outgoingLight=mix(outgoingLight,outgoingLight*.55+R*vec3(.96,.98,1.),clamp(fr*mix(.62*damp,1.,pud)*1.25,0.,.94));}
        #include <opaque_fragment>`);
  }; m.customProgramCacheKey = () => 'road5' + (HB ? 'h' : ''); return m;
}
/* Draws the scene from below the road, so wet asphalt shows a true reflection. */
class Mirror {
  constructor() { this.rt = new THREE.WebGLRenderTarget(8, 8, { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }); this.cam = new THREE.PerspectiveCamera(); this.mat = new THREE.Matrix4(); this.v = Array.from({ length: 8 }, () => new V3()); this.pl = new THREE.Plane(); this.q = new THREE.Vector4(); }
  size(w, h) { this.rt.setSize(Math.max(8, w | 0), Math.max(8, h | 0)); }
  render(r, scene, cam, P, N, hide) {
    const [cp, view, look, tgt, up, t] = this.v, c = this.cam; cam.updateMatrixWorld(); cp.setFromMatrixPosition(cam.matrixWorld); view.copy(P).sub(cp); if (view.dot(N) > 0) return; view.reflect(N).negate().add(P);
    look.set(0, 0, -1).applyQuaternion(cam.quaternion).add(cp); tgt.copy(P).sub(look).reflect(N).negate().add(P); c.position.copy(view); up.set(0, 1, 0).applyQuaternion(cam.quaternion).reflect(N); c.up.copy(up); c.lookAt(tgt); c.near = cam.near; c.far = 520; c.projectionMatrix.copy(cam.projectionMatrix); c.updateMatrixWorld();
    this.mat.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(c.projectionMatrix).multiply(c.matrixWorldInverse);
    const pl = this.pl.setFromNormalAndCoplanarPoint(N, P).applyMatrix4(c.matrixWorldInverse), k = this.q.set(pl.normal.x, pl.normal.y, pl.normal.z, pl.constant), e = c.projectionMatrix.elements, s = new THREE.Vector4((Math.sign(k.x) + e[8]) / e[0], (Math.sign(k.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]); k.multiplyScalar(2 / k.dot(s)); e[2] = k.x; e[6] = k.y; e[10] = k.z + 1 - .003; e[14] = k.w;
    const vis = hide.map(o => o.visible); hide.forEach(o => o.visible = false); const sh = r.shadowMap.autoUpdate, tg = r.getRenderTarget(); r.shadowMap.autoUpdate = false; r.setRenderTarget(this.rt); r.clear(); r.render(scene, c); r.setRenderTarget(tg); r.shadowMap.autoUpdate = sh; hide.forEach((o, i) => o.visible = vis[i]);
  }
  dispose() { this.rt.dispose(); }
}

/* ---------- Skies: ray-traced panoramas ---------- */
const SKY_GLSL = `vec3 skyAt(sampler2D m,vec3 d){float el=asin(clamp(d.y,-1.,1.));vec2 u=vec2(atan(d.x,-d.z)/6.2831853,(max(el,-.045)+.05)/1.62);u.x=fract(u.x);vec3 s=pow(texture2D(m,u).rgb,vec3(2.2));return s/(1.004-s);}`;
function skyPic(L, ds = 0) {
  const t = Tex.get(`tex/sky_${L.pic}.webp`, false, { nomip: 1, aniso: 1 }), m = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { m: { value: t }, fog: { value: L.fogC }, flash: FLASH, k: { value: 1 }, mi: { value: 0 }, ds: { value: ds } }, vertexShader: 'varying vec3 v;void main(){v=position;vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.);gl_Position=p.xyww;}', fragmentShader: `varying vec3 v;uniform sampler2D m;uniform vec3 fog;uniform float flash,k,ds,mi;${SKY_GLSL}void main(){vec3 d=normalize(v);vec3 c=skyAt(m,d);c=c/(1.+c*.10);c+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.98,78.23)))*43758.5)-.5)*.008*c;c+=vec3(.6,.85,1.)*flash*(.12+c*1.6);c=mix(c,fog,smoothstep(.035,-.02,d.y));c=mix(c,vec3(dot(c,vec3(.3,.59,.11))),ds)*k;c=mix(c,fog*1.12,mi*(1.-.45*smoothstep(.05,.9,d.y)));gl_FragColor=vec4(c,1.);}` });
  const o = new THREE.Mesh(new THREE.SphereGeometry(100, 40, 24), m); o.frustumCulled = false; o.renderOrder = -10; return o;
}

/* ---------- City buildings: glass that reflects the sky, and lit rooms with real depth behind it ---------- */
const Fac = {
  t: null,
  /* Six fronts, modelled and rendered for this game: colour and glass in one picture, surface direction and depth in the other. */
  load() { if (this.p) return this.p; const n = LITE ? 512 : 768, L = 6, A = new Uint8Array(n * n * 4 * L), B = new Uint8Array(n * n * 4 * L), mk = d => { const t = new THREE.DataArrayTexture(d, n, n, L); t.format = THREE.RGBAFormat; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = LITE ? 4 : 8; t.needsUpdate = true; return t; };
    return this.p = Promise.all(['c', 'n', 'g'].map(k => Assets.img(`tex/fac_${k}.webp`))).then(I => { const c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d', { willReadFrequently: true }), z = I[0].width / 3, rd = (im, i) => { g.drawImage(im, (i % 3) * z, (i / 3 | 0) * z, z, z, 0, 0, n, n); return g.getImageData(0, 0, n, n).data; }; for (let i = 0; i < L; i++) { const C = rd(I[0], i), N = rd(I[1], i), G = rd(I[2], i); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const s = (y * n + x) * 4, d = ((i * n + n - 1 - y) * n + x) * 4; A[d] = C[s]; A[d + 1] = C[s + 1]; A[d + 2] = C[s + 2]; A[d + 3] = G[s]; B[d] = N[s]; B[d + 1] = N[s + 1]; B[d + 2] = N[s + 2]; B[d + 3] = 255; } } this.t = [mk(A), mk(B)]; }).catch(e => { this.p = null; console.warn(e); }); },
  get() { if (this.t) return this.t; const d = new Uint8Array(4 * 6).fill(128), t = new THREE.DataArrayTexture(d, 1, 1, 6); t.needsUpdate = true; return [t, t]; }
};
const SHOPS = ['ATOSHI', 'CAFE 24', 'NOODLE BAR', 'PHARMACY', 'ARCADE', 'BOOKS', 'BAKERY', 'TEA HOUSE', 'MOTORS', 'FLOWERS', 'RAMEN', 'STUDIO', 'ATOSHI LIFE', 'MARKET', 'HOTEL', 'RECORDS'];
const LOWQ = { value: 0 }; /* 1 when the phone is slow: simpler buildings far away */
function buildingMat(L) {
  const signs = canvasTex(1024, 1024, (g, w, h) => { const C = ['#ff8a1f', '#fff4e0', '#ff4a5a', '#39e08a', '#c06aff', '#ffd23a', '#ffb070', '#7affc0', '#ff3a2a', '#ff8ac8', '#ffe9c8', '#9ad0ff', '#4aa8ff', '#8aff6a', '#ffcf7a', '#ff6ae0'], B = ['#10214f', '#2a1a10', '#33090f', '#07301c', '#160a30', '#1a2440', '#3a1a0c', '#0a2c2a']; SHOPS.forEach((s, i) => { const x = (i % 2) * 512, y = (i >> 1) * 128; g.fillStyle = B[i % 8]; g.fillRect(x, y, 512, 128); g.shadowBlur = 0; let x0 = x + 256; if (s.startsWith('ATOSHI')) { drawLogo(g, x + 24, y + 20, 88); x0 += 50; } g.fillStyle = C[i]; g.shadowColor = C[i]; g.shadowBlur = 14; g.textAlign = 'center'; g.textBaseline = 'middle'; let z = 74; do g.font = `700 ${z -= 2}px "Goldman",Arial`; while (g.measureText(s).width > (s.startsWith('ATOSHI') ? 350 : 450)); g.fillText(s, x0, y + 68); }); }, { aniso: 8 });
  const sun = new V3(...L.sun[2]).normalize();
  return new THREE.ShaderMaterial({
    uniforms: { t: TIME, lq: LOWQ, fA: { value: Fac.get()[0] }, fN: { value: Fac.get()[1] }, ng: { value: L.night ? 1 : 0 }, sky: { value: Tex.get(`tex/sky_${L.pic}.webp`, false, { nomip: 1, aniso: 1 }) }, conc: { value: Tex.get('tex/conc_c.webp', true) }, signs: { value: signs }, fc: { value: L.fogC }, fd: { value: L.dens }, nA: { value: new THREE.Color(L.edge[0]) }, nB: { value: new THREE.Color(L.edge[1]) }, sun: { value: sun }, sc: { value: new THREE.Color(L.sun[0]).multiplyScalar(L.sun[1] * .32) }, am: { value: new THREE.Color(L.hemi[0]).multiplyScalar(L.amb || .10) } },
    vertexShader: `attribute vec4 aEx;flat varying vec4 ex;flat varying vec2 sz;varying vec2 w;varying vec3 n,wp,vT;void main(){ex=aEx;vec3 s=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));vec3 q=position;vT=normalize(abs(normal.x)>.5?instanceMatrix[2].xyz:instanceMatrix[0].xyz);w=abs(normal.x)>.5?vec2((q.z+.5)*s.z,q.y*s.y):vec2((q.x+.5)*s.x,q.y*s.y);sz=abs(normal.x)>.5?s.zy:s.xy;if(normal.y>.5)w=(q.xz+.5)*s.xz;n=normalize(mat3(instanceMatrix)*(normal/s));vec4 m=instanceMatrix*vec4(position,1.);wp=m.xyz;gl_Position=projectionMatrix*viewMatrix*m;}`,
    fragmentShader: `flat varying vec4 ex;flat varying vec2 sz;varying vec2 w;varying vec3 n,wp,vT;uniform float t,fd,ng,lq;uniform vec3 fc,nA,nB,sun,sc,am;uniform sampler2D sky,conc,signs;uniform highp sampler2DArray fA,fN;${NOISE}${SKY_GLSL}
      /* Look into a room of size R from point f on its window. */
      vec3 room(vec2 f,vec3 R,vec3 rd,float h,vec3 lc,float shop,float k){vec3 p=vec3(f,0.),iv=1./rd;float tx=((rd.x>0.?R.x:0.)-p.x)*iv.x,ty=((rd.y>0.?R.y:0.)-p.y)*iv.y,tz=R.z*iv.z;float tm=min(tx,min(ty,tz));vec3 q=p+rd*tm;vec3 c;float fall=1./(1.+.10*dot(q-vec3(R.x*.5,R.y-.3,R.z*.5),q-vec3(R.x*.5,R.y-.3,R.z*.5)));
        vec3 wall=mix(vec3(.62,.56,.48),vec3(.42,.50,.58),fract(h*7.));if(tm==ty){if(rd.y>0.){float pl=step(abs(fract(q.x/1.8)-.5),.16)*step(abs(fract(q.z/1.6)-.5),.36);c=vec3(.55)+mix(.52,pl*4.5,k);}else c=vec3(.20,.15,.11)*(.7+.3*mix(.5,step(.5,fract(q.x*1.3)),k));}
        else if(tm==tz){c=wall;float a=vn(vec2(q.x*1.9+h*50.,floor(q.y*(shop>0.?2.6:.9))*3.+h*9.));if(shop>0.){c=wall*(.38+.5*vn(vec2(q.x*.7+h*40.,1.)))*(.7+.25*q.y);float cn=step(q.y,1.15),k2=max(k,.62);float gx=floor(q.x*1.6),gd=h21(vec2(gx,3.)+h*9.);vec3 gc=mix(vec3(.50,.36,.24),vec3(.24,.30,.38),step(.5,gd))*(.7+.5*gd);float sh=step(1.5,q.y)*step(q.y,1.5+gd*1.3)*smoothstep(.5,.40,abs(fract(q.x*1.6)-.5));c=mix(c,gc*1.15,sh*.85*k2);c=mix(c,vec3(.13,.09,.06),cn);}else{c*=mix(vec3(1.),vec3(.22,.18,.16),step(q.y,1.2+a*1.1)*step(.35,a)*k+(1.-k)*.35);vec2 pc=q.xy-vec2(R.x*(.25+.5*fract(h*13.)),1.95);float fr=step(max(abs(pc.x)-.55,abs(pc.y)-.36),0.);c=mix(c,vec3(.9,.86,.8)*.5,fr*k*step(.3,fract(h*5.)));c=mix(c,mix(vec3(.75,.30,.12),vec3(.10,.32,.62),fract(h*31.))*(.6+.6*vn(q.xy*5.)),step(max(abs(pc.x)-.48,abs(pc.y)-.29),0.)*k*step(.3,fract(h*5.)));}}
        else c=wall*.78;return c*lc*(.25+1.25*fall);}
      void main(){vec3 V=wp-cameraPosition;float d=length(V);V/=d;vec3 N=normalize(n);vec3 c;float px=fwidth(w.x)+fwidth(w.y),dk=smoothstep(.085,.018,px),lod=max(smoothstep(70.,230.,d),smoothstep(.30,.75,px));lod=max(lod,lq*smoothstep(26.,60.,d));vec2 dwx=dFdx(w),dwy=dFdy(w);float sy=w.y-5.1;vec3 T=normalize(vT);if(abs(N.y)>.5){c=mix(vec3(.30,.29,.28)*(am+sc*max(sun.y,0.)),vec3(.03,.03,.035),ng)*(.6+vn(w*.6));}
      else{ vec3 rd=vec3(dot(V,T),V.y,max(-dot(V,N),.02));rd.x=abs(rd.x)<1e-3?1e-3:rd.x;rd.y=abs(rd.y)<1e-3?1e-3:rd.y;float flip=sign(dot(T,cross(vec3(0.,1.,0.),N)));
        /* The front of the building comes from a rendered model, with its own shape, shade and glass. */
        float st=floor(ex.y*6.),bays=max(1.,floor(sz.x/3.5+.5)),ux=w.x*bays/sz.x+floor(ex.x*4.),uy=(sy-4.9)/3.5,glass=step(2.5,st)*step(st,3.5),gw=st>2.5&&st<3.5||st>4.5?1.75:3.5;vec2 uv=vec2(ux,uy)*.25,g=vec2(gw,3.5),q0=vec2(ux*3.5/gw,uy),id=floor(q0),f=fract(q0);
        vec4 A=texture(fA,vec3(uv,st));vec3 B=texture(fN,vec3(uv,st)).rgb;vec3 con=texture2D(conc,w*.21).rgb*texture2D(conc,w*.047+ex.x).rgb*1.7;vec3 alb=pow(A.rgb,vec3(2.2))*mix(vec3(.80,.82,.86),vec3(1.12,1.04,.94),fract(ex.x*13.))*(.80+.4*texture2D(conc,w*.031+ex.x).g);float win=smoothstep(.45,.75,A.a);
        vec2 nx=(B.rg*2.-1.)*(1.-lod*.5);vec3 Nf=normalize(T*nx.x+vec3(0.,nx.y,0.)+N*sqrt(max(.08,1.-dot(nx,nx))));float dep=B.b*3.-2.;
        /* Sun shadows of ledges, balconies and window frames. */
        float shd=1.;vec3 sd=vec3(dot(sun,T),sun.y,dot(sun,N));if(sd.z<.02)shd=0.;else if(d<190.-lq*140.){vec2 k=sd.xy/max(sd.z,.12)/14.;for(int i=0;i<5;i++){float s=i==0?.10:i==1?.26:i==2?.55:i==3?1.0:1.7;float H=texture(fN,vec3(uv+k*s,st)).b*3.-2.;shd=min(shd,smoothstep(.16,.0,H-dep-s));}}else shd=.72;
        float up=clamp(sy/70.,0.,1.);vec3 li=am*(.62+.6*up)*(.75+.35*Nf.y)+sc*max(dot(Nf,sun),0.)*shd*1.15+ng*(mix(nA,nB,vn(vec2(wp.x,wp.z)*.03))*exp(-max(sy,0.)*.075)*.16+vec3(1.,.72,.45)*exp(-max(sy,0.)*.13)*.12);
        c=alb*li*2.5;
        // rooms
        float r=h21(id+ex.x*91.),on=step(ex.z-.20*ng,r)*mix(.22,1.,ng);float hh=h21(id*1.7+ex.x);vec3 lc=mix(vec3(1.,.70,.40),vec3(.72,.86,1.),step(.58,hh))*(.55+.7*h21(id+2.));vec3 rm=vec3(0.);if(lod<1.){rm=room(vec2(f.x*g.x,f.y*g.y),vec3(g,4.6),rd,hh,lc,0.,dk)*on*1.15;float bl=h21(id+5.);if(bl>.74){float by=.98-(bl-.74)*1.9;float b=step(by,f.y);rm=mix(rm,lc*on*(.30+.16*sin(f.y*g.y*42.)*dk)*(.75+.5*h21(id+7.))*vec3(1.,.93,.82),b);}rm+=(1.-on)*vec3(.006,.008,.012);}
        vec3 av=lc*on*.52+(1.-ng)*vec3(.012,.016,.022);rm=mix(rm,av,lod);
        vec3 Rf=reflect(V,normalize(N+.012*vec3(h21(id+8.)-.5,h21(id+3.)-.5,0.)));float cs=clamp(-dot(V,N),0.,1.);float fr=.05+.95*pow(1.-cs,4.);vec3 sk=skyAt(sky,normalize(vec3(Rf.x,abs(Rf.y)+.02,Rf.z)));float city=smoothstep(.02,.30,Rf.y+.16*vn(vec2(atan(Rf.x,Rf.z)*14.,2.)));sk=mix(am*.5+mix(nA,nB,vn(Rf.xz*5.))*.05,sk,city);vec3 gl=mix(rm*(glass>.5?vec3(.86,.95,1.):vec3(1.)),sk,clamp(fr*(glass>.5?1.5:1.),0.,.92));if(glass>.5)gl+=sk*.10;gl+=sc*pow(max(dot(Rf,sun),0.),900.)*40.*shd*(1.-ng);gl*=mix(1.,.55+.45*shd,(1.-ng));c=mix(c,gl,win);
        // shops at street level
        if(sy<4.9&&sy>-6.){float cw=sz.x/max(1.,floor(sz.x/8.5));float sid=floor(w.x/cw),sx=mod(w.x,cw),sr=h21(vec2(sid,ex.x*77.));vec3 sl=mix(vec3(1.,.80,.56),vec3(.80,.92,1.),step(.6,sr));li=mix(am*.7+sc*max(dot(N,sun),0.)*.8,li,ng);c=con*mix(vec3(.62,.58,.52),vec3(.42,.40,.38),ng)*li*2.6;sl*=mix(.8,1.,ng);vec2 mq=vec2(sx-cw*(.22+.5*fract(sr*7.)),sy-.35);if(sx>.35&&sx<cw-.35&&sy>.35&&sy<3.35){float mu=smoothstep(.0,.05,abs(fract((sx-.35)/((cw-.7)/4.)+.5)-.5)*2.-.02);vec3 rm=room(vec2(sx,sy),vec3(cw,3.6,5.5),rd,sr,sl*1.05,1.,dk);for(int i=0;i<3;i++){vec2 m=mq-vec2(float(i)*1.45-.7,0.);m.x-=rd.x/rd.z*.7;m.y-=rd.y/rd.z*.7;float b=min(length((m-vec2(0.,1.62))*vec2(1.,.85))-.13,max(abs(m.x)-.20-.05*sin(m.y*5.),abs(m.y-.78)-.70));vec3 mc=mix(vec3(.55,.10,.14),vec3(.08,.16,.38),fract(sr*(5.+float(i)*3.)));rm=mix(rm,mc*sl*.55,smoothstep(.03,-.03,b)*max(dk,.7*(1.-lod)));}rm*=mix(vec3(.62,.66,.72),vec3(1.08,1.,.92),ng)*(.55+.45*smoothstep(.3,3.2,sy));c=mix(vec3(.03),mix(rm,sk,clamp(fr*.8+.14*(1.-ng),0.,.9)),mu);}
          if(sy>3.55&&sy<4.75&&sx>.5&&sx<cw-.5){float k=floor(sr*15.99);vec2 u=vec2((sx-.5)/(cw-1.),(sy-3.55)/1.2);if(flip<0.)u.x=1.-u.x;vec2 at=vec2(mod(k,2.),7.-floor(k/2.));vec2 sk2=vec2(.5/(cw-1.),.125/1.2);c=textureGrad(signs,(at+vec2(u.x,u.y*.94+.03))*vec2(.5,.125),dwx*sk2,dwy*sk2).rgb*mix(.95,2.1,ng);}}
        // neon trims
        vec3 nc=(ex.w<.33?nA:ex.w<.66?nB:vec3(1.,.55,.2))*ng;float eg=min(w.x,sz.x-w.x);if(ex.x>.62)c+=nc*smoothstep(.30,.05,eg)*1.7*step(6.,sy);if(ex.x>.35)c+=nc*smoothstep(.5,.1,abs(w.y-sz.y+.9))*1.6;}
      if(!(c.r+c.g+c.b<60.))c=vec3(0.);float fo=1.-exp(-fd*fd*d*d*.62);gl_FragColor=vec4(mix(c,fc,fo),1.);}`
  });
}
