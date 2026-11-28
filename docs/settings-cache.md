# 统一设置与本地缓存
基线 420b2b3。复用原浮动设置窗口、共享键盘 Tabs、Lucide、既有 Genie 动画。通用（主题、语言、编辑器布局/字号）、磁盘与备份、本地缓存、故障恢复。磁盘快捷入口保留，指向设置磁盘页；故障顶部只保留状态及恢复入口，实际操作在设置页，诊断返回 IDE 日志。保留全部授权、写保护、原盘隔离与恢复协议。
缓存页区分浏览器 origin 估计、固定镜像缓存实际 payload 大小、当前标签引用的镜像与 APK 大小/数量；估计可能包含同源应用与持久盘，不冒充可释放容量。只删除本项目准确 cache namespace 内准确 URL 的镜像条目，释放当前标签 Blob URL、File 和 APK map 引用及 input；不删除 cache 容器、其它条目、IndexedDB、OPFS、localStorage、service worker、Guest 安装包和文件。HTTP cache 无普通网页清理权限。清理需无活动内核、无忙任务、无脏编辑、显式确认及原 Web Lock 排他；不会执行磁盘删除。Pages 下次需重新选择镜像/APK。
验收：本地和 Pages 构建通过；settings-test.log 3/3（缓存保护真实文件重启、Genie 24片段、旧故障恢复）；Pages 实际镜像缓存重载、APK引用计数、清理、重新选择与 Guest 文件恢复通过（settings-pages-runtime.log）。中文桌面与390px触屏仿真截图 artifacts/settings-zh-*.png；首次截图脚本未开启 hasTouch，复试通过。非真实手机与 Safari/Firefox 认证。历史测试仅调整可见操作导航，原数据保护断言保留。未推送、发布或访问用户真实浏览器数据。

最终定向回归 settings-final.log 9/9（1.2分钟），包含真实大盘故障检查点与恢复、旧版恢复/只读写保护、主题与工具链、真实系统网络及键盘操作。两批独立12项通过，未重跑无关的长时与全量兼容性门禁。
