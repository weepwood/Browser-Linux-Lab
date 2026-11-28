// One serialized operation owner; no fabricated progress or generic cancellation.
export class TaskGate {
 private active?:{label:string;started:number};
 get busy(){return !!this.active}
 get current(){return this.active}
 async run(fn:()=>Promise<void>,hooks:{change:()=>void;error:(e:unknown)=>void;blocked:()=>void},label:string){
  if(this.active){hooks.blocked();return}
  this.active={label,started:performance.now()};
  try{hooks.change();await fn()}catch(e){hooks.error(e)}finally{this.active=undefined;hooks.change()}
 }
}
