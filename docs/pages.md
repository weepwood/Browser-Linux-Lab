# GitHub Pages 在线预览

GitHub Pages 默认不提供 COOP/COEP 自定义响应头。本项目在专用子路径注册无缓存、无外部代理的 Service Worker，仅给项目自身同源 GET 响应添加隔离头；首次访问自动重载一次。不会注册账号站点根目录的 worker。浏览器需支持 WebAssembly JSPI、Web Locks 与跨源隔离。

公开构建不打包 Linux 内核 WASM、Alpine 镜像或 APK，不对其未完成的对应源码/再分发审查作出合规承诺。SDK 从版本固定的 jsDelivr npm 包加载；上游 npm CDN 的网络、完整性及可用性为额外依赖，版本固定不是供应链安全审计。上游源代码、许可见 https://github.com/pithings/unkernel/tree/3b71fa5637821e8db851a5cd63a7899c9eefe0c3 。Pages 构建随附前端依赖 notices。项目源代码公开不代表额外授予未明确指定的开源许可证。

使用方式：下载 https://github.com/pithings/unkernel/releases/download/v0.2.0-261127-3b71fa5/alpine.erofs ，在网页选择镜像，校验 SHA-256 后点击启动。镜像通过本地 blob URL 读取，不上传到服务器。默认刷新后需重新选择镜像；可勾选“在此浏览器记住镜像”，仅缓存已验证的上游只读镜像，每次恢复重新验证大小和 SHA-256。关机后可清除镜像缓存，不清除 Guest 持久化磁盘。Guest 外网继续禁用；工具包也通过本地多选导入，保留签名和摘要验证。

中文界面覆盖主要工作台、窗口、文件操作、网络控件及课程导航；英文可通过页头 EN 切换（需先正常关机和保存编辑）。原始 Linux 命令、编译输出、错误日志、课程英文实验名等不翻译；不更改 Guest locale 包、不安装中文输入法或语音识别/合成。

构建：npm ci；npm run build:pages。专用输出 dist-pages/，与本地 dist/ 分开。发布仍为开发预览；关机后的 GCC 大盘可使用独立流式备份（支持文件保存接口的浏览器）；旧格式及运行中故障检查点的容量限制、Firefox/Safari 及完整许可审查仍未解决。
