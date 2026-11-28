// Optional release evidence: import a test-only repaired image in a fresh browser context.
import {chromium} from '@playwright/test';
import {resolve} from 'node:path';
const file=process.argv[2];if(!file)throw Error('Pass a repaired test backup');
const browser=await chromium.launch({channel:'msedge',headless:true});
try{const ctx=await browser.newContext();const page=await ctx.newPage();await page.goto('http://127.0.0.1:4176/');
 await page.locator('#backup').click();await page.locator('#disk-input').setInputFiles(resolve(file));await page.waitForFunction(()=>document.getElementById('backup-status')?.textContent?.includes('Verified restore created'),{},{timeout:30000});
 await page.locator('#profile').selectOption({index:1});await page.locator('#close-backup').click();await page.locator('#start').click();await page.waitForFunction(()=>document.getElementById('status')?.dataset.phase==='ready',{},{timeout:60000});
 await page.locator('#files').getByTitle('quota.sh').click();await page.locator('#run').click();await page.waitForFunction(()=>document.getElementById('output')?.textContent?.includes('[exit 0]'),{},{timeout:30000});
 const out=await page.locator('#output').innerText();console.log(out);if(!out.includes('QUOTA_BASELINE'))throw Error('Previously confirmed file missing');
 await page.locator('#stop').click();await page.waitForFunction(()=>document.getElementById('status')?.dataset.phase==='idle',{},{timeout:40000});
 console.log('repaired independent image boots, confirmed file executes, clean shutdown');await ctx.close();
}finally{await browser.close()}
