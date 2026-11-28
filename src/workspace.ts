import {Runtime,WORKSPACE} from './runtime';
export function filename(s:string){
  if(s.length>512||s.split('/').length>8||!s.split('/').every(n=>/^[A-Za-z0-9][A-Za-z0-9._-]{0,79}$/.test(n)))
    throw Error('Use 1–80 ASCII letters, digits, dots, dashes or underscores per path segment (max 8 levels).');
  return s;
}
export interface Entry {path:string;directory:boolean}
const safePath='set -eu; root=/data/browser-linux-lab; test ! -L "$root"; rest="$1"; p="$root"; while [ -n "$rest" ]; do seg=${rest%%/*}; p="$p/$seg"; test ! -L "$p"; if [ "$rest" = "$seg" ]; then break; fi; rest=${rest#*/}; done; ';
export class Workspace{
  constructor(private runtime:Runtime){}
  async tree():Promise<Entry[]>{
    const r=await this.runtime.execBytes('find',[WORKSPACE,'-mindepth','1','-maxdepth','8','-print0']);
    const paths=new TextDecoder().decode(r).split('\0').filter(Boolean);
    const candidates=paths.map(p=>p.slice(WORKSPACE.length+1)).filter(p=>{try{filename(p);return true}catch{return false}});
    if(candidates.length>2000)throw Error('Workspace exceeds 2,000 visible entries');
    // One Guest traversal per type, no per-file round trips.
    const dirs=new Set(new TextDecoder().decode(await this.runtime.execBytes('find',[WORKSPACE,'-mindepth','1','-maxdepth','8','-type','d','-print0'])).split('\0'));
    const files=new Set(new TextDecoder().decode(await this.runtime.execBytes('find',[WORKSPACE,'-mindepth','1','-maxdepth','8','-type','f','-print0'])).split('\0'));
    return candidates.filter(p=>dirs.has(WORKSPACE+'/'+p)||files.has(WORKSPACE+'/'+p)).map(path=>({path,directory:dirs.has(WORKSPACE+'/'+path)})).sort((a,b)=>a.path.localeCompare(b.path));
  }
  async list(){return (await this.tree()).filter(e=>!e.directory).map(e=>e.path)}
  async readBytes(name:string){
    return this.runtime.execBytes('sh',['-c',safePath+'test -f "$p"; test "$(wc -c < "$p")" -le 262144; cat "$p"','read',filename(name)]);
  }
  async read(name:string){const bytes=await this.readBytes(name);if(bytes.includes(0))throw Error('Binary file: use Export file');return new TextDecoder('utf-8',{fatal:true}).decode(bytes)}
  async save(name:string,content:string|Uint8Array,create=false){
    this.runtime.assertWritable();
    const bytes=typeof content==='string'?new TextEncoder().encode(content):content;
    if(bytes.length>256*1024)throw Error('File exceeds 256 KiB editor limit');
    const script=safePath+'dest="$p"; test -d "${dest%/*}"; if [ "$2" = new ]; then test ! -e "$dest"; else test -f "$dest"; fi; tmp=$(mktemp "${dest%/*}/.edit.XXXXXX"); trap \'rm -f "$tmp"\' EXIT; cat > "$tmp"; if [ "$2" = new ]; then ln "$tmp" "$dest"; else mv -f "$tmp" "$dest"; fi';
    await this.runtime.checked('sh',['-c',script,'save',filename(name),create?'new':'replace'],{input:bytes});await this.runtime.sync()
  }
  async mkdir(name:string){this.runtime.assertWritable();await this.runtime.checked('sh',['-c',safePath+'mkdir "$p"','mkdir',filename(name)]);await this.runtime.sync()}
  async rename(from:string,to:string){
    this.runtime.assertWritable();
    const script=safePath+'src="$p"; test -e "$src"; set -- "$2"; '+safePath+'test ! -e "$p"; test -d "${p%/*}"; mv -n "$src" "$p"; test ! -e "$src"';
    await this.runtime.checked('sh',['-c',script,'rename',filename(from),filename(to)]);await this.runtime.sync()
  }
  async copyDirectory(from:string,to:string){
    this.runtime.assertWritable();filename(from);filename(to);
    if(to===from||to.startsWith(from+'/'))throw Error('Destination cannot be inside source');
    const entries=await this.tree();if(!entries.some(e=>e.path===from&&e.directory))throw Error('Source folder missing');
    if(entries.some(e=>e.path===to||e.path.startsWith(to+'/')))throw Error('Destination exists');
    const children=entries.filter(e=>e.path.startsWith(from+'/'));if(children.length>200)throw Error('Copy limited to 200 entries');
    // Read and validate all visible file bytes before creating anything.
    const contents=new Map<string,Uint8Array>();let total=0;
    for(const e of children.filter(e=>!e.directory)){const b=await this.readBytes(e.path);total+=b.length;if(total>8*1024*1024)throw Error('Copy limited to 8 MiB');contents.set(e.path,b)}
    const all=await this.runtime.execBytes('find',[WORKSPACE+'/'+from,'-mindepth','1','-print0']);
    if(new TextDecoder().decode(all).split('\0').filter(Boolean).length!==children.length)throw Error('Folder contains unsupported entries or exceeds depth limit');
    const mapped=children.map(e=>({old:e.path,path:filename(to+e.path.slice(from.length)),directory:e.directory}));
    await this.mkdir(to);let done=0;
    try{for(const e of mapped.filter(e=>e.directory).sort((a,b)=>a.path.split('/').length-b.path.split('/').length)){await this.mkdir(e.path);done++}for(const e of mapped.filter(e=>!e.directory)){await this.save(e.path,contents.get(e.old)!,true);done++}}
    catch(e){throw Error('Copy incomplete ('+done+' entries); original preserved; inspect destination. '+String(e))}
  }
  async run(name:string,signal:AbortSignal){
    this.runtime.assertWritable();const path=WORKSPACE+'/'+filename(name);const cwd=path.slice(0,path.lastIndexOf('/'));
    await this.runtime.checked('sh',['-c',safePath+'test -f "$p"','run',name]);
    if(name.endsWith('.sh'))return this.runtime.exec('sh',[path],{cwd,signal});
    if(name.endsWith('.c'))return this.runtime.exec('sh',['-c','compiler=$(command -v cc || command -v gcc || command -v tcc) || { echo "Install the offline C toolchain first" >&2; exit 127; }; out=$(mktemp /tmp/lab-bin.XXXXXX); trap \'rm -f "$out"\' EXIT; "$compiler" -pthread "$1" -o "$out" && "$out"','compile',path],{cwd,signal});
    if(name.endsWith('.py'))return this.runtime.exec('python3',[path],{cwd,signal});
    throw Error('Run supports .sh, .c and .py files (requires corresponding guest tools).')
  }
}
