/* Swiping lists when the game itself is turned sideways: the browser scrolls along the phone, not along the turned picture, so the game moves its own lists. */
'use strict';
{
  let S = null, raf = 0, stop = 0; const st = document.getElementById('stage');
  const find = (e, ax) => { for (; e && e !== st; e = e.parentElement) { const c = getComputedStyle(e), o = ax ? c.overflowY : c.overflowX, r = ax ? e.scrollHeight - e.clientHeight : e.scrollWidth - e.clientWidth; if (r > 3 && (o === 'auto' || o === 'scroll')) return e; } return null; };
  st.addEventListener('touchstart', e => { cancelAnimationFrame(raf); S = null; if (!View.rot || e.touches.length > 1 || UI.screen === 'hud' || e.target.closest('input')) return; const p = View.pt(e.touches[0]); S = { x: p.x, y: p.y, px: p.x, py: p.y, t: e.timeStamp, vx: 0, vy: 0, q: e.target }; }, { passive: true });
  st.addEventListener('touchmove', e => {
    if (!S) return; const p = View.pt(e.touches[0]); if (S.ax === undefined) { const dx = Math.abs(p.x - S.x), dy = Math.abs(p.y - S.y); if (Math.max(dx, dy) < 7) return; S.ax = dy > dx ? 1 : 0; S.e = find(S.q, S.ax); if (!S.e) { S = null; return; } }
    if (e.cancelable) e.preventDefault(); const dt = Math.max(4, e.timeStamp - S.t), d = S.ax ? S.py - p.y : S.px - p.x; S.e[S.ax ? 'scrollTop' : 'scrollLeft'] += d; S.v = (S.v || 0) * .55 + d / dt * .45; S.px = p.x; S.py = p.y; S.t = e.timeStamp;
  }, { passive: false });
  const end = e => { if (!S || !S.e) { S = null; return; } stop = performance.now(); const q = S; S = null; let v = e.timeStamp - q.t > 90 ? 0 : q.v * 16; const k = q.ax ? 'scrollTop' : 'scrollLeft', go = () => { if (Math.abs(v) < .3) return; q.e[k] += v; v *= .95; raf = requestAnimationFrame(go); }; go(); };
  st.addEventListener('touchend', end); st.addEventListener('touchcancel', end);
  /* The end of a swipe is not a tap. */
  document.addEventListener('click', e => { if (performance.now() - stop < 350) { e.stopPropagation(); e.preventDefault(); } }, true);
}
