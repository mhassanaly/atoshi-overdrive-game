/* Drift Zone, Drag Strip, driver choice, garage views and the camera button. */
'use strict';
Object.assign(UI, {
  evt: null, ms: 'career',
  cur() { return this.evt || LEVELS[this.sel]; },
  /* ---------- Missions screen: Career, Drift or Drag ---------- */
  club() {
    const k = this.ms, on = k !== 'career'; $$('#mSeg button').forEach(b => { b.classList.toggle('on', b.dataset.q === k); b.setAttribute('aria-pressed', b.dataset.q === k); }); $('#wTabs').hidden = $('#wHead').hidden = on; $('#cHead').hidden = !on; $('#s-levels').dataset.k = k; if (!on) return false;
    const C = CLUB[k], E = C.ev, nx = E.find(l => clubOpen(l) && !clubGot(l)[0]) || E[11], won = E.filter(l => clubGot(l)[0]).length, st = clubStars(k), star = crew(k === 'drift' ? 'juno' : 'blaze'), ci = CARS.findIndex(c => c.id === C.car), own = carOwned(ci), [h, n] = carNeed(ci);
    $('#s-levels').style.setProperty('--art', artOf(nx.w, View.tall())); $('#cHead').style.setProperty('--img', artOf(nx.w)); $('#cHead').className = k; $('#cHead').innerHTML = `<img class="cf" src="${crewPic(star.id, 1)}" alt=""><div class="c1"><small>${tr(clubRank(k))}</small><h3>${tr(C.name)}</h3><p>${tr(C.line)}</p><div class="cp"><b>${ICON.star}${st}<i>/36</i></b><div class="bar"><i style="width:${st / .36}%"></i></div><small>${tr('{n} of 12 events won', { n: won })}</small></div><button class="gold slim" data-do="club" data-i="${nx.id}">${tr('Next event')}</button></div><button class="cw ${own ? 'own' : ''}" data-do="seeCar2" data-i="${ci}"><img src="${this.pic(ci)}" alt=""><b>${CARS[ci].name}</b><small>${own ? tr('Owned') : `${ICON.lock}${Math.min(h, n)}/${n}`}</small></button>`;
    $('#worlds').innerHTML = E.map(l => { const o = clubOpen(l), g = clubGot(l), b = (Save.clubB || {})[k + l.id]; return UI.mcard({ next: l === nx, open: o, mode: k, act: 'club', i: l.id, no: l.no, pic: LEVELS.findIndex(q => q.w === l.w && q.mode === k), foe: o && l.foe ? crewPic(l.foe.id) : '', kind: `${tr(WORLDS[l.w].name)}, ${k === 'drag' ? tr(distName(l.dist)) : tr(l.foe ? 'Tandem' : 'Solo')}`, name: tr(l.name), line: o ? finishText(l) : tr('Win event {n} to open', { n: l.id }), chips: b ? `<li>${ico(k === 'drag' ? 'time' : 'drift')}${k === 'drag' ? fmtTime(b) : nf(b)}</li>` : '', got: g, pay: l.pay }); }).join(''); $('#s-levels').scrollTop = 0; if (nx.id > 1) $('.mc.next').scrollIntoView({ block: 'center' }); return true;
  },
  briefE() {
    const l = this.evt, C = l.harbour ? { name: 'Special race' } : CLUB[l.sp], s = clubGot(l), b = (Save.clubB || {})[l.sp + l.id], f = l.foe; $('#s-brief').style.setProperty('--img', `url("${new URL(this.art(l.w, View.w < View.h, l.v), document.baseURI).href}")`); $('#bName').textContent = tr(l.name); $('#bMode').textContent = l.harbour ? tr(C.name) : `${tr(C.name)}, ${tr('Event {n}', { n: l.no })}`; $('#bWhat').textContent = tr(l.harbour ? 'Race through the sleeping port at 2:17 in the morning. Pass the shops, the railway underpass and the red crane.' : l.sp === 'drag' ? 'Tap Launch on green, then Shift each time the bar turns green.' : f ? 'Stay close and slide together. Points count more when the gap is small.' : 'Slide through the marked corners for bonus points.');
    $('#bChips').innerHTML = `<li>${ico('road')}${l.sp === 'drag' ? tr(distName(l.dist)) : kmOf(l)}</li><li>${ico(skyIco(l))}${skyOf(l)}</li><li>${coinI}${l.pay}</li>`; $('#bIco').innerHTML = ico(l.harbour ? 'race' : l.sp); $('#bGoals').innerHTML = [finishText(l), goalText(l.g2), goalText(l.g3)].map((g, k) => `<li class="${s[k] ? 'got' : ''}">${ICON.star}<span>${g}</span></li>`).join(''); $('#bBest').textContent = b ? `${tr(l.sp === 'drag' ? 'Your best time' : 'Best')}: ${l.sp === 'drag' || l.harbour ? fmtTime(b) : nf(b)}` : '';
    const e = $('#bFoe'); e.hidden = !f; if (f) e.innerHTML = `<img src="${crewPic(f.id, 1)}" alt=""><div><small>${tr(f.role)}</small><b>${f.name}</b><p>${tr(f.line)}</p></div>`;
  },
  /* Two faces before a duel. */
  vs(l) { const e = $('#ldVs'), f = l.foe; e.hidden = !f; if (f) { const m = Me.get(); e.innerHTML = `<div><img src="${Me.pic(m)}" alt=""><b>${esc(m.name)}</b></div><i>VS</i><div><img src="${crewPic(f.id)}" alt=""><b>${f.name}</b></div>`; } },
  /* ---------- Drag start lights on the screen: 0 to 3 amber, 4 green, 5 red ---------- */
  tree(n) { const e = $('#tree'); e.hidden = false; [...e.children].forEach((q, i) => q.className = i < 3 ? n > i && n < 4 ? 'a' : '' : i === 3 ? n === 4 ? 'g' : '' : n === 5 || (n === 4 && Game.p.foul) ? 'r' : ''); clearTimeout(this._tr); if (n >= 4) this._tr = setTimeout(() => e.hidden = true, 1500); },
  /* ---------- Camera on the road ---------- */
  viewTxt() { const v = Game.camMode; document.body.dataset.cam = v; const s = $('#cam'); if (s) s.setAttribute('aria-label', tr('View: {v}', { v: tr(CAMS[v]) })); $('#pCam').textContent = tr('View: {v}', { v: tr(CAMS[v]) }); $$('#oC button').forEach(b => { const on = +b.dataset.i === v; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); }); },
  /* ---------- Garage views ---------- */
  gvs() { const v = Game.gv || 'auto', V = [['auto', 'orb', 'Around'], ['front', 'vf', 'Front'], ['side', 'car', 'Side'], ['back', 'vb', 'Back view'], ['wheel', 'whl', 'Wheels view'], ['in', 'wheel', 'Inside']]; $('#gView').innerHTML = V.map(([k, i, n]) => `<button data-do="gview" data-q="${k}" class="${k === v ? 'on' : ''}" aria-pressed="${k === v}" aria-label="${tr(n)}">${ico(i)}<b>${tr(n)}</b></button>`).join('') + `<button data-do="gfull" class="fu" aria-label="${tr(this.gf ? 'Show menu' : 'Hide menu')}">${ico(this.gf ? 'dn' : 'full')}</button>`; $('#s-garage').classList.toggle('full', !!this.gf); },
  /* ---------- Driver choice ---------- */
  who() {
    const m = this.d, t = this.su, h = t === 'crew'; $$('#suSeg button').forEach(b => { b.classList.toggle('on', b.dataset.q === t); b.setAttribute('aria-pressed', b.dataset.q === t); }); const c = !m.pic && m.ch && crew(m.ch); $('#suBig').innerHTML = c ? `<img class="cb" src="${crewPic(c.id, 1)}" alt=""><div><small>${tr(c.role)}</small><h3>${tr(c.name)}</h3><p>${tr(c.line)}</p></div>` : `<img class="cq" src="${Me.pic(m)}" alt="">`; $('#suBig').style.setProperty('--c', c ? c.suit.map(q => { const k = new THREE.Color(q), z = {}; k.getHSL(z); return [z.s * (z.l > .12 ? 1 : 0), q]; }).sort((a, b) => b[0] - a[0])[0][1] : '#1748cc');
    $('.suA').hidden = t !== 'photo'; const F = $('#suF'); F.hidden = t === 'photo'; F.dataset.k = t; F.innerHTML = h ? CREW.map(q => `<button data-do="crew" data-q="${q.id}" class="${!m.pic && m.ch === q.id ? 'on' : ''}" aria-label="${q.name}"><img src="${crewPic(q.id)}" alt=""><b>${q.name}</b></button>`).join('') : t === 'helmet' ? HELMS.map(q => `<button data-do="crew" data-q="${q.id}" class="${!m.pic && m.ch === q.id ? 'on' : ''}" aria-label="${tr(q.name)}"><img src="${crewPic(q.id)}" alt=""><b>${tr(q.name)}</b></button>`).join('') : ''; $('#suNo').textContent = m.no;
  },
  /* ---------- Rows on the results screen ---------- */
  slip(l, n, R) {
    if (l.harbour) return [['Near misses', n.near], ['Best time', fmtTime((Save.clubB || {}).harbour0 || R.t)]];
    if (l.mode === 'drag') return [...(n.react ? [['Reaction', n.react >= 9 ? tr('Red light') : n.react.toFixed(3) + ' s']] : []), ...(n.ft ? [['60 feet', n.ft.toFixed(3) + ' s']] : []), ['Trap speed', (n.trapV || 0) + ' km/h'], ['Perfect shifts', n.perfect]];
    const q = n.dscore / l.n, g = q > 2 ? 'S' : q > 1.5 ? 'A' : q > 1 ? 'B' : q > .7 ? 'C' : 'D'; return [['Grade', g], ['Drift points', nf(n.dscore)], ['Best angle', n.angle + '°'], ['Clipping points', `${n.clips}/${(Game.clips || []).length}`], ['Best chain', nf(n.chain)]];
  },
  clubAct(a, b) {
    const i = +b.dataset.i, q = b.dataset.q; switch (a) {
      case 'mseg': this.ms = q; this.r_levels(); $('#s-levels').scrollTop = 0; return 1;
      case 'goClub': this.ms = q; this.show('levels'); $('#s-levels').scrollTop = 0; return 1;
      case 'club': this.cupK = null; this.evt = CLUB[this.ms].ev[i]; if (clubOpen(this.evt)) this.show('brief'); return 1;
      case 'seeCar2': this.show('garage'); this.gi = i; this.gt = 'cars'; this.r_garage(); return 1;
      case 'cam': Game.nextCam(); return 1; case 'camSet': Game.nextCam(i); return 1;
      case 'gview': Game.gv = q; Game.yawLook = 0; if (q === 'in') Cockpit.need(); if (View.tall()) this.gf = q !== 'auto'; this._fr = null; this.gvs(); return 1; case 'gfull': this.gf = !this.gf; if (!this.gf && View.tall()) { Game.gv = 'auto'; Game.yawLook = 0; } this._fr = null; this.gvs(); return 1;
      case 'suseg': this.su = q; this.who(); return 1; case 'crew': delete this.d.pic; this.d.ch = q; if (!Save.me) { this.d.no = crew(q).no; } this.who(); return 1;
    }
  }
});
Object.assign(P_, {
  p_none: 'M5 11h14v2.500H5z', p_scoop: 'M2 19v-3l5-7h9l6 7v3zm5.500-5h2.500v2.500H7.500zm4 0H14v2.500h-2.500z', p_blower: 'M4 20v-8h16v8zM6 14v4h1.500v-4zm3 0v4h1.500v-4zm3 0v4h1.500v-4zm3 0v4h1.500v-4zM5 10V5l3-2h8l3 2v5zm3-3v1.500h2V7zm3 0v1.500h2V7zm3 0v1.500h2V7z', p_fin: 'M2 19L17 5l4 2v12z', p_bar: 'M2 17h20v2H2zM3 9h5v6H3zm6.500 0h5v6h-5zM16 9h5v6h-5z', p_ducktail: 'M2 18l12-3 6-8 2 1-4 11z',
  cam: 'M3 6h11a2 2 0 012 2v2l5-3v10l-5-3v2a2 2 0 01-2 2H3a2 2 0 01-2-2V8a2 2 0 012-2z', orb: 'M12 4a8 8 0 107.700 5.800l2-.6A10 10 0 1117 3.300V1l5 3.500L17 8V5.600A8 8 0 0012 4z', whl: 'M12 1.500a10.500 10.500 0 100 21 10.500 10.500 0 000-21zm0 3a7.500 7.500 0 110 15 7.500 7.500 0 010-15zm0 5a2.500 2.500 0 100 5 2.500 2.500 0 000-5zM11 5.500h2v3h-2zm0 10h2v3h-2zM5.500 11h3v2h-3zm10 0h3v2h-3z', vf: 'M6 7h12l2.500 5v6H18v2h-3v-2H9v2H6v-2H3.500v-6zm1.300 2L6 12h12l-1.300-3zM6 14v2h3v-2zm9 0v2h3v-2z', vb: 'M6 7h12l2.500 5v6H18v2h-3v-2H9v2H6v-2H3.500v-6zM5.500 13.500V15h5v-1.500zm8 0V15h5v-1.500zM4 4h16v1.500H4z', full: 'M3 3h7v2.500H5.500V10H3zm11 0h7v7h-2.500V5.500H14zM3 14h2.500v4.500H10V21H3zm15.500 0H21v7h-7v-2.500h4.500z', dn: 'M4 8l8 8 8-8-2.500-2.500L12 11 6.500 5.500z'
});
