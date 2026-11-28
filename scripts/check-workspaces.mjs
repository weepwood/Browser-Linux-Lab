import {chromium,webkit,firefox} from '@playwright/test';
let failures=0;
for(const [name,type] of Object.entries({chromium,webkit,firefox})){
 let browser,phase='launch';
 try{browser=await type.launch({headless:true});phase='page';const page=await browser.newPage({locale:'zh-CN',viewport:{width:1440,height:900},reducedMotion:'reduce'});const errors=[];page.on('pageerror',e=>errors.push(e.message));
 for(const slug of ['experiments','system','network','courses','storage','math','parameters','projects','sources','preview']){await page.goto('http://127.0.0.1:4176/#'+slug);await page.locator('.workspace-page:visible').waitFor();if(await page.locator('.workspace-page:visible').count()!==1)throw Error('Multiple visible pages');}
 await page.locator('#workspace-home').click();await page.locator('#start').click();await page.waitForFunction(()=>['ready','error'].includes(document.querySelector('#status')?.dataset.phase),{},{timeout:30000});if(await page.locator('#status').getAttribute('data-phase')!=='ready')throw Error('Guest not ready');await page.locator('#stop').waitFor({state:'visible'});await page.waitForFunction(()=>!document.querySelector('#stop')?.disabled);await page.locator('#observer').click();await page.locator('#observe-refresh').click();await page.locator('[data-pid="1"]').waitFor();await page.screenshot({path:'artifacts/ui3-'+name+'-observer.png'});await page.locator('#workspace-home').click();await page.locator('#stop').click();await page.waitForFunction(()=>document.querySelector('#status')?.dataset.phase==='idle',{},{timeout:30000});
 await page.locator('#settings-toggle').click();await page.locator('#theme').click();await page.locator('#settings-min').click();await page.locator('#demos').click();await page.screenshot({path:'artifacts/ui3-'+name+'-light.png'});if(errors.length)throw Error(errors.join('; '));console.log(name,'PASS 10 routes, real boot, PID 1, shutdown, light theme');
 }catch(e){failures++;console.log(name,phase==='launch'?'BLOCKED launch':'FAIL',String(e).slice(0,500))}
 finally{await browser?.close()}
}
process.exitCode=failures?1:0;
