# Browser Linux Lab 协作指南

- 工作目录 /Volumes/data/Project/Browser-Linux-Lab；不修改其他仓库及 Obsidian 知识库。
- 优先复用 Unkernel、xterm.js、Monaco 的正式 API，禁止模拟输出冒充真实 Guest。
- 开发前核对 git status、SDK 类型声明与 docs/acceptance-m0-m3.md。使用固定依赖与锁文件。
- 保护 /data/browser-linux-lab 及 IndexedDB；禁止自动重置、删除磁盘或忽略同步失败；同源单写入，退出前确认 sync。
- 不启用未授权网络代理、宿主挂载、凭据注入或发布；Guest root 不视为可信安全边界。
- UI 使用同一套 tokens、明确布局和动效中断，尊重 prefers-reduced-motion。
- 小改动优先类型检查与定向测试；涉及运行时、存储或发布候选需真实浏览器 E2E。测试使用隔离上下文，不操作用户实际浏览器数据。
- 中文 Git commit，本地迭代；无明确授权不推送、不合并、不打 Tag、不发布。
- 记录版本、命令、实测结果及未覆盖边界，禁止将截图或成功构建等同于全面验收。

## 2026-11-28 M0–M3 交接

初始依赖基线后新建实际工作台；固定 Unkernel 0.2.0-261127-3b71fa5、Alpine 3.24.4、Monaco、xterm。独立 Worker、磁盘单写锁、真实 PTY、文件读写同步、离线 TinyCC。生产构建及 2 条 Edge E2E 通过。截图和日志保留 artifacts/（不加入 Git）。下一阶段优先目录树、文件导出与备份恢复、异常路径、UI 精修及 Linux 实验课程，不自动开启外网或云端。

## 2026-11-28 第二批交接

基于 2cb0b90，新增 Guest 目录树/文件导入导出、多文档与分屏、独立 PTY、命令面板、真实编译诊断、系统浮窗 FLIP、七实验及磁盘备份恢复。只读参考 UI-Vault 和 Unkernel 窗口策略；未改其他项目。
核实 bundled data disk 实为 4 GiB 逻辑容量（初始 547 块），旧请求 256 MiB 不缩小模板；保留原 store 名称与同源 Web Lock，禁止静默内存回退；备份仅关机执行，恢复至独立随机名称，128 MiB 稀疏上限。严禁覆盖现有持久化盘。最终生产构建、6 条 Edge E2E (29.3s) 全通过，含 7 实验、备份摘要/恢复/隔离、14 块差异、同步后非正常关闭标签页及初始化配额不足。sched_getscheduler 实测 ENOSYS，不声称完整内核 API。详见 docs/acceptance-round2.md。保留本地预览，中文提交，不发布。下一批优先处理复杂文件/窗口功能、运行中故障、跨浏览器、性能与真实实验深化。

## 2026-11-28 第三批交接

基于 adca13b：实现三个 Dock 浮窗、层级/吸附/FLIP、IDE 有界内容搜索与目录复制、纵横分屏偏好及运行历史、8 项新增 Guest 实验、写故障锁定及编辑导出、Monaco 语言按需注册与 SDK 动态加载。实际 TUN/TAP ioctl 与子进程 net unshare 成功，sched_getscheduler 仍 ENOSYS。主 JS 约 3.22 MB。真实 Edge 回归、60 秒持续运行、Chromium/WebKit 启动测试见 docs/acceptance-round3.md。Firefox 启动环境未通过。实际运行中 CDP 配额未触发，隔离 Worker 注入真实 QuotaExceededError 后 ext4 拒绝写入；明确保留失败、禁止自动重置/强停或宣称完整恢复。优先解决安全关机与故障恢复，再扩展产品；中文本地提交，不发布。

## 2026-11-28 第四批交接

基于 774f435，已提交块恢复采用固定 SDK IndexedDB schema 的单次 readonly 事务，校验 identity、块尺寸和 128 MiB 限制；未确认编辑另行导出，原盘故障标记尽力跨刷新保留，禁止启动已标记原盘。隔离测试实际证明独立恢复盘可启动、已确认文件可执行，原盘块摘要完全不变；Guest dmesg 实证 JBD2 journal abort，原位安全关机仍未完整解决。不得通过自动 stop、清空、强制重挂载或在挂载盘 fsck 规避；先保护数据及独立恢复，故障原盘操作需明确授权。新增 WindowRegistry、弹簧状态重定向、resize 与吸附预览，七项底层实验/探测（累计 22），TUN/TAP 双向数据、veth 跨 namespace ICMP、TCP 背压、缺页与 futex 实测；eBPF/io_uring/sched_getscheduler 返回 ENOSYS。Monaco 首次打开文件时按需加载，初始 JS 约 410 kB。验收与边界见 docs/acceptance-round4.md，中文本地提交，不发布。

## 2026-11-28 第五批交接

基于 19de0a3：批量脏编辑导出、显式 detach/checkpoint/end 故障协议、离线 e2fsprogs 检查及独立修复工具。只读初查 exit 0 仍报告未回放日志，修复副本 exit 1、再次只读五阶段通过，原始备份摘要不变，修复包实测独立 Edge 启动执行已确认文件并正常关机。原位修复、真实断电和任意损坏恢复未认证。新增 22 项四阶段课程、真实 Guest 网络状态/IPv4 UDP 捕获解析/veth 实测拓扑；普通窗口几何记忆、Dock 弹簧与曲线剪裁，非真正纹理曲面 Genie。关键纠错：musl v1.2.6 sched_getscheduler 是 ENOSYS stub；raw syscall 查询成功，不能再写作内核不支持。固定上游 defconfig 禁用 eBPF/io_uring，实际 ENOSYS。源代码、命令、限制、许可边界见 docs/acceptance-round5.md。保护原盘、不自动强停、不修改其他项目、不推送合并发布。

## 2026-11-28 第六批交接

基于 ca87483：实现内置工具窗 24 条带内容 Genie 变形（非完整 GPU 曲面），抑制重复原窗口绘制，保持弹簧中断/降级。可视化有界 2–6 个真实 Guest netns/veth 拓扑、静态路由与实际 ICMP PCAP；不开放宿主/外部网络。22 项中文课程、前置知识、显式复习记录及 4 个真实变体；固定 50 个 Alpine APK、Python/GCC/Make/Git/iproute2/tcpdump 离线安装与实际执行。Guest HTTP GET via SDK loopback，静态白名单 HTML + sandbox，不执行应用脚本。GCC 占用约 174 MiB，安装前警告既有 128 MiB 全盘备份预算，禁止静默提高内存限额或自动切换/清空原盘。新增 devtools lock 的来源/许可元数据与候选清单审计，不宣称完成对应源码再分发合规。保留 Firefox headless 启动阻塞、真实 Safari 未认证、eBPF/io_uring 内核缺失。验收及证据见 docs/acceptance-round6.md；候选本地冻结，不推送、不合并、不发布。

第六批最终证据：19 项常规回归、5 项最终定向重复验证、独立 20 轮 308041 ms 耐久与重启通过；GCC 后全盘备份实测明确拒绝 128 MiB 超限，正式发布须先解决大盘恢复，不得静默放宽限制。候选仅本地冻结。

## Pages 公开开发预览

本地完整构建与公开 Pages 构建分离。公开页面默认简体中文，项目子路径 Service Worker 仅添加隔离头；固定上游 SDK CDN、用户选择经 SHA-256 校验的 Alpine 镜像及离线 APK；不公开上传未审核内核、镜像或 APK。只在明确授权下推送/部署，不打正式发行 Tag。大容量备份、许可及浏览器兼容门禁继续保留。

## 2026-11-28 演示中心专项

基于 114807a，新增 6 个无依赖 Shell、4 个真实 C 编译演示；未启动可预览源码，每次在新目录创建、运行，不覆盖既有文件；真实输出与预期分开。HTTP 仍需 Python（当前 BusyBox 无 httpd）。Pages 显式选择记住已校验镜像，项目路径独立缓存，刷新重新校验，清除缓存不清除 Guest 磁盘，隔离重启实测通过。定向 E2E 5/5，双构建与独立 Pages 验收通过；详见 docs/acceptance-demos.md。保持原盘、许可、容量与发布门禁，仅本地提交。

## 2026-11-28 交互式实验室专项

基于 5885374，增加真实 Guest /proc 进程树、线程、地址映射、FD 与有界调度采样；8 项 C 微基准指标；6 个 Python 独立项目（HTTP/TCP/线程池/selectors/有界队列/JSON 键值存储）；2 个预测-运行-反馈参数实验。SVG 拖动拓扑、键盘移动、实际路由查询与 PCAP 字段，端点动画不等于逐跳抓包。保持现有主题/窗口/磁盘保护与离线权限；无物理页表、完整调度追踪、事务数据库或统计性能认证。最终独立定向 7 项通过，双构建通过；旧演示断言限定原容器后复验通过。证据见 docs/acceptance-interactive-lab.md。本地中文提交，不推送、不合并、不发布。

## 2026-11-28 专业系统实验室深化

基于 b1f38b6：实际 /proc/self/pagemap 8 页 present 0→1、fork/pthread/waitpid 与上下文切换计数；tracefs sched_switch format 不可读，不冒充内核事件追踪。多节点有界 ICMP/TCP 捕获，实际 8/44 帧、TTL 变化、LISTEN/ESTAB 和各节点 PCAP；端口过滤漏捕获改 IPv4，根因未完全确认。五个多文件 C 工程、30 个实测排序样本（比较次数斜率 1.185/2.017）、二分查找参数化教学；工作台导航、图标、页签与研究图表精修。独立 11 项累计通过，最终定向 2/2，保留选择器失败及旧新建文件偶发失败记录，双构建通过。保持原盘和发布边界，不宣称完整全站重构/生产数据库/持续追踪/全量兼容性。见 docs/acceptance-advanced-lab.md；仅本地中文提交。

## 2026-11-28 专业分析与大盘恢复专项

基于 78e167a，真实 PCAP 字段/hex、TCP 3 B 重组及连接时序；B+树21键、LSM有序段、WAL真实子进程 exit 77 三场景及 CRC 拒绝；四个实际数学实验；22课依赖图与显式间隔复习；工作台侧栏调宽/记忆。BLLSTREAM2 独立关机分块备份和新盘恢复，真实 GCC 181592555 B 恢复并编译执行，旧128 MiB限制不放宽；目标第300个put故障注入，原592块指纹不变，未登记半成品。定向12/12、双构建通过，最终图形专项复验1/1；不宣称生产数据库、完整全站重构、差量链备份、恢复续传、在线故障恢复、真实系统文件选择器或全部浏览器认证。见 docs/acceptance-deep-lab.md；原盘、其他项目、发布门禁不变，仅本地中文提交。

## 工作台 UI 与产品逻辑治理

基于 f0c600a；实际审查原 UI，7 项导航、8 个专业实验入口前置、快速演示筛选、子页返回、命令直达、真实工具链前置状态、模态内反馈、欢迎页与空终端状态、文件树及 Dock/窗口图标；固定 Lucide 0.468.0 (ISC) 与许可清单，新增 workbench-ui/ui-icons/workbench.css，统一主题/Monaco/xterm。保留原所有实验、数据和安全语义。设计及问题任务池见 docs/ui-product-audit.md，定向 9/9，双构建通过，最后专项复验 3/3（含真实存储/数学/TCP/课程），独立累计 10 项通过。仅本地中文提交，未推送/合并/发布。

## UI 与产品体验第二批

基线 c7aeb7a；十个大型实验弹窗迁移普通页面，Hash 导航、浏览器历史、编辑器与 PTY 生命周期独立、滚动/参数/课程状态保留。网络三阶段、系统分区、课程搜索、数学/存储双栏；Lucide/原生控件、共享命令路由、真实 busy、短可取消动效、移动覆盖文件栏及键盘焦点。真实未保存源码跨页面后运行通过，原磁盘隔离故障注入 592 块哈希不变；累计独立定向 13 项通过，最终参数/系统专项 2/2，双构建通过；保留中间 HTTP 导航失败与参数误跳回 IDE 的修复证据。未完整合并所有实验资源/统一取消队列、未重写 Genie 或完成全量兼容性/发布许可。见 docs/ui-workspace-round2.md，仅本地中文提交，不推送、不发布。

## UI 与产品体验第三批

基线 3e12ffc；六列真实报文列表/节点过滤/键盘选中、字段与 Hex 可调分栏、系统指标/内存表、数学指标及原始数值表；公共原生工具栏/tab/表格/指标/分割器、43 项资源命名空间和四个课程关联、TaskGate 串行任务、实际 AbortController 全局取消入口、输入锁定。ExtentMotion 保留反向速度、共享导航指示器，保留原窗口/Genie。研究域绑定拆分，四模块按需加载。累计独立 10 项通过，最终 4/4，Chromium/WebKit 实际十页面/启动/PID1/关机通过，Firefox 启动 profile 阻塞；双构建通过，未全量耐久/许可/无障碍认证，不宣称正式准入。详见 docs/ui-workspace-round3.md。原盘及其他项目保护，仅本地中文提交，不推送、不发布。

## UI 与产品体验最终收口 · V0.1 候选

基线 f44764f；拓扑/预测/进程/备份状态与失效证据治理、稳定 EditorTabs、存储源码按需加载、导航与后台动画资源清理。实际发现 Lucide SVG 使 Genie 降级，修复安全白名单，保留24片段变形及隔离边界。常规、历史及耐久累计37独立用例均有通过证据（含失败修复及定向复验，非最终一次全量），最终窗口3/3、22布局、Chromium/WebKit、双构建与清单通过，5分钟20次执行308671ms及重启。原隔离盘592块哈希不变。88制品/110916124字节、50开发APK、75依赖、11许可声明，Pages 递归禁止未审核二进制；本地Pages真实运行已验证。Firefox仍在进程启动配置目录阻塞，原生Safari/小时耐久/完整许可/在线故障大盘恢复未完成，不宣称正式准入。详见 docs/ui-release-candidate.md；只本地中文提交，不推送不发布。

## V0.1 正式版本发布阻塞专项

基线760ee0b，功能冻结；官方npm audit 75依赖0已知漏洞（非Guest全量审计）；57 APK条目/55不同文件名/39提交/40对应APKBUILD由固定提交镜像取证，7工具链pin锁定；Unkernel tag及许可文件一致，完整对应源码/再分发仍未认证。故障已分离大盘 BLLSTREAM2 检查点181613075B、原隔离盘块哈希一致；扩展独立偏移副本 e2fsck，日志回放、host fsync、只读复查、180135595B修复档、真实 QUOTA_BASELINE/GCC 执行及关机通过；截断拒绝、legacy回归、故障独立可换行操作区、390px touch 与十工作台操作通过。Firefox独立profile初始化仍失败、Safari须用户启用允许远程自动化；仅小时级harness短测，不冒充小时耐久，未留后台任务。双构建/清单通过，保留公开制品限制、不宣称正式准入。详见 docs/release-blockers.md。保护原始数据，仅本地中文提交，不推送不发布。

## 统一设置与缓存管理

基线420b2b3，四页设置集中外观语言/磁盘备份/本地缓存/故障恢复，保留磁盘快捷入口与故障提示。清理仅明确所属镜像缓存条目及当前标签资源引用，不删持久盘、同源其它数据、设置、学习记录或浏览器HTTP缓存；需关机/无脏缓冲/确认/原排他锁。真实 Guest 文件持久验证、Pages 镜像及 APK 选择清理、Genie与故障恢复通过。详见 docs/settings-cache.md；仅本地中文提交，不推送、不发布。
