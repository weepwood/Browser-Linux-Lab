import type {Lab} from './labs';
export interface Demo {id:string;title:string;titleEn:string;description:string;descriptionEn:string;category:string;requires:'shell'|'c';file:string;source:string;expected:string}
const shell=(id:string,title:string,titleEn:string,description:string,descriptionEn:string,source:string,expected:string):Demo=>({id,title,titleEn,description,descriptionEn,category:'Linux',requires:'shell',file:'main.sh',source,expected});
export function demoCatalog(labs:Lab[]):Demo[]{
 const demos=[
 shell('system','系统探索','System explorer','查看真实内核、CPU、内存及挂载信息。','Inspect the real kernel, memory and mounts.',`#!/bin/sh
set -eu
echo '=== Kernel ==='
uname -a
echo '=== Memory ==='
head -n 5 /proc/meminfo
echo '=== Persistent storage ==='
grep ' /data ' /proc/mounts
echo 'SYSTEM_OK'
`,'SYSTEM_OK'),
 shell('process','进程与退出状态','Processes and exit status','创建子进程，等待退出，检查退出码。','Start a child, wait and inspect its exit code.',`#!/bin/sh
set -eu
sh -c 'echo "child pid=$$"; exit 17' &
pid=$!
rc=0
wait "$pid" || rc=$?
echo "child exit=$rc"
test "$rc" = 17
echo 'PROCESS_OK'
`,'PROCESS_OK'),
 shell('pipeline','文本处理流水线','Text processing pipeline','使用 sort、uniq 和 awk 统计数据，验证计数。','Count data with sort, uniq and awk.',`#!/bin/sh
set -eu
result=$(printf '%s\\n' TCP UDP TCP ICMP UDP TCP | sort | uniq -c | sort -nr)
printf '%s\\n' "$result"
total=$(printf '%s\\n' "$result" | awk '{sum+=$1} END {print sum}')
test "$total" = 6
echo "PIPELINE_OK total=$total"
`,'PIPELINE_OK total=6'),
 shell('storage','文件持久化与原子替换','File persistence and atomic replace','在临时目录完成写入、同步、重命名与读取，不触碰其他文件。','Write, sync, rename and read inside a temporary directory.',`#!/bin/sh
set -eu
dir=$(mktemp -d /tmp/bll-demo.XXXXXX)
trap 'rm -rf "$dir"' EXIT
printf '%s\\n' 'linux-lab' > "$dir/pending"
sync
mv "$dir/pending" "$dir/committed"
sync
test "$(cat "$dir/committed")" = linux-lab
echo 'STORAGE_OK (not a power-loss guarantee)'
`,'STORAGE_OK'),
 shell('network','网络接口与回环','Network interfaces and loopback','观察真实 Guest 接口、路由及回环 ICMP，不使用外网。','Inspect Guest interfaces, routes and loopback ICMP.',`#!/bin/sh
set -eu
ip addr show
ip route show
ping -c 1 -W 2 127.0.0.1
echo 'LOOPBACK_OK'
`,'LOOPBACK_OK'),
 shell('fd','文件描述符与重定向','File descriptors and redirection','观察真实进程的文件描述符，利用重定向向文件写入数据。','Inspect real file descriptors and write through a redirected descriptor.',`#!/bin/sh
set -eu
dir=$(mktemp -d /tmp/bll-fd.XXXXXX)
trap 'rm -rf "$dir"' EXIT
exec 3>"$dir/message"
printf '%s\\n' 'descriptor 3' >&3
ls -l /proc/$$/fd
exec 3>&-
test "$(cat "$dir/message")" = 'descriptor 3'
cat "$dir/message"
echo 'FD_OK'
`,'FD_OK')
 ];
 const selected=[['thread','多线程与互斥','Threads and mutex','编译 C 代码，验证两个线程的计数结果。'],['epoll-modes','epoll 事件驱动','epoll event-driven I/O','比较水平触发与边缘触发。'],['tun-packets','TUN 数据包','TUN packets','真实 IP 数据包的发送与接收。'],['pagefaults','虚拟内存缺页','Virtual memory faults','测量首次访问匿名映射页的缺页数量。']];
 for(const [id,title,titleEn,description] of selected){const lab=labs.find(l=>l.id===id);if(lab)demos.push({id:'c-'+id,title,titleEn,description,descriptionEn:lab.description,category:'C',requires:'c',file:'main.c',source:lab.source,expected:lab.expected})}
 return demos
}
