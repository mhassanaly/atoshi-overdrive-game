/* Atoshi Overdrive: community leaderboard. One private file holds the scores.
   GET  /api/board?me=<public id>   the boards, and the place of one player
   POST /api/board {do:'start'}     a signed ticket when a race begins
   POST /api/board {do:'score'}     the result of that race. The server checks it and works out the points itself
   POST /api/board {do:'leave'}     removes a player */
/* On Vercel the file is kept in Vercel Blob. server.mjs and test.mjs bring their own storage. */
let get, put; try { ({ get, put } = await import('@vercel/blob')); } catch (e) { }
import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';

const START = Date.UTC(2026, 11, 21), WEEK = 7 * 864e5, MAX = 3000, FILE = 'board.json', KEY = 'key.txt';
const CREW = ['kai', 'juno', 'rook', 'mina', 'blaze', 'vex', 'mako', 'zara', 'orin', 'sable', 'leo', 'dante', 'h0', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'h7'];
const CARS = ['nova', 'spartan', 'comet', 'zenith', 'bandit', 'scout', 'monsoon', 'vortex', 'ronin', 'dart', 'titan', 'aero'];
/* Boards: short name, and 1 if a bigger number is better. */
const BOARDS = { pts: 1, dr: 1, dg: -1, to: 1 };
const wkNo = (t = Date.now()) => Math.max(0, Math.floor((t - START) / WEEK)), sha = s => createHash('sha256').update(s).digest('hex');
const num = (v, a, b) => { v = Number(v); return Number.isFinite(v) ? Math.min(b, Math.max(a, v)) : a; };

let store = { get, put }; export const _use = s => { store = s; mem = null; key = null; };
let mem = null, key = null;
async function secret() {
  if (key) return key; const read = async () => { const r = await store.get(KEY, { access: 'private', useCache: false }); return r && r.stream ? await new Response(r.stream).text() : null; };
  key = await read(); if (!key) { const k = randomBytes(32).toString('hex'); try { await store.put(KEY, k, { access: 'private', contentType: 'text/plain' }); key = k; } catch (e) { key = await read(); if (!key) throw e; } } return key;
}
/* A copy is kept for 8 seconds, so many visitors do not read the file again and again. */
async function load(fresh) {
  if (!fresh && mem && Date.now() - mem.at < 8000) return mem; const r = await store.get(FILE, { access: 'private', useCache: false });
  mem = r && r.stream ? { d: JSON.parse(await new Response(r.stream).text()), tag: r.blob.etag, at: Date.now() } : { d: { wk: wkNo(), p: {}, hall: [] }, tag: null, at: Date.now() }; return mem;
}
/* A new week: the best three go to the hall of fame and everybody starts at zero. */
export function roll(d, wk = wkNo()) {
  if (d.wk >= wk) return d; const t = rank(d, 'pts').slice(0, 3); if (t.length) d.hall = [{ wk: d.wk, top: t.map(([, q]) => ({ n: q.n, c: q.c, v: q.pts })) }, ...d.hall].slice(0, 12); d.wk = wk; d.p = {}; return d;
}
const rank = (d, k) => Object.entries(d.p).filter(([, q]) => q[k]).sort((a, b) => (b[1][k] - a[1][k]) * BOARDS[k] || a[1].t - b[1].t);
export function view(d, me) {
  const b = {}, mine = {}; for (const k in BOARDS) { const r = rank(d, k), i = r.findIndex(([id]) => id === me); b[k] = r.slice(0, 10).map(([id, q]) => ({ n: q.n, c: q.c, car: q.car, no: q.no, lv: q.lv, dv: q.dv, st: q.st, w: q.w, r: q.r, dr: q.dr, dg: q.dg, to: q.to, pts: q.pts, me: id === me })); mine[k] = i < 0 ? null : { at: i + 1, v: r[i][1][k], up: i ? r[i - 1][1][k] : null }; }
  return { week: d.wk % 8 + 1, season: Math.floor(d.wk / 8) + 1, ends: START + (d.wk + 1) * WEEK, players: Object.keys(d.p).length, boards: b, me: mine, hall: d.hall };
}
const cleanName = s => String(s || '').normalize('NFKC').replace(/[^\p{L}\p{N} _.\-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 14) || 'Driver';
const sign = (k, t, id) => createHmac('sha256', k).update(t + '|' + id).digest('hex').slice(0, 40);

/* Is this race possible? Returns a reason when it is not. */
export function judge(m, started, now = Date.now()) {
  const t = Number(m.time), dist = Number(m.dist), L = m.track, sp = m.sp; if (!(t >= 4 && t < 3600) || !(dist > 100)) return 'numbers';
  if (now - started < t * 950) return 'too fast for the clock'; if (now - started > 3 * 36e5) return 'too old'; if (!Array.isArray(L) || L.length > 760 || Math.abs(L.length - t / 5) > 3) return 'track';
  for (let i = 0; i < L.length; i++) if (!Number.isFinite(L[i]) || L[i] - (i ? L[i - 1] : 0) > 680 || L[i] < (i ? L[i - 1] : 0) - 60) return 'track'; const last = L.length ? L[L.length - 1] : 0; if (dist < last - 60 || dist - last > 760 || dist / t > 138) return 'speed';
  if (sp === 'drag' && t < 5.6) return 'drag time'; if (m.drift && !(m.drift >= 0 && m.drift < t * 1500)) return 'drift'; return null;
}
/* The same rule as in the game: 10 for a win, 3 for each star, 0 to 3 for the world. */
export const points = m => m.mode === 'tour' ? Math.min(25, 3 + Math.floor(m.dist / 1000 * 1.4)) : m.won ? Math.min(25, 10 + num(m.stars, 0, 3) * 3 + num(m.world, 0, 3) + (m.mode === 'boss' || m.mode === 'knock' ? 3 : 0)) : 3;

export function apply(d, id, m, now = Date.now()) {
  const q = d.p[id] || (d.p[id] = { pts: 0, r: 0, w: 0, t: 0, day: 0, dn: 0 }), P = m.me || {}, day = Math.floor(now / 864e5); if (q.day !== day) { q.day = day; q.dn = 0; } q.dn++;
  Object.assign(q, { n: cleanName(P.name), c: CREW.includes(P.ch) ? P.ch : 'kai', car: CARS.includes(m.car) ? m.car : 'nova', no: Math.round(num(P.no, 1, 99)), lv: Math.round(num(P.lv, 1, 60)), dv: Math.round(num(P.dv, 0, 4)), st: Math.round(num(P.st, 0, 192)), t: now });
  const g = q.dn > 60 ? 0 : points(m); q.pts += g; q.r++; if (m.won) q.w++; const best = (k, v) => { if (v && (!q[k] || (v - q[k]) * BOARDS[k] > 0)) q[k] = v; };
  if (m.mode === 'drift') best('dr', Math.round(num(m.drift, 0, 1e6))); if (m.sp === 'drag' && m.won && Number(m.len) === 402) best('dg', Math.round(m.time * 1000) / 1000); if (m.mode === 'tour') best('to', Math.round(m.dist / 10) / 100); return g;
}

async function write(change) {
  for (let i = 0; i < 6; i++) {
    const s = await load(true); roll(s.d); const out = change(s.d); if (out && out.stop) return out; const ids = Object.keys(s.d.p); if (ids.length > MAX) rank(s.d, 'pts').slice(MAX - 100).forEach(([id]) => delete s.d.p[id]);
    try { const r = await store.put(FILE, JSON.stringify(s.d), { access: 'private', contentType: 'application/json', ...(s.tag ? { allowOverwrite: true, ifMatch: s.tag } : {}) }); mem = { d: s.d, tag: r.etag, at: Date.now() }; return out; } catch (e) { mem = null; if (i === 5) throw e; await new Promise(r => setTimeout(r, 60 + Math.random() * 240)); }
  }
}

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*'); res.setHeader('Access-Control-Allow-Methods', 'GET,POST,OPTIONS'); res.setHeader('Access-Control-Allow-Headers', 'content-type'); res.setHeader('Cache-Control', 'no-store'); if (req.method === 'OPTIONS') return res.status(204).end();
  const bad = (c, why) => res.status(c).json({ ok: false, why });
  try {
    if (req.method === 'GET') { const s = await load(); return res.status(200).json({ ok: true, ...view(roll(structuredClone(s.d)), String((req.query || {}).me || '')) }); } if (req.method !== 'POST') return bad(405, 'method');
    const m = typeof req.body === 'string' ? JSON.parse(req.body) : req.body; if (!m || typeof m.key !== 'string' || !/^[a-f0-9]{32,64}$/.test(m.key) || JSON.stringify(m).length > 12000) return bad(400, 'request'); const id = sha('p' + m.key).slice(0, 20), k = await secret();
    if (m.do === 'start') { const t = Date.now(); return res.status(200).json({ ok: true, id, t, sig: sign(k, t, id) }); }
    if (m.do === 'leave') { await write(d => { if (!d.p[id]) return { stop: 1 }; delete d.p[id]; return {}; }); return res.status(200).json({ ok: true }); }
    if (m.do !== 'score') return bad(400, 'request'); const t = Number(m.t), a = Buffer.from(String(m.sig || '')), b = Buffer.from(sign(k, t, id)); if (a.length !== b.length || !timingSafeEqual(a, b)) return bad(403, 'ticket'); const no = judge(m, t); if (no) return bad(422, no);
    const r = await write(d => { const q = d.p[id]; if (q && q.lt >= t) return { stop: 'used' }; const was = rank(d, 'pts').findIndex(x => x[0] === id) + 1, got = apply(d, id, m); d.p[id].lt = t; return { got, was }; }); if (r.stop) return bad(409, 'ticket used');
    return res.status(200).json({ ok: true, got: r.got, was: r.was, ...view(mem.d, id) });
  } catch (e) { console.error(e); return bad(500, 'server'); }
}
