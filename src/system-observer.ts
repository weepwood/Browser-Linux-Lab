import {dataTable,metrics} from './workbench-components';
import type {Runtime} from './runtime';
type ProcessRow={pid:number;parent:number;name:string;state:string;threads:number;rss:number|null;virtual:number|null};
const snapshotScript=`for d in /proc/[0-9]*; do
 [ -r "$d/status" ] || continue
 awk '/^Name:/{n=substr($0,7)} /^Pid:/{p=$2} /^PPid:/{pp=$2} /^State:/{s=$2} /^Threads:/{t=$2} /^VmRSS:/{r=$2} /^VmSize:/{v=$2} END{if(p)printf "%s|%s|%s|%s|%s|%s|%s\\n",p,pp,s,t+0,r==""?"NA":r,v==""?"NA":v,n}' "$d/status" 2>/dev/null
done | head -200`;
export async function snapshot(runtime:Runtime){
 if(runtime.phase!=='ready'||runtime.diskError)throw Error('Guest not ready');
 const vm=runtime.kernel;const raw=await runtime.checked('sh',['-c',snapshotScript],{timeout:5000});
 if(runtime.kernel!==vm)throw Error('Guest changed');
 return raw.trim().split('\n').flatMap(line=>{const [p,pp,state,t,r,v,...name]=line.split('|');return /^\d+$/.test(p)&&/^\d+$/.test(pp)?[{pid:Number(p),parent:Number(pp),state,threads:Number(t),rss:r==='NA'?null:Number(r),virtual:v==='NA'?null:Number(v),name:name.join('|')}]:[]}) as ProcessRow[]
}
export async function details(runtime:Runtime,pid:number){
 if(!Number.isSafeInteger(pid)||pid<1)throw Error('Invalid PID');
 const script=`set -eu
d=/proc/$1
test -r "$d/stat"
before=$(cat "$d/stat")
echo THREADS
for f in "$d"/task/[0-9]*/status; do
 [ -r "$f" ] || continue
 awk '/^Name:/{n=substr($0,7)} /^Pid:/{p=$2} /^State:/{s=$2} END{printf "%s | %s | %s\\n",p,s,n}' "$f"
done | head -64
echo MEMORY
grep -E '^(VmSize|VmRSS|VmData|VmStk|VmExe|VmPTE|RssAnon|RssFile|RssShmem):' "$d/status" || true
echo MAPS
head -80 "$d/maps" 2>/dev/null || true
echo DESCRIPTORS
for f in "$d"/fd/[0-9]*; do [ -L "$f" ] || continue; printf '%s -> ' "\${f##*/}"; readlink "$f" || true; done | head -80
echo SCHED
head -20 "$d/sched" 2>/dev/null || true
after=$(cat "$d/stat")
a=\${before##*) }; b=\${after##*) }; set -- $a; start=\${20}; set -- $b; test "$start" = "\${20}"`;
 return runtime.checked('sh',['-c',script,'inspect',String(pid)],{timeout:5000})
}
export async function samples(runtime:Runtime,pid:number){
 if(!Number.isSafeInteger(pid)||pid<1)throw Error('Invalid PID');
 const script=`set -eu
d=/proc/$1
for i in 1 2 3 4 5 6; do
 read up rest < /proc/uptime
 line=$(cat "$d/stat"); rest=\${line##*) }; set -- $rest
 printf '%s|%s|%s|%s|%s\\n' "$up" "$1" "\${12}" "\${13}" "\${20}"
 [ "$i" = 6 ] || sleep 0.2
done`;
 const raw=await runtime.checked('sh',['-c',script,'sample',String(pid)],{timeout:5000});
 const rows=raw.trim().split('\n').map(l=>l.split('|'));if(rows.length!==6||new Set(rows.map(r=>r[4])).size!==1)throw Error('Process identity changed');
 return rows.map(([time,state,user,system])=>({time:Number(time),state,user:Number(user),system:Number(system)}))
}
function el<K extends keyof HTMLElementTagNameMap>(tag:K,value?:string){const e=document.createElement(tag);if(value!==undefined)e.textContent=value;return e}
export function renderProcesses(root:HTMLElement,rows:ProcessRow[],select:(pid:number)=>void){
 root.replaceChildren();root.append(metrics([['进程数',String(rows.length)],['线程数',String(rows.reduce((sum,r)=>sum+r.threads,0))],['RSS 可读',rows.filter(r=>r.rss!==null).length+' / '+rows.length]]));const children=new Map<number,ProcessRow[]>(),ids=new Set(rows.map(r=>r.pid));for(const r of rows){const p=ids.has(r.parent)&&r.parent!==r.pid?r.parent:0;const a=children.get(p)??[];a.push(r);children.set(p,a)}
 const visited=new Set<number>();
 function visit(r:ProcessRow,depth:number){if(visited.has(r.pid))return;visited.add(r.pid);const b=el('button');b.className='process-row';b.dataset.pid=String(r.pid);b.style.paddingLeft=(8+Math.min(depth,8)*14)+'px';b.append(el('span',r.name),el('code',String(r.pid)),el('span',r.state),el('span',String(r.threads)),el('span',r.rss===null?'—':r.rss+' KiB'));b.onclick=()=>{for(const item of root.querySelectorAll('[data-pid]'))item.removeAttribute('aria-current');b.setAttribute('aria-current','true');select(r.pid)};root.append(b);for(const child of children.get(r.pid)??[])visit(child,depth+1)}
 const h=el('div');h.className='process-row process-head';for(const t of ['进程','PID','状态','线程','RSS'])h.append(el('span',t));root.append(h);
 for(const r of children.get(0)??[])visit(r,0);for(const r of rows)visit(r,0)
}
export function renderDetails(root:HTMLElement,raw:string){
 root.replaceChildren();const sections=raw.split(/^(THREADS|MEMORY|MAPS|DESCRIPTORS|SCHED)$/m);
 const names:Record<string,string>={THREADS:'线程状态',MEMORY:'虚拟内存汇总（实际 /proc/status）',MAPS:'虚拟地址映射（不是物理页表）',DESCRIPTORS:'文件描述符 → 对象',SCHED:'调度统计'};
 for(let i=1;i<sections.length;i+=2){const key=sections[i],body=sections[i+1].trim();const h=el('h3',names[key]);root.append(h);
 if(key==='DESCRIPTORS'){for(const line of body.split('\n').filter(Boolean)){const [fd,...target]=line.split(' -> ');const row=el('div');row.className='fd-row';row.append(el('code',fd),el('span','→'),el('span',target.join(' -> ')));root.append(row)}}
 else if(key==='MAPS'){const regions=body.split('\n').flatMap(line=>{const m=line.match(/^([a-f0-9]+)-([a-f0-9]+)\s+(\S+)\s+\S+\s+\S+\s+\S+\s*(.*)$/i);if(!m)return [];const size=BigInt('0x'+m[2])-BigInt('0x'+m[1]);return size>0n?[{range:m[1]+'–'+m[2],size,permissions:m[3],name:m[4]||'anonymous'}]:[]});const max=regions.reduce((a,r)=>a>r.size?a:r.size,1n);for(const r of regions){const row=el('div');row.className='map-region';const heading=el('div');heading.append(el('code',r.permissions),el('span',r.name),el('small',(r.size/1024n).toString()+' KiB'));const track=el('div');track.className='map-track';const bar=el('div');bar.style.width=Math.max(1,Number(r.size*10000n/max)/100)+'%';track.append(bar);row.append(heading,track,el('small',r.range));root.append(row)}if(!regions.length)root.append(el('pre',body||'不可用 / unavailable'))}
 else if(key==='MEMORY'){root.append(dataTable(['字段','Guest 数值'],body.split('\n').filter(Boolean).map(line=>{const i=line.indexOf(':');return [line.slice(0,i),line.slice(i+1).trim()]})))}
 else root.append(el('pre',body||'不可用 / unavailable'))
 }
}
export function renderSamples(root:HTMLElement,rows:Awaited<ReturnType<typeof samples>>){
 root.replaceChildren();const base=rows[0].time;const h=el('h3','调度采样 · 每约 200 ms（不是完整上下文切换跟踪）');root.append(h);const track=el('div');track.className='sample-track';
 for(const r of rows){const col=el('div');col.dataset.state=r.state;col.append(el('strong',r.state),el('small',Math.round((r.time-base)*1000)+' ms'),el('small','CPU ticks '+(r.user+r.system)));track.append(col)}root.append(track)
}
