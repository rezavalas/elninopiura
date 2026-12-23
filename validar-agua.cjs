const {chromium}=require('playwright'),fs=require('fs'),assert=require('assert');
(async()=>{
let browser=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']})
try{
for(let width of [390,1366]){
 const p=await browser.newPage({viewport:{width,height:width===390?844:768},serviceWorkers:'block'});p.setDefaultTimeout(18000);
 p.on('pageerror',e=>console.log('error',String(e).slice(0,200)));
 await p.route('**/*',r=>{
 let u=new URL(r.request().url()),name=u.pathname.slice(1)||"index.html";
 if(u.host==='localhost'&&fs.existsSync(name))return r.fulfill({path:name})
 if(u.host==='localhost')return r.abort()
 return r.continue()
 });
 await p.goto('http://localhost/');
 await p.waitForSelector('#cc-nav',{timeout:45000});
 console.log('api',await p.evaluate(()=>[!!window.tbAguaGOES,window.tbCuencas?.length,!!window.TB_REPORTE_LLUVIA]));
 const click=s=>p.locator(s).evaluate(b=>b.click());
 await click('#cc-nav');await p.waitForSelector('#s1-show');await click('#s1-show');await p.waitForSelector('#ia-now');
 await p.waitForTimeout(1400);
 await p.waitForFunction(()=>!document.getElementById('ia-refresh').disabled,null,{timeout:45000});
 console.log('INTEGRACION', await p.evaluate(()=>[window.__METAR__?.filter(r=>r.icaoId==='SPUR').length, window.tbAguaGOES?.packets?.size, document.querySelector('#s1-panel').scrollWidth-document.querySelector('#s1-panel').clientWidth]));
 
 console.log(await p.locator('#s1-panel').innerText().then(t=>t.slice(0,850)));
 console.log('map',await p.evaluate(()=>[tbMapaAgua.getSize(),document.querySelectorAll('.ia-flash').length,document.querySelectorAll('.ia-pixels').length,document.querySelectorAll('#ia-list button').length]));
 await p.locator('#ia-refresh').click();
 await p.waitForFunction(()=>!document.getElementById('ia-refresh').disabled,null,{timeout:45000});
 assert(await p.locator('#ia-obs').innerText());
 console.log('ACTUALIZAR',await p.locator('#ia-obs').innerText());
 await p.locator('#ia-half').selectOption('0');
 await p.locator('#ia-half').selectOption('1');
 await p.locator('#ia-half').selectOption('3');
 await click('#ia-focus');
 
 assert.equal(await p.locator('#ia-tabs').count(),1);
 assert.equal(await p.locator('#ia-model').isVisible(),true);
 await click('#ia-sar');assert(await p.locator('#s1-options').isVisible());assert(!await p.locator('#ia-live').isVisible());
 await click('[data-s1=actual]');await click('#ia-now');
 for(const n of ['Tumbes','La Libertad','Lambayeque','Piura']){
 await p.locator('#s1-region').selectOption(n);assert.equal(await p.locator('#ia-model').isVisible(),n==='Piura');
 }
 await p.locator('#s1-zone').selectOption('3');assert(!await p.locator('#ia-model').isVisible());
 await p.locator('#s1-zone').selectOption('1');await click('#ia-rain');await click('#ia-glm');await click('#ia-urban');
 assert(!await p.locator('#ia-model').isVisible());
 await click('#ia-urban');await click('#s1-routes');await click('#s1-show');
 assert(await p.locator('#ia-live').isVisible());
 await p.evaluate(()=>{window.__METAR__=[];window.TB_REPORTE_LLUVIA.summarize=()=>({slots:[]})});
 await click('#ia-refresh');assert.equal(await p.locator('#ia-list button').count(),0);
 await p.evaluate(()=>{window.TB_REPORTE_LLUVIA.summarize=()=>({slots:[{v:25,t:Date.now()-5*36e5}]})});
 await click('#ia-half');await p.locator('#ia-half').selectOption('0');
 assert.equal(await p.locator('#ia-list button').count(),35);
 assert((await p.locator('#ia-scope').innerText()).includes('Parcial'));
 await p.close();console.log('OK',width)
}
}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exit(1)})