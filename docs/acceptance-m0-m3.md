# M0–M3 实际验收

日期：2026-11-28；Mac mini，Node 26.12.0，Microsoft Edge + Playwright 1.65.1，生产构建 Vite preview，隔离浏览器测试上下文。

## 最终结果

- npm run build：TypeScript 与 Vite 通过；保留主 JS chunk 大小警告（约 5.4 MB）。
- npm test：2 passed (9.5s)，非性能基准。
- 真实 Alpine 3.24.4 内核启动；PTY uname -m 输出 aarch64。
- 同源第二标签页因持久化磁盘 Web Lock 被拒绝。
- Monaco 创建编辑 hello.sh，保存同步并执行，输出 LAB_PERSIST_2026 与退出码 0。
- 离线安装固定签名 TinyCC/musl 开发及静态库依赖，编译运行 main.c 输出 Hello from Linux!，退出码 0。
- 显式关机、刷新、重新启动后，hello.sh 及 C 工具链恢复，两者重新运行通过。
- 面板快速反向切换、专注模式、减少动态效果与 390×844 窄屏无横向溢出验证；非法路径拒绝、重复创建不覆盖，原文件仍可运行。
- 实际截图：artifacts/workbench.png、terminal.png、runtime.png、light.png、mobile.png。日志：artifacts/build.log、e2e.log、toolchain.log、distro.log。
- 运行时截图来自真实浏览器执行，不是模拟数据或概念稿；人工检查 workbench.png 已完成。其他截图已生成，未逐一人工审查。

## 已解决的问题

Monaco 0.58 包导出路径不同，修复 Worker 导入；初次 TinyCC 编译缺少 libtcc1.a，按实际 APK 包拆分补齐 tcc-dev、tcc-libs-static、pkgconf，保持签名校验并禁用网络仓库。修复后重新构建及 E2E 通过。

## 未验收

Firefox/Safari、真实手机设备、Python、长时间压力与强制关闭/配额异常、磁盘备份恢复、复杂编译和多窗口系统。不能将 256 MiB 分配值等同于浏览器总内存。未运行内核全量测试、未生产部署。对动效只确认位置重定向及基础交互，不声称物理弹簧速度连续。
