const app=document.querySelector<HTMLElement>('#app')!;
async function start(){
 if(import.meta.env.MODE==='pages'&&!crossOriginIsolated){
  if(!navigator.serviceWorker)throw Error('此浏览器不支持 Service Worker，无法启用 Linux 所需的跨源隔离。');
  const base=new URL(import.meta.env.BASE_URL,location.origin);
  const reg=await navigator.serviceWorker.register(new URL('pages-isolation.js',base),{scope:base.pathname});
  await navigator.serviceWorker.ready;
  if(!navigator.serviceWorker.controller)await new Promise<void>((resolve,reject)=>{const timeout=setTimeout(()=>reject(Error('跨源隔离初始化超时，请刷新页面。')),10000);navigator.serviceWorker.addEventListener('controllerchange',()=>{clearTimeout(timeout);resolve()},{once:true})});
  const key='bll-pages-isolation-attempt';
  if(sessionStorage.getItem(key))throw Error('浏览器未启用跨源隔离，请关闭本页后重新打开。');
  sessionStorage.setItem(key,'1');location.reload();return;
 }
 sessionStorage.removeItem('bll-pages-isolation-attempt');
 await import('./main');
}
app.textContent='正在初始化 Browser Linux Lab…';
start().catch(e=>{app.textContent=String(e)});
