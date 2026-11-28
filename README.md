# Browser Linux Lab

浏览器内真实 ARM64 Linux 开发与实验工作台。当前版本 0.1.0，M0–M3 首个可运行基线。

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
- 文件：/data/browser-linux-lab，创建和读取单层 UTF-8 文本文件，文件大小上限 256 KiB；保存后同步磁盘。Ctrl/Cmd+S 保存，Run 自动保存后执行。
- C：点击 Install C toolchain，将本地预先下载、SHA-256 固定并由 Guest APK 校验签名的 Alpine 包安装到持久化根文件系统；TinyCC 原生 ARM64 编译并运行。
- Shell：新建 hello.sh，Run 直接执行。Python 分支调用 Guest python3，默认 Alpine 未安装，当前未验收。
- 工作台：资源管理器、终端/输出/系统日志、可键盘调整的分隔条、深浅主题、专注模式、系统信息对话框。面板尺寸从当前显示值重定向，减少动态效果优先。
- 关机：先确认同步，再执行 poweroff；失败不强制终止。关闭浏览器前建议显式关机。重启恢复磁盘数据，不恢复进程、PTY 或内存快照。

## 架构

`src/runtime.ts` 管理内核、Worker、状态机、Web Locks 与 PTY；`src/workspace.ts` 管理 Guest 文件与运行；`src/toolchain.ts` 安装固定离线工具链；`src/main.ts` 为工作台界面协调，`src/style.css` 为主题及布局。

Alpine EROFS 镜像来自 Unkernel 0.2.0-261127-3b71fa5 发布制品，SHA-256 2b4d5ce3a4eaec57d772bce26d15647b1fd9fd48d52eeb2563b3a1bd66735115。虚拟内存请求 256 MiB、1 CPU；ext4 数据盘 256 MiB，IndexedDB 名称 kwdisk:browser-linux-lab-v1；Web Locks 防同源标签页同时启动。无宿主文件挂载、无 Guest 外网、无凭据注入。

## 验收与边界

见 docs/acceptance-m0-m3.md。M0/M1/M3 核心链路及 M2 基础工作台已验证，非完整 IDE 或操作系统发行版。没有多窗口管理器、目录树递归、Python 默认工具链、生产级沙箱审计、跨浏览器兼容、磁盘导入导出或强制终止恢复验证。文件路径校验是 UI 误操作保护，Guest root Shell 本身允许修改 Guest 文件，不能作为不可信代码安全边界。网络默认关闭，不代表完全防止宿主攻击。浏览器站点数据可能被清理；重要文件仍需另行备份。构建主 JS chunk 约 5.4 MB，后续需按需拆分。禁止将未验证的预览直接当生产安全环境。

## 上游及许可

Unkernel：https://github.com/pithings/unkernel；SDK MIT、内核 GPL 等按包内 LICENSE、THIRD-PARTY.md 与上游发行版条件区分。Monaco Editor、xterm.js 为 MIT；Alpine、TinyCC 等各包分别遵守其许可。本项目尚未作许可证或再分发合规最终审查，不公开分发镜像、APK 或构建产物。镜像与 APK 本地取得，不加入 Git。固定包如上游撤回，准备脚本应明确失败，不自动替换版本。
