/* The ad system. One campaign = one brand. Every campaign is drawn in three formats:
   billboard (16:9), gate banner (8:1) and trackside LED board (16:1).
   Seconds on screen are counted while the player drives. */
'use strict';
const Ads = (() => {
  const HOUSE = [
    { id: 'atoshi', name: 'ATOSHI', text: 'Mining made simple', a: '#1748CC', b: '#081A52', c: '#FF9A3D', house: true },
    { id: 'nevergiveup', name: 'ATOSHI', text: 'Never give up', a: '#FF9A3D', b: '#F2600C', c: '#ffffff', house: true },
    { id: 'gaming', name: 'ATOSHI Gaming', text: 'Play more', a: '#0b1030', b: '#3a1a8a', c: '#FFD27A', house: true },
    { id: 'life', name: 'ATOSHI Life', text: 'Explore together', a: '#ffffff', b: '#dfeaff', c: '#1748CC', house: true },
    { id: 'open', name: 'Your brand here', text: 'This space is open', a: '#101423', b: '#101423', c: '#FF9A3D', house: true, open: true }
  ];
  const images = {}; let tex = {}, session = {};
  const F = '"Goldman","Arial Black",Arial,sans-serif';
  const list = () => { const own = Save.ads.filter(a => a.on !== false); return own.length ? own.concat(HOUSE.slice(0, own.length > 1 ? 2 : 3)) : HOUSE; };
  const dark = h => { const n = parseInt(h.slice(1), 16); return (n >> 16) * .3 + (n >> 8 & 255) * .59 + (n & 255) * .11 < 140; };
  function fit(g, t, max, size, weight) { do { g.font = `${weight} ${size}px ${F}`; size -= 2; } while (g.measureText(t).width > max && size > 10); }
  function cover(g, img, x, y, w, h) { const r = Math.max(w / img.width, h / img.height), iw = w / r, ih = h / r; g.drawImage(img, (img.width - iw) / 2, (img.height - ih) / 2, iw, ih, x, y, w, h); }
  function bg(g, ad, w, h) { const gr = g.createLinearGradient(0, 0, w, h); gr.addColorStop(0, ad.a); gr.addColorStop(1, ad.b); g.fillStyle = gr; g.fillRect(0, 0, w, h); }
  function drawBoard(g, w, h, ad) {
    bg(g, ad, w, h); const img = images[ad.id], ink = dark(ad.a) ? '#fff' : '#081A52';
    if (img) {
      cover(g, img, 0, 0, w, h);
      if (ad.text) { g.fillStyle = 'rgba(5,10,30,.72)'; g.fillRect(0, h * .74, w, h * .26); g.fillStyle = '#fff'; g.textAlign = 'left'; g.textBaseline = 'middle'; fit(g, ad.text, w * .9, h * .15, 700); g.fillText(ad.text, w * .05, h * .875); }
    } else if (ad.open) {
      g.strokeStyle = ad.c; g.lineWidth = 6; g.setLineDash([26, 16]); g.strokeRect(20, 20, w - 40, h - 40); g.setLineDash([]);
      g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; fit(g, 'Your brand', w * .8, h * .3, 700); g.fillText('Your brand', w / 2, h * .38); g.fillStyle = ad.c; g.fillText('here', w / 2, h * .68);
    } else {
      g.fillStyle = ad.c; g.globalAlpha = .16; g.beginPath(); g.moveTo(w * .62, 0); g.lineTo(w, 0); g.lineTo(w, h); g.lineTo(w * .42, h); g.fill(); g.globalAlpha = 1;
      if (ad.house) drawLogo(g, w * .06, h * .25, h * .5);
      const x = ad.house ? w * .4 : w * .07, m = w * .95 - x;
      g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillStyle = ink; fit(g, ad.name, m, h * .27, 700); g.fillText(ad.name, x, h * .42);
      g.fillStyle = ad.c; fit(g, ad.text || '', m, h * .13, 700); g.fillText(ad.text || '', x, h * .65);
    }
  }
  function drawStrip(g, w, h, ad, reps) {
    bg(g, ad, w, h); const ink = dark(ad.a) ? '#fff' : '#081A52', cw = w / reps;
    for (let i = 0; i < reps; i++) {
      let x = i * cw + cw * .06; const s = h * .74;
      if (ad.house && !ad.open) { drawLogo(g, x, h * .13, s); x += s * 1.25; }
      else if (images[ad.id]) { g.save(); g.beginPath(); g.rect(x, h * .1, s * 1.5, h * .8); g.clip(); cover(g, images[ad.id], x, h * .1, s * 1.5, h * .8); g.restore(); x += s * 1.75; }
      g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillStyle = ink; fit(g, ad.name, (i + 1) * cw - x - cw * .04, h * .62, 700); g.fillText(ad.name, x, h * .54);
    }
  }
  const make = (ad, kind) => {
    const k = ad.id + kind; if (tex[k]) return tex[k];
    const t = kind === 'board' ? canvasTex(768, 432, (g, w, h) => drawBoard(g, w, h, ad)) : kind === 'gate' ? canvasTex(1024, 128, (g, w, h) => drawStrip(g, w, h, ad, 2)) : canvasTex(1024, 64, (g, w, h) => drawStrip(g, w, h, ad, 3), { repeat: true, aniso: 8 });
    return tex[k] = t;
  };
  function loadImages() {
    return Promise.all(Save.ads.filter(a => a.img && !images[a.id]).map(a => new Promise(r => { const i = new Image(); i.onload = () => { images[a.id] = i; r(); }; i.onerror = r; i.src = a.img; })));
  }
  const reset = () => { for (const k in tex) tex[k].dispose(); tex = {}; };
  return {
    list, make, loadImages, reset, HOUSE,
    pick: i => { const l = list(); return l[Math.abs(i | 0) % l.length]; },
    preview(c, ad, kind) { const g = c.getContext('2d'); kind === 'board' ? drawBoard(g, c.width, c.height, ad) : drawStrip(g, c.width, c.height, ad, kind === 'gate' ? 2 : 3); },
    begin() { session = {}; },
    see(ad, dt) { session[ad.id] = (session[ad.id] || 0) + dt; },
    end() { for (const k in session) Save.exposure[k] = (Save.exposure[k] || 0) + session[k]; const s = session; session = {}; return s; },
    drop(id) { delete images[id]; }
  };
})();
