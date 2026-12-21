/* The family's towns on OpenStreetMap (Leaflet, self-hosted). Data: places-data.js, built from content/places.json + people.json. */
(function () {
  'use strict';
  var el = document.getElementById('family-map'), D = window.FAMILY_PLACES, L = window.L;
  if (!el || !D || !L || el.dataset.ready) return;
  el.dataset.ready = '1'; el.classList.remove('loading'); el.textContent = '';
  var touch = matchMedia('(pointer: coarse)').matches;
  var map = L.map(el, { zoomControl: false, scrollWheelZoom: false, dragging: !touch, tap: false, attributionControl: true, worldCopyJump: true, minZoom: 2, maxZoom: 13 });
  L.control.zoom({ position: 'bottomright' }).addTo(map);
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19, referrerPolicy: 'strict-origin-when-cross-origin', crossOrigin: false,
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors'
  }).addTo(map);
  var CHE = { Poland: 'פולין', Ukraine: 'אוקראינה', Belarus: 'בלארוס', Czechia: 'צ׳כיה', Germany: 'גרמניה', France: 'צרפת', USA: 'ארצות הברית', Israel: 'ישראל' };
  function LL(en, he) { return '<span class="l-en">' + en + '</span><span class="l-he" lang="he" dir="rtl">' + (he || en) + '</span>'; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  var byId = {}, markers = [];
  D.places.forEach(function (pl) {
    byId[pl.id] = pl;
    var n = pl.people.length, size = Math.round(22 + Math.min(18, Math.sqrt(n) * 4.5)), hyd = pl.people.some(function (q) { return q.h; });
    var icon = L.divIcon({ className: 'fm-pin' + (hyd ? ' fm-hyd' : '') + (D.journey.indexOf(pl.id) >= 0 ? ' fm-journey' : ''), html: '<span>' + (n || '•') + '</span>', iconSize: [size, size], iconAnchor: [size / 2, size / 2], popupAnchor: [0, -size / 2] });
    var people = pl.people.slice(0, 60).map(function (q) {
      return '<li><button type="button" data-person="' + esc(q.id) + '" class="' + (q.r ? 'is-rb' : '') + '">' + esc(q.n) + (q.h ? ' <span lang="he">הי״ד</span>' : '') + '</button>' + (q.y ? ' <small>' + esc(q.y) + '</small>' : '') + '</li>';
    }).join('');
    var evs = pl.events.map(function (e) { return '<li class="fm-ev"><small>' + esc(e.y) + '</small> ' + esc(e.t) + '</li>'; }).join('');
    var html = '<div class="fm-pop"><p class="fm-country">' + LL(esc(pl.country), esc(CHE[pl.country] || pl.country)) + '</p><h4>' + LL(esc(pl.name), esc(pl.he || pl.name)) + '</h4>' +
      (pl.note ? '<p class="fm-note">' + LL(esc(pl.note), esc(pl.noteHe || pl.note)) + '</p>' : '') +
      (n ? '<p class="fm-n">' + LL(n + (n === 1 ? ' person' : ' people') + ' of the family · tap a name for the tree', (n === 1 ? 'אדם אחד' : n + ' אנשים') + ' מן המשפחה · הקישו על שם לאילן') + '</p><ul>' + people + '</ul>' : '') + (evs ? '<ul class="fm-evs">' + evs + '</ul>' : '') + '</div>';
    var m = L.marker([pl.lat, pl.lng], { icon: icon, title: pl.name, riseOnHover: true }).bindPopup(html, { maxWidth: 270, maxHeight: 300, autoPanPadding: [20, 60] }).addTo(map);
    markers.push(m);
  });
  // Towns that sit close together (Łódź and its neighbours) would hide each other: at each zoom, markers whose circles
  // overlap on screen are fanned out in a small ring around their centre, with a thin line back to the true spot.
  var leaders = L.layerGroup().addTo(map);
  markers.forEach(function (mk, i) { mk._home = L.latLng(D.places[i].lat, D.places[i].lng); mk._r = mk.options.icon.options.iconSize[0] / 2; });
  // The first view is set below (fitTo); until then the vector renderer has no bounds, and a fan-out line drawn during that first
  // viewreset throws in Leaflet (seen 30 Oct 2026 when Piotrków, close to Łódź, joined the map). So declutter waits for `ready`.
  var ready = false;
  function declutter() {
    if (!ready) return;
    leaders.clearLayers();
    var pts = markers.map(function (mk) { return map.latLngToLayerPoint(mk._home); });
    var grp = markers.map(function (_, i) { return i; });
    function find(i) { while (grp[i] !== i) i = grp[i] = grp[grp[i]]; return i; }
    for (var i = 0; i < markers.length; i++) for (var j = i + 1; j < markers.length; j++) {
      if (pts[i].distanceTo(pts[j]) < markers[i]._r + markers[j]._r + 3) grp[find(i)] = find(j);
    }
    var groups = {}; markers.forEach(function (_, i) { var r = find(i); (groups[r] = groups[r] || []).push(i); });
    Object.keys(groups).forEach(function (k) {
      var g = groups[k];
      if (g.length === 1) { markers[g[0]].setLatLng(markers[g[0]]._home); return; }
      var cx = 0, cy = 0, rmax = 0; g.forEach(function (i) { cx += pts[i].x; cy += pts[i].y; rmax = Math.max(rmax, markers[i]._r); });
      cx /= g.length; cy /= g.length;
      var ring = Math.max(rmax * 1.25, (2 * rmax + 4) * g.length / (2 * Math.PI));
      g.sort(function (a, b) { return Math.atan2(pts[a].y - cy, pts[a].x - cx) - Math.atan2(pts[b].y - cy, pts[b].x - cx); });
      g.forEach(function (i, n) {
        var a = -Math.PI / 2 + n * 2 * Math.PI / g.length;
        var ll = map.layerPointToLatLng(L.point(cx + ring * Math.cos(a), cy + ring * Math.sin(a)));
        markers[i].setLatLng(ll);
        L.polyline([ll, markers[i]._home], { className: 'fm-leader', weight: 1, opacity: 0.7, interactive: false }).addTo(leaders);
        L.circleMarker(markers[i]._home, { radius: 2.5, className: 'fm-home', weight: 1, fillOpacity: 1, interactive: false }).addTo(leaders);
      });
    });
  }
  map.on('zoomend viewreset', declutter);

  var jp = D.journey.map(function (id) { return byId[id]; }).filter(Boolean).map(function (p) { return [p.lat, p.lng]; });
  if (jp.length > 1) L.polyline(jp, { className: 'fm-route', weight: 2.5, dashArray: '6 7', opacity: 0.95 }).addTo(map);
  function fitTo(filter, pad) {
    var pts = D.places.filter(filter).map(function (p) { return [p.lat, p.lng]; });
    if (pts.length) map.fitBounds(L.latLngBounds(pts), { padding: [pad || 24, pad || 24], maxZoom: 9, animate: true });
  }
  var views = {
    lodz: function (p) { return p.lat > 50.9 && p.lat < 52.1 && p.lng > 17.8 && p.lng < 20; },
    poland: function (p) { return p.country === 'Poland'; },
    europe: function (p) { return p.lng > -10 && p.lng < 35 && p.lat > 40; },
    world: function () { return true; }
  };
  fitTo(views.lodz, 30);
  setTimeout(function () { ready = true; declutter(); }, 0);
  var bar = document.createElement('div'); bar.className = 'fm-bar';
  bar.innerHTML = '<button type="button" data-v="lodz" aria-pressed="true">' + LL('Łódź & around', 'לודז׳ והסביבה') + '</button><button type="button" data-v="poland" aria-pressed="false">' + LL('Poland', 'פולין') + '</button><button type="button" data-v="europe" aria-pressed="false">' + LL('Europe', 'אירופה') + '</button><button type="button" data-v="world" aria-pressed="false">' + LL('The whole journey', 'המסע כולו') + '</button>' +
    (touch ? '<button type="button" class="fm-move" aria-pressed="false">' + LL('✋ Move map', '✋ הזזת המפה') + '</button>' : '');
  el.parentNode.insertBefore(bar, el);
  bar.addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b) return;
    if (b.classList.contains('fm-move')) {
      var on = b.getAttribute('aria-pressed') !== 'true'; b.setAttribute('aria-pressed', on); b.innerHTML = on ? LL('Done moving', 'סיום הזזה') : LL('✋ Move map', '✋ הזזת המפה');
      if (on) map.dragging.enable(); else map.dragging.disable(); return;
    }
    [].forEach.call(bar.querySelectorAll('[data-v]'), function (x) { x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); });
    fitTo(views[b.dataset.v]);
  });
  if (touch) { var hint = document.createElement('p'); hint.className = 'fm-hint'; hint.innerHTML = LL('Pinch to zoom · tap a town', 'צביטה להגדלה · הקישו על מקום'); el.appendChild(hint); setTimeout(function () { hint.classList.add('gone'); }, 3500); }
  // "Show on the map" buttons: fly to the town and open its note
  window.benderMapFocus = function (id) {
    var i = -1; D.places.forEach(function (p, k) { if (p.id === id) i = k; }); if (i < 0) return;
    [].forEach.call(bar.querySelectorAll('[data-v]'), function (x) { x.setAttribute('aria-pressed', 'false'); });
    map.setView(markers[i]._home, Math.max(map.getZoom(), 7), { animate: false });
    declutter(); markers[i].openPopup();
  };
  // a person's name in a popup opens them in the tree
  el.addEventListener('click', function (e) { var b = e.target.closest('[data-person]'); if (!b) return; e.preventDefault(); if (window.benderShowPerson) window.benderShowPerson(b.dataset.person); else location.href = 'tree#p/' + b.dataset.person; });
  setTimeout(function () { map.invalidateSize(); }, 200);
  if (window.benderMapPending) { var pid = window.benderMapPending; window.benderMapPending = null; setTimeout(function () { window.benderMapFocus(pid); }, 250); }
})();
