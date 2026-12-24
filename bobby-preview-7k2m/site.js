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
  // films: the picture is the play button
  $$('.f-bx').forEach((b) => { const v = b.querySelector('video'), g = b.querySelector('.f-go'); v.controls = false; g.addEventListener('click', () => { g.hidden = true; v.controls = true; v.play().catch(() => {}); v.focus(); }); v.addEventListener('ended', () => { g.hidden = false; v.controls = false; }); });
  // the greetings: one tap plays, and the next follows by itself
  const dg = document.querySelector('.ms-d');
  if (dg) {
    const bs = $$('.ms button'), v = dg.querySelector('video'); let at = 0;
    const play = (i) => {
      at = (i + bs.length) % bs.length; const b = bs[at];
      dg.querySelector('.top p').innerHTML = [...b.children].filter((x) => x.nodeName === 'SPAN' && !x.classList.contains('f')).map((x) => x.outerHTML).join('');
      b.classList.add('seen'); v.src = b.dataset.v; if (!dg.open) dg.showModal(); v.play().catch(() => {});
    };
    bs.forEach((b, i) => b.addEventListener('click', () => play(i)));
    document.querySelector('.ms-all').addEventListener('click', () => play(0));
    dg.querySelector('.nxt').addEventListener('click', () => play(at + 1)); dg.querySelector('.prv').addEventListener('click', () => play(at - 1));
    v.addEventListener('ended', () => { if (at + 1 < bs.length) play(at + 1); else dg.close(); });
    dg.querySelector('.cls').addEventListener('click', () => dg.close()); dg.addEventListener('close', () => { v.pause(); bs[at].focus(); });
  }
  // a link into a folded part opens it
  const openTo = () => { const e = location.hash.length > 1 && document.getElementById(decodeURIComponent(location.hash.slice(1))); if (!e) return; let d = e.closest('details'), n = 0; while (d) { if (!d.open) { d.open = true; n++; } d = d.parentElement.closest('details'); } if (n) e.scrollIntoView(); };
  addEventListener('hashchange', openTo); openTo();
  // each yahrzeit shows the next date still ahead
  const day = new Date(); day.setHours(0, 0, 0, 0);
  $$('.yz-item').forEach((li) => {
    const d = li.querySelector('.yz-data'), n = li.querySelector('.yz-next'); if (!d || !n) return;
    const hit = d.dataset.next.split(';').map((x) => x.split('|')).find((x) => new Date(x[0] + 'T00:00') >= day); if (!hit) return;
    const dt = new Date(hit[0] + 'T00:00'), en = n.querySelector('.l-en'), he = n.querySelector('.l-he');
    en.querySelector('b').textContent = dt.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }).replace(',', '');
    en.querySelector('.muted').textContent = '(' + hit[1] + '; begins at sunset the evening before)';
    he.querySelector('b').textContent = dt.toLocaleDateString('he-IL', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
    he.querySelector('.muted').textContent = '(' + hit[2] + '; מתחיל בשקיעה בערב שלפניו)';
  });
  // sources and "confirmed / probable" labels: off until asked for, remembered
  const t = document.getElementById('src-tog');
  if (t) {
    let on = false; try { on = localStorage.getItem('bf-src') === '1'; } catch (_) {}
    const ap = () => document.body.classList.toggle('src-on', t.checked);
    t.checked = on; ap();
    t.addEventListener('change', () => { ap(); try { localStorage.setItem('bf-src', t.checked ? '1' : '0'); } catch (_) {} });
  }
})();
