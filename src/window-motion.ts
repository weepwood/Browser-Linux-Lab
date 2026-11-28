// Origin-aware geometry and FLIP via WAAPI, based on documented Unkernel / UI-Vault design patterns.
// Animation state belongs to one window, so rapid reversal cannot complete a stale transition.
let topLayer=30;
export class FloatingWindow{
 private animation?:Animation;private shown=false;private maximized=false;
 private previous?:{left:string;top:string;width:string;height:string};
 constructor(private el:HTMLDialogElement,private tile:HTMLElement){
  el.classList.add('floating-window');el.addEventListener('pointerdown',()=>this.raise());
  const head=el.querySelector<HTMLElement>('.dialog-head')!;
  let drag:{x:number;y:number;left:number;top:number}|undefined;
  head.addEventListener('pointerdown',e=>{
   if((e.target as HTMLElement).closest('button')||this.maximized||window.innerWidth<700)return;
   const rect=el.getBoundingClientRect();this.cancel();this.place(rect.left,rect.top,rect.width,rect.height);
   drag={x:e.clientX,y:e.clientY,left:rect.left,top:rect.top};head.setPointerCapture(e.pointerId)
  });
  head.addEventListener('pointermove',e=>{if(drag&&head.hasPointerCapture(e.pointerId)){el.style.left=Math.max(0,Math.min(innerWidth-el.offsetWidth,drag.left+e.clientX-drag.x))+'px';el.style.top=Math.max(0,Math.min(innerHeight-45,drag.top+e.clientY-drag.y))+'px'}});
  const end=(e:PointerEvent)=>{if(drag&&e.type==='pointerup'){if(e.clientX<24)this.snap('left');else if(e.clientX>innerWidth-24)this.snap('right');else if(e.clientY<30)this.maximize()}drag=undefined};head.addEventListener('pointerup',end);head.addEventListener('pointercancel',end);
  el.addEventListener('cancel',e=>{e.preventDefault();this.hide()});
  window.addEventListener('resize',()=>{if(this.maximized)this.place(54,58,innerWidth-70,innerHeight-100);else if(el.open&&el.style.left){const r=el.getBoundingClientRect();el.style.left=Math.max(0,Math.min(innerWidth-r.width,r.left))+'px';el.style.top=Math.max(0,Math.min(innerHeight-45,r.top))+'px'}});
 }
 private raise(){this.el.style.zIndex=String(++topLayer)}
 snap(side:'left'|'right'){if(!this.shown||innerWidth<700)return;const old=this.el.getBoundingClientRect();this.cancel();this.maximized=false;const w=(innerWidth-80)/2;this.place(side==='left'?54:54+w,58,w,innerHeight-130);this.effect(old,this.el.getBoundingClientRect(),false)}
 private cancel(){this.animation?.cancel();this.animation=undefined}
 private place(left:number,top:number,width:number,height:number){Object.assign(this.el.style,{left:left+'px',top:top+'px',width:width+'px',height:height+'px',margin:'0',right:'auto',bottom:'auto'})}
 private instant(){return matchMedia('(prefers-reduced-motion: reduce)').matches||innerWidth<700||document.hidden}
 private effect(from:DOMRect,to:DOMRect,hide:boolean){
  this.cancel();const el=this.el;
  if(this.instant()){if(hide)el.close();return}
  const x=from.left-to.left,y=from.top-to.top,sx=from.width/to.width,sy=from.height/to.height;
  const frames=hide?[{transform:'none',opacity:1},{transform:'translate('+x+'px,'+y+'px) scale('+sx+','+sy+')',opacity:0}]:[{transform:'translate('+x+'px,'+y+'px) scale('+sx+','+sy+')',opacity:1},{transform:'none',opacity:1}];
  const a=el.animate(frames,{duration:hide?220:200,easing:hide?'cubic-bezier(.4,0,.8,.5)':'cubic-bezier(.2,.75,.25,1)',fill:'both'});this.animation=a;
  a.onfinish=()=>{if(this.animation!==a)return;this.cancel();if(hide)el.close()};
 }
 show(){if(this.shown)return;const from=this.el.open?this.el.getBoundingClientRect():this.tile.getBoundingClientRect();this.cancel();if(!this.el.open)this.el.show();this.shown=true;this.raise();this.el.inert=false;this.tile.setAttribute('aria-pressed','true');this.effect(from,this.el.getBoundingClientRect(),false)}
 hide(){if(!this.shown)return;const actual=this.el.getBoundingClientRect();this.cancel();this.shown=false;this.el.inert=true;this.tile.setAttribute('aria-pressed','false');this.tile.focus();const target=this.tile.getBoundingClientRect();const el=this.el;const base=el.getBoundingClientRect();
  if(this.instant()){el.close();return}
  const frame=(r:DOMRect,opacity:number)=>({transform:'translate('+(r.left-base.left)+'px,'+(r.top-base.top)+'px) scale('+r.width/base.width+','+r.height/base.height+')',opacity});
  const mid=new DOMRect(target.left+(actual.left-target.left)*.18,actual.top+(target.top-actual.top)*.6,Math.max(target.width,actual.width*.25),Math.max(target.height,actual.height*.65));
  const a=el.animate([frame(actual,1),{...frame(mid,.92),offset:.65},frame(target,0)],{duration:230,easing:'cubic-bezier(.4,0,.8,.5)',fill:'both'});this.animation=a;a.onfinish=()=>{if(this.animation!==a)return;this.cancel();el.close()};
 }
 toggle(){this.shown?this.hide():this.show()}
 maximize(){if(!this.shown||innerWidth<700)return;const old=this.el.getBoundingClientRect();this.cancel();
  if(!this.maximized){this.previous={left:this.el.style.left,top:this.el.style.top,width:this.el.style.width,height:this.el.style.height};this.place(54,58,innerWidth-70,innerHeight-100)}else if(this.previous){Object.assign(this.el.style,this.previous);if(!this.previous.left)Object.assign(this.el.style,{margin:'auto',right:'0',bottom:'0'})}
  this.maximized=!this.maximized;this.effect(old,this.el.getBoundingClientRect(),false)
 }
}
