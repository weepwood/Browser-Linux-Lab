# 演示中心与首次使用优化

基线 114807a；2026-11-28。所有实际 Guest 操作在隔离 Playwright context，未访问用户原始磁盘或其他项目。

- 演示中心接入欢迎页、侧栏、命令面板。未启动可展开源码，运行后显示真实结果标志及耗时（宿主测量的整次运行操作时间，不等于纯 Guest CPU 时间）。每次由显式操作创建随机后缀目录和新文件，现有文件不会被覆盖；实际失败保留目录，不自动删除用户数据。当前结果属于本标签页，切换磁盘清空；不是知识掌握度评价。
- 六个 Shell 演示：系统探索 SYSTEM_OK、子进程退出 17 / PROCESS_OK、文本处理 3 TCP/2 UDP/1 ICMP / PIPELINE_OK total=6、文件同步与原子替换 STORAGE_OK、回环 ICMP 1 发 1 收 / LOOPBACK_OK、文件描述符 3 重定向 FD_OK。首次尝试 BusyBox httpd 实际缺失 applet，改为 FD 演示；HTTP 沿用现有 Python 服务入口，需要安装 Python，不声称无依赖 HTTP。
- 四个实际 C 演示：mutex count=2000、epoll LT=1 ET=0、TUN 实际 IPv4/UDP 包并 tun-roundtrip=ok、缺页 pagefaults=128 page-size=4096。全部 exit 0。文件持久化演示仅验证正常路径，不代表断电保证；TUN 复制到独立演示目录后输出真实字节，原固定课程的网络结构化显示路径不变。
- 原演示文件修改保存后重复创建新目录，旧用户编辑仍完整保留。编译器未安装前 C 运行禁用；故障状态禁止创建与运行。
- Pages 可选 CacheStorage 保存固定只读镜像，显式勾选后写入项目路径专用缓存，每次刷新校验大小和 SHA-256；清除只处理此缓存项与 blob URL，不操作 Guest IndexedDB。实际静态子路径模拟、Service Worker 隔离、简体中文、缓存重启、真实 Shell 运行、清除缓存后重新选择镜像并重启读取已保存文件全部通过。未向公网分发内核/镜像/APK；未更改磁盘备份上限。
- 两种构建通过。定向 E2E 5/5（25.4s），含十演示实跑、原有文件保护、PTY、持久化重启、跨标签排他、动效/窄屏、课程及恢复编辑导出。独立 Pages 脚本 scripts/verify-pages-demos.mjs 通过。未执行全部历史 E2E 或长时间压力；公开远端仍为原版本。
- 实际截图 artifacts/demo-pages-zh.png（已查看）、demo-executed.png；日志 demo-regression.log、demo-pages-final2.log、demo-build-final.log、demo-pages-build.log。当前开发候选仅本地提交，正式推送/部署需授权。
