/* ERA5-Land en la pestaña Gráficas del Tablero El Niño Piura (8 dic. 2026).
   Lee la rama «era5» (la arma .github/workflows/era5_land.yml) y agrega una tarjeta con:
   - la serie de cada estación con sus vacíos rellenados por ERA5-Land (o NASA POWER, solo donde ERA5-Land todavía
     no tiene el día), cada punto con su fuente;
   - el contraste estación vs. ERA5-Land: dispersión con la recta 1:1, sesgo, RMSE y correlación, y la tabla de
     todas las estaciones;
   - la serie de ERA5-Land (o NASA POWER) en la capital de cada distrito.
   No cambia los datos ni las gráficas del tablero: las fuentes nunca se mezclan en un mismo valor.
   Para usarlo desde otro código: window.TB_ERA5.serie('Chulucanas', 'tx') -> [{fecha, valor, fuente}]. */
(function () {
  'use strict';
  if (window.__tbEra5) return; window.__tbEra5 = 1;
  var BASE = 'https://raw.githubusercontent.com/rezavalas/elninopiura/refs/heads/era5/';
  var E5 = 'ERA5-Land', NP = 'NASA POWER';
  var COL = { est: '#1565C0', e5: '#E65100', np: '#7B1FA2', grid: '#E3E9F2', txt: '#4A5B72' };
  var VARS = [
    { k: 'tx', t: 'Temp. máxima', u: '°C', d: 1 }, { k: 'tn', t: 'Temp. mínima', u: '°C', d: 1 },
    { k: 'll', t: 'Lluvia', u: 'mm', d: 1 }, { k: 'hx', t: 'Humedad máx.', u: '%', d: 0 },
    { k: 'hn', t: 'Humedad mín.', u: '%', d: 0 }, { k: 'vx', t: 'Viento máx.', u: 'km/h', d: 1 }
  ];
  var st = { est: null, v: 'tx', dep: 'Piura', dis: null, meta: null, rec: null, obs: null, cache: {} };
  var listo, resolver; listo = new Promise(function (r) { resolver = r; });

  /* ---------- utilidades ---------- */
  function $(s, r) { return (r || document).querySelector(s); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function n(x) { return x == null || x === '' || !isFinite(+x) ? null : +x; }
  function f1(x, d) { return x == null ? '—' : (+x).toFixed(d == null ? 1 : d).replace('.', ','); }
  function hoyLima() { var d = new Date(Date.now() - 5 * 3600e3); return d.toISOString().slice(0, 10); }
  function sumaDias(f, k) { var d = new Date(f + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + k); return d.toISOString().slice(0, 10); }
  function fechaCorta(f) { var m = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'set', 'oct', 'nov', 'dic']; return +f.slice(8, 10) + ' ' + m[+f.slice(5, 7) - 1]; }
  function fechaLarga(f) { return fechaCorta(f) + ' ' + f.slice(0, 4); }
  function json(u) { return fetch(u, { cache: 'no-cache' }).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }); }
  function texto(u) { return fetch(u, { cache: 'no-cache' }).then(function (r) { if (!r.ok) throw new Error(r.status); return r.text(); }); }

  /* ---------- datos del tablero (solo se leen) ---------- */
  function filas(id) {
    var D = null;
    try { var x = window.dash && window.dash.data(id); if (x && x.status === 'ok') D = x.data; } catch (e) {}
    if (D && !Array.isArray(D) && !D.c) D = D.rows || D.data || D.results || null;
    if (!D) D = window.DATA && window.DATA[id];
    if (!D) return [];
    if (Array.isArray(D)) return D;
    var c = D.c, r = D.r || D.f || [];
    if (!c) return [];
    return r.map(function (x) { var o = {}; c.forEach(function (k, i) { o[k] = x[i]; }); return o; });
  }
  // Mismas reglas que la serie diaria del tablero: máxima con 3 h o más de la tarde (11-17 h), mínima con 3 o más de
  // la madrugada (0-8 h), al revés en la humedad; viento y lluvia con 12 horas o más.
  function obsEstaciones() {
    var O = {};
    function pon(e, f, k, v) { if (v == null) return; var a = (O[e] = O[e] || {}); var r = (a[f] = a[f] || {}); if (r[k] == null) r[k] = v; }
    var H = {};
    filas('serie_estaciones').forEach(function (r) {
      if (!r.estacion || !r.hora) return;
      var f = String(r.hora).slice(0, 10), h = +String(r.hora).slice(11, 13);
      var a = ((H[r.estacion] = H[r.estacion] || {})[f] = H[r.estacion][f] || []);
      a.push({ h: h, t: n(r.temp), hr: n(r.hr), v: n(r.viento), ll: n(r.lluvia) });
    });
    Object.keys(H).forEach(function (e) {
      Object.keys(H[e]).forEach(function (f) {
        var L = H[e][f];
        function ext(k, tarde) {
          var v = L.filter(function (x) { return x[k] != null; });
          var ta = v.filter(function (x) { return x.h >= 11 && x.h <= 17; }).length >= 3, ma = v.filter(function (x) { return x.h <= 8; }).length >= 3;
          var mx = Math.max.apply(null, v.map(function (x) { return x[k]; })), mn = Math.min.apply(null, v.map(function (x) { return x[k]; }));
          return tarde ? [ta ? mx : null, ma ? mn : null] : [ma ? mx : null, ta ? mn : null];
        }
        var t = ext('t', true), hr = ext('hr', false);
        pon(e, f, 'tx', t[0]); pon(e, f, 'tn', t[1]); pon(e, f, 'hx', hr[0]); pon(e, f, 'hn', hr[1]);
        var vv = L.filter(function (x) { return x.v != null; }); if (vv.length >= 12) pon(e, f, 'vx', Math.max.apply(null, vv.map(function (x) { return x.v; })));
        var ll = L.filter(function (x) { return x.ll != null; }); if (ll.length >= 12) pon(e, f, 'll', ll.reduce(function (s, x) { return s + x.ll; }, 0));
      });
    });
    filas('serie_diaria').forEach(function (r) { ['tx', 'tn', 'hx', 'hn', 'vx', 'll'].forEach(function (k) { pon(r.estacion, r.fecha, k, n(r[k])); }); });
    ['obs_diaria', 'tum_obs', 'lam_obs', 'tru_obs'].forEach(function (id) {
      filas(id).forEach(function (r) { pon(r.estacion, r.fecha, 'tx', n(r.tx_obs)); pon(r.estacion, r.fecha, 'tn', n(r.tn_obs)); pon(r.estacion, r.fecha, 'll', n(r.lluvia_obs)); });
    });
    // el día de hoy está incompleto: no entra
    var hoy = hoyLima();
    Object.keys(O).forEach(function (e) { delete O[e][hoy]; });
    return O;
  }

  /* ---------- ERA5-Land / NASA POWER ---------- */
  function filasCsv(t) {
    var L = t.trim().split(/\r?\n/), c = L.shift().split(','), out = {};
    L.forEach(function (l) { var x = l.split(','), o = {}; c.forEach(function (k, i) { o[k] = k === 'fecha' || k === 'fuente' ? x[i] : n(x[i]); }); out[o.fecha] = o; });
    return out;
  }
  function reanal(id) {
    if (st.rec && st.rec.series[id]) {
      var c = st.rec.columnas, o = {};
      st.rec.series[id].forEach(function (x) { var r = {}; c.forEach(function (k, i) { r[k] = x[i]; }); o[r.fecha] = r; });
      return Promise.resolve(o);
    }
    if (st.cache[id]) return st.cache[id];
    return (st.cache[id] = texto(BASE + 'diario/' + id + '.csv').then(filasCsv));
  }
  function puntoDeEstacion(e) { return (st.meta.puntos || []).filter(function (p) { return p.tipo === 'estacion' && p.clave === e; })[0]; }

  // Serie de una estación con sus vacíos rellenados; cada valor con su fuente.
  function serieCompleta(e, v, R) {
    var O = (st.obs || {})[e] || {}, p = puntoDeEstacion(e), red = p && p.red || 'estación';
    // desde el primer día que la estación tiene algún dato (aunque no mida esta variable)
    var fo = Object.keys(O).sort();
    if (!fo.length) return [];
    var out = [], f = fo[0], fin = sumaDias(hoyLima(), -1);
    while (f <= fin) {
      var o = O[f] && O[f][v], r = R[f];
      if (o != null) out.push({ fecha: f, valor: o, fuente: red });
      else if (r && r[v] != null) out.push({ fecha: f, valor: r[v], fuente: r.fuente, relleno: true });
      else out.push({ fecha: f, valor: null, fuente: null });
      f = sumaDias(f, 1);
    }
    return out;
  }
  function metricas(pares) {
    var k = pares.length; if (k < 5) return { n: k };
    var mx = 0, my = 0; pares.forEach(function (q) { mx += q[0]; my += q[1]; }); mx /= k; my /= k;
    var sxy = 0, sxx = 0, syy = 0, se = 0;
    pares.forEach(function (q) { var a = q[0] - mx, b = q[1] - my; sxy += a * b; sxx += a * a; syy += b * b; se += (q[1] - q[0]) * (q[1] - q[0]); });
    return { n: k, sesgo: my - mx, rmse: Math.sqrt(se / k), r: sxx > 0 && syy > 0 ? sxy / Math.sqrt(sxx * syy) : null };
  }
  function pares(e, v, R) {
    var O = (st.obs || {})[e] || {}, out = [];
    Object.keys(O).sort().forEach(function (f) { var o = O[f][v], r = R[f]; if (o != null && r && r.fuente === E5 && r[v] != null) out.push([o, r[v], f]); });
    return out;
  }

  /* ---------- gráficos (SVG) ---------- */
  function escala(a, b, c, d) { return function (x) { return c + (x - a) / (b - a || 1) * (d - c); }; }
  function ticks(a, b, k) {
    var paso = Math.pow(10, Math.floor(Math.log10((b - a) / k || 1))), err = (b - a) / k / paso;
    paso *= err >= 7 ? 10 : err >= 3 ? 5 : err >= 1.5 ? 2 : 1;
    var out = []; for (var x = Math.ceil(a / paso) * paso; x <= b + 1e-9; x += paso) out.push(+x.toFixed(6)); return out;
  }
  function graficoSerie(S, v, W, H) {
    H = H || 230;
    var V = VARS.filter(function (x) { return x.k === v; })[0], m = { l: 40, r: 10, t: 10, b: 26 };
    var val = S.filter(function (x) { return x.valor != null; });
    if (!val.length) return '<p class="tb-mini">Sin datos para esta variable.</p>';
    var lo = Math.min.apply(null, val.map(function (x) { return x.valor; })), hi = Math.max.apply(null, val.map(function (x) { return x.valor; }));
    if (v === 'll') lo = 0; var pad = (hi - lo) * 0.08 || 1; lo = v === 'll' ? 0 : lo - pad; hi += pad;
    var X = escala(0, S.length - 1, m.l, W - m.r), Y = escala(lo, hi, H - m.b, m.t), g = [];
    var rr = Math.max(1.3, Math.min(3.2, (W - m.l - m.r) / S.length * 0.75)), sw = rr > 2.2 ? 1.8 : 1.1, q = (rr + 1).toFixed(2);
    ticks(lo, hi, 4).forEach(function (t) { g.push('<line x1="' + m.l + '" x2="' + (W - m.r) + '" y1="' + Y(t) + '" y2="' + Y(t) + '" stroke="' + COL.grid + '"/><text x="' + (m.l - 5) + '" y="' + (Y(t) + 3) + '" text-anchor="end">' + f1(t, V.d === 0 || t % 1 === 0 ? 0 : 1) + '</text>'); });
    var cada = Math.max(1, Math.round(S.length / 6));
    S.forEach(function (x, i) { if (i % cada === 0) g.push('<text x="' + X(i) + '" y="' + (H - 8) + '" text-anchor="middle">' + fechaCorta(x.fecha) + '</text>'); });
    if (v === 'll') {
      var bw = Math.max(1, (W - m.l - m.r) / S.length - 0.6);
      S.forEach(function (x, i) {
        if (x.valor == null) return;
        var c = x.relleno ? (x.fuente === NP ? COL.np : COL.e5) : COL.est;
        g.push('<rect x="' + (X(i) - bw / 2) + '" y="' + Y(x.valor) + '" width="' + bw + '" height="' + Math.max(0, Y(0) - Y(x.valor)) + '" fill="' + c + '"' + (x.relleno ? ' opacity=".75"' : '') + '><title>' + fechaCorta(x.fecha) + ': ' + f1(x.valor) + ' mm · ' + esc(x.fuente) + '</title></rect>');
      });
    } else {
      // la línea une solo los días medidos; los rellenos van como puntos aparte (no se mezclan)
      var d = '', ab = false;
      S.forEach(function (x, i) { if (x.valor != null && !x.relleno) { d += (ab ? 'L' : 'M') + X(i).toFixed(1) + ' ' + Y(x.valor).toFixed(1); ab = true; } else ab = false; });
      g.push('<path d="' + d + '" fill="none" stroke="' + COL.est + '" stroke-width="1.6"/>');
      S.forEach(function (x, i) {
        if (x.valor == null) return;
        var t = '<title>' + fechaCorta(x.fecha) + ': ' + f1(x.valor, V.d) + ' ' + V.u + ' · ' + esc(x.fuente) + (x.relleno ? ' (relleno)' : '') + '</title>';
        if (!x.relleno) g.push('<circle cx="' + X(i) + '" cy="' + Y(x.valor) + '" r="1.6" fill="' + COL.est + '">' + t + '</circle>');
        else if (x.fuente === NP) g.push('<path d="M' + X(i) + ' ' + (Y(x.valor) - rr - 1) + 'l' + q + ' ' + q + '-' + q + ' ' + q + '-' + q + '-' + q + 'z" fill="' + COL.np + '">' + t + '</path>');
        else g.push('<circle cx="' + X(i) + '" cy="' + Y(x.valor) + '" r="' + rr.toFixed(2) + '" fill="#fff" stroke="' + COL.e5 + '" stroke-width="' + sw + '">' + t + '</circle>');
      });
    }
    return '<svg class="e5-svg" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Serie diaria con vacíos rellenados">' + g.join('') + '</svg>';
  }
  function graficoDispersion(P, v, W) {
    var V = VARS.filter(function (x) { return x.k === v; })[0], H = Math.min(260, W), m = { l: 40, r: 10, t: 10, b: 32 };
    if (P.length < 5) return '<p class="tb-mini">Pocos días en común para comparar (' + P.length + ').</p>';
    var all = []; P.forEach(function (q) { all.push(q[0], q[1]); });
    var lo = Math.min.apply(null, all), hi = Math.max.apply(null, all), pad = (hi - lo) * 0.06 || 1; lo = v === 'll' ? 0 : lo - pad; hi += pad;
    var X = escala(lo, hi, m.l, W - m.r), Y = escala(lo, hi, H - m.b, m.t), g = [];
    ticks(lo, hi, 4).forEach(function (t) {
      g.push('<line x1="' + m.l + '" x2="' + (W - m.r) + '" y1="' + Y(t) + '" y2="' + Y(t) + '" stroke="' + COL.grid + '"/><text x="' + (m.l - 5) + '" y="' + (Y(t) + 3) + '" text-anchor="end">' + f1(t, t % 1 === 0 ? 0 : 1) + '</text>');
      g.push('<text x="' + X(t) + '" y="' + (H - 18) + '" text-anchor="middle">' + f1(t, t % 1 === 0 ? 0 : 1) + '</text>');
    });
    g.push('<line x1="' + X(lo) + '" y1="' + Y(lo) + '" x2="' + X(hi) + '" y2="' + Y(hi) + '" stroke="#8A99AD" stroke-dasharray="4 3"/>');
    P.forEach(function (q) { g.push('<circle cx="' + X(q[0]).toFixed(1) + '" cy="' + Y(q[1]).toFixed(1) + '" r="2.6" fill="' + COL.e5 + '" fill-opacity=".55"><title>' + fechaCorta(q[2]) + ': estación ' + f1(q[0], V.d) + ', ERA5-Land ' + f1(q[1], V.d) + ' ' + V.u + '</title></circle>'); });
    g.push('<text x="' + ((m.l + W - m.r) / 2) + '" y="' + (H - 3) + '" text-anchor="middle" class="e5-ax">Estación (' + V.u + ')</text>');
    g.push('<text transform="translate(11 ' + ((m.t + H - m.b) / 2) + ') rotate(-90)" text-anchor="middle" class="e5-ax">ERA5-Land (' + V.u + ')</text>');
    return '<svg class="e5-svg" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Estación frente a ERA5-Land, con la recta 1:1">' + g.join('') + '</svg>';
  }

  /* ---------- tarjeta ---------- */
  function ancho(el) { return Math.max(280, Math.min(900, Math.round((el && el.clientWidth) || 600))); }
  function botones(lista, act, attr) {
    return lista.map(function (x) { return '<button type="button" ' + attr + '="' + esc(x.k) + '" aria-pressed="' + (x.k === act) + '">' + esc(x.t) + '</button>'; }).join('');
  }
  function estacionesConDatos() {
    return (st.meta.puntos || []).filter(function (p) {
      return p.tipo === 'estacion' && st.obs[p.clave] && st.rec && st.rec.series[p.id] && st.rec.series[p.id].length;
    });
  }
  function pintarEstacion() {
    var c = $('#e5-card'); if (!c) return;
    var E = estacionesConDatos();
    if (!E.length) { $('#e5-serie', c).innerHTML = '<p class="tb-mini">Todavía no hay datos de ERA5-Land publicados para las estaciones.</p>'; return; }
    if (!st.est || !E.some(function (p) { return p.clave === st.est; })) st.est = (E.filter(function (p) { return p.clave === 'Piura'; })[0] || E[0]).clave;
    $('[data-e5="est"]', c).innerHTML = botones(E.map(function (p) { return { k: p.clave, t: p.clave }; }), st.est, 'data-v');
    $('[data-e5="var"]', c).innerHTML = botones(VARS.map(function (x) { return { k: x.k, t: x.t }; }), st.v, 'data-v');
    var p = puntoDeEstacion(st.est), V = VARS.filter(function (x) { return x.k === st.v; })[0];
    reanal(p.id).then(function (R) {
      var S = serieCompleta(st.est, st.v, R).slice(-366), P = pares(st.est, st.v, R), M = metricas(P);
      var rE5 = S.filter(function (x) { return x.relleno && x.fuente === E5; }).length, rNP = S.filter(function (x) { return x.relleno && x.fuente === NP; }).length;
      var vac = S.filter(function (x) { return x.valor == null; }).length;
      var w = ancho($('#e5-serie', c));
      $('#e5-tit', c).textContent = V.t + ' · ' + st.est + ' (' + (p.red || '') + ')';
      $('#e5-stats', c).innerHTML = M.n >= 5
        ? '<span><b>' + f1(M.sesgo, 2) + ' ' + V.u + '</b> sesgo</span><span><b>' + f1(M.rmse, 2) + ' ' + V.u + '</b> RMSE</span><span><b>' + f1(M.r, 2) + '</b> correlación (r)</span><span><b>' + M.n + '</b> días en común</span>'
        : '<span>' + (M.n ? 'Pocos días en común con ERA5-Land (' + M.n + '): sin contraste.' : 'La estación no transmite esta variable: no hay contraste.') + '</span>';
      var med = S.length - rE5 - rNP - vac;
      $('#e5-relleno', c).textContent = !S.length ? ''
        : 'Del ' + fechaLarga(S[0].fecha) + ' al ' + fechaLarga(S[S.length - 1].fecha) + ': '
          + (med ? med + ' días medidos por la estación, ' + rE5 + ' rellenados con ERA5-Land' : 'esta estación no transmite ' + V.t.toLowerCase() + ', así que toda la serie es de ERA5-Land (' + rE5 + ' días)')
          + (rNP ? ', ' + rNP + ' con NASA POWER' : '') + (vac ? ' y ' + vac + ' sin dato de ninguna fuente' : '') + '.';
      $('#e5-serie', c).innerHTML = graficoSerie(S, st.v, w);
      $('#e5-disp', c).innerHTML = graficoDispersion(P, st.v, Math.min(w, 420));
      pintarTabla();
    }).catch(function () { $('#e5-serie', c).innerHTML = '<p class="tb-mini">No se pudo leer ERA5-Land de esta estación.</p>'; });
  }
  function pintarTabla() {
    var c = $('#e5-card'), V = VARS.filter(function (x) { return x.k === st.v; })[0], E = estacionesConDatos();
    Promise.all(E.map(function (p) { return reanal(p.id).then(function (R) { return [p, metricas(pares(p.clave, st.v, R))]; }); })).then(function (L) {
      $('#e5-tabla', c).innerHTML = '<table class="e5-tab"><caption>' + esc(V.t) + ': ERA5-Land frente a cada estación (sesgo = ERA5-Land − estación)</caption><thead><tr><th>Estación</th><th>Red</th><th>Días</th><th>Sesgo (' + V.u + ')</th><th>RMSE (' + V.u + ')</th><th>r</th></tr></thead><tbody>'
        + L.map(function (q) { var M = q[1]; return '<tr' + (q[0].clave === st.est ? ' class="e5-act"' : '') + '><td>' + esc(q[0].clave) + '</td><td>' + esc(q[0].red || '') + '</td><td>' + M.n + '</td><td>' + (M.n >= 5 ? f1(M.sesgo, 2) : '—') + '</td><td>' + (M.n >= 5 ? f1(M.rmse, 2) : '—') + '</td><td>' + (M.n >= 5 ? f1(M.r, 2) : '—') + '</td></tr>'; }).join('')
        + '</tbody></table>';
    });
  }
  function pintarDistrito() {
    var c = $('#e5-card'); if (!c) return;
    var D = (st.meta.puntos || []).filter(function (p) { return p.tipo === 'distrito'; });
    var deps = []; D.forEach(function (p) { if (deps.indexOf(p.departamento) < 0) deps.push(p.departamento); });
    var sd = $('#e5-dep', c), sx = $('#e5-dis', c);
    if (!sd.options.length) sd.innerHTML = deps.map(function (d) { return '<option' + (d === st.dep ? ' selected' : '') + '>' + esc(d) + '</option>'; }).join('');
    var L = D.filter(function (p) { return p.departamento === st.dep; }).sort(function (a, b) { return (a.provincia + a.nombre).localeCompare(b.provincia + b.nombre, 'es'); });
    if (!st.dis || !L.some(function (p) { return p.id === st.dis; })) st.dis = (L.filter(function (p) { return p.nombre === st.dep; })[0] || L.filter(function (p) { return p.nombre === p.provincia; })[0] || L[0] || {}).id;
    sx.innerHTML = L.map(function (p) { return '<option value="' + esc(p.id) + '"' + (p.id === st.dis ? ' selected' : '') + '>' + esc(p.nombre) + ' (' + esc(p.provincia) + ')</option>'; }).join('');
    var p = D.filter(function (x) { return x.id === st.dis; })[0]; if (!p) return;
    $('#e5-dis-g', c).innerHTML = '<p class="tb-mini">Cargando…</p>';
    reanal(p.id).then(function (R) {
      var fin = sumaDias(hoyLima(), -1), S = [];
      for (var f = sumaDias(fin, -89); f <= fin; f = sumaDias(f, 1)) S.push(R[f] || { fecha: f });
      var w = ancho($('#e5-dis-g', c)), h = [];
      ['tx', 'tn', 'll'].forEach(function (v) {
        var V = VARS.filter(function (x) { return x.k === v; })[0];
        h.push('<p class="e5-sub">' + V.t + ' (' + V.u + ')</p>' + graficoSerie(S.map(function (r) { return { fecha: r.fecha, valor: n(r[v]), fuente: r.fuente, relleno: true }; }), v, w, 170));
      });
      var nE = S.filter(function (r) { return r.fuente === E5; }).length, nN = S.filter(function (r) { return r.fuente === NP; }).length;
      $('#e5-dis-g', c).innerHTML = '<p class="tb-mini">Capital de ' + esc(p.nombre) + ' (' + f1(p.lat, 3) + ', ' + f1(p.lon, 3) + ')'
        + (p.era5_lat != null ? '; punto de ERA5-Land: ' + f1(p.era5_lat, 2) + ', ' + f1(p.era5_lon, 2) : '') + '. Últimos 90 días: ' + nE + ' de ERA5-Land, ' + nN + ' de NASA POWER.</p>' + h.join('');
    }).catch(function () { $('#e5-dis-g', c).innerHTML = '<p class="tb-mini">No se pudo leer este distrito.</p>'; });
  }
  function tarjeta() {
    var g = $('#graficas .tb-gv-grid') || $('#graficas'); if (!g || $('#e5-card')) return;
    var a = document.createElement('article'); a.className = 'tb-card tb-wide'; a.id = 'e5-card';
    a.innerHTML = '<h2>ERA5-Land: contraste con las estaciones y relleno de vacíos</h2>'
      + '<div class="tb-sel tb-sel-est e5-sel" role="group" aria-label="Estación" data-e5="est"></div>'
      + '<div class="tb-sel e5-sel" role="group" aria-label="Variable" data-e5="var"></div>'
      + '<h3 class="e5-h3" id="e5-tit"></h3><div class="e5-stats" id="e5-stats"></div>'
      + '<div class="tb-legend e5-ley"><span><i style="background:' + COL.est + '"></i>Medido por la estación</span><span><i class="o" style="border-color:' + COL.e5 + '"></i>Relleno ERA5-Land</span><span><i class="r" style="background:' + COL.np + '"></i>Relleno NASA POWER</span></div>'
      + '<div id="e5-serie"></div><p class="tb-mini" id="e5-relleno"></p>'
      + '<div class="e5-dos"><div><p class="e5-sub">Estación frente a ERA5-Land (línea punteada = 1:1)</p><div id="e5-disp"></div></div><div id="e5-tabla"></div></div>'
      + '<h3 class="e5-h3">Capitales de distrito</h3><div class="e5-dsel"><label>Departamento <select id="e5-dep"></select></label><label>Distrito <select id="e5-dis"></select></label></div>'
      + '<div class="tb-legend e5-ley"><span><i class="o" style="border-color:' + COL.e5 + '"></i>ERA5-Land</span><span><i class="r" style="background:' + COL.np + '"></i>NASA POWER (días que ERA5-Land aún no publica)</span></div><div id="e5-dis-g"></div>'
      + '<p class="tb-mini" id="e5-pie"></p>'
      + '<details class="tb-mas"><summary>Cómo se calcula</summary><p class="tb-mini">ERA5-Land es un reanálisis de Copernicus (ECMWF): reconstruye el tiempo hora por hora en una grilla de 0,1° (unos 9 km), en el punto de grilla más cercano a cada estación o capital de distrito. Llega con unos 6 días de atraso; los días que todavía no tiene se cubren con NASA POWER (grilla de 0,5° x 0,625°), siempre marcados. Las fuentes no se mezclan: cada valor es de una sola fuente, la estación (SENAMHI o CORPAC), ERA5-Land o NASA POWER. Los días se arman en hora de Lima: máxima y mínima de las 24 horas, humedad relativa de la temperatura y el punto de rocío, viento máximo de la hora a 10 m y lluvia del día. El relleno usa el valor de ERA5-Land tal cual, sin corregir; el sesgo de la tabla dice cuánto se aparta en esa estación. Sesgo = promedio de (ERA5-Land − estación); RMSE = raíz del error cuadrático medio; r = correlación de Pearson; solo con los días que tienen las dos fuentes (NASA POWER no entra en el contraste). El contraste usa la serie de las estaciones que trae el tablero (el último año); las estaciones del SENAMHI que no transmiten en línea no tienen contraste aquí. Contiene información modificada del Copernicus Climate Change Service (ERA5-Land hourly time-series, CC-BY 4.0) y datos de NASA POWER (NASA Langley Research Center).</p></details>';
    g.appendChild(a);
    a.addEventListener('click', function (ev) {
      var b = ev.target.closest('button[data-v]'); if (!b) return;
      var grp = b.parentNode.getAttribute('data-e5');
      if (grp === 'est') st.est = b.getAttribute('data-v'); else if (grp === 'var') st.v = b.getAttribute('data-v'); else return;
      pintarEstacion();
    });
    $('#e5-dep', a).addEventListener('change', function () { st.dep = this.value; st.dis = null; pintarDistrito(); });
    $('#e5-dis', a).addEventListener('change', function () { st.dis = this.value; pintarDistrito(); });
  }
  function cargar() {
    tarjeta();
    var c = $('#e5-card'); if (!c) return;
    Promise.all([json(BASE + 'puntos.json'), json(BASE + 'estaciones.json')]).then(function (x) {
      st.meta = x[0]; st.rec = x[1]; st.obs = obsEstaciones();
      $('#e5-pie', c).textContent = 'ERA5-Land actualizado el ' + String(x[0].actualizado || '').replace('T', ' ').replace('Z', ' UTC')
        + (x[0].era5_disponible_hasta ? ' (llega hasta el ' + fechaCorta(x[0].era5_disponible_hasta) + ')' : '') + '.';
      pintarEstacion(); pintarDistrito(); resolver(true);
    }).catch(function () {
      c.querySelector('#e5-serie').innerHTML = '<p class="tb-mini">Todavía no hay datos de ERA5-Land publicados (rama era5). Aparecen después de la primera descarga.</p>';
      resolver(false);
    });
  }
  // se carga la primera vez que se abre la pestaña Gráficas
  function vigilar() {
    var g = document.getElementById('graficas');
    if (!g) return setTimeout(vigilar, 1500);
    var hecho = false, ver = function () { if (!hecho && !g.hidden && g.offsetParent !== null) { hecho = true; cargar(); } };
    new MutationObserver(ver).observe(g, { attributes: true, attributeFilter: ['hidden', 'class', 'style'] });
    ver();
    var re; window.addEventListener('resize', function () { clearTimeout(re); re = setTimeout(function () { if (hecho && st.meta) { pintarEstacion(); pintarDistrito(); } }, 300); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', vigilar); else vigilar();

  window.TB_ERA5 = {
    listo: listo,
    serie: function (e, v) { return listo.then(function () { var p = st.meta && puntoDeEstacion(e); return p ? reanal(p.id).then(function (R) { return serieCompleta(e, v || 'tx', R); }) : []; }); },
    contraste: function (e, v) { return listo.then(function () { var p = st.meta && puntoDeEstacion(e); return p ? reanal(p.id).then(function (R) { return metricas(pares(e, v || 'tx', R)); }) : null; }); }
  };
})();
