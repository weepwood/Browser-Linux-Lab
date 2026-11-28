import type {Lab} from './labs';
import {prerequisites,zh} from './course-zh';
const key='bll-study-schedule-v1', intervals=[1,3,7,14,30,60];
type Review={due:number;level:number;last:number;rating:'again'|'good'};
function read():Record<string,Review>{try{const value=JSON.parse(localStorage.getItem(key)||'{}');return value&&typeof value==='object'&&!Array.isArray(value)?Object.fromEntries(Object.entries(value).filter(([,v])=>{const r=v as Review;return r&&Number.isFinite(r.due)&&Number.isFinite(r.last)&&Number.isInteger(r.level)&&r.level>=0&&r.level<intervals.length&&['again','good'].includes(r.rating)})) as Record<string,Review>:{} }catch{return {}}}
export function rateLesson(id:string,rating:'again'|'good',now=Date.now()){
 const state=read(),old=state[id],level=rating==='again'?0:old?Math.min(old.level+1,intervals.length-1):0;
 const entry:Review={due:now+(rating==='again'?10*60*1000:intervals[level]*86400000),last:now,level,rating};state[id]=entry;localStorage.setItem(key,JSON.stringify(state));return entry
}
export function renderStudyPlan(root:HTMLElement,labs:Lab[],choose:(id:string)=>void){
 root.replaceChildren();const reviews=read(),now=Date.now();const due=labs.filter(l=>reviews[l.id]&&reviews[l.id].due<=now),newLessons=labs.filter(l=>!reviews[l.id]);const h=document.createElement('strong');h.textContent='学习路线 · '+due.length+' 项到期 · '+newLessons.length+' 项未评分';root.append(h);
 const note=document.createElement('p');note.className='muted';note.textContent='依赖关系只提供建议，不锁定课程。复习计划依据你的主动评分，不将运行成功视为掌握。';root.append(note);
 const list=document.createElement('div');list.className='study-dependencies';
 // A dependency DAG, ordered by depth. Explicit edge labels retain accessibility on narrow screens.
 const depth=(id:string,seen=new Set<string>()):number=>{if(seen.has(id))return 0;return Math.min(8,Math.max(0,...(prerequisites[id]??[]).map(p=>1+depth(p,new Set([...seen,id])))))};
 // Display the same prerequisite edges as a compact layered map; buttons below remain
 // the fully named, keyboard-accessible navigation for narrow viewports.
 const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('viewBox','0 0 1000 320');svg.setAttribute('role','img');svg.setAttribute('aria-label','课程前置依赖图');
 const layers=new Map<number,Lab[]>();for(const l of labs){const d=depth(l.id);layers.set(d,[...(layers.get(d)??[]),l])}
 const max=Math.max(1,...layers.keys()),positions=new Map<string,{x:number;y:number;label:string}>(),w=Math.min(162,880/(max+1));
 for(const [d,group] of layers){for(const [i,l] of group.entries())positions.set(l.id,{x:12+d*(980-w)/max,y:12+i*(284/Math.max(1,group.length)),label:zh[l.id]?.[0]??l.id})}
 const make=(tag:string,attrs:Record<string,string|number>,text?:string)=>{const el=document.createElementNS('http://www.w3.org/2000/svg',tag);for(const [k,v] of Object.entries(attrs))el.setAttribute(k,String(v));if(text!==undefined)el.textContent=text;return el};
 for(const l of labs){const to=positions.get(l.id)!;for(const id of prerequisites[l.id]??[]){const from=positions.get(id);if(from)svg.append(make('path',{d:'M '+(from.x+w)+' '+(from.y+10)+' C '+(from.x+w+12)+' '+(from.y+10)+', '+(to.x-12)+' '+(to.y+10)+', '+to.x+' '+(to.y+10),fill:'none',stroke:'var(--muted)','stroke-opacity':.55,'stroke-width':1}))}}
 for(const [id,p] of positions){const group=make('g',{'data-study-graph':id});group.append(make('rect',{x:p.x,y:p.y,width:w,height:20,rx:4,fill:'var(--surface)',stroke:reviews[id]?'var(--accent)':'var(--line)'}),make('text',{x:p.x+w/2,y:p.y+14,'font-size':10,fill:'var(--text)','text-anchor':'middle'},p.label.length>12?p.label.slice(0,11)+'…':p.label));const title=make('title',{},p.label);group.append(title);group.addEventListener('click',()=>choose(id));svg.append(group)}root.append(svg);
 for(const l of [...labs].sort((a,b)=>depth(a.id)-depth(b.id))){const b=document.createElement('button');b.dataset.studyId=l.id;b.className='study-node';b.style.paddingLeft=8+depth(l.id)*10+'px';const title=document.createElement('strong');title.textContent=zh[l.id]?.[0]??l.title;const meta=document.createElement('small');const deps=(prerequisites[l.id]??[]).map(x=>zh[x]?.[0]??x);const r=reviews[l.id];meta.textContent=(deps.length?'← '+deps.join('、')+' · ':'基础 · ')+(r?r.due<=now?'待复习':'下次 '+new Date(r.due).toLocaleString():'未评分');b.append(title,meta);b.onclick=()=>choose(l.id);list.append(b)}root.append(list)
}
