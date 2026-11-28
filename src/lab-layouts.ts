import {chinese} from './i18n';
const bi=(zh:string,en:string)=>chinese?zh:en;
const byId=(id:string)=>document.getElementById(id)!;
function group(parent:HTMLElement,cls:string,children:HTMLElement[],heading?:string){const box=document.createElement('section');box.className=cls;if(heading){const title=document.createElement('h3');title.textContent=heading;box.append(title)}parent.append(box);box.append(...children);return box}
function note(id:string,zh:string,en:string){const el=byId(id);const hint=document.createElement('p');hint.className='empty-hint';hint.textContent=bi(zh,en);el.before(hint);el.classList.add('has-empty-hint')}
export function setupLabLayouts(root:HTMLElement){
 // Native controls and buttons are retained; only their owning layout changes.
 const network=byId('network-dialog'),editor=network.querySelector<HTMLElement>('.topology-editor')!;
 const intro=network.querySelector<HTMLElement>('p.muted')!,actions=network.querySelector<HTMLElement>('.network-actions')!;
 const snapshot=group(network,'network-pane', [intro,byId('network-capture'),byId('network-topology'),byId('network-snapshot')]);
 const config=group(network,'network-pane',[editor]);const controls=editor.querySelector<HTMLElement>('.network-actions')!;
 const exportBtn=byId('pcap-export');const analysis=group(network,'network-pane',[byId('topology-graph'),byId('packet-inspector'),byId('multi-capture')]);
 const evidence=document.createElement('details');evidence.className='raw-evidence';const sum=document.createElement('summary');sum.textContent=bi('原始捕获及执行日志','Raw capture and execution log');evidence.append(sum,byId('topology-result'),byId('pcap-inspect'));analysis.append(evidence);
 const bar=document.createElement('div');bar.className='network-workbar';bar.append(actions,exportBtn);network.querySelector('.dialog-head')!.after(bar);
 const tabs=document.createElement('div');tabs.className='workspace-tabs';tabs.setAttribute('role','tablist');tabs.setAttribute('aria-label',bi('网络实验阶段','Network stages'));const sticky=document.createElement('div');sticky.className='network-sticky';bar.before(sticky);sticky.append(bar,tabs);
 const items=[['topology',bi('拓扑与捕获','Topology & capture'),config],['analysis',bi('协议分析','Packet analysis'),analysis],['snapshot',bi('系统网络','Guest network'),snapshot]] as const;
 const buttons:HTMLButtonElement[]=[];
 const select=(key:string,focus=false)=>{for(const [i,[name,,pane]] of items.entries()){const active=key===name;pane.hidden=!active;buttons[i].setAttribute('aria-selected',String(active));buttons[i].tabIndex=active?0:-1;if(active&&focus)buttons[i].focus()}};
 for(const [key,label,pane] of items){const b=document.createElement('button');b.id='network-tab-'+key;b.textContent=label;b.setAttribute('role','tab');pane.id='network-pane-'+key;pane.setAttribute('role','tabpanel');pane.setAttribute('aria-labelledby',b.id);b.setAttribute('aria-controls',pane.id);b.onclick=()=>select(key);buttons.push(b);tabs.append(b)}
 tabs.addEventListener('keydown',e=>{const i=buttons.indexOf(document.activeElement as HTMLButtonElement);if(i<0)return;const next=e.key==='ArrowRight'?(i+1)%3:e.key==='ArrowLeft'?(i+2)%3:e.key==='Home'?0:e.key==='End'?2:-1;if(next>=0){e.preventDefault();select(items[next][0],true)}});
 byId('network-refresh').addEventListener('click',()=>select('snapshot'));network.addEventListener('capturecomplete',()=>{select('analysis');network.scrollTop=0});select('topology');
 // Keep export in view regardless of selected tab. No capture or Guest data is duplicated.
 controls.classList.add('capture-controls');note('packet-inspector','运行拓扑捕获后，在此选择数据包查看字段与字节。','Run a capture, then inspect packets here.');
 const observer=byId('observer-dialog'),sections=[...observer.querySelectorAll<HTMLElement>('.research-section')];const observation=group(observer,'observation-block',[observer.querySelector<HTMLElement>('.research-actions')!,observer.querySelector<HTMLElement>('.observer-layout')!,byId('process-samples')],bi('进程与资源','Processes & resources'));const grid=document.createElement('div');grid.className='observer-experiments';grid.append(...sections);observer.append(grid);
 for(const [id,zh,en] of [['process-tree','读取进程树后显示 Guest 进程。','Read the process tree to inspect Guest processes.'],['process-detail','选择一个进程查看资源。','Select a process to inspect resources.']]){const el=byId(id),pane=document.createElement('div');pane.className='observation-pane';el.before(pane);pane.append(el);note(id,zh,en)}
 const course=byId('course-dialog');const layout=course.querySelector<HTMLElement>('.course-layout')!,list=byId('course-list');const search=document.createElement('input');search.type='search';search.placeholder=bi('搜索课程','Search lessons');search.setAttribute('aria-label',search.placeholder);search.id='course-search';const side=document.createElement('div');side.className='course-sidebar';layout.prepend(side);side.append(search,list);search.oninput=()=>{const q=search.value.toLowerCase().trim();for(const b of list.querySelectorAll<HTMLElement>('.course-item'))b.hidden=!!q&&!b.textContent?.toLowerCase().includes(q);for(const section of list.querySelectorAll('section'))section.hidden=!section.querySelector('.course-item:not([hidden])')};
 course.addEventListener('courseupdated',()=>search.dispatchEvent(new Event('input')));
 for(const [id,formIds,resultId,zh,en] of [
 ['math-dialog',['math-kind','math-n','math-prediction','math-run','math-theory'],'math-result','实际计算结果','Actual computation'],
 ['storage-dialog',['storage-run','storage-source'],'storage-result','存储结构与恢复证据','Storage structures & recovery evidence']
 ] as const){const page=byId(id);const grid=document.createElement('div');grid.className='experiment-layout';page.append(grid);const form=document.createElement('section');form.className='experiment-controls';const result=document.createElement('section');result.className='experiment-results';grid.append(form,result);const h=document.createElement('h3');h.textContent=bi(zh,en);result.append(h,byId(resultId));if(id==='math-dialog'){form.append(page.querySelector('.research-actions')!,byId('math-theory'));byId('math-theory').setAttribute('open','')}else form.append(byId('storage-run'),byId('storage-source').closest('details')!);note(resultId,'执行实验后显示真实 Guest 数据。','Run the experiment to see actual Guest data.')}
 // One canonical action set per page. Existing close buttons return to the editor.
 for(const page of root.querySelectorAll<HTMLElement>('.workspace-page')){const close=page.querySelector<HTMLButtonElement>('.dialog-head button');if(close){close.classList.add('page-close');close.title=bi('返回编辑器','Return to editor')}}

}
