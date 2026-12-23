/* Inundaciones · Tablero El Niño Costero. Desarrollado por Raúl Edwin Zavala Sánchez.
   Observaciones de lluvia y actividad eléctrica independientes del mapa SAR y de las rutas. */
(function(){
'use strict';
const H=3600000, M=60000, unit=20000;
const places={'Piura':'Piura','Tumbes':'Tumbes','Lambayeque':'Chiclayo','La Libertad':'Trujillo'};
const $=id=>document.getElementById(id);
const num=n=>n.toFixed(1).replace('.',',');
const lima=t=>{const s=new Date(t-5*H).toISOString();return s.slice(8,10)+'/'+s.slice(5,7)+' '+s.slice(11,16)};
const rows=id=>{try{return window.dash.data(id).data||[]}catch{return []}};
const ago=t=>Math.max(0,Math.floor((Date.now()-t)/M));
const date=t=>lima(t)+' · hace '+ago(t)+' min';
// Renovación horaria de la misma fuente que alimenta la cabecera.
// Leer sólo el arreglo JSON, sin insertar ni ejecutar la respuesta.
let metar=null,lastCheck=0;
async function refreshGauge(signal,manual,station){
  if(!window.tbAguaFuente||(!manual&&Date.now()-lastCheck<10*M))return;
  const records=metar||window.__METAR__||[];
  const latest=records.reduce((t,r)=>r?.icaoId===({Piura:'SPUR',Chiclayo:'SPHI',Trujillo:'SPRU',Tumbes:'SPME'})[station]&&Date.parse(r.reportTime)<=Date.now()?Math.max(t,Date.parse(r.reportTime)):t,0);
  if(!manual&&latest&&Date.now()-latest<62*M)return;
  lastCheck=Date.now();
  try{
    const response=await fetch(window.tbAguaFuente,{signal,cache:'no-store',credentials:'omit'});
    if(!response.ok)return;
    const source=await response.text();
    const raw=/window\.__METAR__\s*=\s*(\[[\s\S]{1,600000}?\])\s*(?:;|<\/script>)/.exec(source);
    if(!raw||signal.aborted)return;
    const items=JSON.parse(raw[1]);
    if(!Array.isArray(items)||items.length>1500)return;
    const valid=items.filter(r=>typeof r?.icaoId==='string'&&typeof r.rawOb==='string'&&Date.parse(r.reportTime)<=Date.now());
    // Evitar retrocesos si falta un aeropuerto en la respuesta nueva.
    if(valid.length){
      const previous=records.filter(r=>r?.icaoId&&Date.parse(r.reportTime)>Date.now()-25*H);
      const paired=new Map(previous.concat(valid).map(r=>[r.icaoId+'|'+r.reportTime+'|'+r.rawOb,r]));
      metar=[...paired.values()];
    }
  }catch{}
}
function gauge(station){
  const end=(Math.floor(Date.now()/H)-5)*H;
  const report=window.TB_REPORTE_LLUVIA?.summarize(rows('serie_estaciones'),station,end,metar||window.__METAR__);
  const slots=(report?.slots||[]).slice(-6).filter(s=>Number.isFinite(s.v)&&s.v>=0);
  return slots.map(s=>({mm:s.v,t:s.t+5*H}));
}
// Escenario de depósito lineal. No interpolar faltantes ni sumar la tasa ABI al registro del aeropuerto.
function balance(slots,half,now){
  let loss=3,last=null,storage=0;
  for(const {t,mm} of slots){
    if(last!==null&&half)storage*=Math.pow(.5,(t-last)/(H*half));
    storage+=Math.max(0,mm-loss);
    loss=Math.max(0,loss-mm);
    last=t;
  }
  return last===null?null:storage*(half?Math.pow(.5,(now-last)/(H*half)):1);
}
function flashes(packets,now,bounds){
  const times=[...packets.keys()].filter(t=>t+unit<=now&&t>=now-H);
  if(!times.length)return null;
  const end=Math.max(...times)+unit, start=end-15*M;
  const points=[];let n=0;
  for(const t of times){
    if(t<start||t>=end)continue;
    n++;
    for(const [ms,y,x] of packets.get(t)){
      const ll=[y/10000,x/10000];
      if(t+ms>=start&&t+ms<end&&bounds.contains(ll))points.push({t:t+ms,ll});
    }
  }
  return {end,n,points};
}
const colors=['#50b6f3','#1362de','#00996c','#f79316','#c81156'];
function raster(frame,view){
  const canvas=document.createElement('canvas');canvas.width=canvas.height=240;
  const ctx=canvas.getContext('2d');
  let valid=0;
  for(let i=0;i<57600;i++){
    const v=frame.rain[i];
    if(!(v>=0))continue;
    valid++;
    if(v<5)continue;
    ctx.fillStyle=colors[v<25?0:v<100?1:v<250?2:v<500?3:4];
    ctx.fillRect(i%240,Math.floor(i/240),1,1);
  }
  if(!valid)throw Error('Sin píxeles válidos');
  return {t:frame.t,frame,view,url:canvas.toDataURL(),bounds:[view.ll(0,0),view.ll(1,1)]};
}
function valueAt(r,latlng){
  const [a,b]=r.view.xy(latlng.lat,latlng.lng);
  if(a<0||a>=1||b<0||b>=1)return null;
  const v=r.frame.rain[Math.floor(b*240)*240+Math.floor(a*240)];
  return v>=0?v/10:null;
}
let mounted=false;
document.addEventListener('click',event=>{
  if(!event.target.closest?.('#s1-show')||!window.tbMapaAgua||mounted)return;
  mount(window.tbMapaAgua);
  mounted=true;
});
function mount(map){
  const dlg=$('cc-velo'),panel=$('s1-panel'),region=$('s1-region'),zone=$('s1-zone');
  const api=window.tbAguaGOES,basins=window.tbCuencas||[];
  const layers=L.layerGroup().addTo(map);
  const rainByCity=new Map();
  const title=panel.querySelector('.s1-line'),place=panel.querySelector('.s1-place');
  title.insertAdjacentHTML('beforebegin',`
  <div id="ia-tabs" role="group" aria-label="Tipo de seguimiento">
    <button type="button" id="ia-now">Tormenta y aniegos</button>
    <button type="button" id="ia-sar">Agua · Sentinel-1</button>
  </div>`);
  place.insertAdjacentHTML('afterend',`
  <div id="ia-live">
    <div class="ia-tools">
      <label><input id="ia-urban" type="checkbox" checked>Cuencas</label>
      <label><input id="ia-rain" type="checkbox" checked>Lluvia</label>
      <label><input id="ia-glm" type="checkbox" checked>Rayos</label>
    </div>
    <div class="ia-box">
      <div class="ia-line"><strong id="ia-station"></strong><button id="ia-refresh" type="button">Actualizar</button></div>
      <div id="ia-obs" role="status"></div>
      <div id="ia-scope"></div>
    </div>
    <p class="ia-notice">Riesgo estimado. No confirma calles inundadas ni transitables. Evita cruzar zonas con agua.</p>
    <section id="ia-model">
      <div class="ia-line"><b>Aniegos · Piura urbana</b><button type="button" id="ia-focus">Ver cuencas</button></div>
      <label id="ia-drain">Drenaje simulado
        <select id="ia-half"><option value="3">Mitad en 3 h</option><option value="1">Mitad en 1 h</option><option value="0">Sin drenaje</option></select>
      </label>
      <p id="ia-summary"></p>
      <div class="ia-scale"><span>Menor</span><span>Moderado</span><span>Alto</span><span>Muy alto</span></div>
      <details><summary>Cuencas por riesgo estimado</summary><div id="ia-list"></div></details>
    </section>
    <section id="ia-sky">
      <b>GOES-19 · Hora de Perú</b>
      <p id="ia-abi"></p>
      <div class="ia-scale" id="ia-key"><span>0,5</span><span>2,5</span><span>10</span><span>25</span><span>50+</span></div>
      <p id="ia-bolts"></p>
      <small>Los destellos indican actividad eléctrica. Su ubicación es aproximada y no identifica impactos en tierra.</small>
    </section>
    <details><summary>Fuentes, cobertura y límites</summary>
    <p>Se revisan los datos al abrir y cada 5 min mientras la vista está visible. Los barridos de lluvia se generan cada 10 min y pueden tardar en llegar. Actualizar vuelve a consultar el aeropuerto y los satélites.</p>
    <p>El aeropuerto es una referencia puntual. Se usan solo horas con precipitación cuantificada por el Observatorio. Las horas sin medición no se rellenan. Un registro parcial puede subestimar el riesgo.</p>
    <p>Escenario experimental de 6 h para las cuencas ciegas de la Municipalidad de Piura (2024). Usa áreas aportantes del relieve Copernicus GLO-30, escorrentía 0,5 y pérdida inicial de 3 mm. El agua retenida se reduce según el drenaje seleccionado. Es un supuesto sin calibración local. No mide bombeo ni obstrucciones.</p>
    <p>Los colores indican bandas simuladas de acumulación con límites de 10, 30 y 50 cm. No son mediciones ni alertas oficiales. El cálculo no usa el pronóstico, los rayos ni la tasa satelital.</p>
    <p>NOAA · RRQPE estima intensidad en mm/h, con píxeles de unos 2 km. Transparente puede significar menos de 0,5 mm/h o falta de datos. GLM usa intervalos de 20 s. Los horarios de ambos sensores son independientes. La consulta directa puede consumir datos móviles.</p>
    <p>Desarrollado por Raúl Edwin Zavala Sánchez</p></details>
  </div>
  <p id="ia-history" class="ia-notice">Imagen de una pasada anterior. Sentinel-1 omite zonas edificadas. «Sin detección» no descarta aniegos hoy.</p>`);
  $('s1-canvas').insertAdjacentHTML('beforeend','<span id="ia-badge"></span>');
  const now=$('ia-now'),sar=$('ia-sar'),urban=$('ia-urban'),rain=$('ia-rain'),glm=$('ia-glm');
  let live=true,ctl=null,timer=null,loading=false,lastArchive=0;
  const visible=()=>live&&dlg.classList.contains('s1-on')&&!dlg.hidden&&!document.hidden;
  const city=()=>places[region.value];
  const urbanZone=()=>region.value==='Piura'&&['0','1','2'].includes(zone.value)&&basins.length>0;
  function selectedBounds(){
    const d=region.value==='Piura'?rows('agua_s1')[0]:rows('agua_regiones').find(r=>r.region===region.value);
    return d?.zonas?.[+zone.value]?.limites ? L.latLngBounds(d.zonas[+zone.value].limites):map.getBounds();
  }
  const ink=['#57768a','#be8200','#df5516','#af1645'];
  const labels=['Menor','Moderado','Alto','Muy alto'];
  function showGauge(){
    const slots=gauge(city()),last=slots.at(-1),total=slots.reduce((s,r)=>s+r.mm,0);
    const active=!!last&&ago(last.t)<120&&(slots.length===6||total>0);
    $('ia-station').textContent='Aeropuerto de '+city();
    $('ia-obs').textContent=last?num(last.mm)+' mm en 1 h · '+lima(last.t)+(ago(last.t)>=120?' · atrasado':''):'Sin mediciones horarias válidas en 6 h';
    $('ia-scope').textContent=last?(slots.length===6?'Últimas 6 h':'Parcial · '+slots.length+' de 6 h')+' · '+num(total)+' mm registrados':'No se asume lluvia cero.';
    urban.disabled=!urbanZone();
    urban.parentElement.hidden=urban.disabled;
    $('ia-model').hidden=urban.disabled||!urban.checked;
    if(urban.disabled){
      $('ia-scope').textContent+=' Sin modelo urbano local. Referencia puntual del aeropuerto.';
      return;
    }
    if(!urban.checked)return;
    $('ia-list').replaceChildren();
    $('ia-focus').disabled=!active;
    if(!active){
      $('ia-summary').textContent='Datos insuficientes o atrasados. Pulsa Actualizar para volver a consultar.';
      return;
    }
    const retained=balance(slots,Number($('ia-half').value),Date.now());
    const risks=basins.map(q=>{
      const cm=q.k*retained;
      return {q,cm,i:cm>=50?3:cm>=30?2:cm>=10?1:0};
    }).sort((a,b)=>b.cm-a.cm);
    const count=risks.filter(r=>r.i>=2).length;
    $('ia-summary').textContent=count+' de '+risks.length+' cuencas con riesgo alto o muy alto.'+(slots.length<6?' Cálculo parcial.':'');
    for(const {q,i} of risks){
      const text=q.nom+' · '+labels[i];
      const msg=document.createElement('div');msg.textContent=text+' · Escenario de lluvia del aeropuerto'+(slots.length<6?' (parcial)':'');
      const opt={color:ink[i],weight:2,fillColor:ink[i],fillOpacity:.58,bubblingMouseEvents:false};
      const shape=L.polygon(q.g.map(r=>r.map(([x,y])=>[y,x])),opt).addTo(layers).bindPopup(msg);
      L.circleMarker([q.la,q.lo],{...opt,radius:5,weight:1,color:'#fff',fillOpacity:.94}).addTo(layers).bindPopup(msg.cloneNode(true));
      const b=document.createElement('button');b.type='button';b.textContent=text;b.style.borderLeft='5px solid '+ink[i];
      b.onclick=()=>{map.setView([q.la,q.lo],15);shape.openPopup()};
      $('ia-list').append(b);
    }
  }
  function draw(){
    if(!visible())return;
    layers.clearLayers();
    const bounds=selectedBounds(),r=rainByCity.get(city());
    const f=api&&flashes(api.packets,Date.now(),bounds);
    const status=[];
    $('ia-key').hidden=!rain.checked||!r||ago(r.t)>30;
    $('ia-abi').textContent=!rain.checked?'Lluvia desactivada':!r?(loading?'Consultando lluvia…':'Lluvia sin datos recientes'):ago(r.t)>30?'Lluvia atrasada · '+date(r.t)+' · capa oculta':'Lluvia estimada · '+date(r.t)+' · toca el mapa para ver mm/h.'+(r.frame.degraded?' Calidad reducida.':'');
    if(!$('ia-key').hidden){
      const image=L.imageOverlay(r.url,r.bounds,{opacity:.56,className:'ia-pixels',interactive:false});
      layers.addLayer(image);
      status.push('Lluvia '+lima(r.t).slice(-5));
    }
    $('ia-bolts').textContent=!glm.checked?'Rayos desactivados':!f?(loading?'Consultando GLM…':'GLM sin datos recientes'):ago(f.end)>10?'GLM atrasado · '+date(f.end)+' · capa oculta':
       'GLM · '+date(f.end)+' · '+f.points.length+(f.points.length===1?' destello':' destellos')+' en 15 min dentro del recuadro.'+(f.n<45?' Cobertura parcial ('+f.n+'/45).':' Cobertura completa.');
    if(glm.checked&&f&&ago(f.end)<=10){
      status.push('GLM '+lima(f.end).slice(-5));
      const seen=new Set();
      for(const p of f.points.sort((a,b)=>b.t-a.t)){
        const cell=p.ll.map(x=>Math.round(x*75)).join('/');
        if(seen.has(cell))continue;
        seen.add(cell);
        L.marker(p.ll,{icon:L.divIcon({className:'ia-flash',html:'ϟ',iconSize:[20,24],iconAnchor:[10,12]}),keyboard:false,title:'Destello GLM'})
         .bindPopup('Destello aproximado · '+lima(p.t)+' h<br>GLM · No confirma impacto en tierra.').addTo(layers);
      }
    }
    showGauge();
    $('ia-badge').textContent=status.join(' · ')||'Seguimiento · Experimental';
    $('ia-refresh').disabled=loading;
    $('ia-refresh').textContent=loading?'Consultando…':'Actualizar';
  }
  map.on('click',e=>{
    if(!visible()||$('ia-key').hidden)return;
    const r=rainByCity.get(city());
    if(!r||ago(r.t)>30)return;
    const v=valueAt(r,e.latlng);
    L.popup().setLatLng(e.latlng).setContent(v===null?'Sin estimación en este punto':'GOES-19 · '+lima(r.t)+' h<br>Intensidad estimada · '+num(v)+' mm/h').openOn(map);
  });
  async function fetchRain(station,signal){
    const keys=await api.rainKeys(signal);
    const latest=keys.at(-1),view=api.region(station);
    if(rainByCity.get(station)?.t>=latest.t)return;
    const frame=await api.rainFrame(latest,view,station,signal);
    if(!signal.aborted&&frame.t<=Date.now()&&ago(frame.t)<=30)rainByCity.set(station,raster(frame,view));
  }
  async function fetchGLM(signal){
    if(Date.now()-lastArchive>90000){
      try{
        const resp=await fetch(api.GLM_URL+'?v='+Math.floor(Date.now()/120000),{signal,cache:'no-store',credentials:'omit'});
        if(!resp.ok)throw Error('GLM');
        const a=await resp.json();
        if(signal.aborted)return;
        if(a.version===1&&a.packets&&Object.keys(a.packets).length<650){
          for(const [t,list] of Object.entries(a.packets))api.put(Number(t)*1000,list);
          api.rebuild();lastArchive=Date.now();draw();
        }
      }catch{}
    }
    if(!signal.aborted){
      try{await api.directGLM(signal)}finally{api.rebuild()}
    }
  }
  function stop(){
    clearInterval(timer);timer=null;
    if(ctl)ctl.abort();
    ctl=null;loading=false;
  }
  async function refresh(manual=false){
    if(!visible()||loading)return;
    const task=ctl=new AbortController();
    const timeout=setTimeout(()=>task.abort(),32000);
    loading=true;draw();
    const work=[refreshGauge(task.signal,manual,city()).then(()=>{if(ctl===task)draw()})];
    if(api&&rain.checked)work.push(fetchRain(city(),task.signal).finally(()=>{if(ctl===task)draw()}));
    if(api&&glm.checked)work.push(fetchGLM(task.signal));
    await Promise.allSettled(work);
    clearTimeout(timeout);
    if(ctl===task){ctl=null;loading=false;draw()}
  }
  function sync(manual=false){
    stop();
    if(!visible())return;
    refresh(manual===true);
    let tick=0;
    timer=setInterval(()=>{if(!visible())stop();else if(++tick%5===0)refresh();else draw()},M);
  }
  function mode(value){
    live=value;
    dlg.classList.toggle('ia-on',live);
    now.setAttribute('aria-pressed',String(live));sar.setAttribute('aria-pressed',String(!live));
    $('ia-live').hidden=!live;$('ia-history').hidden=live;
    map.closePopup();layers.clearLayers();
    $('s1-map').setAttribute('aria-label',live?'Tormenta y riesgo estimado':'Agua superficial del norte del Perú');
    if(!live&&!zone.disabled)zone.dispatchEvent(new Event('change'));
    panel.scrollTop=0;
    sync();
    requestAnimationFrame(()=>map.invalidateSize());
  }
  $('ia-focus').onclick=()=>map.fitBounds(basins.map(q=>[q.la,q.lo]),{padding:[16,16],maxZoom:14});
  $('ia-half').onchange=urban.onchange=()=>{map.closePopup();draw()};
  rain.onchange=glm.onchange=()=>{map.closePopup();sync()};
  $('ia-refresh').onclick=()=>{lastArchive=0;sync(true)};
  now.onclick=()=>mode(true);sar.onclick=()=>mode(false);
  region.addEventListener('change',sync);
  zone.addEventListener('change',sync);
  $('s1-show').addEventListener('click',()=>mode(true));
  $('s1-routes').addEventListener('click',stop);
  document.addEventListener('visibilitychange',sync);
  new MutationObserver(sync).observe(dlg,{attributes:true,attributeFilter:['hidden']});
  window.dash?.onData?.(()=>{if(visible())draw()});
  if(region.value==='Piura'&&zone.options.length>1){
    zone.value='1';zone.onchange();
  }
  mode(true);
}
})();
