# UI 与产品体验第三批

基线 3e12ffc。参考 UI-Vault DESIGN.md 与已有窗口弹簧/GenieMesh；不新增无关实验，不访问用户原始浏览器磁盘。真实运行、恢复故障均在独立浏览器 context。仅本地中文提交。

## 01 专业页面
- 协议分析器从单行长文本改为六列报文列表（序号、相对时间、节点、源目标、协议/标志、捕获长度），保留原标签及原始证据；节点与文本组合筛选、匹配数量、键盘上下/Home/End 选择、筛选后保留仍匹配的选中包。字段/Hex 共享可调整分割器；原重组边界不变。真实 TCP 44 帧、Client 11 帧、实际高亮 3 字节并重组 lab。
- 系统观察器增加有边界的进程、线程及 RSS 可读数量汇总，明确不是宿主进程数据；进程选中样式、内存字段表及可调进程/详情面板。截图实际 36 进程/36 线程、8/36 RSS 可读（单次观察，不是固定值）。
- 数学结果展示实际值、参考、实验误差、预测误差及适用的理论标准误；可查看原始数值表（String 保留 Guest JSON 数值的 JS 表示）；保留图形和理论。积分 N=32，实际 0.74676425、参考 0.74682413。无额外模拟。

## 02 公共组件
workbench-components.ts：原生 DOM element、工具按钮/工具栏、通用键盘 tab、语义表格、指标列表、键盘及指针分割器。实际复用于网络、系统及数学工作区；分割器 30–70% 有界、记忆宽度、窄屏堆叠；不引入重复框架，仍使用现有 Lucide。未建设完整菜单/虚拟表格库；现有原生菜单、命令面板保留。

## 03 资源与操作
resource-catalog.ts 汇集原 22 实验、10 快速演示、6 Python 和 5 C 项目，命名空间 ID 防冲突，课程与源码共享同一数组，保留各自真实预期和原依赖。4 个 C 演示提供相关课程直达，项目和演示运行复用能力门禁；未改变源文件生成或覆盖语义。TaskGate 统一串行操作拥有者、开始时间/当前标签、错误反馈，保留现有 UI busy 镜像；不冒充后台队列。全局取消只在真实 runAbort 存在且实验页可见时显示，绑定已有 AbortController，不声称任意磁盘/工具链操作可取消。运行中锁定相关数学/参数/基准输入和拓扑配置，避免结果参数漂移；拓扑编辑器内部表单还需更细粒度治理。原盘保护与 guard 不放宽。

## 04 动效
ExtentMotion 取代侧栏/终端的固定 180ms extent WAAPI，临界阻尼近似 spring，4ms 上限积分子步，重定向继承当前 extent 和速度，单元素一个 RAF；结束清理临时样式，减少动效或文档隐藏时直接完成。真实连续反向三次及最终宽度测试通过，不代表定量证明所有帧率或速度误差。导航指示器共享实际位置过渡；原 WindowRegistry 与 GenieMesh 不重写，无新的 GPU 变形保证。

## 05 架构与性能
拆出 research-actions、task-gate、resource-catalog、extent-motion 与公共组件，main.ts 仍协调 IDE、Guest 与路由；不机械重写框架。packet-inspector、benchmark、scientific-benchmark、advanced-observation 改真实按操作动态 import；最终构建主 JS 597.67 kB/gzip 176.36 kB，对比上轮 606.88/179.52 kB，主 chunk 降 9.21 kB（约 1.5%），未测首屏时延，不能推断总资源同幅减少；大 chunk 提示仍在。现有 Monaco 懒加载保留。尚未全部按域拆分或懒加载数学/存储源码和项目数据。

## 06 验收
- ui3-test.log 8/8（50.0s）：真实 TCP、存储、四数学、进程/采样、编辑器/PTY/排他、原盘隔离故障 592 块不变、导航、未保存源码、侧栏。
- ui3-final.log 4/4（41.6s）：最后研究模块提取、资源关联、真实十演示、分割器/快速反转、TCP 节点筛选与选择保持/字段高亮、数学与系统回归。两轮合计 10 个独立用例至少通过一次（重叠两项），不是最终全量套件。新增测试未删除原业务断言。
- ui3-cross-browser.log：Chromium 和 Playwright WebKit 各通过十个页面直达、真实启动、PID1、正常关机、浅色主题；Firefox Nightly 进程在加载页面前启动失败，日志 Could not find profile folder，未修改系统策略。不是原生 Safari 认证。脚本 scripts/check-workspaces.mjs 对任何失败返回非零。
- 本地及 Pages 最终构建通过。未重新跑全部历史用例、小时级耐久、完整 WCAG/移动触屏/许可审查，不宣称 V0.1 已准入。原安全边界、Pages 资源分发限制不变。
- 实拍：artifacts/ui3-packets.png、deep-math-integral.png、research-observer.png、ui3-mobile-observer.png、ui3-chromium-observer.png、ui3-webkit-observer.png 及两个 light 截图。已检查协议/数学/系统关键实拍；协议页滚动后顶部仍可进一步紧凑，低宽度表格水平滚动保留。
