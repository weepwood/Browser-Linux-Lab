import type {Workspace} from './workspace';
import type {Demo} from './demo-catalog';
export function parameterLesson(kind:string,n:number):Demo{
 if(!Number.isInteger(n)||n<1||n>256)throw Error('参数必须为 1–256 的整数');
 const source=kind==='search'?String.raw`#include <stdio.h>
int main(void){int n=`+n+String.raw`,lo=0,hi=n-1,target=n-1,steps=0;
while(lo<=hi){int mid=lo+(hi-lo)/2;steps++;printf("INTERVAL %d %d %d\n",lo,hi,mid);
if(mid==target){printf("OBSERVED=%d\n",steps);return 0;}if(mid<target)lo=mid+1;else hi=mid-1;}return 1;}
`:kind==='threads'?String.raw`#include <pthread.h>
#include <stdio.h>
static pthread_mutex_t lock=PTHREAD_MUTEX_INITIALIZER;
static int count;
static void *work(void *unused){(void)unused;for(int i=0;i<`+n+String.raw`;i++){pthread_mutex_lock(&lock);count++;pthread_mutex_unlock(&lock);}return 0;}
int main(void){pthread_t a,b;if(pthread_create(&a,0,work,0)||pthread_create(&b,0,work,0))return 1;pthread_join(a,0);pthread_join(b,0);printf("OBSERVED=%d\n",count);return count!=`+(2*n)+String.raw`;}
`:String.raw`#include <sys/mman.h>
#include <sys/resource.h>
#include <unistd.h>
#include <stdio.h>
int main(void){long p=sysconf(_SC_PAGESIZE);long n=`+n+String.raw`;if(p<=0)return 2;volatile char *a=mmap(0,p*n,PROT_READ|PROT_WRITE,MAP_PRIVATE|MAP_ANONYMOUS,-1,0);if(a==MAP_FAILED)return 3;struct rusage before,after;if(getrusage(RUSAGE_SELF,&before))return 4;for(long i=0;i<n;i++)a[i*p]=1;if(getrusage(RUSAGE_SELF,&after))return 5;printf("OBSERVED=%ld\n",after.ru_minflt-before.ru_minflt);munmap((void*)a,p*n);return 0;}
`;
 if(!['threads','pages','search'].includes(kind))throw Error('Unknown lesson');
 return {id:'param-'+kind,title:'参数实验',titleEn:'Parameterized experiment',description:'预测与观察',descriptionEn:'Prediction vs observation',category:'C',requires:'c',file:'main.c',source,expected:'OBSERVED='+(kind==='threads'?2*n:kind==='search'?Math.floor(Math.log2(n))+1:n)}
}
export async function createProject(workspace:Workspace,id:string,title:string,description:string,source:string){
 const dir='project-'+id+'-'+crypto.randomUUID().slice(0,8);await workspace.mkdir(dir);
 try{await workspace.save(dir+'/README.md','# '+title+'\n\n'+description+'\n\n运行：python3 main.py（Guest 内离线 Python 环境）。\n',true);await workspace.save(dir+'/main.py',source,true)}
 catch(e){throw Error('项目创建未完成，保留独立目录 '+dir+'：'+String(e))}
 return dir+'/main.py'
}
