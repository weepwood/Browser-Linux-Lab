// Offline inspection of an exported BLL backup, never of a live browser store.
import {createKernel,decodeKwsparse,encodeKwsparse} from 'unkernel/node';
import {readFile,open,mkdir,stat,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {createReadStream} from 'node:fs';
import {unpackStream,packStream} from './stream-image.mjs';
import {resolve,join} from 'node:path';
const digest=b=>createHash('sha256').update(b).digest('hex');
const pins={
'e2fsprogs-1.47.4-r0':'52fd401e79ce6b0ff7648733ba4de3135083cd0132543534e72106e7ea767a00',
'e2fsprogs-libs-1.47.4-r0':'52124971ae397d599aadd79263fcd68fc9e271922ccf8185b124f35fe24c60c8',
'libblkid-2.42.3-r1':'9d0f24976c575c53c12526b6e078edf34c980c153bc8e5f1c1053cbece5b8cfa',
'libcom_err-1.47.4-r0':'a75b5955ff57046e33fc2842cfe466dc77d8e68305d5c86c6646b38a069490a2',
'libeconf-0.8.3-r0':'cf0899d49ded0a6891e3cdf1b37887f2ecd77293afe1d8f3cb8937763c83f183',
'libuuid-2.42.3-r1':'9ce20c7ffe2ccaa7c321893c10564abbca13c3f2edb82f60a35f1f68e004f86c'};
const [input,out,mode='check']=process.argv.slice(2);
if(!input||!out||!['check','repair-copy'].includes(mode))throw Error('Usage: node scripts/offline-recovery.mjs input.bllbackup|input.bllstream NEW-directory [check|repair-copy]');
const source=resolve(input),dir=resolve(out),max=128*1024*1024,size=4*1024**3;
const fileDigest=async path=>{const h=createHash('sha256');for await(const part of createReadStream(path))h.update(part);return h.digest('hex')};
const sourceStat=await stat(source);if(!sourceStat.isFile()||sourceStat.size>size+Math.ceil(size/4096)*8+Math.ceil(size/4096/256)*40+100)throw Error('Invalid or oversized archive');
const originalHash=await fileDigest(source);
const inputFd=await open(source,'r');let streaming=false;
try{const prefix=Buffer.alloc(11);await inputFd.read(prefix);streaming=prefix.toString()==='BLLSTREAM2\n'}finally{await inputFd.close()}
if(!streaming&&(await stat(source)).size>max+76)throw Error('Input exceeds legacy budget');
await mkdir(dir); // deliberately refuses existing destination
const offset=1024*1024,path=join(dir,'copy.ext4-offset'),f=await open(path,'wx');
try{
 await f.truncate(size+offset);
 if(streaming)console.log('validated stream blocks',await unpackStream(source,f,offset));
 else{const bytes=await readFile(source),header=bytes.subarray(0,76).toString(),raw=bytes.subarray(76);
 if(header!=='BLLBACKUP1\n'+digest(raw)+'\n')throw Error('Invalid backup digest');
 const image=decodeKwsparse(raw);if(image.size!==size||image.blockSize!==4096)throw Error('Unsupported geometry');
 for(let i=0;i<image.indices.length;i++){const r=await f.write(image.block(i),0,4096,offset+image.indices[i]*4096);if(r.bytesWritten!==4096)throw Error('Short copy write')}}
 await f.sync()
}finally{await f.close()}
if(await fileDigest(source)!==originalHash)throw Error('Source changed during copy');
const apks=[];
for(const [name,sha] of Object.entries(pins)){
 const url='https://dl-cdn.alpinelinux.org/alpine/v3.24/main/aarch64/'+name+'.apk';
 let data=await readFile(join('artifacts/round5-research/apks',name+'.apk')).catch(()=>null);if(!data){const response=await fetch(url,{signal:AbortSignal.timeout(30000)});if(!response.ok)throw Error(url+' '+response.status);data=Buffer.from(await response.arrayBuffer())}if(data.length>2*1024*1024||digest(data)!==sha)throw Error('Package integrity failure: '+name);apks.push([name,data])
}
async function check(repair){
 const vm=await createKernel({distro:resolve('public/images/alpine.img'),memoryMiB:256,disks:[{kind:'file',path,readOnly:!repair}]});
 try{
  const exec=(file,args,options={})=>vm.exec(file,args,{user:'root',timeout:120000,maxBuffer:1024*1024,...options});
  for(const [name,data] of apks){const r=await exec('sh',['-c','cat > "$1"','stage','/tmp/'+name+'.apk'],{input:data});if(r.exitCode!==0)throw Error(r.stderr)}
  const install=await exec('apk',['add','--no-network','--no-cache','--repositories-file','/dev/null',...apks.map(([n])=>'/tmp/'+n+'.apk')]);if(install.exitCode!==0)throw Error(install.stderr+' '+install.stdout);
  const mount=await exec('cat',['/proc/mounts']);if(mount.exitCode!==0||mount.stdout.includes('/dev/wdb'))throw Error('Recovery disk mounted; refusing fsck');
  const probe=await exec('sh',['-c','test -b /dev/wdb && test "$(cat /sys/class/block/wdb/size)" = 8390656 && cat /sys/class/block/wdb/ro']);if(probe.exitCode!==0||probe.stdout.trim()!==(repair?'0':'1'))throw Error('Unexpected recovery device');
  const make=await exec('sh',['-c','test -b /dev/loop0 || mknod /dev/loop0 b 7 0']);if(make.exitCode!==0)throw Error('Cannot create isolated loop device');
  const loop=await exec('losetup',[...(repair?[]:['-r']),'-o',String(offset),'/dev/loop0','/dev/wdb']);if(loop.exitCode!==0)throw Error('Loop setup failed: '+loop.stderr);
  const verify=await exec('sh',['-c','test "$(cat /sys/class/block/loop0/size)" = 8388608 && cat /sys/class/block/loop0/ro; grep -E "^/dev/(wdb|loop0) " /proc/mounts || true']);if(verify.stdout.trim()!==(repair?'0':'1'))throw Error('Loop geometry or mount safety check failed');
  const r=await exec('e2fsck',[repair?'-p':'-n','-f','/dev/loop0']);console.log(repair?'repair-copy':'readonly-check',r.exitCode,r.stdout,r.stderr);
  if(repair&&![0,1,2,3].includes(r.exitCode))throw Error('Repair requires manual examination; no output certified');
  const detached=await exec('losetup',['-d','/dev/loop0']);if(detached.exitCode!==0)throw Error('Loop detach failed');
  if(repair){
   // Unmounted loop no longer emits a filesystem flush in response to the SDK IRQ.
   // Require successful e2fsck and loop detach, clean temporary VM exit, then host fd fsync.
   void exec('poweroff',[]).catch(()=>{});let timer;const exit=await Promise.race([vm.exited,new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('Offline VM shutdown timeout')),20000)})]).finally(()=>clearTimeout(timer));if(exit.code!==0)throw Error('Offline VM shutdown not clean');
   const disk=await open(path,'r+');try{await disk.sync()}finally{await disk.close()}
  }
  return {code:r.exitCode,diagnostics:r.stdout+' '+r.stderr}
 }finally{await vm.stop()}
}
const initial=await check(false);
if(mode==='repair-copy'){
 await check(true);const final=await check(false);if(final.code!==0||/skipping journal recovery|wrong \(|Fix\?|Clear\?|UNEXPECTED INCONSISTENCY/i.test(final.diagnostics))throw Error('Post-repair offline check not clean');
 if(streaming){const tmp=join(dir,'repaired.partial');console.log('repaired stream',await packStream(path,tmp,offset));if(await fileDigest(source)!==originalHash)throw Error('Source changed');await (await import('node:fs/promises')).rename(tmp,join(dir,'repaired.bllstream'));}else{
 // Scan the sparse copy, bounded memory; emit only nonzero blocks.
 const file=await open(path,'r'),blocks=[];let count=0;
 try{const chunk=Buffer.alloc(1024*1024);for(let pos=0;pos<size;pos+=chunk.length){const r=await file.read(chunk,0,chunk.length,offset+pos);if(r.bytesRead!==chunk.length)throw Error('Short disk read');for(let i=0;i<chunk.length;i+=4096){const b=chunk.subarray(i,i+4096);if(b.some(v=>v!==0)){if(++count*4104+24>max)throw Error('Repaired image exceeds budget');blocks.push([pos/4096+i/4096,new Uint8Array(b)])}}}}finally{await file.close()}
 const packed=encodeKwsparse({size,blockSize:4096,blocks});await writeFile(join(dir,'repaired.bllbackup'),Buffer.concat([Buffer.from('BLLBACKUP1\n'+digest(packed)+'\n'),packed]),{flag:'wx'});
 }
}
if(await fileDigest(source)!==originalHash)throw Error('Source changed');
console.log('source backup SHA256 unchanged:',originalHash,'initial check exit:',initial.code);
if(mode==='check'&&(initial.code!==0||/skipping journal recovery|wrong \(|Fix\?|Clear\?/i.test(initial.diagnostics)))process.exitCode=1;
