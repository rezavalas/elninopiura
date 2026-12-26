/* Lluvia en el norte peruano · V0.3 · Desarrollado por Raúl Edwin Zavala Sánchez.
   Motor compartido por la app y la sincronización periódica opcional. */
(function(g){
'use strict';
const URL='https://raw.githubusercontent.com/rezavalas/elninopiura/glm-norte/glm.json';
const num=Number.isFinite;
const aeropuertos=[
  ['SPME','Tumbes',-3.551,-80.385],['SPUR','Piura',-5.206,-80.616],['SPYL','Talara',-4.577,-81.254],
  ['SPHI','Chiclayo',-6.787,-79.828],['SPRU','Trujillo',-8.087,-79.109]
];
function punto(z){
  if(!Array.isArray(z)||!/^(13|14|20|24)\d{4}$/.test(z[0])||!num(z[4])||!num(z[5]))throw Error('Distrito desconocido');
  const [ub,nombre,provincia,region,lat,lon]=z,km=111.2*Math.cos(lat*Math.PI/180);
  const aer=aeropuertos.map(([id,lugar,y,x])=>({id,lugar,d:Math.hypot((lat-y)*111.2,(lon-x)*km)}))
    .filter(a=>a.d<=15).sort((a,b)=>a.d-b.d)[0];
  return {ub,nombre,provincia,region,lat,lon,km,aer,etiqueta:nombre+' · '+region};
}
const estados={prealerta:'Lluvia en aproximación',prealerta_convectiva:'Posible intensificación',
  senal_local:'Señal de lluvia en el sector',vigilancia_convectiva:'Vigilancia por tormenta',
  vigilancia:'Lluvia en el entorno',seguimiento:'En seguimiento',vigilancia_regional:'Lluvia en el aeropuerto',
  serie_incompleta:'Faltan barridos',sin_indicio_cercano:'Sin señal cercana',sin_datos:'Sin estimación reciente'};
function metar(rows,now,id){
  if(!id||!Array.isArray(rows))return [];
  const extras=[];
  for(const m of rows||[]){
    const t=+m.obsTime, rec=Date.parse(m.receiptTime)/1000;
    if(m.icaoId!==id||!num(t)||!(rec>=t&&rec<=now&&rec-t<=4500)||m.qcField)continue;
    const magnus=c=>17.67*c/(243.5+c);
    const hr=num(m.temp)&&num(m.dewp)&&m.dewp<=m.temp?100*Math.exp(magnus(m.dewp)-magnus(m.temp)):null;
    extras.push([t,{hr,hpa:m.altim,dir:m.wdir,kmh:num(m.wspd)?m.wspd*1.852:null,
      lluvia:/(^|\s)[+-]?(?:SH|TS|FZ)?RA(\s|$)/.test(m.wxString||'')}]);
  }
  return extras;
}
function evaluar(archive,now,z,rows=[]){
  const {lat,lon,km,ub,aer,etiqueta}=punto(z);
  const extras=aer?[...(archive.norte?.metar?.[aer.id]||[]),...metar(rows,now,aer.id)]:[];
  const p=archive.norte?.zonas?.[ub]||{},pack=archive.packets||{},fresh=(t,s)=>num(t)&&t<=now&&now-t<=s;
  let [fin,base,borde,tasa]=p.rr||[];
  if(!fresh(fin,900)||!Object.hasOwn(estados,base)||base==='sin_datos'){
    base='sin_datos';borde=tasa=null;
  }
  const ir=(p.ir||[]).filter(a=>a[0]<=now&&num(a[1])).sort((a,b)=>b[0]-a[0]);
  const temp=fresh(ir[0]?.[0],900)?ir[0][1]:null;
  const delta=num(temp)&&ir[1]&&Math.abs(ir[0][0]-ir[1][0]-600)<=60?temp-ir[1][1]:null;
  const e=Math.max(...Object.keys(pack).map(Number).filter(t=>t+20<=now))+20;
  function contar(end){
    if(!fresh(e,120))return null;
    let n=0;
    for(let t=end-600;t<end;t+=20){
      if(!Array.isArray(pack[t]))return null;
      for(const [,y,x] of pack[t])if(Math.hypot((y/1e4-lat)*111.2,(x/1e4-lon)*km)<=25)n++;
    }
    return n;
  }
  const rayos=contar(e),prev=contar(e-600);
  const obs=extras.filter(a=>a[0]<=now).sort((a,b)=>b[0]-a[0]);
  const m=fresh(obs[0]?.[0],4500)?obs[0][1]:null;
  const ant=m&&obs.filter(a=>Math.abs(obs[0][0]-a[0]-3600)<=900)
    .sort((a,b)=>Math.abs(obs[0][0]-a[0]-3600)-Math.abs(obs[0][0]-b[0]-3600))[0]?.[1];
  const v=a=>a.kmh===0?[0,0]:num(a.kmh)&&num(a.dir)?[a.kmh*Math.sin(a.dir*Math.PI/180),a.kmh*Math.cos(a.dir*Math.PI/180)]:null;
  const u=m&&v(m),w=ant&&v(ant);
  const apoyo=m&&ant&&m.hr>=80&&((num(ant.hr)&&m.hr-ant.hr>=5)||
    (num(m.hpa)&&num(ant.hpa)&&m.hpa-ant.hpa<=-1)||(u&&w&&Math.hypot(u[0]-w[0],u[1]-w[1])>=12));
  const frio=num(temp)&&temp<=-40, baja=num(delta)&&temp<=-20&&delta<=-5;
  const activo=rayos>=2,aumenta=activo&&num(prev)&&rayos>=prev+3&&rayos>=1.5*prev;
  let nivel=base;
  if(!['sin_datos','senal_local','prealerta'].includes(base)){
    if(num(borde)&&borde<=15&&['vigilancia','seguimiento'].includes(base)&&
       ((baja&&(activo||apoyo))||(frio&&aumenta)))nivel='prealerta_convectiva';
    else if((frio&&activo)||(baja&&(activo||apoyo)))nivel='vigilancia_convectiva';
    else if(m?.lluvia&&['sin_indicio_cercano','serie_incompleta'].includes(base))nivel='vigilancia_regional';
  }
  return {ub,etiqueta,aer,nivel,titulo:estados[nivel],fin,borde,tasa,temp,delta,ir:ir[0]?.[0],rayos,prev,glm:e,m,mt:obs[0]?.[0],
    grado:({senal_local:3,prealerta:2,prealerta_convectiva:2,vigilancia_convectiva:1})[nivel]||0};
}
function hora(s){return num(s)?new Date((s-18000)*1000).toISOString().slice(11,16):'—'}
async function datos(signal){
  const res=await fetch(URL+'?v='+Math.floor(Date.now()/120000),{signal,cache:'no-store',credentials:'omit'});
  if(!res.ok)throw Error('Archivo');
  const a=await res.json();
  if(a.version!==1||!a.packets||Object.keys(a.packets).length>650)throw Error('Formato');
  return a;
}
// Preferencia local por instalación, compartida con el service worker.
const key='pinar-v02',cacheName='pinar-preferencias-v2';
async function prefs(write){
  const cache=await caches.open(cacheName);
  if(write)await cache.put('./'+key,new Response(JSON.stringify(write)));
  const resp=await cache.match('./'+key);
  return resp?resp.json():{on:false};
}
function exclusivo(fn){return g.navigator?.locks?navigator.locks.request(key,fn):fn()}
// La suscripción sigue al selector de Inicio. El historial es independiente por ubigeo.
function elegir(z,on){
  punto(z);
  return exclusivo(async()=>{
    const anterior=await prefs();
    return prefs({on:on===undefined?!!anterior.on:on,z,avisos:anterior.avisos||{}});
  });
}
async function avisar(r,mostrar){
  if(!r.grado||!num(r.fin)||Date.now()/1000-r.fin>900||g.Notification?.permission!=='granted')return;
  return exclusivo(async()=>{
    const conf=await prefs();
    if(!conf.on||conf.z?.[0]!==r.ub)return;
    const anterior=conf.avisos?.[r.ub]||{};
    if(r.fin<=anterior.fin||((Date.now()-anterior.cuando)<1800000&&r.grado<=anterior.grado))return;
    const title='Gotita · '+r.titulo;
    const body=r.etiqueta+' · '+hora(r.fin)+' h. Estimación experimental. Consulta los avisos oficiales.';
    if(await mostrar(title,body,r.ub)){
      conf.avisos=conf.avisos||{};
      conf.avisos[r.ub]={cuando:Date.now(),grado:r.grado,fin:r.fin};
      await prefs(conf);
    }
  });
}
g.LluviaNorte={evaluar,datos,punto,hora,prefs,elegir,avisar};
})(self);
