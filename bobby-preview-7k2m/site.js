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
    }), { rootMargin: `-130px 0px -${Math.max(innerHeight - 150, 0)}px 0px` });
    links.forEach((a) => { const t = document.getElementById(a.hash.slice(1)); if (t) io.observe(t); });
  }
  // one film or recording at a time
  document.addEventListener('play', (e) => { $$('video,audio').forEach((m) => { if (m !== e.target && !m.paused) m.pause(); }); }, true);
  // the look, at the foot of every page
  $$('[data-dark]').forEach((b) => { const m = () => b.setAttribute('aria-pressed', String(document.documentElement.dataset.theme === 'dark')); m(); document.addEventListener('bf-theme', m); b.addEventListener('click', () => document.getElementById('theme-toggle').click()); });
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
  // photos above can still be loading when a link lands: settle on the right place once, unless the reader has already moved
  { let moved = !location.hash || /^#(ph|dc|p\/|rec|tr)/.test(location.hash); ['wheel', 'touchstart', 'keydown', 'pointerdown'].forEach((k) => addEventListener(k, () => { moved = true; }, { once: true, passive: true })); const settle = () => { const e = !moved && document.getElementById(decodeURIComponent(location.hash.slice(1))); if (e) e.scrollIntoView({ behavior: 'auto' }); }; addEventListener('load', () => { setTimeout(settle, 60); setTimeout(settle, 700); }); }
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

  const isHe = () => document.documentElement.dataset.lang === 'he';
  // ---------- drop-down menus: point at a page's name (or press its arrow) and its parts open; Esc or moving away closes them ----------
  const lis = $$('.nd-li'); let tm = 0;
  const here = location.pathname.replace(/\/index(\.html)?$|\.html$/, '').replace(/\/$/, '');
  const pathOf = (a) => new URL(a.href).pathname.replace(/\/index(\.html)?$|\.html$/, '').replace(/\/$/, '');
  // the part being read now is marked when a menu opens
  const mark = (box) => {
    let best = null, top = -Infinity; const as = $$('a', box).filter((a) => pathOf(a) === here && a.hash.length > 1);
    $$('a.on', box).forEach((a) => a.classList.remove('on'));
    as.forEach((a) => { const t = document.getElementById(a.hash.slice(1)); if (!t) return; const y = t.getBoundingClientRect().top; if (y < Math.min(innerHeight * .4, 200) && y > top) { top = y; best = a; } });
    if (best) best.classList.add('on');
  };
  const shut = (but) => lis.forEach((l) => { if (l !== but && l.classList.contains('open')) { l.classList.remove('open'); l.querySelector('.nd-b').setAttribute('aria-expanded', 'false'); } });
  const openLi = (l) => { clearTimeout(tm); shut(l); if (l.classList.contains('open')) return; mark(l.querySelector('.nd')); l.classList.add('open'); l.at = Date.now(); l.querySelector('.nd-b').setAttribute('aria-expanded', 'true'); };
  lis.forEach((l) => {
    const b = l.querySelector('.nd-b'), a = l.querySelector('a'), box = l.querySelector('.nd'); let touch = false;
    l.addEventListener('pointerenter', (e) => { if (e.pointerType !== 'mouse') return; clearTimeout(tm); tm = setTimeout(() => openLi(l), lis.some((x) => x.classList.contains('open')) ? 60 : 130); });
    l.addEventListener('pointerleave', (e) => { if (e.pointerType !== 'mouse') return; clearTimeout(tm); tm = setTimeout(() => shut(), 320); });
    a.addEventListener('pointerdown', (e) => { touch = e.pointerType !== 'mouse'; });
    a.addEventListener('click', (e) => { if (touch && !l.classList.contains('open')) { e.preventDefault(); openLi(l); } touch = false; });
    // a click just after pointing has opened the menu keeps it open
    b.addEventListener('click', () => { clearTimeout(tm); if (!l.classList.contains('open')) openLi(l); else if (Date.now() - l.at > 700) shut(); });
    l.addEventListener('keydown', (e) => {
      const items = $$('a', box), i = items.indexOf(document.activeElement);
      if (e.key === 'Escape' && l.classList.contains('open')) { e.stopPropagation(); shut(); b.focus(); }
      else if (e.key === 'ArrowDown') { e.preventDefault(); openLi(l); items[Math.min(items.length - 1, i + 1)].focus(); }
      else if (e.key === 'ArrowUp' && i >= 0) { e.preventDefault(); (i ? items[i - 1] : b).focus(); }
    });
    l.addEventListener('focusout', (e) => { if (!l.contains(e.relatedTarget) && !l.matches(':hover')) shut(); });
    box.addEventListener('click', (e) => { if (e.target.closest('a')) { clearTimeout(tm); shut(); } });
  });
  document.addEventListener('pointerdown', (e) => { if (!e.target.closest('.nd-li')) shut(); });
  addEventListener('keydown', (e) => { if (e.key === 'Escape') shut(); });
  // the phone menu: an arrow opens the parts of a page
  const sheet = document.getElementById('site-menu');
  if (sheet) {
    $$('.ns-b', sheet).forEach((b) => b.addEventListener('click', () => { const p = b.closest('li').querySelector('.ns-p'), on = p.hidden; p.hidden = !on; b.setAttribute('aria-expanded', String(on)); if (on) mark(p); }));
    document.querySelector('[data-menu-btn]').addEventListener('click', () => $$('.ns-p:not([hidden])', sheet).forEach(mark));
    sheet.querySelector('.ns-find').addEventListener('click', () => document.querySelector('[data-menu-btn]').click());
  }
  // ---------- search everything: photos, stories, her words, papers (find.js loads when the search opens) ----------
  const fold = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f\u0591-\u05C7]/g, '').replace(/[łŁ]/g, 'l').replace(/[״׳"'’`„”“]/g, '').toLowerCase();
  const sq = document.getElementById('search-q'), more = document.getElementById('search-more'); let F = null;
  const GR = [['p', 'Go to', 'מעבר אל', 6], ['f', 'Photos', 'תמונות', 12], ['s', 'Stories', 'סיפורים', 6], ['w', 'Her words', 'המילים שלה', 4], ['r', 'Recordings', 'הקלטות', 5], ['d', 'Documents', 'מסמכים', 5]];
  let allOf = '';
  const el = (t, c, x) => { const n = document.createElement(t); if (c) n.className = c; if (x) n.textContent = x; return n; };
  const again = () => sq.dispatchEvent(new Event('input'));
  if (sq && more) {
    $$('[data-open-search]').forEach((b) => b.addEventListener('click', () => { allOf = ''; if (F || document.getElementById('find-js')) return; const s = el('script'); s.id = 'find-js'; s.src = 'find.js?v=50f753cc'; s.onload = () => { F = window.SITE_FIND.map((r) => ({ r, nm: fold(r[1] + ' ' + r[2]), hay: fold((r[0] === 'p' ? [r[1], r[2]] : [r[1], r[2], r[5], r[6], r[7]]).join(' | ')) })); again(); }; document.head.append(s); }));
    let last = '';
    window.siteFind = (terms, people) => {
      const key = terms.join(' '); if (key !== last) { allOf = ''; last = key; window.siteFind.all = false; }
      more.textContent = ''; let total = 0; const he = isHe();
      if (people > 4 && !window.siteFind.all) { const b = el('button', 'sr-more', he ? `כל ${people} האנשים` : `All ${people} people`); b.type = 'button'; b.addEventListener('click', () => { window.siteFind.all = true; again(); }); more.append(b); }
      if (!F) return total;
      const at = (hay, t) => { const i = hay.indexOf(t); return i >= 0 && (t.length > 2 || i === 0 || /[\s|(]/.test(hay[i - 1])); };
      const word = (hay, t) => { let n = 0, i = -1; while ((i = hay.indexOf(t, i + 1)) >= 0) if (i === 0 || /[\s|(\-–]/.test(hay[i - 1])) n++; return n; };
      let hits = F.filter((x) => terms.every((t) => at(x.hay, t))); const whole = hits.filter((x) => terms.every((t) => word(x.hay, t))); if (whole.length) hits = whole;
      GR.forEach(([k, en, h, n]) => {
        const g = hits.filter((x) => x.r[0] === k).map((x) => ({ ...x, s: terms.filter((t) => at(x.nm, t)).length * 10 + terms.filter((t) => word(x.nm, t)).length * 5 + Math.min(4, terms.reduce((n, t) => n + word(x.hay, t), 0)) })).sort((a, b) => b.s - a.s); if (!g.length) return; total += g.length;
        more.append(el('p', 'sr-h', (he ? h : en) + (g.length > n ? ` (${g.length})` : '')));
        const ul = el('ul', k === 'f' ? 'sr-ph' : 'sr-li');
        g.slice(0, allOf === k ? 999 : n).forEach(({ r }) => {
          const a = el('a'), name = he && r[2] ? r[2] : r[1]; a.href = r[3];
          if (k === 'f') { const im = el('img'); im.src = r[4]; im.alt = ''; im.loading = 'lazy'; a.append(im, name); } else { a.append(el('span', '', name)); const w = he && r[7] ? r[7] : r[6]; if (w) a.append(el('small', '', w)); }
          a.addEventListener('click', () => document.getElementById('search').close());
          const li = el('li'); li.append(a); ul.append(li);
        });
        more.append(ul);
        if (g.length > n && allOf !== k) { const b = el('button', 'sr-more', he ? `להציג את כל ה־${g.length}` : `Show all ${g.length}`); b.type = 'button'; b.addEventListener('click', () => { allOf = k; again(); }); more.append(b); }
      });
      return total;
    };
    sq.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !document.querySelector('#search-results .sr-item')) more.querySelector('a')?.click(); });
  }
  // a link to one photo or paper (from the search) opens it large
  const toPic = () => { const m = /^#((?:ph|dc)-.+)$/.exec(decodeURIComponent(location.hash)); const f = m && document.getElementById(m[1]); const a = f && f.querySelector('a.lb'); if (a) setTimeout(() => { f.scrollIntoView({ block: 'center', behavior: 'auto' }); a.click(); }, 60); };
  addEventListener('hashchange', toPic); addEventListener('load', toPic);
  // ---------- the photos as a slideshow ----------
  const lb = document.getElementById('lightbox'), pb = lb && lb.querySelector('.lb-play');
  if (pb) {
    let t = 0; const stop = () => { clearInterval(t); t = 0; pb.setAttribute('aria-pressed', 'false'); };
    const go = () => { pb.setAttribute('aria-pressed', 'true'); clearInterval(t); t = setInterval(() => window.benderViewer.show(window.benderViewer.i + 1), 5000); };
    pb.addEventListener('click', (e) => { e.stopPropagation(); if (t) stop(); else { window.benderViewer.show(window.benderViewer.i + 1); go(); } });
    lb.addEventListener('close', stop); $$('.lb-prev,.lb-next', lb).forEach((b) => b.addEventListener('click', () => { if (t) go(); }));
    lb.addEventListener('keydown', (e) => { if (e.key === ' ' && e.target !== pb) { e.preventDefault(); pb.click(); } });
    $$('[data-show-all]').forEach((b) => b.addEventListener('click', () => { document.querySelector('.n-just a.lb').click(); go(); }));
  }
  // ---------- the films remember where you stopped ----------
  $$('.f-one').forEach((f) => {
    const v = f.querySelector('video'), k = 'bf-film-' + v.id, g = f.querySelector('.f-go'); let s = 0; try { s = +localStorage.getItem(k) || 0; } catch (_) {}
    const save = () => { try { if (v.ended || v.currentTime < 20 || v.duration - v.currentTime < 20) localStorage.removeItem(k); else localStorage.setItem(k, String(Math.floor(v.currentTime))); } catch (_) {} };
    let n = 0; v.addEventListener('timeupdate', () => { if (Date.now() - n > 4000) { n = Date.now(); save(); } }); v.addEventListener('pause', save); addEventListener('pagehide', () => { if (v.currentTime) save(); });
    if (s > 20) { const b = el('button', 'f-on'); b.type = 'button'; const m = Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); b.innerHTML = `<span class="l-en">Carry on from ${m}</span><span class="l-he" lang="he" dir="rtl">להמשיך מ־${m}</span>`; f.querySelector('.f-t').append(b); b.addEventListener('click', () => { b.hidden = true; v.addEventListener('loadedmetadata', () => { v.currentTime = s; }, { once: true }); g.click(); }); v.addEventListener('play', () => { b.hidden = true; }); }
  });
})();
