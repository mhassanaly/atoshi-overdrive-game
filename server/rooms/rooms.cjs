/* Rooms for the team race: 6 against 6. Everything lives in the memory of one process.
   connect(send, close) gives back { msg(text), gone() } for one player. Free seats are AI drivers, moved by the phone of the host. */
const { randomBytes, randomInt } = require('node:crypto');
const ABC = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', N = 12, PTS = [15, 12, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1], LEN = 5200;
const BOTS = ['kai', 'juno', 'rook', 'mina', 'blaze', 'vex', 'mako', 'zara', 'orin', 'sable', 'leo', 'dante'];
const num = (v, a, b, d = 0) => { v = +v; return Number.isFinite(v) ? Math.min(b, Math.max(a, v)) : d; };
const word = (s, n) => String(s == null ? '' : s).replace(/[\u0000-\u001f\u007f<>&"'`\u200b-\u200f\u2028-\u202e\u2066-\u2069]/g, '').trim().slice(0, n);
const who = m => { m = m && typeof m === 'object' ? m : {}; return { name: word(m.name, 14) || 'Driver', ch: /^(h[0-7]|[a-z]{3,6})$/.test(m.ch) && (m.ch[0] === 'h' && m.ch.length === 2 || BOTS.includes(m.ch)) ? m.ch : 'kai', car: num(m.car, 0, 11) | 0, no: num(m.no, 0, 99, 7) | 0 }; };
module.exports = function Rooms(o = {}) {
  const R = new Map(), id = randomBytes(4).toString('hex'), T = Object.assign({ keep: 25e3, tick: 100, load: 9e3, after: 20e3, limit: 300e3, max: 400, now: Date.now }, o);
  const people = r => r.seats.filter(s => s && s.key), on = r => people(r).filter(s => s.tx);
  const all = (r, m, not) => { const t = JSON.stringify(m); for (const s of on(r)) if (s !== not) s.tx(t); };
  const view = r => ({ t: 'room', code: r.code, state: r.state, host: r.host, w: r.w, v: r.v, names: r.names, seats: r.seats.map((s, i) => s && { i, team: i < 6 ? 0 : 1, name: s.name, ch: s.ch, car: s.car, no: s.no, ready: !!s.ready, bot: !s.key || !s.tx, away: !!s.key && !s.tx, cap: r.cap[i < 6 ? 0 : 1] === i }), cap: r.cap });
  const show = r => { heads(r); all(r, view(r)); };
  const free = (r, t) => { for (let i = t * 6; i < t * 6 + 6; i++) if (!r.seats[i]) return i; return -1; };
  /* The host is the player who came first. The captain of a team names it. */
  const heads = r => { const L = on(r).sort((a, b) => a.n - b.n); if (!L.some(s => r.seats.indexOf(s) === r.host)) r.host = L.length ? r.seats.indexOf(L[0]) : -1; r.cap = [0, 1].map(t => { const q = people(r).filter(s => (r.seats.indexOf(s) < 6 ? 0 : 1) === t).sort((a, b) => a.n - b.n)[0]; return q ? r.seats.indexOf(q) : -1; }); };
  const drop = r => { clearInterval(r.iv); clearTimeout(r.to); R.delete(r.code); };
  const toLobby = r => { clearInterval(r.iv); r.iv = null; clearTimeout(r.to); r.state = 'lobby'; r.seats = r.seats.map(s => { if (!s || !s.key || !s.tx) return null; s.ready = false; return s; }); if (!on(r).length) return drop(r); show(r); };
  const start = r => {
    /* Free seats become AI drivers with faces nobody uses yet. */
    const used = new Set(people(r).map(s => s.ch)), left = BOTS.filter(b => !used.has(b)).sort(() => Math.random() - .5); for (let i = 0; i < N; i++) if (!r.seats[i]) { const c = left.pop() || BOTS[i]; r.seats[i] = { name: c[0].toUpperCase() + c.slice(1), ch: c, car: randomInt(4), no: randomInt(2, 99) }; }
    r.state = 'race'; r.st = {}; r.fin = {}; r.fastest = 0; r.seed = randomInt(1, 1e6); r.go = T.now() + T.load; const g = [...Array(N).keys()].sort(() => Math.random() - .5); r.grid = g; heads(r); all(r, { ...view(r), t: 'go', at: r.go, now: T.now(), seed: r.seed, grid: g, len: LEN });
    r.iv = setInterval(() => { const l = []; for (const i in r.st) if (r.st[i].f) { l.push([+i, ...r.st[i].a]); r.st[i].f = 0; } if (l.length) all(r, { t: 's', l }); if (T.now() > r.go + T.limit) end(r); }, T.tick);
  };
  const end = r => {
    if (r.state !== 'race') return; clearInterval(r.iv); r.iv = null; clearTimeout(r.to); r.state = 'end'; const L = [...Array(N).keys()].sort((a, b) => { const x = r.fin[a], y = r.fin[b]; return x && y ? x - y : x ? -1 : y ? 1 : ((r.st[b] || { a: [0] }).a[0] - (r.st[a] || { a: [0] }).a[0]); }), pts = [0, 0], order = L.map((i, k) => { pts[i < 6 ? 0 : 1] += PTS[k]; return [i, r.fin[i] ? r.fin[i] / 1000 : 0, PTS[k]]; });
    all(r, { t: 'end', order, pts, names: r.names }); r.to = setTimeout(() => toLobby(r), o.back === undefined ? 1500 : o.back);
  };
  const done = (r, i) => { if (r.state !== 'race' || r.fin[i] || T.now() < r.go + 5000) return; r.fin[i] = T.now() - r.go; all(r, { t: 'fin', i, time: r.fin[i] / 1000 }); if (Object.keys(r.fin).length === N) return end(r); if (!r.fastest) { r.fastest = 1; r.to = setTimeout(() => end(r), T.after); } };
  return {
    id, size: () => R.size,
    connect(send, close) {
      let r = null, me = null, bucket = 60, last = T.now(); const err = m => send(JSON.stringify({ t: 'err', m })), mine = () => r.seats.indexOf(me);
      const sit = (q, i) => { me.n = q.n = (q.n || 0) + 1; q.seats[i] = me; r = q; send(JSON.stringify({ t: 'you', i, key: me.key, sid: id, now: T.now() })); show(q); };
      const leave = () => { if (!r || !me) return; const q = r, i = mine(); if (i >= 0) { if (q.state === 'lobby') q.seats[i] = null; else { me.key = null; me.tx = null; } } r = null; me = null; if (!on(q).length) drop(q); else show(q); };
      return {
        gone() { if (!r || !me) return; const q = r, s = me; s.tx = null; r = me = null; if (!on(q).length) { q.kill = setTimeout(() => { if (!on(q).length) drop(q); }, T.keep); return; } show(q); setTimeout(() => { if (!s.tx && q.state === 'lobby') { const i = q.seats.indexOf(s); if (i >= 0) { q.seats[i] = null; show(q); } } }, T.keep); },
        msg(x) {
          const n = T.now(); bucket = Math.min(60, bucket + (n - last) * .04); last = n; if (--bucket < 0) return; let m; try { m = JSON.parse(x); } catch (e) { return; } if (!m || typeof m !== 'object') return;
          if (m.t === 'ping') return send(JSON.stringify({ t: 'pong', c: num(m.c, 0, 1e15), now: n }));
          if (m.t === 'new') { if (r) leave(); if (R.size >= T.max) return err('full'); let c; do c = Array.from({ length: 5 }, () => ABC[randomInt(ABC.length)]).join(''); while (R.has(c)); const q = { code: c, state: 'lobby', seats: Array(N).fill(null), host: 0, cap: [0, -1], names: [word(m.team, 16) || 'Blue', 'Orange'], w: num(m.w, 0, 3) | 0, v: num(m.v, 0, 2) | 0 }; R.set(c, q); me = { ...who(m.me), key: randomBytes(9).toString('hex'), tx: send, close }; return sit(q, 0); }
          if (m.t === 'join') { if (r) leave(); const q = R.get(String(m.code || '').toUpperCase()); if (!q) return err('none'); if (q.state !== 'lobby') return err('racing'); clearTimeout(q.kill); const c = [0, 1].map(t => q.seats.slice(t * 6, t * 6 + 6).filter(Boolean).length), i = free(q, c[1] < c[0] ? 1 : 0); if (i < 0) return err('room'); me = { ...who(m.me), key: randomBytes(9).toString('hex'), tx: send, close }; if (i === 6 && c[1] === 0 && word(m.team, 16)) q.names[1] = word(m.team, 16); return sit(q, i); }
          if (m.t === 'back') { const q = R.get(String(m.code || '').toUpperCase()), s = q && q.seats.find(s => s && s.key && s.key === m.key); if (!s) return err('none'); clearTimeout(q.kill); if (s.tx && s.tx !== send && s.close) s.close(); me = s; s.tx = send; s.close = close; r = q; send(JSON.stringify({ t: 'you', i: mine(), key: s.key, sid: id, now: n })); return show(q); }
          if (!r || !me) return; const i = mine(), host = r.host === i; if (i < 0) return;
          switch (m.t) {
            case 'leave': return leave();
            case 'p': { if (r.state !== 'race' || !Array.isArray(m.a) || m.a.length < 6) return; const put = (k, a) => { const z = [num(a[0], 0, 1e5), num(a[1], -12, 12), num(a[2], -2, 40), num(a[3], 0, 160), num(a[4], -4, 4), num(a[5], 0, 255) | 0].map(v => Math.round(v * 100) / 100); r.st[k] = { a: z, f: 1 }; }; put(i, m.a); if (host && Array.isArray(m.b)) for (const b of m.b.slice(0, N)) { const k = Array.isArray(b) ? b[0] | 0 : -1, s = r.seats[k]; if (s && (!s.key || !s.tx)) put(k, b.slice(1)); } return; }
            case 'hit': { const k = num(m.to, 0, 11) | 0, s = r.seats[k]; if (r.state !== 'race' || k === i || !s || (k < 6) === (i < 6)) return; const z = s.key && s.tx ? s : r.seats[r.host]; if (z && z.tx) z.tx(JSON.stringify({ t: 'hit', to: k, from: i, k: m.k === 'slam' ? 'slam' : 'down', d: num(m.d, -1, 1) })); return; }
            case 'fin': done(r, i); return; case 'bf': if (host) { const k = num(m.i, 0, 11) | 0, s = r.seats[k]; if (s && (!s.key || !s.tx)) done(r, k); } return;
            case 'say': all(r, { t: 'say', i, k: num(m.k, 0, 5) | 0 }); return;
          }
          if (r.state !== 'lobby') return;
          if (m.t === 'me') { Object.assign(me, who(m.me)); show(r); } else if (m.t === 'ready') { me.ready = !!m.v; show(r); }
          else if (m.t === 'team') { const k = free(r, i < 6 ? 1 : 0); if (k < 0) return err('team'); r.seats[i] = null; r.seats[k] = me; if (host) r.host = k; send(JSON.stringify({ t: 'you', i: k, key: me.key, sid: id, now: n })); show(r); }
          else if (m.t === 'name') { const t = i < 6 ? 0 : 1; heads(r); if (r.cap[t] === i && word(m.s, 16)) { r.names[t] = word(m.s, 16); show(r); } }
          else if (host && m.t === 'map') { r.w = num(m.w, 0, 3) | 0; r.v = num(m.v, 0, 2) | 0; show(r); }
          else if (host && m.t === 'start') { if (on(r).some(s => s !== me && !s.ready)) return err('wait'); r.seats = r.seats.map(s => s && s.tx ? s : null); start(r); }
          else if (host && m.t === 'kick') { const s = r.seats[num(m.i, 0, 11) | 0]; if (s && s !== me && s.tx) { s.tx(JSON.stringify({ t: 'err', m: 'kick' })); r.seats[r.seats.indexOf(s)] = null; show(r); } }
        }
      };
    }
  };
};
module.exports.PTS = PTS; module.exports.LEN = LEN;
