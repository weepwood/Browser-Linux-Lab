import {buttonIcon,icon,type IconName} from './ui-icons';
import {chinese} from './i18n';
const bi=(zh:string,en:string)=>chinese?zh:en;
const labels:Record<string,[IconName,string,string,boolean?]>={
 explorer:['FolderTree','文件','Files',true],'terminal-toggle':['Terminal','终端','Terminal',true],demos:['FlaskConical','实验','Labs',true],course:['BookOpen','课程','Courses',true],observer:['Activity','系统','System',true],network:['Network','网络','Network',true],focus:['Maximize2','专注','Focus',true],
 palette:['Search','命令搜索','Command palette'],backup:['HardDrive','磁盘管理','Disk backups'],theme:['SunMoon','切换主题','Toggle theme'],refresh:['RefreshCw','刷新文件','Refresh files'],new:['FilePlus','新建文件','New file'],mkdir:['FolderPlus','新建文件夹','New folder'],rename:['Pencil','重命名','Rename'],import:['Upload','导入文件','Import'],export:['Download','导出文件','Export'],'copy-folder':['Copy','复制目录','Copy folder'],'content-search':['SearchCode','搜索内容','Search text'],
 split:['Columns2','拆分编辑器','Split editor'],save:['Save','保存','Save',true],run:['Play','运行','Run',true],cancel:['Square','停止执行','Cancel',true],start:['Power','启动 Linux','Start Linux',true],stop:['Square','关机','Shut down',true],reopen:['Plus','新建终端','New shell'],'close-shell':['X','关闭终端','Close shell'],clear:['Trash2','清空面板','Clear panel'],hide:['PanelBottomClose','隐藏面板','Hide panel'],
 'dock-system':['Monitor','运行状态','Runtime',true],'dock-history':['History','历史','History',true],'dock-settings':['Settings','设置','Settings',true],'maximize-info':['Maximize2','最大化系统窗口','Maximize system window'],'close-info':['Minus','最小化系统窗口','Minimize system window'],'history-snap':['PanelRight','历史窗口靠右','Snap history right'],'history-max':['Maximize2','最大化历史窗口','Maximize history'],'history-min':['Minus','最小化历史窗口','Minimize history'],'settings-min':['Minus','最小化设置','Minimize preferences'],
 'welcome-demos':['FlaskConical','实验中心','Experiment library',true],'welcome-course':['BookOpen','学习路线','Courses',true],'welcome-observer':['Activity','系统观察','System observer',true],
};
export const labRoutes:[string,IconName,string,string,string,string][]=[
 ['demo-observer','Activity','系统与性能','System & performance','进程、内存、调度与科学基准','Processes, memory, scheduling and benchmarks'],
 ['demo-network','Network','网络协议','Network protocols','拓扑、路由、PCAP 与 TCP 分析','Topology, routing, PCAP and TCP'],
 ['demo-storage','Database','数据库与存储','Database & storage','B+ 树、LSM、WAL 与故障恢复','B+ tree, LSM, WAL and recovery'],
 ['demo-math','Sigma','数学与算法','Mathematics','数值计算、概率、图算法与动态规划','Numerics, probability, graphs and DP'],
 ['demo-parameter','FlaskConical','参数化实验','Parameterized labs','预测、真实运行与误差比较','Predict, execute and compare'],
 ['demo-projects','Boxes','示例项目','Example projects','Python 与多文件 C 工程','Python and multi-file C projects'],
 ['web-preview','Globe','Web 应用预览','Web preview','Guest HTTP 回环与静态预览','Guest loopback HTTP and static preview'],
 ['labs','Code','全部实验源码','All lab sources','22 项系统实验的源码目录','Source catalog of 22 systems labs'],
];
export function decorateWorkbench(root:HTMLElement){
 for(const [id,[name,zh,en,visible]] of Object.entries(labels)){const b=root.querySelector<HTMLElement>('#'+id);if(b)buttonIcon(b,name,bi(zh,en),visible)}
 for(const b of root.querySelectorAll<HTMLButtonElement>('dialog .dialog-head button'))if(b.textContent?.trim()==='×')buttonIcon(b,'X',bi('关闭','Close'));
 const logo=root.querySelector('.logo');logo?.replaceChildren(icon('Terminal',18));
 for(const [id,name,zh,en,descZh,descEn] of labRoutes){const b=root.querySelector<HTMLButtonElement>('#'+id);if(!b)continue;b.className='lab-route';b.replaceChildren(icon(name,19));const content=document.createElement('span'),title=document.createElement('strong'),desc=document.createElement('small');title.textContent=bi(zh,en);desc.textContent=bi(descZh,descEn);content.append(title,desc);b.append(content,icon('ChevronRight',14));b.setAttribute('aria-label',bi(zh,en))}
}
export function fileIcon(directory:boolean,closed:boolean,name:string){return icon(directory?(closed?'Folder':'FolderOpen'):/\.(c|h|sh|py|js|ts|json)$/i.test(name)?'FileCode':'FileText',15)}
export function addModalBack(root:HTMLElement,ids:string[],back:()=>void){for(const id of ids){const d=root.querySelector<HTMLDialogElement>('#'+id),head=d?.querySelector('.dialog-head');if(!d||!head)continue;const b=document.createElement('button');b.className='lab-back';buttonIcon(b,'ArrowLeft',bi('返回实验中心','Back to labs'));b.onclick=()=>{d.close();back()};head.prepend(b)}}
