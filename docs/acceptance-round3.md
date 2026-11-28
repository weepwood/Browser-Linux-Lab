# 第三批专项验收

2026-11-28，基线 adca13b；Mac mini、Node 26.12.0、Edge 158、Playwright 1.65.1、Vite production preview，所有持久化实验在隔离浏览器上下文中。未操作用户原始 IndexedDB、未修改其他仓库。

## 功能与设计

- Dock / 多窗口：Runtime、History、Settings 三个工具窗；共享层级、拖动、边缘吸附、显式右侧吸附、最大化 FLIP、起点感知三关键帧收回及快速反转、减少动态效果。参考前两批 Unkernel wmfx.ts 与 UI-Vault 设计约定，不是通用窗口系统或真实曲面 Genie；无速度连续证明。
- IDE：对已保存文本做有界字面内容搜索，结果跳转行；最多扫描 200 文件、300 结果，跳过不支持文件并提示。目录批量复制预检源、目标与全部可见内容，最多 200 条目/8 MiB，无覆盖；失败保留源且报告部分完成，非原子多文件事务。横纵分屏与字体/主题偏好；最近 100 次运行记录、按盘切换清空；不采集原始终端输入。延续编译 Marker，无完整语言服务。禁止关闭正在处理的文档。
- Linux 实验：新增 8 项（累计 15 项）。TCP/UDP loopback、非阻塞 EAGAIN、epoll LT/ET、条件变量、SIGSEGV、fsync + rename、能力矩阵。TUN/TAP 仅在 Guest 创建临时设备后关闭；unshare 仅子进程；无外网、无持久网络设置。离线 musl 缺 linux/if_tun.h，核对 Linux 上游 include/uapi/linux/if_tun.h 后使用相同 TUNSETIFF 与 IFF 标志，不把缺头文件误判为内核缺陷。
- 持久化：宿主 flush 失败或超时锁定写入，保留脏模型，禁用写操作/运行/PTY 输入。Retry disk sync 检查 SDK 持久盘、同步确认、错误代次、/data mount 与临时写探针；失败保持保护。Export edits 可独立导出当前编辑器内容。备份继续使用 128 MiB sparse 上限并增加编码后/解码前实际长度门禁，未进行满容量压力。
- 性能：从 monaco-editor 全量入口切换到 editor 与实际使用的五种语言注册，JSON Worker 专用路由；运行时与磁盘 SDK 动态加载，desktop.css 分离。主 JS 5,408.80 kB（gzip 1,461.22 kB）→ 3,221.11 kB（gzip 831.85 kB）。只比较主 JS，不宣称页面全下载量、启动或内存改善百分比；大 chunk 警告保留。

## 实测证据

- artifacts/e2e-round3-regression.log：前两批 6 条回归全部通过（28.9s），包括备份、隔离、重启、初始化配额不足。
- artifacts/e2e-round3-capabilities.log：新增 8 项真实实验均 exit 0。TCP tcp=ok；UDP udp=udp；非阻塞 backpressure=ok bytes=180224；LT=1 ET=0；sum=5050 count=0；fault=SIGSEGV；fsync-rename=ok；probe=complete。
- 能力矩阵：AF_INET TCP、TUN ioctl、TAP ioctl、net unshare 全成功（errno=0）；sched_getscheduler=-1 errno=38，仍不支持。未验证 TUN/TAP 包传输及 namespace 路由。
- artifacts/e2e-round3-soak.log：SIGTERM 子进程异常退出后内核仍 Ready；四个 15 秒 sleep 循环，合计约 60 秒连续运行，全部 SOAK_OK，正常关机；1 条通过，1.1 分钟。不是数小时压力测试。
- artifacts/browsers-round3.log：Playwright Chromium 与 WebKit 均实测 JSPI/COOP/COEP、启动及关机；Firefox Nightly headless 启动失败（未验证网页兼容性，不修改宿主安全设置）。WebKit 不等于实际 Safari 完整验收。
- artifacts/e2e-round3-opt.log、e2e-round3-quota-short.log：运行中 CDP overrideQuotaForOrigin 无法稳定触发 Worker IndexedDB 写错误，未将其计作成功。
- artifacts/e2e-round3-full-recovery-blocked.log：仅测试 Worker 注入 IDBObjectStore.put 抛出 QuotaExceededError，真实 SDK onDiskError 触发。脏编辑保留，写操作冻结，宿主后续同步成功仍无法创建临时文件（Read-only file system），正常关机尝试超时/未确认。完整故障恢复仍是实际阻塞，未强制停止原盘或宣称恢复成功。最终保护用例独立检查失败锁定与独立导出，隔离测试上下文结束后清理。
- 实际截图 artifacts/round3-dock.png、round3-capabilities.png、round3-quota-runtime.png；人工查看 Dock 多窗截图。其余已生成，未全部人工审查。

## 未完成与下一阶段

完整通用窗口管理、连续速度继承、完整 shell 命令历史、完整 LSP/调试器、事务型多文件操作、全部工作区配置、TUN/TAP 包收发/namespace 拓扑、真实长期耐久、运行中实际物理配额耗尽、ext4 日志中止后安全关机/恢复、Firefox 环境、生产级发布与许可证审计仍待深化。保留故障失败证据和原盘，不自动重置、推送、合并、发布。

最终保护回归：artifacts/e2e-round3-final.log，9 passed (58.2s)；另行通过 1 条 60 秒持续运行测试，合计 10 条分级用例通过。完整恢复阻塞仍单独保留，不包含在通过计数中。
