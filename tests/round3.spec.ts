import {test,expect,type Page} from '@playwright/test';
async function boot(page:Page){await page.goto('/');await page.locator('#start').click();await expect(page.locator('#status')).toHaveText('Ready',{timeout:60000});await expect(page.locator('#reopen')).toBeEnabled()}
async function halt(page:Page){await page.locator('#stop').click();await expect(page.locator('#status')).toHaveText('Idle',{timeout:40000})}
async function create(page:Page,kind:'new'|'mkdir',name:string){await page.locator('#'+kind).click();await page.locator('#name').fill(name);await page.getByRole('button',{name:'Create',exact:true}).click();await expect(page.locator('#new-dialog')).toBeHidden()}
test('advanced workbench: copy, search, preference, contextual windows and run history',async({page})=>{
 await boot(page);await create(page,'mkdir','project');await create(page,'new','project/hello.sh');
 await page.locator('#files').getByTitle('project',{exact:true}).click();await page.locator('#copy-folder').click();await page.locator('#name').fill('project-copy');await page.getByRole('button',{name:'Create',exact:true}).click();await expect(page.locator('#new-dialog')).toBeHidden();
 await page.locator('#content-search').click();await page.locator('#content-query').fill('Hello from Linux');await page.locator('#content-form button').click();await expect(page.locator('#search-results button')).toHaveCount(2);await page.locator('#search-results button').filter({hasText:'project-copy/hello.sh'}).click();await expect(page.locator('#active-file')).toHaveText('project-copy/hello.sh');await expect(page.locator('#search-dialog')).toBeHidden();
 await page.locator('#run').click();await expect(page.locator('#output')).toContainText('[exit 0]');
 await page.locator('#history-toggle').click();await expect(page.locator('#history-window')).toBeVisible();await expect(page.locator('#run-history')).toContainText('Exit 0');await page.locator('#history-snap').click();
 await page.locator('#runtime-toggle').click();await expect(page.locator('#info')).toBeVisible();await expect(page.locator('#history-window')).toBeVisible();
 await page.waitForTimeout(300);await page.screenshot({path:'artifacts/round3-contextual-windows.png'});
 await page.locator('#runtime-toggle').click();await page.locator('#runtime-toggle').click();await expect(page.locator('#info')).toBeVisible();await page.locator('#runtime-toggle').click();await expect(page.locator('#info')).toBeHidden();await page.locator('#history-min').click();await expect(page.locator('#history-window')).toBeHidden();
 await page.locator('#split').click();await page.locator('#settings-toggle').click();await page.locator('#layout').selectOption('vertical');await expect(page.locator('#editors')).toHaveClass(/stacked/);await page.locator('#font-size').selectOption('16');await page.locator('#settings-min').click();await expect(page.locator('#settings-window')).toBeHidden();await halt(page);await page.reload();await expect(page.locator('#editors')).toHaveClass(/stacked/);
});
test('advanced guest experiments with capability evidence',async({page})=>{
 test.setTimeout(180000);await boot(page);await page.locator('#compiler').click();await expect(page.locator('#output')).toContainText('tcc version',{timeout:90000});
 const items=[['TCP · loopback','tcp=ok'],['UDP · loopback','udp=udp'],['Nonblocking · backpressure','backpressure=ok'],['epoll · ET versus LT','LT=1 ET=0'],['Producer / consumer','sum=5050 count=0'],['Memory · protection fault','fault=SIGSEGV'],['Filesystem · durable replacement','fsync-rename=ok'],['Kernel capability matrix','probe=complete']];
 for(const [title,expected] of items){await page.locator('#demos').click();await page.locator('#labs').click();await page.locator('#lab-list button').filter({hasText:title}).click();await expect(page.locator('#lab-dialog')).toBeHidden();await page.locator('#run').click();await expect(page.locator('#output')).toContainText(/\[exit /,{timeout:35000});const out=await page.locator('#output').innerText();console.log(title+': '+out);expect(out).toContain(expected);expect(out).toContain('[exit 0]')}
 await page.screenshot({path:'artifacts/round3-capabilities.png'});await halt(page);
});
test('process abnormal exit and bounded soak',async({page})=>{
 test.setTimeout(120000);await boot(page);await create(page,'new','crash.sh');
 await page.locator('#editor .monaco-editor').click();await page.keyboard.press('ControlOrMeta+a');await page.keyboard.insertText('kill -TERM $$\n');await page.locator('#run').click();await expect(page.locator('#output')).toContainText(/\[exit (signal|143)/,{timeout:20000});await expect(page.locator('#status')).toHaveText('Ready');
 await create(page,'new','soak.sh');await page.locator('#editor .monaco-editor').click();await page.keyboard.press('ControlOrMeta+a');await page.keyboard.insertText('i=0\nwhile [ "$i" -lt 15 ]; do i=$((i+1)); sleep 1; done\necho SOAK_OK\n');await page.locator('#run').click();for(let i=0;i<4;i++){if(i)await page.locator('#run').click();await expect(page.locator('#output')).toContainText('SOAK_OK',{timeout:45000});await expect(page.locator('#run')).toBeEnabled();console.log('soak round',i+1)}await expect(page.locator('#status')).toHaveText('Ready');await halt(page);
});

test('running IndexedDB write failure preserves dirty editor and blocks unsafe writes',async({page})=>{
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
 await page.locator('#open-recovery').click();await expect(page.locator('#retry-sync')).toBeVisible();await inject('recover');await page.locator('#retry-sync').click();
 await expect(page.locator('#retry-sync')).toBeEnabled({timeout:40000});
 console.log('recovery result:',await page.locator('#detail').innerText());
 if(await page.locator('#retry-sync').isVisible()){await expect(page.locator('#save')).toBeDisabled();await expect(page.locator('#detail')).toContainText(/read-only|probe failed|not confirmed/)}
 else{await expect(page.locator('#save')).toBeEnabled();await expect(page.locator('#detail')).toContainText('write probe confirmed')}
 // Full recovery is not guaranteed after an ext4 journal abort. Assert the
 // fail-closed contract separately from the failed restart experiment.
 if(await page.locator('#retry-sync').isVisible()){
  await expect(page.locator('#active-file')).toContainText('•');
  await expect(page.locator('#export-edits')).toBeEnabled();
  await expect(page.locator('#new')).toBeDisabled();
  console.log('Filesystem remains non-writable; dirty export verified; restart recovery not certified');
 }else{
  await page.locator('#settings-min').click();page.on('dialog',d=>d.accept());await page.locator('#save').click();
  await expect(page.locator('#active-file')).toHaveText('quota.sh',{timeout:30000});await halt(page)
 }
});
