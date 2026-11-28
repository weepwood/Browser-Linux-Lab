import type {Runtime} from './runtime';
import lock from '../scripts/devtools-lock.json';
export async function installDevtools(vm:Runtime,group:keyof typeof lock,progress:(s:string)=>void){
 vm.assertWritable();const dir=(await vm.checked('mktemp',['-d','/tmp/bll-dev.XXXXXX'])).trim();
 if(!/^\/tmp\/bll-dev\.[A-Za-z0-9]+$/.test(dir))throw Error('Invalid staging directory');
 try{
 const paths=[];
 for(const p of lock[group]){
  vm.assertWritable();progress('Verify '+p.name);
  const r=await fetch(new URL('devtools/'+p.name,document.baseURI),{signal:AbortSignal.timeout(120000)});if(!r.ok)throw Error('Run node scripts/prepare-devtools.mjs first');
  const b=new Uint8Array(await r.arrayBuffer());const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),v=>v.toString(16).padStart(2,'0')).join('');
  if(b.length!==p.size||digest!==p.sha256)throw Error('Package verification failed: '+p.name);
  const path=dir+'/'+p.name;for(let i=0;i<b.length;i+=1024*1024){vm.assertWritable();await vm.checked('sh',['-c','cat >> "$1"','stage',path],{input:b.subarray(i,i+1024*1024)})}paths.push(path)
 }
 progress('Installing signed packages offline');vm.assertWritable();const result=await vm.checked('apk',['add','--no-network','--no-cache','--repositories-file','/dev/null',...paths],{timeout:180000,signal:AbortSignal.timeout(180000)});
 await vm.sync();
 const checks=group==='gcc'?['gcc --version','gcc -dumpmachine']:['python3 --version','make --version','git --version','tcpdump --version','ip -V'];
 return result+'\n'+await vm.checked('sh',['-c',checks.join(' && ')],{timeout:20000})
 }finally{if(!vm.diskError)await vm.checked('rm',['-rf',dir]).catch(()=>{})}
}
