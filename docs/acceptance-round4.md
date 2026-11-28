# 第四批专项验收

日期 2026-11-28；基线 774f435，Mac mini，Node 26.12.0，Edge 158 / Playwright 1.65.1，Vite production preview。所有浏览器持久化与故障实验使用隔离 context，未操作用户真实浏览器存储，不修改其他仓库。

## 01 · 存储恢复

- 实际读取第三批失败日志，核对固定 SDK WorkerKernel.sync/stop/exportDisk/detachDisk 和 IdbStore.open/readAll/save 语义。sync 等待发出请求后的 flush 完成；不代表文件系统 journal 可写；stop 不等于 clean poweroff，不能自动用作恢复。
- 真实故障注入只在测试 Worker：IDBObjectStore.put 抛出 QuotaExceededError，SDK onDiskError 触发。Guest dmesg 出现 I/O error、Aborting journal、JBD2 journal superblock I/O error；即使 /proc/mounts 仍显示 rw，也可能拒绝新写入。沿用实际写探针，不以挂载参数代替可写证明。
- Recovery image 对固定 SDK schema 的 blocks/meta 发起单个只读 IndexedDB 事务，验证 identity、initialized、reset、容量、块索引与长度；输出带 SHA-256 的稀疏备份，不读取实时内存 overlay，不声称应用一致性。保留 128 MiB 稀疏预算。未确认编辑可单独导出。
- 故障标记尽力持久化至 localStorage，已标记原盘下次启动拒绝；无存储权限时无法保证跨重载标记。恢复仅导入随机命名的新盘，重新读取并核验摘要。未实现自动清除故障标记、原位修复或自动强制停止。正常关机关闭已登记 PTY 后确认 flush 再 poweroff；启动前验证实际持久盘与 rw ext4 挂载。
- 隔离恢复测试：已确认 quota.sh 输出 QUOTA_BASELINE；注入故障后编辑缓冲 QUOTA_UNCONFIRMED 独立导出且字节一致；故障状态导出 2,466,604 字节已提交镜像；只关闭测试专用故障标签页（不是正常关机），原盘隔离标记阻止重新启动，独立恢复盘启动后执行已确认文件 exit 0、新增 clone-only.sh 后正常关机。对原盘全部存储块逐块 SHA-256，比对恢复前后完全一致。原盘完整安全关机、所有已确认文件在任意时序故障下均恢复、实际物理配额耗尽、e2fsck 修复仍未认证。Guest 当前无 e2fsck/fsck.ext4，未在挂载盘执行 fsck 或强制重挂载。保留历史失败证据。

## 02 · 桌面窗口

WindowRegistry 统一注册三个工具窗与有限层级排序，边缘吸附预览，拖动与键盘 resize，Dock 邻近放大，减少动态效果。窗口动画使用独立五维几何/透明度状态、速度与弹簧数值积分，目标反转时延续当前位置及速度；仍为矩形变换而非真实曲面 Genie。测试验证窗口打开、拖动尺寸增大、吸附预览/落位、层级、快速反转、reduced motion；未进行帧间速度数值测量或全面视觉验收。截图 round4-desktop.png、round4-snap.png 已查看，空历史界面信息密度及浮窗默认定位仍可精修。

## 04/05 · 底层实验

新增七项，累计 22 项实验/探测。全部在隔离 Guest 内部，无外部网络。

- TUN：IPv4 version=4、protocol=17、UDP payload=lab，真实出入方向数据包与 socket 回包校验。
- TAP：AF_PACKET 原始 Ethernet 帧往返，tap-roundtrip=ok。
- veth：两个 network namespace、独立地址/直连路由、ICMP 1 发 1 收。初次 BusyBox 忽略显式 peer 名称，修正为在新 namespace 发现真实 peer、重命名及迁移，保留失败记录。
- TCP：非阻塞发送 EAGAIN 后读取并恢复发送，实测 85056 bytes（非通用缓冲区常数）。
- 内存：128 次 minor fault 增量，page size 4096。
- Futex：共享匿名映射、跨进程等待及唤醒，futex-wake=1 child=0 shared=42。
- eBPF map_create 与 io_uring_setup：均返回 -1 errno=38（ENOSYS）；探测执行成功，不宣称内核支持。既有 sched_getscheduler 同样 ENOSYS；sched_yield 已验证，不是完整调度研究。

## 08 · 工程

首次打开源码时才动态导入 editor-module、注册语言并建立 Monaco 编辑器；静态类型引用不会触发下载。测试确认加载工作台、启动 Guest 时未请求 editor-module，创建文件后请求出现。初始主 JS 第三批 3221.11 kB gzip 831.85 kB，第四批 409.68 kB gzip 109.85 kB；editor-module 2826.82 kB gzip 728.07 kB。保留大 chunk 警告；未声称整体带宽、内存或启动时延同比改善。独立模块 deep-labs/editor-module/window-motion 与存储恢复接口；仍未完全拆分 main.ts。

Chromium 与 WebKit 的 JSPI/COOP/COEP 检测与真实启动关机通过，Firefox Nightly headless 仍启动失败；不是 Firefox 网页不兼容证据，未改宿主安全设置。未独立验收真实 Safari。

证据：artifacts/build-round4.log、e2e-round4-window.log、e2e-round4-deep.log（初次失败）、e2e-round4-deep-final.log、e2e-round4-recovery.log、e2e-round4-final.log、e2e-round4-soak.log、browsers-round4.log、round4-recovery.png、round4-syscalls.png、round4-desktop.png、round4-snap.png。验收结论按最终日志补录。未推送、合并、发布；未操作用户原始磁盘。

最终验收：e2e-round4-final.log 12 passed (1.6m)；独立 120 秒耐久测试 e2e-round4-soak.log 1 passed (2.1m)，实际循环 124615 ms、12 次成功执行、正常关机和重启文件恢复。累计本轮分级测试 13 条通过。未将原盘原位恢复、Firefox 或完整长期压力计为通过。
