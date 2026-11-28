import {readFile,mkdir,writeFile,rename} from 'node:fs/promises';
import {createHash} from 'node:crypto';
const lock=JSON.parse(await readFile(new URL('./devtools-lock.json',import.meta.url),'utf8')),unique=new Map(Object.values(lock).flat().map(p=>[p.name,p]));
await mkdir('public/devtools',{recursive:true});
for(const p of unique.values()){
 const path='public/devtools/'+p.name,verify=b=>b.length===p.size&&createHash('sha256').update(b).digest('hex')===p.sha256;
 let b=await readFile(path).catch(()=>null);if(b&&verify(b))continue;
 const r=await fetch(p.url,{signal:AbortSignal.timeout(120000)});if(!r.ok)throw Error('Pinned APK unavailable: '+p.name);
 b=Buffer.from(await r.arrayBuffer());if(!verify(b))throw Error('Package verification failed: '+p.name);
 await writeFile(path+'.tmp',b);await rename(path+'.tmp',path);console.log(p.name)
}
