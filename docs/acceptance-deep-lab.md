# 专业协议、存储、数学与教学深化

2026-11-28；基线 78e167a。仅修改 Browser-Linux-Lab。全部真实执行及故障实验在 Playwright 独立浏览器 context，未访问用户原始磁盘。未推送、合并或发布。

## 02 协议分析
- 复用现有真实多节点 ICMP/TCP PCAP；有界 classic PCAP、Ethernet/SLL/SLL2，IPv4 头长度/总长度/分片约束，TCP 端口/序列号/ACK/flags/window/payload，ICMP 类型/编码/ID/序列号。字段树、偏移 hex 高亮、筛选、独立滚动、同节点双向报文时序及原各节点 PCAP 导出。
- 真实 TCP 44 帧，源端 11 帧；PSH+ACK 选中 payload 时实际高亮 6c 61 62，单节点单方向重组 lab（3 B）。按 SYN 基准处理 32 位序列号、重复重叠字节、冲突/缺口/截断、64 KiB 上限、多个不同 SYN 起点拒绝；不跨节点重复计算。无完整连接/丢包保证、任意 TCP 会话分割、IPv6/加密内容解码、pcapng 或完整 Wireshark 兼容。
- 截图 deep-packets.png 已查看。时间来自共同 Guest 时钟，不推断同时间戳先后。

## 03 数据库原理
- 实际 Guest Python 标准库独立临时目录，源码可查看。B+ 树 21 个乱序键、最多 3 键节点、分裂及根增长、更新 key=8 为 999、全部查找和叶链遍历，与有序参考验证；三层真实结构，内存教学索引，未做删除再平衡、磁盘页或并发。
- LSM 两个磁盘有序段，写临时文件、fsync、replace、目录 fsync；合并结果 [[1,10],[2,99],[3,null],[4,40]]；墓碑保留；非完整 LSM 层级、布隆过滤器或压缩调度。
- WAL 长度+CRC32 框架、事务 pending/commit；独立子进程真实 os._exit(77)。未提交更新恢复 42，部分提交记录恢复 42/torn=True，完整提交并同步后恢复 99；损坏 CRC 拒绝。不是整机断电、并发事务或生产数据库保证。实际 STORAGE_LAB_OK。截图 deep-storage.png。

## 04 数学实验
四项真实 Guest Python 参数 N=1–128，预测、理论/参考、实际、误差、刻度曲线与原始序列。积分复合梯形 N=32: 0.74676425 vs erf 0.74682413，误差 0.00005988；Bernoulli 固定 seed 123，6400 次，均值 0.495，理论标准误 0.00625（非置信区间）；Dijkstra N=10 终点距离 6，与闭式参考一致；零钱 DP 金额 6 得 2，与独立 BFS 一致。原复杂度和三参数 C 实验保留；未覆盖完整数值分析/概率/图算法课程。实际截图 deep-math-*.png。

## 05 UI
复用现有 Monaco、xterm、主题、WindowRegistry/可中断空间动画；共享侧栏新增有界鼠标/键盘调宽、宽度本地记忆、折叠和响应式降级，窄屏保持原尺寸，减少动态效果继续有效。新增分析器/数学/存储面板使用同一设计令牌与独立滚动，字段树与 hex、坐标刻度、源码折叠、课程固定头。依据真实截图修正旧 toast 遗留及图表刻度。不是全站逐页彻底重构，未新增 GPU Genie、未完整双语化。截图 deep-desktop.png。

## 06 教学
22 课程前置依赖图（SVG 真实已有依赖元数据与节点跳转）、文本可访问路线、主动回忆评分，独立本地记录，不更改原已复习记录；again=10分钟，good=1/3/7/14/30/60天阶梯，非适应性记忆模型、无后台通知/跨端同步，未运行不会自动掌握。刷新后评分记录保留。实际截图 deep-study.png。

## 07 大盘流式可靠性
- 新 BLLSTREAM2 格式：4 GiB 原有几何，256 块一批（最大约 1 MiB 有效数据），固定排序稀疏键，块长 0/4096，SHA-256 链覆盖头/批次/最终摘要。复用固定 SDK IdbStore.open/getBlocks/save/seed/count，保留 Web Locks 关机排他。导出使用文件 writable，不构造完整 Blob；索引键仍一次读取，不能声称常数内存或测得内存峰值。恢复 Blob.slice 两遍：先完整验证文件，再新盘分批事务写入并逐块读回校验、计数/身份确认后登记。目标预先隔离标记；失败清理仅目标，若清理失败保留隔离；突然关闭可能留未登记孤立目标，不自动清除其他数据。校验链防意外损坏，不是认证签名。
- 原 BLLBACKUP1 及 128 MiB 内存上限、运行中故障 checkpoint 保留；支持文件保存接口的浏览器提供单独流式按钮。无需放宽旧预算。自动化用真实 OPFS 文件 writer，替代的是原生 picker 选择步骤，未实测真实桌面系统文件选择器交互。无需文件整体读入；未做差量链备份/中断续传或大盘在线故障恢复。
- 两次实际隔离 GCC 环境：181727987 B 与 181592555 B（均超过 128 MiB）。篡改单字节 checksum mismatch，未登记新盘；完整文件恢复为独立磁盘，真实启动、读取原 C 文件、用恢复的 GCC 编译执行 Hello from Linux! / exit 0。未认证物理介质断电或全 ext4 离线 fsck。
- 确定性 IDB 故障注入在目标第 300 个 put 抛 QuotaExceededError（首批已成功提交）；不修改源，未登记半成品，592 个原盘块 SHA-256 全部一致，原盘可启动并执行原文件。原历史突然关页实际增量写 14 块、配额拒绝、旧格式损坏拒绝与恢复回归通过。

## 验收
- deep-final.log 2/2 (38.9s)；deep-regression.log 12/12 (1.3m)，包括新存储、四数学、真实 TCP、课程、GCC 大盘、故障注入、侧栏、原 PTY/持久化/多标签排他/动效/文件保护/多文档/备份/配额/课程/编辑导出。首次课程跳转选择器错误导致中止，修复后通过。最后新增图形依赖图的测试对水平 SVG path 可见性判定错误，改为验证 SVG 可见和路径实际长度；保留首次失败记录。最终针对图形改动定向复验 1/1 (22.0s)。
- 本地与 Pages 构建通过；最终主 JS 575.95 kB / gzip 169.63 kB，仍有大 chunk 提示；Monaco 按需加载，Pages 不再分发未审核内核/镜像/APK。未重新跑全部历史测试、小时级耐久、Firefox/Safari 或正式许可验收。
- 证据 artifacts/deep-test.log、deep-final.log、deep-regression.log、deep-graph.log、deep-graph-final.log、deep-build-final.log、deep-pages-final.log；实际截图 deep-packets/storage/math/study/stream/desktop，已查看主要截图。只本地中文提交。
