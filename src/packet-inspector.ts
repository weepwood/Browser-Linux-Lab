import {decodePcap} from './pcap';
type Capture={node:string;data:Uint8Array};
type Field={name:string;value:string;start:number;length:number};
type Packet={node:string;time:number;bytes:Uint8Array;label:string;fields:Field[];tcp?:{src:string;dst:string;seq:number;flags:number;payload:Uint8Array;complete:boolean}};
export function packets(captures:Capture[]):Packet[]{
 return captures.flatMap(c=>{
 const decoded=decodePcap(c.data),v=new DataView(c.data.buffer,c.data.byteOffset,c.data.byteLength),magic=v.getUint32(0),le=magic===0xd4c3b2a1||magic===0x4d3cb2a1,link=v.getUint32(20,le);let p=24;
 return decoded.map(d=>{const n=v.getUint32(p+8,le),orig=v.getUint32(p+12,le);p+=16;const bytes=c.data.slice(p,p+n);p+=n;const fields:Field[]=[],add=(name:string,value:string|number,start:number,length:number)=>fields.push({name,value:String(value),start,length});let tcp:Packet['tcp'];
 const off=link===1?14:link===113?16:link===276?20:0;const protoAt=link===1?12:link===113?14:link===276?0:-1;
 if(off&&bytes.length>=off){const data=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);add('Link header',link,0,off);
 if(protoAt>=0&&data.getUint16(protoAt)===0x800&&bytes.length>=off+20&&(bytes[off]>>4)===4){const ihl=(bytes[off]&15)*4,total=data.getUint16(off+2),frag=data.getUint16(off+6),addr=(i:number)=>Array.from(bytes.slice(off+i,off+i+4)).join('.');
 if(ihl>=20&&total>=ihl&&bytes.length>=off+ihl){add('IPv4 version / IHL',ihl,off,1);add('IPv4 total length',total,off+2,2);add('IPv4 identification',data.getUint16(off+4),off+4,2);add('IPv4 fragment bits',frag,off+6,2);add('IPv4 TTL',bytes[off+8],off+8,1);add('IPv4 protocol',bytes[off+9],off+9,1);add('IPv4 checksum',data.getUint16(off+10).toString(16),off+10,2);add('IPv4 source',addr(12),off+12,4);add('IPv4 destination',addr(16),off+16,4);const t=off+ihl,end=Math.min(bytes.length,off+total);
 if(bytes[off+9]===6&&!(frag&0x3fff)&&end>=t+20){const h=(bytes[t+12]>>4)*4;if(h>=20&&t+h<=end){const src=addr(12)+':'+data.getUint16(t),dst=addr(16)+':'+data.getUint16(t+2);add('TCP source port',data.getUint16(t),t,2);add('TCP destination port',data.getUint16(t+2),t+2,2);add('TCP sequence',data.getUint32(t+4),t+4,4);add('TCP acknowledgement',data.getUint32(t+8),t+8,4);add('TCP header length',h,t+12,1);add('TCP flags','0x'+bytes[t+13].toString(16),t+13,1);add('TCP window',data.getUint16(t+14),t+14,2);add('TCP payload',end-t-h,t+h,end-t-h);tcp={src,dst,seq:data.getUint32(t+4),flags:bytes[t+13],payload:bytes.slice(t+h,end),complete:bytes.length>=off+total&&n===orig}}}
 else if(bytes[off+9]===1&&!(frag&0x3fff)&&end>=t+8){add('ICMP type',bytes[t],t,1);add('ICMP code',bytes[t+1],t+1,1);add('ICMP identifier',data.getUint16(t+4),t+4,2);add('ICMP sequence',data.getUint16(t+6),t+6,2)}
 }}}
 return {node:c.node,time:d.time,bytes,label:d.label,fields,tcp};
 })}).sort((a,b)=>a.time-b.time)
}
// One capture node and one directional tuple: no cross-node double counting.
// Reassembly is bounded, refuses truncated/conflicting data, reports gaps.
export function reassemble(list:Packet[],selected:Packet){
 const t=selected.tcp;if(!t)return '非 TCP 报文';
 const flow=list.filter(p=>p.node===selected.node&&p.tcp?.src===t.src&&p.tcp.dst===t.dst).map(p=>p.tcp!);
 const syn=flow.find(x=>x.flags&2);if(!syn)return '缺少 SYN，无法确定连接起点';if(new Set(flow.filter(x=>x.flags&2).map(x=>x.seq)).size!==1)return '同一方向存在多个 SYN 起点，拒绝混合连接';
 const origin=(syn.seq+1)>>>0,bytes=new Map<number,number>();let truncated=false;
 for(const seg of flow){if(!seg.complete)truncated=true;const offset=((seg.seq+((seg.flags&2)?1:0)-origin)>>>0);if(seg.payload.length&&offset+seg.payload.length>65536)return '超出 64 KiB 重组预算';
 for(const [i,b] of seg.payload.entries()){const at=offset+i;if(bytes.has(at)&&bytes.get(at)!==b)return '重叠数据冲突';bytes.set(at,b)}}
 const max=Math.max(-1,...bytes.keys()),out=new Uint8Array(max+1);for(let i=0;i<=max;i++){if(!bytes.has(i))return '捕获存在缺口，不能完整重组';out[i]=bytes.get(i)!}
 return (truncated?'截断捕获；仅已见连续数据：':'已捕获连续字节：')+out.length+' B\n'+new TextDecoder().decode(out)+'\n（单节点单方向；未证明连接全部数据已捕获）'
}
export function renderInspector(root:HTMLElement,captures:Capture[]){
 const list=packets(captures);root.replaceChildren();const heading=document.createElement('h3');heading.textContent='协议分析器';const filter=document.createElement('input');filter.placeholder='过滤节点 / 协议 / 地址 / 标志';filter.setAttribute('aria-label','过滤数据包');const rows=document.createElement('div');rows.className='packet-list';const details=document.createElement('div');details.className='packet-details';const tree=document.createElement('div'),hex=document.createElement('pre'),flow=document.createElement('pre');details.append(tree,hex,flow);root.append(heading,filter,rows,details);
 const show=(p:Packet)=>{details.querySelector('.connection-timeline')?.remove();tree.replaceChildren();const h=document.createElement('strong');h.textContent=p.node+' · '+p.label;tree.append(h);const draw=(field?:Field)=>{hex.replaceChildren();for(let i=0;i<p.bytes.length;i+=16){hex.append(document.createTextNode(i.toString(16).padStart(4,'0')+'  '));for(let j=i;j<Math.min(i+16,p.bytes.length);j++){const span=document.createElement('span');span.textContent=p.bytes[j].toString(16).padStart(2,'0')+' ';if(field&&j>=field.start&&j<field.start+field.length)span.className='byte-selected';hex.append(span)}hex.append('\n')}};
 const groups=new Map<string,HTMLDetailsElement>();for(const f of p.fields){const name=f.name.split(' ')[0];let group=groups.get(name);if(!group){group=document.createElement('details');group.open=true;const title=document.createElement('summary');title.textContent=name;group.append(title);groups.set(name,group);tree.append(group)}const b=document.createElement('button');b.className='packet-field';b.textContent=f.name+' · '+f.value;b.onclick=()=>draw(f);group.append(b)}draw();flow.textContent=reassemble(list,p);
 if(p.tcp){const t=p.tcp;const connection=list.filter(q=>q.node===p.node&&q.tcp&&((q.tcp.src===t.src&&q.tcp.dst===t.dst)||(q.tcp.src===t.dst&&q.tcp.dst===t.src)));const base=connection[0].time;const timeline=document.createElement('div');timeline.className='connection-timeline';const title=document.createElement('strong');title.textContent='同节点连接报文时序 · '+p.node;timeline.append(title);for(const q of connection){const b=document.createElement('div');b.textContent=(q.time-base).toFixed(3)+' ms · '+(q.tcp!.src===t.src?'→':'←')+' '+q.label.split(' · TCP ').pop();timeline.append(b)}flow.append('\n');flow.after(timeline)}};
 const render=()=>{rows.replaceChildren();const q=filter.value.toLowerCase();for(const [i,p] of list.entries()){if(!(p.node+' '+p.label).toLowerCase().includes(q))continue;const b=document.createElement('button');b.className='packet-row';b.dataset.packet=String(i);b.textContent=(p.time-(list[0]?.time??p.time)).toFixed(3)+' ms · '+p.node+' · '+p.label;b.onclick=()=>{for(const x of rows.children)x.removeAttribute('aria-current');b.setAttribute('aria-current','true');show(p)};rows.append(b)}if(!rows.children.length)details.hidden=true;else{details.hidden=false;(rows.firstElementChild as HTMLButtonElement).click()}};
 filter.oninput=render;render()
}
