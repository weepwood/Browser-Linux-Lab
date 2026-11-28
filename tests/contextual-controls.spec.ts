import {test,expect} from '@playwright/test';
test('contextual controls without dock, panel navigation and narrow layout',async({page})=>{
 await page.goto('/');await page.emulateMedia({reducedMotion:'reduce'});
 await expect(page.locator('.desktop-dock')).toHaveCount(0);await expect(page.locator('header #settings-toggle')).toBeVisible();await expect(page.locator('footer #runtime-toggle')).toBeVisible();await expect(page.locator('.panel-bar #history-toggle')).toBeVisible();
 await page.locator('#runtime-toggle').click();await expect(page.locator('#info')).toBeVisible();await page.locator('#close-info').click();await expect(page.locator('#runtime-toggle')).toBeFocused();
 await page.locator('#history-toggle').click();await expect(page.locator('#history-window')).toBeVisible();await page.locator('#demos').click();await expect(page.locator('#history-window')).toBeHidden();
 await page.locator('#palette').click();await page.locator('#command-search').fill('Run history');await page.keyboard.press('Enter');await expect(page.locator('#history-window')).toBeVisible();await expect(page.locator('main')).toBeVisible();await page.locator('#history-min').click();
 await page.locator('#hide').click();await expect(page.locator('#history-toggle')).toBeHidden();await page.locator('#palette').click();await page.locator('#command-search').fill('Run history');await page.keyboard.press('Enter');await expect(page.locator('#history-toggle')).toBeVisible();await expect(page.locator('#history-window')).toBeVisible();await page.locator('#history-min').click();
 await page.locator('#settings-toggle').click();await page.locator('#settings-tab-cache').click();await expect(page.locator('#cache-clear')).toBeVisible();await page.locator('#settings-min').click();
 await page.screenshot({path:'artifacts/no-dock-desktop.png'});
 await page.setViewportSize({width:390,height:844});await expect(page.locator('#settings-toggle')).toBeVisible();await expect(page.locator('#runtime-toggle')).toBeVisible();await expect(page.locator('#history-toggle')).toBeVisible();expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 for(const id of ['settings-toggle','runtime-toggle','history-toggle']){const r=await page.locator('#'+id).boundingBox();expect(r).not.toBeNull();expect(r!.x+r!.width).toBeLessThanOrEqual(390)}
 await page.screenshot({path:'artifacts/no-dock-mobile.png'});await page.locator('#settings-toggle').click();await expect(page.locator('#settings-window')).toBeVisible();await page.locator('#settings-min').click();
});
