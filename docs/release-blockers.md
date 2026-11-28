# V0.1 发布阻塞专项 · 2026-11-29

基线 760ee0b，冻结功能范围；所有浏览器及 Guest 故障/恢复验证使用新建隔离 Playwright context，不访问用户原始盘。仅本地中文提交。

## 01 浏览器与耐久门禁

- 上一轮 Chromium / Playwright WebKit 十路由、真实启动、PID1、关机及浅色主题已通过，未重复无关全套测试。Firefox Nightly 独立 Home 缓存 profile 仍在进程初始化失败（Could not find profile folder），不改系统策略。
- macOS 27.2.1 / Safari 27.2：safaridriver status ready，但 POST /session 明确拒绝：须在 Safari Settings / Developer 开启 Allow remote automation。未更改设置、未操作现有 Safari 用户会话，未进入网页；不认定已兼容。
- scripts/soak-release.mjs 默认前台实跑3600秒、循环实际 Guest sleep/marker/退出码、正常关机/重启/源码校验。仅3秒 harness 验证成功（3089ms，一次执行及重启），明确不是小时级测试；上一轮308671ms/20次仍是已有最长证据。完整小时级尚未执行、不留后台任务。前台运行：node scripts/soak-release.mjs 3600。
- 不将 WebKit 等同于 Safari、不宣称 Firefox 可用。保留全部兼容性限制。

## 02 供应链和许可证

- npm audit 默认镜像 HTTP404不实现接口；本次仅命令级改用官方 npm registry，75锁定依赖报告0已知漏洞，未修改用户 npm 全局设置，未执行 audit fix。不是 Guest/内核/全部供应链无漏洞认证。
- 从实际 tar .PKGINFO、大小及 SHA256 核对50开发包和7工具链条目（57条、55不同文件名、39提交、40不同 APKBUILD 路径）；noarch 正常允许。开发包原锁一致，新增 toolchain-lock.json 固定7个包的版本、摘要、许可证、origin、commit和源码路径。prepare-toolchain 按既有 pin 拒绝不匹配下载，不再将下载时摘要作为信任根；audit-candidate 读仓库锁文件。Guest 原 apk 签名校验及运行端摘要检查保留。
- GitLab aports 40次请求返回HTTP418；由 Alpine 官方 GitHub 镜像同一 commit 路径成功取回40/40 APKBUILD，保存实际文件/哈希。Unkernel 标签 v0.2.0-261127-3b71fa5 经 git ls-remote 确认 3b71fa5637821e8db851a5cd63a7899c9eefe0c3；固定提交 LICENSE、LICENSE-MIT、THIRD-PARTY.md 与 npm 安装文件逐字节一致，另取得 guest/base/pins.sh。尝试的具体 kernel patch 文件名404，未将其计为已取得。
- 已取得的是固定构建配方与许可证依据，而非全部源码 tarball、完整补丁、构建工具及对应二进制复现。完整 GPL/LGPL 对应源码/再分发义务仍需核验，Guest 安全公告尚未全量审计。无项目自有 LICENSE，不替作者选择。Pages 保留不打包内核/镜像/APK、固定上游 CDN SDK（仍有 CDN 完整性及可用性依赖）；本地完整 dist 不授权公开分发。
- 证据 artifacts/release-blockers/{npm-audit-official.json,apk-source-evidence.json,source-fetch.json,source-mirror.json,upstream-tag.log,sources/}；最终 inventory 88文件/110920746字节、50开发包、7工具链、11 notices。未推送/部署。

## 03 故障大盘恢复

- 延用 BLLSTREAM2 格式和健康离线备份编码。新增仅在 Runtime 持有故障、已显式分离的同一 kernel/profile 时读取已提交块的流式检查点；不绕过正常离线锁、不读取 live overlay，检查每批和完成时所有权；native save picker 在直接交互内调用。写入失败 abort；成功 close 后才允许结束故障会话，仍须人工确认检查点与全部编辑已保存。旧格式/旧恢复保持，不放宽128 MiB上限；不支持文件保存接口的浏览器仍无大盘运行态流式路径。
- 实际 GCC Guest + SDK IndexedDB blocks.put QuotaExceededError 注入。用于最终离线修复取证的故障存档 181613075 B（第一次181645907 B），导出未确认编辑、锁定写入、流式保存/关闭、隔离原盘所有块分批哈希一致、独立新盘启动、确认的 quota.sh 执行、修改新盘及关机。legacy 同样通过，2/2 60s。测试替换 native picker 为真实 OPFS sink，不宣称验证原生系统文件对话框。
- scripts/stream-image.mjs 有界分块读取/输出；扩展 offline-recovery 支持旧格式与 BLLSTREAM2，只创建新目录、新稀疏4GiB偏移副本；摘要链、索引严格递增、几何及长度检查；已截断档案被拒绝且无修复输出。修复前 e2fsck -n 明确跳过日志并报告计数错误，不能只凭 exit 0 宣称健康；真实隔离 Node Guest e2fsck -p 返回1，recovering journal；卸载/分离、干净关机、host fsync、再次独立 e2fsck -n exit0且无相关警告。
- 最终修复流式副本43891块/180135595 B；输入 archive SHA256 3cdb2f9b914cfab914d773b0bbdff52bab71d118140f780638299201542e496c 保持一致。浏览器重新导入新的副本，QUOTA_BASELINE 和新C程序 Hello from Linux! 均 exit0，正常关机。第一次修复档案也验证通过；早期自动化定位器语言/启动就绪时序失败后修复，原始失败日志保留。最终触屏/附件路径专项再次通过1/1（34.2s），检查点181715675 B，测试附件单独 outputPath，避免覆盖此前固定取证档案。原始用户磁盘从未被读取/修复。并非原盘就地修复，也不保证未确认写入可恢复。
- 证据 artifacts/release-blockers/{final-fault.log,offline-large-final.log,offline-browser-final.log,refused-truncated.log,inventory-last.log}。

## 04 产品与触屏

- 真实故障态发现头部恢复按钮过多，窄屏会挤占普通导航。移至独立可换行的故障操作区，显示仅在 ready+diskError，保留实际写锁及原来各项授权；补充新恢复控件中英状态。
- 390×844 触屏仿真使用真实 tap 操作流式检查点及结束故障会话；检查按钮视口位置。scripts/check-touch-workspaces.mjs 在独立有 touch 的 context 实际十工作台导航、课程搜索、移动文件栏与 Escape、命令面板键盘操作通过；保存逐页截图与 mobile-fault.png。不宣称物理设备、人工逐页操作或完整 WCAG 认证。
- 双构建通过，未重复37个未受影响历史用例。剩余发布阻塞：原生Safari授权、Firefox启动、小时级、完整许可及 Guest 安全审计、物理设备人工验收、不支持流式保存浏览器的大盘恢复。可以作为有限开发预览候选，不宣称正式发布通过。
