// Runtime comparison of libc wrapper and raw AArch64 system call. Disposable VM.
import {createKernel} from 'unkernel/node';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {resolve} from 'node:path';
const vm=await createKernel({distro:resolve('public/images/alpine.img'),memoryMiB:256});
try{
 const run=(file,args,opts={})=>vm.exec(file,args,{user:'root',timeout:30000,maxBuffer:512*1024,...opts});
 const manifest=JSON.parse(await readFile('public/toolchain/manifest.json','utf8'));const paths=[];for(const {name:n,sha256,size} of manifest){if(!/^[a-z0-9_.-]+\.apk$/.test(n))throw Error('Invalid package name');const data=await readFile('public/toolchain/'+n);if(data.length!==size||createHash('sha256').update(data).digest('hex')!==sha256)throw Error('Package integrity failed: '+n);const path='/tmp/'+n;const r=await run('sh',['-c','cat > "$1"','stage',path],{input:data});if(r.exitCode!==0)throw Error(r.stderr);paths.push(path)}
 const install=await run('apk',['add','--no-network','--no-cache','--repositories-file','/dev/null',...paths]);if(install.exitCode!==0)throw Error(install.stderr);
 const source=`#define _GNU_SOURCE
#include <sched.h>
#include <sys/syscall.h>
#include <sys/resource.h>
#include <stdint.h>
#include <stdio.h>
#include <unistd.h>
#include <errno.h>
#define PROBE(label,expr) do {errno=0;long r=(expr);printf("%s result=%ld errno=%d\\n",label,r,r<0?errno:0);} while(0)
int main(void){
 struct sched_param p={0};unsigned char attr[128]={0};
 PROBE("libc sched_getscheduler",sched_getscheduler(0));
 PROBE("raw sched_getscheduler",syscall(SYS_sched_getscheduler,0));
 PROBE("raw sched_getparam",syscall(SYS_sched_getparam,0,&p));
 PROBE("raw sched_getattr",syscall(SYS_sched_getattr,0,attr,sizeof(attr),0));
 PROBE("raw sched_yield",syscall(SYS_sched_yield));
 PROBE("raw getpriority",syscall(SYS_getpriority,0,0));
 return 0;
}`;
 const staged=await run('sh',['-c','cat > /tmp/probe.c'],{input:source});if(staged.exitCode!==0)throw Error(staged.stderr);
 const res=await run('sh',['-c','uname -a; tcc /tmp/probe.c -o /tmp/probe && /tmp/probe; test -f /proc/config.gz && echo CONFIG_PRESENT || echo CONFIG_ABSENT; head -12 /proc/self/sched 2>&1']);console.log(res.stdout,res.stderr);if(!res.stdout.includes('raw sched_getscheduler'))throw Error('Probe did not run');
}finally{await vm.stop()}
