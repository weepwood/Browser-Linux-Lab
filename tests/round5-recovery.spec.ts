import {test,expect,type Page} from '@playwright/test';
async function boot(page:Page){await page.goto('/');await page.locator('#start').click();await expect(page.locator('#status')).toHaveText('Ready',{timeout:60000});await expect(page.locator('#reopen')).toBeEnabled()}
async function halt(page:Page){await page.locator('#stop').click();await expect(page.locator('#status')).toHaveText('Idle',{timeout:40000})}
async function create(page:Page,kind:'new'|'mkdir',name:string){await page.locator('#'+kind).click();await page.locator('#name').fill(name);await page.getByRole('button',{name:'Create',exact:true}).click();await expect(page.locator('#new-dialog')).toBeHidden()}
test('explicit detached checkpoint handoff preserves source and restores independently',async({page,context})=>{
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
 page.on('dialog',d=>d.accept());
 await page.locator('#open-recovery').click();await expect(page.locator('#retry-sync')).toBeVisible();const cp=page.waitForEvent('download');await page.locator('#fault-checkpoint').click();const imagePath=await (await cp).path();const bytes=await readFile(imagePath!);expect(bytes.subarray(0,11).toString()).toBe('BLLBACKUP1\n');
 await expect(page.locator('#fault-end')).toBeVisible();await expect(page.locator('#retry-sync')).toBeHidden();await expect(page.locator('#save')).toBeDisabled();
 await page.screenshot({path:'artifacts/round5-checkpoint.png'});
 await page.locator('#fault-end').click();await expect(page.locator('#status')).toHaveText('Error',{timeout:30000});
 await page.close({runBeforeUnload:false});const next=await context.newPage();await next.goto('/');await next.locator('#start').click();await expect(next.locator('#detail')).toContainText('quarantined');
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
