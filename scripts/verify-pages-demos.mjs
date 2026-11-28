import {chromium} from '@playwright/test';
const browser=await chromium.launch({channel:'msedge',headless:true});const ctx=await browser.newContext({viewport:{width:1440,height:900}});const page=await ctx.newPage();
page.on('pageerror',e=>console.log('PAGEERROR',e.message));
const ready=()=>page.waitForFunction(()=>document.querySelector('#status')?.dataset.phase==='ready'&&!document.querySelector('#stop')?.disabled,{},{timeout:90000});
const idle=()=>page.waitForFunction(()=>document.querySelector('#status')?.dataset.phase==='idle'&&!document.querySelector('#start')?.disabled,{},{timeout:40000});
try{
 await page.goto(process.argv[2]??'http://127.0.0.1:4189/Browser-Linux-Lab/');await page.locator('#welcome-demos').waitFor({timeout:40000});await idle();
 console.log('isolation',await page.evaluate(()=>crossOriginIsolated),'language',await page.locator('html').getAttribute('lang'));
 await page.locator('#image-remember').check();await page.locator('#image-select').setInputFiles('public/images/alpine.img');await page.waitForFunction(()=>document.querySelector('#image-status')?.textContent.includes('已记住'));
 await page.reload();await page.waitForFunction(()=>document.querySelector('#image-status')?.textContent.includes('已恢复'),{},{timeout:30000});
 await page.locator('#welcome-demos').click();await page.waitForTimeout(250);await page.screenshot({path:'artifacts/demo-pages-zh.png'});await page.locator('#demo-start').click();await ready();
 await page.locator('#demos').click();await page.locator('[data-demo=pipeline] [data-demo-action=run]').click();
 await page.waitForFunction(()=>document.querySelector('#output')?.textContent.includes('PIPELINE_OK total=6')&&document.querySelector('#output')?.textContent.endsWith('[exit 0]')&&!document.querySelector('#stop')?.disabled,{},{timeout:30000});const path=await page.locator('#active-file').innerText();console.log('actual Guest demo',await page.locator('#output').innerText());
 await page.locator('#stop').click();await idle();await page.locator('#image-forget').click();await page.waitForFunction(()=>document.querySelector('#image-status')?.textContent.includes('尚未选择'));
 await page.reload();await idle();if(!(await page.locator('#image-status').innerText()).includes('尚未选择'))throw Error('Cache not cleared');await page.locator('#image-select').setInputFiles('public/images/alpine.img');await page.waitForFunction(()=>document.querySelector('#image-status')?.textContent.includes('校验通过'));await page.locator('#start').click();await ready();await page.locator('#files').getByTitle(path,{exact:true}).click();await page.waitForFunction(()=>document.querySelector('#editor .view-lines')?.textContent.includes('PIPELINE_OK'));await page.locator('#stop').click();await idle();console.log('cached image verified on reload, cleared; independent Guest file retained across restart');
}catch(e){console.log(String(e));console.log((await page.locator('body').innerText()).slice(0,1600));process.exitCode=1}finally{await browser.close()}
