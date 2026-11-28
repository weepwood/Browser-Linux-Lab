// Optional release evidence: import a test-only repaired image in a fresh browser context.
import {chromium} from '@playwright/test';
import {resolve} from 'node:path';
const file=process.argv[2];const verifyGcc=process.argv.includes('--gcc');if(!file)throw Error('Pass a repaired test backup');
const browser=await chromium.launch({channel:'msedge',headless:true});
try{const ctx=await browser.newContext({locale:'en-US'});const page=await ctx.newPage();await page.goto('http://127.0.0.1:4176/');
 await page.locator('#backup').click();await page.locator('#disk-input').setInputFiles(resolve(file));await page.waitForFunction(()=>document.getElementById('backup-status')?.textContent?.includes('Verified restore created'),{},{timeout:30000});
 await page.locator('#profile').selectOption({index:1});await page.locator('#close-backup').click();await page.locator('#start').click();await page.waitForFunction(()=>document.getElementById('status')?.dataset.phase==='ready'&&!document.getElementById('stop')?.disabled,{},{timeout:60000});
 await page.locator('#files').getByTitle('quota.sh').click();await page.waitForFunction(()=>document.getElementById('active-file')?.textContent==='quota.sh'&&!document.getElementById('run')?.disabled);await page.locator('#run').click();await page.waitForFunction(()=>document.getElementById('output')?.textContent?.includes('[exit 0]'),{},{timeout:30000});
 const out=await page.locator('#output').innerText();console.log(out);if(!out.includes('QUOTA_BASELINE'))throw Error('Previously confirmed file missing');
 if(verifyGcc){await page.locator('#new').click();await page.locator('#name').fill('repaired-gcc.c');await page.locator('#new-dialog').getByRole('button',{name:/^(Create|创建)$/}).click();await page.waitForFunction(()=>document.getElementById('active-file')?.textContent==='repaired-gcc.c'&&!document.getElementById('run')?.disabled);await page.locator('#run').click();await page.waitForFunction(()=>document.getElementById('output')?.textContent?.includes('Hello from Linux!')&&document.getElementById('output')?.textContent?.includes('[exit 0]'),{},{timeout:30000});const proof=await page.locator('#output').innerText();if(!proof.includes('Hello from Linux!'))throw Error('Restored GCC failed');console.log('repaired GCC proof',proof)}
 await page.locator('#stop').click();await page.waitForFunction(()=>document.getElementById('status')?.dataset.phase==='idle',{},{timeout:40000});
 console.log('repaired independent image boots, confirmed file executes, clean shutdown');await ctx.close();
}finally{await browser.close()}
