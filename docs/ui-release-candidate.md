# UI 与产品体验最终收口 · V0.1 候选验收

基线 f44764f；实际 main 工作树仅 Browser-Linux-Lab。沿用现有设计令牌、Lucide、原生控件、Monaco、xterm、窗口及 Genie 实现，不新增无关实验。全部 Guest、文件、故障与恢复测试使用独立 Playwright 浏览器 context；不访问用户原始盘。未推送、合并或发布。

## 产品终审与修正

- 网络拓扑：运行期间锁定内部输入、选择、按钮、图形焦点（inert）及 JSON；写入口额外拒绝运行中变更。TCP 实际执行与草稿/ICMP 状态区分。关机及磁盘故障清除失效网络图、捕获、快照和导出入口。保留隔离网络权限，不新增宿主网络访问。
- 数学/参数：预测修改后清除旧结果；Math Guest 所有者及磁盘状态复核。预览端口/路径在操作中锁定。进程行在任务期间禁用，避免 UI 选中与实际 PID 不一致。
- IDE：EditorTabs 保持原 DOM 节点，仅更新选中、脏状态、名称和禁用属性；保留源模型与关闭确认、键盘方向键/Home/End；不反复创建状态图标和欢迎按钮。原运行/文件保护不放宽。
- 磁盘配置及备份入口统一实际离线可操作条件，忙时禁用。换盘清空上个盘的输出、日志、问题列表及既有实验结果，不自动覆盖文件。启动时 Pages 窄屏文件选择引导恢复。命令面板重复开启及已有模态保护。
- 导航指示器随视口调整；ExtentMotion 文档隐藏时释放 RAF 和临时布局状态。既有窗口/曲面变形不重新实现。
- 视觉：网络紧凑工具栏、滚动定位、字段/Hex 等高分栏；表格间距与数字密度、指标字体、标题行高、键盘分割器焦点。保留原生弹窗/命令面板及共享组件；未引入新的成熟菜单库或全面重写视觉系统。
- 资源：storage-lab 运行或源码展开时动态加载，继续保留 Monaco 与四个专业模块的懒加载。主 JS 597.67 → 596.36 kB，gzip 176.36 → 175.21 kB（最终 Genie 修复后）。仍有大 chunk 提示，不声称首屏时延或全资源下降。

## 发布制品与许可证

- 本地双构建均通过；inventory 88 个文件、110916124 字节（最终构建）、50 开发 APK，核验大小及 SHA-256、Alpine 镜像、TinyCC manifest，75 个锁定依赖均有许可元数据。保留 inventory.json 和制品哈希。
- Pages 增加 Monaco 运行时 marked（MIT）、DOMPurify（MPL-2.0 OR Apache-2.0）、@vscode/diff（MIT）共四份 notice，累计 11 份；缺 notice 时构建失败。递归扫描 Pages 输出，拒绝符号链接及 WASM/APK/ERofs/IMG/ISO/压缩归档。保留上游固定 SDK CDN 引用、用户选择本地镜像及工具包，不分发未审核内核/镜像/APK。
- 项目仓库本身尚无明确 LICENSE；未擅自为用户指定许可。Unkernel SDK 与 Linux 内核许可边界、所有 GPL/LGPL 组件精确对应源码及再分发义务尚未独立验证；清单不是合规认证，不授权分发本地完整制品。
- Pages 本地候选（4189 子路径）真实隔离、镜像缓存恢复、Pipeline exit 0、清缓存和 Guest 文件持久化通过，未部署线上。

## 浏览器、界面与耐久

- scripts/check-layouts.mjs：1440×900 / 390×844，IDE + 十专业页面，共 22 检查，通过；没有页面级横向溢出或有限命名启发式缺失、无捕获 pageerror。截图 artifacts/ui-final-layouts，另有 ui-final-light.png、ui-final-capture.png；不等同 WCAG 或全设备验证。
- Chromium 和 Playwright WebKit 各通过 10 路由、真实 Guest boot、PID 1、关机与浅色主题。Firefox Nightly 进程报 Could not find profile folder，独立 /tmp 配置目录复试仍失败，未加载项目页面，不修改系统安全策略。原生 Safari 未认证。
- 5 分钟真实 Guest 持久运行，20 次 sleep 15 + marker 执行成功，累计 308671ms，正常关机/刷新/重启及源码持久读取通过。并行独立浏览器上下文执行其他验收，不用于绝对性能基准。小时级/全天耐久仍未认证。

## 累计回归和最后修复

- 常规/历史/耐久共37个独立 Playwright 用例最终均有通过证据。初始全套运行因旧网络测试先操作隐藏阶段控件失败，调整为先进入拓扑再选 TCP，独立重试通过；初始跑完前11项中10项通过、1项失败，主动 SIGINT 后续套件以3 worker隔离执行余26项（包含重跑 round2），25/26通过。另5分钟耐久1/1。重复用例不重复计数。
- 唯一实际产品回归：引入 Lucide 后 GenieMesh 仍拒绝全部 SVG。保留拒绝任意 SVG/图片/视频/iframe/canvas 与节点上限；只复制内置 .ui-icon 的几何白名单及必要静态属性，不复制 ID、事件、引用、foreignObject、script、use 或任意活动内容。最终窗口专项 3/3（13.1s），实际24条片段、独立变换、图标存在、无不安全引用，反向切换后释放及 reduced-motion 通过。没有为通过测试取消原断言。最后修复后只重验受影响窗口/路由布局及构建，不宣称全部37用例同一最终制品一次通过。
- 120秒及60秒历史耐久、异常进程退出、旧格式恢复、独立恢复盘、流式大盘 GCC 恢复、错误校验及注入配额故障均通过；目标第300次写入失败时原盘592块哈希相同。运行中 ext4 仍可只读中止；故障隔离与脏编辑导出验证通过，不宣称原盘就地修复或大盘在线故障恢复。
- 最终本地/Pages 构建、制品清单、22布局检查及 Chromium/WebKit 工作台复验通过。详细原始日志 artifacts/ui-final-{all,network,remaining,soak,genie,mesh-fix,layout-last,browser-last,inventory-final,build-final,pages-final,pages-runtime}.log。Firefox/原生Safari、小时级耐久、完整许可证与故障大盘恢复仍为发布限制，不宣称正式发布准入。
