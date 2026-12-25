/* Pedigree chart: Elimelech & Roiza and every known ancestor, going upward.
   Data comes from chart-data.js (built from content/people.json). Pan with one finger or the mouse,
   pinch or use the buttons to zoom, tap a person for details and sources. */
(function () {
  'use strict';
  var D = window.FAMILY_CHART;
  var root = document.getElementById('pedigree');
  if (!D || !root) return;
  root.classList.add('js'); root.classList.add('ped-closed');

  var byId = {}; D.people.forEach(function (p) { byId[p.id] = p; });
  var W = 176, WD = 124, H = 112, GX = 16, GY = 40, SIDE_GAP = 56, NOTE_H = 0; // GY 64 → 40 (6 Nov 2026, Elimelech 2:29: tighter rows, the chart fills the first screen)
  var nodes = {}, maxDepth = 0, minDepth = 0, cursor = 0;

  // ---------- relation labels ----------
  function relationLabel(path, focus) {
    // path: e.g. ['father','mother'] from the focus person upward
    var n = path.length, last = path[n - 1];
    var who = last === 'father' ? (n === 1 ? 'father' : 'grandfather') : (n === 1 ? 'mother' : 'grandmother');
    if (n >= 3) who = (n === 3 ? 'great-' : (n - 2) + '× great-') + who;
    var via = n > 1 && n <= 6 ? ' (' + path.slice(0, -1).map(function (s, i) { return (i === 0 ? (focus.sex === 'f' ? 'her ' : 'his ') : '') + s + '’s'; }).join(' ') + ' ' + last + ')' : '';
    return focus.first + '’s ' + who + via;
  }

  // ---------- layout ----------
  // Deep (old rabbinic) ancestors are folded away until "Show deep lines" or a tap on a ▲ box opens them.
  var showDeep = false, expanded = {}, pathOn = null;
  // calm pass (4 Nov 2026, E): the chart opens on Bobby's close family. Phones: her parents, Bobby and Sidney, their children and
  // grandchildren; wide screens also show two generations above her parents. Every box with more above it carries a
  // "▲ Show parents" button that opens one generation on that branch; "Every generation" (and Whole tree) opens it all.
  // A line opened by Find a person / a rabbi card is always drawn (lineSet), so a found person is never folded away.
  var closeMode = true, closeOpen = {}, CLOSE_D = (window.innerWidth || 1000) < 760 ? 0 : 1;
  var all, nA, nB, sideStart, sideEnd, totalW, totalH, canvas, svg, notes = D.notes || [], rowH = H + GY;
  var vp = root.querySelector('.ped-viewport');
  var NS = 'http://www.w3.org/2000/svg';
  function gut() { return vp.clientWidth >= 760 ? 148 : 0; }
  function vpW() { return vp.clientWidth - gut(); }
  var lineSet = {}; // the ancestors on a line opened from a "Great rabbis" card: shown even when folded
  var hiddenMemo = {};
  function hiddenAbove(id) { // how many distinct ancestors sit above this person
    if (hiddenMemo[id] != null) return hiddenMemo[id];
    var seen = {}, st = [id], c = 0;
    while (st.length) { var p = byId[st.pop()]; if (!p) continue; [p.father, p.mother].forEach(function (q) { if (q && byId[q] && !seen[q]) { seen[q] = 1; c++; st.push(q); } }); }
    return (hiddenMemo[id] = c);
  }
  function place(id, depth, path, focus, open) {
    var p = byId[id]; if (!p) return null;
    maxDepth = Math.max(maxDepth, depth);
    if (nodes[id]) { // the same ancestor reached a second time (cousins married): a small pointer box, not a second copy of the tree
      var d = { p: p, depth: depth, dup: nodes[id], parents: [], x: cursor }; cursor += W + GX; all.push(d); return d;
    }
    var n = { p: p, depth: depth };
    nodes[id] = n; all.push(n);
    if (path.length) n.rel = relationLabel(path, focus);
    var opened = open || showDeep || !!expanded[id];
    var ps = [], hid = 0;
    var cHid = 0;
    [['father', p.father], ['mother', p.mother]].forEach(function (pair) {
      var q = byId[pair[1]]; if (!q) return;
      if (closeMode && !opened && depth >= CLOSE_D && !closeOpen[id] && !lineSet[q.id]) { cHid++; return; }
      if (q.deep && !opened && !lineSet[q.id]) { hid++; return; }
      ps.push(place(q.id, depth + 1, path.concat(pair[0]), focus, opened));
    });
    if (hid) n.more = hiddenAbove(id);
    if (cHid) n.up = cHid;
    ps = ps.filter(Boolean);
    n.parents = ps;
    if (!ps.length) { n.x = cursor; cursor += W + GX; }
    else n.x = ps.reduce(function (s, q) { return s + q.x; }, 0) / ps.length;
    return n;
  }
  function yOf(depth) { return NOTE_H + (maxDepth - depth) * rowH; }
  function render() { render0(); if (gens && mini) { buildGens(); mini.draw(); } }
  function render0() {
    nodes = {}; all = []; maxDepth = 0; cursor = 0;
    var A = byId[D.focus[0]], B = byId[D.focus[1]];
    sideStart = {}; sideEnd = {};
    sideStart.his = cursor; place(A.id, 0, [], { first: 'Meilech', sex: 'm' }); sideEnd.his = cursor - GX;
    cursor += SIDE_GAP;
    sideStart.hers = cursor; place(B.id, 0, [], { first: 'Roiza', sex: 'f' }); sideEnd.hers = cursor - GX;
    nA = nodes[A.id]; nB = nodes[B.id];
    nA.x = sideEnd.his - W; nB.x = sideStart.hers;
    nA.rel = 'Bobby’s father'; nB.rel = 'Bobby’s mother';
    // ---------- the line downward: the couple's daughter and the family below her (living family, names only) ----------
    // Each row is laid out as units (a person with a spouse or co-parent beside them), centred under the parents.
    minDepth = 0;
    var mid = (nA.x + W + nB.x) / 2;
    function partnerOf(k) {
      return D.people.filter(function (q) { return q.id !== k.id && !nodes[q.id] && (q.spouse === k.id || k.spouse === q.id || q.coparent_of === k.id); })[0];
    }
    function placeDown(parentNodes, depth, cx) {
      var ids = parentNodes.map(function (n) { return n.p.id; });
      var kids = D.people.filter(function (q) { return !nodes[q.id] && ids.some(function (id) { return q.father === id || q.mother === id; }); });
      if (!kids.length) return;
      minDepth = Math.min(minDepth, depth);
      var w = depth <= -2 ? WD : W, units = [], count = 0;
      kids.forEach(function (k) {
        var kn = { p: k, depth: depth, w: w, rel: k.rel || 'child' };
        kn.parents = [nodes[k.father], nodes[k.mother]].filter(Boolean);
        var pa = kn.parents[0], pb = kn.parents[1];
        kn.noMarriage = kn.parents.length === 2 && !(pa.p.spouse === pb.p.id || pb.p.spouse === pa.p.id);
        nodes[k.id] = kn; all.push(kn);
        var u = [kn], sp = partnerOf(k);
        if (sp) {
          var sn = { p: sp, depth: depth, w: w, rel: sp.rel || '', parents: [], partner: sp.coparent_of ? null : kn };
          nodes[sp.id] = sn; all.push(sn);
          if (sp.chart_spouse_side === 'left') u.unshift(sn); else u.push(sn);
        }
        units.push(u); count += u.length;
      });
      var UG = depth <= -2 ? 10 : GX, total = count * w + (count - 1) * GX + (units.length - 1) * UG, x = cx - total / 2;
      units.forEach(function (u) { u.forEach(function (n) { n.x = x; x += w + GX; }); x += UG; });
      units.forEach(function (u) { var c0 = u[0].x, c1 = u[u.length - 1].x + w; placeDown(u, depth - 1, (c0 + c1) / 2); });
    }
    placeDown([nA, nB], -1, mid);
    // keep everything on the canvas
    var minX = 0, maxX = cursor - GX;
    all.forEach(function (n) { if (n.x != null) { minX = Math.min(minX, n.x); maxX = Math.max(maxX, n.x + (n.w || W)); } });
    if (minX < 0) { all.forEach(function (n) { n.x -= minX; }); ['his', 'hers'].forEach(function (k) { sideStart[k] -= minX; sideEnd[k] -= minX; }); maxX -= minX; }
    NOTE_H = (notes.length ? 118 : 0) + (all.some(function (n) { return n.up; }) ? 46 : 0); // room for the “▲ Show parents” buttons of the top row
    all.forEach(function (n) { n.y = yOf(n.depth); });
    totalW = maxX; totalH = yOf(minDepth) + H + 8;
    var pathSet = {};
    if (pathOn) pathOn.people.forEach(function (id) { pathSet[id] = 1; });

    if (canvas) canvas.remove();
    canvas = document.createElement('div'); canvas.className = 'ped-canvas';
    canvas.style.width = totalW + 'px'; canvas.style.height = totalH + 'px';
    svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('width', totalW); svg.setAttribute('height', totalH);
    svg.setAttribute('viewBox', '0 0 ' + totalW + ' ' + totalH); svg.setAttribute('aria-hidden', 'true');
    svg.classList.add('ped-lines');
    // generation bands (alternating tint), counted from Elimelech's row
    for (var dd = minDepth; dd <= maxDepth; dd++) {
      var band = el('div', 'ped-band' + ((dd - minDepth) % 2 ? ' odd' : '') + (dd === -1 ? ' focus-row' : ''));
      band.style.top = (yOf(dd) - GY / 2) + 'px'; band.style.height = rowH + 'px';
      canvas.appendChild(band);
    }
    canvas.appendChild(svg);

    function line(d, cls) { var e = document.createElementNS(NS, 'path'); e.setAttribute('d', d); e.setAttribute('class', cls || 'ln'); svg.appendChild(e); }
    function onPath(child, q) { return pathSet[child.p.id] && pathSet[q.p.id] && !child.dup; }
    function wOf(n) { return n.w || W; }
    function connect(child) {
      if (child.partner) { // a married couple below the line: a short marriage line between the two boxes
        var L = child.partner.x < child.x ? child.partner : child, R = L === child ? child.partner : child;
        line('M' + (L.x + wOf(L)) + ' ' + (L.y + H / 2) + 'H' + R.x, 'ln ln-marriage');
      }
      var ps = child.parents; if (!ps || !ps.length) return;
      var cx = child.x + wOf(child) / 2, cy = child.y, yMid = cy - GY / 2;
      var soft = function (q) { return q.p.confidence === 'confirmed' ? '' : ' ln-soft'; };
      if (ps.length === 2 && !child.noMarriage) {
        var a = ps[0], b = ps[1], py = a.y + H / 2;
        line('M' + (a.x + wOf(a)) + ' ' + py + 'H' + b.x, 'ln ln-marriage' + (child.depth === -1 ? ' ln-couple' : ''));
        var mx = (a.x + wOf(a) + b.x) / 2;
        var conf = ps.some(function (q) { return q.p.confidence === 'confirmed'; }) ? '' : ' ln-soft';
        var hot = onPath(child, a) || onPath(child, b);
        line('M' + mx + ' ' + py + 'V' + yMid + 'H' + cx + 'V' + cy, 'ln' + conf);
        if (hot) { var t = onPath(child, a) ? a : b; line('M' + (t.x + wOf(t) / 2) + ' ' + (t.y + H) + 'V' + (py + 4) + 'M' + mx + ' ' + py + 'V' + yMid + 'H' + cx + 'V' + cy, 'ln ln-path'); }
      } else {
        // one parent, or two parents shown simply as parents (no marriage line drawn)
        ps.forEach(function (q) {
          line('M' + (q.x + wOf(q) / 2) + ' ' + (q.y + H) + 'V' + yMid + 'H' + cx + 'V' + cy, 'ln' + soft(q) + (onPath(child, q) ? ' ln-path' : ''));
        });
      }
    }
    all.forEach(connect);

    var order = all.slice().sort(function (a, b) { return b.depth - a.depth || a.x - b.x; });
    order.forEach(function (n, i) {
      var p = n.p;
      var b = el('button', 'pn pn-' + (p.side || 'child') + (p.focus ? ' pn-focus' : '') + (p.living ? ' pn-living' : '') + (p.deep ? ' pn-deep' : '') + (n.dup ? ' pn-dup' : '') + (pathSet[p.id] && !n.dup ? ' pn-path' : '') + (p.featured ? ' pn-featured' : '') + (p.rb ? ' pn-rabbi' : '') + (p.notable ? ' pn-nb' : '') + (p.memorial || p.hyd ? ' pn-hydk' : '') + ' pc-' + (p.confidence || 'none'));
      b.type = 'button'; b.dataset.id = p.id; if (n.dup) b.dataset.dup = '1';
      b.style.left = n.x + 'px'; b.style.top = n.y + 'px'; b.style.width = (n.w || W) + 'px'; if (n.w && n.w < W) b.classList.add('pn-narrow'); b.style.height = H + 'px';
      var dot = el('span', 'pn-dot cd-' + (p.confidence || 'unknown')); dot.title = CONF[p.confidence] || 'Not rated';
      b.appendChild(dot);
      b.appendChild(el('span', 'pn-name', p.short || p.name));
      if (n.dup) { b.appendChild(el('span', 'pn-meta', 'appears twice in the tree ↺')); b.setAttribute('aria-label', (p.short || p.name) + (p.short && p.name && p.short !== p.name ? ' (' + p.name + ')' : '') + ', shown elsewhere in the tree. Show details'); canvas.appendChild(b); return; }
      if (p.name_he) { var he = el('bdi', 'pn-he he', p.name_he); he.lang = 'he'; he.dir = 'rtl'; b.appendChild(he); }
      var meta = dates(p);
      if (meta) b.appendChild(el('span', 'pn-meta', meta));
      if (p.title) b.appendChild(el('span', 'pn-title', p.title));
      else if (p.rb) b.appendChild(el('span', 'pn-title', 'Rabbi'));
      if (p.notable) { var nbb = el('span', 'pn-nbb', '★'); nbb.title = 'Notable rabbi'; b.appendChild(nbb); }
      if (p.memorial || p.hyd) { var h = el('span', 'pn-hyd', 'הי״ד'); h.lang = 'he'; h.title = 'Killed in the Holocaust'; b.appendChild(h); }
      var nsib = p.living ? 0 : siblingsOf(p).length;
      if (nsib) { var sb = el('span', 'pn-sib', '+' + nsib + (nsib === 1 ? ' sibling' : ' siblings')); sb.title = nsib + (nsib === 1 ? ' brother or sister' : ' brothers and sisters') + ': tap for the family'; b.appendChild(sb); }
      if (n.more) b.appendChild(el('span', 'pn-more', '▲ ' + n.more));
      if (n.up) {
        var ub = el('button', 'pn-up', '▲ ' + (n.up > 1 ? 'Show parents' : 'Show parent')); ub.type = 'button'; ub.dataset.up = p.id;
        ub.setAttribute('aria-label', 'Show the parents of ' + (p.short || p.name));
        ub.style.left = (n.x + (n.w || W) / 2) + 'px'; ub.style.top = (n.y - 40) + 'px';
        canvas.appendChild(ub);
      }
      b.setAttribute('aria-label', (p.short || p.name) + (p.short && p.name && p.short !== p.name ? ' (' + p.name + ')' : '') + (n.rel && n.depth !== 0 ? ', ' + n.rel : '') + (meta ? ', ' + meta : '') + (p.confidence ? ', ' + p.confidence : '') + (n.more ? ', ' + n.more + ' more ancestors folded above' : '') + (nsib ? ', ' + nsib + (nsib === 1 ? ' brother or sister listed' : ' brothers and sisters listed') : '') + '. Show details');
      canvas.appendChild(b);
    });

    notes.forEach(function (nt) {
      var s = sideStart[nt.side], e = sideEnd[nt.side]; if (s == null) return;
      if (e - s < 360) return; // a side folded to its close family is too narrow for its note; the note returns with the generations
      var box = el('button', 'pn-note pn-note-' + nt.side);
      box.type = 'button'; box.dataset.note = nt.side;
      var w = Math.min(e - s, nt.side === 'hers' ? 560 : e - s);
      box.style.left = (nt.side === 'hers' ? s : e - w) + 'px'; box.style.top = '8px'; box.style.width = w + 'px'; box.style.height = '88px';
      var dot = el('span', 'pn-dot cd-' + nt.confidence); box.appendChild(dot);
      box.appendChild(el('span', 'pn-note-title', nt.title));
      box.appendChild(el('span', 'pn-note-text', nt.text));
      box.setAttribute('aria-label', nt.title + '. Show details');
      canvas.appendChild(box);
    });
    vp.appendChild(canvas);
  }
  var CONF = { confirmed: 'Confirmed', probable: 'Probable', possible: 'Possible', traditional: 'Tradition / legend' };
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function yearOf(s) { var m = /(1[0-9]\d\d|20\d\d)/.exec(s || ''); return m ? m[1] : ''; }
  function approx(s) { return /about|c\.|circa|between/i.test(s || '') ? 'c.' : ''; }
  function dates(p) {
    if (p.chart_dates) return p.chart_dates;
    if (p.living) return p.born ? 'born ' + p.born : '';
    var b = yearOf(p.born), d = yearOf(p.died);
    if (!b && !d) return p.died && /Tevet|Kislev|Adar/.test(p.died) ? 'd. ' + p.died.split(' (')[0] : '';
    if (b && d) return approx(p.born) + b + ' – ' + approx(p.died) + d;
    return b ? 'b. ' + approx(p.born) + b : 'd. ' + approx(p.died) + d;
  }
  render();

  // ---------- pan & zoom ----------
  var s = 1, tx = 0, ty = 0, MIN = 0.12, MAX = 2.2;
  // ---------- mini-map: the whole tree in miniature, the visible part outlined; tap or drag it to move ----------
  var mini = (function () {
    var wrap = el('div', 'ped-mini'), cv = document.createElement('canvas'), box = el('span', 'ped-mini-view'), k = 1, cw = 0, ch = 0;
    wrap.appendChild(cv); wrap.appendChild(box); wrap.setAttribute('aria-hidden', 'true'); vp.appendChild(wrap);
    function draw() {
      var maxW = vp.clientWidth < 600 ? 78 : 150, maxH = vp.clientWidth < 600 ? 52 : 96;
      k = Math.min(maxW / totalW, maxH / totalH); cw = Math.max(24, Math.round(totalW * k)); ch = Math.max(12, Math.round(totalH * k));
      var r = window.devicePixelRatio || 1; cv.width = cw * r; cv.height = ch * r; cv.style.width = cw + 'px'; cv.style.height = ch + 'px';
      var g = cv.getContext('2d'); g.setTransform(r, 0, 0, r, 0, 0); g.clearRect(0, 0, cw, ch);
      var st = getComputedStyle(root);
      var col = { base: st.getPropertyValue('--mm-base') || '#b9a582', rb: st.getPropertyValue('--mm-rabbi') || '#8a2f3c', hyd: st.getPropertyValue('--mm-hyd') || '#333', path: st.getPropertyValue('--mm-path') || '#c9932e', me: st.getPropertyValue('--mm-me') || '#c9932e' };
      all.forEach(function (n) {
        var p = n.p; g.fillStyle = (root.classList.contains('path-on') && canvas.querySelector('.pn-path[data-id="' + p.id + '"]')) ? col.path : p.id === 'henny' ? col.me : p.rb ? col.rb : (p.memorial || p.hyd) ? col.hyd : col.base;
        g.fillRect(n.x * k, n.y * k, Math.max(1, (n.w || W) * k), Math.max(1, H * k));
      });
    }
    function view() {
      if (!cw) return;
      var vw = vpW(), vh = vp.clientHeight, x = -tx / s * k, y = -ty / s * k, w = vw / s * k, h = vh / s * k;
      var x0 = Math.max(0, x), y0 = Math.max(0, y), x1 = Math.min(cw, x + w), y1 = Math.min(ch, y + h);
      box.style.transform = 'translate(' + x0 + 'px,' + y0 + 'px)'; box.style.width = Math.max(4, x1 - x0) + 'px'; box.style.height = Math.max(4, y1 - y0) + 'px';
      wrap.classList.toggle('all-in', w >= cw && h >= ch);
    }
    function go(e, anim) {
      var r = cv.getBoundingClientRect(), mx = (e.clientX - r.left) / k, my = (e.clientY - r.top) / k;
      tx = vpW() / 2 - mx * s; ty = vp.clientHeight / 2 - my * s; clamp(); apply(anim);
    }
    var drag = false;
    wrap.addEventListener('pointerdown', function (e) { e.stopPropagation(); drag = true; root.classList.add('moving'); try { wrap.setPointerCapture(e.pointerId); } catch (_) {} go(e, 1); });
    wrap.addEventListener('pointermove', function (e) { if (drag) { e.stopPropagation(); go(e); } });
    wrap.addEventListener('pointerup', function (e) { e.stopPropagation(); drag = false; });
    wrap.addEventListener('pointercancel', function () { drag = false; });
    return { draw: draw, view: view };
  })();
  var gens = el('div', 'ped-gens'); gens.setAttribute('aria-hidden', 'true'); vp.appendChild(gens);
  setTimeout(function () { buildGens(); mini.draw(); placeGens(); mini.view(); }, 0);
  function genName(n) { var g = ['Great-grandchild', 'Grandchildren', 'Children', 'Bobby', 'Her parents', 'Grandparents', 'Great-grandparents']; return g[n] || (n - 5) + '× great-grandparents'; }
  function buildGens() {
    gens.textContent = '';
    for (var d = minDepth; d <= maxDepth; d++) { var g = el('span', 'ped-gen', genName(d + 4)); g.dataset.d = d; gens.appendChild(g); }
  }
  function placeGens() {
    var vh = vp.clientHeight;
    for (var i = 0; i < gens.children.length; i++) {
      var g = gens.children[i], y = ty + (yOf(+g.dataset.d) - GY / 2) * s + (GY * s - 17) / 2;
      g.style.transform = 'translate3d(0,' + Math.round(y) + 'px,0)'; g.style.opacity = y < -30 || y > vh || GY * s < 19 ? 0 : 1;
    }
  }
  var animT = 0, moveT = 0, userMove = false;
  function apply(animate) {
    if (animate) { canvas.style.transition = 'transform .55s cubic-bezier(.2,.75,.25,1)'; gens.classList.add('anim'); clearTimeout(animT); animT = setTimeout(function () { canvas.style.transition = ''; gens.classList.remove('anim'); }, 600); }
    else if (canvas.style.transition) { canvas.style.transition = ''; gens.classList.remove('anim'); }
    canvas.style.transform = 'translate3d(' + (tx + gut()) + 'px,' + ty + 'px,0) scale(' + s + ')';
    placeGens(); mini.view();
    if (userMove) { root.classList.add('moving'); clearTimeout(moveT); moveT = setTimeout(function () { root.classList.remove('moving'); }, 1800); }
  }
  function clamp() {
    var vw = vpW(), vh = vp.clientHeight, cw = totalW * s, ch = totalH * s, m = 60;
    tx = cw + 2 * m < vw ? (vw - cw) / 2 : Math.min(m, Math.max(vw - cw - m, tx));
    ty = ch + 2 * m < vh ? (vh - ch) / 2 : Math.min(m, Math.max(vh - ch - m, ty));
  }
  function zoomAt(f, cx, cy, anim) {
    var ns = Math.min(MAX, Math.max(MIN, s * f)); f = ns / s;
    tx = cx - (cx - tx) * f; ty = cy - (cy - ty) * f; s = ns; clamp(); apply(anim);
  }
  // desktop (6 Nov 2026, Elimelech 2:29): the viewport takes the chart's own shape, so the boxes fill the width (no empty sides);
  // capped at 85% of the window, and left alone in full screen and on phones
  function sizeVp() {
    if (root.classList.contains('full') || vp.clientWidth < 1000) return;
    var sw = Math.min(MAX, (vpW() - 32) / totalW);
    var want = Math.round(totalH * sw + 32);
    vp.style.height = Math.max(420, Math.min(want, Math.round(window.innerHeight * 0.85))) + 'px';
  }
  function fit(pad) {
    sizeVp();
    pad = pad == null ? 16 : pad;
    var vw = vpW(), vh = vp.clientHeight;
    s = Math.min(MAX, Math.min((vw - pad * 2) / totalW, (vh - pad * 2) / totalH));
    tx = (vw - totalW * s) / 2; ty = (vh - totalH * s) / 2; apply(1);
  }
  function focusBox(x0, x1, y0, y1, maxS) {
    var vw = vpW(), vh = vp.clientHeight, pad = 14;
    s = Math.max(MIN, Math.min(maxS || 1, (vw - pad * 2) / (x1 - x0), (vh - pad * 2) / (y1 - y0)));
    tx = vw / 2 - ((x0 + x1) / 2) * s; ty = vh / 2 - ((y0 + y1) / 2) * s; clamp(); apply(1);
  }
  function showSide(side) {
    var x0 = sideStart[side] - 8, x1 = sideEnd[side] + 8, vw = vpW(), vh = vp.clientHeight;
    var fitS = Math.min((vw - 28) / (x1 - x0), (vh - 28) / (yOf(0) + H + 8));
    if (fitS >= 0.5) return focusBox(x0, x1, 0, yOf(0) + H + 8, 1);
    // phone: readable size, the focus person at the bottom centre; drag up and sideways from there
    var f = side === 'his' ? nA : nB; s = 0.58;
    tx = vw / 2 - (f.x + W / 2) * s; ty = vh - (f.y + H + 14) * s; clamp(); apply(1);
  }
  function showCouple() {
    // the couple and their parents above, and the family line down to the youngest generation, as large as fits (never tiny)
    var x0 = nA.x - 8, x1 = nB.x + W + 8, vw = vpW(), vh = vp.clientHeight;
    var bx0 = Infinity, bx1 = -Infinity;
    all.forEach(function (n) { if (n.depth === minDepth) { bx0 = Math.min(bx0, n.x); bx1 = Math.max(bx1, n.x + (n.w || W)); } });
    if (bx0 < x0) x0 = bx0 - 8; if (bx1 > x1) x1 = bx1 + 8;
    s = Math.max(0.5, Math.min(0.9, (vw - 16) / (x1 - x0), (vh - 20) / (totalH - yOf(1) + 8)));
    tx = vw / 2 - ((x0 + x1) / 2) * s; ty = vh - totalH * s - 6; clamp(); apply(1);
  }

  var pts = {}, startDist = 0, last = null, moved = 0, downTarget = null, vx = 0, vy = 0, lastT = 0, pinched = false, glideId = 0;
  function glide() { // a little momentum after a flick, like a native map
    cancelAnimationFrame(glideId);
    if (pinched || Math.hypot(vx, vy) < 0.15 || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    var t0 = performance.now();
    (function step(t) {
      var dt = Math.min(32, t - t0); t0 = t; tx += vx * dt; ty += vy * dt; vx *= Math.pow(0.992, dt); vy *= Math.pow(0.992, dt);
      var ox = tx, oy = ty; clamp(); if (ox !== tx) vx = 0; if (oy !== ty) vy = 0; apply();
      if (Math.hypot(vx, vy) > 0.02) glideId = requestAnimationFrame(step);
    })(t0);
  }
  function count() { return Object.keys(pts).length; }
  function center() { var k = Object.keys(pts), x = 0, y = 0; k.forEach(function (i) { x += pts[i].x; y += pts[i].y; }); return { x: x / k.length, y: y / k.length }; }
  function dist() { var k = Object.keys(pts); if (k.length < 2) return 0; var a = pts[k[0]], b = pts[k[1]]; return Math.hypot(a.x - b.x, a.y - b.y); }
  function local(e) { var r = vp.getBoundingClientRect(); return { x: e.clientX - r.left - gut(), y: e.clientY - r.top }; }
  vp.addEventListener('pointerdown', function (e) {
    if (e.button && e.button !== 0) return;
    pts[e.pointerId] = local(e);
    if (count() === 1) { moved = 0; downTarget = e.target.closest('.pn-up, .pn, .pn-note'); cancelAnimationFrame(glideId); vx = vy = 0; pinched = false; lastT = performance.now(); }
    last = center(); startDist = dist();
    try { vp.setPointerCapture(e.pointerId); } catch (_) {}
  });
  vp.addEventListener('pointermove', function (e) {
    if (!pts[e.pointerId]) return;
    pts[e.pointerId] = local(e);
    var c = center();
    if (count() >= 2) {
      var d = dist(); if (startDist > 0) zoomAt(d / startDist, c.x, c.y); startDist = d; moved += 99;
    }
    var now = performance.now(), dt = Math.max(1, now - lastT);
    if (count() < 2) { vx = 0.7 * vx + 0.3 * (c.x - last.x) / dt; vy = 0.7 * vy + 0.3 * (c.y - last.y) / dt; } else { vx = vy = 0; pinched = true; }
    lastT = now;
    tx += c.x - last.x; ty += c.y - last.y; moved += Math.abs(c.x - last.x) + Math.abs(c.y - last.y);
    last = c; clamp(); userMove = true; apply(); userMove = false;
  });
  function up(e) {
    if (!pts[e.pointerId]) return;
    delete pts[e.pointerId];
    if (!count() && moved < 8 && downTarget) open(downTarget);
    else if (!count() && performance.now() - lastT < 80) glide();
    if (!count()) downTarget = null;
    last = count() ? center() : null; startDist = dist();
  }
  vp.addEventListener('pointerup', up); vp.addEventListener('pointercancel', function (e) { moved = 99; up(e); });
  // keyboard / assistive activation (pointer taps are handled above)
  vp.addEventListener('click', function (e) {
    if (e.detail !== 0) { e.preventDefault(); return; }
    var t = e.target.closest('.pn-up, .pn, .pn-note'); if (t) open(t);
  });
  vp.addEventListener('wheel', function (e) {
    if (!(e.ctrlKey || e.metaKey) && !root.classList.contains('full')) return;
    e.preventDefault(); var c = local(e); zoomAt(Math.exp(-e.deltaY * 0.0022), c.x, c.y);
  }, { passive: false });

  root.querySelectorAll('[data-act]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var a = btn.dataset.act, vw = vpW(), vh = vp.clientHeight;
      if (a === 'in') zoomAt(1.35, vw / 2, vh / 2, 1);
      else if (a === 'out') zoomAt(1 / 1.35, vw / 2, vh / 2, 1);
      else if (a === 'me') { if (nodes.elliot) centerOn(nodes.elliot, Math.max(s, 0.8)); }
      else if (a === 'mini') { var on2 = root.classList.toggle('mini-off'); btn.setAttribute('aria-pressed', on2 ? 'false' : 'true'); }
      else if (a === 'fit') { if (closeMode) setClose(false); wholeView(); }
      else if (a === 'close') { setClose(!closeMode); if (closeMode) initial0(); else wholeView(); }
      else if (a === 'his' || a === 'hers') showSide(a);
      else if (a === 'couple') showCouple();
      else if (a === 'family') { if (!closeMode) setClose(true); initial0(); } // polish round (6 Nov 2026): “Bobby’s family”, the opening view
      else if (a === 'deep') {
        showDeep = !showDeep; btn.setAttribute('aria-pressed', showDeep ? 'true' : 'false'); btn.textContent = showDeep ? 'Hide the oldest generations' : 'Show the oldest generations';
        if (!showDeep) expanded = {};
        render(); if (showDeep) showSide('hers'); else showCouple();
      }
      else if (a === 'full') {
        var on = !root.classList.contains('full');
        root.classList.toggle('full', on); document.documentElement.classList.toggle('ped-locked', on);
        btn.setAttribute('aria-pressed', on ? 'true' : 'false'); btn.textContent = on ? 'Close' : 'Full screen';
        setTimeout(function () { fit(); }, 30);
      }
    });
  });

  // “More views ▾” (6 Nov 2026): the other views and the featured lines, folded under one toggle
  (function () { var mb = root.querySelector('.ped-more-btn'), mv = root.querySelector('#ped-more'); if (!mb || !mv) return;
    mb.addEventListener('click', function () { var on = mv.hidden; mv.hidden = !on; mb.setAttribute('aria-expanded', on ? 'true' : 'false'); });
  })();

  // ---------- featured lines ("Path to the Mishpat Tzedek") ----------
  function wholeView() { var b = nodes.henny; if (!b) return fit(); var vw = vpW(), vh = vp.clientHeight; s = vw < 700 ? 0.7 : 0.62;
    var mx = vw < 700 || !nodes.elimelech || !nodes.roiza ? b.x + (b.w || W) / 2 : (nodes.elimelech.x + nodes.roiza.x + W) / 2; tx = vw / 2 - mx * s; ty = vh - (b.y + H + 24) * s; clamp(); apply(1); }
  function centerOn(n, sc) {
    var vw = vpW(), vh = vp.clientHeight; s = sc || s;
    tx = vw / 2 - (n.x + (n.w || W) / 2) * s; ty = vh / 2 - (n.y + H / 2) * s; clamp(); apply(1);
    var b = canvas.querySelector('.pn[data-id="' + n.p.id + '"]:not(.pn-dup)'); if (b) { b.classList.remove('pn-flash'); void b.offsetWidth; b.classList.add('pn-flash'); }
  }
  function showPath(f) {
    var ns = f.people.map(function (id) { return nodes[id]; }).filter(Boolean);
    if (!ns.length) return;
    var x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    ns.forEach(function (n) { x0 = Math.min(x0, n.x); x1 = Math.max(x1, n.x + (n.w || W)); y0 = Math.min(y0, n.y); y1 = Math.max(y1, n.y + H); });
    var vw = vpW(), vh = vp.clientHeight, pad = 10;
    var fitS = Math.min(1, (vw - pad * 2) / (x1 - x0 + 16), (vh - pad * 2) / (y1 - y0 + 16));
    if (fitS < 0.45) return centerOn(ns[ns.length - 1], 0.62); // phone: start at the Mishpat Tzedek; the steps below walk down the line
    s = fitS; tx = vw / 2 - ((x0 + x1) / 2) * s; ty = vh / 2 - ((y0 + y1) / 2) * s; clamp(); apply(1);
  }
  function pathSteps(f) {
    var note = root.querySelector('[data-path-note="' + f.id + '"]'); if (!note) return;
    var box = note.querySelector('.ped-path-steps');
    if (!box) { box = el('span', 'ped-path-steps'); note.insertBefore(box, note.firstChild); }
    box.textContent = '';
    f.people.slice().reverse().forEach(function (id, i) {
      var p = byId[id]; if (!p) return;
      if (i) box.appendChild(el('span', 'ped-path-arrow', '↓'));
      var c = el('button', 'ped-step', p.short || p.name); c.type = 'button';
      c.addEventListener('click', function () { if (nodes[id]) centerOn(nodes[id], Math.max(s, 0.62)); });
      box.appendChild(c);
    });
  }
  root.querySelectorAll('[data-path]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var f = (D.paths || []).filter(function (x) { return x.id === btn.dataset.path; })[0]; if (!f) return;
      var on = !(pathOn && pathOn.id === f.id);
      pathOn = on ? f : null; lineSet = {}; if (on) f.people.forEach(function (x) { lineSet[x] = 1; }); // a featured line opens its own folded boxes
      root.querySelectorAll('[data-path]').forEach(function (b2) { b2.setAttribute('aria-pressed', on && b2 === btn ? 'true' : 'false'); });
      root.querySelectorAll('[data-path-note]').forEach(function (p) { p.hidden = !(on && p.dataset.pathNote === f.id); });
      root.classList.toggle('path-on', on);
      render(); if (on) { pathSteps(f); showPath(f); } else showCouple();
    });
  });
  function expandAt(id) {
    expanded[id] = true; render();
    var n = nodes[id]; if (!n) return;
    var vw = vpW(), vh = vp.clientHeight; s = Math.max(s, 0.45);
    tx = vw / 2 - (n.x + W / 2) * s; ty = vh - (n.y + H + 14) * s; clamp(); apply(1);
  }
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && root.classList.contains('full') && !sheet.open) root.querySelector('[data-act=full]').click();
  });
  window.addEventListener('resize', function () { clamp(); apply(); });
  document.addEventListener('bf-theme', function () { mini.draw(); mini.view(); });

  // ---------- details sheet ----------
  var sheet = document.getElementById('person-sheet');
  var body = sheet.querySelector('.ps-body');
  function srcLinks(ids) {
    var wrap = el('p', 'ps-src');
    wrap.appendChild(document.createTextNode('Sources: '));
    (ids || []).forEach(function (id, i) {
      var s = D.sources[id]; if (!s) return;
      var a = el('a', null, s.n + ' ' + s.short); a.href = '#src-' + s.n;
      a.addEventListener('click', function () { sheet.close(); });
      if (i) wrap.appendChild(document.createTextNode(' · '));
      wrap.appendChild(a);
    });
    return wrap;
  }
  function row(dl, k, v, he) {
    if (!v) return; var d = el('div'); d.appendChild(el('dt', null, k));
    var dd = el('dd'); if (he) { var b = el('bdi', 'he', v); b.lang = 'he'; b.dir = 'rtl'; dd.appendChild(b); } else dd.textContent = v;
    d.appendChild(dd); dl.appendChild(d);
  }
  function confBlock(c, note) {
    var p = el('p', 'ps-conf');
    var badge = el('span', 'conf conf-' + (c || 'possible'), c || 'not rated'); p.appendChild(badge);
    p.appendChild(document.createTextNode(' ' + (note || D.confText[c] || '')));
    return p;
  }
  function siblingsOf(p) {
    return D.people.filter(function (q) { return q.id !== p.id && !q.living && ((p.father && q.father === p.father) || (p.mother && q.mother === p.mother)); });
  }
  function childrenOf(id) { return D.people.filter(function (q) { return !q.living && (q.father === id || q.mother === id); }); }
  function spouseOf(p) { var s = p.sp && byId[p.sp]; if (s) return s; return D.people.filter(function (q) { return !q.living && q.sp === p.id; })[0]; }
  function label(q) { return q.name + (q.hyd || q.memorial ? ' הי״ד' : ''); }
  function chip(q, from) {
    var b = el('button', 'ps-chip', label(q)); b.type = 'button';
    b.addEventListener('click', function () { showPerson(q.id, { back: from }); });
    return b;
  }
  function chipRow(dl, k, list, from) {
    if (!list.length) return; var d = el('div'); d.appendChild(el('dt', null, k));
    var dd = el('dd', 'ps-chips'); list.forEach(function (q) { dd.appendChild(chip(q, from)); }); d.appendChild(dd); dl.appendChild(d);
  }
  function famLine(q) {
    var bits = [];
    var y = dates(q); if (y) bits.push(y);
    var s = spouseOf(q); if (s) bits.push('m. ' + s.name); else if (q.spouse_name) bits.push('m. ' + q.spouse_name);
    var k = childrenOf(q.id).length; if (k) bits.push(k + (k === 1 ? ' child' : ' children'));
    return bits.join(' · ');
  }
  function growAt(id) { // one more generation on this branch, keeping that person where they were on the screen
    var n0 = nodes[id], sx = n0 ? n0.x * s + tx : 0, sy = n0 ? n0.y * s + ty : 0;
    closeOpen[id] = 1; render();
    var n1 = nodes[id]; if (n0 && n1) { tx = sx - n1.x * s; ty = sy - n1.y * s; clamp(); apply(1); }
    var sr = root.querySelector('.ped-sr'); if (sr) sr.textContent = 'Parents shown above ' + ((byId[id] || {}).short || (byId[id] || {}).name || '');
  }
  function setClose(on) {
    closeMode = on; if (on) closeOpen = {};
    var cb = root.querySelector('[data-act=close]'); if (cb) { cb.setAttribute('aria-pressed', on ? 'false' : 'true'); cb.textContent = on ? 'Every generation' : 'Close family only'; }
    root.classList.toggle('ped-closed', on);
    render();
  }
  window.benderTreeClose = function (on) { setClose(on !== false); };
  window.benderTreeState = function () { return { close: closeMode, boxes: canvas ? canvas.querySelectorAll('.pn').length : 0, ups: canvas ? canvas.querySelectorAll('.pn-up').length : 0 }; };
  function open(t) {
    if (t.dataset.up) return growAt(t.dataset.up);
    if (t.dataset.note) {
      body.textContent = '';
      var nt = notes.filter(function (x) { return x.side === t.dataset.note; })[0];
      body.appendChild(el('p', 'ps-rel', nt.side === 'his' ? 'Elimelech’s side' : 'Roiza’s side'));
      body.appendChild(el('h3', null, nt.title));
      body.appendChild(el('p', null, nt.text));
      body.appendChild(confBlock(nt.confidence));
      body.appendChild(srcLinks(nt.sources));
      if (typeof sheet.showModal === 'function') sheet.showModal(); else sheet.setAttribute('open', '');
    } else showPerson(t.dataset.id, { dup: t.dataset.dup });
  }
  function showPerson(id, opt) {
    opt = opt || {};
    var p = byId[id]; if (!p) return;
    var n = nodes[id];
    body.textContent = '';
    if (opt.back && byId[opt.back]) {
      var bk = el('button', 'ps-back', '← ' + byId[opt.back].name); bk.type = 'button';
      bk.addEventListener('click', function () { showPerson(opt.back); });
      body.appendChild(bk);
    }
    var rel = n && n.rel && n.depth !== 0 ? n.rel : p.relation;
    var head = el('div', 'ps-head'), cat = p.rb ? 'rabbi' : (p.memorial || p.hyd) ? 'hyd' : p.living ? 'living' : (p.side || 'child');
    var ini = (p.name || '?').replace(/^(R[’']|Rabbi|Rav|HaRav|the)\s+/i, '').replace(/^[^A-Za-z\u00C0-\u024F\u0590-\u05FF]+/, '').charAt(0) || '?';
    var av = el('span', 'ps-av ps-av-' + cat, ini.toUpperCase()); av.setAttribute('aria-hidden', 'true'); head.appendChild(av);
    var ht = el('div', 'ps-ht');
    if (rel) ht.appendChild(el('p', 'ps-rel', rel));
    ht.appendChild(el('h3', null, p.name));
    if (p.name_he) { var he = el('p', 'ps-he he', p.name_he + (p.memorial || p.hyd ? ' הי״ד' : '')); he.lang = 'he'; he.dir = 'rtl'; ht.appendChild(he); }
    if (p.title) ht.appendChild(el('p', 'ps-title', p.title));
    head.appendChild(ht); body.appendChild(head);
    var tags = el('p', 'ps-tags');
    tags.appendChild(el('span', 'ps-src conf conf-' + (p.confidence || 'possible'), p.confidence || 'not rated'));
    if (p.dl && !p.focus && p.id !== 'elliot') tags.appendChild(el('span', 'tag tag-dl', 'Direct line'));
    if (p.rb) tags.appendChild(el('span', 'tag tag-rb', 'Rabbi'));
    if (p.notable) tags.appendChild(el('span', 'tag tag-nb', '★ Notable rabbi'));
    if (p.memorial || p.hyd) tags.appendChild(el('span', 'tag tag-hyd', 'Holocaust victim'));
    if (p.collateral) tags.appendChild(el('span', 'tag', 'Wider family'));
    if (p.deep) tags.appendChild(el('span', 'tag', 'Old pedigree'));
    
    body.appendChild(tags);
    if (p.erel && !p.focus) body.appendChild(el('p', 'ps-erel', p.erel));
    if (p.link) body.appendChild(el('p', 'ps-nb-link', p.link));
    if (p.bio) body.appendChild(el('p', 'ps-nb-bio', p.bio));
    var dsp = dates(p); if (dsp && !p.living) body.appendChild(el('p', 'ps-dates', dsp + (p.place ? ' · ' + p.place : '')));
    var dl = el('dl', 'ps-dl');
    var n0 = dl.childNodes.length; row(dl, 'Also recorded as', p.also); row(dl, 'Born', p.born); row(dl, 'Died', p.died); row(dl, 'Place', p.place); for (var i0 = n0; i0 < dl.childNodes.length; i0++) dl.childNodes[i0].classList.add('ps-src');
    if (!p.living) {
      if (p.collateral || !n) chipRow(dl, 'Parents', [p.father, p.mother].filter(function (x) { return x && byId[x]; }).map(function (x) { return byId[x]; }), id);
      var sp = spouseOf(p);
      if (sp) chipRow(dl, 'Married', [sp], id); else row(dl, 'Married', p.spouse_name);
      if (p.collateral || !n) chipRow(dl, 'Children', childrenOf(id), id);
      row(dl, 'Children on Geni', p.children_names);
    }
    body.appendChild(dl);
    if (!p.living) {
      var sib = siblingsOf(p);
      if (sib.length) {
        var det = el('details', 'ps-sibs');
        det.appendChild(el('summary', null, 'Brothers & sisters and their families (' + sib.length + ')'));
        var ul = el('ul', 'ps-siblist');
        sib.forEach(function (q) {
          var li = el('li'); li.appendChild(chip(q, id));
          var fl = famLine(q); if (fl) li.appendChild(el('span', 'ps-fam', fl));
          if (p.father && p.mother && q.father && q.mother && (p.father !== q.father || p.mother !== q.mother)) li.appendChild(el('span', 'ps-fam ps-half', 'half-' + (q.relation && /sister|aunt/.test(q.relation) ? 'sister' : 'brother') + (q.mother !== p.mother && byId[q.mother] ? ', mother ' + byId[q.mother].name : '')));
          ul.appendChild(li);
        });
        det.appendChild(ul); body.appendChild(det);
      }
    }
    if (p.note) body.appendChild(el('p', 'ps-note' + (/Survived the Łódź|His name, Elimelech/.test(p.note) ? '' : ' ps-src'), p.note));
    if (p.book && p.book.length) {
      var bk = el('div', 'ps-book');
      var bh = el('p', 'ps-book-h'); bh.appendChild(el('span', null, 'From Avigail’s book, Roots ')); bh.appendChild(el('span', 'ps-src conf conf-interview', 'family source (interview)')); bk.appendChild(bh);
      var bul = el('ul');
      p.book.forEach(function (b) { var li = el('li', b.conflict ? 'ps-conflict ps-src' : null, b.t + (b.p ? ' (p. ' + b.p + ')' : '')); bul.appendChild(li); });
      bk.appendChild(bul);
      var rl = el('a', 'ps-book-link', 'Read it in “Roots” →'); rl.href = 'roots#roots' + (p.book_essay ? '-' + p.book_essay : ''); rl.addEventListener('click', function () { try { sheet.close(); } catch (e) {} });
      bk.appendChild(rl); body.appendChild(bk);
    }
    if (p.memorial) body.appendChild(el('p', 'ps-note', 'Killed in the Holocaust; remembered on the family’s headstones. הי״ד'));
    else if (p.hyd) body.appendChild(el('p', 'ps-note', 'Killed in the Holocaust. הי״ד'));
    if (opt.dup) body.appendChild(el('p', 'ps-note', 'This ancestor is reached by two routes (cousins married, common in the old rabbinic families). The full line above is shown at the first place he or she appears.'));
    [confBlock(p.confidence, p.confidence_note), srcLinks(p.sources)].forEach(function (x) { if (x) { (x.classList || { add: function () {} }).add('ps-src'); body.appendChild(x); } });
    if (n && n.more && !opt.dup) {
      var ob = el('button', 'ps-more', 'Open the ' + n.more + ' ancestors above (possible, from old pedigrees)'); ob.type = 'button';
      ob.addEventListener('click', function () { sheet.close(); expandAt(p.id); });
      var op = el('p'); op.appendChild(ob); body.appendChild(op);
    }
    if (n && opt.back) {
      var sb = el('button', 'ps-more', 'Show on the chart'); sb.type = 'button';
      sb.addEventListener('click', function () { sheet.close(); centerOn(n, Math.max(s, 0.62)); });
      var sbp = el('p'); sbp.appendChild(sb); body.appendChild(sbp);
    }
    if (p.erel && !p.focus && p.id !== 'roiza' && lineTo(p.id) && lineTo(p.id).length > 2) {
      var lb = el('button', 'ps-more', 'Show the line from Bobby on the chart'); lb.type = 'button';
      lb.addEventListener('click', function () { showLine(p.id); });
      var lbp = el('p'); lbp.appendChild(lb); body.appendChild(lbp);
    }
    if (p.geni) {
      var g = el('a', 'ps-ext ps-src', 'View this profile on Geni ↗'); g.href = p.geni; g.target = '_blank'; g.rel = 'noopener noreferrer';
      var gp = el('p'); gp.appendChild(g); body.appendChild(gp);
    }
    var inner = sheet.querySelector('.ps-inner'); if (inner) inner.scrollTop = 0;
    if (!sheet.open) { if (typeof sheet.showModal === 'function') sheet.showModal(); else sheet.setAttribute('open', ''); }
  }

  // ---------- a line from Elimelech up to any ancestor (the "Great rabbis" cards) ----------
  function lineTo(id) {
    var from = 'henny'; if (!byId[from] || !byId[id]) return null;
    var prev = {}; prev[from] = null; var q = [from];
    while (q.length) {
      var x = q.shift(); if (x === id) break; var p = byId[x];
      [p.father, p.mother].forEach(function (k) { if (k && byId[k] && !(k in prev)) { prev[k] = x; q.push(k); } });
    }
    if (!(id in prev)) return null;
    var out = []; for (var c = id; c; c = prev[c]) out.unshift(c);
    return out; // child (Elimelech) first, ancestor last
  }
  function clearLine() {
    lineSet = {}; if (pathOn && pathOn.id === 'line') pathOn = null;
    var nt = root.querySelector('[data-path-note="line"]'); if (nt) nt.hidden = true;
    if (!pathOn) root.classList.remove('path-on');
  }
  function showLine(id) {
    var ids = lineTo(id); if (!ids) { showPerson(id); return; }
    if (sheet.open) sheet.close();
    root.scrollIntoView({ block: 'start' });
    var fp = (D.paths || []).filter(function (f) { return f.people[f.people.length - 1] === id; })[0];
    if (fp) {
      var b = root.querySelector('[data-path="' + fp.id + '"]');
      if (b) { if (!(pathOn && pathOn.id === fp.id)) b.click(); else { pathSteps(fp); showPath(fp); } return; }
    }
    var f = { id: 'line', people: ids };
    lineSet = {}; ids.forEach(function (x) { lineSet[x] = 1; });
    pathOn = f;
    root.querySelectorAll('[data-path]').forEach(function (b2) { b2.setAttribute('aria-pressed', 'false'); });
    root.querySelectorAll('[data-path-note]').forEach(function (p) { p.hidden = p.dataset.pathNote !== 'line'; });
    var a = byId[id], txt = root.querySelector('.ped-line-text');
    if (txt) txt.textContent = 'From Bobby up to ' + a.name + ': ' + (ids.length - 1) + ' generations' + (a.erel ? ' (' + a.erel.split(' · ')[0] + ')' : '') + '. Tap a name to jump to it.';
    root.classList.add('path-on');
    render(); pathSteps(f); showPath(f);
    var vpTop = vp.getBoundingClientRect().top; if (vpTop > window.innerHeight * 0.55) window.scrollBy(0, vpTop - window.innerHeight * 0.3);
  }
  var clr = root.querySelector('.ped-line-clear');
  if (clr) clr.addEventListener('click', function () { clearLine(); render(); showCouple(); });
  document.querySelectorAll('[data-line]').forEach(function (b) { b.addEventListener('click', function () { showLine(b.dataset.line); }); });
  window.benderShowPerson = function (id) { showPerson(id); };
  // Jump to anyone (the search): on the chart when they are a box (opening a folded line if needed), else straight to their details.
  window.benderFocus = function (id) {
    var p = byId[id]; if (!p) return;
    var inChart = (D.inChart || []).indexOf(id) >= 0;
    if (!inChart) { showPerson(id); return; }
    if (!nodes[id] || canvas.querySelector('.pn[data-id="' + id + '"]') === null) {
      var l = lineTo(id);
      if (l) { showLine(id); setTimeout(function () { if (nodes[id]) centerOn(nodes[id], Math.max(s, 0.7)); showPerson(id); }, 650); return; }
    }
    root.scrollIntoView({ block: 'start' });
    setTimeout(function () { if (nodes[id]) centerOn(nodes[id], Math.max(s, 0.7)); showPerson(id); }, 350);
  };
  (function () { var m = /^#p\/([\w-]+)$/.exec(location.hash); if (m && byId[m[1]]) setTimeout(function () { window.benderFocus(m[1]); }, 400); })();
  (function () { // drag the sheet down to close it (phones)
    var inner = sheet.querySelector('.ps-inner'), y0 = null, dy = 0;
    inner.addEventListener('touchstart', function (e) { if (inner.scrollTop > 0) { y0 = null; return; } y0 = e.touches[0].clientY; dy = 0; }, { passive: true });
    inner.addEventListener('touchmove', function (e) { if (y0 == null) return; dy = e.touches[0].clientY - y0; if (dy > 0) { inner.style.transform = 'translateY(' + dy + 'px)'; inner.style.transition = 'none'; } }, { passive: true });
    inner.addEventListener('touchend', function () { if (y0 == null) return; inner.style.transition = ''; inner.style.transform = ''; if (dy > 110) sheet.close(); y0 = null; });
  })();
  window.benderShowLine = function (id) { showLine(id); };
  document.querySelectorAll('[data-person]').forEach(function (b) { b.addEventListener('click', function () { showPerson(b.dataset.person); }); });
  sheet.querySelector('.ps-close').addEventListener('click', function () { sheet.close ? sheet.close() : sheet.removeAttribute('open'); });
  sheet.addEventListener('click', function (e) { if (e.target === sheet) sheet.close(); });

  // first view
  // phones (3 Nov 2026): open at readable full size, centred on Bobby, with a one-time hint; wide screens see the whole tree
  function showBobby() { var b = nodes.henny || nB; if (!b) return showCouple(); centerOn(b, 1); }
  // phones (3 Nov 2026, access pass): Bobby at full, readable size; with the close family only (calm pass) there is little to pan
  function initial0() { if (vp.clientWidth < 700) showBobby(); else fit(); }
  function initial() { initial0(); tip(); }
  function tip() {
    var t = root.querySelector('.ped-tip'); if (!t) return;
    var seen = false; try { seen = localStorage.getItem('bf-tree-tip') === '1'; } catch (_) {}
    if (seen) return; t.hidden = false;
    var done = function () { t.hidden = true; try { localStorage.setItem('bf-tree-tip', '1'); } catch (_) {} };
    var b = t.querySelector('button'); if (b) b.addEventListener('click', done);
    vp.addEventListener('pointerdown', function () { setTimeout(done, 1200); }, { once: true });
  }
  if (document.readyState === 'complete') initial(); else window.addEventListener('load', initial);
  initial();
})();
