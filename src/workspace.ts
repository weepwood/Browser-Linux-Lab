import {Runtime,WORKSPACE} from './runtime';
export function filename(s:string){if(!/^[A-Za-z0-9][A-Za-z0-9._-]{0,79}$/.test(s)||s==='.'||s==='..')throw Error('Use 1–80 ASCII letters, digits, dots, dashes or underscores.');return s}
export class Workspace{
  constructor(private runtime:Runtime){}
  async list(){const out=await this.runtime.checked('find',[WORKSPACE,'-maxdepth','1','-type','f','-print']);return out.split('\n').filter(Boolean).map(p=>p.slice(WORKSPACE.length+1)).filter(n=>/^[A-Za-z0-9][A-Za-z0-9._-]{0,79}$/.test(n)).sort()}
  async read(name:string){return this.runtime.checked('sh',['-c','test ! -L "$1" && test -f "$1" && test $(wc -c < "$1") -le 262144 && cat "$1"','read',WORKSPACE+'/'+filename(name)])}
  async save(name:string,content:string,create=false){
    if(new TextEncoder().encode(content).length>256*1024)throw Error('File exceeds 256 KiB editor limit');
    const dest=WORKSPACE+'/'+filename(name);
    const script='set -eu; dest="$1"; test ! -L "$dest"; if [ "$2" = new ]; then test ! -e "$dest"; fi; tmp=$(mktemp /data/browser-linux-lab/.edit.XXXXXX); trap \'rm -f "$tmp"\' EXIT; cat > "$tmp"; mv -f "$tmp" "$dest"';
    await this.runtime.checked('sh',['-c',script,'save',dest,create?'new':'replace'],{input:content});await this.runtime.sync()
  }
  async run(name:string,signal:AbortSignal){
    const path=WORKSPACE+'/'+filename(name);
    if(name.endsWith('.sh'))return this.runtime.exec('sh',[path],{cwd:WORKSPACE,signal});
    if(name.endsWith('.c'))return this.runtime.exec('sh',['-c','compiler=$(command -v cc || command -v tcc) || { echo "Install the offline C toolchain first" >&2; exit 127; }; out=$(mktemp /tmp/lab-bin.XXXXXX); trap \'rm -f "$out"\' EXIT; "$compiler" "$1" -o "$out" && "$out"','compile',path],{cwd:WORKSPACE,signal});
    if(name.endsWith('.py'))return this.runtime.exec('python3',[path],{cwd:WORKSPACE,signal});
    throw Error('Run supports .sh, .c and .py files (requires corresponding guest tools).')
  }
}
