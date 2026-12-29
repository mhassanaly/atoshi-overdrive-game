/* The shop: coin packs and look packs for real payment, and free coins for watching an ad.
   The game never takes money. Without the app every purchase is a test: nothing is paid and the player gets the item to try it.
   In the app: hello {iap:true} opens real payment. The game sends purchase_result {item, cents, currency, name}. The app and the
   ATOSHI server take the payment and answer {type:'purchase_result', done:true} only after the server has seen it paid.
   Every price and pack size here is a sample. The real ones are private. hello {packs:{c1:{cents:100}}} changes them. ATOS and Force are never sold here. */
'use strict';
const PACKS = [
  { id: 'c1', kind: 'coins', name: 'Pocket of coins', coins: 1000, cents: 100, img: 'img/shop_c1.webp' },
  { id: 'c2', kind: 'coins', name: 'Stack of coins', coins: 1000, cents: 100, img: 'img/shop_c2.webp' },
  { id: 'c3', kind: 'coins', name: 'Chest of coins', coins: 1000, cents: 100, img: 'img/shop_c3.webp' },
  { id: 'start', word: 'START', kind: 'look', name: 'Starter', line: 'A good first day', coins: 1000, cents: 100, looks: [['rim', 'silver'], ['flame', 'ember']], bg: '#ff8a1f' },
  { id: 'street', word: 'STREET', kind: 'look', name: 'Street', line: 'Camo, bronze and orange light', cents: 100, looks: [['wrap', 'camo'], ['rim', 'bronze'], ['neon', 'orange']], bg: '#c98442' },
  { id: 'night', word: 'NIGHT', kind: 'look', name: 'Night show', line: 'Paint that changes colour as you turn', cents: 100, looks: [['finish', 'cham'], ['neon', 'blue'], ['smoke', 'purple']], bg: '#7a2fe0' },
  { id: 'gold', word: 'GOLD', kind: 'look', name: 'Gold touch', line: 'Gold brakes, windows and cabin', cents: 100, looks: [['cal', 'gold'], ['tint', 'gold'], ['cabin', 'gold']], bg: '#e0a21a' }
];
const AD_COINS = 100, AD_DAY = 3;
const Shop = {
  pic: {},
  real: () => App.connected && App.iap, soon: () => App.connected && !App.iap,
  price: p => { const c = (App.packs && App.packs[p.id] && App.packs[p.id].cents) || p.cents; return (c % 100 ? (c / 100).toFixed(2) : c / 100) + ' USDT'; },
  has: p => !!p.looks && p.looks.every(([k, id]) => (Save.got || {})[k + id]),
  today: p => (Save.buys || []).some(b => b.id === p.id && b.d === dayKey() && b.t),
  ads() { const a = Save.adc; return a && a.d === dayKey() ? a.n : 0; },
  /* The player's own car, wearing the pack. */
  async draw(p, w = 900, h = 506) {
    const i = Save.car, key = p.id + i + carPaint(i) + JSON.stringify(Look.of(i)); if (this.pic[p.id] && this.pic[p.id].key === key) return this.pic[p.id].src; await Models.need(CARS[i].id);
    const s = Save.sty[i], g = Save.got; Save.sty[i] = { ...s }; Save.got = { ...g }; for (const [k, id] of p.looks) { Save.sty[i][k] = id; Save.got[k + id] = 1; }
    let src; try { src = this.trim(Game.snap(i, w, h)).toDataURL('image/webp', .9); } finally { Save.sty[i] = s; Save.got = g; } this.pic[p.id] = { key, src }; return src;
  },
  /* Cuts the empty border away, so the car fills its card. */
  trim(c) { const w = c.width, h = c.height, d = c.getContext('2d').getImageData(0, 0, w, h).data; let a = w, b = h, x1 = 0, y1 = 0; for (let y = 0; y < h; y += 2) for (let x = 0; x < w; x += 2) if (d[(y * w + x) * 4 + 3] > 24) { if (x < a) a = x; if (x > x1) x1 = x; if (y < b) b = y; if (y > y1) y1 = y; } if (x1 <= a) return c; const o = document.createElement('canvas'); o.width = x1 - a + 4; o.height = y1 - b + 4; o.getContext('2d').drawImage(c, a - 1, b - 1, o.width, o.height, 0, 0, o.width, o.height); return o; },
  give(p, test) { if (p.coins) Save.coins += p.coins; for (const [k, id] of p.looks || []) Look.give(k, id); (Save.buys || (Save.buys = [])).unshift({ id: p.id, d: dayKey(), t: test ? 1 : 0 }); Save.buys.length = Math.min(Save.buys.length, 30); save(); }
};
Object.assign(UI, {
  r_shop() {
    const st = p => Shop.has(p) ? 'Owned' : Shop.soon() ? 'Coming soon' : !Shop.real() && Shop.today(p) ? 'Tested today' : '', price = p => { const t = st(p); return `<span class="spP ${t ? 'dim' : ''}">${t ? tr(t) : Shop.price(p)}</span>`; };
    const looks = PACKS.filter(p => p.looks), pic = p => `<img data-pk="${p.id}" alt="" ${Shop.pic[p.id] ? `src="${Shop.pic[p.id].src}" class="in"` : ''}>`;
    /* The big offer on top changes by itself. */
    $('#spHero').innerHTML = looks.map((p, i) => `<button data-do="spSee" data-q="${p.id}" class="spHr${i === (this.spI || 0) ? ' on' : ''}" style="--c:${p.bg}"><i class="gw">${esc(p.word)}</i><i class="fl"></i>${pic(p)}<span class="ht"><em>${tr(i ? 'Look pack' : 'Best start')}</em><b>${tr(p.name)}</b><small>${tr(p.line)}</small>${price(p)}</span></button>`).join('') + `<div class="spDt">${looks.map((p, i) => `<i data-n="${i}"></i>`).join('')}</div>`; this.spGo(this.spI || 0);
    $('#spNote').textContent = Shop.real() ? '' : tr(Shop.soon() ? 'Payment is not open yet. You can look at everything.' : 'Test shop: nothing is paid, prices are examples.');
    $('#spC').innerHTML = PACKS.filter(p => p.kind === 'coins').map((p, i) => `<button data-do="spSee" data-q="${p.id}" class="spC c${i}">${p.tag ? `<i class="spT">${p.tag}</i>` : ''}<i class="ry"></i><img src="${p.img}" alt=""><b>${nf(p.coins)}</b><small>${tr('Game coins')}</small>${price(p)}</button>`).join('');
    $('#spL').innerHTML = looks.map(p => `<button data-do="spSee" data-q="${p.id}" class="spL" style="--c:${p.bg}"><i class="gw">${esc(p.word)}</i><i class="fl"></i>${pic(p)}<div><b>${tr(p.name)}</b><small>${p.coins ? `${coinI}${nf(p.coins)} + ` : ''}${tr('{n} looks', { n: p.looks.length })}</small></div>${price(p)}</button>`).join('');
    const n = AD_DAY - Shop.ads(), a = $('#spAd'); a.disabled = n < 1; $('#spAdT').innerHTML = `<b>${tr('Free coins')}</b><small>${n > 0 ? tr('Watch an ad. {n} left today', { n }) : tr('Come back tomorrow')}</small>`; $('#spAdN').innerHTML = '+' + AD_COINS;
    const H = Save.buys || []; $('#spH').hidden = !H.length; $('#spHl').innerHTML = H.slice(0, 6).map(b => { const p = PACKS.find(q => q.id === b.id); return p ? `<li><b>${tr(p.name)}</b><span>${b.d}</span><em>${tr(b.t ? 'Test, nothing paid' : 'Paid')}</em></li>` : ''; }).join('');
    clearInterval(this._sp); this._sp = setInterval(() => { if (this.screen !== 'shop') return clearInterval(this._sp); if ($('#card').hidden && !document.hidden && looks.every(p => Shop.pic[p.id])) this.spGo((this.spI || 0) + 1); }, 4800);
    (async () => { for (const p of looks) { if (this.screen !== 'shop') return; try { const src = await Shop.draw(p); $$(`#s-shop [data-pk="${p.id}"]`).forEach(e => { if (e.src !== src) e.src = src; e.className = 'in'; }); } catch (x) { } await new Promise(r => setTimeout(r, 30)); } })();
  },
  spGo(i) { const e = $$('#spHero .spHr'); if (!e.length) return; this.spI = i = (i + e.length) % e.length; e.forEach((b, k) => { b.classList.toggle('on', k === i); b.tabIndex = k === i ? 0 : -1; }); $$('#spHero .spDt i').forEach((d, k) => d.classList.toggle('on', k === i)); },
  spCard(p) {
    const c = $('#card'), own = Shop.has(p), done = !Shop.real() && Shop.today(p), no = own || done || Shop.soon(); c.hidden = false;
    c.innerHTML = `<div class="cdx spx" style="--c:${p.bg || '#ff8a1f'}"><div class="spI"><img src="${p.img || (Shop.pic[p.id] || {}).src || ''}" alt=""></div><div class="spD"><h3>${tr(p.name)}</h3><ul>${p.coins ? `<li>${coinI}<b>${nf(p.coins)}</b><span>${tr('Game coins')}</span></li>` : ''}${(p.looks || []).map(([k, id]) => `<li>${this.sw(k, id, Look.item(k, id)[3])}<b>${tr(Look.item(k, id)[1])}</b><span>${tr(STYLE_NAME[k])}</span></li>`).join('')}</ul><p class="dim">${tr(p.looks ? 'The looks fit every car you own. They do not make a car faster.' : 'Game coins are for cars, upgrades and looks. They are not ATOS and cannot be paid out.')}</p><div class="spB"><button class="blue slim" data-do="spX">${tr('Back')}</button><button class="gold slim" data-do="spBuy" data-q="${p.id}" ${no ? 'disabled' : ''}>${own ? tr('Owned') : Shop.soon() ? tr('Coming soon') : done ? tr('Tested today') : tr(Shop.real() ? 'Pay {p}' : 'Test: {p}', { p: Shop.price(p) })}</button></div>${Shop.real() ? '' : `<small class="spS">${tr('No money is taken.')}</small>`}</div></div>`;
  },
  async spBuy(p) {
    if (Shop.has(p) || Shop.soon() || this._pay || (!Shop.real() && Shop.today(p))) return; const real = Shop.real(), c = (App.packs && App.packs[p.id] && App.packs[p.id].cents) || p.cents; this._pay = 1; const b = $('#card .gold'); if (b) { b.disabled = true; b.textContent = tr('One moment'); }
    const r = real ? await App.ask('purchase_result', { item: p.id, cents: c, currency: 'USDT', name: p.name }, d => d({})) : await new Promise(d => setTimeout(() => d({ done: true }), 700)); this._pay = 0;
    if (!r.done) { $('#card').hidden = true; return this.toast(tr('Not paid. Nothing was changed.')); }
    Shop.give(p, !real); Sound.play('win'); buzz([30, 40, 60]); if (p.looks && Game.showCar) Game.showCar(Save.car); this.purse(); if (this.screen === 'shop') this.r_shop();
    $('#card').innerHTML = `<div class="cdx spx ok" style="--c:${p.bg || '#ff8a1f'}"><div class="spI"><img src="${p.img || Shop.pic[p.id].src}" alt=""></div><div class="spD"><h3>${tr('It is yours')}</h3><p>${p.coins ? `${coinI}<b>+${nf(p.coins)}</b> ` : ''}${p.looks ? tr('The new looks are in your garage.') : ''}</p>${real ? '' : `<p class="dim">${tr('This was a test. Nothing was paid.')}</p>`}<div class="spB"><button class="blue slim" data-do="spX">${tr('Shop')}</button><button class="gold slim" ${p.looks ? `data-do="spTry" data-q="${p.id}">${tr('Try it on')}` : `data-do="spGar">${tr('Garage')}`}</button></div></div></div>`;
  },
  async spWatch() { if (Shop.ads() >= AD_DAY || this._ad) return; this._ad = 1; const r = await App.ask('ad_result', { slot: 'shop_coins' }, d => this.houseAd(d)); this._ad = 0; if (!r.done) return; Save.adc = { d: dayKey(), n: Shop.ads() + 1 }; Save.coins += AD_COINS; save(); Sound.play('win'); this.toast(tr('+{n} coins', { n: AD_COINS })); this.purse(); if (this.screen === 'shop') this.r_shop(); }
});
{
  const act = UI.act, purse = UI.purse, gar = UI.r_garage, rec = App.receive;
  UI.act = function (a, b) {
    const p = PACKS.find(q => q.id === b.dataset.q); switch (a) {
      case 'spSee': return this.spCard(p); case 'spBuy': return this.spBuy(p); case 'spX': $('#card').hidden = true; return; case 'spAd': return this.spWatch(); case 'spGo': this.unpv(); return this.show('shop');
      case 'spGar': $('#card').hidden = true; return this.show('garage'); case 'spTry': $('#card').hidden = true; for (const [k, id] of p.looks) Look.of(Save.car)[k] = id; save(); Game.showCar(Save.car); this.show('garage'); this.gt = 'style'; this.sk = p.looks[0][0]; this.gi = Save.car; return this.r_garage();
    } return act.call(this, a, b);
  };
  UI.purse = function () { purse.call(this); $$('[data-coins]').forEach(e => { e.innerHTML += '<i class="plus" aria-hidden="true"></i>'; e.dataset.go = 'shop'; e.setAttribute('role', 'button'); e.setAttribute('aria-label', tr('Shop')); }); };
  /* Not enough coins: the button leads to the shop. */
  UI.r_garage = function () { gar.call(this); const b = $('#gUse'); if (b.disabled && b.textContent === tr('Not enough coins yet')) { b.disabled = false; b.dataset.do = 'spGo'; b.textContent = tr('Get coins'); } };
  App.receive = function (m) { let q = m; if (typeof q === 'string') try { q = JSON.parse(q); } catch (e) { return; } if (q && q.type === 'hello') { App.iap = !!q.iap; App.packs = q.packs || null; } rec.call(App, q); };
}
Object.assign(ZH, {
  'Shop': '商店', 'Look pack': '外觀包', 'Best start': '最佳起步', '{n} looks': '{n} 款外觀', 'Coins': '金幣', 'Looks': '外觀', 'Test shop: nothing is paid, prices are examples.': '測試商店：不會收費，價格僅為示例。', 'Driver seat': '駕駛座', 'Test shop': '測試商店', 'Opening soon': '即將開放', 'Coming soon': '即將推出', 'Payment is not open yet. You can look at everything.': '付款尚未開放，你可以先瀏覽所有商品。', 'Nothing is paid here. Prices are examples. Each pack can be tested once a day.': '這裡不會收費，價格僅為示例。每個禮包每天可測試一次。',
  'Coin packs': '金幣包', 'Look packs': '外觀包', 'Your purchases': '購買紀錄', 'Pocket of coins': '一袋金幣', 'Stack of coins': '一疊金幣', 'Chest of coins': '一箱金幣', 'Starter': '新手禮包', 'A good first day': '美好的第一天', 'Street': '街頭禮包', 'Camo, bronze and orange light': '迷彩、古銅與橙色燈光', 'Night show': '夜秀禮包', 'Paint that changes colour as you turn': '隨角度變色的車漆', 'Gold touch': '黃金禮包', 'Gold brakes, windows and cabin': '金色煞車、車窗與內裝',
  'Tested today': '今日已測試', 'Free coins': '免費金幣', 'Watch an ad. {n} left today': '觀看廣告，今日剩餘 {n} 次', 'Come back tomorrow': '明天再來', 'Test, nothing paid': '測試，未付款', 'Paid': '已付款', 'Game coins': '遊戲金幣', 'The looks fit every car you own. They do not make a car faster.': '外觀適用於你擁有的每輛車，不會讓車變快。', 'Game coins are for cars, upgrades and looks. They are not ATOS and cannot be paid out.': '遊戲金幣用於車輛、升級與外觀，不是 ATOS，也不能提領。',
  'Pay {p}': '支付 {p}', 'Test: {p}': '測試：{p}', 'No money is taken.': '不會扣款。', 'One moment': '請稍候', 'Not paid. Nothing was changed.': '未付款，沒有任何變更。', 'It is yours': '已獲得', 'The new looks are in your garage.': '新外觀已放入車庫。', 'This was a test. Nothing was paid.': '這是測試，沒有付款。', 'Try it on': '立即試用', '+{n} coins': '+{n} 金幣', 'Get coins': '取得金幣', 'Watch': '觀看'
});
goUI();
