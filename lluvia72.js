/* Comparador experimental de lluvia. Solo entrega filas al visor de escenarios. */
(function(){
  'use strict';
  const H=3600000, key='p72:escenarios:v1';
  const base='https://raw.githubusercontent.com/rezavalas/elninopiura/lluvia-72h/escenarios.json';
  const models={det:1,ifs:51,aifs:51,gefs:31};
  const airports=new Set(['Piura','Talara','Tumbes','Chiclayo','Trujillo']);
  const mm=n=>Number.isFinite(n)&&n>=0&&n<=3000;
  function valid(d,n){
    if(!d||!mm(d.mm)||!Number.isInteger(d.n)||d.n<Math.ceil(.9*n)||d.n>n)return false;
    return n===1||(mm(d.lo)&&mm(d.hi)&&d.lo<=d.mm&&d.mm<=d.hi&&
      Array.isArray(d.counts)&&d.counts.length===3&&d.counts.every((x,i,a)=>
        Number.isInteger(x)&&x>=0&&x<=(i?a[i-1]:d.n)));
  }
  function clean(r,now){
    if(!r||!airports.has(r.city)||!r.models)return null;
    const start=Date.parse(r.start),issued=Date.parse(r.issued);
    if(!Number.isFinite(start)||!Number.isFinite(issued)||start%(6*H)!==0||issued>=start||
       issued>now||start<=now||start-now>18*H||now-issued>18*H||start-issued>18*H)return null;
    const out={city:r.city,start:r.start,issued:r.issued,models:{}};
    for(const [k,n] of Object.entries(models)){
      const m=r.models[k];
      if(!m)continue;
      if(k==='det'&&!(Date.parse(m.run)<=issued&&issued-Date.parse(m.run)<=32*H))continue;
      if(['sum','day'].every(mode=>Array.isArray(m[mode])&&m[mode].length===3&&m[mode].every(x=>valid(x,n)))){
        out.models[k]=m;
      }
    }
    return Object.keys(out.models).length?out:null;
  }
  function readCache(){
    try{const x=JSON.parse(localStorage.getItem(key));return Array.isArray(x)&&x.length<=20?x:[]}
    catch{return []}
  }
  let saved=readCache(),last=0,busy=false,notice='';
  function choose(rows){
    const now=Date.now(),byCity=new Map();
    for(const raw of [...rows,...saved]){
      const r=clean(raw,now);
      if(!r||Date.parse(r.start)-now>6*H)continue;
      const old=byCity.get(r.city);
      if(!old||Object.keys(r.models).length>Object.keys(old.models).length||
        (Object.keys(r.models).length===Object.keys(old.models).length&&Date.parse(r.issued)>Date.parse(old.issued)))
        byCity.set(r.city,r);
    }
    // Dejar disponibles también las series parciales de la plantilla, sin modificar sus tiempos.
    return [...byCity.values(),...rows.filter(r=>Date.parse(r.start)>now&&Date.parse(r.issued)<Date.parse(r.start))];
  }
  window.tbEscenarios72=choose;
  function bind(){
    const panel=document.getElementById('escenarios-72h');
    if(!panel||panel.dataset.renovar72)return;
    panel.dataset.renovar72='1';
    const empty=document.getElementById('p72-empty'),station=document.getElementById('p72-station');
    const button=document.createElement('button');
    button.type='button';button.textContent='Volver a consultar';
    button.style.cssText='background:#e8f5fb;color:#115478;font:600 14px system-ui;border:1px solid #b1d4e2;border-radius:9px;padding:10px 14px;margin-top:6px;cursor:pointer';
    empty.after(button);
    function status(){
      const missing=!empty.hidden&&station.value;
      button.hidden=!missing||busy;
      if(missing)empty.textContent=busy?'Consultando escenarios para '+station.value+'…':notice||
        'Aún no hay una emisión vigente para este corte. El pronóstico habitual sigue disponible.';
    }
    async function refresh(force=false){
      if(!panel.open||document.hidden||busy)return;
      const delay=empty.hidden?15*60000:2*60000;
      if(!force&&Date.now()-last<delay){status();return}
      busy=true;last=Date.now();notice='';status();
      const ctl=new AbortController(),stop=setTimeout(()=>ctl.abort(),13000);
      try{
        const res=await fetch(base+'?c='+Math.floor(Date.now()/300000),{cache:'no-store',credentials:'omit',signal:ctl.signal});
        if(!res.ok)throw Error('HTTP');
        const payload=await res.json();
        if(payload.version!==1||!Array.isArray(payload.rows)||payload.rows.length>20)throw Error('Formato');
        const list=payload.rows.map(r=>clean(r,Date.now())).filter(Boolean);
        if(list.length){
          const data=new Map();
          for(const row of [...saved,...list]){
            const r=clean(row,Date.now());
            if(!r)continue;
            const id=r.city+r.start,prev=data.get(id);
            if(!prev||Date.parse(r.issued)>=Date.parse(prev.issued))data.set(id,r);
          }
          saved=[...data.values()];
          try{localStorage.setItem(key,JSON.stringify(saved))}catch{}
        }
      }catch{notice='No se pudo renovar el comparador. Revisa la conexión o consulta el pronóstico habitual.'}
      finally{
        clearTimeout(stop);busy=false;
        document.getElementById('p72-cut').dispatchEvent(new Event('change'));
        status();
      }
    }
    button.onclick=()=>refresh(true);
    panel.addEventListener('toggle',()=>{if(panel.open)refresh()});
    panel.addEventListener('change',status);
    new MutationObserver(status).observe(empty,{attributes:true,attributeFilter:['hidden']});
    document.addEventListener('visibilitychange',()=>refresh());
    setInterval(()=>refresh(),60000);
    status();refresh();
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',bind,{once:true});
  else bind();
})();
