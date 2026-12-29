/* Everything that connects the game to the ATOSHI app: language, assets, daily rewards, missions, driver rank and the native bridge. */
'use strict';
/* ---------- Native bridge ----------
   The game reports to the app with App.send(type, data). The app answers with window.AtoshiGame.receive({type, ...}).
   ATOS and Force are never credited here. The game only reports results and the app's own server decides the reward. */
const App = {
  q: new URLSearchParams(location.search), connected: false, waiting: {},
  send(type, data = {}) {
    const msg = JSON.stringify({ source: 'atoshi-overdrive', type, ...data });
    try { if (window.AtoshiApp && AtoshiApp.postMessage) AtoshiApp.postMessage(msg); else if (window.ReactNativeWebView) ReactNativeWebView.postMessage(msg); else if (window.webkit && webkit.messageHandlers && webkit.messageHandlers.AtoshiApp) webkit.messageHandlers.AtoshiApp.postMessage(msg); else return false; return true; } catch (e) { return false; }
  },
  ask(type, data, fallback) { return new Promise(done => { if (!App.connected) return fallback(done); App.waiting[type] = done; App.send(type, data); }); },
  receive(m) {
    if (typeof m === 'string') { try { m = JSON.parse(m); } catch (e) { return; } } if (!m || !m.type) return;
    if (m.type === 'hello') { App.connected = true; App.user = m.user || null; App.shop = m.shop || null; App.pays = !!m.rewards; if (m.board) Board.url = m.board; if (m.boardAuth) App.boardAuth = m.boardAuth; if (m.rooms) Team.url = m.rooms; if (m.economy) Object.assign(ECON, m.economy); if (m.lang) setLang(m.lang); Due.flush(); if (window.UI && UI.screen) UI.show(UI.screen); }
    if (m.type === 'pause' && window.UI) UI.pause(true); if (m.type === 'balance') { App.user = { ...App.user, ...m }; if (window.UI && UI.screen === 'rewards') UI.show('rewards'); } if (m.type === 'reward_result') Due.result(m); if (m.type === 'motion') Motion.feel(m.beta, m.gamma, m.angle); if (App.waiting[m.type]) { App.waiting[m.type](m); delete App.waiting[m.type]; }
  }
};
window.AtoshiGame = { receive: m => App.receive(m) };
const buzz = ms => { if (Save.haptics === false || Game.demo) return; if (App.connected) App.send('haptic', { pattern: [].concat(ms) }); else if (navigator.vibrate) try { navigator.vibrate(ms); } catch (e) { } };

/* ---------- Assets ---------- */
const Assets = {
  env: {}, nrm: {},
  img: src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; }),
  async load(step) {
    const E = ['studio'], N = ['asphalt', 'rock']; let n = 0, md = 0; const tick = () => { n++; go(); }, go = () => step(.25 * n / (E.length + N.length) + .75 * md);
    const mods = Models.load(v => { md = v; go(); });
    await Promise.all([...E.map(async k => { try { this.env[k] = this.hdr(await this.img(`tex/env_${k}.jpg`)); } catch (e) { this.env[k] = this.flat(); } tick(); }), ...N.map(async k => { try { this.nrm[k] = await this.img(`tex/n_${k}.jpg`); } catch (e) { } tick(); })]); await mods; await Promise.all(Models.NAMES.filter(k => k !== 'rocks').flatMap(k => Models.m[k].tex.map(t => t.ready)));
  },
  /* Pictures for one level. Skies are large, so only the current one stays in memory. */
  async prep(lv) { const id = WORLDS[lv.w].id, L = TIMES[id][lv.v || 0], l = [Scenery.need(id)]; const g = (n, s, o) => l.push(Tex.get(n, s, o).ready); Tex.drop(new RegExp(`tex/sky_(?!${L.pic || 'none'}\\.)`)); if (id !== 'orbit') { g('tex/fans.webp', true); g('tex/stand.webp', true); } if (L.pic) { g(`tex/sky_${L.pic}.webp`, false, { nomip: 1, aniso: 1 }); g('tex/road_c.webp', true); g('tex/road_d.webp'); g('tex/road_x.webp'); if (id === 'city') { g('tex/pave_c.webp', true); g('tex/pave_n.webp'); } g('tex/asph_c.webp'); g('tex/asph_n.webp'); g('tex/conc_c.webp', true); g('tex/conc_n.webp'); g('tex/rock_c.webp', true); g('tex/rock_n.webp'); g('tex/sand_c.webp', true); g('tex/sand_n.webp'); } if (id === 'coast') { g('tex/grass_c.webp', true); g('tex/grass_n.webp'); g('tex/frond.webp', true, { clamp: 1 }); } if (id !== 'orbit') { g('tex/leaf.webp', true, { clamp: 1 }); g('tex/tuft.webp', true, { clamp: 1 }); } if (id === 'city') l.push(Fac.load()); await Promise.all(l); },
  /* The lighting pictures store brightness on a log scale. Turn them back into real light values. */
  hdr(i) { const w = i.width, h = i.height, c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(i, 0, 0); const d = g.getImageData(0, 0, w, h).data, o = new Float32Array(w * h * 4), T = new Float32Array(256); for (let k = 0; k < 256; k++) T[k] = (Math.pow(513, k / 255) - 1) / 8; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const a = (y * w + x) * 4, b = ((h - 1 - y) * w + x) * 4; o[b] = T[d[a]]; o[b + 1] = T[d[a + 1]]; o[b + 2] = T[d[a + 2]]; o[b + 3] = 1; } const H = new Uint16Array(o.length); for (let k = 0; k < o.length; k++) H[k] = THREE.DataUtils.toHalfFloat(o[k]); return this.data(H, w, h); },
  flat() { return this.data(new Uint16Array([14000, 14100, 14500, 15360]), 1, 1); },
  data(H, w, h) { const t = new THREE.DataTexture(H, w, h, THREE.RGBAFormat, THREE.HalfFloatType); t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = THREE.RepeatWrapping; t.mapping = THREE.EquirectangularReflectionMapping; t.colorSpace = THREE.LinearSRGBColorSpace; t.needsUpdate = true; return t; },
  tex(k, x = 1, y = 1) { const t = new THREE.Texture(this.nrm[k] || document.createElement('canvas')); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(x, y); t.anisotropy = 8; if (this.nrm[k]) t.needsUpdate = true; return t; }
};

/* ---------- Driver rank, daily check-in and missions ---------- */
const RANKS = ['Rookie', 'Street Racer', 'Night Rider', 'Road Captain', 'Drift Master', 'Overdriver', 'Legend'];
const xpFor = l => 300 + l * 180;
const Rank = { get() { let l = 1, x = Save.xp || 0; while (x >= xpFor(l) && l < 60) { x -= xpFor(l); l++; } return { l, x, need: xpFor(l), name: RANKS[Math.min(RANKS.length - 1, Math.floor((l - 1) / 4))] }; }, add(n) { const a = this.get().l; Save.xp = (Save.xp || 0) + n; const b = this.get().l; if (b > a) Save.coins += (b - a) * 200; return b - a; } };
/* The day changes at 00:00 UTC, the same moment for everybody. */
const dayKey = (d = new Date()) => d.toISOString().slice(0, 10);
const CHECK = [100, 150, 200, 250, 300, 400, 800];
const Daily = {
  POOL: [['coins', 150, 'Collect 150 coins'], ['takedowns', 5, 'Take down 5 rivals'], ['drift', 30, 'Drift for 30 seconds'], ['near', 15, 'Get 15 near misses'], ['races', 3, 'Finish 3 races'], ['air', 8, 'Spend 8 seconds in the air'], ['pulsehit', 4, 'Hit a boss 4 times'], ['wins', 2, 'Win 2 races'], ['tour', 5, 'Drive 5 km in World Tour']],
  now() { const k = dayKey(); if (!Save.day || Save.day.k !== k) { const r = rng([...k].reduce((a, c) => a * 31 + c.charCodeAt(0) | 0, 7)), p = this.POOL.filter(q => q[0] !== 'pulsehit' || levelOpen(STAGES - 1)), m = []; while (m.length < 3) m.push(p.splice(r() * p.length | 0, 1)[0][0]); Save.day = { k, m, v: {}, got: [] }; save(); } return Save.day; },
  list() { const d = this.now(); return d.m.map(id => { const [k, n, t] = this.POOL.find(q => q[0] === id); return { k, n, t, v: Math.min(n, d.v[k] || 0), got: d.got.includes(k) }; }); },
  add(o) { const d = this.now(), T = Save.tot; for (const k in o) T[k] = (T[k] || 0) + (+o[k] || 0); for (const k in o) d.v[k] = (d.v[k] || 0) + (+o[k] || 0); save(); },
  claim(k) { const d = this.now(), m = this.list().find(q => q.k === k); if (!m || m.got || m.v < m.n) return 0; d.got.push(k); Save.coins += 350; save(); return 350; },
  check() { const c = Save.check || (Save.check = { last: '', n: 0 }), y = new Date(); y.setUTCDate(y.getUTCDate() - 1); const done = c.last === dayKey(); let n = c.n; if (!done && c.last !== dayKey(y)) n = 0; return { done, day: done ? (c.n - 1) % 7 : n % 7, streak: n }; },
  checkIn() { const s = this.check(); if (s.done) return 0; const pay = CHECK[s.day]; Save.check = { last: dayKey(), n: s.streak + 1 }; Save.coins += pay; save(); return pay; },
  done() { return this.list().filter(m => m.v >= m.n).length; },
  waiting() { return (this.check().done ? 0 : 1) + this.list().filter(m => !m.got && m.v >= m.n).length; }
};

/* ---------- The economy ----------
   SAMPLE NUMBERS ONLY, so that the screens can be tried. The real amounts, limits and prices are private:
   they are kept on the ATOSHI server and are not part of this repository.
   force: a boost for mining. atos: Verifying ATOS. The game never pays: it puts a request in the outbox and the ATOSHI server decides. */
const ECON = {
  start: '2026-12-21', weeks: 8, race: { force: 10, hours: 1 }, goals: 10, days: 10, needDays: 5, league: [0, 10, 10, 10, 10], worlds: [10, 10, 10, 10], allStars: 10, first: { places: 10, unlocked: 10 },
  up: [50, 100, 170, 240, Infinity], down: [0, 20, 50, 80, 120]
};
const DIVS = ['Bronze', 'Silver', 'Gold', 'Platinum', 'Legend'];
/* The outbox. Every reward has one fixed id, so it can be sent again safely and is never paid twice. */
const Due = {
  all: () => Save.due || (Save.due = {}),
  add(id, kind, amount, why) { const d = this.all(); if (d[id] || !amount) return null; d[id] = { kind, amount, why, state: 'waiting', day: dayKey() }; const k = Object.keys(d); if (k.length > 240) delete d[k[0]]; this.send(id); return d[id]; },
  send(id) { if (App.connected) App.send('reward_due', { id, ...this.all()[id], run: App.run }); },
  flush() { for (const id in this.all()) if (this.all()[id].state === 'waiting') this.send(id); },
  result(m) { const d = this.all()[m.id]; if (!d) return; d.state = m.paid ? 'paid' : 'refused'; if (m.paid && m.amount !== undefined) d.amount = m.amount; save(); if (window.UI && UI.screen === 'rewards') UI.show('rewards'); },
  sum(kind, st) { return Object.values(this.all()).reduce((n, d) => n + (d.kind === kind && (!st || d.state === st) ? d.amount : 0), 0); }
};
/* Looks for the cars. at: season points that open it on the track. coins: price in game coins. No entry: free. */
const STYLE = {
  wrap: [['line', 'Racing stripes', {}], ['plain', 'Plain', {}], ['blade', 'Side blade', { coins: 800 }], ['camo', 'Digital camo', { coins: 1500 }], ['check', 'Chequered', { coins: 1500 }], ['black', 'Blackout', { at: 140 }], ['hex', 'Honeycomb', { at: 410 }], ['fire', 'Flames', { at: 1090 }], ['galaxy', 'Galaxy', { at: 1900 }], ['champ', 'Champion', { at: 2600 }]],
  wheel: [['w0', 'Five spoke', { coins: 700 }], ['w1', 'Heavy duty', { coins: 700 }], ['w2', 'Track mesh', { coins: 700 }], ['w3', 'Turbine', { coins: 700 }]],
  rim: [['stock', 'Factory', {}], ['silver', 'Silver', { coins: 600 }, '#eef3ff'], ['graph', 'Graphite', { coins: 900 }, '#3a404c'], ['bronze', 'Bronze', { coins: 900 }, '#c98442'], ['ocean', 'Ocean', { coins: 1200 }, '#1f6bff'], ['cherry', 'Cherry', { at: 20 }, '#ff1f3a'], ['volt', 'Volt', { at: 210 }, '#b8ff1a'], ['gold', 'Gold', { at: 700 }, '#ffb21a'], ['chrome', 'Chrome', { at: 1600 }, '#ffffff']],
  neon: [['off', 'Off', {}], ['blue', 'Blue', { coins: 1200 }, '#2a7bff'], ['orange', 'Orange', { coins: 1200 }, '#ff7a1f'], ['red', 'Red', { coins: 1500 }, '#ff1f3a'], ['ice', 'Ice', { at: 50 }, '#5af0ff'], ['candy', 'Candy', { at: 300 }, '#ff3fc8'], ['lime', 'Lime', { at: 880 }, '#6bff2a'], ['aurora', 'Aurora', { at: 2240 }, 'aurora']],
  flame: [['blue', 'Blue', {}, '#2a57ff'], ['ember', 'Ember', { coins: 1000 }, '#ff6a12'], ['mint', 'Mint', { at: 90 }, '#1affa0'], ['violet', 'Violet', { at: 540 }, '#a03aff'], ['ruby', 'Ruby', { at: 1330 }, '#ff1f4a']],
  finish: [['gloss', 'Gloss', {}], ['satin', 'Satin', { coins: 900 }], ['matte', 'Matte', { coins: 1200 }], ['metal', 'Metallic', { coins: 1200 }], ['pearl', 'Pearl', { coins: 2000 }], ['cham', 'Chameleon', { coins: 3500 }], ['chrome', 'Chrome', { coins: 5000 }]],
  part: [['none', 'Factory', {}], ['scoop', 'Bonnet scoop', { coins: 1400 }], ['blower', 'Supercharger', { coins: 3200 }], ['fin', 'Shark fin', { coins: 1800 }], ['bar', 'Light bar', { coins: 2200 }], ['ducktail', 'Rear blade', { coins: 1600 }]],
  cal: [['stock', 'Factory', {}], ['red', 'Red', { coins: 500 }, '#e0182d'], ['yellow', 'Yellow', { coins: 500 }, '#ffc21a'], ['blue', 'Blue', { coins: 500 }, '#1f6bff'], ['green', 'Green', { coins: 500 }, '#2fd06a'], ['violet', 'Violet', { coins: 700 }, '#8a3ffc'], ['gold', 'Gold', { coins: 1200 }, '#d8a63a']],
  tint: [['clear', 'Clear', {}, '#5b7aa8'], ['smoke', 'Smoke', { coins: 600 }, '#15181f'], ['black', 'Limo black', { coins: 900 }, '#050608'], ['gold', 'Gold', { coins: 1500 }, '#c8871a'], ['blue', 'Blue mirror', { coins: 1500 }, '#1f5cff'], ['rose', 'Rose mirror', { coins: 1500 }, '#ff4fa0']],
  smoke: [['white', 'White', {}, '#dfe3ea'], ['orange', 'Orange', { coins: 900 }, '#ff8a2a'], ['blue', 'Blue', { coins: 900 }, '#3a8aff'], ['pink', 'Pink', { coins: 900 }, '#ff4fb0'], ['green', 'Green', { coins: 900 }, '#3fe07a'], ['purple', 'Purple', { coins: 1200 }, '#9a4aff'], ['black', 'Black', { coins: 1200 }, '#22242a']],
  cabin: [['orange', 'Orange', {}, '#ff7a1a'], ['red', 'Red', { coins: 800 }, '#ff1f3a'], ['blue', 'Blue', { coins: 800 }, '#2a7bff'], ['ice', 'Ice', { coins: 800 }, '#5af0ff'], ['lime', 'Lime', { coins: 800 }, '#8aff2a'], ['pink', 'Pink', { coins: 800 }, '#ff4fb0'], ['white', 'White', { coins: 800 }, '#eef2ff'], ['gold', 'Gold', { coins: 1500 }, '#ffb83a']]
};
/* Metal, roughness, clear coat and colour shift of each paint finish. */
const FINISH = { gloss: [.46, 1, 1, 0], satin: [.55, 1.45, .28, 0], matte: [.10, 2.2, .0, 0], metal: [.86, .92, 1, .12], pearl: [.52, .85, 1, .75], cham: [.72, .8, 1, 1], chrome: [1, .16, 1, 0] };
const TINT = { clear: null, smoke: [.004, .005, .007, .75], black: [.001, .001, .0015, 1], gold: [.34, .17, .02, .82], blue: [.02, .10, .50, .82], rose: [.46, .05, .20, .82] };
const STYLE_NAME = { wrap: 'Wrap', wheel: 'Wheels', rim: 'Rim colour', neon: 'Neon', flame: 'Nitro flame', finish: 'Finish', part: 'Parts', cal: 'Brakes', tint: 'Windows', smoke: 'Tyre smoke', cabin: 'Interior' };
const TRACK = Object.entries(STYLE).flatMap(([k, l]) => l.filter(x => x[2].at).map(x => ({ k, id: x[0], name: x[1], at: x[2].at, col: x[3] }))).sort((a, b) => a.at - b.at);
const Look = {
  of: i => (Save.sty || (Save.sty = {}))[i] || (Save.sty[i] = {}), item: (k, id) => STYLE[k].find(x => x[0] === id),
  get(i, k) { if (this.pv && this.pv.i === i && this.pv.k === k) return this.pv.id; const v = this.of(i)[k], x = v && this.item(k, v); return x && this.owned(k, v, i) ? v : k === 'wheel' ? 'w' + Cars.WHEEL[CARS[i].id] : STYLE[k][0][0]; },
  col(i, k) { return this.item(k, this.get(i, k))[3]; },
  owned(k, id, i) { const x = this.item(k, id); return !(x[2].coins || x[2].at) || !!(Save.got || {})[k + id] || (k === 'wheel' && id === 'w' + Cars.WHEEL[CARS[i].id]); },
  give(k, id) { (Save.got || (Save.got = {}))[k + id] = 1; }
};
/* Tuning, five steps each, 2 is the middle. */
const TUNES = [['slide', 'Handling', 'Grip', 'Drift'], ['gear', 'Gearbox', 'Quick start', 'Top speed'], ['nit', 'Nitro', 'Long', 'Strong'], ['ride', 'Ride height', 'Low', 'High']];
const tuneOf = i => ({ slide: 2, gear: 2, nit: 2, ride: 2, ...((Save.tune || {})[i] || {}) });
/* Mastery: every car learns from the kilometres driven in it. */
const MASTER = [10, 30, 70, 150, 300];
const mastery = i => { const km = (Save.mkm || {})[i] || 0, l = MASTER.filter(n => km >= n).length; return { km, l, next: MASTER[l] }; };

const Season = {
  dayNo(d = new Date()) { return Math.floor((Date.parse(dayKey(d)) - Date.parse(ECON.start)) / 864e5); },
  fresh(d) { const w = Math.floor(d / 7); return { no: Math.floor(w / ECON.weeks) + 1, wk: w, pts: 0, days: 0, best: [], div: 0, cup: [0, 0, 0], cups: 0 }; },
  /* The season now. A new week moves the player up or down, a new season starts again from Bronze. */
  now() {
    const d = Math.max(0, this.dayNo()); let s = Save.sea; if (!s) { s = Save.sea = this.fresh(d); save(); return s; } const w = Math.floor(d / 7); if (w === s.wk || w < s.wk) return s;
    const sum = s.best.reduce((a, b) => a + b, 0), was = s.div; s.div = sum >= ECON.up[was] ? Math.min(4, was + 1) : sum < ECON.down[was] || w - s.wk > 1 ? Math.max(0, was - 1) : was; const no = Math.floor(w / ECON.weeks) + 1, end = no !== s.no;
    if (end) Due.add(`S${s.no}:league`, 'atos', ECON.league[s.div], 'The League'); const mv = end || s.div !== was ? { from: was, to: s.div, end: end ? s.no : 0 } : null; Object.assign(s, { wk: w, days: 0, best: [], cup: [0, 0, 0] }); if (end) Object.assign(s, { no, pts: 0, div: 0, cups: 0 }); s.moved = mv; save(); return s;
  },
  week() { return this.now().wk % ECON.weeks + 1; }, left() { return 7 - Math.max(0, this.dayNo()) % 7; }, hours() { const n = new Date(); return 24 - n.getUTCHours(); },
  sum() { return this.now().best.reduce((a, b) => a + b, 0); }, nDays() { let n = 0; for (let b = this.now().days; b; b &= b - 1) n++; return n; }, today() { return Math.max(0, this.dayNo()) % 7; }, raced() { return !!(this.now().days >> this.today() & 1); },
  next() { const s = this.now(); return TRACK.find(t => t.at > s.pts); },
  /* The Weekly Cup: three missions, the same for everybody, in cars with equal strength. */
  cup() { const w = this.now().wk, r = rng(w * 97 + 11), g = [['race', 'knock'], ['time', 'trap', 'drift'], ['drag', 'hunt', 'pursuit']]; return g.map((m, k) => { const l = LEVELS.map((q, i) => i).filter(i => m.includes(LEVELS[i].mode) && LEVELS[i].w === (w + k) % 4); return l[r() * l.length | 0]; }); },
  /* After a race: points, goals, days, cup and the rewards that are due. */
  race(R, before) {
    const s = this.now(), d = Math.max(0, this.dayNo()), l = Game.level, st = R.st.filter(Boolean).length, out = [], due = [], had = s.pts; if (R.none) return null;
    const p = R.tour ? Math.min(25, 3 + Math.floor(R.km * 1.4)) : R.ok ? Math.min(25, 10 + st * 3 + l.w + (l.mode === 'boss' || l.mode === 'knock' ? 3 : 0)) : 3; out.push(['Race', p]); s.best = s.best.concat(p).sort((a, b) => b - a).slice(0, 10); const pay = (id, k, n, why) => { const q = Due.add(id, k, n, why); if (q) due.push(q); };
    pay(`D${d}:race`, 'force', ECON.race.force, 'First race today'); const g = Daily.done(); if (g > before) out.push(['Daily goals', (g - before) * 10]); if (g === 3) pay(`D${d}:goals`, 'atos', ECON.goals, "Today's goals");
    const n0 = this.nDays(); s.days |= 1 << this.today(); if (n0 < ECON.needDays && this.nDays() >= ECON.needDays) { out.push(['Race days', 50]); pay(`W${s.wk}:days`, 'atos', ECON.days, 'Five race days'); }
    if (Game.cup !== null && R.ok && !s.cup[Game.cup]) { s.cup[Game.cup] = 1; if (s.cup.every(Boolean)) { s.cups++; out.push(['Weekly Cup', 50]); Save.coins += 1500; R.cupWon = 1; } }
    if (R.ok && !R.tour && l.mode === 'boss' && Game.cup === null) pay(`world${l.w}`, 'force', ECON.worlds[l.w], 'Boss beaten'); if (totalStars() >= MAX_STARS) pay('stars', 'force', ECON.allStars, 'Every star won');
    s.pts += out.reduce((a, b) => a + b[1], 0); const open = TRACK.filter(t => t.at > had && t.at <= s.pts); open.forEach(t => Look.give(t.k, t.id)); save(); App.send('season', { season: s.no, week: this.week(), points: s.pts, division: DIVS[s.div], best_ten: this.sum() }); return { out, due, open, pts: s.pts };
  }
};

/* ---------- Motion: the phone is the steering wheel ----------
   The sensor gives two angles. From them comes the direction of gravity inside the phone, and from that how far the phone is turned
   like a wheel. This works at any holding angle, upright or sideways, and does not care which way the player faces. */
const Motion = {
  on: false, raw: 0, v: 0, zero: 0, seen: 0, pitch: 0, FULL: { low: 34, mid: 25, high: 17 },
  feel(beta, gamma, angle) {
    if (beta === null || gamma === null || beta === undefined) return; const k = Math.PI / 180, b = beta * k, g = gamma * k, x = Math.cos(b) * Math.sin(g), y = -Math.sin(b), z = -Math.cos(b) * Math.cos(g), a = ((angle !== undefined ? angle : (screen.orientation && screen.orientation.angle) || window.orientation || 0) + (View.rot ? 90 : 0)) * k;
    const side = x * Math.cos(a) - y * Math.sin(a); this.raw = Math.asin(clamp(side / Math.max(.55, Math.hypot(x, y)), -1, 1)) / k; this.pitch = Math.atan2(-z, -(x * Math.sin(a) + y * Math.cos(a))) / k; this.seen = performance.now(); this.on = true;
    /* How the phone is held, with a short wait, so that a quick move changes nothing. Flat on a table keeps the last one. */
    const h = Math.abs(y) > .5 && Math.abs(y) > 1.35 * Math.abs(x) ? 'up' : Math.abs(x) > .5 && Math.abs(x) > 1.35 * Math.abs(y) ? 'side' : ''; if (h && h !== this.hold) { if (h !== this._h) { this._h = h; this._hT = this.seen; } else if (this.seen - this._hT > 260) { this.hold = h; if (!View.race()) { View.fit(); if (Game.state === 'menu') this.centre(); } } } else this._h = '';
  },
  centre() { this.zero = clamp(this.raw, -20, 20); this.v = 0; },
  /* -1 to 1, with a small dead zone, soft near the middle and full before the hands get tired. */
  read(dt = .016) { const d = this.live() ? this.raw - this.zero : 0, m = Math.max(0, Math.abs(d) - 1.2), q = Math.min(1, m / (this.FULL[Save.tiltS || 'mid'] - 1.2)); this.v = damp(this.v, Math.sign(d) * Math.pow(q, 1.18), 16, dt); return this.v; },
  live() { return this.on && performance.now() - this.seen < 1500; },
  /* iPhone asks the player for permission, and only right after a tap. */
  ask() { return this._p || (this._p = this.want().finally(() => this._p = null)); },
  async want() {
    if (this.live()) return true; try { const E = window.DeviceOrientationEvent; if (E && E.requestPermission && await E.requestPermission() !== 'granted') return false; } catch (e) { } App.send('need_motion'); this.listen();
    for (let i = 0; i < 12; i++) { await new Promise(r => setTimeout(r, 70)); if (this.live()) { this.centre(); return true; } } return false;
  },
  listen() { if (this._l) return; this._l = 1; addEventListener('deviceorientation', e => this.feel(e.beta, e.gamma)); }
};

/* ---------- Languages: English and Traditional Chinese, the same two as the ATOSHI site ---------- */
const ZH = {
  'Force due': '待發 Force', '{n} points': '{n} 分', 'ATOS due': '待發 ATOS', '{n} of 3 goals': '目標 {n}/3', 'Gold rims': '金',
  'Season': '賽季', 'Season {n}': '第 {n} 賽季', 'Week {a} of {b}': '第 {a}/{b} 週', '{n} days left': '剩餘 {n} 天', 'Last day': '最後一天', 'Track': '獎勵路線', 'League': '聯賽', "Today's goals": '今日目標', '{n} h left': '剩餘 {n} 小時', 'Race days': '比賽日', 'Any five days of the week': '一週任意五天', 'Weekly Cup': '每週盃賽', 'Three races, the same for everybody': '三場比賽，人人相同', 'Won': '已贏', 'Race it': '出賽', 'Every car has equal strength in the Cup.': '盃賽中所有車輛性能相同。', 'The ATOSHI app pays these. Nothing is paid yet.': '由 ATOSHI 應用發放，目前尚未開始發放。', 'Pending': '待發放', 'Paid': '已發放', 'Waiting for the app': '等待應用確認', 'Refused': '未通過', 'First race today': '今日首場比賽', 'Mine faster for {n} hours, every day': '每天挖礦加速 {n} 小時', 'All three, every day. {n} of 3 done': '每天完成三項，已完成 {n}/3', 'Five race days': '五個比賽日', '{n} of 5 this week': '本週 {n}/5', 'The League': '聯賽', 'By division, once a season': '按段位，每季一次', 'Up to {n}': '最高 {n}', 'Worlds and stars': '世界與星星', 'Beat the four bosses and win every star': '擊敗四位首領並集滿星星', 'The first {n}': '前 {n} 名', 'Your own ATOS get verified': '你的 ATOS 獲得驗證', 'Verifying ATOS': '驗證中 ATOS', 'Force for your mining': '挖礦 Force', 'In the ATOSHI app': '在 ATOSHI 應用中', 'Season points': '賽季積分', '{n} more points open it': '再 {n} 分解鎖', 'Open. Find it in your garage': '已解鎖，請到車庫查看', 'Your ten best races of the week': '本週最佳十場', 'On Monday you go up, stay or go down.': '每週一升級、保級或降級。', '{n} more to go up to {d}': '再 {n} 分升上 {d}', 'Enough for {d} on Monday': '週一將升上 {d}', 'You are at the top': '你已在最高段位', 'Season points and league places have no cash value.': '賽季積分與聯賽名次沒有現金價值。', 'Bronze': '青銅', 'Silver': '白銀', 'Gold': '黃金', 'Platinum': '白金', 'Daily goals': '每日目標', 'Boss beaten': '擊敗首領', 'Every star won': '集滿星星', 'New look': '新外觀', 'You move up to {d}': '你升上 {d}', 'You are now in {d}': '你目前在 {d}', 'Season over. You finished in {d}': '賽季結束，你的段位：{d}', 'Cup won': '盃賽冠軍', 'Rewards due': '待發獎勵', 'Style': '外觀', 'Tune': '調校', 'Wrap': '車貼', 'Wheels': '輪圈', 'Rim colour': '輪圈顏色', 'Neon': '霓虹燈', 'Nitro flame': '氮氣火焰', 'Racing stripes': '賽車條紋', 'Plain': '素色', 'Side blade': '側刃', 'Digital camo': '數位迷彩', 'Chequered': '方格旗', 'Honeycomb': '蜂巢', 'Flames': '火焰', 'Galaxy': '銀河', 'Champion': '冠軍', 'Five spoke': '五輻', 'Heavy duty': '重裝', 'Track mesh': '賽道網狀', 'Turbine': '渦輪', 'Factory': '原廠', 'Graphite': '石墨', 'Bronze rims': '古銅', 'Ocean': '海洋', 'Cherry': '櫻桃', 'Volt': '電光', 'Chrome': '鍍鉻', 'Blue': '藍', 'Orange': '橙', 'Red': '紅', 'Ice': '冰', 'Candy': '糖果', 'Lime': '萊姆', 'Aurora': '極光', 'Ember': '餘燼', 'Mint': '薄荷', 'Violet': '紫羅蘭', 'Ruby': '紅寶石', 'Handling': '操控', 'Drift ': '甩尾', 'Gearbox': '變速箱', 'Quick start': '快速起步', 'Top speed ': '極速', 'Long': '持久', 'Strong': '強力', 'Ride height': '車身高度', 'Low': '低', 'Mastery {n}': '熟練度 {n}', '{a} of {b} km': '{a}/{b} 公里', 'Test drive': '試駕', 'Try the car. Nothing counts here.': '試駕車輛，成績不計。', 'Share card': '分享卡', 'Share': '分享', 'Save picture': '儲存圖片', 'Close': '關閉', 'Hold the picture to save it.': '長按圖片即可儲存。', 'Change place': '更換場景', 'Season reward at {n} points': '賽季 {n} 分獎勵', 'Win this car to change it.': '贏得此車後即可更改。', 'Mastery up! {c} +{n} coins': '熟練度提升！{c} +{n} 金幣', 'How do you want to steer?': '選擇操控方式', 'Tilt your phone': '傾斜手機', 'Turn it like a steering wheel': '像方向盤一樣轉動', 'Use buttons': '使用按鈕', 'Tap the arrows': '點擊方向鍵', 'Sensitivity': '靈敏度', 'Medium': '中', 'Centre': '置中', 'Centred': '已置中', 'Hold the phone the way you like, then tap Centre.': '以舒適的方式握住手機，然後點擊置中。', 'You can change this in Settings.': '可在設定中更改。', 'Motion is not allowed. Buttons are on.': '未允許動作感應，已改用按鈕。', 'Steer with motion': '動作操控', 'Steer with buttons': '按鈕操控', 'Tilt to steer': '傾斜轉向', 'Pay {n} ATOS': '支付 {n} ATOS',
  '1 rival': '1 名對手', '{n} rivals': '{n} 名對手', '{n} of 10 missions won': '已完成 {n}/10 個任務', 'Garage Lights': '車庫燈光', 'Neon Rain': '霓虹雨', 'Gold Coastline': '黃金海岸線', 'Dust and Thunder': '塵與雷', 'Zero Gravity Drive': '零重力駕駛', 'Last Warning': '最後警告',
  'Drift trial': '甩尾挑戰', 'Drag race': '直線加速賽', 'Speed trap': '測速挑戰', 'Knockout': '淘汰賽', 'Neon Slide': '霓虹滑行', 'Quarter Mile': '四分之一英里', 'Flash Point': '閃光點', 'Last Car Standing': '最後一輛車', 'Salt Spray': '海鹽飛沫', 'Airstrip': '跑道', 'Speed Limit': '速限', 'Sudden Death': '驟死賽', 'Canyon Carve': '峽谷切彎', 'Dry Lake': '乾湖', 'Heat Haze': '熱浪', 'Vulture Run': '禿鷹狂奔', 'Ring Glide': '環軌滑行', 'Launch Window': '發射窗口', 'Warp Check': '曲速檢測', 'Final Orbit': '最終軌道', 'Score {n} drift points': '獲得 {n} 甩尾分數', 'Win the drag race': '贏得直線加速賽', 'Reach {n} km/h in total over 5 cameras': '五個測速點合計達到 {n} km/h', 'Be the last car standing': '成為最後一輛車', 'Score {n} in one drift chain': '單次連續甩尾獲得 {n} 分', 'Make {n} perfect gear shifts': '完成 {n} 次完美換檔', 'Pass a camera at {n} km/h': '以 {n} km/h 通過測速點', 'Lead the race for {n} seconds': '領先 {n} 秒', 'Drift points': '甩尾分數', 'Best chain': '最佳連續', 'Perfect shifts': '完美換檔', 'Best speed': '最佳速度', 'In the lead': '領先時間', 'Perfect shift': '完美換檔', 'Good shift': '換檔良好', 'Too early': '太早', 'Too late': '太晚', 'Shift now': '換檔', 'Wait': '等待', 'Top gear': '最高檔', 'Shift': '換檔', 'Chain lost': '連續中斷', '{n} is out': '{n} 出局', 'Last car out in': '末位淘汰', 'Drift king': '甩尾之王', 'You win': '你贏了', 'Record speed': '極速紀錄', 'Last car standing': '最後一輛車', 'Not enough points': '分數不足', 'Knocked out': '被淘汰', 'Beaten to the line': '對手先到終點', 'Camera total': '測速總計', 'Next camera': '下一個測速點', 'Cameras': '測速點', 'Hold Drift while you steer and swing from side to side. A longer chain pays more. Hit a wall and the chain is lost.': '轉向時按住甩尾，左右擺動。連續越久分數越高，撞牆則連續中斷。', 'Straight road, one rival. Tap Shift when the bar turns green. Keep your nitro for the top gears.': '直線道路，一名對手。指示條變綠時點擊換檔，把氮氣留給高檔位。', 'Five speed cameras measure your car. Save nitro and pass each one as fast as you can.': '五個測速點會測量你的車速。保留氮氣，全速通過。', 'A clock is running. Each time it hits zero the last car is out. Stay off last place.': '計時歸零時，最後一名出局。不要落在最後。', 'Driver': '車手', 'Create your driver': '建立車手檔案', 'Edit your profile': '編輯檔案', 'Not now': '稍後再說', 'Cancel': '取消', 'Your name': '你的名字', 'Type your name first.': '請先輸入名字。', 'This phone has no space for the photo.': '此手機空間不足，無法儲存照片。', 'This file is not a picture.': '此檔案不是圖片。', 'Add photo': '加入照片', 'or pick a helmet': '或選擇頭盔', 'Driver name': '車手名稱', 'Race number': '車號', 'Number plate': '車牌', 'Your number and plate go on your car. Your photo stays on this phone.': '車號和車牌會顯示在車上。照片只保存在此手機。', 'Save': '儲存', 'Driver profile': '車手檔案', 'Edit profile': '編輯檔案', 'Career': '生涯', 'Badges': '徽章', 'Driver licence': '車手執照', 'Races finished': '完成比賽', 'Wins': '勝場', 'Stars': '星星', 'Kilometres': '公里', 'Best drift chain': '最佳連續甩尾', 'World Tour record': '環球挑戰紀錄', 'First win': '首勝', '25 takedowns': '擊倒 25 次', '100 near misses': '驚險超車 100 次', '5 minutes of drifting': '甩尾 5 分鐘', '100 km driven': '行駛 100 公里', '400 km/h': '400 km/h', '1,000 coins found': '找到 1,000 枚金幣', 'All cars': '收集全部車輛',
  'Heat': '追緝', 'Turn your phone sideways': '請將手機橫放', 'The road is wider and both thumbs have more room. This works even if your screen rotation is locked.': '道路更寬，雙手操作更順手。即使已鎖定螢幕旋轉也能使用。', 'Play sideways': '橫向遊玩', 'Stay upright': '保持直向', 'Play upright': '直向遊玩', 'Screen': '螢幕', 'Race screen': '比賽畫面', 'Sideways': '橫向', 'Upright': '直向',
  'Tap to play': '點擊開始播放', 'Turn your sound on': '請開啟聲音',
  'Missions': '任務', 'Mission {n}': '任務 {n}', 'Choose your car': '選擇車輛', 'Cars collected': '已收藏車輛', 'Cars': '車輛', 'Upgrade': '升級', 'Paint': '塗裝', 'Locked': '未解鎖', 'Finish mission {n} to open': '完成任務 {n} 後開放', 'Beat the clock': '爭分奪秒', 'Takedown hunt': '獵殺行動', 'Rain Check': '雨中試煉', 'Blackout': '全城停電', 'Sunny day': '晴天', 'Golden hour': '黃金時刻', 'Midnight Mile': '午夜一英里', 'High Tide': '漲潮', 'Breakwater': '防波堤', 'Lighthouse Loop': '燈塔環線', 'Sun Chaser': '追日者', 'Bounty Road': '懸賞之路', 'Thunder Mesa': '雷霆台地', 'Light Speed': '光速', 'Satellite Strike': '衛星突襲', 'Dark Side': '暗面', 'Reach the finish before time runs out': '在時間用完前抵達終點', 'Take down {n} cars': '擊倒 {n} 輛車', 'Finish with {n} seconds left': '剩餘 {n} 秒以上完成', 'Finish in under {n} seconds': '在 {n} 秒內完成', '1st place': '第一名', 'Coins': '金幣', 'Boss hits': '命中首領', 'Near misses': '驚險超車', 'Air time': '騰空', 'Time left': '剩餘時間', 'Time': '時間', 'Position': '名次', 'Behind you': '追兵', 'Street racer': '街頭賽車', 'Heavy': '重裝', 'Track car': '賽道車', 'Hypercar': '超級跑車', 'Muscle': '肌肉車', 'Rally': '拉力車', 'Grand tourer': '豪華旅跑', 'Prototype': '原型車', 'Big engine, loves a straight road': '大馬力，直線之王', 'Turns on a coin, best for drifting': '轉向靈活，最適合甩尾', 'Fast, calm and strong everywhere': '快速穩定，樣樣出色', 'Endless nitro, very thin armour': '氮氣充沛，護甲單薄', 'Win {n} stars': '獲得 {n} 顆星', 'Reach driver rank {n}': '達到車手等級 {n}', 'Drive {n} km in one World Tour': '單次環球挑戰行駛 {n} 公里', 'Buy for {n} coins': '以 {n} 金幣購買', 'Rank': '等級', 'New': '新', 'In use': '使用中', 'Owned': '已擁有', 'Race with {c}': '駕駛 {c} 參賽', 'Use {c} in races': '使用 {c} 參賽', 'Buy {c}': '購買 {c}', 'Not enough coins yet': '金幣不足', 'Good to have here: {s}': '此關建議：{s}', 'Start race': '開始比賽', '{c} is yours': '{c} 是你的了', 'World {n}': '世界 {n}', 'Driven so far': '已行駛', 'Armour repaired': '護甲修復', 'Danger': '危險度', 'You passed {n}': '你超越了 {n}', '{n} passed you': '{n} 超越了你', 'Halfway': '已過半程', 'Last 600 metres': '最後 600 米', 'One more to go': '還差一輛', 'Target': '目標', 'You': '你', 'Checkpoint': '檢查點', 'Checkpoint +{n}s': '檢查點 +{n} 秒', 'Finish': '終點', 'Bonus': '獎勵', 'Interceptor': '攔截車', 'ahead': '前方', 'behind': '後方', 'Road is clear': '道路暢通', 'In time': '準時抵達', 'Hunt complete': '獵殺完成', 'Out of time': '時間到', 'They got away': '目標逃脫', 'New car for your collection': '收藏新增車輛', 'See it': '查看', 'The clock is running. Every checkpoint gate gives you more seconds. Use nitro and do not crash.': '時間正在倒數。每個檢查點都會增加秒數。善用氮氣，避免碰撞。', 'Find the interceptors and take them down before the finish. Slam them into the walls, hit them with nitro or fire a pulse.': '在終點前擊倒攔截車。把它們撞向護欄、用氮氣衝撞，或發射脈衝。',
  'Tap to start': '點擊開始', 'presents': '呈獻', 'Race': '開始比賽', 'Garage': '車庫', 'Rewards': '獎勵', 'Settings': '設定', 'Levels': '關卡', 'World Tour': '環球挑戰', 'Endless run through every world': '穿越所有世界的無盡旅程', 'Best': '最佳', 'Back': '返回', 'Choose a race': '選擇比賽', 'Start': '開始',
  'Neon City': '霓虹都市', 'Sunset Coast': '日落海岸', 'Red Canyon': '赤色峽谷', 'Orbit Ring': '軌道之環', 'Street race': '街頭競速', 'Pursuit': '追擊逃脫', 'Boss duel': '首領對決', 'Midnight rain': '午夜雨', 'Blue hour': '藍調時刻', 'Thunderstorm': '雷暴', 'Sunset': '日落', 'High noon': '正午', 'Moonlight': '月光', 'Desert day': '沙漠白晝', 'Golden dusk': '金色黃昏', 'Sandstorm': '沙塵暴', 'Above the Earth': '地球之上', 'Nebula': '星雲', 'Event horizon': '事件視界',
  'First Light': '初光', 'Show frames per second': '顯示每秒影格數', 'Dusk Run': '暮色狂奔', 'Voltage': '電壓', 'Golden Hour': '黃金時刻', 'Harbour Heat': '港灣熱浪', 'Tidebreaker': '破浪者', 'Dust Devils': '沙塵惡魔', 'Outlaw Pass': '亡命隘口', 'Red Baroness': '紅色女爵', 'Zero Gravity': '零重力', 'Nebula Run': '星雲疾馳', 'Event Horizon': '事件視界',
  'Finish in the top 3': '進入前三名', 'Reach the finish alive': '安全抵達終點', 'Beat the boss': '擊敗首領', 'Drive as far as you can': '盡可能跑得更遠', 'Finish in 1st place': '獲得第一名', 'Collect {n} coins': '收集 {n} 枚金幣', 'Take down {n} interceptors': '擊倒 {n} 輛攔截車', 'Finish with {n}% armour': '以 {n}% 護甲完賽', 'Drift for {n} seconds': '甩尾 {n} 秒', 'Hit the boss {n} times': '命中首領 {n} 次', 'Get {n} near misses': '驚險超車 {n} 次', 'Spend {n} seconds in the air': '騰空 {n} 秒',
  'Beat the pack to the finish. Slam rivals into the walls or hit them with a pulse.': '搶先衝過終點。把對手撞向護欄，或用脈衝擊中他們。', 'Interceptors want you stopped. Your armour does not grow back on its own, but every takedown repairs a little.': '攔截車要把你攔下。護甲不會自動恢復，但每次擊倒都會修復一些。', 'This boss drops mines and never slows down. Pulses are the best way to slow this car.': '首領會投放地雷且從不減速。脈衝是讓它慢下來的最佳方法。',
  'Your best time': '你的最佳時間', 'Engine': '引擎', 'Grip': '抓地力', 'Nitro': '氮氣', 'Armour': '護甲', 'Max': '滿級', 'This is your car': '目前使用中', 'Drive this car': '使用這輛車', '{n} stars to unlock': '{n} 顆星解鎖', 'Balanced and easy to drive': '均衡易駕駛', 'Heavy armour, wins every slam': '重裝護甲，撞擊必勝', 'Long nitro and sharp grip': '氮氣持久，抓地敏銳', 'The fastest car in the game': '全遊戲最快的車',
  'Daily check-in': '每日簽到', 'Seven days make one round. Day 7 pays the most.': '七天一輪，第七天獎勵最多。', 'Day {n}': '第 {n} 天', 'Today': '今天', 'Check in and get {n}': '簽到領取 {n}', 'Come back tomorrow': '明天再來', "Today's missions": '今日任務', 'Claim': '領取', 'Claimed': '已領取', 'Driver rank': '車手等級', 'Level {n}': '等級 {n}', 'Collect 150 coins': '收集 150 枚金幣', 'Take down 5 rivals': '擊倒 5 名對手', 'Drift for 30 seconds': '甩尾 30 秒', 'Get 15 near misses': '驚險超車 15 次', 'Finish 3 races': '完成 3 場比賽', 'Spend 8 seconds in the air': '騰空 8 秒', 'Hit a boss 4 times': '命中首領 4 次', 'Win 2 races': '贏得 2 場比賽', 'Drive 5 km in World Tour': '在環球挑戰行駛 5 公里',
  'Rookie': '新手', 'Street Racer': '街頭車手', 'Night Rider': '夜行者', 'Road Captain': '公路隊長', 'Drift Master': '甩尾大師', 'Overdriver': '超速王者', 'Legend': '傳奇',
  'New race': '新賽事',
  'Special race': '特別賽事',
  'Harbour 2:17 AM': '凌晨 2:17 海港',
  'Rain, a red crane and one rival': '大雨、紅色起重機與一名對手',
  'Harbour district': '海港區',
  'Heavy rain. Mist over the water.': '大雨，水面有霧。',
  'Harbour rain': '海港夜雨',
  'Pedals': '踏板',
  'Gas and brake': '油門與剎車',
  'Automatic': '自動',
  'Gas': '油門',
  'Brake': '剎車',
  'Ultra': '極高',
  'Best time': '最佳時間',
  'Race through the sleeping port at 2:17 in the morning. Pass the shops, the railway underpass and the red crane.': '凌晨 2:17，穿越沉睡的海港。經過商店街、鐵路地下道與紅色起重機。',
  'Music': '音樂', 'Sound effects': '音效', 'Vibration': '震動', 'Language': '語言', 'Graphics': '畫質', 'Auto': '自動', 'High': '高', 'Fast': '流暢', 'Steering': '操控方式', 'Buttons': '按鈕', 'Slide': '滑動', 'Tilt': '傾斜', 'On': '開', 'Off': '關', 'For sponsors': '廣告贊助', 'Ad studio': '廣告工作室', 'How to drive': '操作教學',
  'Slide: put your left thumb anywhere on the left side and move it.': '滑動：將左手拇指放在螢幕左側任意位置並移動。', 'Tilt: turn your phone like a steering wheel.': '傾斜：像方向盤一樣轉動手機。', 'Tilt is not available here, so buttons are on.': '此處無法使用傾斜操控，已改用按鈕。', 'Buttons: tap the arrows to steer.': '按鈕：點擊方向鍵轉向。',
  'Progress is saved on this device. Game coins are only for upgrades. They are not ATOS and have no cash value.': '進度儲存在此裝置。遊戲金幣僅用於升級，並非 ATOS，也沒有現金價值。',
  'Presented by': '贊助播出', 'Pulse': '脈衝', 'Drift': '甩尾', 'Paused': '已暫停', 'Resume': '繼續', 'Restart race': '重新開始', 'Quit to menu': '返回主選單', 'Got it': '知道了', 'Go': '出發', 'Skip': '略過',
  'Steer. The car speeds up by itself.': '轉向。車輛會自動加速。', 'Hold while turning. Drifting fills nitro.': '轉彎時按住。甩尾可累積氮氣。', 'Hold for a burst of speed': '按住瞬間加速', 'Fires at the car ahead': '攻擊前方車輛', 'Left thumb': '左手拇指', 'Push rivals into the walls to take them down.': '把對手推向護欄即可擊倒。', 'Press Nitro just as Go appears for a perfect start.': '在「出發」出現的瞬間按下氮氣，可完美起步。',
  'Takedown': '擊倒', 'Near miss': '驚險超車', 'Crash': '碰撞', 'Slam': '撞擊', 'Wrecked': '車輛損毀', 'Nitro up': '氮氣補充', 'Pulse loaded': '脈衝就緒', 'Shield': '護盾', 'Magnet': '磁鐵', 'Shield saved you': '護盾擋下了', 'Perfect start': '完美起步', 'Slipstream': '尾流加速', 'Mine hit': '觸雷', 'Boss hit': '命中首領', 'No target in range': '範圍內沒有目標', 'You lead': '取得領先', 'Overtake': '超車', 'Interceptors behind you': '攔截車逼近', 'Next world': '下一個世界', 'Drift {n}s': '甩尾 {n} 秒', 'Air {n}s': '騰空 {n} 秒',
  'First place': '第一名', 'Second place': '第二名', 'Third place': '第三名', 'Boss beaten': '首領已擊敗', 'Escaped': '成功逃脫', 'Boss got away': '首領逃脫', 'Not this time': '再接再厲', 'You escaped': '成功逃脫', 'Finished {n}th': '第 {n} 名', 'Run over': '旅程結束', 'New record': '新紀錄',
  'Top speed': '最高時速', 'Takedowns': '擊倒', 'Near misses': '驚險超車', 'Drift time': '甩尾時間', 'Air time': '騰空時間', 'Coins found': '金幣', 'You earned': '你獲得', 'Watch an ad, double it': '觀看廣告，獎勵加倍', 'Next race': '下一場', 'Race again': '再來一場', 'Rank up! +{n} coins': '升級！+{n} 金幣', 'Force for this race': '本場 Force', 'Preview. The ATOSHI app adds Force once the game is connected.': '預覽。遊戲接入 ATOSHI 應用後，由應用發放 Force。', 'Your ATOSHI app will add it.': '將由 ATOSHI 應用發放。', 'Reward in {n}': '{n} 秒後獲得獎勵', 'Most seen brand this race: {b}, {n} seconds': '本場曝光最多：{b}，{n} 秒', 'Loading': '載入中'
};
let LANG = Save.lang || (/^zh/i.test(App.q.get('lang') || navigator.language || '') ? 'zh' : 'en');
const tr = (s, o) => { let r = LANG === 'zh' && ZH[s] || s; if (o) for (const k in o) r = r.replace(`{${k}}`, o[k]); return r; };
function setLang(l) { LANG = /^zh/i.test(l) ? 'zh' : 'en'; Save.lang = LANG; save(); document.documentElement.lang = LANG === 'zh' ? 'zh-Hant' : 'en'; document.querySelectorAll('[data-t]').forEach(e => e.textContent = tr(e.dataset.t)); }
