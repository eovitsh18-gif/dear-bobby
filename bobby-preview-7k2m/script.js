/* The page's own behaviour: theme, share, print, search, counters, scroll reveal, rabbi filters, timeline,
   the lazy map and the document lightbox. Everything still reads without JavaScript. */
(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const html = document.documentElement;
  html.classList.add('js');

  // ---------- toast ----------
  const toastEl = $('.toast'); let toastT = 0;
  const toast = (msg) => { if (!toastEl) return; toastEl.textContent = msg; toastEl.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => toastEl.classList.remove('on'), 2200); };

  // ---------- light / dark ----------
  const tt = $('#theme-toggle');
  const setTheme = (t) => { html.dataset.theme = t; try { localStorage.setItem('bf-theme', t); } catch (_) {} document.dispatchEvent(new Event('bf-theme')); };
  const ttMark = () => tt?.setAttribute('aria-pressed', String(html.dataset.theme === 'dark'));
  ttMark(); document.addEventListener('bf-theme', ttMark);
  tt?.addEventListener('click', () => setTheme(html.dataset.theme === 'dark' ? 'light' : 'dark'));

  // ---------- text size: three sizes, remembered (3 Nov 2026: for older relatives on phones) ----------
  // the size is the root font size (100 / 115 / 130 %); every text size in styles.css is in rem, so everything grows together.
  const TS_NAME = { 1: ['Normal text', 'טקסט רגיל'], 2: ['Larger text', 'טקסט גדול'], 3: ['Largest text', 'טקסט גדול מאוד'] };
  const tsNow = () => +(html.dataset.ts || 1);
  const setTs = (n, say) => {
    if (n > 1) html.dataset.ts = String(n); else delete html.dataset.ts;
    try { localStorage.setItem('bf-size', String(n)); } catch (_) {}
    $$('[data-ts]').forEach((b) => b.setAttribute('aria-pressed', String(+b.dataset.ts === n)));
    if (say) toast(html.dataset.lang === 'he' ? TS_NAME[n][1] : TS_NAME[n][0]);
    document.dispatchEvent(new Event('bf-size'));
  };
  setTs(tsNow(), false);
  $$('[data-ts-cycle]').forEach((b) => b.addEventListener('click', () => setTs(tsNow() % 3 + 1, true)));
  $$('[data-ts]').forEach((b) => b.addEventListener('click', () => setTs(+b.dataset.ts, true)));

  // ---------- share & print ----------
  $('#share-btn')?.addEventListener('click', async () => {
    const data = { title: document.title, text: 'Our Dear Bobby', url: location.href.split('#')[0] };
    try { if (navigator.share) { await navigator.share(data); return; } } catch (e) { if (e && e.name === 'AbortError') return; }
    try { await navigator.clipboard.writeText(data.url); toast('Link copied'); } catch (_) { prompt('Copy this link', data.url); }
  });
  const openAll = () => $$('details').forEach((d) => { if (!d.open) { d.dataset.printOpened = '1'; d.open = true; } });
  const closeAgain = () => $$('details[data-print-opened]').forEach((d) => { d.open = false; delete d.dataset.printOpened; });
  addEventListener('beforeprint', openAll); addEventListener('afterprint', closeAgain);
  $('#print-btn')?.addEventListener('click', () => { openAll(); setTimeout(() => window.print(), 50); });

  // ---------- top bar: always shown; the current page's link is scrolled into view ----------
  // (the main nav and the section's sub-tab row: the current link is scrolled into view)
  const intoView = (a) => { if (!a) return; const ul = a.closest('ul'); const r = a.getBoundingClientRect(), ur = ul.getBoundingClientRect(); if (r.right > ur.right || r.left < ur.left) ul.scrollLeft += (r.left + r.right) / 2 - (ur.left + ur.right) / 2; };
  intoView($('.toc a.on')); intoView($('.subnav a.on'));
  document.addEventListener('bf-lang', () => intoView($('.subnav a.on')));

  // ---------- one page per section (3 Nov 2026, evening): the sub-tab row follows the scroll ----------
  // Elliot: “as I scroll down let it jump to the next thing … I can either scroll or click on that button”.
  // The row sticks under the top bar; the tab of the part in view is lit (and kept in view on a phone); a tab scrolls to its
  // part, landing its heading just below the bars; the address shows #part without jumping; a #part (or any old anchor) on
  // arrival lands there and is re-aligned while the chart, the map and the pictures above it settle.
  const spy = $('.subnav.spy');
  if (spy) {
    const links = $$('a[data-part]', spy);
    const pairs = links.map((a) => [a, $(`.part[data-part="${a.dataset.part}"]`)]).filter((p) => p[1]);
    const topH = () => { const h = $('#topbar')?.offsetHeight || 52; return h > 160 ? 52 : h; }; // an unstyled bar is never the real one
    let stickH = 0;
    const measure = () => { stickH = topH() + spy.offsetHeight; html.style.setProperty('--stick', stickH + 'px'); html.style.setProperty('--top-h', topH() + 'px'); };
    measure(); addEventListener('resize', measure); document.addEventListener('bf-lang', measure);
    // 3 Nov 2026, late: WebKit on a slow line could run this before the stylesheet applied, measure an unstyled top bar ~2000 px
    // tall, and the sticky ribbon then sat that far down the page (an empty blush band under the top bar on Home). The bars are
    // measured again whenever their size changes, when the fonts are in and on load.
    if ('ResizeObserver' in window) { const ro = new ResizeObserver(() => measure()); const tb = $('#topbar'); if (tb) ro.observe(tb); ro.observe(spy); }
    addEventListener('load', measure); document.fonts?.ready?.then(measure);
    const keep = (a) => { const ul = a.closest('ul'), r = a.getBoundingClientRect(), ur = ul.getBoundingClientRect();
      if (r.right > ur.right - 8 || r.left < ur.left + 8) ul.scrollBy({ left: (r.left + r.right) / 2 - (ur.left + ur.right) / 2, behavior: reduce ? 'auto' : 'smooth' }); };
    let cur = null, lockUntil = 0, armed = false;
    const setOn = (a) => {
      if (!a || a === cur) return; cur = a;
      for (const l of links) { const on = l === a; l.classList.toggle('on', on); if (on) l.setAttribute('aria-current', 'location'); else l.removeAttribute('aria-current'); }
      keep(a);
    };
    const writeHash = (a, push) => {
      const h = a === links[0] ? '' : '#' + a.dataset.part;
      if (!push && (location.hash === h || (!h && !location.hash))) return;
      try { history[push ? 'pushState' : 'replaceState'](history.state, '', location.pathname + location.search + h); } catch (_) {}
    };
    const inView = () => {
      const line = stickH + Math.min(140, innerHeight * 0.22); let a = pairs[0][0];
      for (const [l, p] of pairs) if (p.getBoundingClientRect().top <= line) a = l;
      const last = pairs[pairs.length - 1];
      if (innerHeight + scrollY >= document.documentElement.scrollHeight - 4 && last[1].getBoundingClientRect().top < innerHeight * 0.75) a = last[0];
      return a;
    };
    let tick = 0;
    const onScroll = () => { if (tick) return; tick = requestAnimationFrame(() => { tick = 0; if (Date.now() < lockUntil) return; const a = inView(); setOn(a); if (armed && !/^#(p|path|line)\//.test(location.hash)) writeHash(a, false); }); };
    addEventListener('scroll', onScroll, { passive: true });
    // the user's own scrolling (not the arrival jump) is what writes the address
    const arm = () => { armed = true; };
    for (const ev of ['wheel', 'touchmove', 'keydown', 'pointerdown']) addEventListener(ev, arm, { passive: true, once: true });
    const jump = (y) => { const s = html.style.scrollBehavior; html.style.scrollBehavior = 'auto'; scrollTo(0, y); html.style.scrollBehavior = s; };
    // a part's content starts below its divider (its top padding): that is what lands just under the bars
    // (3 Nov 2026, late: a part opens with a coloured band; the band's own top padding goes under the bars too, so the heading lands just below them)
    const padOf = (el) => { if (!el.classList.contains('part')) return 0; const b = el.firstElementChild?.classList.contains('band') ? el.firstElementChild : null; return (parseFloat(getComputedStyle(el).paddingTop) || 0) + (b ? Math.max(0, (parseFloat(getComputedStyle(b).paddingTop) || 0) - 4) : 0); };
    const yOf = (el, first) => first ? 0 : Math.max(0, el.getBoundingClientRect().top + scrollY + padOf(el) - stickH - 12);
    // wait until the scroll has stopped, then put the target exactly in place (pictures or the map above it may have grown)
    const settle = (el, first, n = 0) => {
      let last = -1, still = 0;
      const step = () => {
        if (Math.abs(scrollY - last) < 1) still++; else still = 0; last = scrollY;
        if (still < 6) return requestAnimationFrame(step);
        const y = yOf(el, first);
        if (Math.abs(y - scrollY) > 3 && n < 3) { jump(y); return settle(el, first, n + 1); }
        lockUntil = 0; onScroll();
      };
      requestAnimationFrame(step);
    };
    const go = (a, push) => {
      const pr = pairs.find((p) => p[0] === a); if (!pr) return;
      const first = pr === pairs[0];
      measure(); lockUntil = Date.now() + 2500; setOn(a); writeHash(a, push);
      if (reduce) jump(yOf(pr[1], first)); else scrollTo({ top: yOf(pr[1], first), behavior: 'smooth' });
      settle(pr[1], first);
    };
    spy.addEventListener('click', (e) => { const a = e.target.closest('a[data-part]'); if (!a) return; e.preventDefault(); armed = true; go(a, true); a.blur?.(); });
    // links elsewhere on the page to one of its parts (#rabbis …) scroll the same way
    document.addEventListener('click', (e) => {
      const a = e.target.closest('a[href^="#"]'); if (!a || spy.contains(a) || e.defaultPrevented) return;
      const l = links.find((x) => '#' + x.dataset.part === a.getAttribute('href')); if (!l) return;
      e.preventDefault(); armed = true; go(l, true);
    });
    addEventListener('popstate', () => { const h = location.hash.slice(1); const l = links.find((x) => x.dataset.part === h) || (!h ? links[0] : null); if (l) go(l, false); });
    // arrival: a #part or an old anchor inside a part
    const arrive = () => {
      let h = ''; try { h = decodeURIComponent(location.hash.slice(1)); } catch (_) {}
      if (!h || /^(p|path|line)\//.test(h)) { setOn(inView()); return; }
      const l = links.find((x) => x.dataset.part === h), el = l ? pairs.find((p) => p[0] === l)?.[1] : document.getElementById(h);
      if (!el) { setOn(inView()); return; }
      const first = l && l === links[0];
      const place = () => { if (armed) return; measure(); lockUntil = Date.now() + 400; const y = yOf(el, first); if (Math.abs(y - scrollY) > 3) jump(y); setOn(l || inView()); };
      place(); for (const t of [150, 500, 1200, 2500]) setTimeout(place, t); addEventListener('load', () => setTimeout(place, 50));
    };
    arrive();
  }

  // ---------- phone menu: the six sections ----------
  const menuBtn = $('[data-menu-btn]'), menu = $('#site-menu');
  if (menuBtn && menu) {
    const setMenu = (open) => { menu.hidden = !open; menuBtn.setAttribute('aria-expanded', String(open)); };
    menuBtn.addEventListener('click', (e) => { e.stopPropagation(); setMenu(menu.hidden); });
    // a tap outside the open menu only closes it (3 Nov 2026, late: it used to go through and open whatever was under the finger, e.g. a person in the tree)
    document.addEventListener('click', (e) => { if (!menu.hidden && !menu.contains(e.target) && !menuBtn.contains(e.target)) { setMenu(false); e.preventDefault(); e.stopPropagation(); } }, true);
    addEventListener('keydown', (e) => { if (e.key === 'Escape' && !menu.hidden) { setMenu(false); menuBtn.focus(); } });
    menu.addEventListener('click', (e) => { if (e.target.closest('a')) setMenu(false); });
  }

  // ---------- desktop: hover (with a short intent delay) or keyboard focus on a main section opens a list of its pages ----------
  // The item itself still goes to the section's first page. Esc or leaving closes it. Phones use the Menu sheet instead.
  const topbar = $('#topbar'), ddItems = [...document.querySelectorAll('.toc li')].filter((li) => li.querySelector(':scope > .nav-dd'));
  if (topbar && ddItems.length) {
    const wide = matchMedia('(min-width: 760px)'), fine = matchMedia('(hover: hover) and (pointer: fine)');
    let cur = null, tOpen = 0, tClose = 0, hold = false;
    const parts = (li) => [li.firstElementChild, li.querySelector(':scope > .nav-dd')];
    const place = (li) => {
      const [a, dd] = parts(li), r = a.getBoundingClientRect(), tr = topbar.getBoundingClientRect();
      const w = dd.offsetWidth, rtl = document.documentElement.dir === 'rtl';
      let x = rtl ? r.right - w : r.left; x = Math.max(8, Math.min(x, document.documentElement.clientWidth - w - 8));
      dd.style.left = (x - tr.left) + 'px'; dd.style.top = (r.bottom - tr.top) + 'px';
    };
    const close = (li) => { if (!li) return; li.classList.remove('open'); parts(li)[0].setAttribute('aria-expanded', 'false'); if (cur === li) cur = null; };
    const open = (li) => {
      if (!wide.matches) return;
      clearTimeout(tClose); clearTimeout(tOpen);
      if (cur && cur !== li) close(cur);
      li.classList.add('open'); parts(li)[0].setAttribute('aria-expanded', 'true'); cur = li; place(li);
    };
    for (const li of ddItems) {
      const [a, dd] = parts(li);
      a.setAttribute('aria-expanded', 'false'); a.setAttribute('aria-controls', dd.id);
      li.addEventListener('mouseenter', () => { if (!fine.matches) return; clearTimeout(tClose); clearTimeout(tOpen); if (cur === li) return; tOpen = setTimeout(() => open(li), cur ? 60 : 150); });
      li.addEventListener('mouseleave', () => { if (!fine.matches) return; clearTimeout(tOpen); tClose = setTimeout(() => close(li), 280); });
      li.addEventListener('focusin', () => { if (!hold) open(li); });
      li.addEventListener('focusout', () => setTimeout(() => { if (!li.contains(document.activeElement)) close(li); }, 0));
    }
    addEventListener('keydown', (e) => { if (e.key === 'Escape' && cur) { const li = cur, inside = li.contains(document.activeElement); close(li); if (inside) { hold = true; parts(li)[0].focus({ preventScroll: true }); hold = false; } } });
    document.addEventListener('click', (e) => { if (cur && !cur.contains(e.target)) close(cur); });
    const shut = () => { clearTimeout(tOpen); if (cur) close(cur); };
    addEventListener('resize', shut); wide.addEventListener?.('change', shut); $('.toc ul')?.addEventListener('scroll', shut, { passive: true });
    document.addEventListener('bf-lang', shut);
  }

  // ---------- small videos (Messages) are fetched whole and played from a blob: the host does not serve byte ranges, which iPhones need ----------
  $$('.msg-video').forEach((box) => {
    const v = $('video', box), b = $('.msg-vbtn', box); if (!v || !b) return;
    b.addEventListener('click', () => {
      b.disabled = true; b.classList.add('busy');
      fetch(v.dataset.blobSrc).then((r) => { if (!r.ok) throw new Error(r.status); return r.blob(); })
        .then((bl) => { v.src = URL.createObjectURL(bl); v.controls = true; b.remove(); return v.play(); })
        .catch(() => { b.disabled = false; b.classList.remove('busy'); });
    });
  });

  // ---------- language: English / עברית, remembered ----------
  const isHe = () => html.dataset.lang === 'he';
  const applyLang = () => {
    const he = isHe(); html.lang = he ? 'he' : 'en'; html.dir = he ? 'rtl' : 'ltr';
    const sq = $('#search-q'); if (sq) { sq.dataset.phEn = sq.dataset.phEn || sq.placeholder; sq.placeholder = he ? sq.dataset.phHe : sq.dataset.phEn; }
    const lt = $('#lang-toggle'); if (lt) lt.title = he ? 'Switch to English' : 'מעבר לעברית';
  };
  applyLang();
  $('#lang-toggle')?.addEventListener('click', () => {
    html.dataset.lang = isHe() ? 'en' : 'he'; try { localStorage.setItem('bf-lang', html.dataset.lang); } catch (_) {}
    applyLang(); document.dispatchEvent(new Event('bf-lang'));
  });

  // ---------- old single-page links (#section) find their page ----------
  let idsP = null;
  const idsMap = () => (idsP = idsP || fetch('ids.json').then((r) => r.json()).catch(() => ({})));
  const goHash = (h) => {
    if (!h || h === '#' || /^#(p|path|line)\//.test(h)) return false;
    let id; try { id = decodeURIComponent(h.slice(1)); } catch (_) { return false; }
    if (document.getElementById(id)) return false;
    idsMap().then((m) => { const pg = m[id]; const here = (location.pathname.split('/').pop() || 'index').replace(/\.html$/, ''); if (pg && pg !== here) location.replace((pg === 'index' ? './' : pg) + '#' + id); });
    return true;
  };
  goHash(location.hash);
  addEventListener('hashchange', () => goHash(location.hash));
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[href^="#"]'); if (!a) return;
    const h = a.getAttribute('href'); if (h.length > 1 && !document.getElementById(h.slice(1)) && !/^#(p|path|line)\//.test(h)) { e.preventDefault(); goHash(h); }
  });
  // person and line buttons outside the tree page open the tree
  document.addEventListener('click', (e) => {
    if (window.benderShowPerson) return;
    const b = e.target.closest('[data-person],[data-line]'); if (!b || b.closest('.family-map')) return;
    e.preventDefault(); location.href = 'tree#' + (b.dataset.line ? 'line/' + b.dataset.line : 'p/' + b.dataset.person);
  });
  // tree page: #path/<id> and #line/<id> from other pages
  addEventListener('load', () => {
    const m = /^#(path|line)\/([\w-]+)$/.exec(location.hash); if (!m) return;
    setTimeout(() => {
      if (m[1] === 'path') { const t = $(`.ped-path-btn[data-path="${m[2]}"]`); $('#tree')?.scrollIntoView(); if (t && t.getAttribute('aria-pressed') !== 'true') t.click(); }
      else if (window.benderShowLine) window.benderShowLine(m[2]);
    }, 450);
  });

  // ---------- counters & reveal ----------
  const count = (el) => {
    const n = +el.dataset.count; if (reduce || !n) return;
    const t0 = performance.now(), dur = 1400;
    const step = (t) => { const k = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - k, 3); el.textContent = Math.round(n * e); if (k < 1) requestAnimationFrame(step); };
    el.textContent = '0'; requestAnimationFrame(step);
  };
  if ('IntersectionObserver' in window && !reduce) {
    const ro = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); ro.unobserve(e.target); } }), { rootMargin: '0px 0px -8% 0px' });
    $$('.reveal').forEach((el) => { el.classList.add('pre'); ro.observe(el); });
    const co = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { count(e.target); co.unobserve(e.target); } }));
    $$('.count').forEach((el) => co.observe(el));
  }

  // ---------- hero: path button ----------
  $$('[data-go-path]').forEach((b) => b.addEventListener('click', () => {
    const t = $(`.ped-path-btn[data-path="${b.dataset.goPath}"]`); const tree = $('#tree');
    tree?.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth' });
    setTimeout(() => { if (t && t.getAttribute('aria-pressed') !== 'true') t.click(); }, reduce ? 0 : 650);
  }));

  // ---------- search ----------
  const dlg = $('#search'), q = $('#search-q'), out = $('#search-results');
  const fold = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f\u0591-\u05C7]/g, '').replace(/[łŁ]/g, 'l').replace(/[״׳"'’`]/g, '').toLowerCase();
  let index = null, cdLoading = false;
  // the people index (chart-data.js) loads only when search is opened on pages without the tree
  const loadChartData = () => { if (cdLoading || window.FAMILY_CHART) return; cdLoading = true; const s = document.createElement('script'); s.src = 'chart-data.js'; s.onload = () => { index = null; run(); }; s.onerror = () => { cdLoading = false; }; document.head.appendChild(s); };
  let recIdx = []; try { recIdx = JSON.parse($('#recs-idx')?.textContent || '[]'); } catch (_) {}
  const build = () => {
    const D = window.FAMILY_CHART; if (!D) return [];
    const recHits = [].map((r) => ({ p: { id: r.id, name: r.n, name_he: r.he, rec: r }, chart: false, hay: fold(r.h), nm: fold(r.n + ' ' + r.he) }));
    const inChart = new Set(D.inChart || []); const AL = { henny: 'Bobby Bubby Henny Paris בובי הני הענדל', elliot: 'אלימלך', avigail: 'Abigail אביגיל', shoshana: 'Shoshana שושנה', rikki: 'Ricki Riki ריקי', daphna: 'Dafna דפנה', shlomo: 'שלמה', abie: 'אייבי', racheli: 'Racheli רחלי', 'esther-bender': 'אסתר', 'shimshon-bender': 'Simon שמשון', sidney: 'Sydney' }; D.people.forEach((p) => { p.al = AL[p.id] || ''; });
    return recHits.concat(D.people.map((p) => ({ p, chart: inChart.has(p.id), hay: fold([p.name, p.short, p.also, p.name_he, p.title, p.place, p.relation, p.spouse_name, p.al, (p.hyd || p.memorial) ? 'הי״ד hyd holocaust' : '', p.rb ? 'rabbi' : ''].filter(Boolean).join(' | ')), nm: fold(p.name + ' ' + (p.name_he || '') + ' ' + p.al) })));
  };
  const yr = (s) => { const m = /(\d{4})/.exec(s || ''); return m ? m[1] : ''; };
  const meta = (p) => {
    if (p.id === 'henny') return 'Henny Frankel, née Bender';
    if (p.rec) return (isHe() ? 'הקלטה · ' : 'Recording · ') + p.rec.m;
    if (p.living) { const b = (p.rel || '').split(' · '); return (b.find((x) => /Henny’s|Elimelech’s/.test(x)) || b[0]).replace(/^Daughter of Elimelech and Roiza$/, 'Bobby').replace(/^Daughter of Henny and Sidney$/, 'Bobby’s daughter').replace('Henny’s', 'Bobby’s'); }
    const d = p.chart_dates || [yr(p.born) && 'b. ' + yr(p.born), yr(p.died) && 'd. ' + yr(p.died)].filter(Boolean).join(' · ');
    return [d, p.erel ? p.erel.split(' · ')[0].replace('Bobby’s ', 'Her ') : (/CONFLICT|NOT a|\bper\b|Geni/.test(p.relation || '') ? '' : (p.relation || '').split(/ \(|; |\. /)[0])].filter(Boolean).join(' · ');
  };
  const run = () => {
    if (!window.FAMILY_CHART) { loadChartData(); index = []; } else if (!index || !index.length) index = build();
    const terms = fold(q.value).split(/\s+/).filter(Boolean);
    out.textContent = '';
    if (!terms.length) { $('#search-more').textContent = ''; $('#sr-ph').hidden = false; $('.sr-hint').hidden = false; const pre = ['henny','elimelech','roiza','rikki','daphna','shimshon-bender','esther-bender']; const by = {}; (index || []).forEach((x) => { by[x.p.id] = x; }); draw(pre.map((i) => by[i]).filter(Boolean)); return; }
    $('.sr-hint').hidden = true;
    const hits = index.filter((x) => terms.every((t) => x.hay.includes(t)))
      .map((x) => ({ ...x, score: (x.nm.startsWith(terms[0]) ? 4 : 0) + (x.nm.includes(terms[0]) ? 2 : 0) + (x.chart && !x.p.deep ? 1 : 0) + (x.p.rb ? 0.1 : 0) + (x.p.living || ['elimelech','roiza'].includes(x.p.id) ? 5 : 0) }))
      .sort((a, b) => b.score - a.score || a.p.name.localeCompare(b.p.name)).slice(0, window.siteFind && !window.siteFind.all ? 4 : 50); const more = window.siteFind ? window.siteFind(terms, index.filter((x) => terms.every((t) => x.hay.includes(t))).length) : 0; $('#sr-ph').hidden = !hits.length;
    if (!index.length && !window.FAMILY_CHART && !more) { const li = document.createElement('li'); li.className = 'sr-none'; li.textContent = isHe() ? 'טוען…' : 'Loading…'; out.appendChild(li); return; }
    if (!hits.length && more) return;
    if (!hits.length) { const li = document.createElement('li'); li.className = 'sr-none'; li.textContent = isHe() ? 'לא נמצא דבר. נסו מילה אחרת.' : 'Nothing found. Try another word.'; out.appendChild(li); return; }
    draw(hits);
  };
  const draw = (hits) => {
    hits.forEach(({ p, chart }, i) => {
      const li = document.createElement('li'); li.setAttribute('role', 'option');
      const b = document.createElement('button'); b.type = 'button'; b.className = 'sr-item' + (p.rb ? ' is-rb' : '') + (p.hyd || p.memorial ? ' is-hyd' : '');
      b.innerHTML = '<span class="sr-av"></span><span class="sr-t"><span class="sr-n"></span><span class="sr-m"></span></span><bdi class="he sr-he" lang="he" dir="rtl"></bdi>';
      b.querySelector('.sr-av').textContent = p.rec ? '♪' : (({ henny: 'B', elimelech: 'M' })[p.id] || p.name.replace(/^(R[’']|Rabbi|Rav|the)\s+/i, '')[0] || '?').toUpperCase();
      b.querySelector('.sr-n').textContent = (['henny','elimelech','roiza'].includes(p.id) && p.short ? p.short : p.name) + ((p.hyd || p.memorial) ? ' הי״ד' : '');
      b.querySelector('.sr-m').textContent = meta(p) + (chart || p.rec ? '' : (meta(p) ? ' · ' : '') + 'wider family');
      b.querySelector('.sr-he').textContent = p.name_he || '';
      b.addEventListener('click', () => { dlg.close(); if (p.rec) { location.href = 'archive#rec-' + p.id; return; } if (window.benderFocus) window.benderFocus(p.id); else if (window.benderShowPerson) window.benderShowPerson(p.id); else location.href = 'tree#p/' + p.id; });
      li.appendChild(b); out.appendChild(li);
    });
  };
  if (dlg && typeof dlg.showModal === 'function') {
    $$('[data-open-search]').forEach((b) => b.addEventListener('click', () => { loadChartData(); dlg.showModal(); q.value = ''; run(); setTimeout(() => q.focus(), 30); }));
    q.addEventListener('input', run);
    q.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); out.querySelector('.sr-item')?.click(); } });
    $('.sr-close', dlg).addEventListener('click', () => dlg.close());
    dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });
    document.addEventListener('keydown', (e) => { if ((e.key === '/' || (e.key === 'k' && (e.metaKey || e.ctrlKey))) && !/INPUT|TEXTAREA/.test(document.activeElement?.tagName || '') && !dlg.open) { e.preventDefault(); $('[data-open-search]').click(); } });
  } else $$('[data-open-search]').forEach((b) => { b.hidden = true; });

  // ---------- rabbis filter ----------
  const rb = $('#rabbis');
  if (rb) {
    const state = { group: 'all', era: 'all' };
    const apply = () => {
      let shown = 0;
      $$('.rb-group', rb).forEach((g) => {
        let n = 0;
        $$('.rb-card', g).forEach((c) => { const ok = (state.group === 'all' || c.dataset.group === state.group) && (state.era === 'all' || c.dataset.era === state.era); c.hidden = !ok; if (ok) { n++; c.classList.add('in'); } });
        g.hidden = !n; shown += n;
      });
      $('.rb-empty', rb).hidden = !!shown;
    };
    $$('.rb-filter .chips', rb).forEach((row) => row.addEventListener('click', (e) => {
      const b = e.target.closest('.chip'); if (!b) return;
      $$('.chip', row).forEach((x) => x.setAttribute('aria-pressed', x === b ? 'true' : 'false'));
      state[row.dataset.filter] = b.dataset.v; apply();
    }));
  }

  // ---------- timeline: era chips jump; the chip of the era in view lights up ----------
  const tl = $('.tl-chips');
  if (tl) {
    tl.addEventListener('click', (e) => { const b = e.target.closest('[data-era]'); if (b) document.getElementById('era-' + b.dataset.era)?.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' }); });
    if ('IntersectionObserver' in window) {
      const io = new IntersectionObserver((es) => es.forEach((e) => {
        if (!e.isIntersecting) return; const id = e.target.dataset.era;
        $$('.chip', tl).forEach((c) => c.classList.toggle('on', c.dataset.era === id));
        $$('.tl-seg').forEach((s) => s.classList.toggle('on', s.classList.contains('tl-' + id)));
        const on = $(`.chip[data-era="${id}"]`, tl); if (on) tl.scrollTo({ left: tl.scrollLeft + on.getBoundingClientRect().left - tl.getBoundingClientRect().left - 8, behavior: reduce ? 'auto' : 'smooth' });
      }), { rootMargin: '-30% 0px -60% 0px' });
      $$('.timeline > li').forEach((li) => io.observe(li));
    }
  }

  // ---------- "Show on the map" (map page): load the map if needed, scroll to it, open the town ----------
  document.addEventListener('click', (e) => {
    const b = e.target.closest('.town-go'); if (!b) return;
    const el = $('#family-map'); if (!el) return;
    el.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'center' });
    if (window.benderMapFocus) window.benderMapFocus(b.dataset.town);
    else { window.benderMapPending = b.dataset.town; el.querySelector('.map-load')?.click(); }
  });

  // ---------- map: loads Leaflet (self-hosted) only when the section comes near ----------
  const mapEl = $('#family-map');
  if (mapEl) {
    let loading = false;
    const load = () => {
      if (loading) return; loading = true; mapEl.classList.add('loading');
      const add = (tag, attrs) => new Promise((res, rej) => { const el = document.createElement(tag); Object.assign(el, attrs); el.onload = res; el.onerror = rej; document.head.appendChild(el); });
      Promise.all([add('link', { rel: 'stylesheet', href: '../assets/vendor/leaflet/leaflet.css' }), add('script', { src: '../assets/vendor/leaflet/leaflet.js' }), add('script', { src: 'places-data.js' })])
        .then(() => add('script', { src: 'map.js' }))
        .catch(() => { mapEl.classList.remove('loading'); loading = false; toast('The map could not load. Check the connection and try again.'); });
    };
    mapEl.querySelector('.map-load')?.addEventListener('click', load);
    if ('IntersectionObserver' in window) {
      const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { load(); io.disconnect(); } }, { rootMargin: '300px 0px' });
      io.observe(mapEl);
    }
  }


  // ---------- documents archive filters (family × kind) ----------
  const ar = $('#doc-archive');
  if (ar) {
    const st = { fam: 'all', type: 'all' };
    const items = $$('.ar-item', ar), groups = $$('.ar-group', ar), countEl = $('.ar-count', ar), empty = $('.ar-empty', ar);
    $$('.ar-filter .chips', ar).forEach((row) => row.addEventListener('click', (e) => {
      const b = e.target.closest('.chip'); if (!b) return;
      st[row.dataset.af] = b.dataset.v;
      $$('.chip', row).forEach((c) => c.setAttribute('aria-pressed', String(c === b)));
      let n = 0;
      items.forEach((it) => { const ok = (st.fam === 'all' || it.dataset.fam === st.fam) && (st.type === 'all' || it.dataset.type === st.type); it.hidden = !ok; if (ok) n++; });
      groups.forEach((g) => { g.hidden = !$$('.ar-item', g).some((it) => !it.hidden); });
      countEl.textContent = isHe() ? (n === 1 ? 'מסמך אחד' : n + ' מסמכים') : n + (n === 1 ? ' document' : ' documents'); empty.hidden = n > 0;
    }));
  }


  // ---------- recordings: each recording is a row of plain .m4a parts (about 1.5–2.5 min each) played one after another
  // through the card's single <audio>; one continuous timeline over all parts; chapter and transcript times map to
  // (part, offset); one recording plays at a time. The host answers byte-range requests with the whole file (200), which
  // iPhones refuse for media, so each part is fetched whole and played from a blob: URL (the browser serves ranges itself);
  // the next part is fetched before the boundary. The first tap plays a tiny silent clip so iOS lets the element play on. ----------
  const recs = $$('.rec');
  if (recs.length) {
    const SILENT = 'data:audio/wav;base64,UklGRmQGAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YUAGAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA';
    const fmt = (s) => { s = Math.max(0, Math.floor(s)); const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = String(s % 60).padStart(2, '0'); return h ? `${h}:${String(m).padStart(2, '0')}:${x}` : `${m}:${x}`; };
    const he = () => document.documentElement.dataset.lang === 'he';
    const all = [];
    const mkPlayer = (r) => {
      const box = $('.rp', r); if (!box) return null;
      const au = $('audio', box), btn = $('.rp-play', box), bar = $('.rp-bar', box), cur = $('.rp-cur', box), msg = $('.rp-msg', box);
      const base = box.dataset.base, parts = box.dataset.parts.split(',').map((d, k) => ['part-' + String(k).padStart(2, '0') + '.m4a', +d]);
      const offs = []; let total = 0; for (const p of parts) { offs.push(total); total += p[1]; }
      const chs = $$('.rec-ch button', r).map((b) => [Number(b.dataset.t), b]);
      let idx = -1, srcIdx = -1, pend = null, wantGo = false, tok = 0, dragging = false, lastCh = null, unlocked = false, ended = false;
      const blobs = new Map();
      const getPart = (k) => {
        if (!blobs.has(k)) blobs.set(k, fetch(base + parts[k][0]).then((res) => { if (!res.ok) throw new Error('HTTP ' + res.status); return res.blob(); })
          .then((b) => URL.createObjectURL(new Blob([b], { type: 'audio/mp4' }))).catch((e) => { blobs.delete(k); throw e; }));
        return blobs.get(k);
      };
      const prune = (k) => { for (const [j, p] of blobs) if (j < k - 1 || j > k + 1) { blobs.delete(j); p.then((u) => URL.revokeObjectURL(u), () => {}); } };
      const now = () => (idx < 0 ? Number(box.dataset.resume) || 0 : srcIdx === idx ? offs[idx] + (au.currentTime || 0) : offs[idx] + (pend || 0));
      const partAt = (t) => { let k = 0; while (k < parts.length - 1 && t >= offs[k + 1] - 0.05) k++; return k; };
      const show = (t) => { if (!msg) return; msg.hidden = !t; msg.textContent = t || ''; };
      const play = () => { const p = au.play(); if (p && p.catch) p.catch((e) => { if (e && e.name === 'NotAllowedError') { box.classList.remove('playing', 'buffering'); show(he() ? 'הקישו על ההשמעה כדי להמשיך.' : 'Tap play to continue.'); } }); };
      const unlock = () => { if (unlocked) return; unlocked = true; srcIdx = -1; au.src = SILENT; const p = au.play(); if (p && p.catch) p.catch(() => {}); };
      const paint = (t) => { if (!dragging) bar.value = t; cur.textContent = fmt(t);
        let c = null; for (const [ct, b] of chs) if (t + 0.5 >= ct) c = b;
        if (c !== lastCh) { lastCh?.classList.remove('now'); c?.classList.add('now'); lastCh = c; } };
      const fail = (k, off) => { box.classList.remove('playing', 'buffering'); btn.setAttribute('aria-label', 'Play'); show(he() ? 'החלק הזה לא נטען. הקישו על ההשמעה כדי לנסות שוב.' : 'This part did not load. Tap play to try again.'); box.dataset.resume = offs[k] + off; idx = -1; srcIdx = -1; };
      const load = (k, off, go, user) => {
        show(''); ended = false;
        if (go && user) unlock();
        if (k === srcIdx && idx === k) {
          if (au.readyState >= 1) { try { au.currentTime = off; } catch (_) { pend = off; } } else pend = off;
          if (go) play(); paint(offs[k] + off); return;
        }
        const t = ++tok; idx = k; pend = off; wantGo = go; box.classList.add('buffering'); paint(offs[k] + off);
        getPart(k).then((url) => {
          if (t !== tok) return;
          srcIdx = k; au.src = url; au.load();
          if (wantGo) play();
          prune(k);
        }, () => { if (t === tok) fail(k, off); });
      };
      const seek = (t, go, user) => { t = Math.min(Math.max(0, t), total - 0.3); const k = partAt(t); load(k, Math.max(0, t - offs[k]), go, user); };
      au.addEventListener('loadedmetadata', () => { if (srcIdx < 0) return; if (pend != null && pend > 0.05) { try { au.currentTime = pend; } catch (_) {} } pend = null; });
      au.addEventListener('canplay', () => { if (srcIdx >= 0) box.classList.remove('buffering'); });
      au.addEventListener('timeupdate', () => {
        if (srcIdx < 0 || srcIdx !== idx) return;
        paint(now());
        if (idx + 1 < parts.length && au.duration && au.duration - au.currentTime < 25) getPart(idx + 1).catch(() => {});
      });
      au.addEventListener('ended', () => {
        if (srcIdx < 0) return; // the silent clip
        if (idx < parts.length - 1) load(idx + 1, 0, true, false);
        else { box.classList.remove('playing'); btn.setAttribute('aria-label', 'Play'); paint(total); ended = true; }
      });
      au.addEventListener('play', () => { if (srcIdx < 0) return; all.forEach((o) => { if (o.au !== au && !o.au.paused) o.au.pause(); }); });
      au.addEventListener('playing', () => { if (srcIdx < 0) return; box.classList.add('playing'); box.classList.remove('buffering'); btn.setAttribute('aria-label', 'Pause'); show(''); });
      au.addEventListener('pause', () => { if (srcIdx < 0 || au.ended) return; box.classList.remove('playing'); btn.setAttribute('aria-label', 'Play'); });
      au.addEventListener('waiting', () => { if (srcIdx >= 0) box.classList.add('buffering'); });
      au.addEventListener('error', () => { if (srcIdx < 0) return; const k = srcIdx; blobs.delete(k); fail(k, au.currentTime || 0); });
      btn.addEventListener('click', () => {
        if (ended) { seek(0, true, true); return; }
        if (idx < 0) { seek(Number(box.dataset.resume) || Number(bar.value) || 0, true, true); return; }
        if (srcIdx !== idx) { wantGo = !wantGo; unlock(); box.classList.toggle('playing', wantGo); return; } // still fetching
        if (au.paused) { unlock(); play(); } else au.pause();
      });
      bar.addEventListener('input', () => { dragging = true; cur.textContent = fmt(+bar.value); });
      bar.addEventListener('change', () => {
        dragging = false; const v = +bar.value;
        if (idx < 0) { box.dataset.resume = v; paint(v); return; }
        seek(v, srcIdx === idx ? !au.paused : wantGo, true);
      });
      $$('.rp-skip', box).forEach((b) => b.addEventListener('click', () => {
        const t = Math.max(0, Math.min(total, (ended ? total : now()) + Number(b.dataset.d)));
        if (idx < 0 || ended) { box.dataset.resume = t; idx = -1; ended = false; paint(t); return; }
        seek(t, srcIdx === idx ? !au.paused : wantGo, true);
      }));
      const P = { r, au, seek: (t, go) => seek(t, go, true), now, parts, offs, total, get idx() { return idx; } };
      all.push(P); r._player = P; return P;
    };
    recs.forEach(mkPlayer);
    window.benderPlayers = all; // for checks
    recs.forEach((r) => r.addEventListener('click', (e) => {
      const b = e.target.closest('button.seek'); if (!b || !r._player) return;
      r._player.seek(Number(b.dataset.t) || 0, true);
      if (b.classList.contains('ts')) { $$('.tp.now', r).forEach((p) => p.classList.remove('now')); b.closest('.tp').classList.add('now'); }
    }));
  }


  // ---------- Dear Bobby: quote play buttons drive a small dock player (the same Recordings player, one per recording) ----------
  const dock = $('#bb-dock');
  if (dock) {
    const minis = $$('.rec-mini', dock);
    const showMini = (id) => { dock.hidden = false; document.body.classList.add('has-dock'); minis.forEach((m) => { m.hidden = m.dataset.rec !== id; }); return minis.find((m) => m.dataset.rec === id); };
    document.addEventListener('click', (e) => {
      const b = e.target.closest('button.qplay'); if (!b) return;
      const m = showMini(b.dataset.qrec); if (!m || !m._player) return;
      m._player.seek(Number(b.dataset.t) || 0, true);
      $$('.qplay.now').forEach((x) => x.classList.remove('now')); b.classList.add('now');
    });
    $('.bb-dock-x', dock).addEventListener('click', () => { minis.forEach((m) => { if (m._player) m._player.au.pause(); }); dock.hidden = true; document.body.classList.remove('has-dock'); $$('.qplay.now').forEach((x) => x.classList.remove('now')); });
  }

  // ---------- Dear Bobby slideshow: auto-advance, tap/swipe, pause, full screen (CSS fallback where the element API is missing, e.g. iPhone), optional music ----------
  const ss = $('#ss');
  if (ss) {
    const slides = $$('.ss-slide', ss), dots = $$('.ss-dot', ss), n = $('.ss-n', ss), pauseB = $('.ss-pause', ss), fsB = $('.ss-fs', ss), musB = $('.ss-music', ss);
    const iv = Number(ss.dataset.interval) || 6000, reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let i = 0, timer = null, playing = !reduce, mus = null;
    const load = (k) => { const sl = slides[k]; if (!sl) return; const im = $('img', sl); if (im && im.dataset.src) { if (im.dataset.srcset) { im.srcset = im.dataset.srcset; im.removeAttribute('data-srcset'); } im.src = im.dataset.src; im.removeAttribute('data-src'); } if (sl.dataset.bg) { sl.style.setProperty('--bg', `url('${sl.dataset.bg}')`); sl.removeAttribute('data-bg'); } };
    const go = (k) => {
      i = (k + slides.length) % slides.length;
      slides.forEach((s, j) => { s.classList.toggle('on', j === i); s.setAttribute('aria-hidden', j === i ? 'false' : 'true'); });
      dots.forEach((d, j) => d.classList.toggle('on', j === i)); n.textContent = i + 1;
      load(i); load((i + 1) % slides.length);
      if (playing) arm();
    };
    const arm = () => { clearTimeout(timer); timer = setTimeout(() => go(i + 1), iv); };
    const setPlay = (p) => { playing = p; ss.classList.toggle('paused', !p); pauseB.setAttribute('aria-label', p ? 'Pause' : 'Play'); if (p) arm(); else clearTimeout(timer); };
    $('.ss-prev', ss).addEventListener('click', () => go(i - 1));
    $('.ss-next', ss).addEventListener('click', () => go(i + 1));
    pauseB.addEventListener('click', () => setPlay(!playing));
    dots.forEach((d) => d.addEventListener('click', () => go(Number(d.dataset.i))));
    ss.addEventListener('keydown', (e) => { if (e.key === 'ArrowLeft') go(i - 1); else if (e.key === 'ArrowRight') go(i + 1); else if (e.key === ' ') { e.preventDefault(); setPlay(!playing); } else if (e.key === 'Escape' && ss.classList.contains('fs')) toggleFs(); });
    const stage = $('.ss-stage', ss);
    let x0 = null, y0 = 0, t0 = 0, lastTouch = 0;
    stage.addEventListener('touchstart', (e) => { if (e.touches.length !== 1) { x0 = null; return; } x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; t0 = Date.now(); }, { passive: true });
    stage.addEventListener('touchend', (e) => {
      lastTouch = Date.now(); if (x0 === null) return; const dx = e.changedTouches[0].clientX - x0, dy = e.changedTouches[0].clientY - y0; x0 = null;
      if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) && Date.now() - t0 < 700) go(dx < 0 ? (document.documentElement.dir === 'rtl' ? i - 1 : i + 1) : (document.documentElement.dir === 'rtl' ? i + 1 : i - 1));
      else if (Math.abs(dx) < 10 && Math.abs(dy) < 10) setPlay(!playing);
    });
    stage.addEventListener('click', () => { if (Date.now() - lastTouch > 800) setPlay(!playing); });
    const native = !!(ss.requestFullscreen || ss.webkitRequestFullscreen);
    const toggleFs = () => {
      const on = document.fullscreenElement || document.webkitFullscreenElement || ss.classList.contains('fs');
      if (on) { if (document.fullscreenElement) document.exitFullscreen(); else if (document.webkitFullscreenElement) document.webkitExitFullscreen(); ss.classList.remove('fs'); document.body.classList.remove('ss-lock'); return; }
      const req = ss.requestFullscreen || ss.webkitRequestFullscreen;
      if (native) { try { const p = req.call(ss); if (p && p.catch) p.catch(() => { ss.classList.add('fs'); document.body.classList.add('ss-lock'); }); } catch (_) { ss.classList.add('fs'); document.body.classList.add('ss-lock'); } }
      else { ss.classList.add('fs'); document.body.classList.add('ss-lock'); }
    };
    fsB.addEventListener('click', toggleFs);
    const fsChange = () => ss.classList.toggle('fs-native', !!(document.fullscreenElement || document.webkitFullscreenElement));
    document.addEventListener('fullscreenchange', fsChange); document.addEventListener('webkitfullscreenchange', fsChange);
    if (musB && ss.dataset.music) musB.addEventListener('click', () => {
      if (!mus) { mus = new Audio(ss.dataset.music); mus.loop = true; }
      if (mus.paused) { mus.play().catch(() => {}); musB.classList.add('on'); } else { mus.pause(); musB.classList.remove('on'); }
    });
    document.addEventListener('visibilitychange', () => { if (document.hidden) clearTimeout(timer); else if (playing) arm(); });
    ss.classList.toggle('paused', !playing);
    window.benderSlideshow = { go, get i() { return i; }, get playing() { return playing; }, setPlay };
    load(0); load(1); if (playing) arm();
  }

  // ---------- photo viewer for photos and documents (4 Nov 2026 format pass; the links still open the picture without JavaScript) ----------
  // Full screen; ‹ › buttons, arrow keys, Home/End and a sideways swipe go through the gallery the photo belongs to; Esc, the
  // Close button or a tap beside the picture closes it and focus goes back to the photo that opened it. Neighbours preload.
  const lb = $('.lightbox');
  if (lb && typeof lb.showModal === 'function') {
    const all = $$('a.lb'), img = $('img', lb), cap = $('.lb-cap', lb), cnt = $('.lb-count', lb), stage = $('.lb-stage', lb);
    let i = 0, links = all, opener = null;
    const he = () => html.dataset.lang === 'he';
    const labels = () => {
      $('.lb-prev', lb).setAttribute('aria-label', he() ? 'התמונה הבאה' : 'Previous photo');
      $('.lb-next', lb).setAttribute('aria-label', he() ? 'התמונה הקודמת' : 'Next photo');
      $('.lb-close', lb).setAttribute('aria-label', he() ? 'סגירת מציג התמונות' : 'Close the photo viewer');
      lb.setAttribute('aria-label', he() ? 'מציג התמונות' : 'Photo viewer');
    };
    // each gallery marked data-lbset (Documents, Family photos) goes through its own visible items only
    const setFor = (a) => { const s = a.closest('[data-lbset]'); return s ? $$('a.lb', s).filter((x) => !x.closest('[hidden]')) : all.filter((x) => !x.closest('[data-lbset]')); };
    const pre = (n) => { const a = links[(n + links.length) % links.length]; if (a) { const im = new Image(); im.src = a.getAttribute('href'); } };
    const show = (n) => {
      i = (n + links.length) % links.length; const a = links[i];
      lb.classList.remove('zoomed'); img.classList.add('fading');
      img.onload = () => img.classList.remove('fading');
      img.src = a.getAttribute('href'); img.alt = a.querySelector('img')?.alt || '';
      { const fc = a.closest('figure')?.querySelector('figcaption'), hs = he() && fc && fc.querySelector('.l-he'); cap.textContent = hs ? hs.textContent : (a.dataset.caption || fc?.textContent || ''); cap.dir = cnt.dir = hs ? 'rtl' : (he() ? 'auto' : 'ltr'); if (he()) cnt.dir = 'rtl'; }
      cnt.textContent = links.length > 1 ? (he() ? `${i + 1} מתוך ${links.length}` : `${i + 1} of ${links.length}`) : '';
      lb.classList.toggle('single', links.length < 2);
      if (links.length > 1) { pre(i + 1); pre(i - 1); }
    };
    all.forEach((a) => a.addEventListener('click', (e) => {
      if (e.metaKey || e.ctrlKey || e.shiftKey) return;
      e.preventDefault(); opener = a; links = setFor(a); labels(); show(Math.max(0, links.indexOf(a)));
      lb.showModal(); html.classList.add('lb-on'); $('.lb-close', lb).focus({ preventScroll: true });
    }));
    $('.lb-close', lb).addEventListener('click', () => lb.close());
    $('.lb-prev', lb).addEventListener('click', () => show(i - (he() ? -1 : 1)));
    $('.lb-next', lb).addEventListener('click', () => show(i + (he() ? -1 : 1)));
    img.addEventListener('click', () => lb.classList.toggle('zoomed'));
    lb.addEventListener('click', (e) => { if (e.target === lb || e.target === stage || e.target.tagName === 'FIGURE') lb.close(); });
    lb.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowLeft') { e.preventDefault(); show(i - (he() ? -1 : 1)); }
      else if (e.key === 'ArrowRight') { e.preventDefault(); show(i + (he() ? -1 : 1)); }
      else if (e.key === 'Home') { e.preventDefault(); show(0); }
      else if (e.key === 'End') { e.preventDefault(); show(links.length - 1); }
    });
    let x0 = null, y0 = 0, t0 = 0;
    lb.addEventListener('touchstart', (e) => { x0 = e.touches.length === 1 && !lb.classList.contains('zoomed') ? e.touches[0].clientX : null; y0 = e.touches[0]?.clientY || 0; t0 = Date.now(); }, { passive: true });
    lb.addEventListener('touchend', (e) => { if (x0 === null) return; const dx = e.changedTouches[0].clientX - x0, dy = e.changedTouches[0].clientY - y0; x0 = null; if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) && Date.now() - t0 < 800) show((dx > 0) !== he() ? i - 1 : i + 1); });
    lb.addEventListener('close', () => {
      img.removeAttribute('src'); lb.classList.remove('zoomed'); html.classList.remove('lb-on');
      if (opener && opener.isConnected) opener.focus({ preventScroll: true }); opener = null;
    });
    window.benderViewer = { get i() { return i; }, get n() { return links.length; }, show };
  }
})();

// back to top (2 Nov 2026; refined 4 Nov 2026): on long pages, after about one and a half screens of scrolling; bottom corner on the
// end side (left in Hebrew); smooth unless the reader asked for reduced motion; focus goes to the top of the page
(() => {
  const btn = document.getElementById('to-top'); if (!btn) return;
  // on a phone it shows only while the reader scrolls back up (or at the very end), so it never sits over the text being read
  let tick = false, lastY = scrollY, up = false;
  const upd = () => {
    tick = false; const y = scrollY, d = document.documentElement;
    if (Math.abs(y - lastY) > 6) { up = y < lastY; lastY = y; }
    const long = d.scrollHeight > innerHeight * 3, past = y > innerHeight * 1.5, wide = innerWidth >= 1200, end = y + innerHeight > d.scrollHeight - 160;
    btn.hidden = !(long && past && (wide || up || end));
  };
  addEventListener('scroll', () => { if (!tick) { tick = true; requestAnimationFrame(upd); } }, { passive: true });
  addEventListener('resize', upd); upd();
  btn.addEventListener('click', () => { scrollTo({ top: 0, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); const m = document.getElementById('main'); if (m) { m.setAttribute('tabindex', '-1'); m.focus({ preventScroll: true }); } });
  const lt = document.getElementById('lang-toggle');
  const lab = () => { const t = document.documentElement.dataset.lang === 'he' ? 'חזרה לראש הדף' : 'Back to the top'; btn.setAttribute('aria-label', t); btn.title = t; };
  lab(); lt && lt.addEventListener('click', () => setTimeout(lab, 0));
})();

// transcripts (4 Nov 2026 format pass): "Read the transcript" is closed at first; the transcript is fetched from its own small page
// the first time it is opened. A link to #rec-<id>-transcript or to a chapter inside it (#tr-<id>-<n>) opens it and lands there.
(() => {
  const dets = [...document.querySelectorAll('details.rec-tr[data-tr]')]; if (!dets.length) return;
  const load = (d) => {
    if (d._trP) return d._trP;
    const box = d.querySelector('.tr'), url = d.dataset.tr;
    const he = document.documentElement.dataset.lang === 'he';
    box.setAttribute('aria-busy', 'true');
    const st = box.querySelector('.tr-load'); if (st) st.textContent = he ? 'טוען את התמליל…' : 'Loading the transcript…';
    const get = (u) => fetch(u).then((r) => { if (!r.ok) throw new Error(r.status); return r.text(); });
    d._trP = get(url).catch(() => get(url + '.html')).then((t) => {
      const doc = new DOMParser().parseFromString(t, 'text/html'), src = doc.querySelector('.tr');
      if (!src) throw new Error('no transcript');
      box.innerHTML = src.innerHTML; box.removeAttribute('aria-busy'); d.classList.add('tr-ready');
    }).catch(() => {
      d._trP = null; box.removeAttribute('aria-busy');
      box.innerHTML = `<p class="tr-load small">${he ? 'התמליל לא נטען. ' : 'The transcript did not load. '}<a href="${url}">${he ? 'פתיחה בדף נפרד' : 'Open it on its own page'}</a></p>`;
    });
    return d._trP;
  };
  dets.forEach((d) => d.addEventListener('toggle', () => { if (d.open) load(d); }));
  const recOf = (id) => { let m = /^rec-(.+)-transcript$/.exec(id); if (m) return m[1]; m = /^tr-(.+)-\d+$/.exec(id); return m ? m[1] : null; };
  const go = (h) => {
    let id; try { id = decodeURIComponent((h || '').slice(1)); } catch (_) { return; }
    const rec = recOf(id); if (!rec) return;
    const d = document.getElementById('rec-' + rec + '-transcript'); if (!d) return;
    d.open = true;
    load(d).then(() => {
      const el = document.getElementById(id) || d, box = d.querySelector('.tr');
      const smooth = !matchMedia('(prefers-reduced-motion: reduce)').matches;
      d.scrollIntoView({ block: 'start', behavior: 'auto' });
      if (el !== d && box) box.scrollTop = el.offsetTop - box.offsetTop - 8;
      d.querySelector('summary')?.focus({ preventScroll: true });
      void smooth;
    });
  };
  if (location.hash) setTimeout(() => go(location.hash), 0);
  addEventListener('hashchange', () => go(location.hash));
  document.addEventListener('click', (e) => { const a = e.target.closest('a[href*="#"]'); if (!a) return; const h = a.getAttribute('href'); const k = h.indexOf('#'); if (k > 0 && !/^stories(\.html)?$/.test(h.slice(0, k))) return; const id = h.slice(k + 1); if (recOf(id) && document.getElementById('rec-' + recOf(id) + '-transcript')) { e.preventDefault(); history.pushState(null, '', '#' + id); go('#' + id); } });
  window.benderTranscript = { load, go };
})();


// calm pass (4 Nov 2026): layered lists. A list marked .ml / .ml-tl / .mlp shows its first entries (CSS, only under html.js);
// this adds one “Show N more” button after it, opens it when a link or Find a person points inside it, and opens all for print.
(() => {
  const he = () => document.documentElement.dataset.lang === 'he';
  const lists = [...document.querySelectorAll('#main .ml, #main .ml-tl, #main .mlp')];
  if (!lists.length) return;
  const T = { more: ['Show {n} more', 'הצגת עוד {n}'], less: ['Show fewer', 'הצגת פחות'], rest: ['Read the rest', 'להמשך הקריאה'] };
  const span = (en, hb) => `<span class="l-en">${en}</span><span class="l-he" lang="he" dir="rtl">${hb}</span>`;
  let uid = 0;
  const hiddenKids = (l) => [...l.children].filter((c) => c.tagName !== 'BUTTON' && getComputedStyle(c).display === 'none');
  const setOpen = (l, on) => {
    l.classList.toggle('ml-open', on);
    const b = l._mlBtn; if (!b) return;
    b.setAttribute('aria-expanded', on ? 'true' : 'false');
    b.innerHTML = on ? span(T.less[0], T.less[1]) : b._closedHtml;
  };
  lists.forEach((l) => {
    const n = hiddenKids(l).length; if (!n) return;
    if (!l.id) l.id = 'ml-' + (++uid);
    const b = document.createElement('button'); b.type = 'button'; b.className = 'ml-btn'; b.setAttribute('aria-controls', l.id); b.setAttribute('aria-expanded', 'false');
    const isP = l.classList.contains('mlp');
    b._closedHtml = isP ? span(T.rest[0], T.rest[1])
      : l.dataset.morePlain && l.classList.contains('st-group') ? span(`${l.dataset.moreEn} <span class="ml-n">(${n})</span>`, `${l.dataset.moreHe} <span class="ml-n">(${n})</span>`)
      : l.dataset.morePlain ? span(l.dataset.moreEn, l.dataset.moreHe)
      : l.dataset.moreEn ? span(`${l.dataset.moreEn} <span class="ml-n">(${n} more)</span>`, `${l.dataset.moreHe} <span class="ml-n">(עוד ${n})</span>`)
      : span(T.more[0].replace('{n}', n), T.more[1].replace('{n}', n));
    b.innerHTML = b._closedHtml; l._mlBtn = b;
    if (isP || l.classList.contains('r-body') || l.classList.contains('gn-card')) l.appendChild(b); else l.after(b);
    b.addEventListener('click', () => {
      const on = !l.classList.contains('ml-open'); setOpen(l, on);
      if (!on) { const r = l.getBoundingClientRect(); if (r.top < 0) l.scrollIntoView({ block: 'start' }); b.focus({ preventScroll: true }); }
    });
  });
  // the rabbis' and the timeline's own filters show every match: a list someone filters is opened first
  document.querySelectorAll('#main .rb-filter, #main .tl-chips').forEach((f) => f.addEventListener('click', (e) => {
    if (!e.target.closest('button,a')) return;
    const sec = f.closest('section') || document; sec.querySelectorAll('.ml, .ml-tl').forEach((l) => setOpen(l, true));
  }, true));
  // a link (or a search result) that lands inside a folded list or a closed <details> opens it, then goes there
  const reveal = (el) => {
    let changed = false;
    for (let x = el; x && x !== document.body; x = x.parentElement) {
      if (x.tagName === 'DETAILS' && !x.open && !(el.closest('summary') && el.closest('details') === x)) { x.open = true; changed = true; }
      if ((x.classList.contains('ml') || x.classList.contains('ml-tl') || x.classList.contains('mlp')) && !x.classList.contains('ml-open')) { setOpen(x, true); changed = true; }
    }
    return changed;
  };
  const go = (h, smooth) => {
    let id; try { id = decodeURIComponent((h || '').slice(1)); } catch (_) { return; }
    if (!id || /^(p|path|line)\//.test(id)) return;
    const el = document.getElementById(id); if (!el) return;
    if (reveal(el) || smooth === 'force') requestAnimationFrame(() => el.scrollIntoView({ block: 'start' }));
  };
  if (location.hash) { go(location.hash); setTimeout(() => go(location.hash), 350); }
  addEventListener('hashchange', () => go(location.hash, 'force'));
  document.addEventListener('click', (e) => { const a = e.target.closest('a[href^="#"]'); if (!a) return; const id = a.getAttribute('href').slice(1); const el = id && document.getElementById(id); if (el && reveal(el)) { e.preventDefault(); history.pushState(null, '', '#' + id); requestAnimationFrame(() => el.scrollIntoView({ block: 'start' })); } }, true);
  window.benderReveal = reveal;
  addEventListener('beforeprint', () => lists.forEach((l) => { if (!l.classList.contains('ml-open')) { l.dataset.printOpened = '1'; setOpen(l, true); } }));
  addEventListener('afterprint', () => lists.forEach((l) => { if (l.dataset.printOpened) { delete l.dataset.printOpened; setOpen(l, false); } }));
  void he;
})();

/* Roots (6 Nov 2026; openness pass 11 Nov 2026): every chapter shows its first paragraph; “Read more” (<details class="r-full">)
   shows the rest. A link to a chapter (#roots-…, the contents list, “Next”) opens it; “Show less ↑” closes it and returns to its head.
   Browser Find opens a closed <details> by itself; print opens every <details> (openAll above). */
(() => {
  const sec = document.getElementById('roots'); if (!sec) return;
  const top = (el) => { const st = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0; scrollTo({ top: el.getBoundingClientRect().top + scrollY - st - 8 }); };
  const foldOf = (a) => a && a.querySelector(':scope > details.r-full');
  const openId = (id) => { const el = id && document.getElementById(id); if (!el || !sec.contains(el)) return false;
    const a = el.closest('.r-essay'); if (!a) return false;
    const d = foldOf(a); if (d && !d.open && (el === a || d.contains(el))) d.open = true; requestAnimationFrame(() => top(el === a ? a : el)); return true; };
  sec.addEventListener('click', (e) => {
    const b = e.target.closest('.r-close-btn');
    if (b) { const a = document.getElementById(b.dataset.close); const d = foldOf(a); if (d) { d.open = false; requestAnimationFrame(() => top(a)); const s = d.querySelector('summary'); if (s) s.focus({ preventScroll: true }); } return; }
    const l = e.target.closest('a[href^="#roots-"]');
    if (l && openId(l.getAttribute('href').slice(1))) { e.preventDefault(); history.pushState(null, '', l.getAttribute('href')); }
  });
  const fromHash = () => { let id = ''; try { id = decodeURIComponent(location.hash.slice(1)); } catch (_) {} openId(id); };
  if (location.hash) { setTimeout(fromHash, 450); setTimeout(fromHash, 900); }
  addEventListener('hashchange', fromHash);
})();

/* In Memory (6 Nov 2026): the next yahrzeit, picked in the browser for today's date from the dates already on each card
   (data-next, computed at build from the same rows as the calendar); “Add to calendar” makes one all-day .ics event */
(() => {
  const box = document.getElementById('next-yahrzeit'); if (!box) return;
  const he = () => document.documentElement.lang === 'he' || document.documentElement.classList.contains('he');
  const t = new Date(); const today = `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`;
  let best = null, who = [];
  document.querySelectorAll('.yz-item:not(.yz-deep)').forEach((li) => {
    const dd = li.querySelector('.yz-data'); if (!dd) return;
    const n = (dd.dataset.next || '').split(';').map((s) => s.split('|')).find((x) => x[0] && x[0] >= today); if (!n) return;
    if (!best || n[0] < best[0]) { best = n; who = [li]; } else if (n[0] === best[0]) who.push(li);
  });
  if (!best) return;
  const [y, m, d] = best[0].split('-').map(Number), day = new Date(y, m - 1, d);
  const nameOf = (li, lang) => { const h = li.querySelector('.yz-name'); const s = h && h.querySelector(lang === 'he' ? '.l-he' : '.l-en'); return (s || h).textContent.trim(); };
  const fmt = (lang) => day.toLocaleDateString(lang === 'he' ? 'he-IL' : 'en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  const days = Math.round((day - new Date(t.getFullYear(), t.getMonth(), t.getDate())) / 864e5);
  const when = (lang) => days === 0 ? (lang === 'he' ? 'היום' : 'today') : days === 1 ? (lang === 'he' ? 'מחר' : 'tomorrow') : (lang === 'he' ? `בעוד ${days} ימים` : `in ${days} days`);
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const names = (lang) => who.map((li) => `<a href="#${li.id}">${esc(nameOf(li, lang))}</a>`).join(lang === 'he' ? ', ' : ' · ');
  box.querySelector('.yz-nc-body').innerHTML =
    `<p class="yz-nc-who"><span class="l-en">${names('en')}</span><span class="l-he" lang="he" dir="rtl">${names('he')}</span></p>` +
    `<p class="yz-nc-when"><span class="l-en"><b>${esc(fmt('en'))}</b>, ${when('en')} · ${esc(best[1])} · begins at sunset the evening before</span><span class="l-he" lang="he" dir="rtl"><b>${esc(fmt('he'))}</b>, ${when('he')} · ${esc(best[2])} · מתחיל בשקיעה בערב שלפניו</span></p>` +
    `<p class="yz-nc-act"><button type="button" class="btn btn-ghost yz-ics"><span class="l-en">Add to calendar</span><span class="l-he" lang="he" dir="rtl">הוספה ללוח השנה</span></button></p>`;
  box.hidden = false;
  box.querySelector('.yz-ics').addEventListener('click', () => {
    const nx = new Date(y, m - 1, d + 1), ds = (q) => `${q.getFullYear()}${String(q.getMonth() + 1).padStart(2, '0')}${String(q.getDate()).padStart(2, '0')}`;
    const fold = (s) => s.replace(/[\\;,]/g, (c) => '\\' + c);
    const sum = `Yahrzeit: ${who.map((li) => nameOf(li, 'en')).join(', ')} (${best[1]})`;
    const ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//The Bender Family//Yahrzeit//EN', 'CALSCALE:GREGORIAN', 'BEGIN:VEVENT',
      `UID:yahrzeit-${best[0]}-${who.map((li) => li.id).join('-')}@dear-bobby`, `DTSTAMP:${new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '')}`,
      `DTSTART;VALUE=DATE:${ds(day)}`, `DTEND;VALUE=DATE:${ds(nx)}`, `SUMMARY:${fold(sum)}`, `DESCRIPTION:${fold('Begins at sunset the evening before. From the yahrzeit calendar on the Bender family site.')}`,
      'TRANSP:TRANSPARENT', 'END:VEVENT', 'END:VCALENDAR'].join('\r\n') + '\r\n';
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([ics], { type: 'text/calendar' })); a.download = `yahrzeit-${best[0]}.ics`;
    document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  });
})();

/* Her Story (6 Nov 2026): on a computer, the chapter list rides beside the chapters while you read them, the chapter you
   are in marked; made from the page's own chapter list, so nothing new is in the page */
(() => {
  const toc = document.querySelector('.part-stories .st-toc'); if (!toc || !matchMedia) return;
  const mq = matchMedia('(min-width: 1280px)');
  const rail = document.createElement('nav'); rail.className = 'st-rail'; rail.setAttribute('aria-label', document.documentElement.lang === 'he' ? 'פרקים' : 'Chapters');
  rail.innerHTML = '<p class="st-rail-h"><span class="l-en">The Story</span><span class="l-he" lang="he" dir="rtl">הסיפור</span></p>' + toc.querySelector('ol').outerHTML;
  document.body.appendChild(rail);
  const part = toc.closest('.part'), chs = [...part.querySelectorAll('.st-chapter[id^="chapter-"]')];
  const links = [...rail.querySelectorAll('a')];
  const set = () => {
    const on = mq.matches; document.documentElement.classList.toggle('st-rail-on', on);
    if (!on) { rail.classList.remove('vis'); return; }
    const r = part.getBoundingClientRect(), first = chs[0] && chs[0].getBoundingClientRect();
    // round 4: the decades and places sections follow the chapters on this part; the rail is for the chapters only
    const lastCh = chs[chs.length - 1], endB = lastCh ? lastCh.getBoundingClientRect().bottom : r.bottom;
    rail.classList.toggle('vis', !!first && first.top < innerHeight * 0.6 && endB > innerHeight * 0.5);
    let cur = 0; chs.forEach((c, k) => { if (c.getBoundingClientRect().top < innerHeight * 0.35) cur = k; });
    links.forEach((a, k) => { a.classList.toggle('on', k === cur); if (k === cur) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current'); });
  };
  addEventListener('scroll', set, { passive: true }); addEventListener('resize', set); (mq.addEventListener ? mq.addEventListener('change', set) : mq.addListener(set)); set();
})();

/* Recording highlights (6 Nov 2026): one small player for all the clips; one plays at a time, and it pauses the full tapes */
(() => {
  const btns = [...document.querySelectorAll('.hl-play')]; if (!btns.length) return;
  const au = new Audio(); au.preload = 'none'; let cur = null;
  const he = () => document.documentElement.lang === 'he';
  const set = (b, on) => { const li = b.closest('.hl'); li.classList.toggle('playing', on); b.setAttribute('aria-pressed', on ? 'true' : 'false'); };
  btns.forEach((b) => b.addEventListener('click', () => {
    if (cur === b && !au.paused) { au.pause(); return; }
    document.querySelectorAll('audio').forEach((a) => { if (a !== au && !a.paused) a.pause(); });
    if (cur !== b) { if (cur) { set(cur, false); cur.closest('.hl').style.setProperty('--p', 0); } cur = b; au.src = b.dataset.src; }
    au.play().catch(() => {});
  }));
  au.addEventListener('play', () => cur && set(cur, true));
  au.addEventListener('pause', () => cur && set(cur, false));
  au.addEventListener('ended', () => { if (cur) { set(cur, false); cur.closest('.hl').style.setProperty('--p', 0); } });
  au.addEventListener('timeupdate', () => { if (cur && au.duration) cur.closest('.hl').style.setProperty('--p', (au.currentTime / au.duration).toFixed(4)); });
  document.addEventListener('play', (e) => { if (e.target !== au && e.target.tagName === 'AUDIO' && !au.paused) au.pause(); }, true);
})();

/* Home hero (6 Nov 2026; light banner since 1:49 PM; auto-advance fix 2:49 PM; round 3, 7 Nov: five slides, the first “Dear Bobby” with no button): a new one every 6 s, ALWAYS — also with
   prefers-reduced-motion (then a very short fade, no drift). It pauses only while a real mouse pointer is over the banner and resumes
   when it leaves; a click, a tap or keyboard focus never leaves it paused; arrows, dots, keys and swipe restart the 6 s; a hidden tab
   pauses it and it carries on when the tab is visible again. (Before: reduced motion stopped it altogether, and a tap on a phone left
   the old mouseenter “hover” stuck on.) */
(() => {
  const hs = document.querySelector('.hs'); if (!hs) return;
  const slides = [...hs.querySelectorAll('.hs-slide')], dots = [...hs.querySelectorAll('.hs-dot')];
  const rm = matchMedia('(prefers-reduced-motion: reduce)'), EVERY = 6000;
  let i = 0, timer = null, hover = false;
  const load = (s) => { const im = s.querySelector('img[data-src]'); if (!im) return; if (im.dataset.srcset) { im.srcset = im.dataset.srcset; im.removeAttribute('data-srcset'); } im.src = im.dataset.src; im.removeAttribute('data-src'); };
  const show = (n) => {
    n = (n + slides.length) % slides.length; if (n === i) return;
    load(slides[n]); load(slides[(n + 1) % slides.length]);
    slides[i].classList.remove('on'); slides[i].setAttribute('aria-hidden', 'true'); { const k = slides[i].querySelector('.hs-btn'); if (k) k.tabIndex = -1; }
    slides[n].classList.add('on'); slides[n].removeAttribute('aria-hidden'); { const k = slides[n].querySelector('.hs-btn'); if (k) k.tabIndex = 0; }
    dots[i].classList.remove('on'); dots[i].removeAttribute('aria-current'); dots[n].classList.add('on'); dots[n].setAttribute('aria-current', 'true');
    i = n;
  };
  const stop = () => { clearTimeout(timer); timer = null; };
  const go = () => { stop(); if (hover || document.hidden) return; timer = setTimeout(() => { show(i + 1); go(); }, EVERY); };
  const still = () => hs.classList.toggle('hs-still', rm.matches); still();
  (rm.addEventListener ? rm.addEventListener('change', still) : 0);
  hs.querySelector('.hs-prev').addEventListener('click', () => { show(i - 1); go(); });
  hs.querySelector('.hs-next').addEventListener('click', () => { show(i + 1); go(); });
  dots.forEach((d, k) => d.addEventListener('click', () => { show(k); go(); }));
  // only a real mouse pauses it (touch and pen fire pointerenter without a reliable pointerleave)
  hs.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') { hover = true; stop(); } });
  hs.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') { hover = false; go(); } });
  hs.addEventListener('keydown', (e) => {
    const rtl = document.documentElement.dir === 'rtl';
    if (e.key === 'ArrowRight') { show(rtl ? i - 1 : i + 1); go(); e.preventDefault(); } else if (e.key === 'ArrowLeft') { show(rtl ? i + 1 : i - 1); go(); e.preventDefault(); }
  });
  let x0 = null, y0 = 0;
  hs.addEventListener('touchstart', (e) => { if (e.touches.length === 1) { x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; } }, { passive: true });
  hs.addEventListener('touchend', (e) => { if (x0 === null) return; const dx = e.changedTouches[0].clientX - x0, dy = e.changedTouches[0].clientY - y0; x0 = null; if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) { show(dx < 0 ? i + 1 : i - 1); go(); } }, { passive: true });
  document.addEventListener('visibilitychange', go);
  load(slides[1]); go();
})();

/* Records & places (6 Nov 2026, Elliot 2:29): the timeline at a glance opens on ten key moments; one button shows all of them */
(() => {
  const ov = document.querySelector('#overview.ov'), b = ov && ov.querySelector('.ov-all-btn'); if (!b) return;
  const he = () => document.documentElement.dataset.lang === 'he';
  const label = () => { const all = !ov.classList.contains('ov-compact'), n = b.dataset.n;
    b.innerHTML = all ? '<span class="l-en">Show the key moments only</span><span class="l-he" lang="he" dir="rtl">רק הרגעים המרכזיים</span>' : `<span class="l-en">Show all ${n} events</span><span class="l-he" lang="he" dir="rtl">הצגת כל ${n} האירועים</span>`;
    b.setAttribute('aria-expanded', all ? 'true' : 'false'); };
  b.addEventListener('click', () => { ov.classList.toggle('ov-compact'); label(); if (ov.classList.contains('ov-compact')) ov.scrollIntoView({ block: 'start' }); });
  if (location.hash && location.hash !== '#overview' && ov.querySelector(location.hash.replace(/[^#\w-]/g, ''))) { ov.classList.remove('ov-compact'); label(); }
  void he;
})();

/* “▶ Hear Bobby” under the Home banner (6 Nov 2026): plays one highlight on a tap, never by itself; the words show one sentence at a time */
(() => {
  const b = document.querySelector('.hs-hear'); if (!b) return;
  const cap = document.querySelector('.hs-voice-cap'), cues = JSON.parse(document.getElementById('hs-voice-cues').textContent || '[]');
  const au = new Audio(); au.preload = 'none'; let k = -1;
  const show = () => { let n = -1; for (let j = 0; j < cues.length; j++) if (au.currentTime + 0.15 >= cues[j].t) n = j; if (n !== k) { k = n; cap.textContent = n >= 0 ? cues[n].s : ''; } };
  const set = (on) => { b.setAttribute('aria-pressed', on ? 'true' : 'false'); b.classList.toggle('playing', on); };
  b.addEventListener('click', () => {
    if (!au.paused) { au.pause(); return; }
    document.querySelectorAll('audio').forEach((a) => { if (a !== au && !a.paused) a.pause(); });
    if (!au.src) au.src = b.dataset.src;
    cap.hidden = false; au.play().catch(() => { cap.hidden = true; });
  });
  au.addEventListener('play', () => set(true));
  au.addEventListener('pause', () => set(false));
  au.addEventListener('timeupdate', show);
  au.addEventListener('ended', () => { set(false); k = -1; setTimeout(() => { if (au.paused) { cap.hidden = true; cap.textContent = ''; } }, 2500); });
  document.addEventListener('play', (e) => { if (e.target !== au && e.target.tagName === 'AUDIO' && !au.paused) au.pause(); }, true);
})();

/* Bobby through the decades (6 Nov 2026): the rail marks the decade in view; the sticky offset follows the real header height */
(() => {
  const rail = document.querySelector('.dc-rail'); if (!rail) return;
  const links = [...rail.querySelectorAll('a')], secs = links.map((a) => document.querySelector(a.getAttribute('href')));
  const top = () => { let h = 0; for (const s of ['.topbar', '.subnav']) { const el = document.querySelector(s); if (el && getComputedStyle(el).position.match(/sticky|fixed/)) h = Math.max(h, el.getBoundingClientRect().bottom); } document.documentElement.style.setProperty('--dc-top', Math.max(0, Math.round(h)) + 'px'); };
  top(); addEventListener('resize', top);
  const mark = () => { const y = (parseInt(getComputedStyle(document.documentElement).getPropertyValue('--dc-top')) || 56) + innerHeight * 0.3; let k = 0; secs.forEach((s, i) => { if (s && s.getBoundingClientRect().top <= y) k = i; });
    links.forEach((a, i) => { if (i === k) { if (a.getAttribute('aria-current') !== 'true') { a.setAttribute('aria-current', 'true'); if (rail.scrollWidth > rail.clientWidth) rail.scrollTo({ left: a.offsetLeft - 16, behavior: 'smooth' }); } } else a.removeAttribute('aria-current'); }); };
  addEventListener('scroll', mark, { passive: true }); mark();
})();

/* slideshow v3 film (7 Nov 2026), two films since 8 Nov 2026 (“Bobby” and “Bobby’s Besties”): HLS through hls.js wherever Media
   Source exists (the host serves .m3u8 as octet-stream, which Safari's own HLS refuses); native HLS only as the fallback. Nothing loads
   until the visitor taps a film's Play: then that player's own controls appear and its stream is attached and played inside the tap.
   No autoplay. One film (or voice clip) at a time: starting one pauses every other video and audio on the page. */
(() => {
  const vids = [...document.querySelectorAll('video.vd')]; if (!vids.length) return;
  let lib = null;
  const loadLib = (url) => lib || (lib = new Promise((res, rej) => {
    if (!(window.ManagedMediaSource || window.MediaSource)) return rej();
    const s = document.createElement('script'); s.src = url; s.onerror = rej;
    s.onload = () => (window.Hls && Hls.isSupported() ? res() : rej());
    document.head.appendChild(s);
  }));
  const viaHls = (v) => loadLib(v.dataset.hlsjs).then(() => {
    if (window.ManagedMediaSource && !window.MediaSource) v.disableRemotePlayback = true;
    const h = new Hls({ maxBufferLength: 30 });
    h.on(Hls.Events.ERROR, (e, d) => { if (!d.fatal) return; if (d.type === Hls.ErrorTypes.NETWORK_ERROR) h.startLoad(); else if (d.type === Hls.ErrorTypes.MEDIA_ERROR) h.recoverMediaError(); });
    h.loadSource(v.dataset.hls); h.attachMedia(v); v.dataset.engine = 'hls.js';
  });
  document.addEventListener('play', (e) => { for (const m of document.querySelectorAll('video, audio')) if (m !== e.target && !m.paused) m.pause(); }, true);
  for (const v of vids) {
    const b = document.querySelector(`.vd-play[aria-controls="${v.id}"]`); if (!b) continue;
    b.addEventListener('click', () => {
      b.hidden = true; v.controls = true;
      const go = () => { const p = v.play(); if (p && p.catch) p.catch(() => {}); };
      v.src = v.dataset.hls; v.dataset.engine = 'native'; go();
      v.focus({ preventScroll: true });
    });
  }
})();

/* Hear Bobby (8 Nov 2026): one shared <audio> for every .hb pill on the page. Tap: everything else on the page stops (the capture
   'play' listener above pauses every other video/audio), the pill fills plum, its words show under it; tap again to pause; at the end
   it goes back to ▶. The host answers range requests with a 200, so each clip (≤ 370 KB) is fetched whole and played from a blob:
   URL; a tiny silent clip plays inside the tap first so iPhones let the element play on after the fetch. Nothing loads before a tap. */
(() => {
  if (!document.querySelector('.hb')) return;
  const SILENT = 'data:audio/wav;base64,UklGRmQGAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YUAGAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA';
  const au = new Audio(); au.preload = 'none'; au.setAttribute('playsinline', ''); au.className = 'hb-audio';
  let cur = null; const cache = new Map();
  const off = () => { if (!cur) return; cur.classList.remove('now'); cur.setAttribute('aria-pressed', 'false'); const c = document.getElementById(cur.dataset.hbCap); if (c) c.classList.remove('on'); cur = null; };
  const stop = () => { off(); au.pause(); };
  document.addEventListener('click', async (e) => {
    const b = e.target.closest && e.target.closest('button.hb'); if (!b) return;
    e.preventDefault();
    if (cur === b) { stop(); return; }
    stop();
    au.src = SILENT; const p0 = au.play(); if (p0 && p0.catch) p0.catch(() => {});
    cur = b; b.classList.add('now'); b.setAttribute('aria-pressed', 'true');
    const c = document.getElementById(b.dataset.hbCap); if (c) c.classList.add('on');
    try {
      let u = cache.get(b.dataset.hb);
      if (!u) { const r = await fetch(b.dataset.hb); if (!r.ok) throw new Error(r.status); u = URL.createObjectURL(await r.blob()); cache.set(b.dataset.hb, u); }
      if (cur !== b) return;
      au.src = u; const p = au.play(); if (p && p.catch) p.catch(() => { if (cur === b) off(); });
    } catch (err) { if (cur === b) off(); }
  });
  au.addEventListener('ended', () => { if (au.src && !au.src.startsWith('data:')) off(); });
  document.addEventListener('play', (e) => { if (e.target !== au) off(); }, true);
})();

// the keepsake book (8 Nov 2026): the PDF sits on the site in parts under the host's 850 KB per file; tapping the button fetches them
// all, checks the size, joins them into one PDF and saves it (or opens it, where a browser does not save blobs)
(() => {
  const a = document.getElementById('book-dl'); if (!a) return;
  a.addEventListener('click', async (ev) => {
    if (!window.fetch || !window.Blob || !URL.createObjectURL) return; ev.preventDefault();
    if (a.getAttribute('aria-busy') === 'true') return; a.setAttribute('aria-busy', 'true');
    try {
      const n = +a.dataset.parts, base = a.getAttribute('href').replace(/\.01\.bin$/, '');
      const bufs = await Promise.all(Array.from({ length: n }, (_, k) => fetch(`${base}.${String(k + 1).padStart(2, '0')}.bin`).then((r) => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); })));
      const blob = new Blob(bufs, { type: 'application/pdf' });
      if (blob.size !== +a.dataset.size) throw new Error('size');
      const url = URL.createObjectURL(blob), t = document.createElement('a');
      t.href = url; t.download = a.dataset.name; document.body.appendChild(t); t.click(); t.remove();
      setTimeout(() => URL.revokeObjectURL(url), 60000);
    } catch (e) { alert(document.documentElement.dataset.lang === 'he' ? 'ההורדה לא הצליחה. נסו שוב.' : 'The download did not finish. Please try again.'); }
    finally { a.removeAttribute('aria-busy'); }
  });
})();

// shorter Her Story (10 Nov 2026, Elliot “All”, 1:53 PM): each chapter of The Story opens as its summary and first picture, with
// the whole chapter in one <details class="ch-full"> under “Read the full chapter”. A link, a #anchor (#chapter-N, the old #ch-…/#sg-…
// aliases, #story-…), the chapter list and the rail open the chapter it points into; “Close the chapter ↑” closes it and returns
// to its head. Browser Find opens a closed <details> by itself; print opens every <details> (openAll above).
(() => {
  const folds = [...document.querySelectorAll('#main .st-chapter > details.ch-full')]; if (!folds.length) return;
  const foldOf = (el) => { const sec = el && el.closest ? el.closest('.st-chapter') : null; return sec ? sec.querySelector(':scope > details.ch-full') : null; };
  const openFor = (el) => { const d = foldOf(el); if (d && !d.open) { d.open = true; return true; } return false; };
  const byHash = (h) => { let id; try { id = decodeURIComponent((h || '').slice(1)); } catch (_) { return null; } return id ? document.getElementById(id) : null; };
  const go = (h) => { const el = byHash(h); if (el && openFor(el)) requestAnimationFrame(() => el.scrollIntoView({ block: 'start' })); };
  if (location.hash) go(location.hash);
  addEventListener('hashchange', () => go(location.hash));
  document.addEventListener('click', (e) => {
    const a = e.target.closest && e.target.closest('a[href*="#"]'); if (!a) return;
    const href = a.getAttribute('href'), k = href.indexOf('#'), page = href.slice(0, k);
    if (page && !/^(stories(\.html)?|\.\/stories(\.html)?)$/.test(page)) return;
    openFor(byHash(href.slice(k)));
  }, true);
  for (const d of folds) {
    const end = d.querySelector('.ch-end'), btn = end && end.querySelector('.ch-close'); if (!btn) continue;
    end.hidden = false;
    btn.addEventListener('click', () => { d.open = false; const sec = d.closest('.st-chapter'); sec.scrollIntoView({ block: 'start' }); const s = d.querySelector('summary'); if (s) s.focus({ preventScroll: true }); });
  }
})();
