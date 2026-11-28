import {distroURL} from './pages-assets';
import type {WorkerKernel,Pty,ExecOptions} from 'unkernel/web';
export type Phase='idle'|'checking'|'booting'|'ready'|'stopping'|'error';
export const DISK_BYTES=4*1024*1024*1024;
export const WORKSPACE='/data/browser-linux-lab';
const faultKey=(name:string)=>'lab-suspect-disk:'+name;
export function suspectDisk(name:string){try{return localStorage.getItem(faultKey(name))!==null}catch{return false}}
function markSuspect(name:string){try{localStorage.setItem(faultKey(name),new Date().toISOString());return true}catch{return false}}
function clearSuspect(name:string){try{localStorage.removeItem(faultKey(name))}catch{}}
export class Runtime extends EventTarget {
  diskName='browser-linux-lab'; phase:Phase='idle'; detail='Kernel stopped'; kernel?:WorkerKernel; pty?:Pty; diskError=false;
  faultDetached=false;
  private sessions=new Set<Pty>();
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
    if(suspectDisk(this.diskName)){this.diskError=true;this.set('error','Suspect disk quarantined. Export its committed blocks and restore as a new disk.');return}
    const gen=++this.generation,name=this.diskName;this.diskError=false;this.faultDetached=false;this.set('checking','Checking WebAssembly and JSPI');
    try{
      const {checkSupport,createKernel}=await import('unkernel/web');
      const support=await checkSupport();if(!support.ok)throw Error(support.problems.join('; '));
      await this.lock();this.set('booting','Loading verified Alpine image');
      const url=distroURL();
      const probe=await fetch(url,{headers:{Range:'bytes=0-15'},signal:AbortSignal.timeout(10000)});
      await probe.body?.cancel();if(probe.status!==206)throw Error('Alpine image requires HTTP Range (206). Run npm run prepare:image.');
      const vm=await createKernel({worker:true, memoryMiB:256,cpus:1,distro:url,
        disks:[{kind:'data',template:'bundled',name,version:'v1',size:DISK_BYTES}],
        onProgress:p=>{if(gen===this.generation&&this.phase==='booting')this.set('booting',p.stage)},
        onDiskError:(_,e)=>{if(gen!==this.generation)return;this.diskError=true;this.diskErrorEpoch++;const marked=markSuspect(name);this.detail='Disk flush failed: '+String(e)+(marked?'':' (quarantine marker could not be saved)');this.dispatchEvent(new Event('change'))}
      });
      this.kernel=vm;void vm.exited.then(async res=>{if(this.kernel!==vm)return;this.generation++;this.kernel=undefined;this.pty=undefined;this.sessions.clear();await this.unlock();this.set(res.code===0&&!this.diskError?'idle':'error','Kernel exited: '+res.kind+' / '+res.reason+(this.diskError?' (storage fault; recovery required)':''))}).catch(e=>{this.set('error',String(e))});
      if(!vm.disks.some(d=>d.kind==='data'&&d.persistent&&!d.detached))throw Error('Persistent storage unavailable: '+(vm.disks.find(d=>d.kind==='data')?.notice||'SDK did not attach a persistent disk'));
      const mount=await this.checked('sh',['-c','grep " /data " /proc/mounts']);
      if(!mount.includes('ext4')||!mount.split(' ')[3]?.split(',').includes('rw'))throw Error('Persistent /data mount unavailable; refusing volatile workspace.');
      await this.checked('mkdir',['-p',WORKSPACE]);
      await this.sync();this.set('ready','Alpine · persistent disk · network disabled');
    }catch(e){const vm=this.kernel;if(vm){try{await vm.stop()}catch(stopError){if(this.kernel===vm){this.diskError=true;markSuspect(this.diskName);this.set('error','Startup cleanup unconfirmed; disk lock retained: '+String(stopError));return}}if(this.kernel===vm)this.kernel=undefined}await this.unlock();this.set('error',String(e))}
  }
  async exec(file:string,args:string[]=[],options:ExecOptions={}){if(!this.kernel)throw Error('Kernel not running');return this.kernel.exec(file,args,{user:'root',cwd:'/',maxBuffer:512*1024,timeout:30000,...options,encoding:'utf8'})}
  async execBytes(file:string,args:string[]=[]){if(!this.kernel)throw Error('Kernel not running');const r=await this.kernel.exec(file,args,{user:'root',cwd:'/',encoding:'buffer',maxBuffer:1024*1024,signal:AbortSignal.timeout(20000)});if(r.exitCode!==0)throw Error(new TextDecoder().decode(r.stderr)||'Guest command failed: '+file);return r.stdout}
  async checked(file:string,args:string[]=[],options:ExecOptions={}){const r=await this.exec(file,args,options);if(r.exitCode!==0)throw Error(r.stderr||r.stdout||'Exit '+r.exitCode);return r.stdout}
  async openTerminal(cols:number,rows:number){this.assertWritable();const vm=this.kernel;if(!vm)throw Error('Kernel not ready');const p=await vm.spawn('/bin/sh',[],{user:'root',cwd:WORKSPACE,cols,rows,env:{TERM:'xterm-256color',PS1:'lab:\\w # '}});if(this.kernel!==vm||this.phase!=='ready'||this.diskError){await p.close().catch(()=>{});throw Error('Guest changed during terminal creation')}this.pty=p;this.sessions.add(p);void p.ended.finally(()=>this.sessions.delete(p)).catch(()=>{});return p}

  async shutdown(){
    if(this.phase!=='ready'||!this.kernel)return;
    if(this.diskError){this.set('ready','Faulted storage: export edits and prepare a recovery checkpoint before ending the session.');return}
    const vm=this.kernel;this.set('stopping','Flushing persistent disk');
    try{await Promise.allSettled([...this.sessions].map(p=>p.close()));await this.confirmFlush();void vm.exec('poweroff',[],{user:'root',timeout:5000}).then(r=>{if(r.exitCode!==0&&this.kernel===vm)this.detail='Guest poweroff returned '+r.exitCode+': '+r.stderr}).catch(()=>{});
      let timer:ReturnType<typeof setTimeout>|undefined;await Promise.race([vm.exited,new Promise<never>((_,reject)=>timer=setTimeout(()=>reject(Error('Clean shutdown timed out; retry without discarding data.')),20000))]).finally(()=>clearTimeout(timer));}
    catch(e){if(this.kernel===vm)this.set('ready',String(e))}
  }
  assertWritable(){if(this.phase!=='ready'||this.diskError)throw Error('Workspace writes suspended; retry disk sync first')}
  private async confirmFlush(){
    const vm=this.kernel,epoch=this.diskErrorEpoch;
    let ok=false,why='';
    try{ok=!!vm&&vm.disks.some(d=>d.kind==='data'&&d.persistent&&!d.detached)&&await vm.sync({timeout:15000})&&epoch===this.diskErrorEpoch&&this.kernel===vm}
    catch(e){why=': '+String(e)}
    if(!ok){
      this.diskError=true;this.diskErrorEpoch++;markSuspect(this.diskName);this.detail='Disk sync not confirmed'+why;this.dispatchEvent(new Event('change'));throw Error(this.detail)
    }
  }
  async inspectFault(){
    if(!this.kernel||!this.diskError)throw Error('No active storage fault');
    const vm=this.kernel;
    const mounts=await this.checked('cat',['/proc/mounts']);
    const logs=await this.exec('sh',['-c','dmesg 2>&1 | tail -60'],{timeout:5000});
    return JSON.stringify({profile:this.diskName,disks:vm.disks,mounts,guestLog:logs.stdout||logs.stderr},null,2)
  }
  // Explicit recovery handoff: detach only after user authorization. This is
  // irreversible for the current VM and is not a clean filesystem shutdown.
  async detachFaultedStore(){
    if(this.phase!=='ready'||!this.kernel||!this.diskError)throw Error('No faulted running disk');
    if(this.faultDetached)return;
    const vm=this.kernel,disk=vm.disks.find(d=>d.kind==='data'&&d.persistent&&!d.detached);
    if(!disk)throw Error('Persistent disk unavailable');
    if(!markSuspect(this.diskName))throw Error('Cannot persist quarantine marker; export committed blocks instead');
    await vm.detachDisk(disk.index);
    if(this.kernel!==vm)throw Error('Kernel ended during detach');
    this.faultDetached=true;
    this.set('ready','Persistent store detached. Export checkpoint; unflushed Guest writes are not recoverable from it.');
  }
  async endFaultedSession(){
    if(!this.kernel||!this.diskError||!this.faultDetached||this.phase!=='ready')throw Error('Prepare detached checkpoint first');
    const vm=this.kernel;this.set('stopping','Ending detached faulted session (not clean shutdown)');
    try{await vm.stop({code:1,reason:'User-authorized fault recovery handoff'});await vm.exited}
    catch(e){if(this.kernel===vm)this.set('ready','Fault session termination unconfirmed: '+String(e));throw e}
  }
  async retrySync(){
    if(!this.kernel||this.phase!=='ready')throw Error('Kernel not ready');
    if(this.faultDetached)throw Error('Detached disk cannot resume persistent writes');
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
    this.diskError=false;clearSuspect(this.diskName);this.set('ready','Disk sync and write probe confirmed; review unsaved edits before saving again')
  }
  async sync(){await this.confirmFlush();if(this.diskError)throw Error('A disk write error occurred; review storage and retry disk sync.')}
}
