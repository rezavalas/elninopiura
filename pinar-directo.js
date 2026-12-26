/* Reutilizar los bloques de Satélite HD si se retrasa la actualización del servidor. */
(function(g){
'use strict';
const rad=Math.PI/180;
const archivos=new Map();
function serie(ub){
  if(!archivos.has(ub))archivos.set(ub,new Map());
  if(archivos.size>16)archivos.delete(archivos.keys().next().value);
  return archivos.get(ub);
}
// Mantener cada píxel nativo una sola vez. No interpolar ni usar los de calidad reducida.
g.tbRegionFrame=function(t,indices,rain,q,origen,z){
  const {lat,lon,ub}=g.LluviaNorte.punto(z),frames=serie(ub);
  const central=indices[120*240+120],fc=Math.floor(central/5424),cc=central%5424;
  if(frames.has(t))return;
  const mapa=new Map(),H=42164160,a=6378137,b=6356752.31414,R=(a/b)**2;
  let centro=null,validos=0,total=0,local=0,cerca=0,buenos=0;
  for(let k=0;k<indices.length;k++){
    const id=indices[k],c=id%5424,f=Math.floor(id/5424);
    if(Math.abs(f-fc)>25||Math.abs(c-cc)>25||mapa.has(id))continue;
    const x=c*56e-6-.151844,y=.151844-f*56e-6,cx=Math.cos(x),cy=Math.cos(y);
    const A=Math.sin(x)**2+cx**2*(cy*cy+R*Math.sin(y)**2),B=-2*H*cx*cy;
    const r=(-B-Math.sqrt(B*B-4*A*(H*H-a*a)))/(2*A);
    const X=H-r*cx*cy,Y=r*Math.sin(x),Z=r*cx*Math.sin(y);
    const e=(Math.atan2(Y,X)-(lon-origen)*rad)*6371*Math.cos(lat*rad);
    const n=(Math.atan2(R*Z,Math.hypot(X,Y))-lat*rad)*6371,d=Math.hypot(e,n);
    const ok=q[k]===0&&rain[k]>=0&&rain[k]<=1000;
    const v={id,e,n,d,mm:ok?rain[k]/10:null};
    mapa.set(id,v);
    if(!centro||d<centro.d)centro=v;
    if(d<=25){total++;if(ok)validos++}
    if(d<=5){cerca++;if(ok)buenos++;if(v.mm>=.5)local++}
  }
  if(!centro||centro.mm===null||centro.d>2||total<450||validos<total*.95||buenos<cerca*.9){
    frames.set(t,null);return;
  }
  const celdas=new Set([...mapa.values()].filter(p=>p.d<=35&&p.mm>=2.5).map(p=>p.id));
  const zonas=[];
  while(celdas.size){
    const i=celdas.values().next().value,grupo=[i];celdas.delete(i);
    for(const j of grupo)for(const a of [-5424,0,5424])for(const b of [-1,0,1])
      if(celdas.delete(j+a+b))grupo.push(j+a+b);
    if(grupo.length<3)continue;
    const lista=grupo.map(j=>mapa.get(j)).sort((a,b)=>a.d-b.d);
    zonas.push({...lista[0],cerca:lista.filter(p=>p.d<=15).length>=3});
  }
  frames.set(t,{zonas:zonas.sort((a,b)=>a.d-b.d),local,mm:centro.mm});
  for(const s of frames.keys())if(s<t-3600000)frames.delete(s);
};
function resolver(keys,frames){
  let previo,serie=[],resultado;
  const sigue=(a,b)=>Math.hypot(a.e-b.e,a.n-b.n)<=10&&a.e*b.e+a.n*b.n>0&&b.d<=a.d+.5;
  for(const {t,key} of keys){
    const f=frames.get(t);
    if(!f){serie=[];previo=null;resultado=null;continue}
    serie.push(f.zonas);if(serie.length>3)serie.shift();
    const [a,b,c]=serie;
    const pasa=c&&c.some(y=>y.cerca&&b.some(x=>sigue(x,y)&&a.some(z=>sigue(z,x)&&z.d-y.d>=2)));
    const nivel=f.mm>=.5&&f.local>=3?'senal_local':pasa?'prealerta':
      ['senal_local','prealerta'].includes(previo)?'seguimiento':
      f.local||f.zonas.some(z=>z.cerca)?'vigilancia':c?'sin_indicio_cercano':'serie_incompleta';
    const m=key.match(/_e(\d{4})(\d\d)(\d\d)(\d\d)(\d\d)(\d\d)/);
    if(!m)throw Error('Sin hora');
    const fin=Date.UTC(+m[1],+m[2]-1,+m[3],+m[4],+m[5],+m[6]);
    if(fin<t+480000||fin>t+660000||fin>Date.now())throw Error('Hora de barrido');
    resultado=[fin/1000,nivel,f.zonas.length?Math.round(f.zonas[0].d*10)/10:null,f.mm];
    previo=nivel;
  }
  return resultado;
}
g.tbRegionalDirecto=async function(archivo,signal,ampliar,z){
  const api=g.tbAguaGOES;
  if(!api||signal.aborted)return;
  const {lat,lon,ub}=g.LluviaNorte.punto(z),frames=serie(ub);
  const zonas=archivo.norte.zonas,p=zonas[ub]||{},now=Date.now()/1000;
  const view={z,u:lon-2,ll:(x,y)=>[lat+2-4*y,lon-2+4*x]};
  const tareas=[];
  if(!p.rr||now-p.rr[0]>780||ampliar){
    tareas.push((async()=>{
      const keys=await api.rainKeys(signal);
      for(const o of keys)if(!frames.has(o.t))await api.rainFrame(o,view,'regional:'+ub,signal);
      const rr=resolver(keys,frames);
      if(rr&&(!p.rr||rr[0]>p.rr[0]))p.rr=rr;
      else if(!rr&&(!p.rr||keys.at(-1).t/1000>p.rr[0]))p.rr=null;
    })());
  }
  // GLM directo puede transferir varios MB. Solo completar tras petición explícita.
  if(ampliar){
    tareas.push((async()=>{
      for(const [s,list] of Object.entries(archivo.packets))api.put(+s*1000,list);
      try{await api.directGLM(signal)}finally{api.rebuild()}
    })());
  }
  await Promise.allSettled(tareas);
  for(const [ms,list] of api.packets)archivo.packets[ms/1000]=list;
  zonas[ub]=p;
};
})(window);
