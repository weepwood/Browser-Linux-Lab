# 交互式计算机科学实验室专项

2026-11-28；基线 5885374。仅修改 Browser-Linux-Lab。全部浏览器运行测试使用 Playwright 独立 context，未读取或修改用户原始浏览器磁盘；不改变持久化和发布门禁。

## 01 系统观察

system-observer.ts：Guest /proc 状态树（最多 200 行），以 PID/PPID 建立层次。线程最多 64 行、地址映射和描述符各最多 80 行；缺失 RSS/虚拟内存显示未知而非零。点击进程读取 /proc/PID/task、status、maps、fd 和 sched；地址映射按真实区间长度生成相对条形，FD 显示实际 readlink 目标，不是物理页表、文件内容或宿主数据。身份检查比较同次读取前后 starttime；进程瞬时退出可能失败，不把未知状态伪造为数据。
定时采样六次 /proc/PID/stat，每约 200 ms，核对同一 starttime；实测 PID 1 状态 S，采样时点 0/200/410/620/830/1040 ms，CPU ticks 4。不是调度事件追踪或完整切换时间轴。界面无自动轮询、无后台采集。停止及磁盘错误清理观察数据。未做页表、物理帧、全线程持续追踪。

## 02 网络

现有有界拓扑支持 SVG 鼠标拖动、键盘方向键和即时边更新；仅改变草稿展示布局，不改变真实路由。保留既有 namespace/veth 隔离、地址范围、静态路由与 PCAP 边界。增加每节点实际 ip route get 结果（不可达允许如实输出，不视为成功路由）；经典 PCAP 解码显示 IPv4 IHL、长度、TTL、ID、checksum 字段与 ICMP type/code/id/seq。checksum 是读取字段，不声称已计算验证。实际 264 B PCAP 内两帧各 104 B，IP 总长 84、首部 20，源请求 TTL 64、应答 TTL 63、type 8/0 code 0。成功实验显示端点运动示意，非逐跳捕获或真实时间比例；reduced-motion 下仅静态线。未实现任意交换机、IPv6、完整协议解码或持续捕获。

## 03 示例项目库

六个 Python 标准库独立目录模板，分别生成 README.md/main.py，保存后复用现有实际 runner。需要已安装固定离线 Python 开发工具，不自动安装。每次随机目录，不覆盖已有文件，部分失败保留目录。HTTP (TCPServer, Guest loopback 临时端口, GET 200)、TCP echo (真实字节流及半关闭)、ThreadPoolExecutor (100 项平方和 338350)、selectors socketpair 三事件、Queue 有界生产消费平方和 285、JSON 文件键值存储 (fsync 文件、原子替换、fsync 目录、重新读取 count=2)。六项均真实 exit 0 并出现各自 OK 标志。最后一项不是 SQLite 或完整事务数据库，不保证断电恢复；网络服务示例是一次性自测，不开放外网或宿主端口。

## 04 性能

benchmark.ts：独立 /tmp staging 真实编译并执行 C，N 限制 1000–100000，清理临时目录。不覆盖用户源文件。CLOCK_MONOTONIC 测 qsort、原始 SYS_getpid 循环、128 页首次触碰及 1 MiB 临时文件写入；getrusage 提供 minor faults、进程最大 RSS、用户/内核 CPU 时间。实测 N=10000，排序 38.745 ms、getpid 总计 2.760 ms、内存 0.055 ms、I/O 0.165 ms、缺页 128、max RSS 1020 KiB、用户 CPU 42.885 ms、内核 CPU 0.000 ms。单次测量，计时分辨率与 Wasm 环境影响结果，I/O 不含 fsync，不是磁盘吞吐或原生 Linux 性能结论。零 CPU 时间是接口返回值，不证明无内核工作。未实现性能火焰图、统计置信区间或后台监控。

## 05 桌面与布局

新增系统观察、项目、参数教学入口；采用现有 dialog、主题令牌、工作区编辑器、窗口和动效，观察面板双栏、紧凑表格、滚动边界、窄屏单栏、可滚动工具轨、sticky 页头、reduced-motion 处理。实际截图已检查 observer/network/parameter。不是 IDE 全站重构，未新增 GPU Genie 或更改 WindowRegistry 核心；新研究模块中文为主，英文模式尚未全面汉化反向适配。

## 06 教学

两个真实参数化 C 实验：N=1–256，用户输入预测，生成独立源文件、编译、运行、提取 OBSERVED 和 exit 0、计算绝对误差。双线程 2N 推导（N=37，预测/实测 74），匿名页首次触碰 N 页近似（N=32，预测/实测 32），两项误差 0。页错误不保证任意系统精确 N。显示本次反馈，不自动标记掌握，不新增永久学习记录；保留已有 22 项课程。尚非完整参数化课程或间隔复习系统。

## 验收

- npm run build 和 npm run build:pages 通过；本地主 JS 523.87 kB / gzip 151.08 kB，仍有大 chunk 提示；Monaco 仍按需加载。Pages 不打包未审查内核/镜像/APK。
- 初次新增专项 2/2 (27.0s)。最终定向 4/5 (41.3s)；失败为旧测试全局 .demo-card 同时匹配新增项目六张卡（16 而非原十张）。修正断言容器范围，不删除原验收条件。复验 3/3 (17.6s)。独立用例合计 7 项最终通过（research 2、lab 2、demos 1、round5 2），未重复计数。
- 定向覆盖实际进程、调度采样、八项基准指标、两参数实验、六项目、鼠标/键盘拓扑、PCAP 字段、动画元素、原十个演示、PTY、文件保护、持久化重启、跨标签排他、窗口/窄屏、课程与编辑备份。未运行完整历史全量、小时级耐久或重新认证跨浏览器；未修改稳定内核、备份预算或原盘。
- 实际日志 artifacts/research-test.log、research-final.log、research-regression2.log、research-build-final.log、research-pages-build.log。截图 artifacts/research-observer.png、research-network.png、research-parameter.png，已人工查看。公开网站不更新，本地中文提交。
