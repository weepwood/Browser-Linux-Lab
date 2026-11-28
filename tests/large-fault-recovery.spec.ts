import {test,expect,type Page} from '@playwright/test';
test.use({hasTouch:true});
async function boot(page:Page){await page.goto('/');await page.locator('#start').click();await expect(page.locator('#status')).toHaveText('Ready',{timeout:60000});await expect(page.locator('#reopen')).toBeEnabled()}
async function halt(page:Page){await page.locator('#stop').click();await expect(page.locator('#status')).toHaveText('Idle',{timeout:40000})}
async function create(page:Page,kind:'new'|'mkdir',name:string){await page.locator('#'+kind).click();await page.locator('#name').fill(name);await page.getByRole('button',{name:'Create',exact:true}).click();await expect(page.locator('#new-dialog')).toBeHidden()}
test('large faulted GCC checkpoint streams committed blocks and restores independently',async({page,context},testInfo)=>{
 const archive=testInfo.outputPath('fault-large.bllstream');
 test.setTimeout(240000);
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
 await boot(page);page.once('dialog',d=>d.accept());await page.locator('#gcc').click();await expect(page.locator('#output')).toContainText('aarch64-alpine-linux-musl',{timeout:180000});await expect(page.locator('#stop')).toBeEnabled();
 await page.evaluate(()=>Object.defineProperty(window,'showSaveFilePicker',{configurable:true,value:async()=>{const root=await navigator.storage.getDirectory();return root.getFileHandle('fault.bllstream',{create:true})}}));
 await create(page,'new','quota.sh');
 await page.locator('#editor .monaco-editor').click();await page.keyboard.press('ControlOrMeta+a');await page.keyboard.insertText('echo QUOTA_BASELINE\n');
 await page.locator('#save').click();await expect(page.locator('#toast')).toContainText('Saved and synced');
 await inject('fail');console.log('SDK worker write fault enabled');
 await page.locator('#editor .monaco-editor').click();await page.keyboard.press('ControlOrMeta+a');await page.keyboard.insertText('echo QUOTA_UNCONFIRMED\n');
 await page.locator('#save').click();await expect(page.locator('#fault-banner')).toBeVisible({timeout:40000});
 await expect(page.locator('#active-file')).toContainText('•');await expect(page.locator('#save')).toBeDisabled();await expect(page.locator('#new')).toBeDisabled();console.log('write fault latched',await page.locator('#detail').innerText());
 await page.screenshot({path:'artifacts/round3-quota-runtime.png'});
 const dl=page.waitForEvent('download');await page.locator('#export-edits').click();const file=await dl;const path=await file.path();const {readFile}=await import('node:fs/promises');expect(await readFile(path!,'utf8')).toBe('echo QUOTA_UNCONFIRMED\n');
 page.on('dialog',d=>d.accept());
 await page.emulateMedia({reducedMotion:'reduce'});await page.setViewportSize({width:390,height:844});await expect(page.locator('#sidebar')).toBeHidden();await page.locator('#open-recovery').tap();await expect(page.locator('#retry-sync')).toBeVisible();await page.screenshot({path:'artifacts/settings-mobile-recovery.png'});const streamButton=page.locator('#fault-stream');const rect=(await streamButton.boundingBox())!;expect(rect.x+rect.width).toBeLessThanOrEqual(390);await streamButton.tap();await expect(page.locator('#fault-end')).toBeVisible({timeout:120000});
 const cp=page.waitForEvent('download');await page.evaluate(async()=>{const f=await(await(await navigator.storage.getDirectory()).getFileHandle('fault.bllstream')).getFile();const a=document.createElement('a');a.href=URL.createObjectURL(f);a.download='fault.bllstream';a.click()});const downloaded=await cp;await downloaded.saveAs(archive);
 const {stat}=await import('node:fs/promises');const size=(await stat(archive)).size;console.log('fault checkpoint bytes',size);expect(size).toBeGreaterThan(128*1024*1024);
 await expect(page.locator('#fault-end')).toBeVisible();await expect(page.locator('#retry-sync')).toBeHidden();await expect(page.locator('#save')).toBeDisabled();
 await page.screenshot({path:'artifacts/round5-checkpoint.png'});
 await page.locator('#fault-end').tap();await page.setViewportSize({width:1440,height:900});await expect(page.locator('#status')).toHaveText('Error',{timeout:30000});
 await page.close({runBeforeUnload:false});const next=await context.newPage();await next.goto('/');await next.locator('#start').click();await expect(next.locator('#detail')).toContainText('quarantined');
 const fingerprint=()=>next.evaluate(async()=>{
 const db=await new Promise<IDBDatabase>((res,rej)=>{const r=indexedDB.open('kwdisk:browser-linux-lab-v1');r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)});
 try{const hashes:string[]=[];let lower=-1;for(;;){const tx=db.transaction('blocks','readonly'),st=tx.objectStore('blocks'),range=IDBKeyRange.lowerBound(lower,true);const read=<T>(r:IDBRequest<T>)=>new Promise<T>((res,rej)=>{r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)});const [keys,values]=await Promise.all([read(st.getAllKeys(range,256)),read(st.getAll(range,256))]);if(!keys.length)break;const b=new Uint8Array(values.length*4104);for(let i=0;i<values.length;i++){const v=values[i] as Uint8Array;new DataView(b.buffer).setUint32(i*4104,Number(keys[i]),true);new DataView(b.buffer).setUint32(i*4104+4,v.length,true);b.set(v,i*4104+8)}hashes.push(Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),v=>v.toString(16).padStart(2,'0')).join(''));lower=Number(keys.at(-1))}return JSON.stringify(hashes)}finally{db.close()}
 });
 const originalDigest=await fingerprint();
 await next.locator('#backup').click();await next.locator('#disk-input').setInputFiles(archive);
 await expect(next.locator('#backup-status')).toContainText('Verified restore created',{timeout:120000});
 await next.locator('#profile').selectOption({index:1});await next.locator('#close-backup').click();
 await next.locator('#start').click();await expect(next.locator('#status')).toHaveText('Ready',{timeout:60000});
 await next.locator('#files').getByTitle('quota.sh').click();await next.locator('#run').click();await expect(next.locator('#output')).toContainText('QUOTA_BASELINE');await expect(next.locator('#output')).toContainText('[exit 0]');
 await create(next,'new','clone-only.sh');await halt(next);
 const after=await fingerprint();
 expect(after).toBe(originalDigest);console.log('confirmed file recovered; source block hashes unchanged');
});
