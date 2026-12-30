/* Tormentas 3D V2.0 · Exploración inmersiva experimental.
   Conserva la serie y el motor cartográfico del visor. No genera avisos.
   La navegación y la representación vertical son virtuales, no un perfil de radar. */
(() => {
'use strict';
const id=x=>document.getElementById(x);
const style=document.createElement('style');
style.textContent=`
#flightStart{flex:0 1 auto!important;background:#104d59;color:#abffec;border-color:#5cddc4;font-weight:700;white-space:nowrap}
#flightStart:disabled{opacity:.55;cursor:not-allowed}
.flight-on #viz{min-height:430px}
.flight-on #overlay{cursor:crosshair}
.flight-on #viz>.meta,.flight-on #viz>.tools,.flight-on #viz>.legend{display:none}
#flightTop,#flightPanel,#flightReticle,#flightControls{display:none}
.flight-on #flightTop{display:flex;position:absolute;top:12px;left:12px;right:12px;align-items:center;justify-content:space-between;gap:8px;pointer-events:none}
#flightTop button{pointer-events:auto;background:#0b2436ed;border-color:#4c8795;font-weight:650;min-height:42px}
#flightTop .flight-time{min-width:0;background:#0a2136e8;padding:8px 12px;border:1px solid #31536a;border-radius:10px;font-size:12px;line-height:1.5;backdrop-filter:blur(8px)}
#flightTime{display:block;font-size:14px;color:#effbff;font-weight:650}
#flightFresh{color:#ffc980}
#flightTop .flight-brand{font-size:10px;color:#6aebd5;font-weight:750;letter-spacing:.8px;text-transform:uppercase}
.flight-on #flightReticle{display:flex;position:absolute;top:50%;left:50%;transform:translate(-50%,-50%);pointer-events:none;flex-direction:column;align-items:center;color:#b5ffee;text-shadow:0 1px 5px #041320;font-size:11px}
#flightReticle span{width:28px;height:28px;border:1px solid #9bfbe4;border-radius:50%;position:relative;box-shadow:0 0 10px #0c203d}
#flightReticle span:before,#flightReticle span:after{position:absolute;content:"";background:#cffff5;left:50%;top:50%;transform:translate(-50%,-50%)}
#flightReticle span:before{width:42px;height:1px}#flightReticle span:after{width:1px;height:42px}
#flightReticle b{margin-top:13px;padding:3px 7px;border-radius:5px;background:#071b2bc9;font-weight:600}
.flight-on #flightPanel{display:block;padding:12px 15px;background:#091d2e;border-top:1px solid #264b60;border-bottom:1px solid #264b60}
.flight-label{color:#79e5d2;text-transform:uppercase;font-size:10px;font-weight:700;letter-spacing:1px}
.flight-digits{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:7px;margin:8px 0}
.flight-digits>div{padding:9px 11px;border-radius:9px;background:#102d44;border:1px solid #214158;min-width:0}
.flight-digits small{font-size:10px;display:block;color:#b5c9db}
.flight-digits strong{display:block;font-size:clamp(15px,2vw,23px);font-variant-numeric:tabular-nums;white-space:nowrap;line-height:1.3;color:#eafaff}
.flight-digits em{font-style:normal;font-size:10px;color:#b1ccdc}
#flightRate{color:#75f4d6}#flightAlt{color:#91cbff}
.flight-sub{display:flex;justify-content:space-between;gap:6px;flex-wrap:wrap;color:#bfd4e5;font-size:11px}
#flightQuality{font-size:11px;color:#a7c1d5;margin-top:5px;line-height:1.4}
.flight-on #flightControls{display:flex;position:absolute;bottom:12px;left:12px;right:12px;justify-content:space-between;align-items:flex-end;gap:10px;pointer-events:none}
#flightControls button{pointer-events:auto;touch-action:none;user-select:none;-webkit-user-select:none;min-width:43px;min-height:43px;background:#0a2439df;border-color:#47758b;line-height:1.1;font-weight:700}
#flightControls button:active,#flightControls button.held{background:#155568;color:#b9fff0}
.flight-pad{display:grid;grid-template-columns:repeat(3,43px);grid-template-rows:repeat(2,43px);gap:5px}
.flight-pad button:nth-child(1){grid-column:2}.flight-pad button:nth-child(2){grid-column:1}
.flight-vertical{display:grid;grid-template-columns:repeat(2,auto);gap:5px;max-width:200px}
.flight-vertical button{padding:8px 10px;font-size:12px}
.flight-vertical #flightCore{grid-column:1/-1;color:#bcffed}
.flight-on #caption{color:#b5d4e2}
#flightHelp{color:#b2c9dc}
@media(max-width:800px){
 .flight-on #viz{height:clamp(340px,56svh,540px);min-height:340px}
 #flightTop{top:7px!important;left:7px!important;right:7px!important}
 #flightTop .flight-time{padding:6px 8px;font-size:10px}#flightTime{font-size:12px}
 #flightTop button{font-size:11px;padding:7px}
 #flightControls{bottom:8px!important;left:8px!important;right:8px!important}
 .flight-pad{grid-template-columns:repeat(3,42px);grid-template-rows:repeat(2,42px);gap:4px}
 #flightControls button{min-width:42px;min-height:42px}
 .flight-vertical button{font-size:11px;padding:7px}
 .flight-vertical{gap:4px}
 #flightPanel{padding:9px 10px!important}
 .flight-digits{gap:4px;margin:6px 0}.flight-digits>div{padding:7px 5px}.flight-digits small{font-size:9px;line-height:1.15;min-height:20px}
 .flight-digits strong{font-size:15px}.flight-digits em{font-size:9px}
 .flight-sub{font-size:10px}
 #flightStart{font-size:12px;min-height:36px;flex:1 0 100%!important}
}
@media(prefers-reduced-motion:reduce){#flightReticle span{box-shadow:none}}
`;
document.head.append(style);
const startButton=document.createElement('button');
startButton.id='flightStart'; startButton.type='button'; startButton.textContent='Explorar interior 3D'; startButton.disabled=true; startButton.setAttribute('aria-pressed','false');
id('bar').append(startButton);
const top=document.createElement('div');top.id='flightTop';
top.innerHTML='<div class="flight-time"><div class="flight-brand">Exploración virtual · V2.1</div><b id="flightTime">—</b><span id="flightFresh">—</span></div><button type="button" id="flightExit">‹ Volver al mapa</button>';
id('viz').append(top);
const ret=document.createElement('div');ret.id='flightReticle';ret.setAttribute('aria-hidden','true');ret.innerHTML='<span></span><b id="flightHeading">N · 000°</b>';id('viz').append(ret);
const controls=document.createElement('div');controls.id='flightControls';controls.innerHTML='<div class="flight-pad" role="group" aria-label="Desplazamiento"><button type="button" data-move="w" aria-label="Avanzar">▲</button><button type="button" data-move="a" aria-label="Desplazarse a la izquierda">◀</button><button type="button" data-move="s" aria-label="Retroceder">▼</button><button type="button" data-move="d" aria-label="Desplazarse a la derecha">▶</button></div><div class="flight-vertical"><button type="button" data-move="e" aria-label="Subir altitud">▲ Subir</button><button type="button" data-move="q" aria-label="Bajar altitud">▼ Bajar</button><button type="button" id="flightCore">Ir al núcleo cercano</button></div>'; id('viz').append(controls);
const panel=document.createElement('div');panel.id='flightPanel';
panel.innerHTML='<div class="flight-sub"><b class="flight-label">Instrumento meteorológico virtual</b><button type="button" id="flightCapital" style="padding:5px 8px;min-height:27px;font-size:11px">Ir a la capital seleccionada</button></div><div class="flight-digits"><div><small>Altitud simulada</small><strong id="flightAlt">—</strong><em>km s. n. m.</em></div><div><small>Lluvia estimada</small><strong id="flightRate">—</strong><em>mm/h · columna</em></div><div><small>Tope nuboso</small><strong id="flightTopTemp">—</strong><em id="flightTopHeight">— km</em></div><div><small>Destellos GLM</small><strong id="flightGLM">—</strong><em>25 km · 10 min</em></div></div><div class="flight-sub"><span id="flightPosition">—</span><span id="flightZone">—</span></div><p id="flightQuality"></p><p id="flightHelp">Ciudades muestra capitales y distancia horizontal aproximada. Arrastra para mirar. Mantén las flechas para desplazarte; W A S D o flechas en PC, E/Q para subir/bajar. La altura está exagerada en el modelo. Las gotas y la neblina son ilustrativas, no un perfil vertical medido.</p>';
id('viz').after(panel);
const guide=document.createElement('p');guide.textContent='Cortinas ilustrativas según lluvia estimada. Resplandor GLM acumulado, sin instante ni altura de descarga. Volumen nuboso ilustrativo bajo topes GOES. Exploración interior V2.1: entra al visor virtual, ve al núcleo cercano o a la capital seleccionada, desplázate con las flechas táctiles o W A S D y cambia altitud con E/Q. Arrastrar orienta la cámara. El instrumento consulta la celda bajo la posición virtual; RRQPE y los topes de nube no son mediciones a la altura del observador. Los destellos se cuentan horizontalmente a 25 km. Las gotas y la niebla representan condiciones estimadas, no mediciones de la estructura interna de la tormenta. El visor conserva la fecha, calidad y antigüedad del barrido.';id('close').before(guide);
document.querySelector('header h1').textContent='Tormentas 3D V2.1';
document.title='Tormentas 3D V2.1 · Norte del Perú';

const camera=new T.PerspectiveCamera(67,1,.10,2200);
const flight={active:false,x:160,y:170,alt:3,yaw:0,pitch:-.13,last:0,raf:0,oldFocus:null,oldAngle:0,oldAz:0,oldZoom:0};
const keys=new Set(),touch=new Map(),drag=new Map();
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
const oldDraw=draw,oldUpdate=update,oldPointer={down:canvas.onpointerdown,move:canvas.onpointermove,up:canvas.onpointerup,cancel:canvas.onpointercancel,wheel:canvas.onwheel};
const fmt=n=>Number.isFinite(n)?num(n):'—';
const bound=()=>{flight.x=limit(flight.x,0,320);flight.y=limit(flight.y,0,340);flight.alt=limit(flight.alt,ground(flight.x,flight.y)/6+.25,23);flight.pitch=limit(flight.pitch,-1.35,1.35)};
const safeInfo=(f,x,y)=>{if(x<0||x>320||y<0||y>340)return null;let o=getInfo(f,[x,y]);return {...o,rate:Number.isFinite(o.rate)?o.rate:null,h:Number.isFinite(o.h)?o.h:null,c:Number.isFinite(o.c)?o.c:null}};
const bearing=()=>((Math.round(flight.yaw*180/Math.PI)%360)+360)%360;
function jump(p,coreMode){
 if(!frames.length)return;
 const f=frames[idx],o=safeInfo(f,p[0],p[1]),g=ground(p[0],p[1])/6;
 flight.x=p[0];flight.y=p[1];flight.alt=o?.h!==null&&Number.isFinite(o?.h)&&o.h>g+.7?Math.max(g+.4,Math.min(o.h-.3,g+(o.h-g)*.47)):Math.max(g+.5,2.3);
 flight.yaw=0;flight.pitch=-.12;
 if(coreMode){const y0=limit(p[1]+Math.min(3,340-p[1]),0,340);flight.y=y0;flight.yaw=y0===p[1]?Math.PI:0;}
 bound();render();
}
function nearestCore(){const c=frames[idx]?.cores||[];if(!c.length)return null;return c.reduce((best,p)=>km(p,[flight.x,flight.y])<km(best,[flight.x,flight.y])?p:best,c[0]);}
function enter(){
 if(!ready||flight.active||!frames.length)return;
 flight.savedCloud=state.cloud;if(!renderer){state.cloud=true;const b=document.querySelector('[data-layer=cloud]');b.disabled=false;b.setAttribute('aria-pressed','true')}
 stop();if(spin){clearInterval(spin);spin=0;id('spin').setAttribute('aria-pressed','false')}
 flight.oldFocus=focus.clone();flight.oldAngle=angle;flight.oldAz=az;flight.oldZoom=zoom;
 veil=0;flight.active=true;document.body.classList.add('flight-on');startButton.setAttribute('aria-pressed','true');startButton.textContent='Salir de exploración';
 canvas.tabIndex=0;canvas.setAttribute('aria-label','Exploración en primera persona. Arrastra para mirar; W A S D y E Q para desplazarte.');canvas.focus({preventScroll:true});
 jump(ll(selected),false);flight.last=0;flight.raf=requestAnimationFrame(tick);update();
}
function leave(){
 if(!flight.active)return;
 flight.active=false;cancelAnimationFrame(flight.raf);flight.raf=0;keys.clear();touch.clear();drag.clear();document.querySelectorAll('#flightControls .held').forEach(b=>b.classList.remove('held'));
 document.body.classList.remove('flight-on');startButton.textContent='Explorar interior 3D';startButton.setAttribute('aria-pressed','false');startButton.disabled=!ready;
 if(!renderer){state.cloud=!!flight.savedCloud;const b=document.querySelector('[data-layer=cloud]');b.disabled=true;b.setAttribute('aria-pressed',String(state.cloud))}
 if(flight.oldFocus){focus.copy(flight.oldFocus);angle=flight.oldAngle;az=flight.oldAz;zoom=flight.oldZoom}
 if(rainMesh)rainMesh.visible=false;scene.fog=null;
 canvas.removeAttribute('tabindex');canvas.removeAttribute('aria-label');update();startButton.focus({preventScroll:true});
}
startButton.onclick=()=>flight.active?leave():enter();id('flightExit').onclick=leave;
id('flightCapital').onclick=()=>jump(ll(selected),false);
id('flightCore').onclick=()=>{let c=nearestCore();if(c)jump(c,true)};
const validKey=k=>({arrowup:'w',arrowdown:'s',arrowleft:'a',arrowright:'d',pageup:'e',pagedown:'q'}[k.toLowerCase()]||k.toLowerCase());
addEventListener('keydown',e=>{
 if(!flight.active||e.ctrlKey||e.altKey||e.metaKey||e.target?.matches?.('input,select,textarea,button')||id('info').open)return;
 if(e.key==='Escape'){leave();e.preventDefault();return}
 const k=validKey(e.key);if('wasdeq'.includes(k)&&k.length===1){keys.add(k);e.preventDefault()}
});
addEventListener('keyup',e=>keys.delete(validKey(e.key)));
function clearInputs(){keys.clear();touch.clear();drag.clear();document.querySelectorAll('#flightControls .held').forEach(b=>b.classList.remove('held'))}
addEventListener('blur',clearInputs);document.addEventListener('visibilitychange',()=>{if(document.hidden)clearInputs()});
controls.querySelectorAll('[data-move]').forEach(b=>{
 b.addEventListener('pointerdown',e=>{e.preventDefault();b.setPointerCapture(e.pointerId);touch.set(e.pointerId,b.dataset.move);b.classList.add('held')});
 const end=e=>{touch.delete(e.pointerId);b.classList.remove('held')};b.addEventListener('pointerup',end);b.addEventListener('pointercancel',end);b.addEventListener('lostpointercapture',end);
 b.addEventListener('click',e=>{if(e.detail===0&&flight.active){motion(new Set([b.dataset.move]),.20);render()}});
});
canvas.onpointerdown=e=>{if(!flight.active)return oldPointer.down(e);canvas.setPointerCapture(e.pointerId);drag.set(e.pointerId,[e.clientX,e.clientY]);e.preventDefault()};
canvas.onpointermove=e=>{if(!flight.active)return oldPointer.move(e);let a=drag.get(e.pointerId);if(!a)return;flight.yaw+=(e.clientX-a[0])*.006;flight.pitch-=(e.clientY-a[1])*.005;drag.set(e.pointerId,[e.clientX,e.clientY]);bound();render()};
canvas.onpointerup=e=>{if(!flight.active)return oldPointer.up(e);drag.delete(e.pointerId)};
canvas.onpointercancel=e=>{if(!flight.active)return oldPointer.cancel(e);drag.delete(e.pointerId)};
canvas.onwheel=e=>{if(!flight.active)return oldPointer.wheel(e);e.preventDefault();flight.alt-=e.deltaY*.003;bound();render()};
function motion(p,dt){
 let forward=Number(p.has('w'))-Number(p.has('s')),side=Number(p.has('d'))-Number(p.has('a')),up=Number(p.has('e'))-Number(p.has('q'));
 const m=Math.max(1,Math.hypot(forward,side)),step=6.2*dt/m;
 flight.x+=(Math.sin(flight.yaw)*forward+Math.cos(flight.yaw)*side)*step/2.21;
 flight.y+=(-Math.cos(flight.yaw)*forward+Math.sin(flight.yaw)*side)*step/2.22;
 flight.alt+=up*1.5*dt;bound()
}
// Rain streaks are a deliberately stylised rendering, keyed to RRQPE below each particle.
// A missing or zero estimate never spawns synthetic precipitation.
let rainMesh=null,rainPos=null,particles=[],rainClock=0,terrainRaster=null,paintedFrame=null,softLast=0;
const particleCount=reduced?240:(document.documentElement.clientWidth<760?950:1600);
function initRain(){
 if(!particles.length){let seed=7351;const rnd=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);particles=Array.from({length:particleCount},()=>[rnd()*22-11,rnd()*22-11,rnd()*24,rnd()])}
 rainPos=new Float32Array(particleCount*6);const geo=new T.BufferGeometry();geo.setAttribute('position',new T.BufferAttribute(rainPos,3).setUsage(T.DynamicDrawUsage));
 rainMesh=new T.LineSegments(geo,new T.LineBasicMaterial({color:0xa5e9ff,transparent:true,opacity:.47,depthWrite:false}));rainMesh.frustumCulled=false;rainMesh.visible=false;scene.add(rainMesh);

}
function rain(f,dt){
 if(!rainMesh)initRain();
 rainMesh.visible=state.rain;
 if(!state.rain)return;
 if(!reduced)rainClock+=dt*14;
 let shown=0;
 for(const p of particles){
  const x=flight.x+p[0]/2.21,y=flight.y+p[1]/2.22,o=safeInfo(f,x,y);
  if(!o||!(o.rate>=.5)||p[3]>Math.min(1,.08+o.rate/35))continue;
  const floor=ground(x,y),top=Number.isFinite(o.h)?o.h*6:null;
  if(top===null||top<=floor)continue;
  const yy=flight.alt*6+((p[2]-rainClock*(.8+.4*(p[0]+11)/22))%24+24)%24-12;
  if(yy<floor||yy>top)continue;
  const v=pos(x,y,yy),off=shown++*6;
  rainPos[off]=v.x;rainPos[off+1]=v.y;rainPos[off+2]=v.z;
  rainPos[off+3]=v.x;rainPos[off+4]=Math.min(top,v.y+(.32+o.rate/45)*(.7+p[3]));rainPos[off+5]=v.z;
 }
 rainMesh.geometry.setDrawRange(0,shown*2);rainMesh.geometry.attributes.position.needsUpdate=true;
}
let lastHud=0;
// CPU fallback: actual perspective projection of a coarsened local terrain and
// cloud-top mesh, plus illustrative rain. No WebGL context is required.
function cpuProject(v){
 const point=v.clone().applyMatrix4(camera.matrixWorldInverse),depth=-point.z;
 if(depth<.20)return null;
 point.applyMatrix4(camera.projectionMatrix);
 if(!Number.isFinite(point.x)||!Number.isFinite(point.y))return null;
 return [(point.x+1)*W/2,(1-point.y)*H/2,depth];
}
function cpuPoly(points,fill){
 if(points.some(p=>!p))return null;
 if(points.every(p=>p[0]<0)||points.every(p=>p[0]>W)||points.every(p=>p[1]<0)||points.every(p=>p[1]>H))return null;
 return {points,fill,depth:points.reduce((v,p)=>v+p[2],0)/points.length};
}
function cpuDraw(f,o,dt,under){
 const sky=ctx.createLinearGradient(0,0,0,H);sky.addColorStop(0,under?'#9db6c4':'#092b45');sky.addColorStop(.56,under?'#bbcbd4':'#456d83');sky.addColorStop(1,under?'#829da8':'#6e9dad');
 ctx.fillStyle=sky;ctx.fillRect(0,0,W,H);
 if(!terrainRaster||paintedFrame!==f||terrainRasterRain!==state.rain||terrainRasterRivers!==state.rivers){
  try{terrainRaster=ink.getImageData(0,0,map.width,map.height).data}catch{terrainRaster=null}
  paintedFrame=f;terrainRasterRain=state.rain;terrainRasterRivers=state.rivers;
 }
 const faces=[],g=5,startX=Math.max(0,Math.floor((flight.x-95)/g)*g),endX=Math.min(320,Math.ceil((flight.x+95)/g)*g),startY=Math.max(0,Math.floor((flight.y-95)/g)*g),endY=Math.min(340,Math.ceil((flight.y+95)/g)*g);
 const color=(x,y,depth)=>{
  const i=(Math.round(y*2)*641+Math.round(x*2))*4;
  const a=terrainRaster?Array.from(terrainRaster.subarray(i,i+3)):[72,108,84],fog=Math.min(.72,depth/420);
  return 'rgb('+a.map((v,j)=>Math.round(v*(1-fog)+[100,145,161][j]*fog)).join(',')+')';
 };
 const topo=(x,y)=>cpuProject(pos(x,y,ground(x,y)));
 const topPoint=(x,y)=>{const t=safeInfo(f,x,y);return t?.h==null||t.c==null||t.c>-20||t.h*6<=ground(x,y)?null:cpuProject(pos(x,y,t.h*6))};
 for(let y=startY;y<endY;y+=g)for(let x=startX;x<endX;x+=g){
  const X=Math.min(320,x+g),Y=Math.min(340,y+g),cx=(x+X)/2,cy=(y+Y)/2;
  let p=[topo(x,y),topo(X,y),topo(X,Y),topo(x,Y)],face=cpuPoly(p,'');
  if(face){face.fill=color(cx,cy,face.depth);faces.push(face)}
  if(state.cloud){const t=safeInfo(f,cx,cy);if(t?.h!=null&&t.c!=null&&t.c<=-20){
   const c=palette[Math.min(7,Math.max(0,Math.round((-t.c-20)/10)))];
   const p=[topPoint(x,y),topPoint(X,y),topPoint(X,Y),topPoint(x,Y)],face=cpuPoly(p,'#'+c.getHexString());
   if(face){face.cloud=true;faces.push(face)}
  }}
 }
 faces.sort((a,b)=>b.depth-a.depth);
 for(const face of faces){
  ctx.globalAlpha=face.cloud?.80:1;ctx.fillStyle=face.fill;ctx.strokeStyle=face.fill;ctx.lineWidth=.8;
  ctx.beginPath();ctx.moveTo(face.points[0][0],face.points[0][1]);for(const p of face.points.slice(1))ctx.lineTo(p[0],p[1]);ctx.closePath();ctx.fill();ctx.stroke();
 }
 ctx.globalAlpha=1;
 if(veil){ctx.fillStyle='rgba(178,201,211,'+(.62*veil)+')';ctx.fillRect(0,0,W,H)}
 if(!state.rain)return;
 if(!particles.length)initRain();
 if(!reduced)rainClock+=dt*14;
 ctx.strokeStyle='rgba(182,232,252,.66)';ctx.lineWidth=1.25;ctx.beginPath();
 for(const p of particles){
  const x=flight.x+p[0]/2.21,y=flight.y+p[1]/2.22,t=safeInfo(f,x,y);
  if(!t||!(t.rate>=.5)||p[3]>Math.min(1,.08+t.rate/35)||t.h==null)continue;
  const yy=flight.alt*6+((p[2]-rainClock*(.8+.4*(p[0]+11)/22))%24+24)%24-12;
  if(yy<ground(x,y)||yy>t.h*6)continue;
  const a=cpuProject(pos(x,y,yy)),b=cpuProject(pos(x,y,yy+Math.min(1.4,.35+t.rate/26)));
  if(a&&b){ctx.moveTo(a[0],a[1]);ctx.lineTo(b[0],b[1])}
 }
 ctx.stroke();
}
let terrainRasterRain=null,terrainRasterRivers=null;
function hud(f,o){
 id('flightAlt').textContent=fmt(flight.alt);
 id('flightRate').textContent=fmt(o?.rate);
 id('flightTopTemp').textContent=o?.c==null?'—':o.c+' °C';
 id('flightTopHeight').textContent=(o?.h==null?'—':fmt(o.h))+' km';
 const fl=f.fl.filter(a=>km(xy(...a),[flight.x,flight.y])<=25).length;
 id('flightGLM').textContent=f.missing?'Parcial':String(fl);
 id('flightTime').textContent=calendar(f.t)+' · '+time(f.t)+' h Lima';
 const mins=Math.floor((Date.now()/1000-f.t)/60);
 id('flightFresh').textContent=archived?'Archivo histórico':idx<frames.length-1?'Repetición · '+Math.max(0,mins)+' min':mins< -1?'Revisar hora':mins>20?'Atrasado · '+mins+' min':'Reciente · '+Math.max(0,mins)+' min';
 const lat=-2.8-flight.y/50,lon=-82.6+flight.x/50;
 id('flightPosition').textContent=Math.abs(lat).toFixed(3)+'° S · '+Math.abs(lon).toFixed(3)+'° O';
 const nearest=rows.reduce((best,r)=>km(ll(r),[flight.x,flight.y])<km(ll(best),[flight.x,flight.y])?r:best,rows[0]);
 id('flightZone').textContent='Cerca de '+nearest[1]+' · '+nearest[3]+' · '+Math.round(km(ll(nearest),[flight.x,flight.y]))+' km';
 let status=o?.rate===null?'Sin estimación de lluvia':o?.low?'Lluvia estimada · calidad reducida':o?.rate===0?'Sin señal en esta celda; no descarta lluvia local':'Estimación satelital en la columna';
 if(o?.h==null||o?.c==null)status+=' · Topes incompletos';
 if(f.missing)status+=' · GLM incompleto: '+f.missing+' intervalos faltantes, '+fl+' destellos disponibles';
 if(o?.h!=null)status+=flight.alt>o.h?' · Sobre el tope estimado':' · Bajo el tope estimado; base nubosa desconocida';
 id('flightQuality').textContent=status+(veil>.04?' · Visibilidad simulada':'');
 const b=bearing();id('flightHeading').textContent=['N','NE','E','SE','S','SO','O','NO'][Math.round(b/45)%8]+' · '+String(b).padStart(3,'0')+'°';
 id('flightCore').disabled=!nearestCore();
}
function flightCities(){
 if(!state.cities||!rows.length)return;
 const mobile=W<600, here=[flight.x,flight.y], mid=W/2, occupied=[
 [mid-45,H/2-32,mid+45,H/2+48],[0,0,164,70],[W-122,0,W,60],
 [0,H-102,126,H],[W-158,H-106,W,H]];
 const candidates=[];
 for(const r of rows){
  const [x,y]=ll(r),dist=km([x,y],here);
  if(dist>165||x<0||x>320||y<0||y>340)continue;
  const p=cpuProject(pos(x,y,ground(x,y)+.12));
  if(p&&p[0]>5&&p[0]<W-5&&p[1]>5&&p[1]<H-5)candidates.push({p,r,dist,chosen:r[0]===selected[0]});
 }
 candidates.sort((a,b)=>b.chosen-a.chosen||a.dist-b.dist);
 ctx.save();ctx.textBaseline='middle';ctx.textAlign='center';
 ctx.font='600 '+(mobile?11:12)+'px system-ui,sans-serif';
 let count=0;
 for(const {p:[x,y],r,dist,chosen} of candidates){
  const label=r[1]+' · '+Math.round(dist)+' km',w=ctx.measureText(label).width+18;
  if(w>W-16)continue;
  const preferred=mobile&&Math.abs(x-mid)<w/2+46?mid+(x<mid?-1:1)*(w/2+52):x;const cx=limit(preferred,w/2+6,W-w/2-6),l=cx-w/2;
  for(const offset of [-29,-57,29,-85]){
   const cy=y+offset,top=cy-11;
   if(top<5||top+22>H-5||occupied.some(([a,b,c,d])=>l<c+5&&l+w>a-5&&Math.min(top,y)<d+3&&Math.max(top+22,y)>b-3))continue;
   const color=chosen?'#ffda80':'#7ef4df';
   line([x,y],[cx,cy],color,1.2);dot([x,y],4,'#082137');dot([x,y],2.6,color);
   ctx.fillStyle=chosen?color:'rgba(5,24,41,.90)';
   ctx.beginPath();if(ctx.roundRect)ctx.roundRect(l,top,w,22,6);else ctx.rect(l,top,w,22);ctx.fill();
   ctx.fillStyle=chosen?'#092237':'#f2fcff';ctx.fillText(label,cx,cy);
   occupied.push([l,top,l+w,top+22]);count++;break;
  }
  if(count>=(mobile?5:10))break;
 }
 ctx.restore();
}

// Fase 5. Enlaces retrospectivos solo en barridos contiguos.
function historyOf(i,c){
 const trail=[];
 if(!c)return trail;
 trail.push(c);
 while(i>0&&trail.length<7&&c[2]&&Math.abs(frames[i].t-frames[i-1].t-600)<=5){
  const target=[c[0]-c[2][0],c[1]-c[2][1]];
  const matches=frames[i-1].cores.filter(p=>km(target,p)<=8);
  if(matches.length!==1)break;
  const prev=matches[0];
  if(frames[i].cores.filter(q=>q[2]&&km([q[0]-q[2][0],q[1]-q[2][1]],prev)<=8).length!==1)break;
  trail.push(prev);c=prev;i--;
 }
 return trail;
}
function trace(){
 const trail=historyOf(idx,frames[idx]?.cores[core]);
 if(trail.length<2)return;
 ctx.save();ctx.setLineDash([4,4]);
 const screen=p=>project(p[0],p[1],ground(p[0],p[1]));
 for(let i=1;i<trail.length;i++){
  const a=screen(trail[i-1]),b=screen(trail[i]);
  line(a,b,'#052536',5);line(a,b,'#94ffed',2);dot(b,3,'#94ffed');
 }
 ctx.restore();
}
// Fase 6. Atenuación ilustrativa, sin convertir tasa en visibilidad medida.
let veil=0;
function haze(o,dt){
 const inside=state.rain&&Number.isFinite(o?.rate)&&o.h!=null&&flight.alt<o.h;
 const target=inside?Math.min(1,Math.log1p(Math.max(0,o.rate))/Math.log(51)):0;
 veil=!inside||reduced?target:veil+(target-veil)*(1-Math.exp(-dt*4));
 return veil;
}

let stepDt=0;
draw=function(){
 if(glow)glow.visible=state.cloud&&state.fl&&(flight.active||angle<1.5);
 if(!flight.active){if(volume)volume.visible=!state.path&&angle<1.5;oldDraw();if(state.path&&ready&&frames.length)trace();return}
 if(volume)volume.visible=true;
 dirty=false;if(!frames.length){leave();return}
 if(!renderer&&performance.now()-softLast<45)return;softLast=performance.now();
 const f=frames[idx],o=safeInfo(f,flight.x,flight.y);
 camera.aspect=W/Math.max(1,H);camera.updateProjectionMatrix();
 camera.position.copy(pos(flight.x,flight.y,flight.alt*6));
 const v=new V(Math.sin(flight.yaw)*Math.cos(flight.pitch),Math.sin(flight.pitch),-Math.cos(flight.yaw)*Math.cos(flight.pitch));
 camera.lookAt(camera.position.clone().add(v));camera.updateMatrixWorld();
 ctx.clearRect(0,0,W,H);hit=[];
 if(renderer&&clouds&&curtain){clouds.visible=state.cloud;clouds.material.opacity=.78;curtain.visible=state.rain}
 // Fog is a visual cue only: no retrieved cloud-base or droplet profile exists.
 const under=state.cloud&&o?.h!=null&&o.c!=null&&o.c<=-20&&flight.alt<o.h&&flight.alt>ground(flight.x,flight.y)/6+.25&&o.rate!==null&&o.rate>=.5;
 const attenuation=haze(o,stepDt);
 if(renderer){scene.fog=new T.FogExp2(new T.Color(0x16374e).lerp(new T.Color(0x9cb7c4),Math.min(1,attenuation*2)),.0019+.045*attenuation);
 rain(f,stepDt);renderer.render(scene,camera);scene.fog=null;rainMesh.visible=false;}
 else cpuDraw(f,o,Math.min(.12,stepDt*2),under);
 flightCities();
 if(performance.now()-lastHud>150){hud(f,o);lastHud=performance.now()}
};
function tick(t){
 if(!flight.active)return;
 stepDt=flight.last?Math.min(.065,(t-flight.last)/1000):0;flight.last=t;
 if(!document.hidden){motion(new Set([...keys,...touch.values()]),stepDt);render()}
 flight.raf=requestAnimationFrame(tick);
}
// Suavizado visual limitado a caras válidas. No cambia las lecturas GOES.
// Fase 1. Volumen ilustrativo bajo cada tope válido. Geometría reutilizable.
// Fase 2. Columnas ilustrativas con opacidad según RRQPE.
function rainBands(f){
 const points=[],colors=[];
 for(let i=0;i<f.r.length;i++){
  const raw=f.r[i];if(raw===65535||raw%2000<5)continue;
  const x=i%321,y=Math.floor(i/321),t=getInfo(f,[x,y]),bottom=ground(x,y);
  if(t.h==null||t.h*6<=bottom)continue;
  const color=new T.Color(shade(t.rate)).lerp(new T.Color(0xc9efff),.55);
  const alpha=(.035+.17*Math.min(1,t.rate/25))*(t.low?.45:1);
  const p=pos(x,y,bottom),q=pos(x,y,t.h*6);
  for(const v of [p,q]){points.push(v.x,v.y,v.z);colors.push(color.r,color.g,color.b,alpha*(v===p?1:.25))}
 }
 const g=curtain.geometry;
 g.setAttribute('position',new T.Float32BufferAttribute(points,3));
 g.setAttribute('color',new T.Float32BufferAttribute(colors,4));
 curtain.material.opacity=1;curtain.frustumCulled=false;
}
// Fase 3. Resplandor acumulado por barrido, sin inventar horas de descarga.
let glow;
function lightning(f){
 if(!glow){
  const tile=document.createElement('canvas');tile.width=tile.height=64;
  const a=tile.getContext('2d'),gradient=a.createRadialGradient(32,32,0,32,32,32);
  if(!gradient)return;
  gradient.addColorStop(0,'#fffdef');gradient.addColorStop(.28,'#bcd6ff99');gradient.addColorStop(1,'#677fff00');
  a.fillStyle=gradient;a.fillRect(0,0,64,64);
  glow=new T.Group();glow.userData.mat=new T.SpriteMaterial({map:new T.CanvasTexture(tile),transparent:true,depthWrite:false,opacity:.68,blending:T.AdditiveBlending});
  scene.add(glow);
 }
 glow.clear();const used=new Set();
 for(const a of f.fl){
  const p=xy(...a),o=safeInfo(f,...p),key=p.map(n=>Math.round(n/5)).join(',');
  if(o?.h==null||o.c==null||o.c> -20||used.has(key))continue;
  used.add(key);
  const light=new T.Sprite(glow.userData.mat);
  light.position.copy(pos(...p,o.h*6-1));light.scale.set(30,24,1);light.renderOrder=5;glow.add(light);
  if(used.size>=48)break;
 }
}

let volume;
function volumeAt(f){
 if(!volume){
  const mat=new T.MeshLambertMaterial({transparent:true,opacity:.52,depthWrite:false});
  mat.onBeforeCompile=s=>{
   s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`
    diffuseColor.a*=smoothstep(0.0,0.62,abs(normal.z));
    #include <opaque_fragment>`);
  };
  volume=new T.InstancedMesh(new T.SphereGeometry(1,10,7),mat,f.h.length*2);
  volume.frustumCulled=false;volume.renderOrder=2;
 }
 clouds.add(volume);
 const obj=new T.Object3D(),white=new T.Color(0xf2fbff);
 let n=0;
 for(let i=0;i<f.h.length;i++){
  const x=i%65*5,y=Math.floor(i/65)*5,t=f.c[i]-110,h=f.h[i]*.6,room=h-ground(x,y);
  if(f.h[i]===255||t> -20||room<2)continue;
  const col=new T.Color().fromBufferAttribute(clouds.geometry.attributes.color,i).lerp(white,.30);
  for(let j=0;j<(t< -38?2:1);j++){
   const seed=i*13.731+j*71.44,r=j?4.9:8.2,dy=Math.min(room*.46,4+(-t-20)*.16)*(j?.68:1);
   obj.position.copy(pos(x,y,h-dy-(j?dy*.55:0)));
   obj.position.x+=Math.cos(seed)*(j?6:1.6);obj.position.z+=Math.sin(seed)*(j?6:1.6);
   obj.scale.set(r,dy,r*(1+.18*Math.sin(seed)));obj.updateMatrix();
   volume.setMatrixAt(n,obj.matrix);volume.setColorAt(n++,col);
  }
 }
 volume.count=n;volume.instanceMatrix.needsUpdate=true;
 if(volume.instanceColor)volume.instanceColor.needsUpdate=true;
}

const buildOriginal=buildClouds;
buildClouds=function(){
 buildOriginal();
 if(!renderer||!clouds)return;
 volumeAt(frames[idx]);rainBands(frames[idx]);lightning(frames[idx]);
 const g=clouds.geometry,ix=g.index?.array;
 if(!ix?.length)return;
 const p=g.attributes.position,c=g.attributes.color;
 const ring=Array.from({length:p.count},()=>new Set()),rgba=new Float32Array(4*p.count);
 for(let i=0;i<ix.length;i+=3)for(let k=0;k<3;k++){
  const a=ix[i+k],b=ix[i+(k+1)%3];ring[a].add(b);ring[b].add(a);
 }
 const heights=p.array.slice();
 ring.forEach((near,i)=>{
  if(!near.size)return;
  let sum=0,weight=0;
  const h=heights[3*i+1];
  for(const j of near){
   const d=heights[3*j+1]-h,w=1/(1+d*d/144);
   sum+=d*w;weight+=w;
  }
  p.setY(i,h+Math.max(-1.8,Math.min(1.8,.55*sum/(1+weight))));
  rgba.set([c.getX(i),c.getY(i),c.getZ(i),near.size>=6?1:near.size>=4?.74:.42],4*i);
 });
 g.setAttribute('color',new T.BufferAttribute(rgba,4));g.computeVertexNormals();
};
if(ready&&renderer&&frames.length)buildClouds();

update=function(){
 oldUpdate();
 if(ready&&state.path&&frames[idx]){
  const track=historyOf(idx,frames[idx].cores[core]);
  if(track.length>1)id('proj').textContent+=' · Trazo turquesa discontinuo: recorrido estimado en los últimos '+(track.length-1)*10+' min.';
 }
 startButton.disabled=!ready;startButton.title=renderer?'Exploración 3D con WebGL':'Exploración 3D ligera (sin WebGL)';
 if(flight.active){id('caption').textContent=(renderer?'Exploración virtual':'Exploración virtual · 3D ligero (sin WebGL)')+' · '+(frames[idx]?.missing?'GLM parcial':'GOES-19')+' · Fecha del barrido visible. No usar como aviso de seguridad.';if(frames.length)hud(frames[idx],safeInfo(frames[idx],flight.x,flight.y))}
};
id('gl').addEventListener('webglcontextlost',()=>{if(flight.active){state.cloud=true;const b=document.querySelector('[data-layer=cloud]');b.disabled=false;b.setAttribute('aria-pressed','true')}startButton.disabled=!ready;startButton.title='Exploración 3D ligera (sin WebGL)';update()});
})();
