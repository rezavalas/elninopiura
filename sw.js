/* App del Tablero El Niño Piura: guarda lo necesario para abrir sin señal.
   La app misma se pide primero a la red, así cada cambio llega solo; la página del día la guarda index.html. */
var VERSION = 'elninopiura-33';
var BASE = ['./', './index.html', './app.js', './observatorio.js', './alertas.js', './pinar.js', './pinar-panel.js', './pinar-directo.js', './config.js', './shell.js', './shell.css', './inundaciones.js', './lluvia72.js', './radar-3d.js', './inundaciones.css', './era5.js', './era5.css', './imerg.js', './imerg.css', './leaflet.js', './leaflet.css', './distritos.json', './d3.min.js', './manifest.webmanifest', './icono-192.png', './icono-512.png', './icono-maskable-512.png', './icono-180.png', './favicon-32.png'];

// Avisos de lluvia y de crecida de Gotita (Firebase Cloud Messaging): llegan aunque la app esté cerrada.
// El aviso vibra y trae la probabilidad; al tocarlo Gotita lo lee con la voz del parlante. Con la app abierta detrás, la lluvia se lee y la crecida no.
// Con la app cerrada suena el tono de notificaciones del celular (la web no puede hablar ni cambiar el tono).
var VIBRA_SIRENA = [500, 200, 500, 200, 500];
importScripts('config.js','pinar.js');
// Solo para quien activa este piloto. La frecuencia real la decide el navegador.
self.addEventListener('periodicsync',function(ev){
  if(ev.tag!=='pinar-v02')return;
  ev.waitUntil((async function(){
    const conf=await LluviaNorte.prefs();
    if(!conf.on||!conf.z||Notification.permission!=='granted')return;
    const a=await LluviaNorte.datos(AbortSignal.timeout(15000));
    const r=LluviaNorte.evaluar(a,Date.now()/1000,conf.z);
    await LluviaNorte.avisar(r,async function(titulo,texto,ub){
      await self.registration.showNotification(titulo,{body:texto,icon:'icono-192.png',badge:'icono-192.png',
        tag:'gotita-regional-'+ub,renotify:true,silent:false,vibrate:VIBRA_SIRENA,data:{url:'./#lluvia-regional'}});
      return true;
    });
  })());
});
var FB = self.TB_FIREBASE && self.TB_FIREBASE.apiKey ? self.TB_FIREBASE : null;
if (FB) try {   // si la librería no carga (sin señal), la app igual funciona; los avisos se activan en la próxima visita
  importScripts('https://www.gstatic.com/firebasejs/10.14.1/firebase-app-compat.js', 'https://www.gstatic.com/firebasejs/10.14.1/firebase-messaging-compat.js');
  firebase.initializeApp(FB);
  firebase.messaging().onBackgroundMessage(function (p) {
    if(p && p.notification)return; // Firebase ya la mostró.
    var d = (p && p.data) || {};
    var mensaje=clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (cs) {   // si la app está abierta detrás, Gotita lo dice
      cs.forEach(function (c) { if(c.url.indexOf(self.registration.scope)===0)c.postMessage({ tipo: 'aviso', ubigeo:d.ubigeo, nivel:d.nivel, nombreRio:d.rio, desde:d.desde, rio: d.tipo === 'rio', titulo: d.titulo || '', texto: d.texto || '' }); });
    });
    return Promise.all([mensaje,self.registration.showNotification(d.titulo || 'Gotita', {
      body: d.texto || '', icon: 'icono-192.png', badge: 'icono-192.png', tag: 'lluvia-' + (d.ubigeo || '') + (d.tipo === 'rio' ? '-rio' : ''),   // lluvia y crecida del mismo distrito no se tapan
      renotify: true,
      requireInteraction: true, silent: false, vibrate: VIBRA_SIRENA, data: { url: d.url || './', sirena: 1 },
      actions: [{ action: 'ver', title: 'Ver en la app' }]
    })]);
  });
} catch (e) {}
self.addEventListener('notificationclick', function (e) {
  e.notification.close();
  var dt = e.notification.data || {}, url = dt.url || './';
  if (dt.sirena) url += (url.indexOf('?') < 0 ? '?' : '&') + 'sirena=1';   // al abrirse, Gotita lee el aviso
  e.waitUntil(clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (cs) {
    for (var i = 0; i < cs.length; i++) if (cs[i].url.indexOf(self.registration.scope) === 0 && 'focus' in cs[i]) {
      if (dt.url === './#lluvia-regional'||dt.url === './#pinar') cs[i].postMessage({tipo:'ver-pinar'});
      if (dt.sirena) cs[i].postMessage({ tipo: 'aviso', tocado: true, rio: /-rio$/.test(e.notification.tag || ''), titulo: e.notification.title || '', texto: e.notification.body || '' });
      return cs[i].focus();
    }
    return clients.openWindow(url);
  }));
});

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(VERSION).then(function (c) { return c.addAll(BASE); }).then(function () { return self.skipWaiting(); }));
});

self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (ks) {
    // solo borra versiones viejas de ESTA app: rezavalas.github.io es compartido con otras apps (DENGUE PREDICT IA)
    return Promise.all(ks.filter(function (k) { return k.indexOf('elninopiura-') === 0 && k !== VERSION; })
      .map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});

self.addEventListener('fetch', function (e) {
  var r = e.request;
  if (r.method !== 'GET') return;
  var u = new URL(r.url);
  if (u.origin === self.location.origin) {
    // no-cache: pregunta a GitHub si hay versión nueva (respuesta corta si no cambió), así la app nueva llega al instante
    e.respondWith(fetch(r.mode === 'navigate' ? r.url : r, { cache: 'no-cache' }).then(function (resp) {
      if (resp.ok) { var copia = resp.clone(); caches.open(VERSION).then(function (c) { c.put(r, copia); }); }
      return resp;
    }).catch(function () {
      return caches.match(r, { ignoreSearch: true }).then(function (m) { if (m) return m;
        if (/\/(Tormentas_3D_Norte\.html|three-r160\.min\.js|tormentas-inmersiva\.js)$/.test(u.pathname)) {
          return new Response('Conéctate a internet para abrir Tormentas 3D por primera vez.', {status:503,headers:{'Content-Type':'text/plain; charset=utf-8'}});
        }
        return caches.match('./index.html'); });
    }));
    return;
  }
  // d3 y las letras: se guardan la primera vez para que el tablero se vea igual sin señal
  if (/^(cdnjs\.cloudflare\.com|fonts\.googleapis\.com|fonts\.gstatic\.com|www\.gstatic\.com)$/.test(u.hostname)) {
    e.respondWith(caches.open('externos').then(function (c) {
      return c.match(r).then(function (m) {
        return m || fetch(r).then(function (resp) { if (resp.ok || resp.type === 'opaque') c.put(r, resp.clone()); return resp; });
      });
    }));
  }
});
