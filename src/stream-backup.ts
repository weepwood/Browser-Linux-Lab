import {offline} from './backup';
import {DISK_BYTES, type Runtime} from './runtime';
const magic='BLLSTREAM2\n', BATCH=256, BLOCK=4096, MAX_BLOCKS=DISK_BYTES/BLOCK;
const encoder=new TextEncoder();
type Sink={write(data:Uint8Array<ArrayBuffer>):Promise<void>};
type Progress=(done:number,total:number)=>void;
const digest=async(b:Uint8Array)=>new Uint8Array(await crypto.subtle.digest('SHA-256',b.slice().buffer));
function concat(...parts:Uint8Array[]){const b=new Uint8Array(parts.reduce((s,p)=>s+p.length,0));let pos=0;for(const p of parts){b.set(p,pos);pos+=p.length}return b}
function equal(a:Uint8Array,b:Uint8Array){return a.length===b.length&&a.every((v,i)=>v===b[i])}
function u32(n:number){const b=new Uint8Array(4);new DataView(b.buffer).setUint32(0,n,true);return b}
function number(b:Uint8Array,offset=0){return new DataView(b.buffer,b.byteOffset,b.byteLength).getUint32(offset,true)}
function record(k:number,v:Uint8Array){if(!Number.isSafeInteger(k)||k<0||k>=MAX_BLOCKS||!(v instanceof Uint8Array)||![0,BLOCK].includes(v.length))throw Error('Invalid sparse block');return concat(u32(k),u32(v.length),v)}
const options=(name:string)=>({name,version:'v1'});
export async function exportStream(name:string,sink:Sink,progress:Progress=()=>{}){
 return offline(()=>writeStream(name,sink,progress));
}
// Only the detached fault owner may bypass offline lock acquisition: it already holds the lock.
export async function exportDetachedStream(runtime:Runtime,sink:Sink,progress:Progress=()=>{}){
 const owner=runtime.kernel,name=runtime.diskName;
 const check=()=>{if(!owner||runtime.kernel!==owner||runtime.diskName!==name||runtime.phase!=='ready'||!runtime.diskError||!runtime.faultDetached)throw Error('Detached recovery ownership lost')};
 check();return writeStream(name,sink,progress,check);
}
async function writeStream(name:string,sink:Sink,progress:Progress,check=()=>{}){
 check();const {dataDiskStore}=await import('unkernel/web'),{store,identity}=dataDiskStore(DISK_BYTES,options(name));
 try{
 const index=await store.open(identity,{onMismatch:'refuse',write:false});if(!index.initialized||index.mismatch)throw Error('No matching saved disk');
 const keys=[...index.keys].sort((a,b)=>a-b);if(keys.length>MAX_BLOCKS)throw Error('Too many blocks');
 // Format fixes geometry and ordered record count; SHA-256 chain binds all chunks.
 const header=concat(encoder.encode(magic),u32(MAX_BLOCKS),u32(keys.length));await sink.write(header);let chain=await digest(header);
 for(let i=0;i<keys.length;i+=BATCH){check();const subset=keys.slice(i,i+BATCH),blocks=await store.getBlocks(subset);
 const payload=concat(...subset.map(k=>{const b=blocks.get(k);if(!b)throw Error('Missing committed block');return record(k,b)}));
 const chunk=concat(u32(subset.length),u32(payload.length),payload);chain=await digest(concat(chain,chunk));await sink.write(chunk);await sink.write(chain);progress(Math.min(i+BATCH,keys.length),keys.length);
 }check();await sink.write(chain);check();return {blocks:keys.length};
 }finally{await store.close()}
}
export async function restoreStream(file:Blob,progress:Progress=()=>{}){
 return offline(async()=>{
 const headSize=magic.length+8;let pos=0;
 const read=async(n:number)=>{if(!Number.isSafeInteger(n)||n<0||pos+n>file.size)throw Error('Truncated streaming backup');const b=new Uint8Array(await file.slice(pos,pos+n).arrayBuffer());pos+=n;return b};
 const header=await read(headSize);if(new TextDecoder().decode(header.subarray(0,magic.length))!==magic||number(header,magic.length)!==MAX_BLOCKS)throw Error('Unsupported streaming header');
 const total=number(header,magic.length+4);if(total>MAX_BLOCKS||file.size>DISK_BYTES+MAX_BLOCKS*8+Math.ceil(MAX_BLOCKS/BATCH)*40+100)throw Error('Streaming geometry refused');
 // First pass validates the complete archive before any destination is created.
 async function scan(consume?:(rows:[number,Uint8Array][])=>Promise<void>){
 pos=headSize;let chain=await digest(header),last=-1,done=0;
 while(done<total){const h=await read(8),count=number(h),size=number(h,4);if(count!==Math.min(BATCH,total-done)||size<count*8||size>count*(BLOCK+8))throw Error('Invalid streaming chunk');
 const payload=await read(size),expected=await read(32);chain=await digest(concat(chain,h,payload));if(!equal(chain,expected))throw Error('Streaming chunk checksum mismatch');
 const rows:[number,Uint8Array][]=[];let p=0;for(let i=0;i<count;i++){if(p+8>payload.length)throw Error('Truncated record');const k=number(payload,p),n=number(payload,p+4);p+=8;if(k<=last||k>=MAX_BLOCKS||![0,BLOCK].includes(n)||p+n>payload.length)throw Error('Invalid streaming record');last=k;rows.push([k,payload.slice(p,p+n)]);p+=n}if(p!==payload.length)throw Error('Unexpected chunk bytes');
 if(consume)await consume(rows);done+=count;if(consume)progress(done,total)
 }if(!equal(chain,await read(32))||pos!==file.size)throw Error('Streaming final checksum mismatch');return chain;
 }
 const expected=await scan();
 const {dataDiskStore}=await import('unkernel/web'),name='browser-linux-lab-restored-'+crypto.randomUUID(),{store,identity}=dataDiskStore(DISK_BYTES,options(name));
 let owned=false;const quarantine="lab-suspect-disk:"+name;
 try{if(await store.identity())throw Error('Restore namespace exists');localStorage.setItem(quarantine,'Incomplete streaming restore');owned=true;await store.seed([],identity);
 const actual=await scan(async rows=>{await store.save(rows);const checked=await store.getBlocks(rows.map(r=>r[0]));if(checked.size!==rows.length||rows.some(([k,v])=>!checked.has(k)||!equal(v,checked.get(k)!)))throw Error('Restored chunk read-back mismatch')});
 if(!equal(expected,actual)||await store.count()!==total)throw Error('Restored disk verification failed');
 const index=await store.open(identity,{onMismatch:'refuse',write:false});if(!index.initialized||index.mismatch||index.keys.size!==total)throw Error('Restored index mismatch');
 localStorage.removeItem(quarantine);return name;
 }catch(e){if(owned){try{await store.clear();localStorage.removeItem(quarantine)}catch{/* Incomplete destination remains quarantined and unregistered. */}}throw e}finally{await store.close()}
 });
}
export async function isStream(file:Blob){return new TextDecoder().decode(await file.slice(0,magic.length).arrayBuffer())===magic}
