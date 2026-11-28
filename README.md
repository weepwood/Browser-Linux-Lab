# Browser Linux Lab

浏览器内真实 ARM64 Linux 开发与实验工作台。当前版本 0.1.0，第六批本地开发候选（基于 ca87483）。

## 本地运行

环境：Node.js 26.12.0 已验证，支持 WebAssembly JSPI 的现代浏览器（本轮 Microsoft Edge），同源 HTTP Range 与 COOP/COEP。建议 5 GiB 以上可用磁盘。

```bash
npm ci
npm run prepare:image
npm run prepare:toolchain
npm run build
npm run preview
```

访问 http://127.0.0.1:4176/，点击 Start Linux。工具链需在界面显式安装；Guest 无外部网络。测试执行：

```bash
# 预览服务运行时
npm test
```

开发模式：`npm run dev`（与 preview 使用同一个端口，不要同时启动）。测试默认使用本地 Edge 渠道。构建输出未发布。

## 使用

- 终端：xterm.js + Unkernel PTY，支持真实 Shell 输入输出、尺寸同步及重新打开。
- 文件：/data/browser-linux-lab，创建和读取最多八层目录内的 UTF-8 文本文件（最多 2,000 可见条目），支持重命名、文件名及保存内容搜索、非覆盖目录复制、二进制单文件导入导出，文件大小上限 256 KiB；保存后同步磁盘。Ctrl/Cmd+S 保存，Run 自动保存后执行。
- C：点击 Install C toolchain，将本地预先下载、SHA-256 固定并由 Guest APK 校验签名的 Alpine 包安装到持久化根文件系统；TinyCC 原生 ARM64 编译并运行。
- Shell：新建 hello.sh，Run 直接执行。Python 分支调用 Guest python3，默认 Alpine 未安装；第六批可选固定离线包已验收。
- 工作台：资源管理器、最多 32 个文档页签、双编辑器分屏、最多六个独立 PTY、命令面板（Ctrl/Cmd+K）、编译错误跳转、终端/输出/系统日志、深浅主题、专注模式、可拖动的系统信息窗口与最大化/收回。底部 Dock 管理 Runtime、History 与 Settings 三个浮窗；支持横/纵分屏、字体及主题本地配置、最近 100 次运行历史（仅当前会话，不收集终端输入）。面板尺寸从当前显示值重定向，减少动态效果优先。
- 关机：先确认同步，再执行 poweroff；失败不强制终止。关闭浏览器前建议显式关机。重启恢复磁盘数据，不恢复进程、PTY 或内存快照。

## 实验与磁盘备份

点击侧栏 Experiments 创建实验源文件（已有同名文件不会覆盖），安装 C 工具链后用 Run 执行。二十二项实验覆盖 TCP/UDP 回环、非阻塞背压、epoll ET/LT、生产者消费者、保护页故障、fsync/rename、TUN/TAP 创建、子进程网络命名空间、TUN IPv4/UDP 双向收发、TAP Ethernet 帧往返、veth 跨命名空间 ICMP、TCP 背压、缺页计数、共享 futex、eBPF/io_uring 能力探测及以下七项基线： fork/wait、pthread mutex、sched_yield、AF_UNIX socketpair、epoll、mmap 私有映射、文件同步及重命名。当前 musl sched_getscheduler 包装函数返回 ENOSYS，但 raw sched_getscheduler、sched_getparam、sched_getattr 均实际成功；内核 bpf、io_uring_setup 返回 ENOSYS，上游固定 defconfig 禁用了对应功能。

Disk backups 在关机后导出带 SHA-256 的 sparse 磁盘包 .bllbackup，稀疏包内存预算 128 MiB。恢复到随机命名的独立磁盘，重新读取并复算编码 SHA-256，显式选择该 profile 才启动；原盘不被替换。只恢复可信备份，校验和不提供来源认证。目录配置保存在浏览器 localStorage，页面重载默认选择原始工作区。不可导入任意外部文件系统镜像、不可自动删除恢复盘。浏览器配额不足时启动失败而非静默回退到内存磁盘。运行中写入失败会锁定文件修改及运行入口，保留编辑器未确认内容，可用 Export edits 独立导出。Retry disk sync 必须确认同步并验证 Guest 可写；ext4 日志中止后可能无法恢复可写或正常关机，不自动强制终止。第四批新增故障中 Recovery image：只读事务导出已提交的 IndexedDB 块，不读取不确定的内存覆盖层；可另行导出未保存编辑。Storage diagnostics 读取 Guest mounts 与 dmesg。故障标记尽力保存到 localStorage，下一次启动拒绝已标记磁盘；在 Disk backups 导入可信恢复包，选择独立新盘。恢复包可能含不一致文件系统，不能保证全部数据恢复。原始故障盘不自动修复、重置或清除隔离标记。正常关机先关闭所有已登记 PTY、确认同步，再执行 poweroff；故障盘原位正常关机仍未认证。

## 第五批新增工作流

- Experiment courses：22 项实验四阶段课程、源码、原理、当前会话实际输出、故障分析、主动回忆；不会覆盖已存在的同名源文件。
- Network workbench：Guest 接口、路由、namespace 与 socket 表；TUN 实验实际包解析、veth 实测拓扑。无宿主网络或任意流量持续捕获。
- 故障时先 Export all edits，再 Prepare checkpoint（显式确认后分离持久 store），将检查点保存到站点之外；确认全部备份后 End faulted session。此步骤不是正常关机，未同步内存写入可能丢失。不会自动执行。
- 离线检查及修复：仅输入可信已导出 .bllbackup，输出目录必须不存在；宿主需要网络取得固定哈希 APK，Guest 不联网。4 GiB 逻辑稀疏文件，预留足够磁盘。默认只读检查；显式 repair-copy 才修复副本。

```bash
node scripts/offline-recovery.mjs backup.bllbackup NEW-check-dir check
node scripts/offline-recovery.mjs backup.bllbackup NEW-repair-dir repair-copy
```

仅在检查通过后将 NEW-repair-dir/repaired.bllbackup 导入独立 profile。原输入不变，损坏严重时拒绝认证输出；不能保证所有数据可恢复。不要在原始挂载磁盘执行 fsck。

## 第六批工作流

- 课程：22 项原实验的中文原理、前置知识、变体、主动回忆与显式复习记录；4 个可直接运行的独立源码变体。学习记录保存在本站 localStorage，不是测评成绩。
- Network：2–6 个临时 namespace 节点、最多 8 条 veth、固定 10.79.N.0/24、显式路由和 ping；真实 tcpdump 采集 PCAP 并解析 ICMP。配置有界，不是通用拓扑编辑器或完整抓包器；无外网。
- 开发环境：`npm run prepare:devtools`（宿主下载固定 APK，约 83.91 MB），点击 Python / Make / Git / Network 或可选 GCC。Guest APK 签名及摘要校验、离线安装；保留 TinyCC。GCC 安装前警告可能超过 128 MiB 全盘备份/恢复预算，建议先备份源码和使用独立恢复盘。
- HTTP preview：启动临时 Python demo 或在 Guest 内自行启动本地 HTTP 服务，指定端口/路径，显式 GET。静态 HTML/text 白名单过滤 + sandbox，无脚本、远程资源、外网或宿主端口代理；暂不支持 React/Vue JS 运行预览。
- 桌面：实际内容 24 条带 Genie 近似变形（小型工具窗口），弹簧反转及取消清理；复杂窗口退回原变换，减少动态效果模式优先。
- `npm run audit:candidate` 验证本地构建资源并输出清单、许可 notices 至 artifacts/release-candidate。正式发布仍受许可与浏览器兼容性门禁约束。

## 架构

`src/runtime.ts` 管理内核、Worker、状态机、Web Locks 与 PTY；`src/workspace.ts` 管理 Guest 文件与运行；`src/toolchain.ts` 安装固定离线工具链；`src/backup.ts` 为独立磁盘备份/恢复，`src/labs.ts` 为实验，`src/terminals.ts` 为 PTY 会话管理，`src/window-motion.ts` 为浮窗动效；`src/main.ts` 为工作台界面协调，`src/style.css` 为主题及布局。

Alpine EROFS 镜像来自 Unkernel 0.2.0-261127-3b71fa5 发布制品，SHA-256 2b4d5ce3a4eaec57d772bce26d15647b1fd9fd48d52eeb2563b3a1bd66735115。虚拟内存请求 256 MiB、1 CPU；ext4 数据盘逻辑容量 4 GiB（实际 bundled template 为 4 GiB；第一批请求的 256 MiB 不会缩小模板），IndexedDB 名称 kwdisk:browser-linux-lab-v1；Web Locks 防同源标签页同时启动。无宿主文件挂载、无 Guest 外网、无凭据注入；第六批显式 Guest loopback HTTP 预览不开放宿主端口。

## 验收与边界

见 docs/acceptance-round6.md 及历史验收文档。非完整 IDE 或操作系统发行版。当前注册式窗口管理支持三个内置工具窗、共享层级、吸附预览、拖动及键盘调整尺寸、Dock 邻近放大、保留速度的弹簧几何重定向；尚不支持任意第三方应用，搜索仅扫描已保存文本且有上限（200 文件/300 结果），目录复制非事务性（200 条目/8 MiB），不提供递归删除。尚无完整语言服务、默认预装 Python、生产级沙箱审计、Firefox 启动验证或真实 OS 级崩溃恢复验证。文件路径校验是 UI 误操作保护，Guest root Shell 本身允许修改 Guest 文件，不能作为不可信代码安全边界。网络默认关闭，不代表完全防止宿主攻击。浏览器站点数据可能被清理；重要文件仍需另行备份。构建初始主 JS chunk 从约 5.41 MB（第二批）降至 3.22 MB（第三批），第四批进一步延迟 Monaco 初始化至首次打开文件，第四批初始主 JS 约 410 kB，第五批约 425 kB，第六批约 483 kB；编辑器 chunk 约 2.83 MB，运行时动态加载。这里只比较主 JS 文件体积，不代表整体传输量或实测启动时延。禁止将未验证的预览直接当生产安全环境。

## 上游及许可

Unkernel：https://github.com/pithings/unkernel；SDK MIT、内核 GPL 等按包内 LICENSE、THIRD-PARTY.md 与上游发行版条件区分。Monaco Editor、xterm.js 为 MIT；Alpine、TinyCC 等各包分别遵守其许可。本项目尚未作许可证或再分发合规最终审查，不公开分发镜像、APK 或构建产物。镜像与 APK 本地取得，不加入 Git。固定包如上游撤回，准备脚本应明确失败，不自动替换版本。

## GitHub Pages

在线开发预览：https://weepwood.github.io/Browser-Linux-Lab/

默认简体中文，页头 EN 切换英文。首次访问需要启用浏览器跨源隔离（自动），然后从 [固定上游镜像](https://github.com/pithings/unkernel/releases/download/v0.2.0-261127-3b71fa5/alpine.erofs) 下载 Alpine 文件，在网页选择镜像，校验成功后启动 Linux。镜像不上传；可选择在此浏览器记住镜像，刷新后重新校验并恢复，无需重复选择。关机后可单独清除镜像缓存。推荐使用支持 JSPI 的现代 Chrome/Edge。

离线工具链：在本地 clone 此仓库后运行 `npm ci`、`npm run prepare:toolchain` 和（需要 Python/GCC/Make/Git 时）`npm run prepare:devtools`，在网页的离线 APK 多选框选择对应 `public/toolchain/` 或 `public/devtools/` 中的 APK 文件（可多次选择，安装时逐包校验）。GCC 超过旧 128 MiB 内存格式时可使用新的流式文件备份；需要浏览器支持文件保存接口，运行中故障检查点仍有原限制。也可根据 scripts/devtools-lock.json 从固定上游 URL 分别获取 APK。

公开 Pages 不直接再分发 Linux 内核、镜像或 APK；运行时通过版本固定的上游 npm CDN 加载。详见 [Pages 部署说明](docs/pages.md)。这是开发预览，不是生产安全环境或正式版本。

## 演示中心

欢迎页及左侧播放图标均可打开演示中心。无需启动 Linux 即可预览源码，启动后支持创建独立目录或创建并运行；六个 Shell 演示无需额外工具链，四个 C 演示需编译器。每次创建独立目录，不覆盖用户文件；预期输出与实际运行状态分开显示。另有网络实验室、Python HTTP 预览和完整 22 项系统课程入口。参见 [演示专项验收](docs/acceptance-demos.md)。

## 交互式实验室

系统观察器读取真实 Guest 进程、线程、内存映射、文件描述符和调度采样；性能工作台运行实际 C 微基准。演示中心新增六个 Python 项目模板及两个可调参数的 C 实验。网络拓扑支持拖动、键盘移动、路由查询与扩展 PCAP 字段，数据包动画为实际捕获端点示意，不是逐跳追踪。详见 [专项验收](docs/acceptance-interactive-lab.md)。

## 专业系统实验室

系统观察器支持实际 pagemap present 位与进程线程生命周期采样；网络支持多节点有界 ICMP/TCP 捕获、各节点 PCAP、TCP 标志与时序；示例项目库增加五个多文件 C 工程，性能工作台增加 30 样本排序对照及比较次数拟合，教学新增二分查找参数实验。见 [专项验收](docs/acceptance-advanced-lab.md)。上述均为有界教学实验，不等于完整内核追踪、生产数据库或原生 Linux 性能认证。

## 专业分析、数学与大盘备份

协议分析器支持真实捕获包筛选、字段树/hex 联动、单方向 TCP 已捕获字节重组和同节点连接时序。数据库实验包含 B+ 树、LSM 有序段、WAL 子进程故障；数学实验包含积分、概率、最短路径和动态规划；22 项课程增加依赖图和主动复习计划。关机后可通过支持文件保存接口的浏览器使用 .bllstream 流式备份，恢复逐批校验并只创建新磁盘；旧格式 128 MiB 上限不变，不支持差量链或中断续传。见 [专项验收](docs/acceptance-deep-lab.md)。
