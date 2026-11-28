# 第五批专项验收

2026-11-28；基线 19de0a3。Mac mini / Node 26.12.0 / Edge 158 / Playwright 1.65.1。所有故障和恢复使用隔离浏览器上下文、临时 Guest 和导出副本；不接触用户原始浏览器持久化数据，不操作其他项目。

## 01 磁盘恢复与安全交接

- 新增 Export all edits：每份脏文档的相对路径、当前内容及上次确认内容写入 JSON，带 profile 和时间；用户应保存到站点之外。单文档导出仍保留。
- Prepare checkpoint：仅故障状态下、用户确认后，SDK detachDisk 等待在途保存并关闭 store，后续 Guest 写入仅在内存；保持故障隔离，生成已提交块恢复包。End faulted session 再次确认检查点及所有未保存编辑已外部保存后，显式 stop。此退出不是 clean poweroff，未同步 Guest 写入可能丢失。未自动 stop、清空、重新挂载或修复故障原盘；正常关机继续走关闭 PTY、确认 flush、poweroff。同步抛异常与返回 false 均锁定写入。
- 专项脚本 scripts/offline-recovery.mjs 使用固定 SHA-256 的 Alpine e2fsprogs 1.47.4 及依赖，宿主下载，Guest 内 apk 离线签名验证。输入 BLLBACKUP1、摘要、磁盘几何和容量门禁；只新建目录，原输入不写。默认 check，只读；repair-copy 显式授权修复新副本。4 GiB 稀疏镜像前置 1 MiB 零区，避免 upstream init 自动挂载 kwdata 标签，通过 Guest loop offset 暴露原文件系统，验证未挂载及设备只读状态再执行 e2fsck。首次尝试直接附加 writable 副本被自动挂载保护拒绝；loop 节点及 SDK sync 失败保留日志。最终修复副本通过 e2fsck -p、loop detach、临时 VM clean poweroff、宿主文件 fsync、再次独立只读检查。无挂载盘 fsck。
- 实测第一次 -n 虽 exit 0，仍报告跳过 journal replay、free blocks/inodes count wrong、orphan_present，不能视作健康。修复 exit 1，journal recovered；第二次 -n exit 0，五阶段完整且无上述诊断。源备份 SHA256 81345e320a64cabd86eaf9e58a250b4a36a043dd28d078b0a5c40ef64ca5f308 不变。输出 repaired.bllbackup（约 2.4 MiB），实际 Edge 独立导入、启动、quota.sh 输出 QUOTA_BASELINE / exit 0、正常关机。检查点专项真实注入 IndexedDB QuotaExceededError，用户确认动作由测试模拟，原盘块摘要恢复前后完全一致。
- 不保证任意损坏可修、所有已确认数据均可恢复、真实硬件断电、原盘原位修复。需用户另行确认所有外部备份确实保存；浏览器只能确认触发下载。离线工具不是浏览器内 fsck；无法联网取得固定依赖时明确失败。

## 02 桌面视觉

- WindowRegistry 保留，窗口普通几何按 id 持久化并限制在视口范围，默认位置居中且尺寸统一；Dock 邻近放大基于连续弹簧状态，保持 reduced motion。新增随弹簧进度变化的曲线轮廓裁剪；这是曲线剪裁，不是完整曲面纹理变形，不能称为真实 macOS Genie。
- 空历史有操作提示；课程选中态与源码阅读层次改善。窗口位置跨重载专项已验证。未完整进行速度逐帧采样、窗口全部状态及视觉对比审计。

## 03/04 网络实验与课程

- 新增 network workbench：实时 Guest ip addr、ip route、namespace、socket 表；TUN 实验输出真实 IPv4 字节并解析长度、源/目的、UDP 端口及 payload；veth 实验输出实际双 namespace 直连路由与 ICMP 成功证据后绘制拓扑。既有 22 项实验保留，课程按进程同步、Socket I/O、内存持久化、高级网络与内核能力四阶段组织，每项提供原理、源码、预期、当前会话实际结果、故障分析和默认折叠主动回忆答案。已存在同名源文件不覆盖；历史 TUN 示例如未打印 PACKET_HEX 不生成捕获展示。实验输出由可编辑程序产生，不是安全证明。
- 仍不是任意可编辑网络拓扑或持续 PCAP 抓包器；无宿主流量捕获、外网代理或外部网络授权。课程未建设完整中文教材、学习进度或间隔复习。

## 05 内核能力纠错

- 固定 SDK tag v0.2.0-261127-3b71fa5 的实际 Git commit 为 3b71fa5637821e8db851a5cd63a7899c9eefe0c3，读取 kernel/patches/linux/0029-wasm-add-kw_defconfig.patch：CONFIG_BPF_SYSCALL 与 CONFIG_IO_URING 明确关闭。Guest /proc/config.gz 不存在，未将 defconfig 当作实际最终 .config，但与真实 syscall ENOSYS 一致。
- scripts/probe-kernel.mjs 在一次性 Guest 对照实际 musl wrapper 和 AArch64 raw syscall。uname 7.3.4+，libc sched_getscheduler=-1 errno=38；raw sched_getscheduler=0、sched_getparam=0、sched_getattr=0、sched_yield=0、getpriority=20（raw syscall 返回值，不等同 libc nice 值）。/proc/self/sched 有调度计数。
- 查 musl v1.2.6 src/sched/sched_getscheduler.c，函数确实直接 return __syscall_ret(-ENOSYS)。所以此前将此项归因于内核缺失不准确：实际原始 syscall 可用，是 libc wrapper 的限制。更新新实验模板和课程；既有用户源文件不覆盖。没有重建内核或启用 eBPF/io_uring，后续需要独立配置、编译和运行验证。
- 源码出处：https://github.com/pithings/unkernel/blob/3b71fa5637821e8db851a5cd63a7899c9eefe0c3/kernel/patches/linux/0029-wasm-add-kw_defconfig.patch；https://github.com/ifduyue/musl/blob/v1.2.6/src/sched/sched_getscheduler.c（镜像 tag）；本地证据 artifacts/round5-research/。

## 08 工程与发布

- 新模块 course.ts、network-panel.ts，离线恢复及探测脚本；累计审查重点为故障状态、锁、写入确认、原盘保护、数据来源和延迟加载。主 JS 约 425 kB（实际构建日志），Monaco 继续首次打开文件才加载。仍有大 chunk 提示及 main.ts 复杂度，未全量重构。
- package-lock 元数据含 74 条依赖记录，MIT 33、Apache-2.0 25、MPL-2.0 12、MPL-2.0 OR Apache-2.0 1、ISC 1、BSD-3-Clause 1、MIT AND GPL-2.0-only 1。此为锁文件记录（含构建/可选依赖），不是生产制品 SBOM。SDK 上游 THIRD-PARTY.md 对 SDK、Linux/BusyBox、virgl 与其他制品有不同许可；须保留 notices、核对镜像/APK 源码与对应许可、GPL 对应源代码提供义务和再分发条款。未完成正式合规审查，不发布构建或镜像。
- 证据：artifacts/round5-offline.log（自动挂载拒绝）、round5-offline-offset.log、round5-offline-loop.log、round5-offline-fsync.log、round5-repaired-browser.log、round5-kernel-probe.log、e2e-round5-targeted.log、e2e-round5-final.log、e2e-round5-soak.log、build-round5.log、round5-course.png、round5-network.png、round5-checkpoint.png。最终测试结果另行补录。

最终验收：累计 E2E 15 passed (2.1m)，独立耐久 1 passed (2.2m，循环实际 124529 ms，重启恢复成功)。最终调度模板与课程视觉微调后重新构建，定向 E2E 3 passed (23.2s)，raw sched_getscheduler=0 / libc errno=38 在 Edge 复现。最终主 JS 425.88 kB，gzip 115.31 kB。Chromium/WebKit 实际启动与关机检查完成，Firefox headless 进程仍无法启动，未证实项目本身不兼容。累计分级 16 条独立用例通过，最终定向复验不重复计数。证据 artifacts/build-round5-final.log、e2e-round5-correction.log、browsers-round5.log。未完成实际 Safari、长小时耐久、完整纹理曲面 Genie、任意网络拓扑编辑/抓包、正式许可证合规与发布门禁。
