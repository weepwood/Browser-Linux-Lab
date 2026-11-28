// 中文解释补充原始可运行实验；学习状态独立于 Guest 数据。
type Note=[string,string,string,string,string,string];
export const zh:Record<string,Note>={
process:['进程创建与回收','fork 后父子进程有独立虚拟地址空间，返回值区分执行分支；waitpid 回收子进程并取得退出状态。','为什么父进程需要 wait？','回收僵尸进程并读取退出状态。','检查 fork 返回值和 WIFEXITED/WEXITSTATUS。','改变子进程退出码，预测父进程结果。'],
thread:['线程与互斥','线程共享地址空间。计数器自增是读、改、写三步；互斥锁使临界区串行化。','为什么 ++ 不能保证原子性？','两个线程可能读到同一旧值，导致更新丢失。','检查创建、加锁、解锁与 join；验证计数。','改变循环次数，验证总量 N×M。'],
schedule:['调度与让出 CPU','sched_yield 提供重新调度机会而非确定交接。musl 包装函数与原始系统调用必须分别验证。','yield 保证另一个线程运行吗？','不保证，取决于可运行队列和调度策略。','比较 libc 和 syscall 返回值；不要把包装层 ENOSYS 当作内核缺失。','比较多次 yield 前后的调度统计。'],
socket:['本地流式套接字','AF_UNIX SOCK_STREAM 提供有序字节流，而不是消息。一次 write 不对应一次 read。','read 能返回更少字节吗？','能，需循环处理部分读写和 EOF。','核对返回长度、描述符及错误码。','将一次发送拆成多个片段。'],
epoll:['就绪通知','epoll_wait 通知描述符的就绪状态，应用仍需执行非阻塞 read/write。','就绪是否代表完整消息到达？','否，可能只有部分数据。','核对注册事件、超时、返回事件掩码。','比较空管道与写入后的就绪。'],
mmap:['虚拟内存与写时复制','私有匿名映射在 fork 后逻辑共享，写入触发 COW，父进程数据不应改变。','子进程修改为何不影响父进程？','写时复制建立独立物理页。','检查 MAP_FAILED 和子进程退出状态。','对照 MAP_SHARED 与 MAP_PRIVATE。'],
fs:['文件原子替换','同文件系统 rename 原子更新目录项，但不等同于断电后的持久性。','rename 足以保证持久性吗？','不足，文件和目录同步及底层存储保证均重要。','检查写入、同步和 rename 的结果。','改变写入内容，检查替换后的字节。'],
tcp:['TCP 回环','TCP 通过序列号、确认和重传提供有序字节流；listen 与 accept 返回的套接字职责不同。','accept 会替换监听 socket 吗？','不会，返回独立的已连接 socket。','检查 bind/listen/connect/accept。','改变消息长度，处理部分读取。'],
udp:['UDP 数据报','UDP 保留消息边界但不保证送达。最小首部 8 B，包含端口、长度与校验和。','接收缓冲区过短会怎样？','当前数据报可能截断，多余字节丢弃。','检查目标地址和实际接收长度。','缩小接收缓冲并观察截断。'],
pressure:['非阻塞与背压','当发送速率超过消费速率，缓冲容量 B 耗尽，非阻塞写返回 EAGAIN。','EAGAIN 后应如何处理？','等待可写事件，继续发送未完成的数据。','避免忙循环，核对实际读写字节。','改变发送缓冲区并比较填满时字节数。'],
'epoll-modes':['边缘与水平触发','LT 持续报告就绪，ET 主要报告状态变化；读取至 EAGAIN 避免遗留数据。','ET 为什么需要排空缓冲？','未读数据可能不再触发新的边缘。','检查 O_NONBLOCK 和第二次 epoll_wait。','比较部分读取与完全排空。'],
producer:['生产者消费者','有界队列满足 0≤count≤capacity，条件变量在锁保护下等待谓词。','为何用 while 而非 if 检查条件？','唤醒可能虚假，谓词可能已变化。','检查锁、队列边界、总和与线程退出。','改变队列容量并检验和不变量。'],
fault:['内存保护异常','访问只读映射的写操作产生保护异常；与首次访问匿名页的普通缺页不同。','为何收到 SIGSEGV？','映射禁止写入，权限检查失败。','读取 waitpid 信号状态，不在父进程直接触发。','比较只读和可写映射。'],
fsync:['文件同步与事务边界','先写临时文件、fsync 文件、rename、fsync 目录，分别保护内容与目录项。','成功是否证明任意断电可恢复？','否，仍依赖宿主 flush 和设备语义。','查看 ext4 日志、同步返回及磁盘故障状态。','比较只同步文件和同时同步目录的语义。'],
capabilities:['能力探测方法','设备存在不代表 ioctl 支持。应区分接口层、权限、内核配置、参数与真实运行。','ENOSYS 与 EPERM 有何区别？','接口未实现或包装层拒绝，与权限拒绝不同。','分别记录操作和 errno。','比较 libc 调用与原始 syscall。'],
'tun-packets':['TUN 三层数据包','TUN 暴露 IP 数据包。IPv4 IHL×4 为首部长度，UDP 长度包括 8 B 首部。','回包需修改哪些字段？','源目的地址、端口和必要校验和。','核对路由、IP 长度和校验和。','改变 UDP payload，重新验证长度。'],
'tap-frames':['TAP 二层帧','TAP 暴露 Ethernet 帧；普通 Ethernet II 首部为 14 B，EtherType 指示上层协议。','TUN 与 TAP 区别？','一个提供三层包，另一个提供二层帧。','检查 UP 状态、帧长与 EtherType。','改变自定义帧 payload。'],
'veth-netns':['命名空间与路由','网络命名空间隔离接口、路由及 socket；veth 将两端虚拟接口连接。','为什么两边都需地址配置？','各自有独立网络栈和路由表。','检查 peer、地址、路由和 ICMP。','加入第三个路由节点，验证跨网段转发。'],
'tcp-pressure':['TCP 流量控制','发送受接收窗口及本地缓冲约束；EAGAIN 不能直接测量拥塞窗口 cwnd。','EAGAIN 是否直接表明网络拥塞？','否，也可能由本地缓冲或接收端读取速度引起。','核对部分写入、poll 和读取进度。','改变 SO_SNDBUF，比较背压阈值。'],
pagefaults:['缺页与按需分配','匿名页首次访问通常触发 minor fault；N 个不同页通常产生约 N 次增量，需基线对照。','为何是 minor 而非 major fault？','一般不需要从磁盘读取缺页内容。','检查 page size、基线、getrusage。','改变访问页数并比较计数。'],
futex:['共享内存与 futex','用户态谓词配合 FUTEX_WAIT/WAKE，在共享映射上实现跨进程等待与唤醒。','唤醒后为何仍需重查谓词？','唤醒不是条件已成立的证明。','检查 MAP_SHARED、超时和子进程状态。','改变共享值和等待时序。'],
syscalls:['可选内核系统调用','系统调用是否存在由内核配置和实现决定；当前固定 defconfig 禁用 BPF_SYSCALL 与 IO_URING。','ENOSYS 能否通过 root 解决？','不能，需区分缺失实现和包装函数。','比较原始系统调用 errno 与固定源码配置。','验证配置开启后的独立内核，不修改稳定运行时。']
};
export const prerequisites:Record<string,string[]>={thread:['process'],schedule:['process'],producer:['thread'],futex:['process','thread','mmap'],epoll:['socket'],tcp:['socket'],udp:['socket'],pressure:['socket'], 'epoll-modes':['epoll','pressure'],fault:['mmap'],pagefaults:['mmap'],fsync:['fs'],capabilities:['schedule','socket'],'tun-packets':['udp','capabilities'],'tap-frames':['capabilities'],'veth-netns':['tcp','capabilities'],'tcp-pressure':['tcp','pressure'],syscalls:['capabilities']};
export function readProgress(){try{const p=JSON.parse(localStorage.getItem('bll-study-v1')||'{}');return p&&typeof p==='object'&&!Array.isArray(p)?p:{}}catch{return {}}}
export function markReviewed(id:string){const p=readProgress();p[id]=new Date().toISOString();localStorage.setItem('bll-study-v1',JSON.stringify(p))}
