import type {Lab} from './labs';
const c=(id:string,title:string,description:string,source:string,expected:string):Lab=>({id,title,description,file:'lab-'+id+'.c',source,expected});
export const deepLabs:Lab[]=[
 c('tun-packets','TUN · IPv4 packet round trip','Isolated network namespace. Send UDP to TUN, decode IPv4/UDP, inject a reply and verify socket delivery.',`#define _GNU_SOURCE
#include <sys/socket.h>
#include <sys/ioctl.h>
#include <net/if.h>
#include <netinet/in.h>
#include <arpa/inet.h>
#include <poll.h>
#include <sched.h>
#include <fcntl.h>
#include <unistd.h>
#include <stdio.h>
#include <string.h>
#include <stdint.h>
#define TUNSETIFF _IOW('T',202,int)
static unsigned checksum(unsigned char *p,int n){unsigned s=0;for(int i=0;i<n;i+=2)s+=(p[i]<<8)|p[i+1];while(s>>16)s=(s&65535)+(s>>16);return (~s)&65535;}
static void addr(struct sockaddr_in *a,const char *ip,int port){memset(a,0,sizeof(*a));a->sin_family=AF_INET;a->sin_port=htons(port);inet_pton(AF_INET,ip,&a->sin_addr);}
int main(void){
 if(unshare(CLONE_NEWNET)){perror("unshare");return 1;}
 int fd=open("/dev/net/tun",O_RDWR|O_NONBLOCK),ctl=socket(AF_INET,SOCK_DGRAM,0);
 struct ifreq r={0};strcpy(r.ifr_name,"labtun0");r.ifr_flags=0x1001;
 if(fd<0||ctl<0||ioctl(fd,TUNSETIFF,&r)){perror("TUNSETIFF");return 2;}
 struct sockaddr_in a;addr(&a,"10.77.0.1",0);memcpy(&r.ifr_addr,&a,sizeof(a));if(ioctl(ctl,SIOCSIFADDR,&r))return 3;
 addr(&a,"255.255.255.0",0);memcpy(&r.ifr_netmask,&a,sizeof(a));if(ioctl(ctl,SIOCSIFNETMASK,&r))return 4;
 if(ioctl(ctl,SIOCGIFFLAGS,&r))return 5;r.ifr_flags|=IFF_UP;if(ioctl(ctl,SIOCSIFFLAGS,&r))return 6;
 int s=socket(AF_INET,SOCK_DGRAM,0);addr(&a,"10.77.0.1",39001);if(bind(s,(void*)&a,sizeof(a)))return 7;
 addr(&a,"10.77.0.2",39002);if(sendto(s,"lab",3,0,(void*)&a,sizeof(a))!=3){perror("sendto");return 8;}
 unsigned char b[1500];int n=-1;struct pollfd p={fd,POLLIN,0};
 for(int i=0;i<8;i++){if(poll(&p,1,1000)!=1)break;n=read(fd,b,sizeof(b));if(n>=31&&b[0]==0x45&&b[9]==17&&b[20]==0x98&&b[21]==0x59)break;n=-1;}
 if(n<31||memcmp(b+28,"lab",3))return 9;
 printf("IPv4 version=%d protocol=%d UDP payload=%.*s\\n",b[0]>>4,b[9],3,b+28);printf("PACKET_HEX=");for(int i=0;i<n;i++)printf("%02x",b[i]);puts("");
 unsigned char tmp[4];memcpy(tmp,b+12,4);memcpy(b+12,b+16,4);memcpy(b+16,tmp,4);
 unsigned char port[2];memcpy(port,b+20,2);memcpy(b+20,b+22,2);memcpy(b+22,port,2);
 b[10]=b[11]=b[26]=b[27]=0;unsigned ck=checksum(b,20);b[10]=ck>>8;b[11]=ck;
 if(write(fd,b,n)!=n)return 10;p.fd=s;if(poll(&p,1,1500)!=1)return 11;
 char out[8]={0};if(recv(s,out,sizeof(out),0)!=3||strcmp(out,"lab"))return 12;
 close(s);close(ctl);close(fd);puts("tun-roundtrip=ok");return 0;
}
`,'tun-roundtrip=ok'),
 c('tap-frames','TAP · Ethernet frame round trip','Isolated network namespace, packet socket and virtual Ethernet device; test raw frames in both directions.',`#define _GNU_SOURCE
#include <sys/socket.h>
#include <sys/ioctl.h>
#include <net/if.h>
#include <netinet/in.h>
#include <poll.h>
#include <sched.h>
#include <fcntl.h>
#include <unistd.h>
#include <stdio.h>
#include <string.h>
#define TUNSETIFF _IOW('T',202,int)
struct packet_addr{unsigned short family,protocol;int ifindex;unsigned short hatype;unsigned char pkttype,halen,addr[8];};
int main(void){if(unshare(CLONE_NEWNET))return 1;
 int fd=open("/dev/net/tun",O_RDWR|O_NONBLOCK),ctl=socket(AF_INET,SOCK_DGRAM,0);
 struct ifreq r={0};strcpy(r.ifr_name,"labtap0");r.ifr_flags=0x1002;
 if(fd<0||ioctl(fd,TUNSETIFF,&r)||ioctl(ctl,SIOCGIFFLAGS,&r))return 2;
 r.ifr_flags|=IFF_UP;if(ioctl(ctl,SIOCSIFFLAGS,&r)||ioctl(ctl,SIOCGIFINDEX,&r))return 3;
 struct packet_addr a={.family=AF_PACKET,.protocol=htons(0x88b5),.ifindex=r.ifr_ifindex,.halen=6};
 if(ioctl(ctl,SIOCGIFHWADDR,&r))return 4;
 unsigned char frame[60]={0},b[1500];memset(frame,255,6);memcpy(frame+6,r.ifr_hwaddr.sa_data,6);frame[12]=0x88;frame[13]=0xb5;memcpy(frame+14,"LAB",3);memset(a.addr,255,6);
 int s=socket(AF_PACKET,SOCK_RAW,htons(0x88b5));if(s<0||bind(s,(void*)&a,sizeof(a)))return 5;
 if(sendto(s,frame,sizeof(frame),0,(void*)&a,sizeof(a))!=sizeof(frame))return 6;
 struct pollfd p={fd,POLLIN,0};int n=-1;for(int i=0;i<8;i++){if(poll(&p,1,1000)!=1)break;n=read(fd,b,sizeof(b));if(n>=17&&b[12]==0x88&&b[13]==0xb5&&!memcmp(b+14,"LAB",3))break;n=-1;}
 if(n<17)return 7;
 memcpy(frame+6,"\\x02\\x00\\x00\\x00\\x00\\x01",6);memcpy(frame+14,"ACK",3);
 if(write(fd,frame,sizeof(frame))!=sizeof(frame))return 8;p.fd=s;
 for(int i=0;i<8;i++){if(poll(&p,1,1000)!=1)break;n=recv(s,b,sizeof(b),0);if(n>=17&&b[12]==0x88&&b[13]==0xb5&&!memcmp(b+14,"ACK",3)){puts("tap-roundtrip=ok");close(s);close(fd);close(ctl);return 0;}}
 return 9;
}
`,'tap-roundtrip=ok'),
 c('veth-netns','veth · network namespace routing','Create two isolated namespaces, transfer a veth endpoint, configure addresses, and ping across the link.',`#define _GNU_SOURCE
#include <sched.h>
#include <sys/wait.h>
#include <signal.h>
#include <unistd.h>
#include <net/if.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
int main(void){if(unshare(CLONE_NEWNET))return 1;
 int ready[2],go[2];if(pipe(ready)||pipe(go))return 2;pid_t child=fork();if(child<0)return 3;
 if(!child){close(ready[0]);close(go[1]);if(unshare(CLONE_NEWNET))_exit(4);if(write(ready[1],"r",1)!=1)_exit(5);char ch;if(read(go[0],&ch,1)!=1)_exit(6);
 int rc=system("ip addr add 10.78.0.2/24 dev labpeer && ip link set labpeer up && ip route show && ping -c 1 -W 2 10.78.0.1");_exit(rc?7:0);}
 close(ready[1]);close(go[0]);char ch;int ok=read(ready[0],&ch,1)==1;close(ready[0]);if(!ok){close(go[1]);waitpid(child,0,0);return 8;}
 int status=system("ip link add labv0 type veth peer name labv1");
 if(status){close(go[1]);waitpid(child,0,0);return 9;}
 /* BusyBox ip may ignore the requested peer name. Discover it only inside this private namespace. */
 struct if_nameindex *list=if_nameindex();char peer[IF_NAMESIZE]={0};
 if(list){for(struct if_nameindex *i=list;i->if_index;i++){if(strcmp(i->if_name,"lo")&&strcmp(i->if_name,"labv0")){snprintf(peer,sizeof(peer),"%s",i->if_name);break;}}if_freenameindex(list);}
 if(!peer[0]){close(go[1]);waitpid(child,0,0);return 10;}
 char cmd[400];snprintf(cmd,sizeof(cmd),"ip link set %s name labpeer && ip link set labpeer netns %d && ip addr add 10.78.0.1/24 dev labv0 && ip link set labv0 up && ip route show",peer,child);
 status=system(cmd);if(status){close(go[1]);waitpid(child,0,0);return 11;}
 if(write(go[1],"g",1)!=1){close(go[1]);waitpid(child,0,0);return 12;}close(go[1]);
 int st;if(waitpid(child,&st,0)!=child||!WIFEXITED(st)||WEXITSTATUS(st))return 13;puts("veth-route=ok");return 0;}
`,'veth-route=ok'),
 c('tcp-pressure','TCP · flow control','Fill a real loopback TCP socket with nonblocking sends, then drain and verify progress.',`#include <sys/socket.h>
#include <netinet/in.h>
#include <fcntl.h>
#include <errno.h>
#include <unistd.h>
#include <stdio.h>
#include <poll.h>
int main(void){int l=socket(AF_INET,SOCK_STREAM,0),c=socket(AF_INET,SOCK_STREAM,0);struct sockaddr_in a={.sin_family=AF_INET,.sin_addr.s_addr=htonl(INADDR_LOOPBACK)};socklen_t n=sizeof(a);
 if(l<0||c<0||bind(l,(void*)&a,n)||getsockname(l,(void*)&a,&n)||listen(l,1)||connect(c,(void*)&a,n))return 1;
 int s=accept(l,0,0),cap=8192;if(s<0||setsockopt(c,SOL_SOCKET,SO_SNDBUF,&cap,sizeof(cap))||fcntl(c,F_SETFL,O_NONBLOCK))return 2;
 char b[4096]={0};int total=0,blocked=0;for(int i=0;i<8192;i++){int r=write(c,b,sizeof(b));if(r<0){if(errno!=EAGAIN&&errno!=EWOULDBLOCK)return 3;blocked=1;break;}total+=r;}if(!blocked)return 4;
 int drained=0;while(drained<total){struct pollfd p={s,POLLIN,0};if(poll(&p,1,1000)!=1)return 5;int r=read(s,b,sizeof(b));if(r<=0)return 6;drained+=r;}
 struct pollfd p={c,POLLOUT,0};if(poll(&p,1,1000)!=1||write(c,"x",1)!=1)return 7;printf("tcp-pressure=ok bytes=%d\\n",total);close(c);close(s);close(l);return 0;}
`,'tcp-pressure=ok'),
 c('pagefaults','Memory · page fault counters','Touch anonymous pages and compare getrusage minor page-fault counters.',`#include <sys/mman.h>
#include <sys/resource.h>
#include <unistd.h>
#include <stdio.h>
int main(void){long ps=sysconf(_SC_PAGESIZE);int n=128;volatile char *p=mmap(0,n*ps,PROT_READ|PROT_WRITE,MAP_PRIVATE|MAP_ANONYMOUS,-1,0);if(p==MAP_FAILED)return 1;struct rusage a,b;if(getrusage(RUSAGE_SELF,&a))return 2;for(int i=0;i<n;i++)p[i*ps]=1;if(getrusage(RUSAGE_SELF,&b))return 3;long delta=b.ru_minflt-a.ru_minflt;printf("pagefaults=%ld page-size=%ld\\n",delta,ps);munmap((void*)p,n*ps);return delta<1;}
`,'pagefaults='),
 c('futex','Futex · shared wait and wake','Cross-process shared memory and futex synchronization with bounded wait.',`#define _GNU_SOURCE
#include <sys/mman.h>
#include <sys/syscall.h>
#include <sys/wait.h>
#include <time.h>
#include <unistd.h>
#include <stdio.h>
#include <errno.h>
int main(void){volatile int *p=mmap(0,4096,PROT_READ|PROT_WRITE,MAP_SHARED|MAP_ANONYMOUS,-1,0);if(p==MAP_FAILED)return 1;pid_t c=fork();if(c<0)return 2;
 if(!c){struct timespec t={2,0};while(!*p){long r=syscall(SYS_futex,p,0,0,&t,0,0);if(r<0&&errno!=EAGAIN&&errno!=EINTR)_exit(3);} _exit(*p==42?0:4);}
 struct timespec delay={0,20000000};nanosleep(&delay,0);*p=42;long w=syscall(SYS_futex,p,1,1,0,0,0);int s;if(waitpid(c,&s,0)!=c)return 5;printf("futex-wake=%ld child=%d shared=%d\\n",w,WIFEXITED(s)?WEXITSTATUS(s):-1,*p);munmap((void*)p,4096);return !(w>=0&&WIFEXITED(s)&&WEXITSTATUS(s)==0);}
`,'shared=42'),
 c('syscalls','eBPF · io_uring capability probe','Probe actual syscall entry points; distinguish ENOSYS from permission and argument errors. No BPF program attached.',`#define _GNU_SOURCE
#include <sys/syscall.h>
#include <unistd.h>
#include <errno.h>
#include <stdio.h>
#include <string.h>
#include <stdint.h>
int main(void){unsigned char attr[144]={0};unsigned char params[120]={0};long r;
 errno=0;r=syscall(SYS_bpf,0,attr,sizeof(attr));printf("bpf map_create result=%ld errno=%d\\n",r,r<0?errno:0);if(r>=0)close(r);
 errno=0;r=syscall(SYS_io_uring_setup,2,params);printf("io_uring_setup result=%ld errno=%d\\n",r,r<0?errno:0);if(r>=0)close(r);
 puts("syscall-probe=complete");return 0;}
`,'syscall-probe=complete')
];
