import type {Runtime} from './runtime';
const source=String.raw`#define _GNU_SOURCE
#include <stdio.h>
#include <stdlib.h>
#include <stdint.h>
#include <unistd.h>
#include <sys/mman.h>
#include <sys/wait.h>
#include <fcntl.h>
#include <pthread.h>
#include <time.h>
#include <errno.h>
static void *worker(void *x){(void)x;usleep(400000);return 0;}
static void pages(int fd, volatile char *p,long size,const char *phase){
 for(int i=0;i<8;i++){uint64_t e=0;off_t off=(off_t)((uintptr_t)(p+i*size)/size)*8;
 if(pread(fd,&e,8,off)!=8){printf("PAGEMAP unavailable errno=%d\n",errno);return;}
 printf("PAGE %s %d present=%d swapped=%d\n",phase,i,(int)(e>>63),(int)((e>>62)&1));}
}
int main(void){
 long size=sysconf(_SC_PAGESIZE);if(size<=0)return 1;
 volatile char *p=mmap(0,size*8,PROT_READ|PROT_WRITE,MAP_PRIVATE|MAP_ANONYMOUS,-1,0);if(p==MAP_FAILED)return 2;
 int fd=open("/proc/self/pagemap",O_RDONLY);if(fd>=0){pages(fd,p,size,"before");for(int i=0;i<8;i++)p[i*size]=1;pages(fd,p,size,"after");close(fd);}else printf("PAGEMAP unavailable errno=%d\n",errno);
 munmap((void*)p,size*8);
 int a[2];if(pipe(a))return 3;pid_t pid=fork();if(pid<0)return 4;
 if(!pid){close(a[0]);pthread_t t;if(pthread_create(&t,0,worker,0))_exit(5);if(write(a[1],"x",1)!=1)_exit(6);pthread_join(t,0);close(a[1]);_exit(17);}
 close(a[1]);char c;if(read(a[0],&c,1)!=1)return 7;close(a[0]);printf("CREATED pid=%d parent=%d\n",pid,getpid());fflush(stdout);
 for(int i=0;i<4;i++){char cmd[256];snprintf(cmd,sizeof cmd,"for f in /proc/%d/task/*/status; do grep -E '^(Pid|State|voluntary_ctxt_switches|nonvoluntary_ctxt_switches):' \"$f\" 2>/dev/null; done",pid);printf("SAMPLE %d\n",i);fflush(stdout);system(cmd);usleep(100000);}
 int status;if(waitpid(pid,&status,0)!=pid||!WIFEXITED(status))return 8;printf("REAPED exit=%d\n",WEXITSTATUS(status));return WEXITSTATUS(status)!=17;
}`;
export async function observeLifecycle(runtime:Runtime){
 runtime.assertWritable();const dir=(await runtime.checked('mktemp',['-d','/tmp/bll-life.XXXXXX'])).trim();if(!/^\/tmp\/bll-life\.[A-Za-z0-9]+$/.test(dir))throw Error('Invalid temp');
 try{await runtime.checked('sh',['-c','cat > "$1"','stage',dir+'/life.c'],{input:source});
 const raw=await runtime.checked('sh',['-c','set -eu; c=$(command -v cc || command -v gcc || command -v tcc); "$c" -pthread "$1/life.c" -o "$1/life"; "$1/life"','life',dir],{timeout:15000});
 const trace=await runtime.checked('sh',['-c','for d in /sys/kernel/tracing /sys/kernel/debug/tracing; do if [ -r "$d/events/sched/sched_switch/format" ]; then echo "sched_switch format readable: $d"; else echo "sched_switch format unavailable: $d"; fi; done; grep -E "tracefs|debugfs" /proc/mounts || true']);
 return raw+'\nTRACE CAPABILITY (read-only; no tracing enabled)\n'+trace
 }finally{await runtime.checked('rm',['-rf',dir]).catch(()=>{})}
}
