export const isPages=import.meta.env.MODE==='pages';
export const imageURL='https://github.com/pithings/unkernel/releases/download/v0.2.0-261127-3b71fa5/alpine.erofs';
let image:File|undefined;
let imageObjectURL:string|undefined;
const packages=new Map<string,File>();
const imageCache='bll-pinned-alpine-v1:'+import.meta.env.BASE_URL;
const cacheKey=()=>new URL('local-verified-alpine.erofs',new URL(import.meta.env.BASE_URL,location.origin)).href;
export const hasImage=()=>!!imageObjectURL;
export async function selectImage(file:File){
 if(file.size!==4046848)throw Error('镜像大小不匹配 / Image size mismatch');
 const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await file.arrayBuffer())),x=>x.toString(16).padStart(2,'0')).join('');
 if(digest!=='2b4d5ce3a4eaec57d772bce26d15647b1fd9fd48d52eeb2563b3a1bd66735115')throw Error('镜像 SHA-256 不匹配 / Image digest mismatch');
 if(imageObjectURL)URL.revokeObjectURL(imageObjectURL);image=file;imageObjectURL=URL.createObjectURL(file);
}
export async function rememberImage(){
 if(!image||!isPages)throw Error('No verified image');
 const cache=await caches.open(imageCache);
 await cache.put(cacheKey(),new Response(image,{headers:{'Content-Type':'application/octet-stream'}}));
}
export async function restoreRememberedImage(){
 if(!isPages||!('caches' in globalThis))return false;
 const cache=await caches.open(imageCache),r=await cache.match(cacheKey());if(!r)return false;
 const blob=await r.blob();await selectImage(new File([blob],'alpine.erofs'));return true;
}
export async function forgetRememberedImage(){
 if(!isPages)return;
 if('caches' in globalThis){const cache=await caches.open(imageCache);await cache.delete(cacheKey())}
 if(imageObjectURL)URL.revokeObjectURL(imageObjectURL);image=undefined;imageObjectURL=undefined;
}
export function distroURL(){if(!isPages)return new URL('images/alpine.img',document.baseURI).href;if(!image||!imageObjectURL)throw Error('请先选择已验证的 Alpine 镜像 / Select the pinned Alpine image first');return imageObjectURL}
export function selectPackages(files:FileList){for(const file of Array.from(files))if(/^[a-zA-Z0-9_.+-]+\.apk$/.test(file.name))packages.set(file.name,file);return packages.size}
export async function packageBytes(name:string,dir:string,timeout:number){
 if(isPages){const file=packages.get(name);if(!file)throw Error('缺少离线包 / Missing offline APK: '+name);return file.arrayBuffer()}
 const r=await fetch(new URL(dir+'/'+name,document.baseURI),{signal:AbortSignal.timeout(timeout)});if(!r.ok)throw Error('Package unavailable: '+name);return r.arrayBuffer()
}

// Only this project's explicitly owned image cache and in-memory APK selections.
// Never enumerate/delete arbitrary origin caches or the SDK's kwdisk databases.
export async function localAssetUsage(){
 let cachedBytes=0;let cacheAvailable='caches' in globalThis;
 if(cacheAvailable){try{if((await caches.keys()).includes(imageCache)){const cache=await caches.open(imageCache),r=await cache.match(cacheKey());if(r)cachedBytes=(await r.blob()).size}}catch{cacheAvailable=false}}
 return {cachedBytes,cacheAvailable,selectedImageBytes:image?.size??0,selectedPackages:packages.size,selectedPackageBytes:[...packages.values()].reduce((n,f)=>n+f.size,0)}
}
export async function clearLocalAssets(){
 // Remove only the known entry; do not delete the cache container or unrelated entries.
 if('caches' in globalThis&&(await caches.keys()).includes(imageCache)){const cache=await caches.open(imageCache);await cache.delete(cacheKey());if(await cache.match(cacheKey()))throw Error('Image cache still present')}
 if(imageObjectURL)URL.revokeObjectURL(imageObjectURL);imageObjectURL=undefined;image=undefined;packages.clear();
}
