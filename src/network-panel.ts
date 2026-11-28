import type {Runtime} from './runtime';
export async function networkSnapshot(runtime:Runtime){
 if(runtime.phase!=='ready'||runtime.diskError)throw Error('Start a healthy Guest first');
 const sections=await Promise.all([['Interfaces','ip',['addr','show']],['Routes','ip',['route','show']],['Network namespace','readlink',['/proc/self/ns/net']],['Socket table','cat',['/proc/net/tcp','/proc/net/udp']]].map(async ([label,cmd,args])=>{
  const r=await runtime.exec(cmd as string,args as string[],{timeout:5000});return {label:label as string,text:r.exitCode===0?r.stdout:'Unavailable: '+(r.stderr||r.exitCode)}
 }));
 return sections
}
export function decodePacket(hex:string){
 if(!/^(?:[0-9a-f]{2})+$/i.test(hex)||hex.length>3000)throw Error('Invalid packet bytes');
 const b=Uint8Array.from(hex.match(/../g)!,x=>parseInt(x,16));if(b.length<20||b[0]>>4!==4)throw Error('Expected IPv4');
 const n=(b[0]&15)*4,v=new DataView(b.buffer),len=v.getUint16(2);
 if(n<20||len<n||len>b.length)throw Error('Truncated IPv4 packet');
 const addr=(i:number)=>Array.from(b.slice(i,i+4)).join('.');
 const fragment=v.getUint16(6)&0x3fff;
 const protocol=b[9];let transport='Protocol '+protocol,payload='';
 if(protocol===17&&!fragment&&len>=n+8){const u=v.getUint16(n+4);if(u<8||n+u>len)throw Error('Invalid UDP length');transport='UDP '+v.getUint16(n)+' → '+v.getUint16(n+2);payload=new TextDecoder().decode(b.slice(n+8,n+u))}
 return {source:addr(12),destination:addr(16),transport,payload,length:len,hex};
}
export function renderCapture(output:string,root:HTMLElement){
 const m=output.match(/^PACKET_HEX=([0-9a-f]+)$/im);if(!m)return false;
 const p=decodePacket(m[1]);root.replaceChildren();const row=document.createElement('div');row.className='network-path';
 for(const label of [p.source,p.transport,p.destination]){const cell=document.createElement('span');cell.textContent=label;row.append(cell)}
 const info=document.createElement('pre');info.textContent='Captured Guest IPv4 packet · '+p.length+' bytes\nPayload: '+p.payload+'\n'+p.hex.match(/../g)!.join(' ');root.append(row,info);return true
}
export function renderVethTopology(output:string,root:HTMLElement){
 const routes=[...output.matchAll(/^([0-9.]+\/\d+) dev ([a-zA-Z0-9_.-]+) scope link\s+src ([0-9.]+)\s*$/gm)];
 if(routes.length!==2||routes[0][1]!==routes[1][1]||!output.includes('veth-route=ok')||!/1 packets transmitted, 1 packets received/.test(output))return false;
 root.replaceChildren();
 const row=document.createElement('div');row.className='network-path';
 for(const [i,r] of routes.entries()){if(i){const edge=document.createElement('span');edge.textContent='veth ↔ ICMP';row.append(edge)}const node=document.createElement('span');node.textContent='Namespace '+(i+1)+' · '+r[2]+' · '+r[3];row.append(node)}
 const desc=document.createElement('p');desc.textContent='Observed connected route: '+routes[0][1]+' · ICMP 1 sent / 1 received. Temporary interfaces removed when experiment exits.';root.append(row,desc);return true
}
