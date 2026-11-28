import type {Runtime} from './runtime';
export const benchmarkSource=String.raw`#define _GNU_SOURCE
#include <stdio.h>
#include <stdlib.h>
#include <stdint.h>
#include <unistd.h>
#include <sys/syscall.h>
#include <sys/mman.h>
#include <sys/resource.h>
#include <time.h>
#include <fcntl.h>
#include <string.h>
static double now(void){struct timespec t;if(clock_gettime(CLOCK_MONOTONIC,&t))exit(2);return t.tv_sec*1000.0+t.tv_nsec/1e6;}
static int cmp(const void*a,const void*b){uint32_t x=*(const uint32_t*)a,y=*(const uint32_t*)b;return (x>y)-(x<y);}
int main(int argc,char**argv){
 int n=argc>1?atoi(argv[1]):10000;if(n<1000||n>100000)return 2;
 struct rusage cpu0,cpu1;if(getrusage(RUSAGE_SELF,&cpu0))return 6;
 uint32_t *a=malloc(n*sizeof(*a));if(!a)return 3;uint32_t seed=123;for(int i=0;i<n;i++){seed=seed*1664525u+1013904223u;a[i]=seed;}
 double t=now();qsort(a,n,sizeof(*a),cmp);double sort=now()-t;for(int i=1;i<n;i++)if(a[i]<a[i-1])return 4;free(a);
 volatile long sum=0;t=now();for(int i=0;i<n;i++)sum+=syscall(SYS_getpid);double sys=now()-t;
 long page=sysconf(_SC_PAGESIZE);size_t bytes=128*(size_t)page;volatile char *p=mmap(0,bytes,PROT_READ|PROT_WRITE,MAP_PRIVATE|MAP_ANONYMOUS,-1,0);if(p==MAP_FAILED)return 5;
 struct rusage a0,a1;if(getrusage(RUSAGE_SELF,&a0))return 6;t=now();for(size_t i=0;i<bytes;i+=page)p[i]=1;double mem=now()-t;if(getrusage(RUSAGE_SELF,&a1))return 6;munmap((void*)p,bytes);
 char buf[4096];memset(buf,42,sizeof buf);char path[]="/tmp/bll-bench.XXXXXX";int fd=mkstemp(path);if(fd<0)return 7;unlink(path);t=now();for(int i=0;i<256;i++)if(write(fd,buf,sizeof buf)!=sizeof buf)return 8;double io=now()-t;close(fd);if(getrusage(RUSAGE_SELF,&cpu1))return 6;
 double user=(cpu1.ru_utime.tv_sec-cpu0.ru_utime.tv_sec)*1000.0+(cpu1.ru_utime.tv_usec-cpu0.ru_utime.tv_usec)/1000.0;
 double system=(cpu1.ru_stime.tv_sec-cpu0.ru_stime.tv_sec)*1000.0+(cpu1.ru_stime.tv_usec-cpu0.ru_stime.tv_usec)/1000.0;
 printf("sort_ms=%.6f\nsyscall_ms=%.6f\nmemory_ms=%.6f\nminor_faults=%ld\nio_ms=%.6f\nmaxrss_kib=%ld\niterations=%d\npage_size=%ld\nuser_cpu_ms=%.3f\nsystem_cpu_ms=%.3f\n",sort,sys,mem,a1.ru_minflt-a0.ru_minflt,io,cpu1.ru_maxrss,n,page,user,system);
 return sum<=0;
}`;
export async function benchmark(runtime:Runtime,n:number){
 runtime.assertWritable();if(!Number.isInteger(n)||n<1000||n>100000)throw Error('1000–100000 iterations required');
 const dir=(await runtime.checked('mktemp',['-d','/tmp/bll-bench.XXXXXX'])).trim();if(!/^\/tmp\/bll-bench\.[A-Za-z0-9]+$/.test(dir))throw Error('Invalid temp dir');
 try{
 await runtime.checked('sh',['-c','cat > "$1"','stage',dir+'/bench.c'],{input:benchmarkSource});
 return await runtime.checked('sh',['-c','set -eu; c=$(command -v cc || command -v gcc || command -v tcc); "$c" "$1/bench.c" -o "$1/bench"; "$1/bench" "$2"','bench',dir,String(n)],{timeout:30000});
 }finally{await runtime.checked('rm',['-rf',dir]).catch(()=>{})}
}
export function renderBenchmark(root:HTMLElement,raw:string){
 const values=Object.fromEntries(raw.trim().split('\n').map(l=>l.split('=')));for(const key of ['sort_ms','syscall_ms','memory_ms','io_ms','minor_faults','maxrss_kib','user_cpu_ms','system_cpu_ms'])if(!values[key]||!Number.isFinite(Number(values[key]))||Number(values[key])<0)throw Error('Invalid benchmark evidence: '+key);root.replaceChildren();for(const [label,key,unit] of [['排序','sort_ms','ms'],['getpid 原始系统调用','syscall_ms','ms'],['128 页首次访问','memory_ms','ms'],['写入 1 MiB（临时文件，不含 fsync）','io_ms','ms'],['minor faults','minor_faults','次'],['进程最大 RSS','maxrss_kib','KiB'],['进程用户态 CPU 时间','user_cpu_ms','ms'],['进程内核态 CPU 时间','system_cpu_ms','ms']]){
 const row=document.createElement('div');row.className='bench-row';const name=document.createElement('span'),value=document.createElement('strong');name.textContent=label;value.textContent=(values[key]??'—')+' '+unit;row.append(name,value);root.append(row)
 }
 const info=document.createElement('p');info.className='muted';info.textContent='实际 Guest CLOCK_MONOTONIC / getrusage · N='+values.iterations+' · 页大小 '+values.page_size+' B。包含 Wasm 运行环境开销，不等同原生 Linux。';root.append(info)
}
