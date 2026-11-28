import type {Runtime} from './runtime';
import {snapshot,details,samples,renderProcesses,renderDetails,renderSamples} from './system-observer';
import {mathLab,mathTheory,renderMath} from './math-lab';
import {storageLab,renderStorage,storageSource} from './storage-lab';
const $=<T extends HTMLElement=HTMLElement>(id:string)=>document.getElementById(id) as T;
const btn=(id:string)=>$<HTMLButtonElement>(id);
export function bindResearch(runtime:Runtime,guard:(fn:()=>Promise<void>)=>Promise<void>,selection:{get:()=>number|undefined;set:(pid:number|undefined)=>void}){
btn('observe-refresh').onclick=()=>void guard(async()=>{selection.set(undefined);$('observe-selected').textContent='尚未选择进程';$('process-detail').replaceChildren();$('process-samples').replaceChildren();const rows=await snapshot(runtime);renderProcesses($('process-tree'),rows,pid=>void guard(async()=>{selection.set(pid);$('observe-selected').textContent='PID '+pid;$('process-detail').replaceChildren();$('process-samples').replaceChildren();const vm=runtime.kernel,raw=await details(runtime,pid);if(vm!==runtime.kernel||runtime.diskError)throw Error('Guest changed');renderDetails($('process-detail'),raw)}));});
btn('observe-sample').onclick=()=>void guard(async()=>{const pid=selection.get();if(pid)renderSamples($('process-samples'),await samples(runtime,pid))});
btn('bench-run').onclick=()=>void guard(async()=>{$('bench-result').textContent='Running real Guest benchmark…';try{const {benchmark,renderBenchmark}=await import('./benchmark');renderBenchmark($('bench-result'),await benchmark(runtime,Number($<HTMLInputElement>('bench-n').value)))}catch(e){$('bench-result').textContent=String(e);throw e}});
$('storage-source').textContent=storageSource;
btn('storage-run').onclick=()=>void guard(async()=>{$('storage-result').textContent='运行真实 Guest 存储实验…';try{renderStorage($('storage-result'),await storageLab(runtime))}catch(e){$('storage-result').textContent=String(e);throw e}});
function mathRefresh(){$('math-principle').textContent=mathTheory[$<HTMLSelectElement>('math-kind').value];$('math-result').replaceChildren()}
$('math-kind').onchange=mathRefresh;$('math-n').oninput=mathRefresh;mathRefresh();
btn('math-run').onclick=()=>void guard(async()=>{const pred=$<HTMLInputElement>('math-prediction').value;if(!pred||!Number.isFinite(Number(pred)))throw Error('先填写预测数值');$('math-result').textContent='运行真实 Guest 数学实验…';try{renderMath($('math-result'),await mathLab(runtime,$<HTMLSelectElement>('math-kind').value,Number($<HTMLInputElement>('math-n').value)),Number(pred))}catch(e){$('math-result').textContent=String(e);throw e}});
btn('life-run').onclick=()=>void guard(async()=>{$('life-result').textContent='Running…';try{const {observeLifecycle}=await import('./advanced-observation');const raw=await observeLifecycle(runtime);$('life-result').textContent=raw;const root=$('life-visual');root.replaceChildren();for(const phase of ['before','after']){const row=document.createElement('div');row.className='page-grid';const label=document.createElement('span');label.textContent=phase==='before'?'写入前':'写入后';row.append(label);for(const m of raw.matchAll(/^PAGE (before|after) (\d+) present=([01]) swapped=([01])$/gm)){if(m[1]!==phase)continue;const cell=document.createElement('span');cell.className='page-cell';cell.dataset.present=m[3];cell.textContent=m[2]+':'+m[3];cell.title='present='+m[3]+' swapped='+m[4];row.append(cell)}root.append(row)}}catch(e){$('life-result').textContent=String(e);throw e}});
btn('science-run').onclick=()=>void guard(async()=>{$('science-result').textContent='Measuring…';try{const {scientific,renderScience}=await import('./scientific-benchmark');renderScience($('science-result'),await scientific(runtime))}catch(e){$('science-result').textContent=String(e);throw e}});

}
