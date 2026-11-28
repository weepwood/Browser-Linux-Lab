import type {Lab} from './labs';
const c=(id:string,title:string,description:string,source:string,expected:string):Lab=>({id,title,description,file:'lab-'+id+'.c',source,expected});
export const advancedLabs:Lab[]=[
 c('tcp','TCP · loopback','Real IPv4 loopback connect/accept; no outside network.',`#include <sys/socket.h>
#include <netinet/in.h>
#include <unistd.h>
#include <stdio.h>
int main(void){
 int l=socket(AF_INET,SOCK_STREAM,0);if(l<0){perror("socket");return 1;}
 struct sockaddr_in a={.sin_family=AF_INET,.sin_addr.s_addr=htonl(INADDR_LOOPBACK)};socklen_t n=sizeof(a);
 if(bind(l,(void*)&a,n)||getsockname(l,(void*)&a,&n)||listen(l,1)){perror("listen");return 2;}
 int c=socket(AF_INET,SOCK_STREAM,0);if(c<0||connect(c,(void*)&a,n)){perror("connect");return 3;}
 int s=accept(l,0,0);char b=0;if(s<0||write(c,"T",1)!=1||read(s,&b,1)!=1||b!='T')return 4;
 close(s);close(c);close(l);puts("tcp=ok");return 0;
}
`,'tcp=ok'),
 c('udp','UDP · loopback','Send and receive one datagram, preserving message boundaries.',`#include <sys/socket.h>
#include <netinet/in.h>
#include <unistd.h>
#include <stdio.h>
int main(void){int s=socket(AF_INET,SOCK_DGRAM,0),c=socket(AF_INET,SOCK_DGRAM,0);if(s<0||c<0){perror("socket");return 1;}
 struct sockaddr_in a={.sin_family=AF_INET,.sin_addr.s_addr=htonl(INADDR_LOOPBACK)};socklen_t n=sizeof(a);
 if(bind(s,(void*)&a,n)||getsockname(s,(void*)&a,&n)){perror("bind");return 2;}
 char b[8]={0};if(sendto(c,"udp",3,0,(void*)&a,n)!=3||recv(s,b,8,0)!=3)return 3;printf("udp=%s\\n",b);close(c);close(s);return 0;}
`,'udp=udp'),
 c('pressure','Nonblocking · backpressure','Fill an AF_UNIX send buffer until EAGAIN, drain and resume.',`#include <sys/socket.h>
#include <fcntl.h>
#include <errno.h>
#include <stdio.h>
#include <unistd.h>
int main(void){int s[2];if(socketpair(AF_UNIX,SOCK_STREAM,0,s))return 1;
 if(fcntl(s[0],F_SETFL,O_NONBLOCK))return 2;char b[4096]={0};int total=0,blocked=0;
 for(int i=0;i<4096;i++){int n=write(s[0],b,sizeof(b));if(n<0){if(errno!=EAGAIN&&errno!=EWOULDBLOCK){perror("write");return 3;}blocked=1;break;}total+=n;}
 if(!blocked)return 4;int drained=0;while(drained<total){int n=read(s[1],b,sizeof(b));if(n<=0)return 5;drained+=n;}
 if(write(s[0],"x",1)!=1)return 6;printf("backpressure=ok bytes=%d\\n",total);close(s[0]);close(s[1]);return 0;}
`,'backpressure=ok'),
 c('epoll-modes','epoll · ET versus LT','Unread pipe remains ready in LT; ET does not repeat until a new edge.',`#include <sys/epoll.h>
#include <fcntl.h>
#include <unistd.h>
#include <stdio.h>
int trial(int edge){int p[2];if(pipe(p))return -1;fcntl(p[0],F_SETFL,O_NONBLOCK);int e=epoll_create1(0);
 struct epoll_event v={.events=EPOLLIN|(edge?EPOLLET:0)};v.data.fd=p[0];
 if(e<0||epoll_ctl(e,EPOLL_CTL_ADD,p[0],&v)||write(p[1],"a",1)!=1)return -1;
 int first=epoll_wait(e,&v,1,1000),second=epoll_wait(e,&v,1,0);close(e);close(p[0]);close(p[1]);return first==1?second:-1;}
int main(void){int lt=trial(0),et=trial(1);printf("LT=%d ET=%d\\n",lt,et);return !(lt==1&&et==0);}
`,'LT=1 ET=0'),
 c('producer','Producer / consumer','Bounded ring buffer, mutex and condition variables; sum invariant.',`#include <pthread.h>
#include <stdio.h>
static pthread_mutex_t m=PTHREAD_MUTEX_INITIALIZER;
static pthread_cond_t full=PTHREAD_COND_INITIALIZER,empty=PTHREAD_COND_INITIALIZER;
static int q[8],head,tail,count,sum;
static void *produce(void *a){(void)a;for(int i=1;i<=100;i++){pthread_mutex_lock(&m);while(count==8)pthread_cond_wait(&empty,&m);q[tail]=i;tail=(tail+1)%8;count++;pthread_cond_signal(&full);pthread_mutex_unlock(&m);}return 0;}
static void *consume(void *a){(void)a;for(int i=0;i<100;i++){pthread_mutex_lock(&m);while(!count)pthread_cond_wait(&full,&m);sum+=q[head];head=(head+1)%8;count--;pthread_cond_signal(&empty);pthread_mutex_unlock(&m);}return 0;}
int main(void){pthread_t a,b;if(pthread_create(&a,0,produce,0)||pthread_create(&b,0,consume,0))return 1;pthread_join(a,0);pthread_join(b,0);printf("sum=%d count=%d\\n",sum,count);return !(sum==5050&&count==0);}
`,'sum=5050 count=0'),
 c('fault','Memory · protection fault','Child writes a read-only mapping; parent observes SIGSEGV.',`#include <sys/mman.h>
#include <sys/wait.h>
#include <signal.h>
#include <unistd.h>
#include <stdio.h>
int main(void){volatile char *p=mmap(0,4096,PROT_READ,MAP_PRIVATE|MAP_ANONYMOUS,-1,0);if(p==MAP_FAILED)return 1;
 pid_t c=fork();if(c<0)return 2;if(!c){*p=1;_exit(99);}int s;if(waitpid(c,&s,0)!=c)return 3;munmap((void*)p,4096);
 if(WIFSIGNALED(s)&&WTERMSIG(s)==SIGSEGV){puts("fault=SIGSEGV");return 0;}printf("unexpected status=%d\\n",s);return 4;}
`,'fault=SIGSEGV'),
 c('fsync','Filesystem · durable replacement','Write, fsync, rename, directory fsync, then verify bytes; no crash claim.',`#include <fcntl.h>
#include <unistd.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
int main(void){char dir[]="/data/browser-linux-lab/.txn.XXXXXX";if(!mkdtemp(dir))return 1;int d=open(dir,O_DIRECTORY|O_RDONLY);if(d<0)return 2;
 int f=openat(d,"tmp",O_CREAT|O_EXCL|O_WRONLY,0600);if(f<0||write(f,"new",3)!=3||fsync(f))return 3;close(f);
 if(renameat(d,"tmp",d,"result")||fsync(d))return 4;char b[4]={0};f=openat(d,"result",O_RDONLY);int ok=f>=0&&read(f,b,3)==3&&!strcmp(b,"new");if(f>=0)close(f);unlinkat(d,"result",0);close(d);rmdir(dir);if(ok)puts("fsync-rename=ok");return !ok;}
`,'fsync-rename=ok'),
 c('capabilities','Kernel capability matrix','Guest-only probe: socket, temporary TUN/TAP (closed immediately), child-only network namespace, scheduler query.',`#define _GNU_SOURCE
#include <sys/socket.h>
#include <sys/stat.h>
#include <sys/syscall.h>
#include <sys/ioctl.h>
#include <sys/wait.h>
#include <net/if.h>
/* Linux UAPI if_tun.h: offline musl image omits linux-headers. */
#define TUNSETIFF _IOW('T', 202, int)
#define IFF_TUN 0x0001
#define IFF_TAP 0x0002
#define IFF_NO_PI 0x1000
#include <sched.h>
#include <fcntl.h>
#include <errno.h>
#include <stdio.h>
#include <unistd.h>
int main(void){int r=socket(AF_INET,SOCK_STREAM,0);printf("AF_INET TCP: %s errno=%d\\n",r>=0?"available":"unavailable",r<0?errno:0);if(r>=0)close(r);
 for(int i=0;i<2;i++){r=open("/dev/net/tun",O_RDWR);int err=errno;if(r>=0){struct ifreq req={0};req.ifr_flags=(i?IFF_TAP:IFF_TUN)|IFF_NO_PI;int ret=ioctl(r,TUNSETIFF,&req);err=ret<0?errno:0;close(r);printf("%s ioctl: %s errno=%d\\n",i?"TAP":"TUN",ret==0?"available":"unavailable",err);}else printf("%s open: unavailable errno=%d\\n",i?"TAP":"TUN",err);}
 struct stat s; r=stat("/proc/self/ns/net",&s);printf("net namespace entry: %s errno=%d\\n",r==0?"present":"absent",r?errno:0);fflush(stdout);pid_t child=fork();if(child==0){r=unshare(CLONE_NEWNET);printf("net unshare: %s errno=%d\\n",r==0?"available":"unavailable",r?errno:0);fflush(stdout);_exit(0);}if(child>0){int status;waitpid(child,&status,0);}else perror("namespace fork");
 r=sched_getscheduler(0);printf("libc sched_getscheduler: %d errno=%d\\n",r,r<0?errno:0);errno=0;long policy=syscall(SYS_sched_getscheduler,0);printf("raw sched_getscheduler: %ld errno=%d\\n",policy,policy<0?errno:0);puts("probe=complete");return 0;}
`,'probe=complete')
];
