// Browser-emulated touch, not physical device or human accessibility certification.
import {chromium} from '@playwright/test';
import {mkdir} from 'node:fs/promises';
const out='artifacts/release-blockers/touch';await mkdir(out,{recursive:true});
const browser=await chromium.launch({channel:'msedge',headless:true});
try{
 const context=await browser.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true,reducedMotion:'reduce',locale:'zh-CN'});
 const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));await page.goto('http://127.0.0.1:4176/');
 await page.locator('#demos').tap();
 for(const [button,route] of [['demo-network','network'],['demo-math','math'],['demo-storage','storage'],['demo-projects','projects'],['demo-parameter','parameters'],['web-preview','preview'],['labs','sources']]){
  await page.locator('#demos').tap();await page.locator('#'+button).tap();await page.waitForURL('**/#'+route);if(await page.locator('.workspace-page:visible').count()!==1)throw Error('Wrong workspace visibility');await page.screenshot({path:out+'/'+route+'.png'});
 }
 await page.locator('#course').tap();await page.locator('#course-search').fill('Futex');await page.locator('.course-item:visible').first().tap();await page.screenshot({path:out+'/course.png'});
 await page.locator('#observer').tap();await page.screenshot({path:out+'/system.png'});await page.locator('#workspace-home').tap();await page.locator('#explorer').tap();await page.locator('#search').waitFor({state:'visible'});await page.keyboard.press('Escape');await page.locator('#sidebar').waitFor({state:'hidden'});
 await page.locator('#palette').tap();await page.locator('#command-search').fill('Mathematics');await page.keyboard.press('Enter');await page.waitForURL('**/#math');if(errors.length)throw Error(errors.join('; '));
 console.log('PASS mobile emulated touch: 10 workspace routes including library, course search, drawer, keyboard palette');
}finally{await browser.close()}
