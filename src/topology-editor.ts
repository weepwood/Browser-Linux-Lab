import {tr,chinese} from './i18n';
import {example,validateTopology,type Topology} from './topology';
const ns='http://www.w3.org/2000/svg';
const svg=<K extends keyof SVGElementTagNameMap>(tag:K,attrs:Record<string,string|number>)=>{const el=document.createElementNS(ns,tag);for(const [k,v] of Object.entries(attrs))el.setAttribute(k,String(v));return el};
const layout=new Map<string,{x:number;y:number}>();
export function topologyGraph(t:Topology,root:HTMLElement,observed:false|'icmp'|'tcp'=false){
 root.replaceChildren();const label=document.createElement('p');label.className='muted';label.textContent=observed==='tcp'?(chinese?'已执行拓扑 · TCP 捕获结果见协议分析':'Executed topology · TCP evidence in packet analysis'):tr(observed?'Observed experiment configuration · routes and ICMP verified':'Draft topology · not yet executed');root.append(label);
 const image=svg('svg',{viewBox:'0 0 680 240',role:'img','aria-label':'Network topology'});
 const pos=new Map(t.nodes.map((n,i)=>{const angle=-Math.PI/2+i*2*Math.PI/t.nodes.length;return [n,layout.get(n)??{x:340+240*Math.cos(angle),y:120+75*Math.sin(angle)}]}));
 const edges:{link:Topology['links'][number];line:SVGLineElement;rect:SVGRectElement;text:SVGTextElement}[]=[];
 const groups=new Map<string,SVGGElement>();
 function draw(){for(const e of edges){const a=pos.get(e.link.a)!,b=pos.get(e.link.b)!,x=(a.x+b.x)/2,y=(a.y+b.y)/2;for(const [k,v] of Object.entries({x1:a.x,y1:a.y,x2:b.x,y2:b.y}))e.line.setAttribute(k,String(v));e.rect.setAttribute('x',String(x-56));e.rect.setAttribute('y',String(y-11));e.text.setAttribute('x',String(x));e.text.setAttribute('y',String(y+4))}for(const [name,g] of groups){const p=pos.get(name)!;g.setAttribute('transform','translate('+p.x+' '+p.y+')')}}
 for(const link of t.links){const line=svg('line',{stroke:'currentColor','stroke-opacity':'.45','stroke-width':1.5}),rect=svg('rect',{width:112,height:22,rx:5,fill:'var(--surface)',stroke:'var(--line)'}),text=svg('text',{'text-anchor':'middle',fill:'var(--text)','font-size':11});text.textContent='10.79.'+link.subnet+'.0/24';image.append(line,rect,text);edges.push({link,line,rect,text})}
 for(const name of t.nodes){const g=svg('g',{'data-node':name}),box=svg('rect',{x:-50,y:-20,width:100,height:40,rx:8,fill:'var(--surface)',stroke:'var(--accent)'}),text=svg('text',{x:0,y:4,'text-anchor':'middle',fill:'var(--text)','font-size':13});text.textContent=name;g.append(box,text);image.append(g);groups.set(name,g);
 if(!observed){g.setAttribute('tabindex','0');g.setAttribute('aria-label',name+' · drag or arrow keys');g.classList.add('topology-node');
 const move=(x:number,y:number)=>{const p={x:Math.max(55,Math.min(625,x)),y:Math.max(24,Math.min(216,y))};pos.set(name,p);layout.set(name,p);draw()};
 let pointer:number|undefined;g.addEventListener('pointerdown',e=>{pointer=e.pointerId;g.setPointerCapture(e.pointerId);e.preventDefault()});g.addEventListener('pointermove',e=>{if(pointer!==e.pointerId)return;const matrix=image.getScreenCTM();if(matrix){const p=new DOMPoint(e.clientX,e.clientY).matrixTransform(matrix.inverse());move(p.x,p.y)}});for(const event of ['pointerup','pointercancel','lostpointercapture'])g.addEventListener(event,()=>pointer=undefined);
 g.addEventListener('keydown',e=>{const p=pos.get(name)!;const delta:Record<string,number[]>={ArrowLeft:[-10,0],ArrowRight:[10,0],ArrowUp:[0,-10],ArrowDown:[0,10]};const d=delta[e.key];if(d){e.preventDefault();move(p.x+d[0],p.y+d[1])}})
 }}
 draw();
 if(observed==='icmp'){const target=t.links.find(l=>t.ping.to==='10.79.'+l.subnet+'.1'||t.ping.to==='10.79.'+l.subnet+'.2');const destination=target&&(t.ping.to.endsWith('.1')?target.a:target.b);const a=pos.get(t.ping.from),b=destination&&pos.get(destination);
 if(a&&b){const note=document.createElement('p');note.className='muted';note.textContent='ICMP 请求/应答端点示意 · 捕获于源节点，不代表逐跳抓包';root.append(note);
 const path=svg('path',{d:'M '+a.x+' '+a.y+' Q 340 30 '+b.x+' '+b.y,fill:'none',stroke:'var(--accent)','stroke-dasharray':'5 4','stroke-opacity':'.7'});image.append(path);
 if(!matchMedia('(prefers-reduced-motion: reduce)').matches){const dot=svg('circle',{r:5,fill:'var(--accent)'}),motion=svg('animateMotion',{dur:'1.5s',path:path.getAttribute('d')!,repeatCount:1,fill:'freeze'});dot.append(motion);image.append(dot)}
 }}

 root.append(image)
}
export function bindTopologyEditor(root:HTMLElement,input:HTMLTextAreaElement){
 const read=()=>{if(input.value.length>16384)throw Error('Topology exceeds 16 KiB');return validateTopology(JSON.parse(input.value))};
 function write(t:Topology){if(input.disabled)throw Error('Experiment running; topology is locked');input.value=JSON.stringify(t,null,2);render()}
 function render(){
  root.replaceChildren();let t:Topology;try{t=read()}catch(e){const error=document.createElement('p');error.textContent='Invalid draft: '+String(e);root.append(error);return}
  const graph=document.createElement('div');topologyGraph(t,graph);root.append(graph);
  const controls=document.createElement('div');controls.className='topology-controls';
  const field=(label:string,type:'input'|'select',values:string[]=[])=>{
   const wrap=document.createElement('label');wrap.textContent=tr(label)+' ';const el=document.createElement(type);if(el instanceof HTMLSelectElement)for(const v of values){const option=document.createElement('option');option.value=v;option.textContent=v;el.append(option)}wrap.append(el);controls.append(wrap);return el
  };
  const action=(name:string,fn:()=>void)=>{const b=document.createElement('button');b.type='button';b.textContent=tr(name);b.onclick=()=>{try{fn()}catch(e){error.textContent=String(e)}};controls.append(b)};
  const error=document.createElement('p');error.setAttribute('role','status');
  const node=field('Node name','input') as HTMLInputElement;node.maxLength=10;action('Add node',()=>{if(!/^[a-z][a-z0-9]{0,9}$/.test(node.value)||t.nodes.includes(node.value)||t.nodes.length>=6)throw Error('Invalid or duplicate node');t.nodes.push(node.value);write(t)});
  const a=field('Link A','select',t.nodes),b=field('Link B','select',t.nodes);b.value=t.nodes[1];const subnet=field('Subnet number','input');subnet.value=String(Array.from({length:254},(_,i)=>i+1).find(n=>!t.links.some(l=>l.subnet===n))??1);
  action('Add link',()=>{t.links.push({a:a.value,b:b.value,subnet:Number(subnet.value)});write(validateTopology(t))});
  const routeNode=field('Route node','select',t.nodes),routeSubnet=field('Destination subnet','select',t.links.map(l=>String(l.subnet))),via=field('Via peer','input');
  action('Add route',()=>{t.routes.push({node:routeNode.value,subnet:Number(routeSubnet.value),via:via.value});write(validateTopology(t))});
  const targets=t.links.flatMap(l=>['10.79.'+l.subnet+'.1','10.79.'+l.subnet+'.2']),from=field('Ping source','select',t.nodes),to=field('Ping destination','select',targets);from.value=t.ping.from;to.value=t.ping.to;
  action('Set ping',()=>{t.ping={from:from.value,to:to.value};write(validateTopology(t))});
  const list=document.createElement('div');list.className='topology-controls';
  for(const [i,l] of t.links.entries()){const button=document.createElement('button');button.textContent=(chinese?'移除 ':'Remove ')+l.a+' ↔ '+l.b+' / '+l.subnet;button.onclick=()=>{try{const copy=structuredClone(t);copy.links.splice(i,1);copy.routes=copy.routes.filter(r=>r.subnet!==l.subnet&&!r.via.startsWith('10.79.'+l.subnet+'.'));if(!copy.links.some(x=>copy.ping.to.startsWith('10.79.'+x.subnet+'.')))copy.ping.to='10.79.'+copy.links[0]?.subnet+'.2';write(validateTopology(copy))}catch(e){error.textContent=String(e)}};list.append(button)}
  for(const [i,r] of t.routes.entries()){const button=document.createElement('button');button.textContent=(chinese?'移除路由 ':'Remove route ')+r.node+' → '+r.subnet;button.onclick=()=>{const copy=structuredClone(t);copy.routes.splice(i,1);write(validateTopology(copy))};list.append(button)}
  const removeNode=document.createElement('select');for(const n of t.nodes){const o=document.createElement('option');o.value=n;o.textContent=n;removeNode.append(o)}removeNode.setAttribute('aria-label',tr('Node to remove'));list.append(removeNode);const rm=document.createElement('button');rm.textContent=tr('Remove node');rm.onclick=()=>{try{const copy=structuredClone(t),n=removeNode.value;if(copy.links.some(l=>l.a===n||l.b===n))throw Error('Remove connected links first');copy.nodes=copy.nodes.filter(x=>x!==n);copy.routes=copy.routes.filter(r=>r.node!==n);if(copy.ping.from===n)copy.ping.from=copy.nodes[0];write(validateTopology(copy))}catch(e){error.textContent=String(e)}};list.append(rm);
  const reset=document.createElement('button');reset.textContent=tr('Reset example');reset.onclick=()=>write(structuredClone(example));list.append(reset);
  root.append(controls,list,error)
 }
 input.addEventListener('change',render);render()
}
