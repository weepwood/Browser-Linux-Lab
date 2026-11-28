import {test,expect,type Page} from '@playwright/test';
import {readFile} from 'node:fs/promises';
async function boot(page:Page){await page.goto('/');await page.getByRole('button',{name:'Start Linux'}).click();await expect(page.locator('#status')).toHaveText('Ready',{timeout:60000});await expect(page.locator('#reopen')).toBeEnabled()}
async function halt(page:Page){await page.getByRole('button',{name:'Shut down'}).click();await expect(page.locator('#status')).toHaveText('Idle',{timeout:40000})}
async function create(page:Page,kind:'New file'|'New folder',name:string){await page.getByRole('button',{name:kind,exact:true}).click();await page.locator('#name').fill(name);await page.getByRole('button',{name:'Create',exact:true}).click();await expect(page.locator('#new-dialog')).toBeHidden()}
async function run(page:Page,expected:string){await page.getByRole('button',{name:'Run'}).click();await expect(page.locator('#output')).toContainText('[exit 0]',{timeout:30000});await expect(page.locator('#output')).toContainText(expected)}
test('recursive files, two models, split, concurrent terminals, import/export and rename',async({page})=>{
 const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));await boot(page);
 await create(page,'New folder','examples');await create(page,'New folder','examples/net');await create(page,'New file','examples/net/socket.sh');
 await expect(page.locator('#active-file')).toHaveText('examples/net/socket.sh');
 await create(page,'New file','root.sh');await expect(page.getByRole('tab',{name:'examples/net/socket.sh'})).toBeVisible();
 await page.getByRole('button',{name:'Split editor'}).click();await expect(page.locator('#editor2')).toBeVisible();await page.locator('#editor2 .monaco-editor').click();await page.getByRole('tab',{name:'examples/net/socket.sh'}).click();await expect(page.locator('#editor2 .monaco-editor')).toHaveAttribute('data-uri',/socket.sh/);await expect(page.locator('#editor .monaco-editor')).toHaveAttribute('data-uri',/root.sh/);
 await page.getByRole('textbox',{name:'Search files'}).fill('socket');await expect(page.getByTitle('examples/net/socket.sh')).toHaveCount(2);await page.getByRole('textbox',{name:'Search files'}).fill('');
 await page.locator('#rename').click();await page.locator('#name').fill('examples/net/renamed.sh');await page.getByRole('button',{name:'Create',exact:true}).click();await expect(page.locator('#active-file')).toHaveText('examples/net/renamed.sh');await expect(page.locator('#new-dialog')).toBeHidden();await expect(page.locator('#import')).toBeEnabled();
 await page.locator('#file-input').setInputFiles({name:'import.sh',mimeType:'text/plain',buffer:Buffer.from('echo IMPORT_OK\n')});await expect(page.locator('#files').getByTitle('import.sh')).toBeVisible();await page.locator('#files').getByTitle('import.sh').click();await run(page,'IMPORT_OK');
 const dl=page.waitForEvent('download');await page.locator('#export').click();expect(await readFile((await (await dl).path())!,'utf8')).toBe('echo IMPORT_OK\n');
 await page.locator('#term-tab').click();await page.locator('#reopen').click();await expect(page.locator('#terminal-tabs button')).toHaveCount(2);await page.locator('#terminal-tabs button').last().click();await page.locator('.terminal-instance:visible .xterm-helper-textarea').focus();await page.keyboard.type('echo SECOND_SHELL');await page.keyboard.press('Enter');await expect(page.locator('.terminal-instance:visible .xterm-rows')).toContainText('SECOND_SHELL');
 await page.locator('#terminal-tabs button').first().click();await expect(page.locator('.terminal-instance:visible .xterm-rows')).not.toContainText('SECOND_SHELL');
 await page.getByRole('button',{name:'Command palette'}).click();await page.getByRole('textbox',{name:'Search commands'}).fill('toggle theme');await page.locator('#commands button').click();
 await page.waitForTimeout(200);await page.screenshot({path:'artifacts/round2-ide.png'});await page.getByRole('button',{name:'System information'}).click();await expect(page.locator('#info')).toBeVisible();await page.waitForTimeout(250);await page.locator('#maximize-info').click();await page.waitForTimeout(250);await page.screenshot({path:'artifacts/round2-window.png'});await page.locator('#close-info').click();await expect(page.locator('#info')).toBeHidden();await halt(page);expect(errors).toEqual([]);
});
test('seven guest labs, compiler diagnostics and offline backup restore to new disk',async({page})=>{
 test.setTimeout(180000);await boot(page);
 await page.getByRole('button',{name:'Install C toolchain'}).click();await expect(page.locator('#output')).toContainText('tcc version',{timeout:90000});
 const labs=[['Process · fork / wait','child exit=42'],['Threads · mutex','count=2000'],['Scheduling · yield','yield=ok'],['Socket · local stream','received=abc'],['epoll · readiness','ready=1'],['Virtual memory · mmap','parent=7'],['Filesystem · atomic rename','filesystem-ok']];
 for(const [title,expected] of labs){await page.locator('#demos').click();await page.locator('#labs').click();await page.locator('#lab-list button').filter({hasText:title}).click();await expect(page.locator('#lab-dialog')).toBeHidden();await run(page,expected);console.log('verified lab:',title,expected)}
 await page.screenshot({path:'artifacts/round2-lab.png'});
 await create(page,'New file','bad.c');await page.locator('#editor .monaco-editor').click();await page.keyboard.press('ControlOrMeta+a');await page.keyboard.insertText('int main(void){ broken_token; }');await page.getByRole('button',{name:'Run'}).click();await expect(page.locator('#problems button').first()).toBeVisible({timeout:20000});await expect(page.locator('#output')).toContainText('[exit 1]');await page.locator('#problems button').first().click();
 await halt(page);console.log('labs and diagnostics complete; exporting disk');
 await page.getByRole('button',{name:'Disk backups'}).click();const dl=page.waitForEvent('download',{timeout:15000});await page.locator('#disk-export').click();await expect(page.locator('#backup-status')).toContainText('Backup exported',{timeout:12000});const file=(await (await dl).path())!;const bytes=await readFile(file);console.log('backup bytes:',bytes.length);expect(bytes.subarray(0,11).toString()).toBe('BLLBACKUP1\n');
 const damaged=Buffer.from(bytes);damaged[damaged.length-1]^=1;await page.locator('#disk-input').setInputFiles({name:'bad.bllbackup',mimeType:'application/octet-stream',buffer:damaged});await expect(page.locator('#backup-status')).toContainText('checksum mismatch');await expect(page.locator('#profile option')).toHaveCount(1);
 await expect(page.locator('#disk-restore')).toBeEnabled();await page.locator('#disk-input').setInputFiles({name:'valid.bllbackup',mimeType:'application/octet-stream',buffer:bytes});await expect(page.locator('#backup-status')).toContainText('Verified restore created',{timeout:30000});await expect(page.locator('#profile option')).toHaveCount(2);
 await expect(page.locator('#profile')).toBeEnabled();await page.locator('#profile').selectOption({index:1});await page.screenshot({path:'artifacts/round2-backup.png'});await page.locator('#close-backup').click();
 await page.getByRole('button',{name:'Start Linux'}).click();await expect(page.locator('#status')).toHaveText('Ready',{timeout:60000});await page.locator('#files').getByTitle('lab-mmap.c').click();await run(page,'parent=7');await create(page,'New file','restored-only.sh');await halt(page);
 await page.getByRole('button',{name:'Disk backups'}).click();await page.locator('#profile').selectOption({index:0});await page.locator('#close-backup').click();await page.getByRole('button',{name:'Start Linux'}).click();await expect(page.locator('#status')).toHaveText('Ready',{timeout:60000});await expect(page.locator('#files').getByTitle('restored-only.sh')).toHaveCount(0);await page.locator('#files').getByTitle('lab-fs.sh').click();await run(page,'filesystem-ok');await halt(page);
});
test('confirmed incremental disk write survives abrupt tab close',async({page,context})=>{
 await boot(page);await create(page,'New file','durable.sh');await run(page,'Hello from Linux!');
 const snapshot=async(p:Page)=>p.evaluate(async()=>{
  const db=await new Promise<IDBDatabase>((resolve,reject)=>{const r=indexedDB.open('kwdisk:browser-linux-lab-v1');r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)});
  try{const tx=db.transaction('blocks','readonly');const store=tx.objectStore('blocks');const get=<T>(r:IDBRequest<T>)=>new Promise<T>((resolve,reject)=>{r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)});const [keys,values]=await Promise.all([get(store.getAllKeys()),get(store.getAll())]);return Object.fromEntries(await Promise.all(keys.map(async(k,i)=>[String(k),Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',values[i]))).map(v=>v.toString(16).padStart(2,'0')).join('')])))}finally{db.close()}
 });
 const before=await snapshot(page);
 await page.locator('#editor .monaco-editor').click();await page.keyboard.press('ControlOrMeta+a');await page.keyboard.insertText('echo DURABLE_SYNCED\n');await page.getByRole('button',{name:/Save/}).click();await expect(page.locator('#toast')).toContainText('Saved and synced');
 const after=await snapshot(page);const keys=new Set([...Object.keys(before),...Object.keys(after)]);const changed=[...keys].filter(k=>before[k]!==after[k]);console.log('incremental block content:',{before:Object.keys(before).length,after:Object.keys(after).length,changed:changed.length});expect(changed.length).toBeGreaterThan(0);expect(changed.length).toBeLessThan(keys.size);
 await page.close({runBeforeUnload:false});const next=await context.newPage();await boot(next);await next.locator('#files').getByTitle('durable.sh').click();await run(next,'DURABLE_SYNCED');await halt(next);
});
test('storage quota exhaustion refuses volatile boot',async({page,context})=>{
 await page.goto('/');const cdp=await context.newCDPSession(page);
 await cdp.send('Storage.overrideQuotaForOrigin',{origin:'http://127.0.0.1:4176',quotaSize:1024});
 await page.getByRole('button',{name:'Start Linux'}).click();await expect(page.locator('#status')).toHaveText('Error',{timeout:60000});await expect(page.locator('#detail')).toContainText(/Persistent storage unavailable|QuotaExceeded|quota/i);await expect(page.getByRole('button',{name:'New file',exact:true})).toBeDisabled();
 await page.screenshot({path:'artifacts/round2-quota.png'});
});
