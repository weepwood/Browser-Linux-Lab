import {tabs,element} from './workbench-components';
import {chinese} from './i18n';
import {localAssetUsage} from './pages-assets';
const bi=(zh:string,en:string)=>chinese?zh:en;
const byId=(id:string)=>document.getElementById(id)!;
const format=(n:number)=>n===0?'0 B':n<1024*1024?(n/1024).toFixed(1)+' KiB':(n/1024/1024).toFixed(2)+' MiB';
export function bindSettings(){
 const body=byId('settings-window').querySelector<HTMLElement>('.window-body')!,general=element('section'),disk=element('section'),cache=element('section'),recovery=element('section');
 general.append(...body.childNodes);
 const appearance=element('div',undefined,'settings-actions');appearance.append(byId('theme'),byId('language'));general.prepend(element('h3',bi('外观与语言','Appearance & language')),appearance);

 const backup=byId('backup-dialog');disk.append(backup);
 const fault=byId('fault-actions');recovery.append(fault);
 const nav=element('div',undefined,'settings-tabs workspace-tabs');body.append(nav,general,disk,cache,recovery);
 const title=(s:string)=>element('h3',s);
 cache.append(title(bi('本地缓存','Local cache')),element('p',bi('仅清理本项目可重新获取的资源，不删除 Linux 磁盘、源码、课程记录或设置。','Remove only replaceable project assets. Linux disks, source files, learning records and settings are preserved.'),'muted'));
 const list=element('dl',undefined,'cache-usage');
 for(const [id,label] of [['cache-origin',bi('当前站点存储估计','Origin storage estimate')],['cache-image',bi('已记住的镜像','Remembered image')],['cache-memory',bi('当前页面引用的资源','Assets selected in this tab')]]){
  const row=element('div');const value=element('dd','—');value.id=id;row.append(element('dt',label),value);list.append(row)
 }
 cache.append(list,element('p',bi('站点估计可能包含同源其他应用和持久化磁盘；不是可清理容量。浏览器 HTTP 缓存由浏览器管理。','Origin estimate may include other same-origin apps and persistent disks; it is not reclaimable space. HTTP cache is managed by the browser.'),'muted'));
 const actions=element('div',undefined,'settings-actions'),refresh=element('button',bi('刷新统计','Refresh usage')),clear=element('button',bi('清理本地缓存','Clear local cache'),'primary');refresh.id='cache-refresh';clear.id='cache-clear';actions.append(refresh,clear);cache.append(actions);
 const status=element('p','', 'muted');status.id='cache-status';status.setAttribute('role','status');cache.append(status,element('p',bi('清理后，下次使用 Pages 需要重新选择镜像和离线 APK。请先关闭 Linux。','After clearing, select the image and offline APKs again on Pages. Shut down Linux first.'),'muted'));
 recovery.prepend(title(bi('故障恢复','Storage recovery')),element('p',bi('磁盘异常时在此导出检查点，先保存未确认编辑；结束故障会话前需确认备份。','Export a checkpoint during storage faults. Save unconfirmed edits before ending a faulted session.'),'muted'));
 const inactive=element('p',bi('当前没有运行中的存储故障。','No active storage fault.'),'muted');inactive.id='recovery-idle';recovery.append(inactive);
 const select=tabs(nav,'settings',bi('设置类别','Settings categories'),[['general',bi('通用','General'),general],['disk',bi('磁盘与备份','Disks'),disk],['cache',bi('本地缓存','Local cache'),cache],['recovery',bi('故障恢复','Recovery'),recovery]],'general');
 let generation=0;
 async function usage(){const own=++generation;try{const [assets,estimate]=await Promise.all([localAssetUsage(),navigator.storage?.estimate?.().catch(()=>undefined)]);if(own!==generation)return;
 byId('cache-origin').textContent=estimate?.usage===undefined?bi('不可用','Unavailable'):format(estimate.usage);
 byId('cache-image').textContent=assets.cacheAvailable?format(assets.cachedBytes):bi('不可用','Unavailable');
 byId('cache-memory').textContent=format(assets.selectedImageBytes+assets.selectedPackageBytes)+' · '+assets.selectedPackages+' APK';
 }catch(e){if(own===generation)status.textContent=String(e)}}
 refresh.onclick=()=>void usage();nav.addEventListener('click',()=>void usage());nav.addEventListener('keydown',()=>void usage());
 return {select,usage};
}
