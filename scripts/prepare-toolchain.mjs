import {mkdir,writeFile,rename} from 'node:fs/promises';
import {createHash} from 'node:crypto';
const base='https://dl-cdn.alpinelinux.org/alpine/v3.24/';
const packages=['main/aarch64/musl-1.2.6-r3.apk','main/aarch64/musl-dev-1.2.6-r3.apk','community/aarch64/tcc-0.9.27_git20250619-r1.apk','community/aarch64/tcc-libs-0.9.27_git20250619-r1.apk','main/aarch64/pkgconf-2.5.1-r0.apk','community/aarch64/tcc-dev-0.9.27_git20250619-r1.apk','community/aarch64/tcc-libs-static-0.9.27_git20250619-r1.apk'];
await mkdir('public/toolchain',{recursive:true});
const manifest=[];
for(const path of packages){
 const res=await fetch(base+path,{signal:AbortSignal.timeout(60000)});if(!res.ok)throw Error(res.status+' '+path);
 const b=Buffer.from(await res.arrayBuffer());if(b.length>16*1024*1024)throw Error('Package too large');
 const name=path.split('/').pop();const sha256=createHash('sha256').update(b).digest('hex');
 await writeFile('public/toolchain/'+name+'.tmp',b);await rename('public/toolchain/'+name+'.tmp','public/toolchain/'+name);
 manifest.push({name,sha256,size:b.length,url:base+path});console.log(name,b.length,sha256)
}
await writeFile('public/toolchain/manifest.json',JSON.stringify(manifest,null,2)+'\n');
