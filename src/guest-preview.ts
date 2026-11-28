import type {Runtime} from './runtime';
// Only an explicit GET to the current Guest loopback via SDK; never window.fetch.
export async function previewGuest(runtime:Runtime,port:number,path:string,frame:HTMLIFrameElement,output:HTMLElement){
 if(runtime.phase!=='ready'||runtime.diskError||!runtime.kernel)throw Error('Healthy Guest required');
 if(!Number.isInteger(port)||port<1024||port>65535||!path.startsWith('/')||path.startsWith('//')||path.length>512||/[\x00-\x20\\]/.test(path))throw Error('Invalid Guest port or path');
 const vm=runtime.kernel,signal=AbortSignal.timeout(10000),url=new URL('http://127.0.0.1:'+port+path);
 if(url.hostname!=='127.0.0.1'||Number(url.port)!==port)throw Error('Only Guest loopback is permitted');
 const response=await vm.fetch(url,{method:'GET',signal,redirect:'manual',credentials:'omit'});
 const reader=response.body?.getReader();let total=0;const chunks:Uint8Array[]=[];
 try{if(reader)while(true){const {done,value}=await reader.read();if(done)break;total+=value.length;if(total>256*1024)throw Error('Response exceeds 256 KiB');chunks.push(value)}}finally{await reader?.cancel().catch(()=>{})}
 if(runtime.kernel!==vm||runtime.phase!=='ready'||runtime.diskError)throw Error('Guest session changed');
 const data=new Uint8Array(total);let offset=0;for(const c of chunks){data.set(c,offset);offset+=c.length}const body=new TextDecoder().decode(data);
 output.textContent='HTTP '+response.status+' · '+(response.headers.get('content-type')??'unknown')+' · '+total+' bytes\n'+body;
 // Inert template parsing; whitelist only text and structural elements. No URL attributes,
 // scripts, styles, forms, SVG, embeds, meta or resource loading survive.
 const template=document.createElement('template');template.innerHTML=body;
 const safe=document.createElement('div'),allowed=new Set(['DIV','SECTION','ARTICLE','MAIN','HEADER','FOOTER','H1','H2','H3','H4','P','UL','OL','LI','PRE','CODE','B','STRONG','EM','I','SPAN','TABLE','THEAD','TBODY','TR','TD','TH','HR','BR']);
 let count=0;
 function visit(node:Node,parent:HTMLElement,depth=0){if(++count>5000||depth>40)return;if(node.nodeType===Node.TEXT_NODE){parent.append(document.createTextNode(node.textContent??''));return}if(!(node instanceof Element)||!allowed.has(node.tagName))return;const el=document.createElement(node.tagName.toLowerCase());parent.append(el);for(const child of node.childNodes)visit(child,el,depth+1)}
 if((response.headers.get('content-type')??'').includes('text/html')&&response.status>=200&&response.status<300){for(const child of template.content.childNodes)visit(child,safe)}else{const pre=document.createElement('pre');pre.textContent=body;safe.append(pre)}
 frame.srcdoc='<!doctype html><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'; base-uri \'none\'; form-action \'none\'"><style>body{font:15px system-ui;padding:20px;overflow-wrap:anywhere}pre{white-space:pre-wrap}</style>'+safe.innerHTML;
}

/** Explicit, managed, temporary sample server. No disk writes or host listeners. */
export class DemoServer{
 private abort?:AbortController;
 private task?:Promise<unknown>;
 private owner?:Runtime['kernel'];
 async start(runtime:Runtime,port:number){
  runtime.assertWritable();if(!Number.isInteger(port)||port<1024||port>65535)throw Error('Invalid port');
  await this.stop();
  const owner=runtime.kernel;if(!owner)throw Error('Guest stopped');
  const marker=crypto.randomUUID();
  const controller=new AbortController();this.abort=controller;this.owner=owner;
  const code=`from http.server import BaseHTTPRequestHandler
from socketserver import TCPServer
class Handler(BaseHTTPRequestHandler):
 def do_GET(self):
  body=b'<h1>Guest HTTP OK</h1><p>Python server running inside Linux.</p><script>/* inert in preview */</script>'
  self.send_response(200)
  self.send_header('Content-Type','text/html; charset=utf-8')
  self.send_header('Content-Length',str(len(body)))
  self.send_header('X-BLL-Demo',__import__('sys').argv[2])
  self.end_headers()
  self.wfile.write(body)
TCPServer(('127.0.0.1', int(__import__('sys').argv[1])),Handler).serve_forever()`;
  let ended=false;
  const task=runtime.exec('python3',['-u','-c',code,String(port),marker],{signal:controller.signal,timeout:300000,maxBuffer:64*1024}).then(r=>{ended=true;if(!controller.signal.aborted)throw Error(r.stderr||'Demo server exited')});
  this.task=task;void task.catch(()=>{});
  try{for(let i=0;i<50;i++){if(ended)await task;if(runtime.kernel!==owner||runtime.diskError)throw Error('Guest changed');
   try{const r=await owner.fetch('http://127.0.0.1:'+port+'/',{signal:AbortSignal.timeout(500)});await r.body?.cancel();if(r.status===200&&r.headers.get('X-BLL-Demo')===marker)return}catch{}
   await new Promise(r=>setTimeout(r,150))}
   throw Error('Demo server did not become ready')
  }catch(e){await this.stop();throw e}
 }
 async stop(){const task=this.task;this.abort?.abort();this.abort=undefined;this.task=undefined;this.owner=undefined;await task?.catch(()=>{})}
}
