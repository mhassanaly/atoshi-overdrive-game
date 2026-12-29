/* Shared helpers, saved progress, and all the game data (levels, cars). */
'use strict';
const V3 = THREE.Vector3;
/* Phones get lighter 3D models and a shorter view. */
const LITE = matchMedia('(pointer:coarse)').matches;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
function rng(seed) { let a = seed >>> 0; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function hash2(x, y) { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); }
function noise2(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  return lerp(lerp(hash2(xi, yi), hash2(xi + 1, yi), u), lerp(hash2(xi, yi + 1), hash2(xi + 1, yi + 1), u), v);
}
function fbm(x, y) { return noise2(x, y) * .55 + noise2(x * 2.1, y * 2.1) * .28 + noise2(x * 4.3, y * 4.3) * .17; }
const esc = t => String(t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmtTime = t => { const m = Math.floor(t / 60), s = t - m * 60; return m + ':' + (s < 10 ? '0' : '') + s.toFixed(2); };

/* ---------- The Atoshi mark, traced on a 192 unit square ---------- */
const MARK = {
  arcs: [[79, 49, 128, 66, 143, 107], [143, 107, 108, 136, 61, 133], [61, 133, 54, 93, 79, 49]],
  nodes: [[79, 49], [143, 107], [61, 133]],
  legs: [
    [[66, 42], [54, 39], [45, 47], [66, 46]], [[86, 40], [98, 26], [108, 27], [93, 43]],
    [[150, 95], [163, 77], [165, 88], [156, 103]], [[147, 119], [157, 133], [149, 143], [144, 120]],
    [[48, 124], [28, 119], [32, 129], [47, 133]], [[60, 146], [67, 161], [77, 165], [70, 145]]
  ]
};
function drawMark(g, x, y, size, color) {
  g.save(); g.translate(x, y); g.scale(size / 192, size / 192);
  g.fillStyle = g.strokeStyle = color; g.lineWidth = 9; g.lineCap = 'round'; g.lineJoin = 'round';
  for (const a of MARK.arcs) { g.beginPath(); g.moveTo(a[0], a[1]); g.quadraticCurveTo(a[2], a[3], a[4], a[5]); g.stroke(); }
  for (const n of MARK.nodes) { g.beginPath(); g.arc(n[0], n[1], 15.5, 0, 7); g.fill(); }
  for (const l of MARK.legs) { g.beginPath(); l.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.closePath(); g.fill(); }
  g.restore();
}
function drawLogo(g, x, y, size) {
  const gr = g.createLinearGradient(0, y, 0, y + size); gr.addColorStop(0, '#F99B1C'); gr.addColorStop(1, '#F47A14');
  g.fillStyle = gr; g.beginPath(); g.arc(x + size / 2, y + size / 2, size / 2, 0, 7); g.fill();
  drawMark(g, x, y, size, '#fff');
}
function logoSVG() {
  const p = MARK.arcs.map(a => `<path d="M${a[0]} ${a[1]}Q${a[2]} ${a[3]} ${a[4]} ${a[5]}" fill="none" stroke="#fff" stroke-width="9"/>`).join('')
    + MARK.nodes.map(n => `<circle cx="${n[0]}" cy="${n[1]}" r="15.5" fill="#fff"/>`).join('')
    + MARK.legs.map(l => `<path d="M${l.map(q => q.join(' ')).join('L')}Z" fill="#fff"/>`).join('');
  return `<svg viewBox="0 0 192 192" aria-hidden="true"><circle cx="96" cy="96" r="96" fill="#F78A18"/>${p}</svg>`;
}
function canvasTex(w, h, draw, opt = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = opt.data ? THREE.NoColorSpace : THREE.SRGBColorSpace;
  if (opt.repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = opt.aniso || 4; return t;
}

/* ---------- Worlds, levels and cars ---------- */
const WORLDS = [
  { id: 'city', name: 'Neon City', line: 'Sunny days, golden evenings, neon nights', c1: '#ff2e88', c2: '#17c8ff', bg: 'linear-gradient(160deg,#14104a,#5b1a7a 55%,#ff3d7f)' },
  { id: 'coast', name: 'Sunset Coast', line: 'Ocean road into the sun', c1: '#ff9a3d', c2: '#ff5c8a', bg: 'linear-gradient(170deg,#3a2a7a,#ff6a5a 55%,#ffc861)' },
  { id: 'canyon', name: 'Red Canyon', line: 'Dust, cliffs and big jumps', c1: '#ffb04a', c2: '#e2502a', bg: 'linear-gradient(170deg,#5aa9d6,#f0b27a 50%,#b8401f)' },
  { id: 'orbit', name: 'Orbit Ring', line: 'A highway above the Earth', c1: '#5affe0', c2: '#5d7bff', bg: 'linear-gradient(170deg,#02030f,#12307a 60%,#4ad4ff)' }
];
/* Missions: six in every world. mode: race | time (beat the clock) | pursuit (escape) | hunt (take down n) | boss.
   g2 and g3 are the second and third star. par: metres per second you need in a time run. */
const LEVELS = [
  { w: 0, mode: 'race', name: 'First Light', len: 3500, skill: .86, rivals: 5, traffic: .6, g2: ['win', 1], g3: ['coins', 40] },
  { w: 0, mode: 'time', name: 'Rain Check', len: 3300, par: 70, traffic: .7, g2: ['left', 8], g3: ['near', 4] },
  { w: 0, mode: 'pursuit', name: 'Dusk Run', len: 3700, skill: .9, traffic: .7, g2: ['takedowns', 3], g3: ['armor', 50] },
  { w: 0, mode: 'hunt', name: 'Blackout', len: 4300, n: 4, skill: .9, traffic: .5, g2: ['fast', 60], g3: ['armor', 60] },
  { w: 0, mode: 'race', name: 'Midnight Mile', len: 4000, skill: .91, rivals: 6, traffic: .8, g2: ['win', 1], g3: ['drift', 8] },
  { w: 0, mode: 'boss', name: 'Voltage', boss: 'VOLTAGE', len: 4200, skill: .93, traffic: .8, g2: ['drift', 8], g3: ['pulsehit', 2] },
  { w: 1, mode: 'race', name: 'Golden Hour', len: 4200, skill: .92, rivals: 6, traffic: .7, g2: ['win', 1], g3: ['near', 6] },
  { w: 1, mode: 'time', name: 'High Tide', len: 4000, par: 75, traffic: .7, g2: ['left', 9], g3: ['coins', 60] },
  { w: 1, mode: 'pursuit', name: 'Harbour Heat', len: 4500, skill: .95, traffic: .8, g2: ['takedowns', 5], g3: ['coins', 70] },
  { w: 1, mode: 'hunt', name: 'Breakwater', len: 4900, n: 5, skill: .95, traffic: .6, g2: ['fast', 80], g3: ['near', 6] },
  { w: 1, mode: 'race', name: 'Lighthouse Loop', len: 4500, skill: .95, rivals: 6, traffic: .8, g2: ['win', 1], g3: ['takedowns', 3] },
  { w: 1, mode: 'boss', name: 'Tidebreaker', boss: 'TIDEBREAKER', len: 4700, skill: .97, traffic: .8, g2: ['pulsehit', 3], g3: ['armor', 60] },
  { w: 2, mode: 'race', name: 'Dust Devils', len: 4700, skill: .97, rivals: 6, traffic: .6, g2: ['win', 1], g3: ['air', 3] },
  { w: 2, mode: 'time', name: 'Sun Chaser', len: 4500, par: 81, traffic: .7, g2: ['left', 9], g3: ['air', 4] },
  { w: 2, mode: 'pursuit', name: 'Outlaw Pass', len: 5000, skill: 1, traffic: .7, g2: ['takedowns', 7], g3: ['drift', 14] },
  { w: 2, mode: 'hunt', name: 'Bounty Road', len: 5400, n: 7, skill: 1, traffic: .6, g2: ['fast', 95], g3: ['armor', 50] },
  { w: 2, mode: 'race', name: 'Thunder Mesa', len: 5000, skill: 1, rivals: 7, traffic: .7, g2: ['win', 1], g3: ['near', 9] },
  { w: 2, mode: 'boss', name: 'Red Baroness', boss: 'BARONESS', len: 5200, skill: 1.02, traffic: .8, g2: ['pulsehit', 3], g3: ['near', 10] },
  { w: 3, mode: 'race', name: 'Zero Gravity', len: 5200, skill: 1.02, rivals: 7, traffic: .7, g2: ['win', 1], g3: ['coins', 90] },
  { w: 3, mode: 'time', name: 'Light Speed', len: 5000, par: 84, traffic: .7, g2: ['left', 10], g3: ['near', 9] },
  { w: 3, mode: 'pursuit', name: 'Nebula Run', len: 5500, skill: 1.05, traffic: .8, g2: ['takedowns', 9], g3: ['armor', 40] },
  { w: 3, mode: 'hunt', name: 'Satellite Strike', len: 6000, n: 9, skill: 1.05, traffic: .7, g2: ['fast', 105], g3: ['drift', 12] },
  { w: 3, mode: 'race', name: 'Dark Side', len: 5600, skill: 1.05, rivals: 7, traffic: .8, g2: ['win', 1], g3: ['takedowns', 4] },
  { w: 3, mode: 'boss', name: 'Event Horizon', boss: 'HORIZON', len: 6000, skill: 1.08, traffic: .9, g2: ['pulsehit', 4], g3: ['drift', 18] }
];
/* More race types. Each row goes into its world at the place given: drift | drag | trap (speed cameras) | knock (last car out). */
const MORE = [
  [0, 2, { mode: 'drift', name: 'Neon Slide', len: 2000, n: 6000, traffic: 0, g2: ['chain', 2500], g3: ['dscore', 11000] }],
  [0, 4, { mode: 'drag', name: 'Quarter Mile', len: 900, skill: .86, rivals: 1, traffic: 0, g2: ['perfect', 3], g3: ['fast', 22] }],
  [0, 6, { mode: 'trap', name: 'Flash Point', len: 3000, n: 1500, traffic: .5, g2: ['trapbest', 350], g3: ['near', 3] }],
  [0, 8, { mode: 'knock', name: 'Last Car Standing', len: 6000, skill: .9, rivals: 5, traffic: .5, g2: ['lead', 15], g3: ['takedowns', 2] }],
  [1, 2, { mode: 'drift', name: 'Salt Spray', len: 2300, n: 9000, traffic: 0, g2: ['chain', 4000], g3: ['dscore', 16000] }],
  [1, 4, { mode: 'drag', name: 'Airstrip', len: 1000, skill: .92, rivals: 1, traffic: 0, g2: ['perfect', 4], g3: ['fast', 22] }],
  [1, 6, { mode: 'trap', name: 'Speed Limit', len: 3400, n: 1700, traffic: .6, g2: ['trapbest', 380], g3: ['coins', 50] }],
  [1, 8, { mode: 'knock', name: 'Sudden Death', len: 6600, skill: .95, rivals: 5, traffic: .6, g2: ['lead', 25], g3: ['near', 5] }],
  [2, 2, { mode: 'drift', name: 'Canyon Carve', len: 2600, n: 12000, traffic: 0, g2: ['chain', 5500], g3: ['dscore', 21000] }],
  [2, 4, { mode: 'drag', name: 'Dry Lake', len: 1100, skill: .98, rivals: 1, traffic: 0, g2: ['perfect', 4], g3: ['fast', 22] }],
  [2, 6, { mode: 'trap', name: 'Heat Haze', len: 3700, n: 1850, traffic: .6, g2: ['trapbest', 410], g3: ['air', 3] }],
  [2, 8, { mode: 'knock', name: 'Vulture Run', len: 7000, skill: 1, rivals: 6, traffic: .6, g2: ['lead', 30], g3: ['takedowns', 3] }],
  [3, 2, { mode: 'drift', name: 'Ring Glide', len: 2900, n: 15000, traffic: 0, g2: ['chain', 7000], g3: ['dscore', 26000] }],
  [3, 4, { mode: 'drag', name: 'Launch Window', len: 1200, skill: 1.03, rivals: 1, traffic: 0, g2: ['perfect', 5], g3: ['fast', 23] }],
  [3, 6, { mode: 'trap', name: 'Warp Check', len: 4000, n: 2000, traffic: .7, g2: ['trapbest', 430], g3: ['near', 6] }],
  [3, 8, { mode: 'knock', name: 'Final Orbit', len: 7400, skill: 1.05, rivals: 6, traffic: .7, g2: ['lead', 35], g3: ['takedowns', 4] }]
];
const OLD_TO_NEW = [0, 1, 3, 5, 7, 9];
MORE.forEach(([w, at, l]) => LEVELS.splice(w * 10 + at, 0, { w, ...l }));
const MAX_STARS = LEVELS.length * 3, STAGES = 10;
/* Modes where the place in the race counts. */
const RANKED = m => m === 'race' || m === 'boss' || m === 'drag' || m === 'knock' || m === 'team';
LEVELS.forEach((l, i) => { l.len = Math.round(l.len * 1.5); l.v = { 'First Light': 4, 'Dusk Run': 4, 'Golden Hour': 0, 'Midnight Mile': 0, 'Flash Point': 3, 'Last Car Standing': 4 }[l.name] ?? i % 3; l.no = i % STAGES + 1; l.pay = 250 + l.w * 120 + (l.mode === 'race' ? 250 : l.mode === 'boss' || l.mode === 'knock' ? 350 : 220); });
const GOAL_TEXT = {
  finish: { team: 'Score more points than the other team', race: 'Finish in the top 3', time: 'Reach the finish before time runs out', pursuit: 'Reach the finish alive', hunt: 'Take down {n} interceptors', boss: 'Beat the boss', drift: 'Score {n} drift points', drag: 'Win the drag race', trap: 'Reach {n} km/h in total over 5 cameras', knock: 'Be the last car standing', tour: 'Drive as far as you can', test: 'Try the car. Nothing counts here.' },
  win: 'Finish in 1st place', coins: 'Collect {n} coins', takedowns: 'Take down {n} cars',
  armor: 'Finish with {n}% armour', drift: 'Drift for {n} seconds', pulsehit: 'Hit the boss {n} times',
  near: 'Get {n} near misses', air: 'Spend {n} seconds in the air', left: 'Finish with {n} seconds left', fast: 'Finish in under {n} seconds',
  dscore: 'Score {n} drift points', chain: 'Score {n} in one drift chain', perfect: 'Make {n} perfect gear shifts', trapbest: 'Pass a camera at {n} km/h', lead: 'Lead the race for {n} seconds', clips: 'Hit {n} clipping points', reactOk: 'React in under {n} s', angle: 'Reach a drift angle of {n}°', near2: 'Stay close for {n} seconds'
};
const goalText = g => tr(GOAL_TEXT[g[0]], { n: g[1].toLocaleString('en-US') }), finishText = l => l.foe && l.mode === 'drift' ? tr('Follow {c} and score {n} points', { c: l.foe.name, n: l.n.toLocaleString('en-US') }) : l.foe ? tr('Beat {c} to the line', { c: l.foe.name }) : tr(GOAL_TEXT.finish[l.mode], { n: (l.n || 0).toLocaleString('en-US') });
/* Short version with live progress, for the race screen. */
const GOAL_SHORT = { win: '1st place', coins: 'Coins', takedowns: 'Takedowns', armor: 'Armour', drift: 'Drift', pulsehit: 'Boss hits', near: 'Near misses', air: 'Air time', left: 'Time left', fast: 'Time', dscore: 'Drift points', chain: 'Best chain', perfect: 'Perfect shifts', trapbest: 'Best speed', lead: 'In the lead', clips: 'Clipping points', reactOk: 'Reaction', angle: 'Angle', near2: 'Close' };
const goalMet = (g, n) => g[0] === 'fast' ? n.time <= g[1] : g[0] === 'reactOk' ? n.react > 0 && n.react <= g[1] : n[g[0]] >= g[1];
const goalLive = (g, n) => { const v = n[g[0]] || 0; return tr(GOAL_SHORT[g[0]]) + (g[0] === 'win' ? '' : g[0] === 'reactOk' ? n.react ? ` ${n.react.toFixed(2)}s` : '' : g[0] === 'fast' ? ` ${Math.floor(n.time)}/${g[1]}s` : ` ${Math.floor(g[0] === 'armor' || g[0] === 'left' ? v : Math.min(v, g[1]))}/${g[1]}${g[0] === 'armor' ? '%' : ['drift', 'air', 'left', 'lead'].includes(g[0]) ? 's' : ''}`); };
const MODE_NAME = { race: 'Street race', time: 'Beat the clock', pursuit: 'Pursuit', hunt: 'Takedown hunt', boss: 'Boss duel', drift: 'Drift trial', drag: 'Drag race', trap: 'Speed trap', knock: 'Knockout', tour: 'World Tour', test: 'Test drive', team: 'Team race' };
/* The collection. get: how a car is won. stars and rank come from missions, coins are spent, km is the best World Tour run. */
const CARS = [
  { id: 'nova', name: 'Nova', cls: 'Street racer', get: {}, line: 'Balanced and easy to drive', speed: .5, grip: .6, nitro: .5, armor: .5, paint: '#ff7a1f', stripe: '#ffffff' },
  { id: 'spartan', name: 'Spartan', cls: 'Heavy', get: { stars: 8 }, line: 'Heavy armour, wins every slam', speed: .55, grip: .45, nitro: .5, armor: .95, paint: '#1748cc', stripe: '#ff8a1f' },
  { id: 'comet', name: 'Comet', cls: 'Track car', get: { stars: 30 }, line: 'Long nitro and sharp grip', speed: .7, grip: .85, nitro: .9, armor: .4, paint: '#f4f6fb', stripe: '#ff8a1f' },
  { id: 'zenith', name: 'Zenith', cls: 'Hypercar', get: { stars: 65 }, line: 'The fastest car in the game', speed: 1, grip: .8, nitro: .85, armor: .7, paint: '#0d0f1a', stripe: '#ff8a1f' },
  { id: 'bandit', name: 'Bandit', cls: 'Muscle', get: { coins: 3000 }, line: 'Big engine, loves a straight road', speed: .68, grip: .42, nitro: .65, armor: .72, paint: '#b0101c', stripe: '#f4f6fb' },
  { id: 'scout', name: 'Scout', cls: 'Rally', get: { rank: 5 }, line: 'Turns on a coin, best for drifting', speed: .5, grip: 1, nitro: .6, armor: .6, paint: '#ffc21a', stripe: '#14161f' },
  { id: 'monsoon', name: 'Monsoon', cls: 'Grand tourer', get: { coins: 9000 }, line: 'Fast, calm and strong everywhere', speed: .82, grip: .72, nitro: .72, armor: .66, paint: '#0f5f50', stripe: '#ffc65c' },
  { id: 'vortex', name: 'Vortex', cls: 'Prototype', get: { km: 15 }, line: 'Endless nitro, very thin armour', speed: .92, grip: .86, nitro: 1, armor: .42, paint: '#6a2aff', stripe: '#ff8a1f' },
  { id: 'ronin', name: 'Ronin', cls: 'Drift coupe', get: { drift: 9 }, line: 'Built to go sideways, big angle and big smoke', speed: .66, grip: .96, nitro: .7, armor: .52, paint: '#c9d0dc', stripe: '#e0182d' },
  { id: 'dart', name: 'Dart', cls: 'Drag machine', get: { drag: 9 }, line: 'Long nose, wide tyres, made for the strip', speed: .96, grip: .40, nitro: .95, armor: .55, paint: '#12309e', stripe: '#ffc21a' },
  { id: 'titan', name: 'Titan', cls: 'Off-roader', get: { coins: 16000 }, line: 'Tall and tough, pushes everybody aside', speed: .62, grip: .62, nitro: .55, armor: 1, paint: '#4d5f36', stripe: '#ff8a1f' },
  { id: 'aero', name: 'Aero', cls: 'Track special', get: { stars: 95 }, line: 'Glued to the road at any speed', speed: .9, grip: 1, nitro: .8, armor: .55, paint: '#ffb40a', stripe: '#14161f' }
];
const PAINTS = ['#ff7a1f', '#1748cc', '#f4f6fb', '#0d0f1a', '#e0182d', '#ffc21a', '#12b886', '#8a3ffc', '#6f7a8c', '#0a9fc4', '#ff4fa0', '#5a0d1c', '#0f5f50', '#c8a45a', '#7fe0ff', '#b8ff1a'];
const UPS = [['speed', 'Engine'], ['grip', 'Grip'], ['nitro', 'Nitro'], ['armor', 'Armour']];
const upCost = l => 300 + l * 350;

/* The song of each world and its name. */
const SONGS = { menu: 'Garage Lights', city: 'Neon Rain', coast: 'Gold Coastline', canyon: 'Dust and Thunder', orbit: 'Zero Gravity Drive', boss: 'Last Warning' };

/* ---------- Saved progress (this browser only) ---------- */
const SAVE_KEY = 'atoshi-overdrive-1';
const Save = Object.assign({ coins: 0, stars: {}, best: {}, car: 0, own: {}, paint: {}, ups: {}, music: true, sfx: true, haptics: true, steer: 'buttons', xp: 0, tour: 0, quality: 'auto', autoGas: true, seen: false, ads: [], exposure: {}, tot: {} },
  (() => { try { return JSON.parse(localStorage.getItem(SAVE_KEY)) || {}; } catch (e) { return {}; } })());
/* Graphics presets. low, med, high and ultra are fixed; auto starts between medium and high and follows the speed of the phone. */
const GFX = { T: { low: { spl: 0, fx: 0, mir: 0, pn: 1 }, med: { spl: .6, fx: .7, mir: .40, pn: .8 }, auto: { spl: 1, fx: 1, mir: 0, pn: 1 }, high: { spl: 1.15, fx: 1.15, mir: .6, pn: 1.15 }, ultra: { spl: 1.8, fx: 1.6, mir: .85, pn: 1.9 } }, k(n) { const q = GFX.T[Save.quality] || GFX.T.auto; return q[n] * (Save.quality === 'auto' && n !== 'mir' && n !== 'pn' && Game.lv > 0 ? .7 : 1); }, hq: () => Save.quality === 'high' || Save.quality === 'ultra' };
function save() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(Save)); return true; } catch (e) { return false; } }
const starCount = i => (Save.stars[i] || []).filter(Boolean).length;
/* Progress from the older versions (12, then 24 missions) moves to the same missions in the new list. Cars that were won stay won. */
if (Save.lv !== 40) { const o = Save.stars, n = {}, first = Save.lv !== 24; let r = 0, t = 0; for (const k in o) { const j = first ? [0, 2, 5][k % 3] : k % 6, i = Math.floor(k / (first ? 3 : 6)) * STAGES + OLD_TO_NEW[j]; n[i] = o[k]; t += o[k].filter(Boolean).length; if (o[k][0]) r = Math.max(r, i + 1); } (first ? [0, 6, 14, 24] : [0, 8, 24, 48]).forEach((q, i) => { if (q && t >= q) Save.own[i] = 1; }); Save.stars = n; Save.best = {}; Save.reach = r; Save.lv = 40; }
const totalStars = () => LEVELS.reduce((n, _, i) => n + starCount(i), 0);
const levelOpen = i => i === 0 || !!(Save.stars[i - 1] && Save.stars[i - 1][0]) || i <= (Save.reach || 0);
/* Where the player stands on a car: [have, need]. */
/* Stars from the Drift Zone and the Drag Strip are counted on their own. */
const clubStars = k => Object.values((Save.club || {})[k] || {}).reduce((n, s) => n + s.filter(Boolean).length, 0);
const carNeed = i => { const g = CARS[i].get; return g.drift ? [clubStars('drift'), g.drift] : g.drag ? [clubStars('drag'), g.drag] : g.stars ? [totalStars(), g.stars] : g.rank ? [Rank.get().l, g.rank] : g.km ? [Math.floor((Save.tour || 0) / 100) / 10, g.km] : g.coins ? [Save.coins, g.coins] : [1, 1]; };
const carOwned = i => { const g = CARS[i].get; if (Save.own[i]) return true; if (g.coins) return false; const [h, n] = carNeed(i); return h >= n; };
const carHow = i => { const g = CARS[i].get; return g.drift ? tr('Win {n} stars in the Drift Zone', { n: g.drift }) : g.drag ? tr('Win {n} stars at the Drag Strip', { n: g.drag }) : g.stars ? tr('Win {n} stars', { n: g.stars }) : g.rank ? tr('Reach driver rank {n}', { n: g.rank }) : g.km ? tr('Drive {n} km in one World Tour', { n: g.km }) : tr('Buy for {n} coins', { n: g.coins.toLocaleString('en-US') }); };
const carStripe = i => carPaint(i).toLowerCase() === CARS[i].stripe ? '#f4f6fb' : CARS[i].stripe;
const carUps = i => Save.ups[i] || (Save.ups[i] = { speed: 0, grip: 0, nitro: 0, armor: 0 });
const carStat = (i, k) => clamp(CARS[i][k] * .72 + carUps(i)[k] * .07, 0, 1.1);
const carPaint = i => Save.paint[i] || CARS[i].paint;

/* The stage: the part of the screen the game draws on. If the phone stays upright (or its rotation is locked) and the player picks sideways,
   the whole stage turns by 90 degrees, so the game is played in landscape without help from the phone or the app around it. */
const View = {
  w: 0, h: 0, rot: false,
  fit() {
    const d = document.documentElement, W = Math.round(window.innerWidth || d.clientWidth), H = Math.round(window.innerHeight || d.clientHeight); if (!W || !H) return; if (W > H) this.auto = true; const rot = LITE && Save.view === 'side' && H > W && this.wide(), sg = document.getElementById('stage'); if (sg) sg.classList.toggle('up', !this.auto && Motion.hold !== 'side' || Motion.hold === 'up'); const w = rot ? H : W, h = rot ? W : H; if (w === this.w && h === this.h && rot === this.rot && W === this.W) return;
    Object.assign(this, { w, h, rot, W, H }); const s = document.getElementById('stage'); s.classList.toggle('rot', rot); s.style.width = w + 'px'; s.style.height = h + 'px'; s.style.transform = rot ? `translateX(${W}px) rotate(90deg)` : 'none'; const c = document.getElementById('cvr'), f = w > h ? 'wide' : 'tall'; if (c && c.dataset.f !== f) { c.dataset.f = f; c.src = `img/cover-${f}.webp`; }
    for (const q of this.on) q();
  },
  /* Races stay sideways when the player picked that. The result and the menus follow the phone: hold it upright and they stand upright. */
  race() { const s = document.body.dataset.screen; return s === 'load' || s === 'hud'; },
  wide() { return this.race() || (Motion.live() && Motion.hold ? Motion.hold === 'side' : !this.auto && document.body.dataset.screen === 'result'); },
  /* Android: the system lock to landscape is only for the race. */
  sys() { if (!LITE || Save.view !== 'side' || !document.fullscreenElement) return; const r = this.race(), o = screen.orientation; if (r === this._lk || !o || !o.lock) return; this._lk = r; try { if (r) o.lock('landscape').catch(() => 0); else o.unlock(); } catch (e) { } },
  on: [], tall() { return this.h > this.w; },
  /* A touch in stage coordinates. */
  pt(e) { return this.rot ? { x: e.clientY, y: this.W - e.clientX } : { x: e.clientX, y: e.clientY }; },
  side(v) { Save.view = v ? 'side' : 'up'; save(); if (v && LITE) { try { const d = document.documentElement, q = d.requestFullscreen && !document.fullscreenElement ? d.requestFullscreen({ navigationUI: 'hide' }) : null; Promise.resolve(q).then(() => screen.orientation && screen.orientation.lock && screen.orientation.lock('landscape')).catch(() => 0); } catch (e) { } } else { try { screen.orientation && screen.orientation.unlock && screen.orientation.unlock(); } catch (e) { } } this.fit(); },
  init() {
    const f = () => { this.fit(); clearTimeout(this._t); this._t = setTimeout(() => this.fit(), 250); }; for (const e of ['resize', 'orientationchange', 'fullscreenchange', 'pageshow']) addEventListener(e, f); if (window.visualViewport) visualViewport.addEventListener('resize', () => { f(); this.unzoom(); }); setInterval(() => this.fit(), 700); this.fit();
    /* The page must never zoom: two thumbs on the glass are steering and nitro, not a pinch. */
    const no = e => { if (e.cancelable) e.preventDefault(); }; for (const e of ['gesturestart', 'gesturechange', 'gestureend', 'dblclick']) document.addEventListener(e, no, { passive: false }); document.addEventListener('touchmove', e => { if (e.touches.length > 1 || (e.scale && e.scale !== 1)) no(e); }, { passive: false });
    let last = 0; document.addEventListener('touchend', e => { const t = Date.now(); if (t - last < 320 && !(e.target.closest && e.target.closest('input,button,a'))) no(e); last = t; }, { passive: false }); document.addEventListener('wheel', e => { if (e.ctrlKey) no(e); }, { passive: false }); document.addEventListener('contextmenu', e => { if (LITE) no(e); });
  },
  unzoom() { const v = window.visualViewport; if (!v || v.scale < 1.02) return; const m = document.querySelector('meta[name=viewport]'), c = m.content; m.content = 'width=device-width,initial-scale=1.0001,minimum-scale=1,maximum-scale=1'; requestAnimationFrame(() => { m.content = c; scrollTo(0, 0); }); }
};
new MutationObserver(() => { View.sys(); View.fit(); }).observe(document.body, { attributes: true, attributeFilter: ['data-screen'] });
