import type {Runtime} from './runtime';
// Resolved by apk against Alpine 3.24 aarch64; pinned packages, not a floating index.
export const packages = [
 ['musl-1.2.6-r3.apk',417730,'2e17864102278d9049c3a56f1bceed9e8cf287065617e579325123443daed8a5'],
 ['musl-dev-1.2.6-r3.apk',2540248,'45afe0a9f78de3402b6b5d11f5153ed955bf59d59b45344d9c3fed9f4bbf2f66'],
 ['tcc-0.9.27_git20250619-r1.apk',10879,'5329d1702d2a7ff39efdab46b915308d1479a37595619a9002ec4b3e35eba209'],
 ['tcc-libs-0.9.27_git20250619-r1.apk',152075,'b46e95d8dc6e643b836ea3809d964f9c0628adc621602c29d94207d99a9e1e7c'],
 ['pkgconf-2.5.1-r0.apk',56279,'6b716719ac9457bd35c8ea5373da1dc33ae86863bbb0f411aed0cb5e71b9cf2d'],
 ['tcc-dev-0.9.27_git20250619-r1.apk',55331,'c68f967def600a0e877ca8941354b987a67ad17695e6b962f64847dd8069fe37'],
 ['tcc-libs-static-0.9.27_git20250619-r1.apk',14473,'50e4866cb072e898643e178d78b974fc6e04e88f45f18ebfdc3bb2f11ca86c2a']
] as const;
export async function installCompiler(vm:Runtime,progress:(s:string)=>void){
 const dir=(await vm.checked('mktemp',['-d','/tmp/lab-apk.XXXXXX'])).trim();
 if(!/^\/tmp\/lab-apk\.[A-Za-z0-9]+$/.test(dir))throw Error('Unexpected package staging path');
 try{
  const paths:string[]=[];
  for(const [name,size,expected] of packages){
   progress('Verifying '+name);
   const response=await fetch(new URL('toolchain/'+name,document.baseURI),{signal:AbortSignal.timeout(20000)});
   if(!response.ok)throw Error('Toolchain asset missing: run npm run prepare:toolchain');
   const data=await response.arrayBuffer();
   if(data.byteLength!==size)throw Error('Package length mismatch: '+name);
   const sha=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',data)),v=>v.toString(16).padStart(2,'0')).join('');
   if(sha!==expected)throw Error('Package SHA-256 mismatch: '+name);
   const path=dir+'/'+name;await vm.checked('sh',['-c','cat > "$1"','stage',path],{input:new Uint8Array(data)});paths.push(path)
  }
  progress('Installing signed Alpine packages (offline)');
  const result=await vm.checked('apk',['add','--no-network','--no-cache','--repositories-file','/dev/null',...paths],{signal:AbortSignal.timeout(90000)});
  await vm.sync();return result+'\n'+await vm.checked('tcc',['-v'])
 }finally{await vm.checked('rm',['-rf',dir]).catch(()=>{})}
}
