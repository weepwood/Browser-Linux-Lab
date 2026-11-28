import {Terminal} from '@xterm/xterm';
import {FitAddon} from '@xterm/addon-fit';
import type {Pty} from 'unkernel/web';
import type {Runtime} from './runtime';
export class Terminals{
 private sessions=new Map<number,{term:Terminal;fit:FitAddon;el:HTMLElement;pty?:Pty}>();
 private selected=0;private seq=0;
 constructor(private runtime:Runtime,private parent:HTMLElement,private tabs:HTMLElement,private report:(s:string)=>void){}
 get current(){return this.sessions.get(this.selected)}
 get count(){return this.sessions.size}
 fit(){if(this.current&&!this.parent.hidden&&this.parent.clientHeight>0)this.current.fit.fit()}
 theme(dark:boolean){for(const s of this.sessions.values())s.term.options.theme=this.colors(dark)}
 private colors(dark:boolean){return dark?{background:'#191b1f',foreground:'#e1e3e7',cursor:'#9ac6ae'}:{background:'#f3f5f6',foreground:'#252932',cursor:'#286b50'}}
 async add(dark:boolean){
  if(this.sessions.size>=6)throw Error('Maximum six terminal sessions');
  const id=++this.seq,el=document.createElement('div');el.className='terminal-instance';this.parent.append(el);
  const term=new Terminal({fontFamily:'Menlo, Consolas, monospace',fontSize:13,scrollback:4000,cursorBlink:true,theme:this.colors(dark)}),fit=new FitAddon();term.loadAddon(fit);term.open(el);
  const s:{term:Terminal;fit:FitAddon;el:HTMLElement;pty?:Pty}={term,fit,el};this.sessions.set(id,s);this.select(id);
  try{const p=await this.runtime.openTerminal(term.cols,term.rows);if(!this.sessions.has(id)){await p.close();return}s.pty=p;
   term.onData(d=>{if(this.runtime.phase==='ready'&&!this.runtime.diskError)void p.write(d).catch(e=>this.report(String(e)))});term.onResize(({cols,rows})=>p.resize(cols,rows));
   void p.output.pipeTo(new WritableStream({write:b=>new Promise<void>(r=>{if(!this.sessions.has(id)){r();return}term.write(b,r)})})).catch(e=>this.report(String(e)));
   void p.ended.then(e=>{if(this.sessions.has(id))term.writeln('\r\n[Shell ended: '+e.type+']')}).catch(e=>this.report(String(e)));
  }catch(e){await this.close(id);throw e}
 }
 select(id:number){if(!this.sessions.has(id))return;this.selected=id;for(const [n,s] of this.sessions)s.el.hidden=n!==id;this.render();this.fit();this.current?.term.focus()}
 private render(){this.tabs.replaceChildren();for(const [id] of this.sessions){const b=document.createElement('button');b.textContent='Shell '+id;b.className=id===this.selected?'selected':'';b.onclick=()=>this.select(id);this.tabs.append(b)}}
 async close(id=this.selected){const s=this.sessions.get(id);if(!s)return;this.sessions.delete(id);await s.pty?.close().catch(()=>{});s.term.dispose();s.el.remove();if(id===this.selected){this.selected=this.sessions.keys().next().value??0;if(this.selected)this.select(this.selected)}this.render()}
 async closeAll(){for(const id of [...this.sessions.keys()])await this.close(id)}
}
