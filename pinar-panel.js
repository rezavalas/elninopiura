/* Vista experimental de Inicio. Desarrollado por Raúl Edwin Zavala Sánchez. */
(function(){
'use strict';
function instalar(){
  const inicio=document.getElementById('sh-inicio'), P=window.LluviaNorte, A=window.__tbAlertas;
  if(!inicio||!P||!A||document.getElementById('lluvia-regional'))return;
  const box=document.createElement('section');
  box.id='lluvia-regional';box.className='sh-card';box.setAttribute('aria-label','Pronóstico experimental de lluvia en el norte');
  box.innerHTML=`
    <style>
    #lluvia-regional[hidden]{display:none}
    #lluvia-regional{grid-column:1/-1;scroll-margin:16px;gap:9px;--tinta:#09665e;--fondo:#e3f6f3;line-height:1.34}
    #lluvia-regional[data-atento="si"]{--tinta:#8a4600;--fondo:#fff1d4}
    #lluvia-regional .pi-top,#lluvia-regional .pi-acciones{display:flex;align-items:center;gap:7px;flex-wrap:wrap}
    #lluvia-regional .pi-top{justify-content:space-between}
    #lluvia-regional .pi-top b{font-size:16px;letter-spacing:-.3px}
    #lluvia-regional .pi-top small{font-size:11px;padding:4px 8px;background:#e9efff;color:#274887;border-radius:7px;font-weight:700}
    #lluvia-regional .pi-nivel{background:var(--fondo);color:var(--tinta);border-radius:12px;padding:10px 12px;font-size:17px;font-weight:800}
    #lluvia-regional .pi-nivel small{display:block;font-size:12.5px;font-weight:500;margin-top:3px}
    #lluvia-regional button{min-height:42px;cursor:pointer;border-radius:12px;border:1px solid #b4cddd;background:#f3f8fc;color:#174b6b;padding:7px 11px;font:700 13px/1.25 system-ui}
    #lluvia-regional .pi-acciones button{flex:auto}
    #lluvia-regional button:disabled{opacity:.65}
    #lluvia-regional button.pi-on{background:#125ea8;color:white;border-color:#125ea8}
    #lluvia-regional summary{cursor:pointer;font-weight:700;padding:4px 0;color:#155993}
    #lluvia-regional details,#lluvia-regional output{font:13px/1.45 system-ui;color:#43546a}
    #lluvia-regional output:empty{display:none}
    #lluvia-regional .pi-med{display:grid;gap:4px;margin:5px 0 10px;font-variant-numeric:tabular-nums}
    #lluvia-regional .pi-med div{background:#f3f7fa;border-radius:6px;padding:7px}
    #lluvia-regional .pi-nota{margin:7px 0 0}
    #lluvia-regional .pi-cambio{color:#12588b;background:transparent;border:0;padding:0;display:flex;align-items:center;text-align:left;gap:8px;justify-content:space-between;width:100%;min-height:30px;font-size:15px}
    #lluvia-regional .pi-cambio small{font-size:12px;font-weight:600;white-space:nowrap}
    #lluvia-regional .pi-tabla{display:grid;gap:5px;margin:6px 0}
    #lluvia-regional .pi-tabla button{display:grid;grid-template-columns:minmax(91px,1fr) repeat(3, minmax(0,.6fr));width:100%;padding:8px 6px;align-items:center;font-weight:600;font-size:12px;border:0}
    #lluvia-regional .pi-tabla button b{text-align:left}
    #lluvia-regional .pi-tabla button[aria-current=true]{background:#d9ecff;box-shadow:inset 3px 0 #125ea8}
    #lluvia-regional .pi-tabla .pi-fila{display:grid;grid-template-columns:minmax(91px,1fr) repeat(3, minmax(0,.6fr));font-weight:700;text-align:center;font-size:11px;align-items:end;padding:0 6px}
    #lluvia-regional .pi-fila span:first-child{text-align:left}
    #lluvia-regional .pi-tramos{display:grid;grid-template-columns:repeat(3,1fr);gap:5px}
    #lluvia-regional .pi-tramos div{border:1px solid #d9e6f2;border-radius:12px;background:#f3f8fd;text-align:center;padding:8px 2px;font:600 12px/1.45 system-ui;color:#355775}
    #lluvia-regional .pi-tramos b{display:block;color:#075ca5;font-size:16px}
    #lluvia-regional .pi-modelo{font:12px/1.4 system-ui;color:#43546a}
    #lluvia-regional .pi-tabla button,#lluvia-regional .pi-tabla .pi-fila{grid-template-columns:minmax(72px,1.7fr) 1fr .85fr 1.2fr 1.1fr;overflow-wrap:anywhere}
    </style>
    <div class="pi-top"><b>Pronóstico de lluvia</b><small>Experimental · V0.3</small></div>
    <button type="button" class="pi-cambio"><span></span><small>Cambiar ▾</small></button>
    <div class="pi-nivel" role="status"><span>Consultando lluvia…</span><small></small></div>
    <div class="pi-modelo">Cargando pronóstico por hora…</div>
    <div class="pi-tramos"></div>
    <div class="pi-acciones"><button class="pi-on" type="button">Activar avisos</button><button type="button">Probar sonido</button></div>
    <output></output>
    <details class="pi-norte"><summary>Ver las cuatro regiones</summary>
      <div class="pi-tabla"></div>
      <p class="pi-nota">Distritos con al menos 1 mm previsto en los tres tramos, con señal local de lluvia, en prealerta y sin datos satelitales suficientes. Toca la región para elegir un distrito.</p>
    </details>
    <details><summary>Ver sensores y actualizar</summary>
      <div class="pi-med"><div></div><div></div><div></div><div></div></div>
      <button type="button" class="pi-red">Actualizar con NOAA</button>
      <button type="button" class="pi-mas">Mis alertas de Gotita</button>
      <p class="pi-nota">La consulta directa de rayos puede consumir varios MB. Hora del Perú. Un cero satelital puede omitir lluvia local. Los destellos incluyen actividad dentro de las nubes. Los datos de superficie corresponden al aeropuerto indicado.</p>
      <p class="pi-nota">Los avisos experimentales siguen el distrito que elijas en Inicio. En segundo plano depende del navegador. El sonido depende del dispositivo. Consulta los avisos oficiales del SENAMHI.</p>
    </details>`;
  inicio.prepend(box);
  const $=q=>box.querySelector(q),[activar,probar]=box.querySelectorAll('.pi-acciones button');
  const info=$('output'),recarga=$('.pi-red'),med=box.querySelectorAll('.pi-med div');
  const num=(x,u='')=>Number.isFinite(x)?x.toFixed(1).replace('.',',')+u:'—';
  const U=window.tbUbicacionNorte;
  let catalogo=[],z=null,archivo={packets:{},norte:{zonas:{}}},actualizado=0,trabajo=null;
  const ahora=()=>Date.now()/1000;
  const regiones=['Tumbes','Piura','Lambayeque','La Libertad'];
  function zona(){
    const d=U.actual();
    return catalogo.find(x=>x[0]===d[0])||d;
  }
  $('.pi-cambio').onclick=()=>U.elegir();
  const tabla=$('.pi-tabla');
  tabla.innerHTML='<div class="pi-fila"><span>Región</span><span>≥1 mm</span><span>Señal</span><span>Prealerta</span><span>Sin datos</span></div>';
  const filas=regiones.map(nombre=>{
    const b=document.createElement('button');b.type='button';
    b.innerHTML='<b></b><span></span><span></span><span></span><span></span>';
    b.firstChild.textContent=nombre==='La Libertad'?'La Libertad (Trujillo)':nombre;
    b.onclick=()=>U.elegir(nombre);
    tabla.append(b);return b;
  });
  let modelo=null,leyendo=false,peticion=0;
  function proximas(ub){
    const t=Date.now(),edad=t-Date.parse(modelo?.generado);
    if(!(edad>=0&&edad<12*3600000)||modelo.zona!=='America/Lima')return [];
    const lista=modelo.distritos[ub]||[],c=modelo.columnas;
    const tramos=[1,2,3].map(k=>{
      const fin=(Math.floor(t/3600000)+k)*3600000;
      const hora=new Date(fin-5*3600000).toISOString().slice(0,16);
      const f=lista.find(v=>v[0]===hora);
      const mm=f?.[c.indexOf('mm')],prob=f?.[c.indexOf('prob')];
      return {fin,mm:Number.isFinite(mm)&&mm>=0?mm:null,
        prob:Number.isFinite(prob)&&prob>=0&&prob<=100?prob:null};
    });
    return tramos.some(v=>v.mm!==null||v.prob!==null)?tramos:[];
  }
  function horas(){
    const lista=proximas(z[0]),franja=$('.pi-tramos');
    $('.pi-modelo').textContent=lista.length?
      'Previsto por hora · Open-Meteo · '+P.hora(Date.parse(modelo.generado)/1000)+' h':
      leyendo?'Consultando el pronóstico horario…':'Pronóstico horario no disponible';
    franja.replaceChildren();
    for(const v of lista){
      const bloque=document.createElement('div'),valor=document.createElement('b');
      bloque.textContent=P.hora(v.fin/1000-3600).slice(0,2)+'–'+P.hora(v.fin/1000).slice(0,2)+' h';
      valor.textContent=num(v.mm,' mm');
      bloque.append(valor,v.prob===null?'—':Math.round(v.prob)+' %');
      franja.append(bloque);
    }
  }
  async function actualizarHoras(){
    if(leyendo||Date.now()-peticion<300000)return;
    leyendo=true;peticion=Date.now();
    try{modelo=await U.pronostico()}catch{}finally{leyendo=false;horas();resumen()}
  }
  function resumen(){
    if(!$('.pi-norte').open)return;
    const now=ahora();
    regiones.forEach((nombre,i)=>{
      const fila=filas[i],lista=catalogo.filter(d=>d[3]===nombre);
      fila.setAttribute('aria-current',String(nombre===z[3]));
      let lluvia=0,avisos=0,faltan=0,previstos=0,validos=0;
      for(const d of lista){
        const tramos=proximas(d[0]);
        if(tramos.length===3&&tramos.every(v=>v.mm!==null)){
          validos++;
          if(tramos.reduce((s,v)=>s+v.mm,0)>=.99999)previstos++;
        }
        const r=P.evaluar(archivo,now,d,window.__METAR__);
        if(r.nivel==='senal_local')lluvia++;
        if(r.grado===2)avisos++;
        if(['sin_datos','serie_incompleta'].includes(r.nivel))faltan++;
      }
      const sin=lista.length===faltan;
      fila.children[1].textContent=validos?previstos+'/'+validos:'—';
      fila.children[2].textContent=sin?'—':lluvia;
      fila.children[3].textContent=sin?'—':avisos;
      fila.children[4].textContent=lista.length?faltan+'/'+lista.length:'—';
    });
  }
  $('.pi-norte').ontoggle=()=>{if(z)resumen()};
  function estado(on){
    window.tbRegionalOn=on;
    activar.textContent=on?'Desactivar avisos':'Activar avisos';
    activar.setAttribute('aria-pressed',String(on));activar.classList.toggle('pi-on',!on);
  }
  function pintar(){
    const now=ahora(),r=P.evaluar(archivo,now,z,window.__METAR__);
    $('.pi-cambio span').textContent=r.etiqueta;
    resumen();
    box.dataset.atento=r.grado?'si':'no';
    $('.pi-nivel span').textContent=r.nivel==='sin_datos'?'Sin lectura satelital válida':r.titulo;
    const textos=[];
    if(r.nivel!=='sin_datos')textos.push('GOES-19 '+P.hora(r.fin)+' h');
    else textos.push('Lluvia local sin confirmar');
    if(r.rayos!==null)textos.push(r.rayos+' destellos en 25 km · 10 min');
    else if(r.m?.lluvia)textos.push('Lluvia en el aeropuerto de '+r.aer.lugar);
    $('.pi-nivel small').textContent=textos.join(' · ');
    med[0].textContent=r.nivel==='sin_datos'?'Lluvia · sin barrido válido reciente':
       'Lluvia · '+P.hora(r.fin)+' h · '+num(r.tasa,' mm/h')+' en el píxel de referencia'+(r.borde!=null?' · zona ≥ 2,5 mm/h a '+num(r.borde,' km'):'');
    med[1].textContent=r.temp==null?'Infrarrojo · sin datos recientes':
      'Infrarrojo · '+P.hora(r.ir)+' h · '+num(r.temp,' °C')+' en 15 km'+(r.delta!=null?' · cambio en 10 min de '+num(r.delta,' °C'):'');
    med[2].textContent=r.rayos==null?'Rayos · ventana incompleta o atrasada':
      'GLM · '+P.hora(r.glm)+' h · '+r.rayos+' destellos en 10 min'+(r.prev==null?'':' · '+r.prev+' en los 10 min anteriores');
    med[3].textContent=r.m?'Aeropuerto de '+r.aer.lugar+' · '+P.hora(r.mt)+' h'+(r.m.lluvia?' · lluvia reportada':'')+' · humedad '+num(r.m.hr,' %')+' · '+num(r.m.hpa,' hPa')+' · viento '+num(r.m.kmh,' km/h'):r.aer?'Aeropuerto de '+r.aer.lugar+' · sin reporte reciente':'Sin estación aeroportuaria a 15 km o menos. Se usan los sensores satelitales.';
    return r;
  }
  async function consultar(manual=false){
    if(!z||trabajo||document.hidden)return;
    if(manual)actualizarHoras();
    const elegido=z,ctl=trabajo=new AbortController(),fin=setTimeout(()=>ctl.abort(),manual?55000:30000);
    recarga.disabled=true;recarga.textContent='Consultando…';
    try{
      const a=await P.datos(ctl.signal).catch(()=>archivo);
      if(trabajo!==ctl)return;
      if(a.norte?.v!==3||!a.norte.zonas)a.norte={v:3,zonas:{}};
      for(const [ub,d] of Object.entries(archivo.norte.zonas)){
        const s=a.norte.zonas[ub]||={};
        if((d.rr?.[0]||0)>(s.rr?.[0]||0))s.rr=d.rr;
        if(!s.ir?.length&&d.ir)s.ir=d.ir;
      }
      archivo=a;pintar();
      if(window.tbRegionalDirecto&&(manual||window.tbRegionalOn||!navigator.connection?.saveData)){
        await window.tbRegionalDirecto(a,ctl.signal,manual,elegido);
      }
      if(trabajo!==ctl||zona()[0]!==elegido[0])return;
      const r=pintar();
      if(window.tbRegionalOn)await P.avisar(r,A.experimental);
      if(manual&&trabajo===ctl)info.textContent=r.nivel==='sin_datos'?'Faltan datos recientes. Vuelve a intentarlo.':'Consulta terminada a las '+P.hora(ahora())+' h. Revisa la hora de cada sensor.';
    }catch{if(trabajo===ctl){pintar();if(manual)info.textContent='No se completó la consulta. Revisa tu conexión.'}}
    finally{
      clearTimeout(fin);
      if(trabajo===ctl){recarga.disabled=false;recarga.textContent='Actualizar con NOAA';trabajo=null;actualizado=Date.now()}
    }
  }
  async function permiso(){
    if(!('Notification' in window)||!navigator.serviceWorker)return false;
    return Notification.permission==='granted'||(Notification.permission==='default'&&await Notification.requestPermission()==='granted');
  }
  activar.onclick=async()=>{
    activar.disabled=true;
    try{
      const on=!window.tbRegionalOn;
      if(on){
        A.desbloquear();
        if(!await permiso()){
          info.textContent='Permite las notificaciones del sitio en los ajustes del navegador y vuelve a activarlas.';return;
        }
      }
      await P.elegir(z,on);estado(on);
      info.textContent=on?'Los avisos siguen al distrito que selecciones. Toca «Probar sonido» para comprobar el volumen.':'Avisos de este sector desactivados.';
      if(on)await P.avisar(pintar(),A.experimental);
      navigator.serviceWorker?.ready.then(async reg=>{
        if(!reg.periodicSync)return;
        if(on)await reg.periodicSync.register('pinar-v02',{minInterval:900000});
        else await reg.periodicSync.unregister('pinar-v02');
      }).catch(()=>{});
    }catch{info.textContent='No se pudo guardar el permiso. Revisa las notificaciones y el almacenamiento del sitio.'}
    finally{activar.disabled=false}
  };
  probar.onclick=async()=>{
    A.desbloquear();
    const permitido=await permiso().catch(()=>false);
    const ok=await A.probar();
    info.textContent=ok?'Notificación de prueba enviada. Si no oyes el tono, revisa el volumen multimedia y de notificaciones.':
      permitido?'No se pudo mostrar la notificación. Vuelve a abrir la app.':'Prueba de tono. Permite las notificaciones para recibir avisos en el teléfono.';
  };
  $('.pi-mas').onclick=()=>A.abrir('lluvia');
  recarga.onclick=()=>consultar(true);
  function ver(){

    if(document.documentElement.dataset.shv!=='inicio')document.querySelector('.sh-nav [data-v="inicio"]')?.click();
    setTimeout(()=>box.scrollIntoView({block:'center'}),700);consultar();
  }
  function sync(){
    const d=zona();
    if(!z||z[0]!==d[0]||z[4]!==d[4]||z[5]!==d[5]){
      const cambio=!!z;
      trabajo?.abort();trabajo=null;actualizado=0;z=d;
      info.textContent=cambio&&window.tbRegionalOn?'Los avisos ahora corresponden a '+P.punto(z).etiqueta+'.':'';
      P.elegir(z).catch(()=>{});
    }
    actualizarHoras();horas();pintar();if(Date.now()-actualizado>100000)consultar();
  }
  navigator.serviceWorker?.addEventListener('message',e=>{if(e.data?.tipo==='ver-pinar')ver()});
  const lugar=document.querySelector('#sh-lugar b');
  if(lugar)new MutationObserver(sync).observe(lugar,{childList:true,subtree:true});
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)sync()});
  window.addEventListener('online',()=>consultar());
  setInterval(()=>{if(!document.hidden)sync()},30000);
  activar.disabled=true;
  if(!U){box.remove();return}
  sync();
  U.distritos().then(d=>{catalogo=d;sync()}).catch(()=>{});
  P.prefs().then(s=>estado(!!s.on&&window.Notification?.permission==='granted')).catch(()=>estado(false)).finally(()=>{
    activar.disabled=false;
    if(location.hash==='#lluvia-regional'||location.hash==='#pinar')ver();
  });
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',instalar);else if(document.getElementById('sh-inicio'))instalar();else document.addEventListener('DOMContentLoaded',instalar);
})();
