import {mkdir,writeFile,rename,readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
const pins=JSON.parse(await readFile(new URL('./toolchain-lock.json',import.meta.url),'utf8'));
await mkdir('public/toolchain',{recursive:true});
for(const p of pins){
 const path='public/toolchain/'+p.name,valid=b=>b.length===p.size&&createHash('sha256').update(b).digest('hex')===p.sha256;
 let data=await readFile(path).catch(()=>null);
 if(!data||!valid(data)){const response=await fetch(p.url,{signal:AbortSignal.timeout(60000)});if(!response.ok)throw Error('Pinned APK unavailable: '+p.name);data=Buffer.from(await response.arrayBuffer());if(!valid(data))throw Error('Pinned APK mismatch: '+p.name);await writeFile(path+'.tmp',data);await rename(path+'.tmp',path)}
 console.log('Verified',p.name,p.sha256);
}
await writeFile('public/toolchain/manifest.json',JSON.stringify(pins,null,2)+'\n');
