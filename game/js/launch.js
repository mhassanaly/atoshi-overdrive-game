/* The race start screen: a short cover with the ATOSHI coin, then the player's own car on the road of this race. Engine, tyres, nitro and track switch on, the headlamps light up, and the car drives off. */
'use strict';
const Launch = {
  C: { city: ['#ff7a1e', '#2fd0ff'], coast: ['#ff9a3d', '#48dcff'], canyon: ['#ff8a2a', '#ff4a24'], orbit: ['#3dffd6', '#9a6bff'] },
  /* One picture of the real road and one of the player's car. The old tunnel of nine big layers needed about 280 MB and closed the page on an iPhone. */
  art(l) { const t = View.w < View.h; return l.harbour ? `img/go_hb_${t ? 't' : 'w'}.webp` : UI.art(l.w, t, l.v); },
  /* Which light falls on the car: city night, sunset, day, space, harbour. */
  lit(l) { const n = this.art(l); return /_hb|_orbit/.test(n) ? 4 : /_city_/.test(n) ? 1 : /_citye|_coaste/.test(n) ? 2 : 3; },
  /* step 1: a calm cover with the ATOSHI coin closes over the menu */
  open(l, id, quick) {
    const e = $('#s-load'), T = this.C[id]; clearTimeout(this._o); this.t0 = performance.now(); this.quick = quick; this.fast = 0; this.n = 0; e.className = 'screen in' + (quick ? ' quick' : ''); e.dataset.w = id; e.style.setProperty('--a', T[0]); e.style.setProperty('--b', T[1]); $('#ldCar').innerHTML = ''; $('.gcv b').innerHTML = coinI + '<i></i>'; $$('#ldSys i').forEach(q => q.className = ''); Sound.play('launch');
    e.onpointerdown = () => { this.fast = 1; };
  },
  /* step 2: fill the screen */
  fill(l, no) {
    const id = WORLDS[l.w].id, w = WORLDS[l.w]; this.l = l;
    const cut = t => [...t].map((c, i) => c === ' ' ? ' ' : `<i style="--i:${i}">${esc(c)}</i>`).join(''), nm = tr(l.name); $('#ldName').innerHTML = nm.split(' ').map(q => `<span>${cut(q)}</span>`).join(' '); $('#ldName').setAttribute('aria-label', nm); $('#ldName').style.setProperty('--m', Math.max(8, nm.length)); $('#ldName').style.setProperty('--n', Math.max(7, ...nm.split(' ').map(q => q.length)));
    $('#ldWorld').innerHTML = `${ico(skyIco(l))}<b>${tr(w.name)}</b><span>${tr(TIMES[id][l.v].name)}</span>`; $('#ldNo').textContent = no; $('#ldKind').innerHTML = `${ico(l.mode)}<b>${tr(MODE_NAME[l.mode] || 'Street race')}</b>`;
    const goal = l.mode === 'team' ? tr('You and 5 against 6') : l.mode === 'tour' ? tr('Drive as far as you can') : l.mode === 'test' ? '' : finishText(l), chip = [[ico('road'), l.mode === 'tour' ? tr('Endless') : l.sp === 'drag' ? tr(distName(l.dist)) : kmOf(l)], l.rivals > 1 ? [ico('race'), tr('{n} rivals', { n: l.rivals })] : 0, l.pay ? [coinI, nf(l.pay)] : 0].filter(Boolean); $('#ldGoal').innerHTML = `${goal ? `<p>${goal}</p>` : ''}<ul>${chip.map(([a, b]) => `<li>${a}${b}</li>`).join('')}</ul>`;
    const c = Save.car; $('#ldStat').innerHTML = `<h3>${CARS[c].name}<em>${esc(Me.get().name)}</em></h3>` + UPS.map(([k, n], i) => `<div style="--v:${Math.min(1, carStat(c, k) / 1.1).toFixed(3)};--i:${i}"><span>${tr(n)}</span><b><i></i></b></div>`).join('');
  },
  async paint() {
    const l = this.l, tall = View.w < View.h, W = tall ? 640 : 1120, H = tall ? 1138 : 630, b = $('#ldCar'), bg = $('#ldBg'); b.innerHTML = ''; bg.src = this.art(l); await Promise.race([bg.decode().catch(() => 0), new Promise(r => setTimeout(r, 1500))]);
    try {
      b.append(Game.snap(Save.car, W, H, this.lit(l), { head: 0 })); const c = Game._sc, M = Game._sm, P = x => { const v = new V3(x, .58, M.nose + .35).project(c); return [(v.x * .5 + .5) * 100, (.5 - v.y * .5) * 100]; };
      [-1, 1].forEach((k, i) => { const p = P(k * M.hw * .74), f = document.createElement('i'); f.className = 'xl'; f.style.cssText = `left:${p[0]}%;top:${p[1]}%;--i:${i}`; b.append(f); });
    } catch (e) { console.warn(e); }
  },
  on() { $('#s-load').classList.add('on'); },
  /* one more system is ready */
  step(n) { const q = $$('#ldSys i'); for (let i = this.n; i < n && i < q.length; i++) q[i].className = 'ok'; this.n = Math.max(this.n, n); $('#ldBar').style.transform = `scaleX(${n / 4})`; },
  wait(ms) { const T = this.t0 + ms; return new Promise(ok => { const f = () => { const n = performance.now(); if (n >= T || (this.fast && n > this.t0 + 1500)) ok(); else setTimeout(f, 40); }; f(); }); },
  /* step 3: the car shoots past the camera and the race appears behind it */
  async go() { const e = $('#s-load'); Sound.play('blast'); buzz([20, 30, 60]); e.classList.add('go'); await new Promise(r => setTimeout(r, 430)); },
  bye() { const e = $('#s-load'); e.hidden = false; e.classList.add('bye'); e.onpointerdown = null; clearTimeout(this._o); this._o = setTimeout(() => this.clear(), 520); },
  clear() { const e = $('#s-load'); clearTimeout(this._o); if (document.body.dataset.screen !== 'load') { e.hidden = true; $('#ldCar').innerHTML = ''; $('#ldBg').removeAttribute('src'); } e.classList.remove('in', 'on', 'go', 'bye'); }
};
Object.assign(ZH, { 'Tyres': '輪胎', 'Track': '賽道', 'Endless': '無盡', 'You and 5 against 6': '你和5位隊友對戰6人', 'Drive as far as you can': '盡你所能開得更遠' });
