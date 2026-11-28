import {test,expect} from '@playwright/test';
test('terminal surface matches theme and only one navigation item is current',async({page})=>{
 await page.goto('/');await page.emulateMedia({reducedMotion:'reduce'});
 const current=page.locator('.rail button[aria-current]'),files=page.locator('#explorer'),terminal=page.locator('#terminal-toggle');
 await expect(current).toHaveCount(1);await expect(files).toHaveAttribute('aria-current','true');await expect(files).toHaveAttribute('aria-expanded','true');await expect(terminal).toHaveAttribute('aria-expanded','true');
 await terminal.click();await expect(current).toHaveCount(1);await expect(terminal).toHaveAttribute('aria-current','true');await expect(page.locator('#sidebar')).toBeVisible();await expect(page.locator('#panel')).toBeVisible();
 await files.click();await expect(files).toHaveAttribute('aria-current','true');await expect(page.locator('#panel')).toBeVisible();await files.click();await expect(page.locator('#sidebar')).toBeHidden();await expect(terminal).toHaveAttribute('aria-current','true');await files.click();
 await page.locator('#demos').click();await expect(current).toHaveCount(1);await expect(page.locator('#demos')).toHaveAttribute('aria-current','page');await terminal.click();await expect(terminal).toHaveAttribute('aria-current','true');
 await page.locator('#start').click();await expect(page.locator('#status')).toHaveAttribute('data-phase','ready',{timeout:60000});await expect(page.locator('.xterm-viewport')).toBeVisible();
 for(const theme of ['dark','light']){
  await page.locator('#settings-toggle').click();if(await page.locator('html').getAttribute('data-theme')!==theme)await page.locator('#theme').click();await page.locator('#settings-min').click();
  for(const height of [832,847,899]){
   await page.setViewportSize({width:1767,height});await expect.poll(()=>page.locator('.xterm-viewport').evaluate(e=>getComputedStyle(e).backgroundColor)).toBe(await page.locator('#panel').evaluate(e=>getComputedStyle(e).backgroundColor));
  }
  await page.screenshot({path:'artifacts/terminal-fixed-'+theme+'.png'});
 }
 await files.click();await expect(current).toHaveCount(1);await expect(files).toHaveAttribute('aria-current','true');await page.locator('#terminal .xterm-screen').click();await expect(terminal).toHaveAttribute('aria-current','true');
 await page.locator('#stop').click();await expect(page.locator('#status')).toHaveAttribute('data-phase','idle',{timeout:40000});
});
