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
export async function runTopology(runtime:Runtime,t:Topology,protocol:"icmp"|"tcp"="icmp"){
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
 const target=t.links.find(l=>t.ping.to==='10.79.'+l.subnet+'.1'||t.ping.to==='10.79.'+l.subnet+'.2')!;
 const destination=t.ping.to.endsWith('.1')?target.a:target.b;
 script.push('cap=$(mktemp -d /tmp/bll-pcap.XXXXXX)','trap \'cleanup; rm -rf "$cap"\' EXIT INT TERM');
 for(const [i,n] of t.nodes.entries())script.push(ns(n,'timeout 5 tcpdump -U -s 128 -i any -c 40 -w "$cap/'+i+'" '+(protocol==='tcp'?'ip':'icmp'))+' >"$cap/log'+i+'" 2>&1 &','c'+i+'=$!','pids="$pids $c'+i+'"');
 // Verify every collector has opened its interface before sending traffic.
 for(const [i] of t.nodes.entries())script.push('for attempt in 1 2 3 4 5 6 7 8 9 10; do grep -q "listening on" "$cap/log'+i+'" && break; sleep 0.1; done','grep -q "listening on" "$cap/log'+i+'"');
 if(protocol==='icmp')script.push(ns(from,'ping -c 1 -W 2 '+t.ping.to));
 else{
  const server="import socket,time; s=socket.socket(); s.setsockopt(socket.SOL_SOCKET,socket.SO_REUSEADDR,1); s.bind(('"+t.ping.to+"',18762)); s.listen(1); s.settimeout(3); c,a=s.accept(); c.settimeout(3); c.sendall(c.recv(64)); time.sleep(0.6); c.close(); s.close()";
  const client="import socket,time; s=socket.create_connection(('"+t.ping.to+"',18762),2); s.sendall(b'lab'); assert s.recv(64)==b'lab'; time.sleep(0.4); s.close(); print('TCP_ECHO_OK')";
  script.push(ns(destination,'timeout 5 python3 -c "'+server+'"')+' &','server=$!','pids="$pids $server"','sleep 0.4',ns(destination,'ss -ltn'),'echo TCP_LISTEN_SNAPSHOT',ns(from,'timeout 4 python3 -c "'+client+'"')+' &','client=$!','pids="$pids $client"','sleep 0.2','echo TCP_ESTABLISHED_SNAPSHOT',ns(from,'ss -tn'),ns(destination,'ss -tn'),'wait "$client"','wait "$server"');
 }
 for(const [i,n] of t.nodes.entries())script.push('wait "$c'+i+'" || test "$?" = 124','cat "$cap/log'+i+'"','echo PCAP_NODE_'+n,'base64 "$cap/'+i+'"','echo PCAP_NODE_END');
 const r=await runtime.exec('unshare',['-n','sh','-c',script.join('\n')],{timeout:25000,maxBuffer:256*1024});if(r.exitCode!==0)throw Error(r.stderr+'\n'+r.stdout);
 const captures=[...r.stdout.matchAll(/^PCAP_NODE_([a-z][a-z0-9]*)\n([\s\S]*?)\nPCAP_NODE_END$/gm)].map(m=>({node:m[1],data:Uint8Array.from(atob(m[2].replace(/\s/g,'')),c=>c.charCodeAt(0))}));
 if(captures.length!==t.nodes.length)throw Error('Capture missing');const data=captures.find(c=>c.node===from)!.data;
 return {output:r.stdout.replace(/^PCAP_NODE_([a-z][a-z0-9]*)\n([\s\S]*?)\nPCAP_NODE_END$/gm,(_,n)=>n+': PCAP captured'),data,captures}
}
