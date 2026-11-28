import {rateLesson} from './study-plan';
import {tr} from './i18n';
import type {Lab} from './labs';
import {zh,prerequisites,readProgress,markReviewed} from './course-zh';
type Lesson={stage:number;principle:string;question:string;answer:string;failure:string};
const lesson=(stage:number,principle:string,question:string,answer:string,failure:string):Lesson=>({stage,principle,question,answer,failure});
const lessons:Record<string,Lesson>={
 process:lesson(1,'fork creates a distinct process; waitpid reaps it.','Why must the parent wait?','To obtain exit status and reap the child.','Check fork and waitpid returns; inspect exit status.'),
 thread:lesson(1,'A mutex serializes the counter critical section.','Why is ++ not inherently atomic?','Read, modify and write can interleave.','Check thread creation and join; compare count.'),
 schedule:lesson(1,'sched_yield offers a scheduling opportunity, not a deterministic handoff.','Does yield guarantee the other process runs?','No; scheduler policy and runnable tasks determine this.','Compare the musl wrapper with a raw syscall; a libc stub can also return ENOSYS.'),
 socket:lesson(2,'AF_UNIX streams preserve bytes, not message boundaries.','Can read return fewer bytes than requested?','Yes; loop until the required bytes arrive or EOF.','Check both socketpair descriptors and read counts.'),
 epoll:lesson(2,'Readiness signals a possible nonblocking operation.','Does readiness guarantee a whole message?','No; a read may be partial or race another reader.','Verify epoll_ctl registration and event masks.'),
 mmap:lesson(3,'Private mappings use copy-on-write after fork.','Why does the parent retain its old value?','The child write creates a private page.','Check MAP_FAILED and child status.'),
 fs:lesson(3,'Rename changes directory entries atomically within a filesystem.','Is rename alone a crash durability guarantee?','No; sync file and directory and consider storage guarantees.','Check return values, mount mode and disk errors.'),
 tcp:lesson(2,'TCP is a reliable ordered byte stream.','Does accept create a new listener?','No; it creates a connected socket.','Check bind, listen, connect and address family.'),
 udp:lesson(2,'UDP preserves datagram boundaries but not delivery.','What happens if receive buffer is too short?','The datagram may be truncated; excess bytes are discarded.','Check bind, destination and received length.'),
 pressure:lesson(2,'Nonblocking sends report EAGAIN when capacity is unavailable.','What should a sender do after EAGAIN?','Wait for writable readiness and resume remaining bytes.','Avoid unbounded busy loops; inspect receiver progress.'),
 'epoll-modes':lesson(2,'LT reports current readiness; ET reports transitions.','Why drain until EAGAIN in ET mode?','Unread bytes may not trigger another edge.','Check O_NONBLOCK and both wait results.'),
 producer:lesson(1,'Condition variables coordinate predicate changes under a mutex.','Why wait in a while loop?','Wakeups can be spurious and predicates can change.','Check lock ownership, counts and join.'),
 fault:lesson(3,'Protection faults differ from ordinary demand paging.','Why does the write cause SIGSEGV?','The mapping has no write permission.','Check wait status using WIFSIGNALED.'),
 fsync:lesson(3,'File fsync, rename and directory fsync address distinct persistence obligations.','What is still unproven after success?','Crash behavior of the complete storage stack.','Inspect errno and host flush diagnostics.'),
 capabilities:lesson(4,'A device node is not proof that all operations work.','What distinguishes ENOSYS from EPERM?','An unavailable implementation or wrapper stub versus denied permission.','Report exact errno and the operation attempted.'),
 'tun-packets':lesson(4,'TUN presents Layer 3 packets without Ethernet headers.','Which header fields change on a reply?','Addresses, ports and relevant checksums.','Check namespace, route, packet length and checksums.'),
 'tap-frames':lesson(4,'TAP exposes Layer 2 Ethernet frames.','How does TAP differ from TUN?','TAP includes Ethernet framing; TUN carries IP packets.','Check interface UP state, EtherType and frame length.'),
 'veth-netns':lesson(4,'veth endpoints connect separate network namespaces.','Why configure addresses in both namespaces?','Each namespace has independent interfaces and routing.','Check peer names, transfer, route and ICMP.'),
 'tcp-pressure':lesson(4,'TCP flow control limits outstanding data as receive capacity falls.','Does EAGAIN directly measure TCP congestion window?','No; local send capacity and peer progress also matter.','Check partial writes, poll and receive progress.'),
 pagefaults:lesson(3,'Anonymous pages are allocated lazily on first access.','Why count minor rather than major faults?','First touches generally need no disk read.','Inspect baseline, page size and getrusage result.'),
 futex:lesson(1,'Futex waits on a shared word and wakes through the kernel.','Why recheck the shared predicate?','Wakeup is not proof that the condition is true.','Check MAP_SHARED, timeout, errno and wait status.'),
 syscalls:lesson(4,'Kernel configuration may omit optional syscall implementations.','Does ENOSYS mean the program needs root?','No; the syscall is unavailable in this kernel path.','Compare actual errno and fixed upstream configuration.')
};
export const stages=['','01 · 进程与同步','02 · Socket 与事件驱动 I/O','03 · 内存与持久化','04 · 高级网络与内核能力'];
export function lessonFor(lab:Lab):Lesson{return lessons[lab.id]??lesson(3,lab.description,'What invariant does the experiment test?',lab.expected,'Check Guest stderr and exit status.')}
// Variants have independent filenames; never rewrite the canonical or user-owned source.
export function variantFor(lab:Lab):Lab|undefined{
 const variants:Record<string,[string,string,string,string]>={process:['42','17','child exit=17','退出码改为 17'],thread:['1000','250','count=500','每线程 250 次自增'],pagefaults:['n=128','n=32','pagefaults=32','访问 32 个匿名页'],mmap:['MAP_PRIVATE','MAP_SHARED','parent=9','共享映射与私有映射对照']};
 const spec=variants[lab.id];if(!spec)return;
 let source=lab.source.replaceAll(spec[0],spec[1]);if(lab.id==='thread')source=source.replaceAll('2000','500');if(lab.id==='mmap')source=source.replace('int ok=*p==7','int ok=*p==9');
 return {...lab,id:lab.id+'-variant',file:lab.file.replace(/\.c$/,'-variant.c'),title:spec[3],source,expected:spec[2]};
}
export function renderCourse(labs:Lab[],list:HTMLElement,detail:HTMLElement,open:(lab:Lab)=>void,results:ReadonlyMap<string,string>){
 list.replaceChildren();const progress=readProgress();
 for(let stage=1;stage<=4;stage++){
  const group=document.createElement('section'),h=document.createElement('h3');h.textContent=stages[stage];group.append(h);
  for(const lab of labs.filter(l=>lessonFor(l).stage===stage)){
   const b=document.createElement('button');b.className='course-item';b.dataset.lessonId=lab.id;b.textContent=lab.title+' · '+(zh[lab.id]?.[0]??'')+(progress[lab.id]?' ✓':'');
   b.onclick=()=>{for(const button of list.querySelectorAll('button'))button.removeAttribute('aria-current');b.setAttribute('aria-current','true');detail.replaceChildren();detail.scrollTop=0;const info=lessonFor(lab),title=document.createElement('h3');title.textContent=zh[lab.id]?.[0]??lab.title;detail.append(title);const note=zh[lab.id];
    for(const [label,value] of [['底层原理',note?.[1]??info.principle],['前置知识',(prerequisites[lab.id]??[]).map(id=>zh[id]?.[0]??id).join(' → ')||'无'],['实验变体',note?.[5]??'比较不同输入与输出'],['Expected evidence',lab.expected],['Observed in this session',results.get(lab.file)??tr('Not run in this session')],['故障分析',note?.[4]??info.failure],['Active recall · 主动回忆',note?.[2]??info.question]]){const p=document.createElement('p'),strong=document.createElement('strong');strong.textContent=tr(label)+': ';p.append(strong,document.createTextNode(value));detail.append(p)}
    const reveal=document.createElement('details'),summary=document.createElement('summary');summary.textContent='查看参考答案';reveal.append(summary,document.createTextNode(note?.[3]??info.answer));detail.append(reveal);
    const run=document.createElement('button');run.textContent=tr('Open experiment source');run.className='primary';run.dataset.lessonAction='open';run.onclick=()=>open(lab);detail.append(run);const variant=variantFor(lab);if(variant){const alt=document.createElement('button');alt.dataset.lessonAction='variant';alt.textContent='打开可运行变体 · '+variant.title;alt.onclick=()=>open(variant);detail.append(alt);const evidence=document.createElement('p');evidence.textContent='变体验收：'+variant.expected+' · '+(results.get(variant.file)??'未运行');detail.append(evidence)}const review=document.createElement('button');review.textContent=progress[lab.id]?'已复习 · '+String(progress[lab.id]).slice(0,10):'标记已复习';review.onclick=()=>{try{markReviewed(lab.id);review.textContent='已复习';if(!b.textContent?.endsWith(' ✓'))b.textContent+=' ✓'}catch(e){review.textContent='记录失败: '+String(e)}};detail.append(review);const ratings=document.createElement('div');ratings.className='review-ratings';const status=document.createElement('p');status.setAttribute('role','status');for(const [rating,text] of [['again','还需复习 · 10 分钟'],['good','能够回忆 · 进入下次复习']] as const){const button=document.createElement('button');button.textContent=text;button.onclick=()=>{try{const entry=rateLesson(lab.id,rating);status.textContent='下次复习：'+new Date(entry.due).toLocaleString();detail.dispatchEvent(new Event('studychange',{bubbles:true}))}catch(e){status.textContent=String(e)}};ratings.append(button)}detail.append(ratings,status);const code=document.createElement('pre');code.textContent=lab.source;detail.append(code);detail.dispatchEvent(new Event('lessonselected',{bubbles:true}))
   };group.append(b)
  }list.append(group)
 }
}
