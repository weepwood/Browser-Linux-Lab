# 专业系统实验室深化专项

基线 b1f38b6；2026-11-28。仅修改 Browser-Linux-Lab。所有实际 Guest 运行及故障试验使用独立 Playwright context，不接触用户原始持久化磁盘；只读参考 UI-Vault-unified 的 DESIGN.md（214210b）及固定上游 Unkernel wmfx.ts。不推送、不合并、不发布。

## 01 · 操作系统

- 新增一次性 C 生命周期探测：8 个匿名页 mmap，读取 /proc/self/pagemap 的 present/swapped 位，首次写入后再读；实际 present 由 0×8 变为 1×8，swapped 均 0。图形由真实结果生成，不读或显示物理页框号，不推断页表层级。Guest 不支持时保留真实 errno/不可用状态。
- 实际 fork 子进程、pthread_create 工作线程，管道同步父进程观察时机，4 轮约 100 ms 线程 /proc 状态及 voluntary/nonvoluntary_ctxt_switches 采样，waitpid 回收 exit=17。保留既有进程树、资源映射和 FD 关系图。当前探测只读检查 /sys/kernel/tracing 和 /sys/kernel/debug/tracing 的 sched_switch format，均不可读；没有挂载 tracefs、改变内核配置或启用 tracing。未证明内核编译时不存在 ftrace，不将采样当作事件追踪。非持续实时监控；线程退出可能造成记录缺失。

## 02 · 网络

- 保留有界 2–6 节点、8 链路、隔离 namespace、静态路由、草稿拖动及既有源端 PCAP 导出。每个节点独立 tcpdump，确认 listening 后发送测试流量；单次 5 s、40 帧、128 B snaplen，退出及临时目录清理。TCP 模式需离线 Python，指定拓扑内部地址/固定测试端口 18762，使用临时一次性回显服务，ss -ltn 与 ss -tn 实际快照，外网仍禁用。
- 多节点 PCAP 独立导出；公共 Guest 时钟时间戳排序，同时间戳不推断先后，路由器入出重复帧不是独立报文。实际 ICMP 共 8 帧（client 2/router 4/server 2）；请求 TTL 64 → 63，经目的端真实捕获，应答反向同理。实际 TCP 共 44 帧（11/22/11），SYN、SYN+ACK、ACK、PSH+ACK、FIN+ACK，实际 LISTEN/ESTAB 和回显 TCP_ECHO_OK。解析 IPv4 首部、TCP 端口/seq/ack/window/flags、ICMP 字段；checksum 仅展示读取值。首次 TCP 端口过滤仅源端有 11 帧，换成隔离 netns IPv4 捕获后实测三个节点均取得完整样本；未证明上游过滤实现的具体根因。捕获可因丢包/预算不完整，界面明确列每节点帧数（0 表示未捕获），不是完整协议栈、长时间抓包或任意连接状态重构。TCP 连接与报文观察不等于完整 TCP 状态机追踪。
- 实验无宿主抓包、网络权限扩大、默认 Guest 路由变更。保留此前端点动画的限制，不将它当逐跳时间动画。实验拓扑与捕获结果分别展示。

## 03 · 多文件 C 工程

每个模板生成独立目录 README.md、project.h、project.c、main.c、run.sh；使用已有 Workspace 创建不覆盖语义，run.sh 在临时文件编译并执行，退出清理。实际 TCC 验证五项：
- 有界线程池 C_POOL sum=338350；四个线程共享索引、独立结果槽，非动态线程池服务。
- epoll Reactor C_REACTOR mask=7，三组 socketpair 就绪与读取；非生产级持续事件循环。
- HTTP 回环 C_HTTP status=200，临时端口、fork 客户端、完整响应及退出校验；不开放宿主端口。
- 追加事务日志 C_WAL replay=12，固定记录及校验值、提交标记、忽略未提交尾部；非完整事务数据库或断电保证。
- 追加式键值引擎 C_STORE value=42，13 B 固定 little-endian 编码、FNV 风格校验、fsync、关闭后重开，重放更新与删除墓碑、忽略不完整尾部。首次复验发现两个 lookup 共享输出变量导致结果被覆盖，分离变量后通过。非并发事务、索引引擎或生产数据库，不保证断电恢复。五项均真实 exit 0，原 6 Python 和 10 演示保留。

## 04 · 科学性能实验

固定 seed=123、同一输入、相同编译器、N=1000/2000/4000、qsort/插入排序交替执行；每组一次预热及五次正式测量，共 30 条实际样本。编译一次，输入复制在计时外，逐次验证结果有序。输出原始 CSV、均值、样本 SD（分母 n-1）、中位数、确定性比较次数、log-log 最小二乘斜率。实际比较次数 qsort 21957/50299/113519、Insertion 248540/998722/4073950；斜率 1.185/2.017。一次定向复验中位数 qsort 2.780/4.630/10.350 ms、Insertion 1.370/4.950/20.420 ms。不同运行时间有变动，不承诺原生性能或理论复杂度证明。qsort 是 libc 接口，不假定其内部必然为 quicksort；计数是实际比较函数调用。SD 不是置信区间；未做跨宿主、编译器优化级别对照或因果性能认证。

## 05 · UI

参考 UI-Vault 工具型信息层级、轻分隔、独立滚动；参考 Unkernel 保留已有可中断弹簧、减少动态效果与资源清理。实际改动：导航分组、统一自绘 SVG 线性图标（非复制开源图标文件）、激活指示、欢迎页入口、页签短文件名/完整 aria-label 与 title、固定页头、研究表格、捕获摘要、模型图和主题适配 CSS。继续使用 Monaco、xterm 与原 WindowRegistry；未全面重写 IDE 或新 GPU Genie；新模块以中文为主，英文模式部分新文案仍中文。检查实际截图 science/network/lesson。

## 06 · 教学

保留双线程、匿名页两参数实验；新增真实二分查找末项实验（N=1–256）。显示前置知识、显式标注的理论区间图、折叠推导及主动回忆、预测与实际误差。真实 N=128，比较 8 次、预测 8、误差 0；实际程序输出每个 lo/hi/mid。理论图与 Guest 证据独立，不自动代填学习掌握记录。现有 22 课保持。

## 验收

- 本地 build + Pages build 通过，主 JS 547.11 kB / gzip 159.10 kB，仍有大 chunk 警告；Monaco 按需加载、Pages 不分发未审查内核/镜像/APK。
- 首轮新增用例 1/2，TCP 端口过滤漏捕获；改为 IPv4 后网络专项 1/1（19.0 s）。累计定向 9/11（1.5m）：分页图选择器未加数字属性引号，及既有突然关页持久化用例新建文件阶段未完成。选择器修正后实际页图断言通过；新增存储引擎发现共享输出变量，修正后最终独立定向 2/2（12.2s），包括五 C 工程及页图、30 样本、二分实验，以及旧增量磁盘突然关页恢复（592→601 块，14 块发生变化）。旧新建文件首次失败根因尚未确认，复验成功不保证消除偶发问题。独立累计 11 个用例均至少一次通过（不重复计数）；最终新增模板只影响独立定向范围，未在最后小改动后重跑其余九项。
- 回归覆盖原 10 演示、6 Python 项目、PTY/编辑/分屏/多终端/文件导入导出/诊断、备份恢复、突然关页及配额拒绝、拖动/动画/窄屏、进程与参数实验。未执行全部历史 E2E、小时级耐久、重新认证全部浏览器。原大容量备份及正式许可阻塞保持。
- 日志 artifacts/advanced-test.log、advanced-net2.log、advanced-final.log、advanced-life2.log、advanced-life3.log、advanced-retry.log、advanced-build-final.log、advanced-pages.log；截图 artifacts/advanced-science.png、advanced-network.png、advanced-lesson.png（已查看）。所有结果来自实际工具；本地开发提交，不更新线上站点。
