import {GenieMesh} from './genie-mesh';
// A single spring state per window retains both geometry and velocity on retarget.
// Layout is committed once; animated geometry uses a compositor transform.
type Rect=[number,number,number,number,number];
type Snap='left'|'right'|'max';
const rect=(r:DOMRect,opacity=1):Rect=>[r.left,r.top,r.width,r.height,opacity];
const clamp=(n:number,a:number,b:number)=>Math.min(Math.max(a,b),Math.max(a,n));
const reduced=()=>matchMedia('(prefers-reduced-motion: reduce)').matches||document.hidden||innerWidth<700;
function bounds(){return {x:54,y:58,w:Math.max(260,innerWidth-70),h:Math.max(160,innerHeight-130)}}
function snapRect(side:Snap):Rect{const b=bounds();return [side==='right'?b.x+b.w/2:b.x,b.y,side==='max'?b.w:b.w/2,b.h,1]}
export class WindowRegistry{
 private windows=new Map<string,FloatingWindow>();
 private order:string[]=[];
 private preview:HTMLDivElement;
 constructor(){
  this.preview=document.createElement('div');this.preview.className='window-snap-preview';this.preview.hidden=true;document.body.append(this.preview);
  window.addEventListener('resize',()=>{this.showPreview();for(const w of this.windows.values())w.onViewport()});
 }
 register(id:string,el:HTMLDialogElement,tile:HTMLElement){
  if(this.windows.has(id))throw Error('Duplicate desktop window: '+id);
  const w=new FloatingWindow(id,el,tile,()=>this.raise(id),s=>this.showPreview(s));this.windows.set(id,w);this.order.push(id);this.raise(id);return w
 }
 raise(id:string){this.order=this.order.filter(x=>x!==id);this.order.push(id);this.order.forEach((key,i)=>this.windows.get(key)?.setLayer(30+i))}
 showPreview(side?:Snap){this.preview.hidden=!side;if(side){const [left,top,width,height]=snapRect(side);Object.assign(this.preview.style,{left:left+'px',top:top+'px',width:width+'px',height:height+'px'})}}
}
export class FloatingWindow{
 private mesh?:GenieMesh;private meshRefused=false;
 private frame=0;private position?:Rect;private velocity:Rect=[0,0,0,0,0];private target?:Rect;private base?:Rect;private last=0;
 private shown=false;private maximized=false;private snapped?:Snap;private restore?:Rect;
 constructor(private id:string,private el:HTMLDialogElement,private tile:HTMLElement,private raise:()=>void,private preview:(s?:Snap)=>void){
  el.classList.add('floating-window');el.addEventListener('pointerdown',raise);
  const head=el.querySelector<HTMLElement>('.dialog-head')!;
  let drag:{x:number;y:number;left:number;top:number}|undefined;let candidate:Snap|undefined;
  head.addEventListener('pointerdown',e=>{
   if(e.button!==0||(e.target as HTMLElement).closest('button')||this.maximized||innerWidth<700)return;
   const r=rect(el.getBoundingClientRect());this.stopMotion();this.place(r);this.snapped=undefined;
   drag={x:e.clientX,y:e.clientY,left:r[0],top:r[1]};head.setPointerCapture(e.pointerId)
  });
  head.addEventListener('pointermove',e=>{if(!drag||!head.hasPointerCapture(e.pointerId))return;
   el.style.left=clamp(drag.left+e.clientX-drag.x,0,innerWidth-el.offsetWidth)+'px';
   el.style.top=clamp(drag.top+e.clientY-drag.y,52,innerHeight-86)+'px';
   candidate=e.clientY<42?'max':e.clientX<28?'left':e.clientX>innerWidth-28?'right':undefined;this.preview(candidate)
  });
  const end=(e:PointerEvent)=>{if(drag&&e.type==='pointerup'&&candidate){if(candidate==='max')this.maximize();else this.snap(candidate)}drag=undefined;candidate=undefined;this.preview();this.remember()};
  head.addEventListener('pointerup',end);head.addEventListener('pointercancel',end);head.addEventListener('lostpointercapture',end);
  const handle=document.createElement('button');handle.type='button';handle.className='window-resize';handle.setAttribute('aria-label','Resize '+tile.title+' window');el.append(handle);
  let size:{x:number;y:number;r:Rect}|undefined;
  handle.addEventListener('pointerdown',e=>{if(e.button!==0||this.maximized||innerWidth<700)return;const r=rect(el.getBoundingClientRect());this.stopMotion();this.place(r);this.snapped=undefined;size={x:e.clientX,y:e.clientY,r};handle.setPointerCapture(e.pointerId);e.preventDefault()});
  handle.addEventListener('pointermove',e=>{if(!size||!handle.hasPointerCapture(e.pointerId))return;const r=size.r;this.place([r[0],r[1],clamp(r[2]+e.clientX-size.x,260,innerWidth-r[0]-8),clamp(r[3]+e.clientY-size.y,160,innerHeight-r[1]-58),1])});
  for(const type of ['pointerup','pointercancel','lostpointercapture'])handle.addEventListener(type,()=>{size=undefined;this.remember()});
  handle.addEventListener('keydown',e=>{if(!['ArrowRight','ArrowLeft','ArrowUp','ArrowDown'].includes(e.key)||this.maximized||innerWidth<700)return;e.preventDefault();const r=rect(el.getBoundingClientRect());this.stopMotion();this.snapped=undefined;this.place([r[0],r[1],clamp(r[2]+(e.key==='ArrowRight'?16:e.key==='ArrowLeft'?-16:0),260,innerWidth-r[0]-8),clamp(r[3]+(e.key==='ArrowDown'?16:e.key==='ArrowUp'?-16:0),160,innerHeight-r[1]-58),1]);this.remember()});
  el.addEventListener('cancel',e=>{e.preventDefault();this.hide()})
 }
 setLayer(n:number){this.el.style.zIndex=String(n)}
 private remember(){if(!this.shown||this.frame||innerWidth<700||this.snapped)return;const r=rect(this.el.getBoundingClientRect());try{localStorage.setItem('lab-window-v1:'+this.id,JSON.stringify(r.slice(0,4)))}catch{}}
 private loadGeometry(){if(innerWidth<700)return;let r:number[]|undefined;try{const parsed=JSON.parse(localStorage.getItem('lab-window-v1:'+this.id)||'null');if(Array.isArray(parsed)&&parsed.length===4&&parsed.every(Number.isFinite))r=parsed}catch{}const b=bounds();const w=clamp(r?.[2]??(this.id==='settings'?600:470),260,b.w),h=clamp(r?.[3]??(this.id==='settings'?460:300),160,b.h);this.place([clamp(r?.[0]??(b.x+(b.w-w)/2),b.x,b.x+b.w-w),clamp(r?.[1]??(b.y+(b.h-h)/2),b.y,b.y+b.h-h),w,h,1])}
 private place(r:Rect){Object.assign(this.el.style,{left:r[0]+'px',top:r[1]+'px',width:r[2]+'px',height:r[3]+'px',margin:'0',right:'auto',bottom:'auto'})}
 private stopMotion(){this.mesh?.remove();this.mesh=undefined;this.meshRefused=false;if(this.frame)cancelAnimationFrame(this.frame);this.frame=0;this.position=undefined;this.target=undefined;this.base=undefined;this.velocity=[0,0,0,0,0];this.el.style.transform='';this.el.style.opacity='';this.el.style.clipPath='';this.el.style.visibility=''}
 private render(){if(!this.position||!this.base)return;const p=this.position,b=this.base;this.el.style.transform='translate('+(p[0]-b[0])+'px,'+(p[1]-b[1])+'px) scale('+Math.max(.02,p[2]/b[2])+','+Math.max(.02,p[3]/b[3])+')';this.el.style.opacity=String(clamp(p[4],0,1));
  if(p[4]<.995&&!this.meshRefused&&!reduced()){
   try{if(this.mesh&&!this.mesh.matches(b)){this.mesh.remove();this.mesh=undefined}if(!this.mesh){this.el.style.visibility='';this.mesh=new GenieMesh(this.el,b);}this.mesh.draw(p,this.tile.getBoundingClientRect());this.el.style.opacity='0';this.el.style.visibility='hidden'}
   catch{this.mesh?.remove();this.mesh=undefined;this.meshRefused=true;this.el.style.visibility=''}
  }else if(this.mesh){this.mesh.remove();this.mesh=undefined;this.el.style.visibility=''}

 }
 private finish(){const hide=!this.shown;this.stopMotion();if(hide&&this.el.open)this.el.close();else this.remember()}
 private tick=(now:number)=>{
  if(!this.position||!this.target)return;if(reduced()){this.finish();return}let dt=Math.min(.064,Math.max(0,(now-this.last)/1000));this.last=now;
  // Stable semi-implicit integration with <= 4 ms substeps.
  while(dt>0){const h=Math.min(dt,.004);dt-=h;for(let i=0;i<5;i++){const a=440*(this.target[i]-this.position[i])-40*this.velocity[i];this.velocity[i]+=a*h;this.position[i]+=this.velocity[i]*h}}
  this.render();if(this.position.every((v,i)=>Math.abs(v-this.target![i])<(i===4?.005:.45)&&Math.abs(this.velocity[i])<(i===4?.04:5))){this.finish();return}
  this.frame=requestAnimationFrame(this.tick)
 };
 private retarget(from:Rect,to:Rect,base:Rect){
  if(reduced()){this.finish();return}
  // Keep in-flight coordinates and velocities even when the target changes.
  if(!this.frame){this.position=from.slice() as Rect;this.velocity=[0,0,0,0,0];this.last=performance.now()}
  this.base=base;this.target=to;this.render();
  if(!this.frame)this.frame=requestAnimationFrame(this.tick)
 }
 private geometry(to:Rect){
  const from=this.position?.slice() as Rect|undefined??rect(this.el.getBoundingClientRect());
  this.el.style.transform='';this.el.style.opacity='';this.place(to);const base=rect(this.el.getBoundingClientRect());
  this.retarget(from,base,base)
 }
 show(){
  if(this.shown){this.raise();return}
  const from=this.position?.slice() as Rect|undefined??rect(this.tile.getBoundingClientRect(),0);
  this.el.style.transform='';this.el.style.opacity='';if(!this.el.open){this.el.show();if(!this.snapped)this.loadGeometry()}
  this.shown=true;this.raise();this.el.inert=false;this.tile.setAttribute('aria-pressed','true');const base=rect(this.el.getBoundingClientRect());
  this.retarget(from,base,base)
 }
 hide(){if(!this.shown)return;this.remember();const from=this.position?.slice() as Rect|undefined??rect(this.el.getBoundingClientRect());
  this.shown=false;this.el.inert=true;this.tile.setAttribute('aria-pressed','false');this.tile.focus();this.el.style.transform='';this.el.style.opacity='';
  const base=rect(this.el.getBoundingClientRect()),to=rect(this.tile.getBoundingClientRect(),0);this.retarget(from,to,base)
 }
 toggle(){this.shown?this.hide():this.show()}
 snap(side:'left'|'right'){if(!this.shown||innerWidth<700)return;if(!this.snapped)this.restore=rect(this.el.getBoundingClientRect());this.maximized=false;this.snapped=side;this.geometry(snapRect(side))}
 maximize(){if(!this.shown||innerWidth<700)return;if(!this.maximized){if(!this.snapped)this.restore=rect(this.el.getBoundingClientRect());this.maximized=true;this.snapped='max';this.geometry(snapRect('max'))}else{this.maximized=false;this.snapped=undefined;if(this.restore)this.geometry(this.restore)}}
 onViewport(){if(!this.el.open)return;if(this.snapped&&innerWidth>=700){this.geometry(snapRect(this.snapped));return}if(!this.shown){this.finish();return}const r=rect(this.el.getBoundingClientRect());this.stopMotion();this.place([clamp(r[0],0,innerWidth-Math.min(r[2],innerWidth-24)),clamp(r[1],0,innerHeight-86),Math.min(r[2],innerWidth-24),Math.min(r[3],innerHeight-70),1])}
}
export function magnifyDock(dock:HTMLElement){
 const buttons=Array.from(dock.querySelectorAll<HTMLButtonElement>('button'));
 const states=buttons.map(b=>({b,x:1,v:0,target:1}));let raf=0,last=0;
 const tick=(now:number)=>{if(reduced()){for(const s of states){s.x=s.target=1;s.v=0;s.b.style.removeProperty('--dock-scale')}raf=0;return}const dt=Math.min(.032,(now-last)/1000);last=now;let moving=false;for(const s of states){s.v+=(300*(s.target-s.x)-32*s.v)*dt;s.x+=s.v*dt;if(Math.abs(s.target-s.x)<.001&&Math.abs(s.v)<.01){s.x=s.target;s.v=0}else moving=true;s.b.style.setProperty('--dock-scale',String(s.x))}raf=moving?requestAnimationFrame(tick):0};
 const start=()=>{if(!raf){last=performance.now();raf=requestAnimationFrame(tick)}};
 const reset=()=>{for(const s of states)s.target=1;start()};
 dock.addEventListener('pointermove',e=>{if(reduced()||e.pointerType==='touch'){reset();return}const r=dock.getBoundingClientRect();for(const s of states){const d=Math.abs(e.clientX-(r.left+s.b.offsetLeft+s.b.offsetWidth/2));s.target=1+.23*Math.exp(-Math.pow(d/75,2))}start()});
 dock.addEventListener('pointerleave',reset);
}
