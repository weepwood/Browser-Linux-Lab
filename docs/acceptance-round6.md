# 第六批验收与 V0.1 本地候选

基线 `ca87483`；2026-11-28。只修改 Browser-Linux-Lab。浏览器实验全部使用独立 Playwright context；不读取、清空、迁移或替换用户浏览器原始磁盘。禁止推送、合并、打 Tag 或发布。

## 02 · 桌面视觉与交互

GenieMesh 对小型内置工具窗口的实际文本与控件视觉副本做 24 条带的非均匀仿射变换，沿窗口高度以 smoothstep 加权改变宽度与横向中心。与原弹簧位置/速度状态共享进度，支持反转和中断；动画期间隐藏原窗口，结束恢复原 DOM 并移除全部条带。副本不带 ID、无交互、aria-hidden/inert；超过 160 个子元素或存在 iframe/canvas/video/img/svg 时退回普通弹簧变换，reduce motion、隐藏页面及窄屏不执行网格效果。并非连续曲面纹理采样的 GPU 网格，不宣称完全复刻 macOS Genie。修复通用 dialog enter keyframe 覆盖弹簧和重复绘制。

## 03 · 网络实验室

节点 2–6、veth 链路 1–8、固定 10.79.N.0/24、最多 20 条经直连 peer 的路由；可视化表单增删节点/边/路由、选择 ping 源与目标，允许高级 JSON 编辑（16 KiB 上限），SVG 草稿与成功运行后的配置分开标记。运行使用一次性外层 netns 和节点进程 netns，逐一验证 namespace 不相同，再配置地址、链路及 IP 转发。退出清理子进程，子进程另有 45 秒存活上限；tcpdump 有界 8 秒、捕获 2 个 ICMP 包；只允许配置内地址，不访问宿主或公网。一次实际三节点结果：client 10.79.1.1，经 router，server 10.79.2.2；两条直连网段和静态路由真实出现；ICMP 1 发 1 收、TTL 63；PCAP 264 字节，解析实际请求 type 8、响应 type 0。默认 Guest 网络刷新未发现实验接口 blla0。当前仅有界 IPv4/veth/ICMP，未实现任意交换设备、持久拓扑、IPv6、连续捕获、PCAPNG、完整协议栈解析或拖拽图编辑器。用户可编辑配置，但不是任意命令执行入口。

## 04 · 中文课程

22 个既有实验保持原始文件不覆盖，每项提供中文原理、前置知识关联、实验变体建议、故障解释、主动回忆与答案；英文实验标题保留用于原测试和源码辨识。学习记录通过显式“标记已复习”写入 localStorage（与磁盘分离），不因打开页面或运行成功自动标记掌握。四个独立源码变体：线程计数 500、子进程退出 17、共享 mmap 父进程读 9、32 个缺页；实际执行均 exit 0。变体独立文件名，不覆盖用户已有文件。不是完整间隔复习、数学教材或能力测评系统。

## 06 · 开发环境

固定 Alpine v3.24 aarch64 离线包，共 50 个去重依赖、83,914,559 bytes；dev 39 个包，gcc 16 个包，部分重叠。scripts/devtools-lock.json 保存包名、版本、长度、SHA-256、许可声明、来源 APKINDEX 中的 origin 和 source commit（50/50），不是独立验证过的完整源码供应链。宿主运行 npm run prepare:devtools；Guest 安装前校验 SHA-256，1 MiB 分块 staging，apk --no-network --no-cache --repositories-file /dev/null，保留默认签名验证；不在启动时自动安装。APK 可升级镜像中已有的部分依赖，版本固定；没有启用 --allow-untrusted。实测 Python 3.14.10 / Make 4.4.1 / Git 2.54.1 / iproute2 7.0.0 / tcpdump 4.99.6、GCC 15.2.0，Python sum(range(11))=55、Make 输出 MAKE_OK、Git 在临时目录本地 commit/log、GCC fork/wait C 编译执行，全部成功。原 TinyCC 轻量路径保留；workspace C runner 支持 gcc fallback。GCC 安装输出总占用 174.1 MiB，可能超过现有全盘导出 128 MiB 上限，安装前明确确认且建议独立 profile；不扩大备份内存预算，不宣称完整工具链磁盘具有已验证的大容量恢复能力。

## 07 · Guest HTTP 预览

只允许用户显式 GET 当前健康 Guest 的 127.0.0.1:1024–65535，通过 SDK kernel.fetch，路径限制、手动 redirect、无 credentials、10 秒 timeout、256 KiB body 上限。HTML 在 inert template 中解析，仅保留有限结构元素/文本，无属性、外部资源、脚本、表单、SVG、iframe；sandbox iframe 与 CSP default-src none，无宿主网络监听或外网代理。临时 Python TCPServer 只绑定 Guest loopback、随机标记区分已有服务，显式启动停止、Guest 退出/磁盘故障时取消；实际 HTTP 200、h1 内容、脚本被过滤、停止后 ECONNREFUSED。初始 http.server 由于启动/解析问题未成功，改用 TCPServer；未确认完整 DNS 根因。不是交互式 JS 应用代理、Service Worker 反向代理或完整 Web IDE。

## 08 · 质量与候选准备

- 审查实际 runtime generation / disk profile 回调、PTY 启动竞争、shutdown timer 清理、故障时 Demo/PCAP 清理。保持第 5 批故障检查点、原始磁盘隔离和恢复协议。
- 生产构建成功，主 JS 482.63 kB（gzip 134.34 kB），Monaco 仍延迟加载；现有大 chunk warning 未消除。构建文件 80 个、110,739,804 bytes（包括离线 APK），不等于页面初始传输。
- npm audit 默认镜像接口 404；显式 official npm registry 只读审计返回 0 已知 npm advisories（不覆盖 Alpine/内核或未披露漏洞）。npm run audit:candidate 验证 dist 新增 50 个 APK 的实际长度/摘要、Alpine image hash、TinyCC APK manifest，输出 artifacts/release-candidate/inventory.json、6 份上游许可/notice 文件；不是法律合规结论。完整镜像及 APK 对应源码/再分发义务仍需确认，当前不允许公开分发。
- Chromium/WebKit 独立实际启动/关机通过；Firefox Nightly headless 仍启动失败，未证实项目不兼容；真实 Safari、所有 GPU/系统组合未验证。
- 累计回归 19 passed (2.6m)，独立最终定向复验与耐久结果见下方补录。
- 未启用 BPF_SYSCALL/io_uring；第 5 批 musl wrapper 与 raw scheduler query 结论保持。

主要证据：artifacts/round6/{regression.log,final.log,soak.log,build-final.log,inventory.log,browsers.log,npm-audit-official.json,topology.png,course-zh.png,preview.png,genie.png}；未推送、合并、发布。开发候选不等于正式发行版本。

### 最终复验及冻结

- 最终构建后的定向回归：5 passed（36.7s），覆盖新增四项及既有桌面窗口回归；其中 GCC 安装后实际全盘备份被 128 MiB 上限拒绝（错误 `Disk exceeds the 128 MiB sparse backup memory budget`），没有假成功。安装前明确告知、建议独立 profile；大容量备份与恢复列为正式发布阻塞。
- 独立耐久：1 passed（5.2m），20 次真实 Guest shell 运行，累计 308041 ms，全部 exit 0，正常停止、刷新、重新启动、读取原文件内容并再次正常停止通过。耐久使用最终小幅 UI 调整前的运行时构建（运行时没有改变）；非小时级压力测试，也未验证突然断电。
- 累计独立用例 20 项（19 项常规回归 + 1 项耐久）；5 项最终定向是重复验证，不重复计数。仅冻结本地 V0.1 开发候选，正式发行仍需大盘备份、对应源码与许可义务、浏览器及更长耐久验收。
