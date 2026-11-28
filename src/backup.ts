import {DISK_BYTES} from './runtime';
// The bundled template has a 4 GiB logical disk; cap the sparse artifact, not logical size.
const MAX_BACKUP=128*1024*1024;
const prefix='BLLBACKUP1\n';
const hash=async(b:Uint8Array)=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b.slice().buffer)),x=>x.toString(16).padStart(2,'0')).join('');
const diskOptions=(name:string)=>({name,version:'v1'});
export async function offline<T>(fn:()=>Promise<T>):Promise<T>{
 return navigator.locks.request('browser-linux-lab-disk-v1',{ifAvailable:true},async lock=>{if(!lock)throw Error('Shut down every running kernel before disk operations');return fn()});
}
export async function exportDisk(name:string){
 return offline(async()=>{
  const {dataDiskStore,encodeKwsparse}=await import('unkernel/web');
  const {store,identity}=dataDiskStore(DISK_BYTES,diskOptions(name));
  try{
   const index=await store.open(identity,{onMismatch:'refuse',write:false});
   if(!index.initialized||index.mismatch)throw Error('No matching saved disk');
   if(index.keys.size*4104>MAX_BACKUP)throw Error('Disk exceeds the 128 MiB sparse backup memory budget');
   const blocks=await store.readAll();
   if(blocks.size>DISK_BYTES/4096)throw Error('Unexpected disk block count');
   const image=encodeKwsparse({size:DISK_BYTES,blockSize:4096,blocks:[...blocks].filter(([,b])=>b.length!==0)});
   if(image.byteLength>MAX_BACKUP)throw Error('Backup exceeds sparse byte budget');
   const digest=await hash(image);
   return new Blob([prefix+digest+'\n',image.slice().buffer],{type:'application/octet-stream'});
  }finally{await store.close()}
 });
}
// Read only committed IndexedDB state in one transaction. Never export the
// live CowDisk overlay as if it were durable. Pinned SDK v0.2 store schema.
export async function exportCommittedRecovery(name:string){
 const {dataDiskStore,encodeKwsparse}=await import('unkernel/web');
 const {identity}=dataDiskStore(DISK_BYTES,diskOptions(name));
 const db=await new Promise<IDBDatabase>((resolve,reject)=>{
  const req=indexedDB.open('kwdisk:'+name+'-v1');
  req.onupgradeneeded=()=>req.transaction?.abort();
  req.onerror=()=>reject(req.error);req.onsuccess=()=>resolve(req.result);
 });
 try{
  const tx=db.transaction(['blocks','meta'],'readonly'),blocks=tx.objectStore('blocks'),meta=tx.objectStore('meta');
  const req=<T>(r:IDBRequest<T>)=>new Promise<T>((resolve,reject)=>{r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)});
  const finished=new Promise<void>((resolve,reject)=>{tx.oncomplete=()=>resolve();tx.onabort=()=>reject(tx.error??Error('Recovery read aborted'));tx.onerror=()=>reject(tx.error)});
  // Attach a rejection handler immediately; caller still awaits the transaction.
  void finished.catch(()=>{});
  const [id,initialized,reset,count]=await Promise.all([req(meta.get('identity')),req(meta.get('initialized')),req(meta.get('reset')),req(blocks.count())]);
  if(id!==identity||!initialized||reset||count*4104+24>MAX_BACKUP){tx.abort();throw Error('Recovery store identity or capacity refused')}
  const [keys,values]=await Promise.all([req(blocks.getAllKeys()),req(blocks.getAll())]);await finished;
  const entries:[number,Uint8Array][]=[];
  for(let i=0;i<keys.length;i++){const k=keys[i],v=values[i];if(typeof k!=='number'||!Number.isSafeInteger(k)||k<0||k>=DISK_BYTES/4096||!(v instanceof Uint8Array)||![0,4096].includes(v.length))throw Error('Invalid committed block');if(v.length)entries.push([k,v])}
  const image=encodeKwsparse({size:DISK_BYTES,blockSize:4096,blocks:entries});
  if(image.byteLength>MAX_BACKUP)throw Error('Recovery image exceeds byte budget');
  return new Blob([prefix+await hash(image)+'\n',image.slice().buffer],{type:'application/octet-stream'});
 }finally{db.close()}
}
export async function restoreDisk(file:File){
 if(file.size>MAX_BACKUP+1024)throw Error('Backup too large');
 return offline(async()=>{
  const {decodeKwsparse,dataDiskStore,importDataDisk,encodeKwsparse}=await import('unkernel/web');
  const bytes=new Uint8Array(await file.arrayBuffer());
  const header=new TextDecoder().decode(bytes.subarray(0,prefix.length+65));
  if(!header.startsWith(prefix)||!/^([a-f0-9]{64})\n$/.test(header.slice(prefix.length)))throw Error('Invalid backup header');
  const data=bytes.subarray(prefix.length+65);
  if(data.byteLength>MAX_BACKUP)throw Error('Backup exceeds sparse byte budget');
  if(await hash(data)!==header.slice(prefix.length,-1))throw Error('Backup checksum mismatch');
  const image=decodeKwsparse(data);
  if(image.size!==DISK_BYTES||image.blockSize!==4096||image.indices.length>DISK_BYTES/4096)throw Error('Unsupported disk geometry');
  const name='browser-linux-lab-restored-'+crypto.randomUUID();
  // Never seed the original or another existing disk. Import into a fresh namespace.
  const {store}=dataDiskStore(DISK_BYTES,diskOptions(name));
  try{if(await store.identity())throw Error('Restore namespace already exists')}finally{await store.close()}
  await importDataDisk(data,{...diskOptions(name),size:DISK_BYTES});
  const {store:verify,identity}=dataDiskStore(DISK_BYTES,diskOptions(name));
  try{
   const st=await verify.open(identity,{onMismatch:'refuse',write:false});
   if(!st.initialized||st.mismatch)throw Error('Restore verification failed');
   const reconstructed=encodeKwsparse({size:DISK_BYTES,blockSize:4096,blocks:await verify.readAll()});
   if(await hash(reconstructed)!==await hash(data))throw Error('Restored image verification failed');
  }finally{await verify.close()}
  return name;
 });
}
export function download(blob:Blob,name:string){const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),10000)}
