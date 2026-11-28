import {test,expect} from '@playwright/test';
test('five minute bounded runtime and persistent restart',async({page})=>{
 test.setTimeout(420000);await page.goto('/');await page.locator('#start').click();await expect(page.locator('#status')).toHaveText('Ready',{timeout:60000});await page.locator('#new').click();await page.locator('#name').fill('soak6.sh');await page.getByRole('button',{name:'Create',exact:true}).click();await expect(page.locator('#new-dialog')).toBeHidden();
 await page.locator('#editor .monaco-editor').click();await page.keyboard.press('ControlOrMeta+a');await page.keyboard.insertText('sleep 15; echo SOAK6_OK\n');
 const start=Date.now();
 for(let i=0;i<20;i++){await page.locator('#run').click();await expect(page.locator('#output')).toContainText('SOAK6_OK',{timeout:25000});await expect(page.locator('#output')).toContainText('[exit 0]');await expect(page.locator('#status')).toHaveText('Ready');if(i%5===4)console.log('cycles',i+1,'elapsed',Date.now()-start)}
 expect(Date.now()-start).toBeGreaterThanOrEqual(300000);
 await page.locator('#stop').click();await expect(page.locator('#status')).toHaveText('Idle',{timeout:40000});await page.reload();await page.locator('#start').click();await expect(page.locator('#status')).toHaveText('Ready',{timeout:60000});await page.locator('#files').getByTitle('soak6.sh').click();await expect(page.locator('#active-file')).toHaveText('soak6.sh');await page.locator('#editor .monaco-editor').click();await expect(page.locator('#editor .view-lines')).toContainText('SOAK6_OK');await page.locator('#stop').click();await expect(page.locator('#status')).toHaveText('Idle',{timeout:40000});console.log('restart verified');
});
