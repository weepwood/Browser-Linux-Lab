// Scope is the project directory, never the account's Pages root.
// Only add isolation headers to same-origin project resources; no proxy or cache.
self.addEventListener('install', event => event.waitUntil(self.skipWaiting()));
self.addEventListener('activate', event => event.waitUntil(self.clients.claim()));
self.addEventListener('fetch', event => {
 const request=event.request,url=new URL(request.url);
 if(url.origin!==self.location.origin||!url.href.startsWith(self.registration.scope)||request.method!=='GET'||request.mode==='no-cors')return;
 event.respondWith((async()=>{
  const response=await fetch(request);
  if(response.type==='opaque'||response.type==='opaqueredirect'||response.redirected)return response;
  const headers=new Headers(response.headers);
  headers.set('Cross-Origin-Opener-Policy','same-origin');
  headers.set('Cross-Origin-Embedder-Policy','require-corp');
  return new Response(response.body,{status:response.status,statusText:response.statusText,headers});
 })());
});
