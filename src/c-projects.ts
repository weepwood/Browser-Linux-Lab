import type {Workspace} from './workspace';
type Project={id:string;title:string;description:string;header:string;module:string;main:string;expected:string};
export const cProjects:Project[]=[
{id:'pool',title:'C · 有界线程池',description:'4 个工作线程通过 mutex 共享任务索引；每个任务有独立结果槽。固定任务批次，不是动态队列服务。',header:'int pool_run(void);\n',module:String.raw`#include "project.h"
#include <pthread.h>
static pthread_mutex_t lock=PTHREAD_MUTEX_INITIALIZER;
static int next, result[100];
static void *work(void *x){(void)x;for(;;){pthread_mutex_lock(&lock);int i=next++;pthread_mutex_unlock(&lock);if(i>=100)return 0;result[i]=(i+1)*(i+1);}}
int pool_run(void){pthread_t t[4];int n=0;for(;n<4;n++)if(pthread_create(&t[n],0,work,0))break;for(int i=0;i<n;i++)if(pthread_join(t[i],0))return -1;if(n!=4)return -1;int s=0;for(int i=0;i<100;i++)s+=result[i];return s;}
`,main:String.raw`#include "project.h"
#include <stdio.h>
int main(void){int s=pool_run();printf("C_POOL sum=%d\n",s);return s!=338350;}
`,expected:'C_POOL sum=338350'},
{id:'reactor',title:'C · epoll Reactor',description:'注册三组独立 socketpair，读取就绪事件并验证消息；有界单次事件循环。',header:'int reactor_run(void);\n',module:String.raw`#include "project.h"
#include <sys/epoll.h>
#include <sys/socket.h>
#include <unistd.h>
int reactor_run(void){int ep=epoll_create1(0),fd[3][2];if(ep<0)return -1;int seen=0;for(int i=0;i<3;i++){if(socketpair(AF_UNIX,SOCK_STREAM,0,fd[i]))return -1;struct epoll_event e={.events=EPOLLIN,.data.u32=i};if(epoll_ctl(ep,EPOLL_CTL_ADD,fd[i][0],&e)||write(fd[i][1],"x",1)!=1)return -1;}
 for(int round=0;round<3&&seen!=7;round++){struct epoll_event ev[3];int n=epoll_wait(ep,ev,3,1000);if(n<=0)return -1;for(int j=0;j<n;j++){unsigned i=ev[j].data.u32;char c;if(i>=3||read(fd[i][0],&c,1)!=1||c!='x')return -1;seen|=1<<i;epoll_ctl(ep,EPOLL_CTL_DEL,fd[i][0],0);}}
 for(int i=0;i<3;i++){close(fd[i][0]);close(fd[i][1]);}close(ep);return seen;}
`,main:String.raw`#include "project.h"
#include <stdio.h>
int main(void){int n=reactor_run();printf("C_REACTOR mask=%d\n",n);return n!=7;}
`,expected:'C_REACTOR mask=7'},
{id:'http',title:'C · HTTP 回环服务',description:'临时 loopback TCP 监听端口、fork 客户端、真实 HTTP 响应；单次请求教学实现。',header:'int http_run(void);\n',module:String.raw`#include "project.h"
#include <sys/socket.h>
#include <sys/wait.h>
#include <netinet/in.h>
#include <unistd.h>
#include <string.h>
#include <stdlib.h>
static int all(int fd,const char *p,size_t n){while(n){ssize_t k=write(fd,p,n);if(k<=0)return -1;p+=k;n-=k;}return 0;}
int http_run(void){int s=socket(AF_INET,SOCK_STREAM,0);struct sockaddr_in a={.sin_family=AF_INET,.sin_addr.s_addr=htonl(INADDR_LOOPBACK)};socklen_t l=sizeof a;if(s<0||bind(s,(void*)&a,l)||listen(s,1)||getsockname(s,(void*)&a,&l))return -1;alarm(5);pid_t p=fork();if(p<0)return -1;
 if(!p){close(s);int c=socket(AF_INET,SOCK_STREAM,0);char b[256]={0};if(c<0||connect(c,(void*)&a,l)||all(c,"GET / HTTP/1.0\r\n\r\n",18))_exit(2);size_t n=0;ssize_t k;while(n<sizeof b-1&&(k=read(c,b+n,sizeof b-1-n))>0)n+=k;close(c);_exit(strstr(b,"200 OK")&&strstr(b,"hello")?0:3);}
 int c=accept(s,0,0);if(c<0)return -1;char b[256]={0};size_t n=0;while(n<sizeof b-1&&!strstr(b,"\r\n\r\n")){ssize_t k=read(c,b+n,sizeof b-1-n);if(k<=0)return -1;n+=k;}const char *response="HTTP/1.0 200 OK\r\nContent-Length: 5\r\n\r\nhello";int ok=all(c,response,strlen(response));close(c);close(s);int st;if(waitpid(p,&st,0)!=p)return -1;return ok==0&&WIFEXITED(st)&&WEXITSTATUS(st)==0?200:-1;}
`,main:String.raw`#include "project.h"
#include <stdio.h>
int main(void){int r=http_run();printf("C_HTTP status=%d\n",r);return r!=200;}
`,expected:'C_HTTP status=200'},
{id:'wal',title:'C · 追加事务日志',description:'固定记录、校验值、提交标记与重放；忽略未提交尾部。教学型单写入者日志，不是通用数据库。',header:'int wal_run(void);\n',module:String.raw`#include "project.h"
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <unistd.h>
typedef struct {uint32_t value,check,commit;} Record;
static uint32_t checksum(uint32_t v){return v^0x9e3779b9u;}
int wal_run(void){char path[]="/tmp/bll-wal.XXXXXX";int fd=mkstemp(path);if(fd<0)return -1;FILE *f=fdopen(fd,"w+b");if(!f){close(fd);unlink(path);return -1;}unlink(path);Record r={5,checksum(5),1},s={7,checksum(7),1},tail={99,checksum(99),0};if(fwrite(&r,sizeof r,1,f)!=1||fwrite(&s,sizeof s,1,f)!=1||fflush(f)||fsync(fd)||fwrite(&tail,sizeof tail,1,f)!=1||fflush(f)||fseek(f,0,SEEK_SET)){fclose(f);return -1;}int total=0;while(fread(&r,sizeof r,1,f)==1){if(r.commit!=1||r.check!=checksum(r.value))break;total+=r.value;}fclose(f);return total;}
`,main:String.raw`#include "project.h"
#include <stdio.h>
int main(void){int v=wal_run();printf("C_WAL replay=%d\n",v);return v!=12;}
`,expected:'C_WAL replay=12'},
{id:'store',title:'C · 追加式键值存储引擎',description:'定长编码、追加写、重开重放、删除墓碑、截断尾部检查；单进程教学型引擎。',header:'int store_run(void);\n',module:String.raw`#include "project.h"
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <unistd.h>
static void put32(unsigned char *b,uint32_t x){for(int i=0;i<4;i++)b[i]=(unsigned char)(x>>(8*i));}
static uint32_t get32(const unsigned char *b){uint32_t x=0;for(int i=0;i<4;i++)x|=(uint32_t)b[i]<<(8*i);return x;}
static uint32_t hash(const unsigned char *b){uint32_t h=2166136261u;for(int i=0;i<9;i++){h^=b[i];h*=16777619u;}return h;}
static int append(FILE *f,unsigned op,uint32_t key,uint32_t value){unsigned char b[13];b[0]=op;put32(b+1,key);put32(b+5,value);put32(b+9,hash(b));return fwrite(b,1,13,f)==13&&!fflush(f)&&!fsync(fileno(f))?0:-1;}
static int lookup(FILE *f,uint32_t key,uint32_t *value){unsigned char b[13];int present=0;size_t n;while((n=fread(b,1,13,f))==13){if((b[0]!=1&&b[0]!=2)||get32(b+9)!=hash(b))return -1;if(get32(b+1)==key){present=b[0]==1;if(present)*value=get32(b+5);}}if(ferror(f))return -1;return present;}
int store_run(void){char path[]="/tmp/bll-store.XXXXXX";int fd=mkstemp(path);if(fd<0)return -1;FILE *f=fdopen(fd,"wb");if(!f){close(fd);unlink(path);return -1;}
 int ok=!append(f,1,1,10)&&!append(f,1,2,20)&&!append(f,1,1,42)&&!append(f,2,2,0)&&fwrite("partial",1,7,f)==7;
 if(fclose(f))ok=0;if(!ok){unlink(path);return -1;}
 f=fopen(path,"rb");unlink(path);if(!f)return -1;uint32_t value=0;int found=lookup(f,1,&value);rewind(f);uint32_t ignored=0;int deleted=lookup(f,2,&ignored);fclose(f);
 return found==1&&deleted==0&&value==42?42:-1;}
`,main:String.raw`#include "project.h"
#include <stdio.h>
int main(void){int v=store_run();printf("C_STORE value=%d\n",v);return v!=42;}
`,expected:'C_STORE value=42'}
];
export async function createCProject(w:Workspace,p:Project){
 const dir='c-project-'+p.id+'-'+crypto.randomUUID().slice(0,8);await w.mkdir(dir);
 const files={'README.md':'# '+p.title+'\n\n'+p.description+'\n\n打开 run.sh 并运行。\n','project.h':p.header,'project.c':p.module,'main.c':p.main,'run.sh':String.raw`#!/bin/sh
set -eu
c=$(command -v cc || command -v gcc || command -v tcc)
out=$(mktemp /tmp/bll-cproject.XXXXXX)
trap 'rm -f "$out"' EXIT
"$c" -pthread main.c project.c -o "$out"
"$out"
`};
 for(const [name,value] of Object.entries(files))await w.save(dir+'/'+name,value,true);
 return dir+'/run.sh'
}
