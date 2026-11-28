// Local frozen-build visual smoke test, not a full accessibility audit.
import {chromium} from '@playwright/test';
import {mkdir} from 'node:fs/promises';
const base=process.argv[2]??'http://127.0.0.1:4176/';
const out='artifacts/ui-final-layouts';await mkdir(out,{recursive:true});
const browser=await chromium.launch({channel:'msedge',headless:true});
try{
 const page=await browser.newPage({locale:'zh-CN',reducedMotion:'reduce'}),errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 for(const viewport of [{width:1440,height:900},{width:390,height:844}]){
  await page.setViewportSize(viewport);
  for(const slug of ['','experiments','system','network','courses','storage','math','parameters','projects','sources','preview']){
   await page.goto(base+(slug?'#'+slug:''));await page.locator('#start').waitFor();
   const result=await page.evaluate(()=>{
    const panel=document.querySelector('.workspace-page:not([hidden])');
    const visible=e=>!!e.getClientRects().length&&!e.closest('[hidden],[inert]');
    const controls=[...document.querySelectorAll('button,input,select,textarea,iframe')].filter(e=>visible(e)&&e.type!=='hidden');
    return {width:innerWidth,documentWidth:document.documentElement.scrollWidth,panelWidth:panel?.clientWidth??null,panelScroll:panel?.scrollWidth??null,missing:controls.filter(e=>!e.textContent?.trim()&&!e.getAttribute('aria-label')&&!e.getAttribute('aria-labelledby')&&!e.getAttribute('title')&&!(e.labels?.length)).map(e=>e.id||e.tagName)};
   });
   console.log(viewport.width,slug||'ide',JSON.stringify(result));
   if(result.documentWidth>result.width||result.panelScroll>result.panelWidth||result.missing.length)throw Error('Layout smoke gate failed '+slug);
   await page.screenshot({path:out+'/'+viewport.width+'-'+(slug||'ide')+'.png'});
  }
 }
 if(errors.length)throw Error(errors.join('; '));
 console.log('PASS 22 layout checks; limited accessible-name heuristic, no runtime errors');
}finally{await browser.close()}
