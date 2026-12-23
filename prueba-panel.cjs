const assert=require('node:assert/strict'),fs=require('fs'),{chromium}=require('playwright');
(async()=>{
const browser=await chromium.launch({executablePath:'/usr/bin/google-chrome'});
try{
for (const width of [390,1366]){
 const p=await browser.newPage({viewport:{width,height:width===390?844:768},serviceWorkers:'block'});
 p.setDefaultTimeout(18000);
 p.on('pageerror',e=>console.log('error',e.message.slice(0,140)));
 p.on('response',r=>{if(r.url().includes('/escenarios.json'))console.log('CHECK fuente',r.status())});
 await p.route('**/*',r=>{
  let u=new URL(r.request().url()),name=u.pathname.slice(1)||"index.html";
  if(u.host==='localhost'&&fs.existsSync(name))return r.fulfill({path:name});
  if(u.host==='localhost')return r.abort();
  return r.continue();
 });
 await p.goto('http://localhost/');
 await p.waitForSelector('.sh-nav [data-v="pron"]',{timeout:50000});
 const click=s=>p.locator(s).evaluate(b=>b.click());
 await click('.sh-nav [data-v="pron"]');
 const before=await p.evaluate(()=>{
  const d=window.dash.data('escenarios72').data||[];
  return {n:d.length,ultimo:d.map(a=>a.start).sort().at(-1),emision:d.map(a=>a.issued).sort().at(-1),
  pron:JSON.stringify(window.dash.data('pronostico').data),complemento:typeof window.tbEscenarios72};
 });
 console.log('SITIO',width,before.n,before.ultimo,before.emision,before.complemento);
 await p.locator('#escenarios-72h').evaluate(e=>e.open=true);
 await p.locator('#p72-station').selectOption('Piura');
 try{await p.waitForSelector('#p72-rows .amount72',{state:'visible',timeout:24000})}catch(e){
  console.log('CHECK error',await p.locator('#escenarios-72h').innerText().then(t=>t.slice(0,350)));
  throw e;
 }
 const out=await p.evaluate(()=>{
  const $=s=>document.querySelector(s),result=[];
  const station=$('#p72-station');
  for(const city of ['Piura','Tumbes','Talara','Trujillo','Chiclayo']){
   station.value=city;station.dispatchEvent(new Event('change'));
   for(const mode of ['sum','day']){
    $('[data-mode72='+mode+']').click();
    for(let i=0;i<3;i++){
     $('[data-hour72="'+i+'"]').click();
     const entries=[...document.querySelectorAll('#p72-rows .amount72')].map(e=>e.innerText);
     const interval=$('#p72-interval').innerText;
     result.push({city,mode,i,entries,interval,period:$('#p72-period').innerText,visible:!$('#p72-body').hidden});
    }
   }
  }
  return {result,pron:JSON.stringify(window.dash.data('pronostico').data),time:$('#p72-time').innerText,
    overflow:$('#escenarios-72h').scrollWidth-$('#escenarios-72h').clientWidth};
 });
 console.log('PERIODO',JSON.stringify(out.result.slice(0,3)),out.time,out.overflow);
 assert.equal(out.pron,before.pron);assert.equal(out.result.length,30);
 for(const r of out.result){
   assert.ok(r.visible&&r.entries.length===4&&r.interval.includes(r.city)&&r.interval.includes(String(24*(r.i+1))+' h')&&r.entries.every(s=>/\d/.test(s)));
 }
 console.log('OK '+width+' · 30 vistas y 120 valores');
 await p.close();
}
}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exit(1)})