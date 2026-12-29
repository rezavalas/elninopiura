// Adaptador para copias del tablero anteriores al cierre CORPAC v2.
// La nueva plantilla ya incluye este mismo módulo y no se modifica.
window.tbActualizarObservatorio = function(html){
  if(html.includes('CORPAC-intervalos-v2')||!html.includes('<script id="rpp-script">'))return html;
  function observatorio(){
(function(){
'use strict';
/* CORPAC-intervalos-v2 */
var H=3600000, D=24*H, AIR={Piura:'SPUR',Talara:'SPYL',Tumbes:'SPME',Chiclayo:'SPHI',Trujillo:'SPRU'};
function num(v){return v===null||v===undefined||v===''?null:(typeof v==='number'||typeof v==='string')&&Number.isFinite(Number(v))&&Number(v)>=0?Number(v):null}
function localStamp(t){var s=String(t||'').slice(0,16);return /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(s)?Date.parse(s+':00Z'):NaN}
function label(t){return new Date(t).toISOString().slice(11,16)}
function dateLabel(t){return new Date(t).toISOString().slice(0,10).split('-').reverse().join('/')}
function f(v){return v===null?'—':v.toFixed(1).replace('.',',')}
// En el eje horario, las fechas se expresan en hora de Lima como si fueran UTC.
var WX=/^[+-]?(?:SH|TS|FZ)?(?:RA|DZ|RADZ|DZRA)$/;
function evento(r){
 var tokens=String(r.pp_evento||'').split(' '), code=tokens.find(w=>/^PP(?:\d{3}|TRZ)$/.test(w));
 return {v:num(r.pp_hora),trace:tokens.includes('TRZ'),wx:tokens.find(w=>WX.test(w))||'',extra:code||''};
}
// Conservar el grupo original aunque el intervalo no sea horario. Un SPECI intermedio
// impide clasificarlo como una hora. No duplicar una fila ya sincronizada.
function completar(by,duplicates,live,icao,start,end){
 if(!Array.isArray(live))return;
 var reports=new Map();
 live.forEach(function(r){
   if(!r||r.icaoId!==icao)return;
   var utc=Date.parse(r.reportTime),t=utc-5*H;
   if(!Number.isFinite(t)||t<start||t>end||utc>Date.now())return;
   var stamp=new Date(utc).toISOString().slice(8,16).replace(/\D/g,'');
   var raw=String(r.rawOb||''),parts=raw.split(/\bRMK\b/);
   var ok=new RegExp('\\b'+icao+'\\s+'+stamp+'Z\\b').test(parts[0])&&utc%60000===0;
   var pp=parts.length===2?parts[1].match(/\bPP(?:\d{3}|TRZ)\b/g):null;
   var code=ok&&pp&&pp.length===1?pp[0]:'';
   var wx=ok?parts[0].split(/\b(?:TEMPO|BECMG|NOSIG)\b/)[0].split(/\s+/).find(w=>WX.test(w))||'':'';
   var prev=reports.get(t);
   reports.set(t,{ok:ok&&(!prev||prev.ok&&prev.code===code&&prev.wx===wx),code,wx});
 });
 var last=null;
 Array.from(reports.keys()).sort((a,b)=>a-b).forEach(function(t){
   var r=reports.get(t),previous=last;last=t;
   if(t%H||duplicates.has(t))return;
   if(!r.ok){duplicates.add(t);return}
   var old=by.get(t),v={v:null,trace:false,wx:r.wx,extra:''};
   var saved=old&&(old.extra||(old.trace?'PPTRZ':old.v!==null?'PP'+String(Math.round(old.v*10)).padStart(3,'0'):''));
   if(saved&&r.code&&saved!==r.code){duplicates.add(t);return}
   if(!r.code&&old){old.wx=r.wx||old.wx;return}
   if(r.code){
     if((previous===t-H&&reports.get(previous).ok)||(previous===null&&old&&saved&&!old.extra)){
       v.trace=r.code==='PPTRZ';
       v.v=v.trace?null:Number(r.code.slice(2))/10;
     }else if(r.code!=='PP000')v.extra=r.code;
   }
   by.set(t,v);
 });
}
function summarize(rows,station,end,live){
 var start=end-D, by=new Map(), duplicates=new Set();
 if(!Object.prototype.hasOwnProperty.call(AIR,station))return {slots:[],n:0,total:null,peak:null,peakTime:null,window:null,complete:false,unavailable:true};
 rows.forEach(function(r){
   if(r.estacion!==station)return;
   var t=localStamp(r.hora);
   if(!Number.isFinite(t)||t<start||t>end||t>Date.now()-5*H)return;
   if(by.has(t)){duplicates.add(t);return}
   by.set(t,evento(r));
 });
 completar(by,duplicates,live,AIR[station],start,end);
 var slots=[];
 for(var t=start+H;t<=end;t+=H){
   var r=duplicates.has(t)?null:by.get(t);
   var valid=r&&by.has(t-H)&&!duplicates.has(t-H);
   var extra=r&&r.extra||'';
   if(!valid&&r&&!extra)extra=r.trace?'PPTRZ':r.v>0?'PP'+String(Math.round(r.v*10)).padStart(3,'0'):'';
   slots.push({t:t,v:valid&&!r.trace?r.v:null,trace:!!(valid&&r.trace),wx:r?r.wx:'',extra:extra,reported:!!r});
 }
 var good=slots.filter(function(x){return x.v!==null||x.trace});
 var measured=good.filter(function(x){return x.v!==null});
 var sum=measured.reduce(function(a,b){return a+b.v},0);
 var traces=good.filter(function(x){return x.trace});
 var events=slots.filter(function(x){return x.wx});
 var extras=slots.filter(x=>x.extra),reported=slots.filter(x=>x.reported);
 var total=measured.length&&(sum>0||(!traces.length&&!events.length&&!extras.length))?sum:null;
 var peak=total===null?null:measured.reduce(function(a,b){return b.v>a.v?b:a});
 var best=null;
 if(good.length===24&&total>0){
   for(var i=0;i<=16;i++){
     var w=slots.slice(i,i+8),v=w.reduce(function(a,b){return a+(b.v===null?0:b.v)},0);
     if(!best||v>best.sum)best={sum:v,start:w[0].t-H,end:w[7].t};
   }
 }
 return {extras:extras,reported:reported.length?reported[reported.length-1].t:null,slots:slots,n:good.length,total:total,peak:peak?peak.v:null,peakTime:peak?peak.t:null,
   window:best,complete:good.length===24,traces:traces,events:events,latest:good.length?good[good.length-1].t:null};
}
function tipo(w){
 var tipo=w.includes('RA')?'Lluvia':'Llovizna';
 return tipo+(w[0]==='-'?' ligera':w[0]==='+'?' fuerte':'');
}
function reporte(x){
 return (x.extra==='PPTRZ'?'Trazas':f(Number(x.extra.slice(2))/10)+' mm')+' a las '+label(x.t)+' h ('+x.extra+')';
}
function detallar(s){
 var lines=[];
 if(s.extras.length)lines.push(s.extras.map(reporte).join(' · ')+'. Duración sin confirmar. Se muestra aparte de la suma horaria.');
 if(s.traces.length)lines.push('Trazas a las '+s.traces.map(function(x){return label(x.t)}).join(', ')+' h.');
 var groups=new Map();
 s.events.forEach(function(x){
   var k=tipo(x.wx);if(!groups.has(k))groups.set(k,[]);
   groups.get(k).push(label(x.t));
 });
 groups.forEach(function(times,k){lines.push(k+' a las '+times.join(', ')+' h.')});
 return lines.join(' ');
}
window.TB_REPORTE_LLUVIA={summarize:summarize,prevision:prevision};
function rows(){var d=null;try{var x=window.dash&&window.dash.data('serie_estaciones');if(x&&x.status==='ok')d=x.data}catch(e){}if(!d&&window.DATA)d=window.DATA.serie_estaciones;if(Array.isArray(d))return d;if(d&&Array.isArray(d.c)&&Array.isArray(d.r||d.f))return(d.r||d.f).map(function(a){var o={};d.c.forEach(function(k,i){o[k]=a[i]});return o});return []}
function chart(s){if(!s.slots.length)return '<p>Sin serie horaria de lluvia publicable para esta estación.</p>';
 var Y=140, plotH=120, max=Math.max(1,Math.ceil(Math.max.apply(null,s.slots.map(function(x){return x.v===null?0:x.v}))*2)/2), x0=52, dx=17.2, g=['<svg viewBox="0 0 480 174" role="img" aria-label="Precipitación horaria en milímetros. Círculos para reportes sin duración confirmada. Rombos para lluvia sin cantidad horaria. Gris indica falta de dato." xmlns="http://www.w3.org/2000/svg"><defs><linearGradient id="rpp-blue" x2="0" y2="1"><stop stop-color="#85d6ff"/><stop offset="1" stop-color="#2981e4"/></linearGradient><linearGradient id="rpp-gold" x2="0" y2="1"><stop stop-color="#fff2a1"/><stop offset="1" stop-color="#ffc72b"/></linearGradient></defs>'];
 for(var j=0;j<=4;j++){var y=Y-j*plotH/4;g.push('<path d="M48 '+y+' H474" stroke="#90b9ff" stroke-opacity=".25" stroke-dasharray="3 4"/><text x="44" y="'+(y+4)+'" fill="#d8e7ff" text-anchor="end" font-size="16">'+f(max*j/4)+'</text>')}
 s.slots.forEach(function(a,i){
   var x=x0+i*dx,h=a.v===null?0:a.v/max*plotH;
   var hi=s.window&&a.t>s.window.start&&a.t<=s.window.end,col=hi?'rpp-gold':'rpp-blue';
   if(a.extra){
     g.push('<circle cx="'+(x+6)+'" cy="'+(Y-8)+'" r="5" fill="#ffcf68"><title>'+reporte(a)+'</title></circle>');
   }else if(a.trace||(!a.v&&a.wx)){
     var title=(a.trace?'Traza':'')+(a.trace&&a.wx?' · ':'')+(a.wx?tipo(a.wx):'');
     g.push('<path class="rpp-evento" d="M'+(x+6)+' '+(Y-13)+' l6 6 -6 6 -6 -6 Z" fill="#78ffe0"><title>'+label(a.t)+' · '+title+'</title></path>');
   }else if(a.v===null){
     g.push('<rect x="'+x+'" y="'+(Y-4)+'" width="12" height="4" rx="2" fill="#a5b1c5" opacity=".65"><title>Sin dato · '+label(a.t)+'</title></rect>');
   }else{
     g.push('<rect x="'+x+'" y="'+(Y-Math.max(2,h))+'" width="12" height="'+Math.max(2,h)+'" rx="3" fill="url(#'+col+')"><title>'+label(a.t)+' · '+f(a.v)+' mm</title></rect>');
   }
   if(i%4===0||i===23)g.push('<text x="'+(x+6)+'" y="162" font-size="16" fill="#e3edff" text-anchor="middle">'+label(a.t)+'</text>');
 });
 var key=s.slots.some(function(a){return !a.extra&&(a.trace||(!a.v&&a.wx))})?'<span style="color:#78ffe0">◆ Precipitación sin cantidad medible</span> · ':'';
 return g.join('')+'</svg><div style="font-size:11px;color:#dbe9ff">'+(s.extras.length?'<span style="color:#ffcf68">● Reporte sin intervalo horario</span> · ':'')+key+'Azul · medición en mm. Gris · sin dato.'+(s.window?' Amarillo · 8 h con mayor acumulado medible.':'')+'</div>';
}
// Inicio y Observatorio usan la misma estación, día y conjunto de horas de Lima.
// Si hay huecos, no convertirlos en ceros ni presentar el total diario como remanente.
function prevision(est,r,horas){
 var now=new Date(Date.now()-5*H).toISOString(),today=now.slice(0,10),day=String(r.fecha||'').slice(0,10);
 var daily=num(r.lluvia_mm_pron);
 if(daily===null)daily=num(r.lluvia_mm);
 var fallback={mm:daily,desde:null};
 if(day!==today)return fallback;
 if(!horas){
   var key={Piura:'horas',Talara:'horas_estaciones',Tumbes:'tum_horas',Chiclayo:'lam_horas',Trujillo:'tru_horas'}[est];
   try{var result=key&&window.dash.data(key);horas=result&&result.status==='ok'?result.data:[]}catch(e){return fallback}
 }
 if(!Array.isArray(horas))return fallback;
 var start=+now.slice(11,13),values=new Map();
 for(var x of horas){
   if(x.estacion&&x.estacion!==est)continue;
   var t=String(x.hora||'').slice(0,16);
   if(t.slice(0,10)!==today||!/^T\d\d:00$/.test(t.slice(10)))continue;
   var h=+t.slice(11,13),v=num(x.lluvia_mm);
   if(h<start||h>23)continue;
   if(v===null||values.has(h)&&values.get(h)!==v)return fallback;
   values.set(h,v);
 }
 if(values.size!==24-start)return fallback;
 return {mm:Math.round(Array.from(values.values()).reduce((a,b)=>a+b,0)*10)/10,desde:now.slice(11,13)+':00'};
}
function forecast(station){
 var el=document.getElementById('rpp-forecast'),note=document.getElementById('rpp-analysis');
 var today=new Date(Date.now()-5*H).toISOString().slice(0,10),a=[];
 try{a=window.TB_OBSERVATORIO_PRON(station).filter(r=>(!r.estacion||r.estacion===station)&&String(r.fecha).slice(0,10)>=today).slice(0,5)}catch(e){}
 var data=a.map(r=>({day:String(r.fecha).slice(0,10),p:num(r.prob_lluvia),...prevision(station,r)}));
 var key=station+today+JSON.stringify(data);
 if(el.dataset.key===key)return;
 el.dataset.key=key;el.replaceChildren();
 var start=data.length&&data[0].day===today&&data[0].desde;
 el.previousElementSibling.textContent=station+' · '+(start?'Hoy de '+start+' a medianoche. Los demás días, 24 h.':'Totales diarios. Sin desglose horario completo para hoy.')+' Probabilidad diaria.';
 note.textContent='El pronóstico se expresa en mm. El radar estima la intensidad en mm/h alrededor del aeropuerto. El balance de 07 a 07 h usa solo reportes de la estación.';
 if(!data.length){el.textContent='Pronóstico no disponible para esta estación.';return}
 var max=Math.max(1,...data.map(r=>r.mm||0));
 data.forEach(function(r){
   var row=document.createElement('div');row.className='rpp-frow';
   var day=document.createElement('span');day.textContent=r.day===today?'Hoy':new Date(r.day+'T12:00:00Z').toLocaleDateString('es-PE',{weekday:'short',day:'numeric',timeZone:'UTC'});
   var track=document.createElement('span');track.className='rpp-track';
   var bar=document.createElement('i');bar.style.width=(r.mm===null?0:100*r.mm/max)+'%';track.appendChild(bar);
   var prob=document.createElement('span');prob.textContent=r.p===null?'—':Math.round(r.p)+' %';
   var val=document.createElement('strong');val.textContent=r.mm===null?'—':f(r.mm)+' mm';
   var wx=document.createElement('span');wx.textContent=r.mm===null?'—':r.mm>0?'🌧':'☁';wx.setAttribute('aria-hidden','true');
   track.appendChild(val);row.append(day,wx,prob,track);el.appendChild(row);
 });
}
// Mismo lector y máscara de calidad del Radar. Solo barrido observado, nunca proyección.
function radar(root,sel){
 var api=window.tbAguaGOES;
 if(!api||!api.rainKeys||!api.rainFrame||!api.region)return;
 var panel=document.createElement('section'),b=document.createElement('button'),msg=document.createElement('p'),job;
 panel.className='rpp-analysis-panel';b.type='button';b.textContent='Consultar radar satelital';
 b.style.cssText='background:#d8f5ff;color:#143f59;font:inherit;font-weight:700;border:0;padding:9px 12px;border-radius:9px';
 msg.setAttribute('aria-live','polite');panel.append(b,msg);root.querySelector('.rpp-analysis-panel').after(panel);
 function reset(){if(job)job.abort();job=null;b.disabled=false;msg.textContent='GOES-19 · '+sel.value+' · estimación satelital de los últimos 30 min.'}
 reset();sel.addEventListener('change',reset);
 document.getElementById('tab-observatorio')?.addEventListener('click',reset);
 b.onclick=async function(){
   var est=sel.value,ctl=job=new AbortController(),timer=setTimeout(()=>ctl.abort(),60000);
   b.disabled=true;msg.textContent='Consultando GOES-19 para '+est+'…';
   try{
     var keys=await api.rainKeys(ctl.signal),o=keys[keys.length-1],view=api.region(est);
     var frame=await api.rainFrame(o,view,est,ctl.signal);
     if(job!==ctl||est!==sel.value)return;
     if(!Number.isFinite(frame.t)||frame.t>Date.now()||Date.now()-frame.t>H/2||frame.rain.length!==240*240)throw Error();
     var cells=[],n=0,km=111.32*Math.cos(view.ll(.5,.5)[0]*Math.PI/180)*4/240;
     for(var y=114;y<126;y++)for(var x=114;x<126;x++){
       if(Math.hypot(x-119.5,y-119.5)*km>10)continue;
       n++;
       var q=frame.rain[y*240+x];if(q>=0&&q<=1000)cells.push(q/10);
     }
     if(!cells.length||cells.length<n*.9)throw Error();
     var peak=Math.max(...cells);
     msg.textContent=est+' · GOES-19 · '+dateLabel(frame.t-5*H)+' '+label(frame.t-5*H)+' h · '+(peak>=.5?'Máximo estimado en 10 km de '+f(peak)+' mm/h.':'Sin señal de al menos 0,5 mm/h en 10 km.')+(frame.degraded?' Calidad reducida en el mapa.':'')+' El satélite puede omitir lluvia local.';
   }catch(e){if(job===ctl)msg.textContent=est+' · Sin barrido reciente verificable. Vuelve a consultar el radar.'}
   finally{clearTimeout(timer);if(job===ctl)b.disabled=false}
 };
}
// Respaldo local de los partes públicos recibidos, para que el cierre sobreviva
// a la ventana móvil del servidor. La serie consolidada tiene prioridad.
function archivo(){
 var key='tb-pp-metar-v2',list=[],cut=Date.now()-30*D;
 try{list=JSON.parse(localStorage.getItem(key)||'[]')}catch(e){}
 function valid(r){return r&&Object.values(AIR).includes(r.icaoId)&&typeof r.rawOb==='string'&&r.rawOb.length<600&&Date.parse(r.reportTime)>=cut&&Date.parse(r.reportTime)<=Date.now()}
 function id(r){return r.icaoId+Date.parse(r.reportTime)}
 list=Array.isArray(list)?list.filter(valid):[];
 function sync(){
   var live=Array.isArray(window.__METAR__)?window.__METAR__.filter(valid):[],newer=new Set(live.map(id));
   list=list.filter(r=>valid(r)&&!newer.has(id(r))).concat(live.map(({icaoId,reportTime,rawOb})=>({icaoId,reportTime,rawOb})));
   try{localStorage.setItem(key,JSON.stringify(list))}catch(e){}
 }
 sync();document.addEventListener('tb-observaciones',sync);
 return function(station,rr){
   var live=Array.isArray(window.__METAR__)?window.__METAR__:[],ids=new Set(live.filter(valid).map(id));
   var known=new Set(rr.filter(r=>r.estacion===station&&(num(r.pp_hora)!==null||/\b(?:TRZ|PP\d{3}|PPTRZ)\b/.test(r.pp_evento||''))).map(r=>localStamp(r.hora)+5*H));
   return live.concat(list.filter(r=>r.icaoId===AIR[station]&&!ids.has(id(r))&&!known.has(Date.parse(r.reportTime))));
 };
}
function init(){var root=document.getElementById('reporte-pp');if(!root)return;var $=function(id){return document.getElementById(id)},sel=$('rpp-station'),date=$('rpp-date'),last='';
 // Por defecto seguir el periodo abierto hasta el próximo cierre de las 07 h de Lima.
 var autoDate=true,partes=archivo();
 var cierre=document.createElement('button');
 cierre.type='button';cierre.id='rpp-cierre';cierre.style.cssText=$('rpp-now').style.cssText+';width:100%;white-space:normal';
 $('rpp-now').before(cierre);
 cierre.onclick=function(){date.value=new Date(Date.parse(date.max+'T07:00:00Z')-D).toISOString().slice(0,10);date.dispatchEvent(new Event('change'))};
 function limits(){
   var now=new Date(Date.now()-5*H),day=now.toISOString().slice(0,10);
   date.max=new Date(now.getTime()+(now.getUTCHours()>=7?D:0)).toISOString().slice(0,10);
   date.min=new Date(now.getTime()-28*D).toISOString().slice(0,10);
   if(autoDate)date.value=date.max;
 }
 date.addEventListener('change',function(){autoDate=false;$('rpp-now').hidden=false});
 $('rpp-now').addEventListener('click',function(){autoDate=true;this.hidden=true;render(true)});
 document.addEventListener('tb-observaciones',function(){render(true)});
 if(window.dash&&dash.onData)dash.onData(function(){if(sel.value)forecast(sel.value)});
 var tab=document.getElementById('tab-observatorio');if(tab)tab.addEventListener('click',function(){var e=window.TB_OBSERVATORIO_ACTUAL&&window.TB_OBSERVATORIO_ACTUAL();if(Object.prototype.hasOwnProperty.call(AIR,e)){sel.value=e;render(true)}});
 function render(force){limits();var rr=rows(),names=Array.from(new Set(Object.keys(AIR)));var chosen=sel.value||'Piura';var sig=names.join('|');if(sel.dataset.names!==sig){sel.replaceChildren();names.forEach(function(n){var o=document.createElement('option');o.value=n;o.textContent=n+(Object.prototype.hasOwnProperty.call(AIR,n)?' · CORPAC':' · sin lluvia horaria disponible');sel.appendChild(o)});sel.value=names.includes(chosen)?chosen:'Piura';sel.dataset.names=sig}
 var station=sel.value,end=Date.parse(date.value+'T07:00:00Z');if(!Number.isFinite(end))return;forecast(station);var open=end>Date.now()-5*H,s=summarize(rr,station,end,partes(station,rr)),k=station+date.value+open+JSON.stringify(s);if(!force&&k===last)return;last=k;
 $('rpp-name').textContent=Object.prototype.hasOwnProperty.call(AIR,station)?'Aeropuerto de '+station+' ('+AIR[station]+')':'Estación '+station;$('rpp-period').textContent=dateLabel(end-D)+' 07:00 → '+dateLabel(end)+' 07:00';
 var trace=s.traces.length>0,wx=s.events.length>0,amount=s.total>0;
 var state=open?'En curso':s.complete?'Completo':'Parcial';
 var lastExtra=s.extras[s.extras.length-1],lastWX=s.events[s.events.length-1];
 var value=amount?f(s.total)+' mm':trace?'Trazas':wx?'Sin cuantificar':s.total===null?'—':'0,0 mm';
 var title=$('rpp-total').previousElementSibling;
 title.textContent='Suma horaria'+(s.complete?' · 24 h':' parcial');
 var info=state+(s.latest?' · último intervalo a las '+label(s.latest)+' h':'')+(amount&&trace?' + trazas':'');
 if(lastExtra){
   title.textContent='Reporte de las '+label(lastExtra.t)+' h';
   value=lastExtra.extra==='PPTRZ'?'Trazas':f(Number(lastExtra.extra.slice(2))/10)+' mm';
   info='Duración sin confirmar · Aparte, '+(amount?f(s.total)+' mm en horas verificadas'+(trace?' + trazas':''):trace?'trazas en horas verificadas':'sin otra cantidad confirmada');
 }
 $('rpp-total').textContent=value;
 $('rpp-total').toggleAttribute('data-texto',!value.endsWith(' mm'));
 $('rpp-total-label').textContent=info;
 $('rpp-behavior').textContent=lastWX&&(!lastExtra||lastWX.t>=lastExtra.t)?tipo(lastWX.wx)+' · '+label(lastWX.t)+' h':lastExtra||amount||trace?'Precipitación reportada':s.total===null?'Sin datos':s.complete?'Sin acumulado medible':'Cobertura parcial';
 $('rpp-coverage').textContent=s.n+'/24 intervalos comprobables'+(s.reported?' · último reporte '+label(s.reported)+' h':'');
 cierre.hidden=!open;
 if(open){
   var prev=summarize(rr,station,end-D,partes(station,rr)),parts=prev.extras.map(reporte);
   if(prev.total>0)parts.push(f(prev.total)+' mm en horas verificadas');
   if(!parts.length&&prev.traces.length)parts.push('trazas');
   cierre.textContent='Ver cierre del '+dateLabel(end-D)+' · 07:00'+(parts.length?' · '+parts.join(' · '):'');
 }
 $('pp-fenomenos').textContent=detallar(s);
 $('rpp-peak').textContent=s.peak===null?'—':f(s.peak)+' mm';
 $('rpp-peak-time').textContent=s.peak>0?label(s.peakTime-H)+'–'+label(s.peakTime)+' h':'';
 $('rpp-conc').textContent=s.window?f(s.window.sum)+' mm · '+Math.round(s.window.sum/s.total*100)+' %':'—';
 $('rpp-conc-time').textContent=s.window?dateLabel(s.window.start)+' '+label(s.window.start)+' – '+dateLabel(s.window.end)+' '+label(s.window.end):'Requiere 24 h válidas y lluvia > 0';
 $('rpp-chart').innerHTML=chart(s);
 $('rpp-note').textContent='CORPAC / METAR '+AIR[station]+'. Horas de reporte en Lima. '+
   (trace?'Una traza confirma precipitación sin una cantidad medible en mm. ':'')+
   (trace&&amount?'El acumulado solo suma los milímetros medidos. ':'')+
   (s.complete?'':'Cobertura incompleta. El balance parcial no equivale al total diario. ')+
   'Los datos corresponden al aeropuerto y pueden diferir de los de otros sectores de la ciudad.';
 }
 sel.addEventListener('change',function(){if(window.TB_OBSERVATORIO_SEL)window.TB_OBSERVATORIO_SEL(sel.value);render(true)});date.addEventListener('change',function(){render(true)});render(true);radar(root,sel);setInterval(function(){if(root.offsetParent!==null)render(false)},30000);
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();
  }
  return html.replace(/<script id="rpp-script">[\s\S]*?<\/script>/,()=>'<script id="rpp-script">('+observatorio.toString()+')();</script>')
    .replace("var p=num(hoy.prob_lluvia),mm=num(hoy.lluvia_mm),ht=hAhora&&String(hAhora.hora);if(ht){var rr=hh.filter((function(r){var h=String(r.hora);return h>=ht&&h.slice(0,10)===ht.slice(0,10)}));rr.length&&(mm=rr.reduce((function(s,r){var v=num(r.lluvia_mm);return s+(isFinite(v)?v:0)}),0))}if(par('Lluvia',isFinite(p)?F.f0(p)+' %'+(isFinite(mm)&&mm>=.1?' · '+F.f1(mm)+' mm':''):null),ht){var sl=hoyEl.lastChild;sl&&(sl.title='Probabilidad del día y lluvia prevista desde ahora hasta la medianoche')}",()=>"var p=num(hoy.prob_lluvia),ppVista=window.TB_REPORTE_LLUVIA?.prevision?.(est,hoy,hh)||{mm:hoy.lluvia_mm??null},mm=ppVista.mm;if(isFinite(p)||mm!==null){par('Lluvia',(isFinite(p)?F.f0(p)+' %':'—')+(mm!==null?' · '+F.f1(mm)+' mm':'')+(ppVista.desde?' hasta medianoche':' del día'));hoyEl.lastChild.title='Probabilidad diaria · '+(ppVista.desde?'desde las '+ppVista.desde+' h de Lima':'total diario')}")
    .replace("fetch(window.tbAguaFuente,{cache:",()=>"fetch(window.tbAguaFuente+(window.tbAguaFuente.includes('?app=1')?'&corte='+Math.floor(Date.now()/240000):''),{cache:")
    .replace("' mm en la última hora'",()=>"' mm reportados'")
    .replace("'trazas en la última hora'",()=>"'trazas reportadas'")
    .replace("pp_evento:[code==='TRZ'?'TRZ':'',wx]",()=>"pp_evento:[code==='TRZ'?'TRZ':!ok&&groups&&groups.length===1&&groups[0]!=='PP000'?groups[0]:'',wx]")
    .replace("if (!hoyR.length) return;",()=>"if (!hoyR.length) return;\n      // No atribuir una acumulación de la noche al día de hoy si no consta el corte.\n      if (!rs.some(function(o){return o.t===cero;})) return;")
  ;
};
