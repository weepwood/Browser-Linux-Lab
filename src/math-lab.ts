import {metrics,dataTable} from './workbench-components';
import type {Runtime} from './runtime';
const source=String.raw`import sys,json,math,random,heapq
kind=sys.argv[1];n=int(sys.argv[2])
if not 1<=n<=128:raise ValueError('bounds')
if kind=='integral':
 f=lambda x:math.exp(-x*x)
 exact=math.sqrt(math.pi)/2*math.erf(1)
 h=1/n;v=h*(0.5*f(0)+sum(f(i*h) for i in range(1,n))+0.5*f(1))
 print(json.dumps({'value':v,'reference':exact,'error':abs(v-exact),'series':[[i*h,f(i*h)] for i in range(n+1)]}))
elif kind=='probability':
 rng=random.Random(123);count=0;series=[]
 for i in range(1,n*100+1):
  count+=rng.random()<0.5
  if i%100==0:series.append([i,count/i])
 print(json.dumps({'value':count/(n*100),'reference':0.5,'error':abs(count/(n*100)-0.5),'series':series,'standard_error':math.sqrt(.25/(n*100))}))
elif kind=='graph':
 # weighted undirected path with deterministic additional edges
 edges=[[] for _ in range(n)]
 for i in range(n):
  for step in [1,3]:
   if i+step<n:
    j=i+step;w=1 if step==1 else 2;edges[i].append((j,w));edges[j].append((i,w))
 dist=[math.inf]*n;dist[0]=0;q=[(0,0)];order=[]
 while q:
  d,u=heapq.heappop(q)
  if d!=dist[u]:continue
  order.append([u,d])
  for v,w in edges[u]:
   if d+w<dist[v]:dist[v]=d+w;heapq.heappush(q,(d+w,v))
 ref=2*((n-1)//3)+(n-1)%3;assert dist[-1]==ref
 print(json.dumps({'value':dist[-1],'reference':ref,'error':0,'series':order}))
elif kind=='dp':
 # minimum coin count for denominations 1,3,4; independent BFS reference
 dp=[0]+[n+1]*n
 for i in range(1,n+1):dp[i]=1+min(dp[i-c] for c in (1,3,4) if c<=i)
 frontier={0};seen={0};depth=0
 while n not in frontier:
  frontier={v+c for v in frontier for c in (1,3,4) if v+c<=n and v+c not in seen};seen|=frontier;depth+=1
 assert dp[n]==depth
 print(json.dumps({'value':dp[n],'reference':depth,'error':0,'series':list(enumerate(dp))}))
else:raise ValueError('kind')
`;
export async function mathLab(runtime:Runtime,kind:string,n:number){
 if(!['integral','probability','graph','dp'].includes(kind)||!Number.isInteger(n)||n<1||n>128)throw Error('Invalid experiment parameter');runtime.assertWritable();return JSON.parse(await runtime.checked('python3',['-c',source,kind,String(n)],{timeout:15000})) as {value:number;reference:number;error:number;series:number[][];standard_error?:number}
}
export const mathTheory:Record<string,string>={integral:'复合梯形公式 Tₙ=h[f(0)/2+Σf(ih)+f(1)/2]；对光滑函数全局误差 O(h²)。参考值使用 erf。',probability:'固定种子 Bernoulli(1/2)，样本均值估计 p；理论标准误 sqrt(p(1-p)/m)，单次误差并非置信区间。',graph:'非负边权 Dijkstra：取当前最小距离节点，松弛邻边。1 步边权 1，3 步边权 2；终点最短路与闭式公式对照。',dp:'零钱最少枚数：dp[0]=0，dp[x]=1+min(dp[x-c])，c∈{1,3,4}。使用独立 BFS 最短步数复算。'};
export function renderMath(root:HTMLElement,r:Awaited<ReturnType<typeof mathLab>>,prediction:number){
 if(![r.value,r.reference,r.error,prediction].every(Number.isFinite)||!r.series.length||r.series.length>129||r.series.some(p=>p.length!==2||!p.every(Number.isFinite)))throw Error('Invalid Guest data');
 root.replaceChildren();const summaryLine=document.createElement('p');summaryLine.className='result-summary';summaryLine.textContent='实测 '+r.value.toPrecision(8)+' · 参考 '+r.reference.toPrecision(8);root.append(summaryLine);root.append(metrics([['实测',r.value.toPrecision(8)],['参考',r.reference.toPrecision(8)],['实验误差',r.error.toPrecision(4)],['预测误差',Math.abs(prediction-r.value).toPrecision(4)],...(r.standard_error===undefined?[]:[['理论标准误',r.standard_error.toPrecision(4)] as const])]));
 const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('viewBox','0 0 640 180');svg.setAttribute('role','img');svg.setAttribute('aria-label','实际 Guest 数据曲线');
 const xs=r.series.map(p=>p[0]),ys=r.series.map(p=>p[1]),xmin=Math.min(...xs),xmax=Math.max(...xs),ymin=Math.min(0,...ys),ymax=Math.max(...ys);
 const node=(name:string,attrs:Record<string,string|number>,text?:string)=>{const el=document.createElementNS('http://www.w3.org/2000/svg',name);for(const [key,value] of Object.entries(attrs))el.setAttribute(key,String(value));if(text!==undefined)el.textContent=text;return el};
 const X=(x:number)=>58+(x-xmin)/(xmax-xmin||1)*552,Y=(y:number)=>148-(y-ymin)/(ymax-ymin||1)*125;
 for(let i=0;i<=4;i++){const y=ymin+(ymax-ymin)*i/4;svg.append(node('line',{x1:58,x2:610,y1:Y(y),y2:Y(y),stroke:'var(--line)'}),node('text',{x:49,y:Y(y)+4,'text-anchor':'end',fill:'var(--muted)','font-size':10},Number(y.toPrecision(3)).toString()))}
 for(let i=0;i<=4;i++){const x=xmin+(xmax-xmin)*i/4;svg.append(node('text',{x:X(x),y:165,'text-anchor':'middle',fill:'var(--muted)','font-size':10},Number(x.toPrecision(3)).toString()))}
 const line=document.createElementNS('http://www.w3.org/2000/svg','polyline');line.setAttribute('points',r.series.map(([x,y])=>X(x)+','+Y(y)).join(' '));line.setAttribute('fill','none');line.setAttribute('stroke','var(--accent)');line.setAttribute('stroke-width','2');svg.append(line);root.append(svg);
 const details=document.createElement('details'),summary=document.createElement('summary');summary.textContent='原始 Guest 数据（x, y）';details.append(summary);root.append(details);
 const table=dataTable(['x','y'],r.series.map(p=>p.map(v=>String(v))));details.append(table)
}
