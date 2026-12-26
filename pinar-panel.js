/* Vista experimental de Inicio. Desarrollado por Raúl Edwin Zavala Sánchez. */
(function(){
'use strict';
function instalar(){
  const inicio=document.getElementById('sh-inicio'), P=window.Pinar02, A=window.__tbAlertas;
  if(!inicio||!P||!A||document.getElementById('pinar'))return;
  const box=document.createElement('section');
  box.id='pinar';box.className='sh-card';box.setAttribute('aria-label','Vigilancia de lluvia en Santa María del Pinar');
  box.innerHTML=`
    <style>
    #pinar[hidden]{display:none}
    #pinar{grid-column:1/-1;scroll-margin:16px;gap:9px;--tinta:#09665e;--fondo:#e3f6f3;line-height:1.34}
    #pinar[data-atento="si"]{--tinta:#8a4600;--fondo:#fff1d4}
    #pinar .pi-top,#pinar .pi-acciones{display:flex;align-items:center;gap:7px;flex-wrap:wrap}
    #pinar .pi-top{justify-content:space-between}
    #pinar .pi-top b{font-size:16px;letter-spacing:-.3px}
    #pinar .pi-top small{font-size:11px;padding:4px 8px;background:#e9efff;color:#274887;border-radius:7px;font-weight:700}
    #pinar .pi-nivel{background:var(--fondo);color:var(--tinta);border-radius:12px;padding:10px 12px;font-size:17px;font-weight:800}
    #pinar .pi-nivel small{display:block;font-size:12.5px;font-weight:500;margin-top:3px}
    #pinar button{min-height:42px;cursor:pointer;border-radius:12px;border:1px solid #b4cddd;background:#f3f8fc;color:#174b6b;padding:7px 11px;font:700 13px/1.25 system-ui}
    #pinar .pi-acciones button{flex:auto}
    #pinar button:disabled{opacity:.65}
    #pinar button.pi-on{background:#125ea8;color:white;border-color:#125ea8}
    #pinar summary{cursor:pointer;font-weight:700;padding:4px 0;color:#155993}
    #pinar details,#pinar output{font:13px/1.45 system-ui;color:#43546a}
    #pinar output:empty{display:none}
    #pinar .pi-med{display:grid;gap:4px;margin:5px 0 10px;font-variant-numeric:tabular-nums}
    #pinar .pi-med div{background:#f3f7fa;border-radius:6px;padding:7px}
    #pinar .pi-nota{margin:7px 0 0}
    </style>
    <div class="pi-top"><b>Santa María del Pinar</b><small>Experimental · V0.2</small></div>
    <div class="pi-nivel" role="status"><span>Consultando lluvia…</span><small></small></div>
    <div class="pi-acciones"><button class="pi-on" type="button">Activar avisos</button><button type="button">Probar sonido</button></div>
    <output></output>
    <details><summary>Ver sensores y actualizar</summary>
      <div class="pi-med"><div></div><div></div><div></div><div></div></div>
      <button type="button" class="pi-red">Actualizar con NOAA</button>
      <button type="button" class="pi-mas">Mis alertas de Gotita</button>
      <p class="pi-nota">La consulta directa de rayos puede consumir varios MB. Las horas corresponden a Piura. Un cero satelital puede omitir lluvia local. Los destellos incluyen actividad dentro de las nubes. La estación mide en el aeropuerto.</p>
      <p class="pi-nota">El piloto avisa para este sector mientras usas la app. En segundo plano depende del navegador. El sonido depende del dispositivo. Consulta los avisos oficiales del SENAMHI.</p>
    </details>`;
  inicio.prepend(box);
  const $=q=>box.querySelector(q),[activar,probar]=box.querySelectorAll('.pi-acciones button');
  const info=$('output'),recarga=$('.pi-red'),med=box.querySelectorAll('.pi-med div');
  const num=(x,u='')=>Number.isFinite(x)?x.toFixed(1).replace('.',',')+u:'—';
  let archivo={packets:{}},busy=false,actualizado=0,forzar=false;
  const ahora=()=>Date.now()/1000;
  function zona(){
    try{return (JSON.parse(localStorage.getItem('tb-sh-zona'))||['200101'])[0]==='200101'}catch{return true}
  }
  function estado(on){
    window.tbPinarOn=on;
    activar.textContent=on?'Desactivar avisos':'Activar avisos';
    activar.setAttribute('aria-pressed',String(on));activar.classList.toggle('pi-on',!on);
  }
  function pintar(){
    const now=ahora(),r=P.evaluar(archivo,now,P.metar(window.__METAR__||[],now));
    box.dataset.atento=r.grado?'si':'no';
    $('.pi-nivel span').textContent=r.titulo;
    const textos=[];
    if(r.nivel!=='sin_datos')textos.push('GOES-19 '+P.hora(r.fin)+' h');
    else textos.push('Lluvia local sin confirmar');
    if(r.rayos!==null)textos.push(r.rayos+' destellos en 25 km · 10 min');
    else if(r.m?.lluvia_spur)textos.push('Lluvia en el aeropuerto');
    $('.pi-nivel small').textContent=textos.join(' · ');
    med[0].textContent=r.nivel==='sin_datos'?'Lluvia · sin barrido válido reciente':
       'Lluvia · '+P.hora(r.fin)+' h · '+num(r.tasa,' mm/h')+' en el píxel de referencia'+(r.borde!=null?' · zona ≥ 2,5 mm/h a '+num(r.borde,' km'):'');
    med[1].textContent=r.temp==null?'Infrarrojo · sin datos recientes':
      'Infrarrojo · '+P.hora(r.ir)+' h · '+num(r.temp,' °C')+' en 15 km'+(r.delta!=null?' · cambio en 10 min de '+num(r.delta,' °C'):'');
    med[2].textContent=r.rayos==null?'Rayos · ventana incompleta o atrasada':
      'GLM · '+P.hora(r.glm)+' h · '+r.rayos+' destellos en 10 min'+(r.prev==null?'':' · '+r.prev+' en los 10 min anteriores');
    med[3].textContent=r.m?'Aeropuerto · '+P.hora(r.mt)+' h'+(r.m.lluvia_spur?' · lluvia reportada':'')+' · humedad '+num(r.m.hr,' %')+' · '+num(r.m.hpa,' hPa')+' · viento '+num(r.m.kmh,' km/h'):'Aeropuerto · sin reporte reciente';
    return r;
  }
  async function consultar(manual=false){
    if(busy||document.hidden||(!manual&&box.hidden&&!window.tbPinarOn))return;
    busy=true;recarga.disabled=true;recarga.textContent='Consultando…';
    const ctl=new AbortController(),fin=setTimeout(()=>ctl.abort(),manual?55000:30000);
    try{
      const a=await P.datos(ctl.signal).catch(()=>archivo);
      if(a.pinar?.v!==2)a.pinar={};
      if((archivo.pinar?.rr?.[0]||0)>(a.pinar.rr?.[0]||0))a.pinar.rr=archivo.pinar.rr;
      archivo=a;pintar();
      if(window.tbPinarDirecto&&(manual||window.tbPinarOn||!navigator.connection?.saveData)){
        await window.tbPinarDirecto(archivo,ctl.signal,manual);
      }
      const r=pintar();
      if(window.tbPinarOn)await P.avisar(r,A.experimental);
      if(manual)info.textContent=r.nivel==='sin_datos'?'Faltan datos recientes. Vuelve a intentarlo.':'Consulta terminada a las '+P.hora(ahora())+' h. Revisa la hora de cada sensor.';
    }catch{pintar();if(manual)info.textContent='No se completó la consulta. Revisa tu conexión.'}
    finally{clearTimeout(fin);recarga.disabled=false;recarga.textContent='Actualizar con NOAA';busy=false;actualizado=Date.now()}
  }
  async function permiso(){
    if(!('Notification' in window)||!navigator.serviceWorker)return false;
    return Notification.permission==='granted'||(Notification.permission==='default'&&await Notification.requestPermission()==='granted');
  }
  activar.onclick=async()=>{
    activar.disabled=true;
    try{
      const on=!window.tbPinarOn;
      if(on){
        A.desbloquear();
        if(!await permiso()){
          info.textContent='Permite las notificaciones del sitio en los ajustes del navegador y vuelve a activarlas.';return;
        }
      }
      await P.activar(on);estado(on);
      info.textContent=on?'Avisos activos para Santa María del Pinar mientras usas la app. Toca «Probar sonido» para comprobar el volumen.':'Avisos de este sector desactivados.';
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
    forzar=true;box.hidden=false;
    if(document.documentElement.dataset.shv!=='inicio')document.querySelector('.sh-nav [data-v="inicio"]')?.click();
    setTimeout(()=>box.scrollIntoView({block:'center'}),700);consultar();
  }
  function sync(){
    box.hidden=!zona()&&!forzar;
    if(!box.hidden||window.tbPinarOn){
      pintar();if(Date.now()-actualizado>100000)consultar();
    }
  }
  navigator.serviceWorker?.addEventListener('message',e=>{if(e.data?.tipo==='ver-pinar')ver()});
  const lugar=document.querySelector('#sh-lugar b');
  if(lugar)new MutationObserver(()=>{forzar=false;sync()}).observe(lugar,{childList:true,subtree:true});
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)sync()});
  window.addEventListener('online',()=>consultar());
  setInterval(()=>{if(!document.hidden)sync()},30000);
  activar.disabled=true;
  P.prefs().then(s=>estado(!!s.on&&window.Notification?.permission==='granted')).catch(()=>estado(false)).finally(()=>{
    activar.disabled=false;
    if(location.hash==='#pinar')ver();else sync();
  });
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',instalar);else if(document.getElementById('sh-inicio'))instalar();else document.addEventListener('DOMContentLoaded',instalar);
})();
