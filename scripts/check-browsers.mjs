import {chromium,firefox,webkit} from '@playwright/test';
for(const [name,type,options] of [['chromium',chromium,{}],['firefox',firefox,{}],['webkit',webkit,{}]]){
 let browser;
 try{
  browser=await type.launch({headless:true,...options});const page=await browser.newPage();
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto('http://127.0.0.1:4176/');await page.locator('#start').waitFor({timeout:10000});
  console.log(name,JSON.stringify(await page.evaluate(()=>({secure:isSecureContext,isolated:crossOriginIsolated,jspi:typeof WebAssembly.Suspending,locks:!!navigator.locks}))));
  await page.locator('#start').click();await page.waitForFunction(()=>['ready','error'].includes(document.getElementById('status')?.dataset.phase),{},{timeout:25000});
  const phase=await page.locator('#status').innerText();console.log(name,phase,await page.locator('#detail').innerText(),JSON.stringify(errors));
  if(phase==='Ready'){await page.locator('#reopen').waitFor({state:'visible'});await page.locator('#stop').click();await page.waitForFunction(()=>document.getElementById('status')?.dataset.phase==='idle',{},{timeout:25000})}
 }catch(e){console.log(name,'BLOCKED',String(e).slice(0,400))}
 finally{await browser?.close()}
}
