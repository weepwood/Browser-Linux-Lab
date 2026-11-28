import {Terminal} from '@xterm/xterm';
import {FitAddon} from '@xterm/addon-fit';
import '@xterm/xterm/css/xterm.css';
import * as monaco from 'monaco-editor';
import EditorWorker from 'monaco-editor/editor/editor.worker?worker';
import {Runtime} from './runtime';
import {Workspace,filename} from './workspace';
import {installCompiler} from './toolchain';
import './style.css';
(self as any).MonacoEnvironment={getWorker:()=>new EditorWorker()};
const runtime=new Runtime(), workspace=new Workspace(runtime);
const root=document.querySelector<HTMLDivElement>('#app')!;
root.innerHTML=`
<header><div class="brand"><span class="logo">⌘</span><strong>Linux Lab</strong><span class="muted">/ Workspace</span></div><div class="header-actions"><span id="status" role="status" data-phase="idle"><i></i>Idle</span><button id="start" class="primary">Start Linux</button><button id="stop" disabled>Shut down</button><button id="theme" aria-label="Toggle theme">◐</button></div></header>
<div class="workbench">
<nav class="rail" aria-label="Workbench"><button id="explorer" title="Explorer" aria-label="Toggle explorer" aria-pressed="true">▤</button><button id="terminal-toggle" title="Terminal" aria-label="Toggle terminal" aria-pressed="true">&gt;_</button><button id="system" title="System" aria-label="System information">◫</button><button id="focus" title="Focus mode" aria-label="Focus mode">⛶</button></nav>
<aside id="sidebar"><div class="section-title">EXPLORER <button id="refresh" title="Refresh" aria-label="Refresh files" disabled>↻</button><button id="new" title="New file" aria-label="New file" disabled>＋</button></div><div class="folder">⌄ &nbsp; WORKSPACE</div><div id="files" class="file-list"><p class="hint">Start Linux to load files.</p></div><div class="side-bottom"><div class="section-title">ENVIRONMENT</div><p><span class="dot"></span> Alpine Linux</p><p class="muted">ARM64 · WebAssembly</p><p class="muted">Local persistent storage</p><p class="muted">Network disabled</p><button id="compiler" class="compiler" disabled>Install C toolchain</button></div></aside>
<main><div class="editor-bar"><span class="tab" id="active-file">Welcome</span><div class="toolbar"><button id="save" disabled>Save <kbd>⌘S</kbd></button><button id="run" class="run" disabled>▶ Run</button><button id="cancel" hidden>Cancel</button></div></div><div class="editor-region"><div id="welcome"><div class="intro"><span class="eyebrow">LOCAL COMPUTE / 01</span><h1>Explore Linux.<br>In your browser.</h1><p>A real Linux kernel, a persistent workspace and a native terminal. No remote shell.</p><div class="welcome-steps"><span>01 &nbsp; Start the kernel</span><span>02 &nbsp; Create or open a source file</span><span>03 &nbsp; Run it in the guest</span></div></div></div><div id="editor" hidden></div></div>
<div id="splitter" role="separator" aria-label="Resize terminal panel" tabindex="0" aria-orientation="horizontal"></div><section id="panel"><div class="panel-bar"><div><button id="term-tab" class="selected">TERMINAL</button><button id="output-tab">OUTPUT</button><button id="log-tab">SYSTEM</button></div><div><button id="reopen" title="New shell" disabled>＋</button><button id="clear" title="Clear panel">⌫</button><button id="hide" title="Hide panel">⌄</button></div></div><div id="terminal"></div><pre id="output" hidden></pre><pre id="log" hidden></pre></section></main></div>
<footer><span id="detail">Kernel stopped</span><span id="metrics">No active kernel</span><span>UTF-8 &nbsp; · &nbsp; Browser sandbox</span></footer>
<dialog id="info"><div class="dialog-head"><strong>Runtime information</strong><button id="close-info">×</button></div><pre id="stats"></pre></dialog><dialog id="new-dialog"><form id="new-form"><div class="dialog-head"><strong>Create file</strong></div><label for="name">Filename</label><input id="name" placeholder="hello.sh" required maxlength="80" autocomplete="off"><p class="muted">Create a .sh, .c or .py source file in the guest.</p><div class="dialog-actions"><button type="button" id="cancel-new">Cancel</button><button class="primary" type="submit">Create</button></div></form></dialog>
<div id="toast" role="alert" hidden></div>`;
const $=<T extends HTMLElement=HTMLElement>(id:string)=>document.getElementById(id) as T;
const btn=(id:string)=>$<HTMLButtonElement>(id);
const term=new Terminal({fontFamily:'Menlo, Consolas, monospace',fontSize:13,scrollback:4000,cursorBlink:true,theme:{background:'#171a20',foreground:'#d7dce4',cursor:'#93c6a5'}});
const fit=new FitAddon();term.loadAddon(fit);term.open($('terminal'));fit.fit();term.writeln('Linux Lab · start a local Linux kernel to begin.');
const editor=monaco.editor.create($('editor'),{value:'',language:'shell',theme:'vs-dark',automaticLayout:true,minimap:{enabled:false},fontSize:14,fontFamily:'Menlo, Consolas, monospace',padding:{top:16},scrollBeyondLastLine:false,tabSize:2,wordWrap:'on',ariaLabel:'Source editor'});
let active:string|undefined, saved='',busy=false,loaded=false, opening=false, theme='dark',runAbort:AbortController|undefined,terminalSession=0, toastTimer=0;
let sidebarVisible=true,panelVisible=true,panelHeight=0,compilerReady=false;const motions=new WeakMap<HTMLElement,Animation>();
function toast(s:string){$('toast').textContent=s;$('toast').hidden=false;clearTimeout(toastTimer);toastTimer=window.setTimeout(()=>$('toast').hidden=true,6500)}
function log(s:string){const el=$('log');el.textContent=(el.textContent+'\n'+new Date().toLocaleTimeString()+' '+s).slice(-30000);el.scrollTop=el.scrollHeight}
function dirty(){return active!==undefined&&editor.getValue()!==saved}
function update(){
 const ready=runtime.phase==='ready'; const canStart=['idle','error'].includes(runtime.phase);
 btn('start').disabled=!canStart;btn('stop').disabled=!ready||busy;btn('refresh').disabled=!ready||busy;btn('new').disabled=!ready||busy;btn('compiler').disabled=!ready||busy||compilerReady;btn('compiler').textContent=compilerReady?'C toolchain installed':'Install C toolchain';btn('reopen').disabled=!ready||opening;
 btn('save').disabled=!ready||busy||!active;btn('run').disabled=!ready||busy||!active;btn('cancel').hidden=!runAbort;
 $('active-file').textContent=active?active+(dirty()?' •':''):'Welcome';
 $('status').dataset.phase=runtime.phase;$('status').innerHTML='<i></i>'; $('status').append(document.createTextNode(runtime.phase[0].toUpperCase()+runtime.phase.slice(1)));
 $('detail').textContent=runtime.detail;editor.updateOptions({readOnly:!ready||busy});
}
function panel(tab:'term'|'output'|'log'){if(!panelVisible)togglePanel(true);$('terminal').hidden=tab!=='term';$('output').hidden=tab!=='output';$('log').hidden=tab!=='log';for(const t of ['term','output','log'])btn(t+'-tab').classList.toggle('selected',t===tab);if(tab==='term')requestAnimationFrame(()=>fit.fit())}
function animateExtent(el:HTMLElement,axis:'width'|'height',show:boolean,target:number){
 const from=el.hidden?0:el.getBoundingClientRect()[axis];const previous=motions.get(el);previous?.cancel();motions.delete(el);
 el.hidden=false;el.style.overflow='hidden';
 const end=show?target:0;
 const complete=()=>{el.hidden=!show;el.style.removeProperty('overflow');if(axis==='width')el.style.removeProperty(axis);else el.style.height=target+'px';el.style.removeProperty('min-height');el.style.removeProperty('min-width');};
 if(matchMedia('(prefers-reduced-motion: reduce)').matches||Math.abs(from-end)<1){complete();return}
 el.style.minHeight='0';el.style.minWidth='0';
 const motion=el.animate([{[axis]:from+'px',opacity:from===0?0:1},{[axis]:end+'px',opacity:show?1:0}],{duration:180,easing:'cubic-bezier(.2,.75,.25,1)',fill:'forwards'});
 motions.set(el,motion);motion.onfinish=()=>{if(motions.get(el)!==motion)return;motion.cancel();motions.delete(el);complete()};
}
function togglePanel(show=!panelVisible){
 if(show===panelVisible)return;const el=$('panel');if(panelVisible&&!motions.has(el))panelHeight=el.offsetHeight;panelVisible=show;
 $('splitter').hidden=!show;btn('terminal-toggle').setAttribute('aria-pressed',String(show));animateExtent(el,'height',show,panelHeight||Math.round(window.innerHeight*.34));
 if(show)requestAnimationFrame(()=>fit.fit())
}
function toggleSidebar(show=!sidebarVisible){
 if(show===sidebarVisible)return;sidebarVisible=show;const el=$('sidebar');btn('explorer').setAttribute('aria-pressed',String(show));
 const target=window.innerWidth<=480?115:window.innerWidth<=700?145:218;animateExtent(el,'width',show,target)
}
async function list(){const names=await workspace.list();const el=$('files');el.replaceChildren();if(!names.length){const p=document.createElement('p');p.className='hint';p.textContent='No files yet. Create one to begin.';el.append(p)}for(const name of names){const b=document.createElement('button');b.className='file'+(active===name?' current':'');b.textContent='◇  '+name;b.title=name;b.onclick=()=>void guard(()=>openFile(name));el.append(b)}}
function lang(n:string){return n.endsWith('.c')?'c':n.endsWith('.py')?'python':n.endsWith('.sh')?'shell':n.endsWith('.json')?'json':n.endsWith('.md')?'markdown':'plaintext'}
async function openFile(name:string){if(dirty()&&!confirm('Discard unsaved edits?'))return;const content=await workspace.read(name);active=name;saved=content;editor.setValue(content);monaco.editor.setModelLanguage(editor.getModel()!,lang(name));$('welcome').hidden=true;$('editor').hidden=false;await list();editor.layout();update()}
async function save(){if(!active)return;const current=await workspace.read(active);if(current!==saved&&!confirm('This file changed in the guest. Overwrite the newer version?'))throw Error('Save cancelled; guest file preserved.');const value=editor.getValue();await workspace.save(active,value);saved=value;update();toast('Saved and synced to guest disk')}
async function guard(fn:()=>Promise<void>){if(busy)return;busy=true;update();try{await fn()}catch(e){log(String(e));toast(String(e))}finally{busy=false;update()}}
async function shell(){if(opening)return;opening=true;update();const id=++terminalSession;try{const p=await runtime.openTerminal(term.cols,term.rows);term.reset();term.focus();void p.output.pipeTo(new WritableStream({write:b=>new Promise<void>(r=>{if(id!==terminalSession){r();return}term.write(b,r)})})).catch(e=>log(String(e)));void p.ended.then(e=>{if(id===terminalSession)term.writeln('\r\n[Shell ended: '+e.type+']')}).catch(e=>log(String(e)))}catch(e){toast(String(e));log(String(e))}finally{opening=false;update()}}
term.onData(d=>{const p=runtime.pty;if(p&&runtime.phase==='ready')void p.write(d).catch(e=>log(String(e)))});
term.onResize(({cols,rows})=>runtime.pty?.resize(cols,rows));
new ResizeObserver(()=>{if(!$('terminal').hidden&&!$('panel').hidden)requestAnimationFrame(()=>fit.fit())}).observe($('terminal'));
runtime.addEventListener('change',()=>{log(runtime.phase+': '+runtime.detail);update();if(runtime.phase==='ready'&&!loaded){loaded=true;void guard(async()=>{await list();compilerReady=(await runtime.exec('sh',['-c','command -v tcc || command -v cc'])).exitCode===0;update();if(active&&!dirty()){try{const content=await workspace.read(active);saved=content;editor.setValue(content)}catch{active=undefined;saved='';editor.setValue('');$('editor').hidden=true;$('welcome').hidden=false}}await shell()})}if(runtime.phase==='idle'||runtime.phase==='error'){loaded=false;compilerReady=false;terminalSession++;$('files').replaceChildren();const p=document.createElement('p');p.className='hint';p.textContent='Start Linux to load files.';$('files').append(p);if(runtime.phase==='error')toast(runtime.detail)}});
btn('start').onclick=()=>void runtime.start();
btn('stop').onclick=()=>{if(dirty()&&!confirm('Unsaved editor changes will remain in this tab only. Shut down?'))return;void runtime.shutdown()};
btn('refresh').onclick=()=>void guard(list);
btn('compiler').onclick=()=>void guard(async()=>{panel('output');$('output').textContent='Preparing offline compiler…';try{$('output').textContent=await installCompiler(runtime,s=>{$('output').textContent=s});compilerReady=true;update();toast('C toolchain installed and synced')}catch(e){$('output').textContent=String(e);throw e}});
btn('new').onclick=()=>{$<HTMLInputElement>('name').value='';$<HTMLDialogElement>('new-dialog').showModal()};
btn('cancel-new').onclick=()=>$<HTMLDialogElement>('new-dialog').close();
$('new-form').onsubmit=e=>{e.preventDefault();if(dirty()&&!confirm('Discard unsaved edits?'))return;const name=$<HTMLInputElement>('name').value;void guard(async()=>{filename(name);const template=name.endsWith('.sh')?'#!/bin/sh\nprintf "Hello from Linux!\\n"\nuname -m\n':name.endsWith('.c')?'#include <stdio.h>\nint main(void) { puts("Hello from Linux!"); return 0; }\n':name.endsWith('.py')?'print("Hello from Linux!")\n':'';await workspace.save(name,template,true);$<HTMLDialogElement>('new-dialog').close();active=undefined;await openFile(name)})};
btn('save').onclick=()=>void guard(save);
btn('run').onclick=()=>void guard(async()=>{if(!active)return;const name=active;if(dirty())await save();runAbort=new AbortController();update();panel('output');$('output').textContent='Running '+name+'…';try{const r=await workspace.run(name,runAbort.signal);$('output').textContent='$ '+name+'\n'+r.stdout+(r.stderr?'\n[stderr]\n'+r.stderr:'')+'\n[exit '+(r.exitCode??'signal '+r.signal)+']'}catch(e){$('output').textContent=String(e);throw e}finally{runAbort=undefined;update()}});
btn('cancel').onclick=()=>runAbort?.abort();
btn('reopen').onclick=()=>{panel('term');void shell()};
btn('term-tab').onclick=()=>panel('term');btn('output-tab').onclick=()=>panel('output');btn('log-tab').onclick=()=>panel('log');
btn('clear').onclick=()=>{if(!$('terminal').hidden)term.clear();if(!$('output').hidden)$('output').textContent='';if(!$('log').hidden)$('log').textContent=''};
btn('hide').onclick=()=>togglePanel(false);btn('terminal-toggle').onclick=()=>togglePanel();btn('explorer').onclick=()=>toggleSidebar();
btn('focus').onclick=()=>{const hide=sidebarVisible||panelVisible;toggleSidebar(!hide);togglePanel(!hide)};
function stats(){const vm=runtime.kernel;if(!vm){$('metrics').textContent='No active kernel';$('stats').textContent=runtime.detail;return}const s=vm.stats();$('metrics').textContent=vm.memoryMiB+' MiB allocated · '+s.cpus+' CPU · '+Math.floor(s.uptimeMs/1000)+'s uptime';$('stats').textContent=JSON.stringify({allocatedMiB:vm.memoryMiB,cpus:s.cpus,uptimeMs:s.uptimeMs,block:s.block,jit:s.jit,network:'disabled',diskError:runtime.diskError},null,2)}
btn('system').onclick=()=>{stats();$<HTMLDialogElement>('info').showModal()};btn('close-info').onclick=()=>$<HTMLDialogElement>('info').close();setInterval(stats,1000);
function applyTheme(){document.documentElement.dataset.theme=theme;monaco.editor.setTheme(theme==='dark'?'vs-dark':'vs');term.options.theme=theme==='dark'?{background:'#171a20',foreground:'#d7dce4',cursor:'#93c6a5'}:{background:'#f5f5f2',foreground:'#333',cursor:'#28654e'}}
btn('theme').onclick=()=>{theme=theme==='dark'?'light':'dark';applyTheme()};
editor.onDidChangeModelContent(update);editor.addCommand(monaco.KeyMod.CtrlCmd|monaco.KeyCode.KeyS,()=>{if(!btn('save').disabled)btn('save').click()});
window.addEventListener('keydown',e=>{if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='s'){e.preventDefault();if(!btn('save').disabled)btn('save').click()}});
window.addEventListener('beforeunload',e=>{if(dirty()||runtime.kernel){e.preventDefault();e.returnValue=''}});
const splitter=$('splitter');let startY=0,startH=0;function setHeight(h:number){panelHeight=Math.max(120,Math.min(window.innerHeight*.7,h));$('panel').style.height=panelHeight+'px'}
splitter.onpointerdown=e=>{startY=e.clientY;startH=$('panel').offsetHeight;splitter.setPointerCapture(e.pointerId)};
splitter.onpointermove=e=>{if(splitter.hasPointerCapture(e.pointerId))setHeight(startH+startY-e.clientY)};
splitter.onkeydown=e=>{if(e.key==='ArrowUp'||e.key==='ArrowDown'){e.preventDefault();setHeight($('panel').offsetHeight+(e.key==='ArrowUp'?24:-24))}};
applyTheme();update();
