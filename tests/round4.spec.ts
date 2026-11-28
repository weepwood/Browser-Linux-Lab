import {test,expect,type Page} from '@playwright/test';
async function boot(page:Page){await page.goto('/');await page.locator('#start').click();await expect(page.locator('#status')).toHaveText('Ready',{timeout:60000});await expect(page.locator('#reopen')).toBeEnabled()}
async function halt(page:Page){await page.locator('#stop').click();await expect(page.locator('#status')).toHaveText('Idle',{timeout:40000})}
async function create(page:Page,kind:'new'|'mkdir',name:string){await page.locator('#'+kind).click();await page.locator('#name').fill(name);await page.getByRole('button',{name:'Create',exact:true}).click();await expect(page.locator('#new-dialog')).toBeHidden()}
test('faulted committed image restores independently and preserves confirmed file',async({page,context})=>{
 test.setTimeout(100000);
 // Test-only injection into the real SDK worker source, not a production debug API.
 await page.addInitScript(()=>{
  const OriginalBlob=Blob;
  const patch=`
  let labFault=false;
  const labChannel=new BroadcastChannel('lab-round3-fault');
  labChannel.onmessage=e=>{labFault=e.data==='fail';labChannel.postMessage('ack:'+String(labFault))};
  const labPut=IDBObjectStore.prototype.put;
  IDBObjectStore.prototype.put=function(...args){if(labFault&&this.name==='blocks')throw new DOMException('Injected storage quota failure','QuotaExceededError');return labPut.apply(this,args)};
  `;
  class TestBlob extends OriginalBlob{
   constructor(parts?:BlobPart[],options?:BlobPropertyBag){
    const first=parts?.[0];super(typeof first==='string'&&first.includes('/*unkernel-worker:web*/')?[patch,...parts!]:parts,options);
   }
  }
  Object.defineProperty(globalThis,'Blob',{value:TestBlob,writable:true,configurable:true});
 });
 const inject=async(mode:string)=>page.evaluate(mode=>new Promise<void>((resolve,reject)=>{
  const ch=new BroadcastChannel('lab-round3-fault');const t=setTimeout(()=>{ch.close();reject(Error('SDK worker injection acknowledgement missing'))},5000);
  ch.onmessage=e=>{if(e.data==='ack:'+String(mode==='fail')){clearTimeout(t);ch.close();resolve()}};ch.postMessage(mode)
 }),mode);
 await boot(page);await create(page,'new','quota.sh');
 await page.locator('#editor .monaco-editor').click();await page.keyboard.press('ControlOrMeta+a');await page.keyboard.insertText('echo QUOTA_BASELINE\n');
 await page.locator('#save').click();await expect(page.locator('#toast')).toContainText('Saved and synced');
 await inject('fail');console.log('SDK worker write fault enabled');
 await page.locator('#editor .monaco-editor').click();await page.keyboard.press('ControlOrMeta+a');await page.keyboard.insertText('echo QUOTA_UNCONFIRMED\n');
 await page.locator('#save').click();await expect(page.locator('#fault-banner')).toBeVisible({timeout:40000});
 await expect(page.locator('#active-file')).toContainText('•');await expect(page.locator('#save')).toBeDisabled();await expect(page.locator('#new')).toBeDisabled();console.log('write fault latched',await page.locator('#detail').innerText());
 await page.screenshot({path:'artifacts/round3-quota-runtime.png'});
 const dl=page.waitForEvent('download');await page.locator('#export-edits').click();const file=await dl;const path=await file.path();const {readFile}=await import('node:fs/promises');expect(await readFile(path!,'utf8')).toBe('echo QUOTA_UNCONFIRMED\n');
 // Capture before allowing any retry: failed transaction is still excluded.
 await page.locator('#open-recovery').click();await expect(page.locator('#retry-sync')).toBeVisible();const imageDownload=page.waitForEvent('download');await page.locator('#recovery-export').click();const imagePath=await (await imageDownload).path();const bytes=await readFile(imagePath!);
 expect(bytes.subarray(0,11).toString()).toBe('BLLBACKUP1\n');console.log('committed recovery bytes',bytes.length);if(process.env.BLL_EXPORT_TEST_RECOVERY==='1'){const fs=await import('node:fs/promises');await fs.mkdir('artifacts/round5-research',{recursive:true});await fs.writeFile('artifacts/round5-research/faulted-test.bllbackup',bytes)}
 await page.locator('#fault-inspect').click();await expect(page.locator('#log')).toContainText('guestLog');console.log('fault diagnostics:',(await page.locator('#log').innerText()).slice(-5000));await page.screenshot({path:'artifacts/round4-recovery.png'});
 // Only this test-owned faulted tab is closed, deliberately without claiming clean halt.
 await page.close({runBeforeUnload:false});
 const next=await context.newPage();await next.goto('/');await next.locator('#start').click();await expect(next.locator('#status')).toHaveText('Error');await expect(next.locator('#detail')).toContainText('quarantined');
 const originalDigest=await next.evaluate(async()=>{
  const db=await new Promise<IDBDatabase>((res,rej)=>{const r=indexedDB.open('kwdisk:browser-linux-lab-v1');r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)});
  try{const tx=db.transaction('blocks','readonly'),s=tx.objectStore('blocks');const [keys,values]=await Promise.all([new Promise<IDBValidKey[]>(r=>{const a=s.getAllKeys();a.onsuccess=()=>r(a.result)}),new Promise<Uint8Array[]>(r=>{const a=s.getAll();a.onsuccess=()=>r(a.result)})]);return JSON.stringify(await Promise.all(keys.map(async(k,i)=>[k,Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',values[i].slice().buffer))).map(b=>b.toString(16).padStart(2,'0')).join('')])))}finally{db.close()}
 });
 await next.locator('#backup').click();await next.locator('#disk-input').setInputFiles({name:'recovery.bllbackup',mimeType:'application/octet-stream',buffer:bytes});
 await expect(next.locator('#backup-status')).toContainText('Verified restore created',{timeout:30000});
 await next.locator('#profile').selectOption({index:1});await next.locator('#close-backup').click();
 await next.locator('#start').click();await expect(next.locator('#status')).toHaveText('Ready',{timeout:60000});
 await next.locator('#files').getByTitle('quota.sh').click();await next.locator('#run').click();await expect(next.locator('#output')).toContainText('QUOTA_BASELINE');await expect(next.locator('#output')).toContainText('[exit 0]');
 await create(next,'new','clone-only.sh');await halt(next);
 const after=await next.evaluate(async()=>{
  const db=await new Promise<IDBDatabase>((res,rej)=>{const r=indexedDB.open('kwdisk:browser-linux-lab-v1');r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)});
  try{const tx=db.transaction('blocks','readonly'),s=tx.objectStore('blocks');const [keys,values]=await Promise.all([new Promise<IDBValidKey[]>(r=>{const a=s.getAllKeys();a.onsuccess=()=>r(a.result)}),new Promise<Uint8Array[]>(r=>{const a=s.getAll();a.onsuccess=()=>r(a.result)})]);return JSON.stringify(await Promise.all(keys.map(async(k,i)=>[k,Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',values[i].slice().buffer))).map(b=>b.toString(16).padStart(2,'0')).join('')])))}finally{db.close()}
 });
 expect(after).toBe(originalDigest);console.log('confirmed file recovered; source block hashes unchanged');
});
test('deep guest networking and system experiments',async({page})=>{
 test.setTimeout(180000);await boot(page);await page.locator('#compiler').click();await expect(page.locator('#output')).toContainText('tcc version',{timeout:90000});
 const items=[['TUN · IPv4 packet round trip','tun-roundtrip=ok'],['TAP · Ethernet frame round trip','tap-roundtrip=ok'],['veth · network namespace routing','veth-route=ok'],['TCP · flow control','tcp-pressure=ok'],['Memory · page fault counters','pagefaults='],['Futex · shared wait and wake','shared=42'],['eBPF · io_uring capability probe','syscall-probe=complete']];
 const failures:string[]=[];
 for(const [title,expected] of items){await page.locator('#demos').click();await page.locator('#labs').click();await page.locator('#lab-list button').filter({hasText:title}).click();await expect(page.locator('#lab-dialog')).toBeHidden();await page.locator('#run').click();await expect(page.locator('#output')).toContainText(/\[exit /,{timeout:35000});const out=await page.locator('#output').innerText();console.log(title+': '+out);if(!out.includes(expected)||!out.includes('[exit 0]'))failures.push(title+' '+out);}
 await page.screenshot({path:'artifacts/round4-syscalls.png'});await halt(page);expect(failures).toEqual([]);
});
test('registered desktop windows, spring reversal, resize, snap preview, contextual controls and editor lazy loading',async({page})=>{
 const resources:string[]=[];page.on('request',r=>resources.push(r.url()));await page.goto('/');
 await expect(page.locator('#start')).toBeVisible();expect(resources.some(r=>r.includes('editor-module-'))).toBe(false);
 await page.locator('#history-toggle').click();await expect(page.locator('#history-window')).toBeVisible();
 await page.waitForTimeout(750);
 const w=page.locator('#history-window'),r=await w.boundingBox();expect(r).not.toBeNull();
 const h=w.locator('.window-resize'),hr=await h.boundingBox();expect(hr).not.toBeNull();
 await page.mouse.move(hr!.x+8,hr!.y+8);await page.mouse.down();await page.mouse.move(hr!.x+90,hr!.y+65,{steps:8});await page.mouse.up();
 expect((await w.boundingBox())!.width).toBeGreaterThan(r!.width+30);
 const title=w.locator('.dialog-head'),tr=await title.boundingBox();await page.mouse.move(tr!.x+60,tr!.y+15);await page.mouse.down();await page.mouse.move(15,150,{steps:8});await expect(page.locator('.window-snap-preview')).toBeVisible();await page.screenshot({path:'artifacts/round4-snap.png'});await page.mouse.up();await expect(page.locator('.window-snap-preview')).toBeHidden();
 await page.waitForTimeout(750);expect((await w.boundingBox())!.x).toBeCloseTo(54,0);
 await page.locator('#runtime-toggle').click();await expect(page.locator('#info')).toBeVisible();await page.waitForTimeout(750);
 expect(Number(await page.locator('#info').evaluate(e=>getComputedStyle(e).zIndex))).toBeGreaterThan(Number(await w.evaluate(e=>getComputedStyle(e).zIndex)));
 await page.locator('#runtime-toggle').click();await page.waitForTimeout(70);await page.locator('#runtime-toggle').click();await expect(page.locator('#info')).toBeVisible();await page.waitForTimeout(750);
 await page.screenshot({path:'artifacts/round4-desktop.png'});
 await page.emulateMedia({reducedMotion:'reduce'});await page.locator('#runtime-toggle').click();await expect(page.locator('#info')).toBeHidden();await page.locator('#history-toggle').click();await expect(w).toBeHidden();
 await page.locator('#start').click();await expect(page.locator('#status')).toHaveText('Ready',{timeout:60000});expect(resources.some(r=>r.includes('editor-module-'))).toBe(false);
 await create(page,'new','lazy.sh');await expect(page.locator('.monaco-editor').first()).toBeVisible();expect(resources.some(r=>r.includes('editor-module-'))).toBe(true);
 await halt(page);
});
test('bounded 120-second persistent runtime soak',async({page})=>{
 test.setTimeout(200000);await boot(page);await create(page,'new','soak4.sh');
 await page.locator('#editor .monaco-editor').click();await page.keyboard.press('ControlOrMeta+a');await page.keyboard.insertText('sleep 10; echo SOAK4_OK\n');
 const start=Date.now();
 for(let i=0;i<12;i++){await page.locator('#run').click();await expect(page.locator('#output')).toContainText('SOAK4_OK',{timeout:20000});await expect(page.locator('#output')).toContainText('[exit 0]');await expect(page.locator('#status')).toHaveText('Ready');}
 console.log('soak elapsed ms',Date.now()-start);expect(Date.now()-start).toBeGreaterThanOrEqual(120000);
 await halt(page);await page.reload();await page.locator('#start').click();await expect(page.locator('#status')).toHaveText('Ready',{timeout:60000});await page.locator('#files').getByTitle('soak4.sh').click();await expect(page.locator('#active-file')).toHaveText('soak4.sh');await halt(page);
});
