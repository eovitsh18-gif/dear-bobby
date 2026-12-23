/* Dear Bobby, December 2026: voice buttons, decade row, source labels. Everything still reads without it. */
(() => {
  'use strict';
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  // one voice at a time; nothing plays by itself
  const au = new Audio(); au.preload = 'none'; let cur = null;
  const set = (b, on) => { b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); };
  $$('.n-v').forEach((b) => b.addEventListener('click', () => {
    if (cur === b && !au.paused) { au.pause(); return; }
    document.querySelectorAll('audio,video').forEach((m) => { if (!m.paused) m.pause(); });
    if (cur !== b) { if (cur) set(cur, false); cur = b; au.src = b.dataset.v; }
    au.play().catch(() => set(b, false));
  }));
  au.addEventListener('play', () => cur && set(cur, true));
  for (const e of ['pause', 'ended', 'error']) au.addEventListener(e, () => cur && set(cur, false));
  document.addEventListener('play', (e) => { if (e.target !== au && !au.paused) au.pause(); }, true);
  // the decade in view is marked in the row
  const row = document.querySelector('.n-yrs');
  if (row && 'IntersectionObserver' in window) {
    const links = $$('a', row);
    const io = new IntersectionObserver((es) => es.forEach((e) => {
      if (!e.isIntersecting) return;
      links.forEach((a) => { const on = a.hash === '#' + e.target.id; a.classList.toggle('on', on); if (on) { a.setAttribute('aria-current', 'true'); const u = a.closest('ul'); u.scrollTo({ left: a.offsetLeft - u.clientWidth / 2 + a.offsetWidth / 2, behavior: 'smooth' }); } else a.removeAttribute('aria-current'); });
    }), { rootMargin: '-35% 0px -60% 0px' });
    links.forEach((a) => { const t = document.getElementById(a.hash.slice(1)); if (t) io.observe(t); });
  }
  // sources and "confirmed / probable" labels: off until asked for, remembered
  const t = document.getElementById('src-tog');
  if (t) {
    let on = false; try { on = localStorage.getItem('bf-src') === '1'; } catch (_) {}
    const ap = () => document.body.classList.toggle('src-on', t.checked);
    t.checked = on; ap();
    t.addEventListener('change', () => { ap(); try { localStorage.setItem('bf-src', t.checked ? '1' : '0'); } catch (_) {} });
  }
})();
