/* Mapa de lluvia mensual GPM IMERG y su anomalía frente a la normal 2001-2020 (pestaña Gráficas), 8 dic. 2026.
   Lee la rama «imerg» (la arma .github/workflows/imerg.yml). Cubre todos los distritos de Tumbes, Piura, Lambayeque
   y La Libertad, tengan o no estación: el valor de cada distrito es el de la celda de 0,1° de su capital. */
(function () {
  'use strict';
  if (window.__tbImerg) return; window.__tbImerg = 1;
  var BASE = 'https://raw.githubusercontent.com/rezavalas/elninopiura/refs/heads/imerg/';
  var MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  // escalas: lluvia (mm del mes) y anomalía (% de la normal)
  var ESC_MM = [[0, '#FFFFFF'], [1, '#E3F2FD'], [5, '#B3E5FC'], [10, '#81D4FA'], [25, '#4FC3F7'], [50, '#29B6F6'], [100, '#1E88E5'],
    [200, '#3949AB'], [400, '#6A1B9A'], [800, '#AD1457']];
  var ESC_AN = [[-100, '#8D4004'], [-75, '#B8651B'], [-50, '#D9A05B'], [-25, '#F0D9A8'], [-10, '#F5F5F5'], [10, '#D7EFD9'], [25, '#A5D6A7'],
    [50, '#66BB6A'], [100, '#26A69A'], [200, '#00838F'], [400, '#1A237E']];
  var st = { meta: null, normal: null, anios: {}, y: null, m: null, modo: 'mm', dep: 'Piura', mapa: null, capa: null, puntos: null, dis: null };

  function $(s, r) { return (r || document).querySelector(s); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function json(u) { return fetch(u, { cache: 'no-cache' }).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }); }
  function n0(x) { return x == null ? '—' : String(Math.round(x)); }
  function color(esc0, v) { var c = esc0[0][1]; for (var i = 0; i < esc0.length; i++) if (v >= esc0[i][0]) c = esc0[i][1]; return c; }
  function hex(c) { return [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)]; }
  function cargarScript(src) { return new Promise(function (ok, no) { var s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = no; document.head.appendChild(s); }); }
  function leaflet() {
    if (window.L) return Promise.resolve(window.L);
    if (!document.querySelector('link[href$="leaflet.css"]')) { var l = document.createElement('link'); l.rel = 'stylesheet'; l.href = 'leaflet.css'; document.head.appendChild(l); }
    return cargarScript('leaflet.js').catch(function () {
      var l = document.createElement('link'); l.rel = 'stylesheet'; l.href = 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.css'; document.head.appendChild(l);
      return cargarScript('https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.js');
    }).then(function () { return window.L; });
  }
  function distritos() {
    if (st.dis) return Promise.resolve(st.dis);
    return json('distritos.json').catch(function () { return json('https://rezavalas.github.io/elninopiura/distritos.json'); })
      .then(function (d) { st.dis = d.map(function (x) { return { ub: String(x[0]), nom: x[1], prov: x[2], dep: x[3], lat: x[4], lon: x[5] }; }); return st.dis; });
  }
  function celda(lat, lon) {
    var G = st.meta.grilla, j = Math.round((lat - G.lat[0]) / 0.1), i = Math.round((lon - G.lon[0]) / 0.1);
    return j >= 0 && j < G.lat.length && i >= 0 && i < G.lon.length ? [j, i] : null;
  }
  function mes() { return (st.anios[st.y] || {})[st.y + '-' + String(st.m).padStart(2, '0')]; }
  function valor(j, i) {
    var M = mes(); if (!M) return null;
    var mm = M.mm[j] && M.mm[j][i], nor = st.normal && st.normal.mm[st.m - 1][j] && st.normal.mm[st.m - 1][j][i];
    return { mm: mm, normal: nor, an: mm != null && nor != null && nor >= 5 ? (mm / nor - 1) * 100 : null, dif: mm != null && nor != null ? mm - nor : null };
  }

  /* ---------- mapa ---------- */
  function raster() {
    var G = st.meta.grilla, ny = G.lat.length, nx = G.lon.length, c = document.createElement('canvas');
    c.width = nx; c.height = ny;
    var ctx = c.getContext('2d'), img = ctx.createImageData(nx, ny);
    // solo las celdas a menos de 0,3° de alguna capital de distrito (las cuatro regiones), el resto transparente
    var cerca = st._cerca;
    if (!cerca) {
      cerca = st._cerca = [];
      for (var j = 0; j < ny; j++) for (var i = 0; i < nx; i++) {
        var la = G.lat[j], lo = G.lon[i];
        cerca.push(st.dis.some(function (d) { return Math.abs(d.lat - la) < 0.3 && Math.abs(d.lon - lo) < 0.3; }));
      }
    }
    for (var y = 0; y < ny; y++) for (var x = 0; x < nx; x++) {
      var j2 = ny - 1 - y, v = valor(j2, x), k = (y * nx + x) * 4, col = null;
      if (cerca[j2 * nx + x] && v) {
        if (st.modo === 'mm' && v.mm != null) col = color(ESC_MM, v.mm);
        else if (st.modo === 'an' && v.an != null) col = color(ESC_AN, v.an);
        else if (st.modo === 'an' && v.dif != null) col = '#E0E0E0';      // normal casi cero: sin porcentaje
      }
      if (col) { var r = hex(col); img.data[k] = r[0]; img.data[k + 1] = r[1]; img.data[k + 2] = r[2]; img.data[k + 3] = 200; }
    }
    ctx.putImageData(img, 0, 0);
    return c.toDataURL();
  }
  function pintarMapa() {
    var L = window.L, G = st.meta.grilla;
    var b = [[G.lat[0] - 0.05, G.lon[0] - 0.05], [G.lat[G.lat.length - 1] + 0.05, G.lon[G.lon.length - 1] + 0.05]];
    if (!st.mapa) {
      st.mapa = L.map('im-mapa', { zoomControl: true, attributionControl: true, scrollWheelZoom: false }).fitBounds([[-9.0, -81.4], [-3.4, -77.0]]);
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 11, attribution: '© OpenStreetMap · lluvia: NASA GPM IMERG' }).addTo(st.mapa);
      st.puntos = L.layerGroup().addTo(st.mapa);
      // el contenedor recién mostrado puede no tener tamaño todavía: se vuelve a encuadrar
      [150, 600].forEach(function (t) { setTimeout(function () { st.mapa.invalidateSize(); st.mapa.fitBounds([[-9.0, -81.4], [-3.4, -77.0]]); }, t); });
    }
    if (st.capa) st.mapa.removeLayer(st.capa);
    st.capa = L.imageOverlay(raster(), b, { opacity: 0.85, className: 'im-raster' }).addTo(st.mapa);
    st.puntos.clearLayers();
    st.dis.forEach(function (d) {
      var c = celda(d.lat, d.lon), v = c && valor(c[0], c[1]);
      L.circleMarker([d.lat, d.lon], { radius: 3, weight: 1, color: '#0E1C2F', fillColor: '#fff', fillOpacity: 1 })
        .bindTooltip('<b>' + esc(d.nom) + '</b> (' + esc(d.prov) + ', ' + esc(d.dep) + ')<br>' + texto(v), { direction: 'top' }).addTo(st.puntos);
    });
  }
  function texto(v) {
    if (!v || v.mm == null) return 'Sin dato del mes';
    return n0(v.mm) + ' mm · normal ' + n0(v.normal) + ' mm' + (v.an != null ? ' · ' + (v.an >= 0 ? '+' : '') + n0(v.an) + ' %' : v.dif != null ? ' · ' + (v.dif >= 0 ? '+' : '') + n0(v.dif) + ' mm' : '');
  }
  function leyenda() {
    var E = st.modo === 'mm' ? ESC_MM : ESC_AN;
    return E.map(function (x, i) {
      var t = st.modo === 'mm' ? (i < E.length - 1 ? x[0] + '–' + E[i + 1][0] : '≥ ' + x[0]) + ' mm'
        : (i === 0 ? '≤ −75 %' : i < E.length - 1 ? (x[0] > 0 ? '+' : '') + x[0] + ' a ' + (E[i + 1][0] > 0 ? '+' : '') + E[i + 1][0] + ' %' : '≥ +' + x[0] + ' %');
      return '<span><i style="background:' + x[1] + '"></i>' + t + '</span>';
    }).join('') + (st.modo === 'an' ? '<span><i style="background:#E0E0E0"></i>Normal menor de 5 mm</span>' : '');
  }
  function tabla() {
    var L = st.dis.filter(function (d) { return d.dep === st.dep; }).map(function (d) { var c = celda(d.lat, d.lon); return { d: d, v: c && valor(c[0], c[1]) }; });
    L.sort(function (a, b) { return ((b.v && b.v.mm) || -1) - ((a.v && a.v.mm) || -1); });
    return '<table class="im-tab"><thead><tr><th>Distrito</th><th>Provincia</th><th>Mes (mm)</th><th>Normal (mm)</th><th>Anomalía</th></tr></thead><tbody>'
      + L.map(function (x) {
        var v = x.v || {};
        var an = v.an != null ? (v.an >= 0 ? '+' : '') + n0(v.an) + ' %' : v.dif != null ? (v.dif >= 0 ? '+' : '') + n0(v.dif) + ' mm' : '—';
        return '<tr><td>' + esc(x.d.nom) + '</td><td>' + esc(x.d.prov) + '</td><td>' + n0(v.mm) + '</td><td>' + n0(v.normal) + '</td><td>' + an + '</td></tr>';
      }).join('') + '</tbody></table>';
  }
  function pintar() {
    var c = $('#im-card'); if (!c || !st.meta) return;
    var M = mes();
    $('[data-im="modo"]', c).innerHTML = [['mm', 'Lluvia del mes'], ['an', 'Anomalía (% de la normal)']].map(function (x) { return '<button type="button" data-v="' + x[0] + '" aria-pressed="' + (st.modo === x[0]) + '">' + x[1] + '</button>'; }).join('');
    $('#im-ley', c).innerHTML = leyenda();
    $('#im-info', c).textContent = M
      ? MESES[st.m - 1].replace(/^./, function (x) { return x.toUpperCase(); }) + ' de ' + st.y + ': ' + M.dias + ' de ' + M.dias_mes + ' días (' + M.fuentes.join(' y ') + ')'
        + (M.dias < M.dias_mes ? '. Mes en curso o incompleto: el mapa se pinta cuando tiene el 90 % de los días.' : '.')
        + (st.normal ? ' Normal: ' + st.normal.periodo + ', IMERG Final.' : ' La normal 2001-2020 aparece cuando termine de bajar la historia.')
      : 'Sin datos de ese mes todavía.';
    $('#im-dep', c).innerHTML = ['Tumbes', 'Piura', 'Lambayeque', 'La Libertad'].map(function (d) { return '<option' + (d === st.dep ? ' selected' : '') + '>' + d + '</option>'; }).join('');
    $('#im-tabla', c).innerHTML = tabla();
    leaflet().then(pintarMapa).catch(function () { $('#im-mapa', c).innerHTML = '<p class="tb-mini">No se pudo cargar el mapa.</p>'; });
  }
  function cambiarMes() {
    var c = $('#im-card');
    (st.anios[st.y] ? Promise.resolve() : json(BASE + 'mensual/' + st.y + '.json').then(function (d) { st.anios[st.y] = d; })).then(pintar)
      .catch(function () { $('#im-info', c).textContent = 'No se pudo leer ' + st.y + '.'; });
  }
  function tarjeta() {
    var g = $('#graficas .tb-gv-grid') || $('#graficas'); if (!g || $('#im-card')) return;
    var a = document.createElement('article'); a.className = 'tb-card tb-wide'; a.id = 'im-card';
    a.innerHTML = '<h2>Lluvia mensual por satélite (GPM IMERG) y anomalía</h2>'
      + '<div class="im-ctl"><label>Año <select id="im-y"></select></label><label>Mes <select id="im-m"></select></label></div>'
      + '<div class="tb-sel im-sel" role="group" aria-label="Qué mostrar" data-im="modo"></div>'
      + '<p class="tb-mini" id="im-info"></p><div id="im-mapa" class="im-mapa"></div><div class="tb-legend im-ley" id="im-ley"></div>'
      + '<h3 class="im-h3">Todos los distritos <select id="im-dep" aria-label="Departamento"></select></h3><div id="im-tabla"></div>'
      + '<details class="tb-mas"><summary>Cómo se calcula</summary><p class="tb-mini">GPM IMERG (NASA) estima la lluvia con satélites en una grilla de 0,1° (unos 11 km). Se usa IMERG Final, la versión de investigación corregida con pluviómetros, y para los meses recientes, que Final todavía no tiene, IMERG Late, la casi en tiempo real; cada mes dice cuál entró. Cada distrito toma la celda de su capital, por eso aparecen todos, tengan o no estación. La normal es el promedio del mes en 2001-2020 con IMERG Final; la anomalía es cuánto más o menos llovió que esa normal, en porcentaje (si la normal del mes es menor de 5 mm, en mm). Los días de IMERG van de las 19:00 a las 19:00 de Lima (días UTC). Es una estimación por satélite: en lluvias fuertes y cortas, y en la sierra, puede apartarse de los pluviómetros.</p></details>';
    g.appendChild(a);
    a.addEventListener('click', function (ev) { var b = ev.target.closest('[data-im="modo"] button'); if (b) { st.modo = b.getAttribute('data-v'); pintar(); } });
    $('#im-y', a).addEventListener('change', function () { st.y = +this.value; cambiarMes(); });
    $('#im-m', a).addEventListener('change', function () { st.m = +this.value; cambiarMes(); });
    $('#im-dep', a).addEventListener('change', function () { st.dep = this.value; $('#im-tabla', a).innerHTML = tabla(); });
  }
  function cargar() {
    tarjeta();
    var c = $('#im-card'); if (!c) return;
    Promise.all([json(BASE + 'meta.json'), distritos()]).then(function (x) {
      st.meta = x[0];
      var h = st.meta.hasta, y0 = +st.meta.desde.slice(0, 4);
      st.y = +h.slice(0, 4); st.m = +h.slice(5, 7);
      // por defecto, el último mes completo (el mes en curso todavía no se pinta)
      var dm = new Date(Date.UTC(st.y, st.m, 0)).getUTCDate();
      if (+h.slice(8, 10) < Math.ceil(dm * 0.9)) { st.m -= 1; if (!st.m) { st.m = 12; st.y -= 1; } }
      var ys = []; for (var y = +h.slice(0, 4); y >= y0; y--) ys.push(y);
      $('#im-y', c).innerHTML = ys.map(function (y) { return '<option' + (y === st.y ? ' selected' : '') + '>' + y + '</option>'; }).join('');
      $('#im-m', c).innerHTML = MESES.map(function (m, i) { return '<option value="' + (i + 1) + '"' + (i + 1 === st.m ? ' selected' : '') + '>' + m + '</option>'; }).join('');
      return json(BASE + 'normal.json').then(function (n) { st.normal = n; }, function () {});
    }).then(cambiarMes).catch(function () {
      $('#im-info', c).textContent = 'Todavía no hay datos de IMERG publicados (rama imerg): aparecen después de la primera descarga.';
    });
  }
  function vigilar() {
    var g = document.getElementById('graficas');
    if (!g) return setTimeout(vigilar, 1500);
    var hecho = false, ver = function () {
      if (!hecho && !g.hidden && g.offsetParent !== null) { hecho = true; cargar(); }
      if (hecho && st.mapa && !g.hidden) setTimeout(function () { st.mapa.invalidateSize(); }, 200);
    };
    new MutationObserver(ver).observe(g, { attributes: true, attributeFilter: ['hidden', 'class', 'style'] });
    ver();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', vigilar); else vigilar();
})();
