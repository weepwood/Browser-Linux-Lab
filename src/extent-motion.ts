// Critically damped extent transition. Retarget retains velocity and current position.
// One owner per element; no accumulated animations. Layout is updated only while moving.
type Axis='width'|'height';
type Motion={frame:number;position:number;velocity:number;end:number;last:number;axis:Axis;finish:()=>void};
export class ExtentMotion{
 private states=new Map<HTMLElement,Motion>();
 constructor(){document.addEventListener('visibilitychange',()=>{if(document.hidden)for(const state of [...this.states.values()]){cancelAnimationFrame(state.frame);state.finish()}})}
 has(el:HTMLElement){return this.states.has(el)}
 animate(el:HTMLElement,axis:Axis,show:boolean,target:number){
  const previous=this.states.get(el),from=previous?.position??(el.hidden?0:el.getBoundingClientRect()[axis]),velocity=previous?.velocity??0;
  if(previous)cancelAnimationFrame(previous.frame);
  const finish=()=>{this.states.delete(el);el.hidden=!show;el.style.removeProperty('overflow');el.style.removeProperty('min-height');el.style.removeProperty('min-width');el.style.removeProperty('opacity');if(axis==='width')el.style.width=show?target+'px':'';else el.style.height=target+'px'};
  const reduced=()=>matchMedia('(prefers-reduced-motion: reduce)').matches||document.hidden;
  if(reduced()||Math.abs(from-(show?target:0))<.5&&Math.abs(velocity)<5){finish();return}
  el.hidden=false;el.style.overflow='hidden';el.style.minHeight='0';el.style.minWidth='0';
  const state:Motion={frame:0,position:from,velocity,end:show?target:0,last:performance.now(),axis,finish};this.states.set(el,state);
  const paint=()=>{el.style[axis]=Math.max(0,state.position)+'px';el.style.opacity=String(Math.max(0,Math.min(1,state.position/Math.max(1,target)*1.4)))};
  const tick=(now:number)=>{if(this.states.get(el)!==state)return;if(reduced()){finish();return}let dt=Math.min(.064,Math.max(0,(now-state.last)/1000));state.last=now;while(dt>0){const h=Math.min(.004,dt);dt-=h;state.velocity+=(500*(state.end-state.position)-45*state.velocity)*h;state.position+=state.velocity*h}paint();if(Math.abs(state.position-state.end)<.5&&Math.abs(state.velocity)<5){finish();return}state.frame=requestAnimationFrame(tick)};
  paint();state.frame=requestAnimationFrame(tick);
 }
}
