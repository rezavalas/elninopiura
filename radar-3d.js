// Abrir únicamente al solicitarlo. La serie NOAA se consulta en el visor, separada de las alertas.
(() => {
  const source = new URL('Tormentas_3D_Norte.html', document.currentScript.src);
  function mount() {
    const box = document.querySelector('#vivo');
    if (!box || document.getElementById('stormDemo')) return;
    const open = document.createElement('button');
    open.type = 'button';
    open.id = 'stormDemo';
    open.setAttribute('aria-haspopup','dialog');
    open.style.cssText = 'box-sizing:border-box;display:flex;align-items:center;text-align:left;gap:12px;margin:0 auto 14px;padding:13px 16px;background:linear-gradient(106deg,#092845,#075762);color:white;border:1px solid #267e8d;border-radius:15px;font:600 16px/1.4 system-ui;width:100%;cursor:pointer';
    open.innerHTML = '<svg width="34" height="34" viewBox="0 0 36 36" fill="none" stroke="#72f1d4" stroke-linejoin="round" stroke-width="1.8" aria-hidden="true"><path d="M2 12 18 4l16 8-16 8zM2 18l16 8 16-8M2 24l16 8 16-8"/></svg><span>Tormentas 3D V4.3.1 <small style="color:#a0f5e9;font-size:12px">· Experimental</small><small style="display:block;color:#d5eeff;font:400 12px/1.6 system-ui">GOES-19 · Rayos, trayectorias y exploración inmersiva</small></span><span aria-hidden="true" style="margin-left:auto;font-size:25px">›</span>';
    box.prepend(open);
    open.onclick = () => {
      if(document.getElementById('stormView')) return;
      const url = new URL(source);
      try {
        const zone = JSON.parse(localStorage.getItem('tb-sh-zona'));
        if (Array.isArray(zone) && /^\d{6}$/.test(zone[0])) url.hash=zone[0];
      } catch {}
      const d = document.createElement('dialog');
      if (!d.showModal) { window.open(url.href,'_blank','noopener,noreferrer'); return; }
      d.id='stormView';
      d.setAttribute('aria-label','Tormentas 3D V4.3.1 · Serie experimental');
      d.style.cssText='position:fixed;inset:0;box-sizing:border-box;margin:auto;background:#061523;width:100%;height:100vh;height:100dvh;max-width:none;max-height:none;border:0;padding:0;overflow:hidden;overscroll-behavior:contain';
      const back=document.createElement('button');
      back.type='button';
      back.textContent='‹ Volver a Radar';
      back.style.cssText='width:100%;height:44px;display:block;background:#123944;color:white;border:0;font:600 15px system-ui;cursor:pointer';
      back.onclick=()=>d.close();
      const frame=document.createElement('iframe');
      frame.setAttribute('sandbox','allow-scripts allow-popups allow-popups-to-escape-sandbox');
      frame.title='Tormentas 3D · Norte del Perú';
      frame.style.cssText='display:block;width:100%;height:calc(100% - 44px);border:0';
      const prev=document.documentElement.style.overflow;
      document.documentElement.style.overflow='hidden';
      d.append(back,frame);
      document.body.append(d);
      d.onclose=()=>{d.remove();document.documentElement.style.overflow=prev;open.focus({preventScroll:true})};
      d.showModal();
      back.focus();
      const message = text => '<!doctype html><html lang="es"><meta charset="utf-8"><body style="background:#061523;color:white;font:16px system-ui;padding:24px">'+text+'</body></html>';
      frame.srcdoc=message('Cargando el visor GOES-19…');
      const controller=new AbortController();
      const timer=setTimeout(()=>controller.abort(),45000);
      d.addEventListener('close',()=>controller.abort(),{once:true});
      // La app descarga y guarda ambos recursos solo al abrir. El visor no accede al almacenamiento.
      function terrainDetail(html,dem){
 const patches=[
 ['ht=bin(base[2])','ht=bin("'+dem+'")'],
 ['ht[Math.round(y/2)*161+Math.round(x/2)]','ht[Math.round(y)*321+Math.round(x)]'],
 ['320*2.21,340*2.22,160,170','320*2.21,340*2.22,320,340']
 ];
 if(typeof dem!=='string'||dem.length!==145948||!/^[a-z0-9+/]+$/i.test(dem)||!patches.every(([k])=>html.includes(k)))return html;
 for(const [key,value] of patches)html=html.replace(key,()=>value);
 return html.replace('</body>','<small style="display:block;padding:6px;color:#acd0dd">Relieve · Mapzen / AWS Terrain Tiles · malla 0,02° · escala vertical seleccionable</small></body>');
}
      async function read(asset) {
        const response=await fetch(asset,{signal:controller.signal});
        if(!response.ok) throw Error('Recurso no disponible');
        return response.text();
      }
      const marker='<script src="three-r160.min.js"></script>';
      Promise.all([read(source),read(new URL('three-r160.min.js',source)),read(new URL('tormentas-inmersiva.js?v=4.3.1',source)).catch(()=>null),Promise.race([read(new URL('relieve-norte.json',source)).then(t=>JSON.parse(t).grid).catch(()=>null),new Promise(r=>setTimeout(()=>r(null),5000))])]).then(([html,lib,flight,dem])=>{
        html=terrainDetail(html,dem).replace('con relieve y altura exagerados 6 veces','con escala vertical seleccionable (×1, ×3 o ×6)');
        // Align the lightning symbols with the visually lifted cloud layer.
        if(flight?.includes('uniform float liftCloud;')){
          html=html.replace('top?top*6+2:0','top?top*6+2+(clouds?.position.y||0):0');
        }
        if(!html.includes(marker)||!lib.startsWith('/*The MIT License')||!lib.includes('THREE'))throw Error('Recursos incompletos');
        if(!d.open) return;
        frame.srcdoc=html.replace(marker,()=>'<script>'+lib+'</script>')
          .replace('<html lang="es">','<html lang="es" data-ubigeo="'+url.hash.slice(1)+'">')
          .replace('</html>',()=> (flight && flight.startsWith('/* Tormentas 3D V2.0') ? '<script>'+flight.replace(/<\/script/gi,'<\\/script')+'</script>' : '')+'</html>');
      }).catch(()=>{
        if(d.open)frame.srcdoc=message('No se pudo abrir el visor. Conéctate a internet y vuelve a abrir Tormentas 3D desde Radar.');
      }).finally(()=>clearTimeout(timer));
    };
  }
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',mount,{once:true});
  else mount();
})();
