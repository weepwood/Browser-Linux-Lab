// Explicit foreground gate. Default is one hour of actual guest work; short mode is only harness validation.
// Independent browser context; never use an existing browser profile.
import {chromium} from '@playwright/test';
import {performance} from 'node:perf_hooks';
const seconds=Number(process.argv[2]??3600);
if(!Number.isInteger(seconds)||seconds<1||seconds>86400)throw Error('Usage: node scripts/soak-release.mjs [seconds: default 3600]');
const browser=await chromium.launch({channel:'msedge',headless:true});
try{
 const context=await browser.newContext({locale:'en-US'}),page=await context.newPage(),errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.goto('http://127.0.0.1:4176/');
 const ready=()=>page.waitForFunction(()=>document.querySelector('#status')?.dataset.phase==='ready'&&!document.querySelector('#stop')?.disabled,{},{timeout:60000});
 const idle=()=>page.waitForFunction(()=>document.querySelector('#status')?.dataset.phase==='idle',{},{timeout:40000});
 await page.locator('#start').click();await ready();await page.locator('#new').click();await page.locator('#name').fill('release-soak.sh');await page.locator('#new-dialog').getByRole('button',{name:'Create',exact:true}).click();await page.locator('#editor .monaco-editor').click();
 const cycle=Math.min(15,seconds);await page.keyboard.press('ControlOrMeta+a');await page.keyboard.insertText('sleep '+cycle+'; echo RELEASE_SOAK_OK\n');await page.locator('#save').click();await ready();
 const start=performance.now();let cycles=0;
 while(performance.now()-start<seconds*1000){
  await page.locator('#run').click();await page.waitForFunction(()=>document.querySelector('#output')?.textContent.includes('RELEASE_SOAK_OK')&&document.querySelector('#output')?.textContent.endsWith('[exit 0]')&&!document.querySelector('#stop')?.disabled,{},{timeout:cycle*1000+30000});cycles++;
  if(errors.length)throw Error(errors.join('; '));if(cycles%4===0)console.log('cycles',cycles,'elapsed ms',Math.round(performance.now()-start));
 }
 const elapsed=Math.round(performance.now()-start);await page.locator('#stop').click();await idle();await page.reload();await page.locator('#start').click();await ready();await page.locator('#files').getByTitle('release-soak.sh',{exact:true}).click();await page.waitForFunction(()=>document.querySelector('#editor .view-lines')?.textContent.includes('RELEASE_SOAK_OK'));await page.locator('#stop').click();await idle();if(errors.length)throw Error(errors.join('; '));console.log(seconds>=3600?'HOUR GATE PASS':'SHORT HARNESS ONLY',{cycles,elapsed,restart:true});
}finally{await browser.close()}
