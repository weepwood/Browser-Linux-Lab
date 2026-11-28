import {chinese} from './i18n';
import type {Demo} from './demo-catalog';
import type {Workspace} from './workspace';
export const bi=(zh:string,en:string)=>chinese?zh:en;
export async function createDemo(workspace:Workspace,demo:Demo){
 // A new top-level directory on every invocation. No user file is overwritten.
 const dir='demo-'+demo.id+'-'+crypto.randomUUID().slice(0,8);
 await workspace.mkdir(dir);
 const path=dir+'/'+demo.file;
 try{await workspace.save(path,demo.source,true)}catch(e){throw Error(bi('演示创建未完成；保留独立目录供检查：','Demo creation incomplete; inspect separate directory: ')+dir+' · '+String(e))}
 return path
}
export function renderDemos(root:HTMLElement,demos:Demo[],open:(d:Demo,run:boolean)=>void){
 root.replaceChildren();
 for(const d of demos){
  const card=document.createElement('article');card.className='demo-card';card.dataset.demo=d.id;
  const meta=document.createElement('span');meta.className='demo-meta';meta.textContent=d.requires==='shell'?bi('Shell · 无需工具链','Shell · No toolchain'):'C · '+bi('需编译器','Compiler required');
  const h=document.createElement('h3');h.textContent=chinese?d.title:d.titleEn;
  const p=document.createElement('p');p.textContent=chinese?d.description:d.descriptionEn;
  const evidence=document.createElement('div');evidence.className='demo-evidence';
  const expectedLabel=document.createElement('span');expectedLabel.textContent=bi('预期：','Expected: ');const expect=document.createElement('code');expect.textContent=d.expected;evidence.append(expectedLabel,expect);
  const actual=document.createElement('p');actual.className='demo-result';actual.dataset.demoResult=d.id;actual.setAttribute('aria-live','polite');actual.textContent=bi('尚未运行','Not run yet');
  const preview=document.createElement('details');preview.className='demo-source';const summary=document.createElement('summary');summary.textContent=bi('预览源码（无需启动）','Preview source (no boot required)');const code=document.createElement('pre');code.textContent=d.source;preview.append(summary,code);
  const actions=document.createElement('div');actions.className='demo-actions';
  for(const [run,label] of [[false,bi('创建源码','Create source')],[true,bi('创建并运行','Create & run')]] as const){
   const b=document.createElement('button');b.type='button';b.dataset.demoAction=run?'run':'open';b.dataset.requires=d.requires;b.textContent=label;if(run)b.className='demo-run';b.onclick=()=>open(d,run);actions.append(b);
  }card.append(meta,h,p,evidence,actual,preview,actions);root.append(card)
 }
}

export function setDemoResult(root:HTMLElement,id:string,value:'passed'|'failed'|'not-run',duration?:number){
 const el=root.querySelector<HTMLElement>('[data-demo-result="'+id+'"]');if(!el)return;
 el.dataset.result=value;el.textContent=value==='passed'?bi('实际结果：通过','Actual: passed'):value==='failed'?bi('实际结果：未通过，查看输出','Actual: not passed; inspect output'):bi('尚未运行','Not run yet');
 if(duration!==undefined)el.textContent+=' · '+Math.round(duration)+' ms';
}
