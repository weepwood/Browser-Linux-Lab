import type {Runtime} from './runtime';
export type Topology={nodes:string[];links:{a:string;b:string;subnet:number}[];routes:{node:string;subnet:number;via:string}[];ping:{from:string;to:string}};
export const example:Topology={nodes:['client','router','server'],links:[{a:'client',b:'router',subnet:1},{a:'router',b:'server',subnet:2}],routes:[{node:'client',subnet:2,via:'10.79.1.2'},{node:'server',subnet:1,via:'10.79.2.1'}],ping:{from:'client',to:'10.79.2.2'}};
export function validateTopology(input:unknown):Topology{
 const t=input as Topology;if(!t||!Array.isArray(t.nodes)||!Array.isArray(t.links)||!Array.isArray(t.routes)||!t.ping)throw Error('Invalid topology');
 if(t.nodes.length<2||t.nodes.length>6||new Set(t.nodes).size!==t.nodes.length||!t.nodes.every(n=>typeof n==='string'&&/^[a-z][a-z0-9]{0,9}$/.test(n)))throw Error('2–6 unique node names required');
 if(t.links.length<1||t.links.length>8||new Set(t.links.map(l=>l.subnet)).size!==t.links.length)throw Error('1–8 distinct links required');
 const addresses=new Map<string,Set<string>>(t.nodes.map(n=>[n,new Set()]));
 for(const l of t.links){if(!addresses.has(l.a)||!addresses.has(l.b)||l.a===l.b||!Number.isInteger(l.subnet)||l.subnet<1||l.subnet>254)throw Error('Invalid link');addresses.get(l.a)!.add('10.79.'+l.subnet+'.1');addresses.get(l.b)!.add('10.79.'+l.subnet+'.2')}
 if(t.routes.length>20)throw Error('Too many routes');
 for(const r of t.routes){if(!addresses.has(r.node)||!t.links.some(l=>l.subnet===r.subnet)||!t.links.some(l=>(l.a===r.node&&r.via==='10.79.'+l.subnet+'.2')||(l.b===r.node&&r.via==='10.79.'+l.subnet+'.1')))throw Error('Route must use a directly connected peer')}
 if(!addresses.has(t.ping.from)||![...addresses.values()].some(a=>a.has(t.ping.to)))throw Error('Ping target must be an address in this topology');
 return t
}
export async function runTopology(runtime:Runtime,t:Topology){
 runtime.assertWritable();t=validateTopology(t);
 // All operations occur under a disposable outer netns. No changes to Guest default netns.
 const script=['set -eu','pids=""','cleanup(){ for p in $pids; do kill "$p" 2>/dev/null || true; done; wait 2>/dev/null || true; }','trap cleanup EXIT INT TERM','ip link set lo up'];
 for(const [i] of t.nodes.entries())script.push('unshare -n sleep 45 &','p'+i+'=$!','pids="$pids $p'+i+'"');
 script.push('sleep 0.2','outer=$(readlink /proc/self/ns/net)','seen="$outer"');
 for(const [i] of t.nodes.entries())script.push('ns=$(readlink /proc/"$p'+i+'"/ns/net)','case " $seen " in *" $ns "*) echo namespace-not-isolated >&2; exit 1;; esac','seen="$seen $ns"');
 const ns=(n:string,cmd:string)=>'nsenter -t "$p'+t.nodes.indexOf(n)+'" -n '+cmd;
 for(const n of t.nodes)script.push(ns(n,'ip link set lo up'),ns(n,'sysctl -q -w net.ipv4.ip_forward=1'));
 for(const [i,l] of t.links.entries()){
  // iproute2 supports named peer explicitly; require it rather than BusyBox guessing.
  script.push('ip link add blla'+i+' type veth peer name bllb'+i,'ip link set blla'+i+' netns "$p'+t.nodes.indexOf(l.a)+'"','ip link set bllb'+i+' netns "$p'+t.nodes.indexOf(l.b)+'"',ns(l.a,'ip addr add 10.79.'+l.subnet+'.1/24 dev blla'+i),ns(l.b,'ip addr add 10.79.'+l.subnet+'.2/24 dev bllb'+i),ns(l.a,'ip link set blla'+i+' up'),ns(l.b,'ip link set bllb'+i+' up'))
 }
 for(const r of t.routes)script.push(ns(r.node,'ip route add 10.79.'+r.subnet+'.0/24 via '+r.via));
 for(const n of t.nodes)script.push('echo "NODE '+n+'"',ns(n,'ip addr show'),ns(n,'ip route show'),'echo ROUTE_LOOKUP_'+n,ns(n,'ip route get '+t.ping.to)+' || true');
 const from=t.ping.from;
 script.push('cap=$(mktemp /tmp/bll-pcap.XXXXXX)','trap \'rm -f "$cap"; cleanup\' EXIT INT TERM',ns(from,'timeout 8 tcpdump -U -i any -c 2 -w "$cap" icmp')+' >/dev/null 2>&1 &','capture=$!','sleep 0.4',ns(from,'ping -c 1 -W 2 '+t.ping.to),'wait "$capture"','echo PCAP_BEGIN','base64 "$cap"','echo PCAP_END');
 const r=await runtime.exec('unshare',['-n','sh','-c',script.join('\n')],{timeout:20000,maxBuffer:256*1024});if(r.exitCode!==0)throw Error(r.stderr+'\n'+r.stdout);
 const m=r.stdout.match(/PCAP_BEGIN\n([\s\S]*?)\nPCAP_END/);if(!m)throw Error('Capture missing');const data=Uint8Array.from(atob(m[1].replace(/\s/g,'')),c=>c.charCodeAt(0));return {output:r.stdout.replace(m[0],'PCAP: '+data.length+' bytes'),data}
}
