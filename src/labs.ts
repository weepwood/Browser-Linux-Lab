export interface Lab {id:string;title:string;file:string;description:string;source:string;expected:string}
const c=(id:string,title:string,description:string,source:string,expected:string):Lab=>({id,title,description,file:'lab-'+id+'.c',source,expected});
export const labs:Lab[]=[
 c('process','Process · fork / wait','Child exit status is observed by its parent.',`#include <stdio.h>
#include <unistd.h>
#include <sys/wait.h>
int main(void) {
  pid_t p=fork(); if(p<0)return 1;
  if(!p)_exit(42);
  int s; if(waitpid(p,&s,0)!=p || !WIFEXITED(s))return 2;
  printf("child exit=%d\\n",WEXITSTATUS(s));
  return WEXITSTATUS(s)!=42;
}
`,'child exit=42'),
 c('thread','Threads · mutex','Two threads increment a shared counter under a mutex.',`#include <pthread.h>
#include <stdio.h>
static pthread_mutex_t lock=PTHREAD_MUTEX_INITIALIZER;
static int count;
static void *work(void *arg) {
  (void)arg;
  for(int i=0;i<1000;i++){pthread_mutex_lock(&lock);count++;pthread_mutex_unlock(&lock);}
  return 0;
}
int main(void){pthread_t a,b;if(pthread_create(&a,0,work,0)||pthread_create(&b,0,work,0))return 1;pthread_join(a,0);pthread_join(b,0);printf("count=%d\\n",count);return count!=2000;}
`,'count=2000'),
 c('schedule','Scheduling · yield','Compare musl policy wrapper with raw kernel syscall; yield does not prove ordering.',`#define _GNU_SOURCE
#include <sched.h>
#include <sys/syscall.h>
#include <stdio.h>
#include <errno.h>
#include <unistd.h>
int main(void){errno=0;int p=sched_getscheduler(0);printf("libc policy=%d errno=%d\\n",p,p<0?errno:0);
 errno=0;long raw=syscall(SYS_sched_getscheduler,0);printf("raw policy=%ld errno=%d\\n",raw,raw<0?errno:0);
 if(raw<0||sched_yield()!=0){perror("scheduler");return 1;}puts("yield=ok");return 0;}
`,'yield=ok'),
 c('socket','Socket · local stream','Local AF_UNIX socket pair; no outside network.',`#include <sys/socket.h>
#include <unistd.h>
#include <stdio.h>
int main(void){int s[2];char b[4]={0};if(socketpair(AF_UNIX,SOCK_STREAM,0,s))return 1;if(write(s[0],"abc",3)!=3||read(s[1],b,3)!=3)return 2;printf("received=%s\\n",b);close(s[0]);close(s[1]);return 0;}
`,'received=abc'),
 c('epoll','epoll · readiness','Nonblocking event notification on a pipe.',`#include <sys/epoll.h>
#include <unistd.h>
#include <stdio.h>
int main(void){int p[2];if(pipe(p))return 1;int e=epoll_create1(0);if(e<0)return 2;struct epoll_event v={.events=EPOLLIN};v.data.fd=p[0];if(epoll_ctl(e,EPOLL_CTL_ADD,p[0],&v)||write(p[1],"x",1)!=1)return 3;int n=epoll_wait(e,&v,1,1000);printf("ready=%d\\n",n);close(e);close(p[0]);close(p[1]);return n!=1;}
`,'ready=1'),
 c('mmap','Virtual memory · mmap','Anonymous memory inherited by fork; private copy-on-write.',`#include <sys/mman.h>
#include <sys/wait.h>
#include <unistd.h>
#include <stdio.h>
int main(void){int *p=mmap(0,4096,PROT_READ|PROT_WRITE,MAP_PRIVATE|MAP_ANONYMOUS,-1,0);if(p==MAP_FAILED)return 1;*p=7;pid_t c=fork();if(c<0)return 2;if(!c){*p=9;_exit(*p!=9);}int s;if(waitpid(c,&s,0)!=c)return 3;printf("parent=%d\\n",*p);int ok=*p==7&&WIFEXITED(s)&&!WEXITSTATUS(s);munmap(p,4096);return !ok;}
`,'parent=7'),
 {id:'fs',title:'Filesystem · atomic rename',file:'lab-fs.sh',description:'Write, sync and rename a private temporary file, then read it.',source:'#!/bin/sh\nset -eu\nd=$(mktemp -d /data/browser-linux-lab/.lab.XXXXXX)\ntrap \'rm -rf "$d"\' EXIT\nprintf "filesystem-ok\\n" > "$d/tmp"\nsync\nmv "$d/tmp" "$d/result"\ncat "$d/result"\n',expected:'filesystem-ok'}
];
