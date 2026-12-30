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
.flight-on #viz{min-height:430px;background:linear-gradient(180deg,#071d34,#21455e 42%,#457083 62%,#183449)}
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
top.innerHTML='<div class="flight-time"><div class="flight-brand">Exploración virtual · V3.9</div><b id="flightTime">—</b><span id="flightFresh">—</span></div><button type="button" id="flightExit">‹ Volver al mapa</button>';
id('viz').append(top);
const ret=document.createElement('div');ret.id='flightReticle';ret.setAttribute('aria-hidden','true');ret.innerHTML='<span></span><b id="flightHeading">N · 000°</b>';id('viz').append(ret);
const controls=document.createElement('div');controls.id='flightControls';controls.innerHTML='<div class="flight-pad" role="group" aria-label="Desplazamiento"><button type="button" data-move="w" aria-label="Avanzar">▲</button><button type="button" data-move="a" aria-label="Desplazarse a la izquierda">◀</button><button type="button" data-move="s" aria-label="Retroceder">▼</button><button type="button" data-move="d" aria-label="Desplazarse a la derecha">▶</button></div><div class="flight-vertical"><button type="button" data-move="e" aria-label="Subir altitud">▲ Subir</button><button type="button" data-move="q" aria-label="Bajar altitud">▼ Bajar</button><button type="button" id="flightCore">Ir al núcleo cercano</button></div>'; id('viz').append(controls);
const panel=document.createElement('div');panel.id='flightPanel';
panel.innerHTML='<div class="flight-sub"><b class="flight-label">Instrumento meteorológico virtual</b><button type="button" id="flightCapital" style="padding:5px 8px;min-height:27px;font-size:11px">Ir a la capital seleccionada</button></div><div class="flight-digits"><div><small>Altitud simulada</small><strong id="flightAlt">—</strong><em>km s. n. m.</em></div><div><small>Lluvia estimada</small><strong id="flightRate">—</strong><em>mm/h · columna</em></div><div><small>Tope nuboso</small><strong id="flightTopTemp">—</strong><em id="flightTopHeight">— km</em></div><div><small>Destellos GLM</small><strong id="flightGLM">—</strong><em>25 km · 10 min</em></div></div><div class="flight-sub"><span id="flightPosition">—</span><span id="flightZone">—</span></div><p id="flightQuality"></p><p id="flightHelp">Ciudades muestra capitales y distancia horizontal aproximada. Arrastra para mirar. Mantén las flechas para desplazarte; W A S D o flechas en PC, E/Q para subir/bajar. Escala vertical según el modo elegido. Las gotas y la neblina son ilustrativas, no un perfil vertical medido.</p>';
id('viz').after(panel);
const guide=document.createElement('p');guide.textContent='Científico ×1 conserva la proporción vertical del relieve y los topes estimados. Visual ×3 y ×6 amplían las alturas. La barra aproxima distancias horizontales en la proyección regional, en 3D solo en dirección horizontal de la pantalla. Norte restablece el encuadre. El volumen bajo los topes es ilustrativo. Cortinas, penumbra y niebla simuladas según lluvia estimada y topes. La transición visual no interpola las mediciones. Resplandor GLM acumulado, sin instante ni altura de descarga. Calidad gráfica automática. Los ensanchamientos en altura son ilustrativos. Sombras, forma de las nubes y visibilidad simuladas. En el interior, la lluvia se representa mediante cortinas y gotas. El mapa conserva la escala de colores. Archivo de tormentas permite explorar Chulucanas y volver a la serie reciente. Exploración interior V3.9: entra al visor virtual, ve al núcleo cercano o a la capital seleccionada, desplázate con las flechas táctiles o W A S D y cambia altitud con E/Q. Arrastrar orienta la cámara. El instrumento consulta la celda bajo la posición virtual; RRQPE y los topes de nube no son mediciones a la altura del observador. Los destellos se cuentan horizontalmente a 25 km. Las gotas y la niebla representan condiciones estimadas, no mediciones de la estructura interna de la tormenta. El visor conserva la fecha, calidad y antigüedad del barrido.';id('close').before(guide);
document.querySelector('header h1').textContent='Tormentas 3D V3.9';
document.title='Tormentas 3D V3.9 · Norte del Perú';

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
// Keep the quantitative color overlay in map view. Interior uses terrain and rain geometry.
const paintMap36=paint;
paint=function(){
 if(!ready)return;
 ink.globalAlpha=1;
 ink.clearRect(0,0,map.width,map.height);
 if(!flight.active){paintMap36()}
 else{
  ink.drawImage(imgs[0],0,0);
  if(state.rivers)ink.drawImage(imgs[1],0,0);
  if(texture)texture.needsUpdate=true;
 }
 if(texture){texture.anisotropy=1;texture.wrapS=texture.wrapT=T.ClampToEdgeWrapping}
 paintedFrame=null;
};
function enter(){
 if(!ready||flight.active||!frames.length)return;
 flight.savedCloud=state.cloud;if(!renderer){state.cloud=true;const b=document.querySelector('[data-layer=cloud]');b.disabled=false;b.setAttribute('aria-pressed','true')}
 stop();if(spin){clearInterval(spin);spin=0;id('spin').setAttribute('aria-pressed','false')}
 flight.oldFocus=focus.clone();flight.oldAngle=angle;flight.oldAz=az;flight.oldZoom=zoom;
 light38=0;veil=0;flight.active=true;paint();document.body.classList.add('flight-on');startButton.setAttribute('aria-pressed','true');startButton.textContent='Salir de exploración';
 canvas.tabIndex=0;canvas.setAttribute('aria-label','Exploración en primera persona. Arrastra para mirar; W A S D y E Q para desplazarte.');canvas.focus({preventScroll:true});
 jump(ll(selected),false);flight.last=0;flight.raf=requestAnimationFrame(tick);update();
}
function leave(){
 if(!flight.active)return;
 flight.active=false;id('viz').style.background='';paint();cancelAnimationFrame(flight.raf);flight.raf=0;keys.clear();touch.clear();drag.clear();document.querySelectorAll('#flightControls .held').forEach(b=>b.classList.remove('held'));
 document.body.classList.remove('flight-on');startButton.textContent='Explorar interior 3D';startButton.setAttribute('aria-pressed','false');mode.hidden=!renderer;startButton.disabled=!ready;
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
canvas.onpointermove=e=>{if(!flight.active){oldPointer.move(e);if(flat39){az=0;angle=Math.PI/2-1e-7;id("flat").textContent="3D"}return}let a=drag.get(e.pointerId);if(!a)return;flight.yaw+=(e.clientX-a[0])*.006;flight.pitch-=(e.clientY-a[1])*.005;drag.set(e.pointerId,[e.clientX,e.clientY]);bound();render()};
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
 const point=v.clone().multiply(scene.scale).applyMatrix4(camera.matrixWorldInverse),depth=-point.z;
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
const section=document.createElement('details');
section.style.cssText='margin-top:8px;color:#8cf3db;font-size:12px';
section.innerHTML='<summary style="cursor:pointer;padding:7px 0">Perfil vertical · 60 km al frente</summary><div id="perfil34"></div><small>Verde · terreno   /   Celeste · tope estimado   /   Amarillo · altitud virtual. Los huecos indican falta de datos. No se mide el interior de la nube.</small>';
panel.append(section);
function profile34(f){
 if(!section.open)return;
 const a=flight.yaw, y=h=>108-4*h;
 let shapes='';
 for(let i=0;i<=30;i++){
 const x=flight.x+i*2*Math.sin(a)/2.21,z=flight.y-i*2*Math.cos(a)/2.22,o=safeInfo(f,x,z);
 if(!o)continue;
 const g=ground(x,z)/6,u=42+i*16;
 shapes+='<rect x="'+(u-8)+'" width="16" y="'+y(g)+'" height="'+Math.max(.8,g*4)+'" fill="#419c89"/>';
 if(o.h!=null&&o.h>g)shapes+='<circle cx="'+u+'" cy="'+y(o.h)+'" r="3" fill="#9bebff"/>';
 }
 const level=y(flight.alt);
 id('perfil34').innerHTML='<svg viewBox="0 0 540 132" style="display:block;width:100%;max-height:205px;background:#081929" role="img" aria-label="Perfil de altitudes en kilómetros"><g fill="#c5dce9" font-size="12"><path d="M34 28H516M34 68H516M34 108H516" stroke="#244259"/><text x="3" y="14">km</text><text x="8" y="32">20</text><text x="8" y="72">10</text><text x="15" y="111">0</text><text x="34" y="125">Aquí</text><text x="264" y="125">30</text><text x="480" y="125">60 km</text>'+shapes+'<path d="M42 '+level+'h468" stroke="#ffd56e" stroke-dasharray="5 5"/><circle cx="42" cy="'+level+'" r="4" fill="#ffd56e"/></g></svg>';
}

function hud(f,o){
 profile34(f);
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

let vertical39=6,flat39=false,auto39=true,area39=+reg.value||0;
const ratio39=()=>vertical39/6;
const group39=document.createElement('div');
group39.id='cart39';
group39.innerHTML='<button type="button" id="north39">↑ Norte</button><button type="button" id="real39">Científico ×1</button><button type="button" id="mid39">Visual ×3</button><button type="button" id="high39">Visual ×6</button><span id="scale39"><span id="km39"></span><i id="rule39"></i></span>';
id('bar').append(group39);
style.textContent+='#cart39{display:flex;align-items:center;flex-wrap:wrap;gap:5px;flex:1 0 100%;max-width:100%;padding-top:3px}#cart39 button{font-size:12px;padding:6px 8px}#cart39 button[aria-pressed=true]{background:#155a60;color:#cffff4;border-color:#5eead4}#scale39{margin-left:auto;color:#bcf5ec;font:11px system-ui;text-align:center}#rule39{display:block;margin:1px auto;height:5px;border:solid #74ead5;border-width:0 1px 2px}.flight-on #north39,.flight-on #scale39{display:none}@media(max-width:540px){#cart39 button{font-size:11px;padding:6px 4px}#scale39{margin:auto}}';
function axis39(n){
 vertical39=n;
 for(const [k,v] of [['real39',1],['mid39',3],['high39',6]])id(k).setAttribute('aria-pressed',String(v===n));
 render();
}
for(const [k,v] of [['real39',1],['mid39',3],['high39',6]])id(k).onclick=()=>axis39(v);
function stop39(){if(spin){clearInterval(spin);spin=0}id('spin').setAttribute('aria-pressed','false')}
function fit39(){
 if(!W||!H||!auto39)return;
 let dx=320,dy=340,x=160,y=170;
 if(area39){
  const pts=rows.filter(r=>r[3]===regions[area39]).map(ll);
  if(pts.length){
   const box=k=>{const a=pts.map(p=>p[k]),l=Math.min(...a),h=Math.max(...a);return [(l+h)/2,Math.max(42,h-l+30)]};
   [x,dx]=box(0);[y,dy]=box(1);
  }
 }
 const a=Math.abs(Math.cos(az)),b=Math.abs(Math.sin(az)),rise=20*vertical39;
 const width=dx*2.21*a+dy*2.22*b,height=(dx*2.21*b+dy*2.22*a)*Math.sin(angle)+rise*Math.cos(angle);
 zoom=.91*Math.min(W/width,H/height)/Math.min(W/822,H/780);
 focus=pos(x,y,rise*.5);
}
function orient39(){
 stop39();az=0;angle=flat39?Math.PI/2-1e-7:.78;
 auto39=true;area39=+reg.value||0;fit39();update();
}
focusMap=function(full=false){if(full)reg.value=0;orient39()};
id('north39').onclick=orient39;
id('flat').onclick=()=>{flat39=!flat39;orient39()};
const choose39=choose,project39=project;
choose=function(r,centre=true){if(centre){auto39=false;area39=-1}choose39(r,centre);if(centre)focus.y=26*ratio39()};
magnify=function(k){auto39=false;zoom=limit(zoom*k,.28,12);render()};
project=function(x,y,h=0){return project39(x,y,h*ratio39())};
function map39(){
 flat39=!renderer||angle>1.56;
 if(flat39){az=0;angle=Math.PI/2-1e-7;stop39()}
 id('spin').disabled=flat39;
 fit39();
 if(!auto39)focus.y=(area39===-1?26:60)*ratio39();
}
function ruler39(){
 if(!(scale>0))return;
 const distance=[1,2,5,10,20,25,50,100,200,500].filter(d=>d*scale<Math.min(128,W*.32)).pop()||1;
 const label='≈ '+distance+' km · '+(flat39?'2D':'horizontal');
 if(id('km39').textContent!==label)id('km39').textContent=label;
 id('rule39').style.width=distance*scale+'px';
}
az=0;axis39(6);

let stepDt=0;
draw=function(){
 scene.scale.y=ratio39();
 if(!flight.active)map39();
 const blend38=Math.min(1,Math.max(0,(performance.now()-start38)/330));
 if(sheets38){
  sheets38.visible=state.rain&&(flight.active||(state.cloud&&angle<1.5));
  sheets38.material.opacity=.50+.50*blend38;
  clock38.value=reduced?0:rainClock*.085;
  if(volume)volume.material.opacity=.56+.16*blend38;
  if(blend38<1&&!flight.active&&!document.hidden)requestAnimationFrame(()=>render());
 }
 if(glow)glow.userData.mat.opacity=.19+.09*blend38;
 if(shadow35&&terrain){
  terrain.material.color.setRGB(...(flight.active?[.72,.69,.75]:[1,1,1]));
  const show=state.cloud&&!!detail.value&&(flight.active||angle<1.5)&&!state.path;
  if(terrain.material.vertexColors!==show){terrain.material.vertexColors=show;terrain.material.needsUpdate=true}
 }
 if(glow)glow.visible=state.cloud&&state.fl&&(flight.active||angle<1.5);
 if(!flight.active){if(volume)volume.visible=!state.path&&angle<1.5;oldDraw();ruler39();if(state.path&&ready&&frames.length)trace();return}
 if(volume)volume.visible=true;
 dirty=false;if(!frames.length){leave();return}
 if(!renderer&&performance.now()-softLast<45)return;softLast=performance.now();
 const f=frames[idx],o=safeInfo(f,flight.x,flight.y);
 camera.aspect=W/Math.max(1,H);camera.updateProjectionMatrix();
 camera.position.copy(pos(flight.x,flight.y,flight.alt*vertical39));
 const v=new V(Math.sin(flight.yaw)*Math.cos(flight.pitch),Math.sin(flight.pitch),-Math.cos(flight.yaw)*Math.cos(flight.pitch));
 camera.lookAt(camera.position.clone().add(v));camera.updateMatrixWorld();
 ctx.clearRect(0,0,W,H);hit=[];
 if(renderer&&clouds&&curtain){clouds.visible=state.cloud;clouds.material.opacity=.78;curtain.visible=state.rain}
 // Fog is a visual cue only: no retrieved cloud-base or droplet profile exists.
 const under=state.cloud&&o?.h!=null&&o.c!=null&&o.c<=-20&&flight.alt<o.h&&flight.alt>ground(flight.x,flight.y)/6+.25&&o.rate!==null&&o.rate>=.5;
 const depth35=state.cloud&&o?.c!=null&&o.c<=-20&&o.h!=null?Math.max(0,1-Math.abs(flight.alt-o.h+.8)/1.15):0;
 const cover38=state.cloud&&Number.isFinite(o?.c)&&o.h!=null&&flight.alt<o.h?Math.min(1,Math.max(0,(-o.c-15)/48)):0;
 const wet38=haze(o,stepDt);
 const target38=Math.min(1,cover38*.62+wet38*.54);
 light38=reduced?target38:light38+(target38-light38)*(1-Math.exp(-stepDt*3.5));
 const attenuation=Math.min(1,wet38*.8+depth35*.52+light38*.12);
 if(renderer&&terrain){
  terrain.material.color.setRGB(.75-.44*light38,.78-.43*light38,.81-.36*light38);
  id('viz').style.background='linear-gradient(180deg,#071a2d,'+new T.Color(0x527e96).lerp(new T.Color(0x283b50),light38).getStyle()+' 58%,#183449)';
 }
 if(renderer){scene.fog=new T.FogExp2(new T.Color(0x24465d).lerp(new T.Color(0x657989),Math.min(1,attenuation*2)),.0026+.054*attenuation*attenuation+.009*attenuation);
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
let sheets38,stamp38=null,start38=0,light38=0;
const clock38={value:0};
function rainBands(f){
 const small=light37(),step=small?2:1;
 if(!sheets38){
  const m=new T.MeshBasicMaterial({transparent:true,depthWrite:false,side:T.DoubleSide});
  m.forceSinglePass=true;
  m.onBeforeCompile=s=>{
   s.uniforms.clock38=clock38;
   const common='varying vec2 uv38; varying vec3 field38;\n';
   s.vertexShader=common+s.vertexShader.replace('#include <project_vertex>',`
    uv38=position.xy;
    field38=vec3(instanceMatrix[3].xz,instanceMatrix[2].z);
    vec4 mvPosition=modelViewMatrix*instanceMatrix[3];
    vec3 right38=vec3(viewMatrix[0].x,0.,viewMatrix[2].x);
    right38/=max(.001,length(right38));
    vec3 shift38=right38*(position.x*instanceMatrix[0].x+.28*position.y*sin(field38.x*.08+field38.y*.07));
    shift38.y=position.y*instanceMatrix[1].y;
    mvPosition+=modelViewMatrix*vec4(shift38,0.);
    gl_Position=projectionMatrix*mvPosition;`);
   s.fragmentShader=common+'uniform float clock38;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
    float a38=uv38.y*.5+.5;
    float phase38=dot(field38.xy,vec2(.47,.23));
    float flow38=a38*4.+clock38;
    float streak38=uv38.x*5.+phase38+.35*sin(flow38+phase38);
    float grain38=.69+.18*sin(streak38)+.13*sin(2.7*streak38+flow38);
    float border38=1.-smoothstep(.12,1.,abs(uv38.x));
    diffuseColor.a*=field38.z*grain38*border38*smoothstep(0.,.18,a38)*(1.-smoothstep(.52,1.,a38));
    #include <opaque_fragment>`);
  };
  sheets38=new T.InstancedMesh(new T.PlaneGeometry(2,2),m,f.r.length);
  sheets38.renderOrder=1;sheets38.frustumCulled=false;scene.add(sheets38);
 }
 const transform=new T.Matrix4(),tint=new T.Color(),blue=new T.Color(0x92b6cf);
 let n=0;
 for(let i=0;i<f.r.length;i++){
  const raw=f.r[i];if(raw===65535||raw%2000<5)continue;
  const x=i%321,y=Math.floor(i/321),t=getInfo(f,[x,y]),floor=ground(x,y);
  if(t.h==null||!(t.h*6>floor))continue;
  if(step===2&&(x+y)%2&&t.rate<2.5&&x>0&&f.r[i-1]!==65535&&f.r[i-1]%2000>=5)continue;
  const amount=Math.min(1,Math.log1p(t.rate)/Math.log(41)),seed=Math.sin(i*17.13);
  const height=(t.h*6-floor)*(.78+.09*seed);
  const alpha=(.045+.21*amount)*(t.low?.43:1)*(.87+.13*Math.cos(i));
  const p=pos(x,y,floor+height*.5);
  transform.makeScale(2.25+.45*seed+.65*amount,height*.5,alpha).setPosition(p);
  sheets38.setMatrixAt(n,transform);
  sheets38.setColorAt(n++,tint.set(shade(t.rate)).lerp(blue,.83));
 }
 sheets38.count=n;sheets38.instanceMatrix.needsUpdate=true;
 if(sheets38.instanceColor)sheets38.instanceColor.needsUpdate=true;
 curtain.geometry.setDrawRange(0,0);
 if(stamp38!==f.t){
  start38=stamp38!==null&&f.t-stamp38===600&&!reduced?performance.now():-1000;
  stamp38=f.t;
 }
}
let glow;
function lightning(f){
 if(!glow){
  const tile=document.createElement('canvas');tile.width=tile.height=64;
  const a=tile.getContext('2d'),gradient=a.createRadialGradient(32,32,0,32,32,32);
  if(!gradient)return;
  gradient.addColorStop(0,'#fffdef');gradient.addColorStop(.42,'#bcd6ff77');gradient.addColorStop(1,'#677fff00');
  a.fillStyle=gradient;a.fillRect(0,0,64,64);
  glow=new T.Group();glow.userData.mat=new T.SpriteMaterial({map:new T.CanvasTexture(tile),transparent:true,depthWrite:false,opacity:.32,blending:T.NormalBlending});
  scene.add(glow);
 }
 glow.clear();const used=new Map();
 for(const a of f.fl){
  const p=xy(...a),o=safeInfo(f,...p),key=p.map(n=>Math.round(n/6)).join(',');
  if(o?.h==null||o.c==null||o.c> -20)continue;
  if(used.has(key)){const l=used.get(key);l.scale.setScalar(Math.min(44,l.scale.x+1));continue}
  if(used.size>=48)continue;
  
  const light=new T.Sprite(glow.userData.mat);
  light.position.copy(pos(...p,o.h*6-1));light.scale.set(29,24,1);light.renderOrder=5;glow.add(light);
  used.set(key,light);
 }
}

const detail={value:1};
const light37=()=>innerWidth<760||globalThis.navigator?.deviceMemory<=4||globalThis.navigator?.hardwareConcurrency<=4;
const quality37={value:light37()?0:1};
const mode=document.createElement('button');
mode.id='detail3';mode.textContent='Relieve suave';mode.type='button';mode.setAttribute('aria-pressed','true');
mode.onclick=()=>{detail.value=1-detail.value;mode.textContent=detail.value?'Relieve suave':'Relieve básico';mode.setAttribute('aria-pressed',String(!!detail.value));render()};
startButton.before(mode);
const demo=document.createElement('button');
demo.type='button';demo.id='case33';demo.textContent='Chulucanas · 29 dic 2026';
demo.onclick=async()=>{
 if(!ready||!historyFrames?.length)return;
 demo.disabled=true;
 try{
 const sample=await decode([{"t":1798597192,"fl":[[-80.2092,-5.1629],[-80.2369,-5.131],[-80.221,-5.1664],[-80.2552,-5.1056],[-80.0108,-5.0951],[-80.1266,-5.0885],[-80.0354,-5.2692],[-80.1554,-5.3551],[-80.4446,-5.0938],[-80.1976,-5.1747],[-80.1095,-5.0945],[-80.2945,-5.214],[-80.4222,-5.1412],[-80.1183,-5.0918],[-80.068,-5.2655],[-80.1768,-5.1559],[-80.2808,-5.1168],[-80.0801,-5.1702],[-80.2661,-5.1282],[-80.1143,-5.1004]],"missing":0,"incomplete":[],"rr":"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","h":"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","c":"/////////y4lTixY////Of////82NjVQY1NmZFpXWFdRVUxPTEP/P0lHUU9QYWdmZ2ddXGdqamheaWloZlpSUVL/Lf////9T/0dRT19UUv8l/////zg3N/9PV2hmVVdXVE5JUm5N/ztFQUFOUUxWZmVmaFxZXWpnWWdoamhoa1ZPVj86////Xf///1RaXlJYUU9l////LDY/QlhnaFdXVFhWV1lHbv8/OzpJN0NNUmFjZmVnZmlsalxmZGpnZWlqVlNTQVpOVf///////1xpiH9l/47/////Kzo6XmxaWVNbS05TTEz/////QzY3SklOVmNlZmJfXWdoZ2ZbVV1WaGRXUlP/ZFj//47/U////42Ih/////9+eP9NUU5SUlNRUVhVTk1LOzk5/z9AMS48R0dTYGNjXFhda11lZGVYVkxeVFJVUon///////////+Ih/+IiHz//4VPT09XPmxdUk9PW1FORE1AN/89P0ZFNz9FS1JSY1xVUVJSXltfXlVUTVVZU09U/////42I//+OjW6DgID/eHxyd37/YU1GaGhXUVFgT0pG////TktKSkpHRUhITlhiX1ZUWVVLTVZYVVRNSlVOUFP/////iP///43//4aBfv////9/ef//VVZXTldVUlVLT/9vTGZRTkhESElCTE5YWVlaYlRQV0pJT1JVU1FETkxQUP//hoiDh/+GiIWEgIB1Pkn/iIaH/zpMVVVOV1dQSUZBTWpxaVJMPUZFS0xOUFtiY2RkYFZPTlJQTU9PTU5MSlRWYH+FgYP//4B/goKBglk9Rnr/iP//SWlpZ2RSUlFISFFrbmtQPktRT09RTlFVZGVkZGJiVlhTT1JKSUtOTEpLWFlhe3+AgYeAfmCAiIGH/0T/iINtcm1XbVNTUEtNTktcTVJrVGNmZFdVVVJWVWVlY2VjWFVcWVFLSUlJUE1NTklRVGl2fYZtWGh+WoWHhf///4hqZm1ucFVVQUZBQUhPQVNRUmZXcGhxZ2RjWFZXZmVkZGNRVllSUExBSERMT05JTFFVeXtq/39pbP89/4iO//+Ig3prdFdMUk1ANjY6TE3/eGprbWhxcWpyaGVmZmNmZGRlZFJVVVdOSENJT05NTUpLVFd6e4B+cFiGiIVNN1L//4iEgVlZR1NNS0AtO0JK/1Z+eGtna3VxcHJxaFtoZmZlY2RjVlVRUVJKR0hLT0xMTExUYXyAgIJuWIf/PVxYVXT//4CA/0VcSUlCOf87/1B4/390aUJyc3FxcXBwZ2hoZ2ZkY2NYUU5OTUZCUUlMU1ZRUVpaf4KAiI3///8/XlxU////glT/TFFQW/9C//9UW1NkYXd7dnh0dHJycnFucWlnZWNiWVpPUE1KR0hRRUdHSk1OR1V/goRS/4aN/1NaV4j///+EhnxqRkph/2xrY1lZQf///3ZfcnJzcW1ubWxpaVlbYWJZW01OSUlESlFRUFFUUk5QSH1/iP///0CO/1VN/4j/////eXhoeXh2bW10XFlGTkZTY1ZrbW1ua3BtbFRnWVtOUlNQVVFOS0ZIUlRYVlZMUlhWf2//jo1U////af+Ihob/h4B6d3iAeHVTVEhQU01DSP//a2ptbGxtcnFrVmdRVFVVUVBXVVFLTUlNVVRUVFBZWlyGiP+I/z48//9VgoKBg4X/////dHlvVlNHLTE/QT49P0ZXVm5ublJpbVVOVUpTTVJRT1FSU05RUFJSV1lXVFldXP///4hUVk9+SIH/hIN7fYV///92dGZUSzItLTM0NztAP0hUbmxtW0xQVk9bU01HS1xWUE5OUVVWV1hVWFhaX2Vojf+IREVQ/1SIiIiAg4D/g318fHpvZz0pJiUpLTU2PT9CRltoVW1uU2tuZFJISDpFU1JNVFNQSU9TVlRYXV1nY2n///9BQf9W////hYj//4h7//93eG9FJiYoKCYoKjg7Q0dQWWtYa1lNVU9FSTg8RENSVVJQTU9FUVRVUF9dX2praf//////Tf//////////e///eHn/b0MpIyIrJiouNDtGSVNrbG1rV0ZFQkA5Nj1AREdTVVFOTEpUU1RYamhmaWtp////////Qf////////+GfoGBeXd7XCcgKiUtLjU4QkdNUWhqampRTU5JPzo6Nzs1SkxQTT1DTVhXV1Neampsamv//////01d////////////gv+DdG1sMi4uLTA4Pzo4STtJT1RYVlVNRUJBOj1BOkFITU5SRFFSV1hZXmhqamprbP+O////V2D//////////4SBgHprcnZsOjU3OTxDPv9x/0ZKT1FTVEZFQDtIQ0FFPlNPUVBSWGdcXmdqaWxpaWtr/47//z5cVVVXOUVOWIiDhYN+ff///3loST9TSv///0v//0VNU0tEP0RGPz8+REI/UlFWUlZdW2hoZ2hpa2pqamr///+MQf9PU///Sk1hgYOBgmyC/4P///90eXJ4enr//07/S01EQkM7Q0VHQkQ7RUZOVVJWZWhnY2lnam1ubGhpcP///////0ZZUP//Uv//iIKBgP+BgP///////3t7/3l3//9NSUVFQ0IyQD9BRkw9Q0dRWmVmZ2dqaHdyb3FdXXVqhEH/jY7/WV1T/0f/hmp/goD///////99//99e3t8eP9eeU5CTUVDPkNDQEI/RkpLTExRVWdnZGlodHJqdXp5Vnd8P/////9ZUFRVRoT/h39//3////////////99e3z/////cmpNUEZBPkRDQj3//0tnZ2hnaGhpZ1VncmpweP//d4FP////WkT/VlNES4b/hX//f/////////////99/3p3/2hqT0hNRjc7Rz9CUmhx/2tpaGloaWhqZ2h1enB4d3hafGD//////1pXVP9ATkNAfX5+/33//////39+fHx6//9kaGZWZ05OTUZM/2lmaW1YXGlpaWhoaGlmZ3d9d15zWVNghFpaWl7/U1P/jf+E/399fv9/gf///////395fGh5aVJoZmhoUE1NaXRtaGdqa1pVS0tpaWRoaGRnaXJoaFtpWWRdXl////9XhP///42Dfn19fX5+/3///3///3j/QD7/av9oc3Npc3RoZ29paGppaUtpaUtpaWlpaXR2cGFoZlr/YGldev//iP///4ZYh4JnW319fYB///9//4H/W04/d27/Z1ZqdP9zdHNubf9mampLS2prS2ttbmlocHhxZWhaWmdeeHZ6e2Jdjv9r/4iFgXx8fX19f4WHf4CE//9/fv//fX16anb//3JxcnRw/2Zram1ubHF5d3dsa2hoYnJwaF1cT15YfmNiclqI/4r//4iCfHx8fH1+iIR///////+D//+BgHt8//96cnJvb29oZmtra21udHlWdG1kaGlxaXJpZ1JrXHhaWoFYWf9LiIj//4OIfnx8fYOFg37//4X//359/4OCgf9zcnl0cGtnaWhmbGttbmptcWt4bmxsXnNzc3V5YF1iWltnYoL/gT//////h4iAfX1/f3+Agf+D////fP///4H//3FsdHJxcGhpZlJva2pqam12bnBwe3r/enR6eXdXdWJiaXp9/43//47///+Cf3+Af/+AgYGEhYOB//99//+FX2z/e3J0/3JpVGdmbHNxbHH/cHJxbmxveF1ydWZ2ff9jX2Bnd///e////4j/h4R9fX6HgYWIg3+B/////////3SBYv91bnBucGn/aGZqaGtv/3JxcG5tbnR4dmx2dnJ0dP9oYWJ5e4f//////4hfaXh8gX+Bfv+EgIX/////hP//hH5tc3BoYW9mbG1oZmhPbG///3NybnJzenj/c/9ub3VudmFha3p+gFxc/3OIiP+BgH5+g3+IiP//iICB//9//////2Bpaf9eb2b///9ma21sb3D/cXJtdHZwaXt8bW91b290YmB5fn6AX1z//////3x+f3+Cfn+G//+IgYODhoT/////aVhp/2lscnt7/2tw/25ub3Fwc21tb3dqaf99ev90enhcY2NlfG1eV4b///+AeHt+goOAf4j///////////////9paWloaWlpdXZzdf9wcHH//3BxbnFtaWlpd3X/dW1ub2FgYWFlZ15P/////216eHuB/4CE/4iCh///////////fGpqaWpqaV9seHR3bGx4dX7/b3B0bmxsaGl3eH7/bnBtgGRhX2FjYFz/////h3x7foCG//+IiP//iP////9s/4r/a2pqamprWmpvdnR4ef97dv9vc3RwaGlxdXx9f3Jxbm+Bg4V+gGZgXn2C//+Ifnt9gX//////////////dP///2tramxramtxd2lw/3R2cXR2/3f/cnJzcHZ5enl8f2pvb4KIiId+fnxgelb///+CeoCEiIj/////////////////b2prVGps//9xbGb/dnB0dnX/d/9z/3R3dXd5enx8bm1uf4j//4F9fH98e4P/hoN7g4iI/////////4j//////2FiaGxoZ2xqdGZhXG9wbf91/3n/eXJ0d3V2dnd9enFpbW1///+Ign19foOCeX6Ih32Af4CI////////////iF5VXG1panf/aWRyWmFsc25ta/9v//94/3T/dHh1dnp2cWpqbID//4OCfn59g36Gf4N/fH2AgIL//////////////4hibW1iaWdbamNdZ3D/bXP/cv//eXNzdHZzcnV3dv9+c2hpgf//hIh+hIH/hP+Ff318fn+AhI3/////////////////WlVpYXNn/19ncf9sdXBxa/93dnn/c2lpb3Z2d3R2d3f//4KDhH+ChoWC//9/fX1+gYCBhoj/////////iP///1T/R2phamlp////a294//9xbGf/dnD/b3JvcHFwcH52/4L/goCCf4J+f31/f35/gYOBhYWF////////////////VYtVVV5iaWpoaP9raHJr/29s/3j/cG7//3FxcW9tbmlHgoeAgYSBgX9+f39/f39/goOIiIiIiP//////////Uv//gDr/VFxfWP////9x//9xcGxyc/9udv9wbm9wb/9WVv+DhYCAhYCBgIB/foB/gICAfoGDhYGI/////////////1dsXlVOaVtLTm1paf9pc13//25+d///cG9vb3Bwb0pWV4GBgICDg4KGfn9+f39/fn+Chv+CiP////////////9kV21sX11lX1n//2htaFlpcf9rcP9mdmxtbW5uZv9vcWdlgYCCgoCDh4N+fn+Af35+foWEg4OC//////////+LjV1UYGRtbWBcW1P/b2hoWG9o/23/dGVwYG5t//9v/3FubnGAgIGAgYWH/4KAgIB/fn9/gIWCgYKI/////////2RuiFpeY21t/19lWVtoZv9x/25m/2tcZm13bm9tbW1ucG9y/4KAgICBhoeHgICAgIB/f4B/g4eGgoH/////////h/+LYYpQimj/YmFqb2llc2f/cGdabWn/////d2ZrbW9ub3FxgYCAgIGFh4eDgICAgH9/gICAhf+IhoiI////////h4Zc/4xVXGtpaWtpaWdueP9XZGj/Zmxl/27///9sbmhnbv+AgYCAgP+BgYCAf4CBgoCCgYKBiP//hIiI//////////+K//9iaF9ramlqW/9w/2T/Zv////9R/2ROaGpnZmlq/4F/f4B/gH+CgH+BgIGBf4GGgn+Hh4WDh///////Vf//////UGBmZ2tpalRpXmle/1prav///2Zl//9qZmf/amZsg4F/gH9/f4CCgICFhoKAgYWHgYCFh4aG//////+F/2CK//9bXFhqaWBld1ddX11oaf9o////aP9lZmZrZ2ZoZm3/gICCf39/f4GHg/+Bh4N/g4f/hIGGhIaH/////259e3xPQf9bXGhcaGhnaF5f/2Zjcf///2ttZ2ZmZ2Zp/2pref//gIF/f39/goGBhYP//4OGg4f/g4eGh4f/////iId+gv9MUVtgYV9baGloaG9Z/2f//2T/ZG3/Vf///2f/Zmpm","cores":[[116,118,[-1.0,-1.0]],[135,117,[1.5,-1.0]]]},{"t":1798597792,"fl":[[-80.2394,-5.1421],[-79.3157,-3.055],[-80.0697,-5.1629],[-80.049,-5.2467],[-80.1391,-5.1112],[-80.1576,-5.0752],[-80.1378,-5.1148],[-80.1763,-5.0896],[-80.0614,-5.1632],[-80.0447,-5.1168],[-80.1705,-5.0972],[-80.1426,-5.1222],[-80.1292,-5.1098],[-80.0693,-5.1718],[-80.2134,-5.1521],[-80.2316,-5.09],[-80.086,-5.1523],[-80.1433,-5.1182],[-80.2064,-5.0906],[-80.1681,-5.1092],[-80.0788,-5.1481],[-80.1992,-5.07],[-80.2928,-5.0129],[-80.5124,-5.127],[-80.2105,-5.1202],[-80.1488,-5.0794],[-80.2391,-5.0797]],"missing":0,"incomplete":[],"rr":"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","h":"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","c":"//////////8nSv9V////OP////82NjxNWl1fZ1taV1dQUVJqaD//QEZPUlJRV2RmZ2deUlxqaG1baGloaV5RT1T/Lv///////0xBU1pLV///////NkU2RjFLW1xmV1FaVkxPVW1p/zk/QUFRUVBVW2Vma2labGtoZ1Nta2ZpZVVSVP8w/yj/jf///1hXVD5NUUx1////KSpFSUlqYFtYWU1UV1ZIaGg8/z5COEJNT1diZWdmaFxqbFxuZmZnWGpkVlVSV1f/if//////Vf9oa39k//////82/0VDTWplWldZVU1NTUr/OP//RT05SEtLUlhjZGNaWXRqZm9qaVdQXVdRVE9mav+L/47/Vv///4iIgXV6//92eno9UkdYZVFUVFpaU0tMPDk5O0NIOC41REhRVGRcYlpXa2llZWhmVkxVV1RSU2//////////jv//hoj/hv+OiP93//9bWG5bV1NTXVVPR0tBPP9FRUpIPTxJSkhRXVtYU1VQVFRdaGhVUExXUVBR/////////////4iDg4P/eYH/fml5/11TaWdbWlhcU1BESmj/QU5PSkpJR0tKT1RYVlpVV1pSSktXZFNSSU1OTVT//////////46I/4R/fv////9+en9yO0xUVllYVVJPUf9pbWdlU2RAR0lFTEtVWl9bZVVWVE5JUVFRUk5KSElPVP//g/+CiP+Ig4eCgYR3SEH/iEz///9FVWdQW1pUTUtHSmtxbVVKQUxISkxNUltiY2RlY2RTUVVSUUtOTE1OS09WX4CBgYKIiGyAhIiChn1IN/+IfYH/TGlpamZYU1BNUkVJbXFRTkxQU1RRUFNUY2NkZGRVZVpXT09MTExNUkxGUFdle4GCgYiBf1aEiIGI/z3//2tca3lVbFRITUxOT01sUltsaFFoZVdYVlVaVmRlY2NjYVFiVlFQRUtLTFBOTEhRVXR2fm//W4B9V/+IiP+LVP92Z3drbVtUQEVDR0pMQlNeXGhqcGhpZFhXY1tlZWVkZGRVUldWUEtFREJPTk5OSFFXeXt/gn+Ba/8z/zL//0eHWHl3dWhQTk9GODA1TlT/dG1ra2t0aXFxaWZmZ2ZmZGNkZFhTVVVSTEdESFJTTU1KTmF3e4B9hl1sjoZVVf////+Iglh7SFBNTj00MztCWXl+dnZrbHRzcHBpZ2dnZ2ZlZGNjYFFSUFFMSENHTE5PS0tUYnuAgIJUVf+OPV1Y/4j/hoOC/0lSVE8/Of8w/1Fa/390//91cnFwcGpqaGloZmVkYWFaUU9OTkdHSUhOTlZTUlRifYOA//9O//88W1OGb///hnyGVlFRWP////9SWVP/cnR4dXh0cm9ybm5taWdmZGNiWGJPUUxMSEBKUEhIRUhTP1R+gIaI/4f//09T//+I//+G/4F2YlVmgm1md2loRf///3X/cXNsbm1ubW1qaVRaWVlYV1JOSkdGSE5TU1VPUExRWX19////////NVb/iIf/////eHd5eHd9bW5O/1pJRf9UXmhqcWxua3FxcWdUWFdWVFNUV1VPT05GSlZYV1RTUVNbfv///47///////+FiIj/hH16eHr/eFlKTzk4SElEPv8/bGptbnBrbnBrT2dWVVhWVVFSUlRNTkxOUVBTUFNWVmaDhv+H/z3///9tg4KChoSH////Z3xfV1lMMTA3PDM7QEdRUWtucmxMbWxMalZTT05VT1FRUVFSVFVSUVVVUFtbZ4b/iIT/VP89iIKCg4B8/4J8fP92dFxNNCsrKTAzODU+R0VKbGtrblNpa2j/VlNMTFZbTk5PTVFRVVZUUFpZWWVphv//jv9P/0+IhoaEgH+Iff9+e3dvRyclJCEmKC43O0BHSlFtVFB0UFlrblRGSzZITFhPT1JRUUtSV1JaWV1naGr//45DiEdV//+IiIj//4d7/3l3dm44JCEjJigsKzI7QkxSU2trbWZWRlVNQTY8REJMWFZPT0tCUFJUU1hdZmtra///////////////////ef//eXz/bCsjJCEjJyoyMjtFRG1rbV1raU1OQEU7PjVAQUVMU1FIR0lSU1NRaWZoampq////////WP////////96fP+BeP96TycnJSQtMTM3Pj1FVFVsZmdrTkVIQTY3PTU2QU9QUjw+Q1NVV1xfa2lramr//////1le//////////+Gg/99dm5iLi4vMTI0QDRF//9DTFhXWFdWRjtFNz88RT9BT05RSlBVW1tmX2hpaWlqbf////+NX1////9MOf//iIaCgXl3cXZOOTUzODs0/0BM/0w3SlVSV0xGQT46SUNHREBQVVFTV11oaGppaWxraWtr/////0BcUU5Q////UoeEhIJ7cP//e2ltTT1HSUn//1D//0JMUk5FQ0lJREI/PUlIQ1NTU1VcaGhoZ2hpa2tpamr///////9RU///QTmDg4KBhHOBgID///95V3F6eXr/d1P/TkhIRz9BRERBSUU8RUFFU1VVWGdnaWhoaHBta2xqc/////+N/1VX////QP+GgoKBgIH/gP///////317fHn///9RSVBKR0L/QkBGSEpDOEJJY1hWZ2dqZ3l2bm9pdmhqiFT///+NXFZTPv+D/316gX////9+//////99fH19eP9WeFhlT01FPkRDNEI/RkxmSktaZWVmbFlodGpqdn5fc2SB/////41XVVVXT4CFbHx+f3////////9+////fHz/////c2hnUEhFO0JCPjdATUpnSlBlZmZob2FocXFqef98Wv///////1H/VlNGW/+Hgn7///////99//////97/3p4/2Zp/1BSTkE4PDtHUWZrZmhoaGhoZmdpamdqfHB6/3dpfHr///+HSjpVVD7/g/9Nff9//3z//////399enl7//9maGZnaWZQRlBR/2dWZW3//2hoZGhoZ2hpWXN7cmloWltl//9TVV3/UVP///+KiH99fv9+f/+Af37//3x6bP97bldmY2hnZmf/UWpqaGhrav9LaUtoaGVoaGZnaXBbaFhbWWJTXmL///9U//+I//+IfX1+fn9+/35+////fHdQOkNteP9mcnJzanRpZmhoaGlpSmlpaWlpaWlpZ3R6amN0Wmd9YV5bfHr///////+Ih4J7en19fYR//39+/4H/ektrfXl7Z2Voc/9zdGxpbmtpaWpKaWpramtpdGxnXHVuVGdaWltidnp1ev////+H//+DgH18fX19gIODgID///+B////fX59d3V7dW5xcnRtWGlqaFdqbG93eHhoampvcXNpaVtUa19ZemZ5/////4j//4SAfHx8fH19/4WBiIH///+Edf9+fXv//3Z4bnJxcm1lampqcG9rdXhxdmpqampiaHFvT1VrX3deWnpZYP///4j//4eIfXx8fYOHg4H/iIL//319foKCgf9weHh2cWRkaWVpamprbGlwcmpzbWtoXWhzc3VRWv9ZWF9e/4RL////////iIJ+fHx9f39/hP+D////fP///4H//2xqdHJwbmRkZWpra2pqaW5zcm9veXZkdnR2ef9Xcl9jfXn///////////+CgYJ+foh/gH+Fg3+C/4h9//+F/2//eW9z/3FqVGRla3N1alz/cHNvbGxveFtzdFBs//91YGB6X43/gv///////4SAfX+IhYCBf3+A/27/bf+D/4D/fP9ybW1vc2r/VmprZGtra3FxcGxsbXB2dG12cXFsbv9iYXt8gYX///////+FbXl7goCBf/+BgISH//+DgoH/g3ZabnVpXm9tdG9XaGdca3Jw/3NybHBxf3t0c3VwdHVudmJienqBiF1adP///4iFfoF/gX+I//+IiICCg/9+gv///25qa/9paHVe//9ZampqbG//cXRscnVucnx7bG9vb3Z1YV96fX+CXIBHVv+HhXx+gH+Cf3+G////foKDhW//////aWv/aGhpdf97/3FubWprbv9xcW5wcXhpaf96eP9ve3ljYWmBfoRZiP//hv9uent+f4KAf4j//4X/hYeF//////9qaWloaf9ueHZzbv9y/3D/d29xb3JtbWlodnZ8c3NubWRgYmF9flb///99h4F6dnt/hoCA//+Chf//////////bmpqamppWlxycHRsbG12c///XHByb21oaGlw/311bm9tYWNfYGFhYFuI//+Gbnp6fICC//+IiIb///////9s////ampqamprbWptdnRweP98dv//cXFybWl1cXuAfVtqbm+BiIN9f31gXX7///+EfHx/hID/////////////af///15ra2tqamtodnNv/3Z5cHV2/3b/c3FoaHl3enx4fmlvboL/iIR/fWxjYnn//4aCfIKFiP////////////////+KbFxpWmxs//9xa2P/dm91e3X/eP90/3R2dXZ5enp6aWxsg///hn99fX+AfHyAhG58gv+I//////////////9X/1NcZWxqamxrcmBibG5w//90/3b/eXJ0dHR2dnd/eXFpaWx+//+Hgnx9foJ//36HgH6AhYL/iP//////////V2JbWW1ha3dpbFxwXGFpb3BsbP9sef94/3P/dHZ1dnh1amdnbH6I/4WDfn99gm//hoaGfH2DgoP//////////////1VvZG1qaGj/aWRdZXX/bXD/dP//eXNydHZycXV2d/9+cWdpfv+IiIN+iIGBg4iDgX19fYGAg4j///////////////9jZFxjYX9pX11ncf9sdv9xa/95dnn/aW5panVxcYF0dmyB/4KEg4D/g4Vv//+BfXx+gIB//////////////////1L/V2Fg/2n/////cm93//9uamf/dm//b25ycXFvbv9saIL/gIKBgoN+fn2FgX5/gYOBiIaI/43///////////+L/1BaZVlgaWlnaP9paG9o/25n/3b/cG///2lvcXBv//9Lgv+BgoGCgX9/fn9/f3+AgoSFiIj/////////////VP//X1ZTVGpoZUxi//9z//9wbWhzc/9xdv9ub25wcGxVUlCCh4CAg4CDf39/f39/gIF/fYSFhIP///////////9p/4tbYXOFYVn/TH1sZ3dXbf///23/ef//b29ub3Bwb1dXV4GBgoCBg4KHf39/f39/fn9//4b///////////////+CW11gbWJnW0H//2loZF9tcP9qcf9naW1tbW1tZv9va1ZXgYCAgICB/4eBf3+AgH5/f/+EhIOD////////////hnBdX11sbWVYZ/9tbl3/XW9o/21vdGNr/2xs//9u/29vbGOAgICBgIOG/4eCgIB/f36AgISDgIGI/////////2JjYWRtXm1sYFpja2hWaf9x/23//2dz/2p3bG1sbW1ub25u/4GAgICBgYaHg4GAf4B/foB/goGHgoL/////////W2qIXV9bgmhWYVtpb2dodGv/cGj/bnR0dP93emhrbW5tboBsgIB/f4CFhYaEgH9/f39/gICAg///iP///////////1hd/17/XWdnaWppaGlicP9YZ23//2hmZ2n///9sbWxncHGCgICAgISAgICAgH+Af4CCgYSDiP+HhIj//////4b//1aF//9iaWpqaW1oXP9uXVj/Z////1Vl/2T/aGpnZWtp/4R/f4B/f39/f3+Bf4CAf4CCgX6Eh4aDh/////+H////////Q2JoaV1kalpjXmldX1psav///2Zm//9pZmZqa21pg4CAgYB/f4GAgICHhIKAgYODgX+Fh4eH/////4j//2z///9NUWZpYmlkVVxobv//Z/9o////Zf9mZf9pZ2pvam//gIGDf4B/f4ODhP+C/4R+hYSBg4KBg4eI/////4d/fIP/QldSXmlYXGlnZ11eXWdkXP///2tta1ZmZmlq//9q//+HgYKAf39/g4SBg4KFh4CEg/+FgoaHh4j/////h4iD/07/SlphYFxZZ2lcXFxmZ1lc/23/aGn/Vf///2X/aWpp","cores":[[113,111,[-1.0,-2.0]],[136,116,[1.0,-1.0]],[223,213,null]]},{"t":1798598392,"fl":[[-80.1919,-5.148],[-80.1747,-5.1096],[-80.1482,-5.1164],[-80.1492,-5.1225],[-80.2577,-5.0612],[-80.1428,-5.1255],[-80.2751,-5.0855],[-80.4133,-5.0688],[-80.1702,-5.136],[-80.2027,-5.0768],[-80.1156,-5.1202],[-80.1592,-5.101],[-80.0988,-5.1122],[-80.0308,-5.2059],[-80.2495,-5.1137],[-80.1589,-5.1099],[-80.0867,-5.1025],[-80.0593,-5.2354],[-80.1352,-5.1068],[-80.291,-5.1024],[-80.0947,-5.1101],[-80.2591,-5.0937]],"missing":0,"incomplete":[],"rr":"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","h":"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","c":"//8k////////RjFPQiH///////87NERWWFhcZlZXV1JOTFVRbf9AQUVMTVNSTlhmaGdeV11ramlUaGdnZ15VUFL//////////zswU1VCVv///////zs7OUFZXFtkWVhcVE5YTWtwS/9BQ0FQT1FQWWRnaWhUWmlnZllqamZeZFVSVP//////////OFZT////TU3/jv////87TE5gYGdbXU9IT1dNTGdJ/0E/RkhOTVFXY2ZcZmxcaV1pZ2pVWFZXVVJRYU7///////////9tW2th//////9cVDw5TF9cYWBZWE5PS0g7OTj/RTxARktKTlRbZmRaWGFrXGhsaFhMU1ZST1Fq//+N/47//1j/bYiGgm7/////gf//WEBVW1JYVF1aVEpLN/87PUZJOzY8QUlJUGJlY1JTUVZeZmppXVJIUU5RU////////47//4j/iIiFiIj//4B6Y1r/XGdnWltYW1ZVT0j/REZLTExIOTpJSUpKVlxhW1ZVV1hWbW9VU0tKUU1S////////////joiE/4j/fP9+f3x7X2BXVVhZW15aVUz/VP//ZkpXP0dNSU1KSlJZU1tbVFlTSElTV1ZTT0VOUlL//////4j///+Nh4V+gv+O/1p5g35//0FTVWdZWUxQTEdqamxSVWZCSEpESU5QW2FjZWNYWVNGUVNUUlBMSU1SVf+Ohf+E////h4aHhYOBVED//1v/jf9PXW9VYmFXTE1OS2ZxamFHR0pNT01PUlhcZGRkY2VXV1VQUUxKTFBJRk1VZWuBh4OI/1GC//+C/31AL/9ug4P/TmxybGNbWE5QTk5qdHBqUU9SU1JTUlFVY2NkZGReXV1XU0xPSEtPUVBES1RlfYOBgf+AgVr/iID/gkT//3+FbIBZXlhJTExOUld0al1taWpsZmNiWFxZV2JlZGJkY1BaW1NNSkNKSU1QTUdPVW1nfoKIYG1fV4v/hmmHT0B2cnlsc2hUR0U+SE5MSEtkbWprb2xnZWVkZWVjZmVjZGVcVVhYVE5KQkdSUk9NR0pWeXt/gICBYYdD/0n///+B/3p+dGlOUU9KQzNFUVX/dXd0YGx0cHFnaGZlZmZcZWJiZGNUU1NUTkhESlBUT05MTllme399gVv/iIdXVoeO////g///UlpPTz4yNjtRVnp9e29rbHNzcXBpZ2dmZmZlZGJiYlRXTlJPTEVLSlVYVE5TYXuAf4CG////Q1dV/4ZChYX//1RIT1BPNzv//09WfP9r/2tzcnFwaWlpamdnZmVkYlpiUE9OTktJRU5KRU5SVFFTfYSB////jv9CV/+IhmSDhICDaGxKUnX///97Y09NWnJ5df9zc3Jxam9paWhlY1tjYWJST0xIRUhJUUxJR0tPUVB9foeI/43//0f//4iC/4aEh4J2dmT/gG5t/2FlSf//VnP/cnJ0bWxwbmxpV1ldV1dZWVZQTEtJRU1SU1dUU0RQWH19Vv//iI3/NEL/hoj/////e3h4e3l0W149/0xWS/9UVWxscWxtbW1vcVdUWFpWWVNPU1lVUk9ORlBXVVNRU1BZf4b//4z/PP//iP+G/4eHhH16e3t/ekxUUEIzOkVFO/9HUGxscHNoZm1xU1JVUldTVVFOUVpQTlBMTU5WT1VRWGeAhv+H//////+DhIKDhv+B////fHtcWUs2Mi4yPzszQEdJTlVxb25OYVFoWFVIVFFRU1BPUlBQU1VUU1JWVFpgaIX/iIc/Rv9T/4eCh4J/fnp7e/93alUtKCcnKC4uODc9TURKWWxrb25RcnH/WFNSTktXS1BSTElOUVRUTVdaYmBshv////9BUUmIiIGCgH6DeX57YHZlOSQkJiYoKysyO0BLPkhralRvYUdnalFDOzRESlNUTFFRUE5PU1RVXGVkZmz//////0pV//+IhIX/iIh9//93d2IwJSMkJSkqMDE1QkpTWGtqZ2ZVUEZLPzs7P0RJUFZVTkxDSk9SU1deaGlqa////////////4j///+EfP//ef//aywpIB8iICkxMjdHT09Xa21rZ1U+TUE+OTpCQERFT1NNQEROUlNVV2ZgaWpq//////9YVP//////SIF5//+B//9jMSYlJiUnMDM5PENaT1NoZ2ZfVlBAQzwzNTk/Q0xPUUo6RVZXW2hqaGhqamv//////19c/43/////h4iGhHx/eHBdLy0wMzQzOT//O/9MUlBkV1RYS0M9QD84QUBCTU9PVUlYXF1paWlraWpqbP////9QYFn//0NW////iIF//3t2dGRMPjY0Nzs6Of///25CSFNUUUpFQEBDR0VISEROUVFUVWZeYGdoaWtqamtq/////0VQWFL///87T4SFg4F9d37/gHJrR0hESf///////0lITUxKQ0ZJSEE9QUZJQVNTUFRXaGloaGhra2tpa2r///////9SSf+IP/+Fg4GBiG9+gIT/////dlx6eXr//2X/UEtJREBCREJFR0dARjxFT1VSUGZnaWloZ21wa2tqcv////+NVlJKTP//VVd/gIKBgf//gP///////3x9/3r/SWhUTEpQSTozQTxHR0dLPz5KV1RlaGhnaHlybnVnc/9qiP9T////WVVTSVeBgXxrgH///4D/////////fH5/d2NLel1maFFMQURBOUNAQ0xLTE1a/2VnbFRmdWp0d3loaHWHgP//Tf9BU1ZTVIGCfn58/37/////gf//f4D/e3z/VP//dGllU1NIPD9GPzU3S0tmZ2dmZmZpa3FnaHBvgP9kdE6Fjf//SP9JUFL/iP+Ign9+/////3z///9/gf98fHlr/2hoamVnUktCRT5MU2j/aWdoaGhnZmdoaWd1dnZwV11vWnuA/////1dTTUr//4hDfX7//3v//////39+fHh6//9wWWloaWVnTk5WZ2hoS21LSkxoaGdkZ2hoWW50ZltaWf9fiP//QFX/WkD/S43//319fv9+f////37//3t6WP9BTVVoZmlpa2lOVWhmaGdq/0lMaWloZWhoaGlnaW5nW1dZWmz/YF3/av9A//////+Hfnx9fn9+/37/////e3lYPjZuef9ocXJ1c3RnZ2hoZ2hpamlpaWpqaWlqZnBzbXlZWmd3YF1dXXlgW///////iH58fHx9fn9///9+gH7/elZzfXt9a1Zpc/9zc2VlcGdnZmdWaGprTGtvdmxnW3JnVWdbWmR4XWB4YP+O//////+AgH18fX19gH+AgIP///+C////fX59eHH//3Ryb3JtWGdnZ1loaWhzeXZoaltZZ3NcaWdYZ1t3eGJggP///4D//3+AfHx9fH1+hP+Cg37/f4B/d/9+fHZx//90cHFycWVmaGhobm9odXd0dWdnZ2dgbm9vXE9nYVd3e3paXYn/h///iIiIfXx8fn7/gIWE/4KGhHx8/4KAgf9wd3Z0cWZnZWZnaGdoaWhwc2hcaWhoXmlxc3RRWv9fXGB6fv9M//////+GiH59fHyAf39+hf9u////fP+B/4D//2xndHJwbGZmZ2doXWhoaW9xdG9sd3Rdc3Rxef9UcmBYfnqI////bf///4iCgYB9fv9/f3+DhH+F//98/4KEgWP/c2dz/2hnZWZnaHFyaGj/cnNxaWxxeWhpdGL/eP90Yl96YP+D/4f/////iIiBfn6I/3+Af4CC/3+Af3///4X/f2Nwb2ZudWlOVWhoV2hp/3JwcGlpbW5zaGlrcHFRbXdiY3t/hIaG//////+IiHh/hoCCgIh/f4GHh4B9f////25ub3JocXBwdGxWZmVmaXNv/3JyaG9xfHpzaXRp/3Z2dmJieX2I//9YYof//4eEfYCAg4CD/4KDiIP/g4N+gv///3FqaP9nZnT//2ddZmhobm7/cXNocHVudn92YHJyc3F1YWt7fYCDg4f/Wf//iHx+f36FgH+H////gIWDf4Bvg///amn/W2hndP97/2///2lpb/9xcm5xcFNpdXp5eHVzd3deYHt9gIWGiP9+h4hwgHt9f4CAfoT//4T/hYaC//+F/11qaWloaWdueHZzbm9w/3D//2lycHFsaWhneXd1bnJ0cWJiY2F+hG3///9+hX56dnt+hn9/iIh/f4T/////////XmppamppZ291cXZsbm51cv//XXBzcW1paGh8/3xzbWdtYlxoYHRfWFeEgYCFbnt7fH+AhYj//4GI//////+H/1L/aWpqaGhpbWhudnR1c/97dv9wcG9wbGh0aH3/fXJsbW6AbmeCf29bXX+AiP+DfnyBgoGI/4j/////////eYf//2tra2pqaGhpcnFtcHZ7cXR2/3f/c3FncHd2en19/1NtbIP/hoR/e31jfX+G/4R9fIP/hf////////+I//////+Lamtqamtr//9vbG3//3B2fXX/d/9z/3J0dXd7eXl5WG1shf+Ih358foB8e33/gn5+goT///////////////+MV2FYXWxra2xrbF9ga25v//91/3b//3JzdXR2dXl8eWxnZmx9//+Ggn19foGCh/+Cf36E/4j//////////////1hVgGFubGBsbGpXYGJoaXBsa/9ref93/3P/dHZudnZ2cmxlZn6IiIWEf35+gf+H/4iDfX+IhYP//4j/////////h1RycWxsYGlgaWJgZXT/cHH/cv//eXNydHZxcnR1cP//bGxpfoiIiIR/iH6FiP//gYJ/f4aChP//////////iP9T//9fc1phb3hpXlxlcv9sdv9ybP95dnn/bWxnbnVvbv9tZlCA/4KDgoH///+C//+AfH2CgIWB/////////////////09RcWZfW2j//////290//9sZ2f/dm//bm5vb3Bvb2poSoX/gISCgoB+gH2EiH5/gYCBiIKF//////////////+M/1hfWV9paWlnZ/9obGxn/21s/3X/cG7//2hub29uSGhJg/+AgYCCgH5/fX9+gn6BgIOEiIP/////////////a///YP9ZWWlqW2j///90//9vbGhwc/9udv9vbm5wb21VT/+Ch4GAgIGBf39+f3+BfoKBf4iGg4f///////////9u//9fYW5c/1lLQ29ubnBkbl3//2j/eXn/bm5tbm9vbVhVVoKBg4GAgoSFgH9/f4B+gH+AhYSH//////////////9gXllzbVtcVP//SXB4clhwcP9WcmxiZ2trbG1ta/9vZ2BjgICAgICBhoeEf3+Af35+foaDg4KF////////////V2JeY39hZlpaVGdrbv///3FnZ2xbdGBq/21t//9u/29tb2SAgH9/gIGDh4eDgIB/fn5+gIOBgICH/////////15eY2xsbGRrY1tIZ2h4Vf9y/2f//2v/ZmdqbG5sbW5vb2xvcYF/f4CAgYT/h4GAgH9+foCAhYSFgoWI////////il9gZGxgaF9dX1xuaGVob3T/cGv/bnR5//93d2xrbm5ubWp0gICAf4CDhv+EgICAgH9/gH9/hf//h4iI/////////09QYW7/alppZ2pfaG1Ycv9WZ2z//2hm/2b/bf9sb2tncHGBgICAgIWBgICAgoCAgH+AgYGCiP+HiIT//////4dZ/1X/bf9taWhpamxnXf9wXldkZ///////ZWT/Z2Zmampm/4J/gH9/gH+Af4CAgIGAfoCAgX+Eh4eDh////////4f/////a2BoaWFrZ1tnXmdnYWZnb////2Vl/2VmUmdobmdqhYCAgYCAf4GAgYGHg4GBgICAgYCDhoeH/////4iI/2z///9eWl5pYWBqTWdnY///bf9n////Zf9mZWb/aGtqaW3/gIOCgYCAhIGChYeDgX+AgoOBgYeAg/+H//////+Dgoj//1dZXmBabGlmZ2JeXW1XV////2tpZlZlZmZrZmtq/4eCgYSAgH9//4eEgoKGg3+DgoWDgoOGg4P//////4iH/1H/WGBiYVtgZ2lvYFxmZ1j//2//Z2///2X//2b/amto","cores":[[113,107,[-1.0,-2.0]],[129,116,null]]}]);
 expand35(false);pinned=true;stop();present(sample,true);change(sample.length-1);
 choose(rows.find(r=>r[0]==='200401'));if(flight.active)jump(ll(selected),false);
 freshness();render();
 }catch(e){demo.textContent="Archivo no disponible"}finally{demo.disabled=false}
};
const menu=document.createElement('button'),back=document.createElement('button');
menu.type=back.type='button';menu.id='archive35';menu.textContent='Archivo de tormentas';
back.textContent='Volver a serie reciente';back.id='recent35';
function expand35(open){
 menu.setAttribute('aria-expanded',String(open));
 demo.style.display=back.style.display=open?'':'none';
 back.disabled=!current;
}
menu.onclick=()=>expand35(menu.getAttribute('aria-expanded')!=='true');
back.onclick=()=>{if(current){pinned=false;stop();present(current.frames,false);change(frames.length-1);expand35(false);freshness()}};
mode.before(menu,demo,back);expand35(false);
let shadow35;
function shadeGround35(f){
 if(!terrain?.geometry?.attributes?.position)return;
 const geo=terrain.geometry;
 if(!shadow35||geo.attributes.color!==shadow35){
  shadow35=new T.BufferAttribute(new Float32Array(geo.attributes.position.count*3),3);
  geo.setAttribute('color',shadow35);
 }
 const mask=new Float32Array(65*69);
 for(let i=0;i<f.h.length;i++){
  if(f.h[i]===255||f.c[i]>90)continue;
  const x=i%65,y=Math.floor(i/65),height=f.h[i]*.6-ground(x*5,y*5);
  if(!(height>2))continue;
  const a=x+height*.022,b=y-height*.013;
  for(let j=Math.max(0,Math.floor(b)-1);j<=Math.min(68,b+2);j++)
   for(let k=Math.max(0,Math.floor(a)-1);k<=Math.min(64,a+2);k++){
    const w=Math.exp(-((a-k)**2+(b-j)**2)*1.35);
    mask[j*65+k]+=w*(.21+.004*(90-f.c[i]));
   }
 }
 const cols37=geo.parameters.widthSegments+1,rows37=geo.parameters.heightSegments+1;
 for(let i=0;i<shadow35.count;i++){
  const x=(i%cols37)*64/(cols37-1),y=Math.floor(i/cols37)*68/(rows37-1),k=Math.min(63,Math.floor(x)),j=Math.min(67,Math.floor(y)),a=x-k,b=y-j,n=j*65+k;
  const v=Math.min(.53,(1-b)*((1-a)*mask[n]+a*mask[n+1])+b*((1-a)*mask[n+65]+a*mask[n+66]));
  const normals38=geo.attributes.normal;
  const relief38=1-Math.min(.22,Math.max(0,normals38.getX(i)*.17-normals38.getZ(i)*.14));
  shadow35.setXYZ(i,(1-v)*relief38,(1-v*.92)*relief38,(1-v*.76)*relief38);
 }
 shadow35.needsUpdate=true;
}

function soften(mat,body){
 mat.customProgramCacheKey=()=>body?'body3':'top3';
 mat.onBeforeCompile=s=>{
 s.uniforms.detail3=detail;
 s.vertexShader='uniform float detail3; varying vec3 sample3;\n'+s.vertexShader.replace('#include <project_vertex>',`
 ${body?`vec3 origin3=instanceMatrix[3].xyz;
 float seed3=dot(origin3.xz,vec2(.43,.78));
 vec3 point3=transformed;
 float ripple3=sin(point3.x*5.1+seed3)*cos(point3.z*4.7-seed3)+.5*sin(point3.y*8.+point3.x*6.+seed3);
 transformed.xz*=1.+.19*ripple3*detail3;
 transformed.y+=.21*ripple3*(1.-point3.y*point3.y)*detail3;`:''}
 sample3=(${body?'instanceMatrix * ':''}vec4(transformed,1.)).xyz;
 #include <project_vertex>`);
 s.fragmentShader=`varying vec3 sample3;
 uniform float detail3;
 float hash3(vec2 p){
 vec3 q=fract(p.xyx*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);
 }
 float mist3(vec2 p){
 vec2 i=floor(p),u=fract(p);u=u*u*(3.-2.*u);
 return mix(mix(hash3(i),hash3(i+vec2(1,0)),u.x),mix(hash3(i+vec2(0,1)),hash3(i+1.),u.x),u.y);
 }
 `+s.fragmentShader.replace('#include <opaque_fragment>',`
 float edge3=abs(dot(normal,normalize(vViewPosition)));
 ${body?'diffuseColor.a*=smoothstep(.09,.91,edge3);':''}
 if(detail3>.5){
 vec2 uv3=sample3.xz*.115+sample3.y*vec2(.027,.063);
 float n3=.62*mist3(uv3)+.27*mist3(uv3*2.37)+.11*mist3(uv3*5.13);
 outgoingLight*=.80+.42*n3;
 outgoingLight+=vec3(.09,.12,.14)*(1.-edge3)*n3;
 diffuseColor.a*=mix(.26,.65,abs(viewMatrix[1].z))*smoothstep(.21,.68,n3+.14*edge3);
 }
 #include <opaque_fragment>`);
 };
}

let volume;
function volumeAt(f){
 quality37.value=light37()?0:1;
 if(!volume){

  const mat=new T.MeshBasicMaterial({transparent:true,opacity:.72,depthWrite:false});
  mat.onBeforeCompile=shader=>{
   shader.uniforms.detail3=detail;shader.uniforms.quality37=quality37;
   const vary='varying vec2 sample3; varying vec2 cloudSeed; varying float fade3;\n';
   shader.vertexShader=vary+shader.vertexShader.replace('#include <project_vertex>',`
   vec4 mvPosition=modelViewMatrix*instanceMatrix[3];
   float rx=length(instanceMatrix[0].xyz);
   float ry=length(instanceMatrix[1].xyz);
   float tilt=abs(viewMatrix[1].z);
   sample3=position.xy;
   cloudSeed=instanceMatrix[3].xz*.137;
   fade3=smoothstep(.5,rx*1.2,-mvPosition.z);
   mvPosition.xy+=position.xy*vec2(rx*1.94,mix(ry*length(modelMatrix[1].xyz),rx,tilt));
   gl_Position=projectionMatrix*mvPosition;`);
   shader.fragmentShader=vary+`uniform float detail3; uniform float quality37;
 float hash3(vec2 p){
 vec3 q=fract(p.xyx*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);
 }
 float mist3(vec2 p){
 vec2 i=floor(p),u=fract(p);u=u*u*(3.-2.*u);
 return mix(mix(hash3(i),hash3(i+vec2(1,0)),u.x),mix(hash3(i+vec2(0,1)),hash3(i+1.),u.x),u.y);
 }
 
   `+shader.fragmentShader.replace('#include <opaque_fragment>',`
   vec2 u3=sample3*vec2(2.7,1.95)+cloudSeed;
   float f3=mist3(u3)*.64+mist3(u3*2.53)*.36;
   if(detail3>.5 && quality37>.5) f3=f3*.80+.14*mist3(u3*5.7)+.06*mist3(u3*12.3);
   if(detail3>.5) f3=mix(f3,mist3(u3*.65+vec2(f3,-f3)),.18);
   float mass3=1.-dot(sample3,sample3)+(f3-.51)*1.14;
   if(mass3<=.0) discard;
   // Integrate density through the local ellipsoid, bounded by its silhouette.
   float depth37=sqrt(max(0.,1.-dot(sample3,sample3)));
   float density37=depth37*f3;
   if(quality37>.5 && detail3>.5){
    density37=0.;
    for(int k37=0;k37<4;k37++){
     float z37=(float(k37)*.5-.75)*depth37;
     float cell37=mist3(u3*1.73+vec2(z37*1.45,z37*.86));
     density37+=.25*depth37*smoothstep(.05,.88,f3*.62+cell37*.38-z37*z37*.14);
    }
   }
   diffuseColor.a*=.64+.56*(1.-exp(-3.*density37));
   outgoingLight*=mix(vec3(.54,.63,.74),vec3(1.08,1.05,1.),smoothstep(-.64,.66,sample3.y+.32*f3-.26*density37));
   diffuseColor.a*=fade3*smoothstep(.0,.45,1.-max(abs(sample3.x),abs(sample3.y)))*smoothstep(.02,1.06,mass3);
   float shade33=mist3(u3+vec2(-.24,.27));
   float light33=clamp(.78+.29*sample3.y+.74*(f3-shade33)+.19*f3,.4,1.24);
   outgoingLight*=mix(vec3(.71,.82,.99),vec3(1.04,1.,.96),smoothstep(-.8,.65,sample3.y))*light33*mix(.83,1.09,smoothstep(-.55,.88,sample3.y+.3*f3));
   #include <opaque_fragment>`);
  };
  volume=new T.InstancedMesh(new T.PlaneGeometry(2,2),mat,f.h.length*4);
  volume.frustumCulled=false;volume.renderOrder=2;
 }
 clouds.add(volume);
 const obj=new T.Object3D(),white=new T.Color(0xf2fbff);
 let n=0;
 for(let i=0;i<f.h.length;i++){
  const x=i%65*5,y=Math.floor(i/65)*5,t=f.c[i]-110,h=f.h[i]*.6,room=h-ground(x,y);
  if(!Number.isFinite(room)||f.h[i]===255||t> -20||room<2)continue;
  const col=new T.Color().fromBufferAttribute(clouds.geometry.attributes.color,i).lerp(white,.30);
  const neighbors=[i-65,i+65,i-1,i+1].filter(k=>Math.abs(k%65-i%65)<=1&&f.h[k]<255&&f.c[k]<=90&&Math.abs(f.h[k]-f.h[i])<=40).length;
  const count=neighbors===0?1:light37()?2:t<-45?4:3;
  for(let j=0;j<count;j++){
   const seed=i*13.731+j*71.44,r=(neighbors?1:.68)*(j?6.3+1.25*Math.sin(seed):10.1),dy=Math.min(room*.46,4+(-t-20)*.21)*(j?.57+.18*Math.cos(seed):1);
   obj.position.copy(pos(x,y,h-dy-(j?Math.min(room-2*dy,(.33+.25*j)*Math.min(room*.58,6+(-20-t)*.34)):0)));
   obj.position.x+=Math.cos(seed)*(j?4+j:1.6);obj.position.z+=Math.sin(seed)*(j?4+j:1.6);
   // Anchor the lower lobe inside the valid cold column, above the relief.
   if(j===count-1&&neighbors&&t<-45){
    obj.position.y=Math.max(h-room+dy,h-Math.min(room*.68,dy*2.4+(-45-t)*.56));
    obj.position.x=pos(x,y).x+2*Math.cos(seed);
    obj.position.z=pos(x,y).z+2*Math.sin(seed);
   }
   const anvil37=j===0&&neighbors>=2&&h>=60&&t<=-50?Math.min(.34,(-t-45)*.012):0;
   obj.rotation.y=seed;obj.scale.set(r*(1+anvil37),dy,r*(.79+.19*Math.sin(seed)));obj.updateMatrix();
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
 soften(clouds.material,false);shadeGround35(frames[idx]);volumeAt(frames[idx]);rainBands(frames[idx]);lightning(frames[idx]);
 const g=clouds.geometry,src=g.index.array,kept=[],levels=frames[idx].h;
 // No unir topes con más de 4 km de diferencia en una cara.
 for(let k=0;k<src.length;k+=3){
  const a=src[k],b=src[k+1],d=src[k+2],x=levels[a],y=levels[b],z=levels[d];
  if(Math.max(x,y,z)-Math.min(x,y,z)<=40)kept.push(a,b,d);
 }
 g.setIndex(kept);
 const ix=g.index.array;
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
 mode.hidden=!renderer;startButton.disabled=!ready;startButton.title=renderer?'Exploración 3D con WebGL':'Exploración 3D ligera (sin WebGL)';
 if(flight.active){id('caption').textContent=(renderer?'Exploración virtual':'Exploración virtual · 3D ligero (sin WebGL)')+' · '+(frames[idx]?.missing?'GLM parcial':'GOES-19')+' · Fecha del barrido visible. No usar como aviso de seguridad.';if(frames.length)hud(frames[idx],safeInfo(frames[idx],flight.x,flight.y))}
};
id('gl').addEventListener('webglcontextlost',()=>{if(flight.active){state.cloud=true;const b=document.querySelector('[data-layer=cloud]');b.disabled=false;b.setAttribute('aria-pressed','true')}mode.hidden=!renderer;startButton.disabled=!ready;startButton.title='Exploración 3D ligera (sin WebGL)';update()});
})();
