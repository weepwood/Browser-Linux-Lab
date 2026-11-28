import {buttonIcon} from './ui-icons';
import {chinese} from './i18n';
const bi=(zh:string,en:string)=>chinese?zh:en;
export const routes=[
 ['demo-dialog','experiments','实验中心','Experiment library','FlaskConical','demos'],
 ['observer-dialog','system','系统与性能','System & performance','Activity','observer'],
 ['network-dialog','network','网络协议','Network protocols','Network','network'],
 ['course-dialog','courses','学习课程','Courses','BookOpen','course'],
 ['storage-dialog','storage','数据库与存储','Database & storage','Database','demos'],
 ['math-dialog','math','数学与算法','Mathematics','Sigma','demos'],
 ['parameter-dialog','parameters','参数化实验','Parameterized labs','FlaskConical','demos'],
 ['projects-dialog','projects','示例项目','Example projects','Boxes','demos'],
 ['lab-dialog','sources','实验源码','Lab sources','Code','demos'],
 ['preview-dialog','preview','Web 应用预览','Web preview','Globe','demos']
] as const;
export const routeCommands=routes.map(([id,,zh,en])=>({id,zh,en}));
export type RouteId=(typeof routes)[number][0];
export class WorkspaceRoutes{
 private pages=new Map<string,HTMLElement>();private current='ide';private animation?:Animation;private focusBefore?:HTMLElement;private scroll=new Map<string,number>();private initialized=false;
 private indicator:HTMLElement;private stage:HTMLElement;private title:HTMLElement;private back:HTMLButtonElement;private home:HTMLButtonElement;
 constructor(private root:HTMLElement,private layout:()=>void,private prepare:(id:string)=>void){
  this.indicator=document.createElement('span');this.indicator.className='route-indicator';this.indicator.hidden=true;this.indicator.setAttribute('aria-hidden','true');root.querySelector('.rail')!.append(this.indicator);
  this.stage=document.createElement('section');this.stage.id='lab-workspace';this.stage.hidden=true;this.stage.setAttribute('aria-label',bi('实验工作区','Lab workspace'));
  const bar=document.createElement('div');bar.className='workspace-routebar';
  this.back=document.createElement('button');this.back.id='workspace-back';buttonIcon(this.back,'ArrowLeft',bi('返回上一页','Previous page'));this.back.onclick=()=>this.previous();
  this.home=document.createElement('button');this.home.id='workspace-home';buttonIcon(this.home,'Terminal',bi('返回编辑器','Return to editor'),true);this.home.onclick=()=>this.go('ide');
  const library=document.createElement('button');library.id='workspace-library';buttonIcon(library,'FlaskConical',bi('实验中心','Experiment library'),true);library.onclick=()=>this.go('demo-dialog');
  this.title=document.createElement('span');this.title.className='route-title';bar.append(this.back,this.home,library,this.title);this.stage.append(bar);
  for(const [id,slug,zh,en,name] of routes){
   const old=root.querySelector<HTMLDialogElement>('#'+id)!;const page=document.createElement('section');page.id=id;page.className='workspace-page '+old.className;page.hidden=true;page.setAttribute('aria-labelledby',id+'-heading');page.append(...old.childNodes);old.remove();
   const heading=page.querySelector<HTMLElement>('.dialog-head strong')!;heading.id=heading.id||id+'-heading';page.setAttribute('aria-labelledby',heading.id);heading.tabIndex=-1;
   const close=page.querySelector<HTMLButtonElement>('.dialog-head button');if(close)buttonIcon(close,'X',bi('返回编辑器','Return to editor'));
   this.pages.set(id,page);this.stage.append(page);
  }
  root.querySelector('.workbench')!.append(this.stage);
  window.addEventListener('resize',()=>{const route=routes.find(r=>r[0]===this.current),nav=route&&this.root.querySelector<HTMLElement>('#'+route[5]);if(nav){this.indicator.style.transform='translateY('+nav.offsetTop+'px)';this.indicator.style.height=nav.offsetHeight+'px'}});
  window.addEventListener('popstate',()=>this.apply(this.fromLocation(),true));
  window.addEventListener('hashchange',()=>{const target=this.fromLocation();if(target!==this.current)this.apply(target,true)});
 }
 start(){this.initialized=true;this.apply(this.fromLocation(),false)}
 private fromLocation(){const slug=location.hash.slice(1);return routes.find(r=>r[1]===slug)?.[0]??'ide'}
 private previous(){const prev=history.state?.bllPrevious;if(prev&&prev!==this.current)history.back();else this.go('ide')}
 get active(){return this.current}
 go(id:string){if(id!=='ide'&&!this.pages.has(id))throw Error('Unknown workspace route');if(id===this.current)return;const slug=routes.find(r=>r[0]===id)?.[1]??'';history.pushState({bllPrevious:this.current},'',location.pathname+location.search+(slug?'#'+slug:''));this.apply(id,true)}
 close(id:string){if(this.current===id)this.go('ide')}
 private apply(id:string,focus:boolean){
  if(!this.initialized)return;if(id===this.current&&id!=='ide')return;const old=this.current;const prior=this.pages.get(old);if(prior)this.scroll.set(old,prior.scrollTop);
  if(old==='ide'&&id!=='ide')this.focusBefore=document.activeElement instanceof HTMLElement?document.activeElement:undefined;
  this.animation?.cancel();this.current=id;this.root.dataset.workspace=id==='ide'?'ide':'lab';this.root.dataset.route=id;
  this.stage.hidden=id==='ide';this.root.dispatchEvent(new CustomEvent('workspacechange',{detail:id}));for(const [key,page] of this.pages){page.hidden=key!==id;page.inert=key!==id}
  const main=this.root.querySelector('main')!,side=this.root.querySelector<HTMLElement>('#sidebar')!;main.inert=id!=='ide';side.inert=id!=='ide';
  for(const route of routes){const button=this.root.querySelector('#'+route[5]);button?.removeAttribute('aria-current')}
  if(id==='ide'){this.indicator.hidden=true;this.layout();if(focus&&this.focusBefore?.isConnected&&this.focusBefore.getClientRects().length)this.focusBefore.focus({preventScroll:true});return}
  const route=routes.find(r=>r[0]===id)!;const nav=this.root.querySelector<HTMLElement>('#'+route[5]);nav?.setAttribute('aria-current','page');if(nav){this.indicator.style.transform='translateY('+nav.offsetTop+'px)';this.indicator.style.height=nav.offsetHeight+'px';this.indicator.hidden=false}this.title.textContent=bi(route[2],route[3]);this.back.disabled=!history.state?.bllPrevious;this.prepare(id);
  const page=this.pages.get(id)!;page.scrollTop=this.scroll.get(id)??0;if(focus)page.querySelector<HTMLElement>('.dialog-head strong')?.focus({preventScroll:true});
  if(!matchMedia('(prefers-reduced-motion: reduce)').matches&&!document.hidden)this.animation=page.animate([{opacity:.55,transform:'translateX(5px)'},{opacity:1,transform:'translateX(0)'}],{duration:150,easing:'cubic-bezier(.2,.75,.25,1)'});
 }
}
