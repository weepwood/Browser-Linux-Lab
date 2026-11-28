import type {WorkerKernel,Pty,ExecOptions} from 'unkernel/web';
export type Phase='idle'|'checking'|'booting'|'ready'|'stopping'|'error';
export const DISK_BYTES=4*1024*1024*1024;
export const WORKSPACE='/data/browser-linux-lab';
export class Runtime extends EventTarget {
  diskName='browser-linux-lab'; phase:Phase='idle'; detail='Kernel stopped'; kernel?:WorkerKernel; pty?:Pty; diskError=false;
  private release?:()=>void; private lockTask?:Promise<void>; private generation=0; private diskErrorEpoch=0;
  private set(phase:Phase,detail:string){this.phase=phase;this.detail=detail;this.dispatchEvent(new Event('change'))}
  private async unlock(){this.release?.();this.release=undefined;await this.lockTask?.catch(()=>{});this.lockTask=undefined}
  private async lock(){
    if(!navigator.locks)throw Error('Web Locks unavailable; persistent disk cannot be opened safely.');
    let granted!:(v:boolean)=>void;const result=new Promise<boolean>(r=>granted=r);
    this.lockTask=navigator.locks.request('browser-linux-lab-disk-v1',{ifAvailable:true},async lock=>{
      if(!lock){granted(false);return}
      const held=new Promise<void>(r=>this.release=r);granted(true);await held;
    });
    void this.lockTask.catch(()=>granted(false));
    if(!await result)throw Error('Workspace is open in another tab. Shut it down before starting here.');
  }
  async start(){
    if(!['idle','error'].includes(this.phase)||this.kernel)return;
    const gen=++this.generation;this.diskError=false;this.set('checking','Checking WebAssembly and JSPI');
    try{
      const {checkSupport,createKernel}=await import('unkernel/web');
      const support=await checkSupport();if(!support.ok)throw Error(support.problems.join('; '));
      await this.lock();this.set('booting','Loading verified Alpine image');
      const url=new URL('images/alpine.img',document.baseURI);
      const probe=await fetch(url,{headers:{Range:'bytes=0-15'},signal:AbortSignal.timeout(10000)});
      await probe.body?.cancel();if(probe.status!==206)throw Error('Alpine image requires HTTP Range (206). Run npm run prepare:image.');
      const vm=await createKernel({worker:true, memoryMiB:256,cpus:1,distro:url.href,
        disks:[{kind:'data',template:'bundled',name:this.diskName,version:'v1',size:DISK_BYTES}],
        onProgress:p=>{if(gen===this.generation&&this.phase==='booting')this.set('booting',p.stage)},
        onDiskError:(_,e)=>{this.diskError=true;this.diskErrorEpoch++;this.detail='Disk flush failed: '+String(e);this.dispatchEvent(new Event('change'))}
      });
      this.kernel=vm;void vm.exited.then(async res=>{if(this.kernel!==vm)return;this.kernel=undefined;this.pty=undefined;await this.unlock();this.set(res.code===0?'idle':'error','Kernel exited: '+res.kind+' / '+res.reason)}).catch(e=>{this.set('error',String(e))});
      if(!vm.disks.some(d=>d.kind==='data'&&d.persistent&&!d.detached))throw Error('Persistent storage unavailable: '+(vm.disks.find(d=>d.kind==='data')?.notice||'SDK did not attach a persistent disk'));
      await this.checked('mkdir',['-p',WORKSPACE]);
      const mount=await this.checked('sh',['-c','grep " /data " /proc/mounts']);
      if(!mount.includes('ext4'))throw Error('Persistent /data mount unavailable; refusing volatile workspace.');
      await this.sync();this.set('ready','Alpine · persistent disk · network disabled');
    }catch(e){const vm=this.kernel;if(vm){try{await vm.stop()}catch{}if(this.kernel===vm)this.kernel=undefined}await this.unlock();this.set('error',String(e))}
  }
  async exec(file:string,args:string[]=[],options:ExecOptions={}){if(!this.kernel)throw Error('Kernel not running');return this.kernel.exec(file,args,{user:'root',cwd:'/',maxBuffer:512*1024,timeout:30000,...options,encoding:'utf8'})}
  async execBytes(file:string,args:string[]=[]){if(!this.kernel)throw Error('Kernel not running');const r=await this.kernel.exec(file,args,{user:'root',cwd:'/',encoding:'buffer',maxBuffer:1024*1024,signal:AbortSignal.timeout(20000)});if(r.exitCode!==0)throw Error(new TextDecoder().decode(r.stderr)||'Guest command failed: '+file);return r.stdout}
  async checked(file:string,args:string[]=[],options:ExecOptions={}){const r=await this.exec(file,args,options);if(r.exitCode!==0)throw Error(r.stderr||r.stdout||'Exit '+r.exitCode);return r.stdout}
  async openTerminal(cols:number,rows:number){if(this.phase!=='ready'||!this.kernel)throw Error('Kernel not ready');this.pty=await this.kernel.spawn('/bin/sh',[],{user:'root',cwd:WORKSPACE,cols,rows,env:{TERM:'xterm-256color',PS1:'lab:\\w # '}});return this.pty}
  async shutdown(){
    if(this.phase!=='ready'||!this.kernel)return;
    const vm=this.kernel;this.set('stopping','Flushing persistent disk');
    try{await this.confirmFlush();await this.pty?.close();void vm.exec('poweroff',[],{user:'root',timeout:5000}).catch(()=>{});
      await Promise.race([vm.exited,new Promise<never>((_,reject)=>setTimeout(()=>reject(Error('Clean shutdown timed out; retry without discarding data.')),20000))]);}
    catch(e){if(this.kernel===vm)this.set('ready',String(e))}
  }
  assertWritable(){if(this.phase!=='ready'||this.diskError)throw Error('Workspace writes suspended; retry disk sync first')}
  private async confirmFlush(){
    const vm=this.kernel,epoch=this.diskErrorEpoch;
    if(!vm||!vm.disks.some(d=>d.kind==='data'&&d.persistent&&!d.detached)||!await vm.sync({timeout:15000})||epoch!==this.diskErrorEpoch){
      this.diskError=true;this.diskErrorEpoch++;this.detail='Disk sync not confirmed';this.dispatchEvent(new Event('change'));throw Error(this.detail)
    }
  }
  async retrySync(){
    if(!this.kernel||this.phase!=='ready')throw Error('Kernel not ready');
    await this.confirmFlush();
    // A failed block write can abort the ext4 journal or remount read-only even
    // when a subsequent host flush succeeds. Do not re-enable writes blindly.
    const mounts=await this.checked('cat',['/proc/mounts']);
    const data=mounts.split('\n').find(l=>l.split(' ')[1]==='/data');
    const opts=data?.split(' ')[3]?.split(',')??[];
    if(!opts.includes('rw')){
      this.diskError=true;this.set('ready','Flush confirmed; /data is read-only. Export unsaved edits, then shut down and restart.');throw Error(this.detail)
    }
    // Non-destructive disposable probe catches a journal that refuses new writes.
    try{await this.checked('sh',['-c',`set -eu; p=$(mktemp /data/browser-linux-lab/.sync-probe.XXXXXX); trap 'rm -f "$p"' EXIT; printf x > "$p"; sync`]);await this.confirmFlush()}
    catch(e){this.diskError=true;this.set('ready','Flush or filesystem write probe failed; export unsaved edits before restarting: '+String(e));throw Error(this.detail)}
    this.diskError=false;this.set('ready','Disk sync and write probe confirmed; review unsaved edits before saving again')
  }
  async sync(){await this.confirmFlush();if(this.diskError)throw Error('A disk write error occurred; review storage and retry disk sync.')}
}
