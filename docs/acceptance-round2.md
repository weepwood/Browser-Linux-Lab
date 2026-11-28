# 第二批专项验收

2026-11-28，基线 2cb0b90，Mac mini / Node 26.12.0 / Edge / Playwright 1.65.1，生产 Vite preview。同源隔离测试上下文，不接触用户实际浏览器存储。

## 变更

01：Guest 递归树（8 层、2,000 条目）、目录创建、无覆盖重命名、文件名搜索、256 KiB 文件二进制导入导出、文档模型及独立脏状态；路径段校验、拒绝符号链接，Guest root 并非安全边界。无全文搜索/文件夹批量导出/任意二进制编辑。
02：Monaco 双编辑器、最多 32 文档、6 PTY、命令面板 Ctrl/Cmd+K、保存 Ctrl/Cmd+S，编译 stderr 映射 Marker/问题列表。未建设完整语言服务或调试器。
03：只读参考 UI-Vault-unified/DESIGN.md、docs/DESIGN-VOCABULARY.md 及上游 Unkernel web/src/wmfx.ts（MIT，阅读源码头和策略）；独立实现系统浮窗、拖动、最大化 FLIP、侧栏入口收回与恢复、WAAPI 中断及 reduced motion。非通用多窗口管理器或全 Dock 复刻，不声称速度连续。
04：七项真实 Guest 实验。进程 child exit=42、线程 count=2000、调度 yield=ok、Socket received=abc、epoll ready=1、mmap parent=7、文件系统 filesystem-ok。sched_getscheduler 实际 ENOSYS (38)，单独报告；不声称完整调度策略支持或多核并行。
06：关机后独占原 Web Lock，原盘导出带摘要 sparse 包，校验几何与摘要后仅导入随机新盘，读回复算，不重置原盘。实际内核自带 4 GiB 逻辑数据盘（547 个初始 4 KiB 块），第一批 256 MiB 请求不缩小模板。稀疏备份限制 128 MiB 防止无界内存，校验不是来源认证；不能保证备份中所有文件系统语义或安全性。查 SDK WorkerKernel.disks 确认持久化，拒绝 SDK 静默临时回退；同步失败明确错误。

## 实测证据

- npm run build：TypeScript + Vite 成功，主 JS chunk 仍约 5 MB。
- npm test：6 passed (29.3s)，包含第一批两条回归与新增四条。详细日志 artifacts/e2e-round2-final.log。
- 目录/分屏/两路 PTY、文件导入字节一致、重命名、命令面板、系统窗口最大化和收回：通过。
- 七实验全部通过、真实编译错误定位：通过。
- 导出 16,682,860 字节备份；篡改末字节拒绝，正常包恢复到新盘且可启动，重新运行 mmap；新增 restored-only.sh 不出现在原盘，切回原盘文件系统实验继续成功。
- 独立读 IDB blocks 并对每块算 SHA-256：修改短脚本前 592 块、后 601 块、14 个内容变化/新增/删除块；仅说明此次块内容差异，并非物理写放大或写入调用次数。
- 确认同步后，关闭测试标签页且不运行 beforeunload，再在同上下文新开网页恢复 DURABLE_SYNCED；不是断电/强杀整浏览器。
- 通过 CDP 在隔离 Edge 上限制该 origin 配额至 1024 字节，启动拒绝（Error），新建文件按钮禁用；仅验证初始化失败，不代表运行中配额不足的所有时序。
- 实际截图 artifacts/round2-ide.png、round2-window.png、round2-lab.png、round2-backup.png、round2-quota.png。人工检查 IDE 浅色截图，确认分屏/目录/两 Shell 与稳定对比度；其他截图已保存，未全部人工审查。

## 修复与未覆盖

首次回归定位器因第二编辑器重复，改为明确主编辑器；新增用例 rename 后等待操作完成避免测试竞态。调度 API 差异修正实验而非掩盖。备份首次导出发现真实模板容量与请求不同，采用 4 GiB 逻辑容量与 128 MiB 稀疏上限。最终重跑全部六条通过。
未验收 Firefox/Safari、全量 Linux API、长期压力、运行中配额写失败与断电、非常大磁盘、完整多窗口/Dock、真实速度继承、全量视觉/无障碍及正式部署。不推送、不合并、不发布。测试日志和截图本地忽略，备份测试文件由 Playwright 隔离。
