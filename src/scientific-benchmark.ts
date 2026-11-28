import type {Runtime} from './runtime';
const code=String.raw`#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <time.h>
static uint64_t comparisons;
static int cmp(const void*a,const void*b){comparisons++;uint32_t x=*(const uint32_t*)a,y=*(const uint32_t*)b;return (x>y)-(x<y);}
static double clockms(void){struct timespec t;if(clock_gettime(CLOCK_MONOTONIC,&t))exit(2);return t.tv_sec*1000.0+t.tv_nsec/1e6;}
int main(void){for(int n=1000;n<=4000;n*=2){uint32_t *input=malloc(n*4),*a=malloc(n*4);if(!input||!a)return 3;
 uint32_t seed=123;for(int i=0;i<n;i++){seed=seed*1664525u+1013904223u;input[i]=seed;}
 for(int round=-1;round<5;round++){for(int order=0;order<2;order++){int alg=(order+(round+1)%2)%2;memcpy(a,input,n*4);comparisons=0;double t=clockms();
 if(!alg)qsort(a,n,4,cmp);else for(int i=1;i<n;i++){uint32_t v=a[i];int j=i;while(j>0){comparisons++;if(a[j-1]<=v)break;a[j]=a[j-1];j--;}a[j]=v;}
 double ms=clockms()-t;for(int i=1;i<n;i++)if(a[i]<a[i-1])return 4;if(round>=0)printf("%d,%d,%d,%.6f,%llu\n",n,round,alg,ms,(unsigned long long)comparisons);
 }}free(input);free(a);}return 0;}
`;
export async function scientific(runtime:Runtime){
 runtime.assertWritable();const dir=(await runtime.checked('mktemp',['-d','/tmp/bll-science.XXXXXX'])).trim();if(!/^\/tmp\/bll-science\.[A-Za-z0-9]+$/.test(dir))throw Error('Invalid temp');
 try{await runtime.checked('sh',['-c','cat > "$1"','stage',dir+'/bench.c'],{input:code});return await runtime.checked('sh',['-c','set -eu; c=$(command -v cc || command -v gcc || command -v tcc); "$c" "$1/bench.c" -o "$1/bench"; "$1/bench"','science',dir],{timeout:60000})}
 finally{await runtime.checked('rm',['-rf',dir]).catch(()=>{})}
}
export function renderScience(root:HTMLElement,raw:string){
 const rows=raw.trim().split('\n').map(l=>l.split(',').map(Number));if(rows.length!==30||rows.some(r=>r.length!==5||r.some(x=>!Number.isFinite(x)||x<0))||new Set(rows.map(r=>r.slice(0,3).join(','))).size!==30)throw Error('Incomplete samples');
 root.replaceChildren();const table=document.createElement('table');table.className='science-table';const row=(cells:string[],head=false)=>{const tr=document.createElement('tr');for(const x of cells){const td=document.createElement(head?'th':'td');td.textContent=x;tr.append(td)}table.append(tr)};
 row(['算法','N','中位数 ms','均值 ± SD ms','比较次数'],true);
 for(const alg of [0,1]){const points:number[][]=[];for(const n of [1000,2000,4000]){const set=rows.filter(r=>r[0]===n&&r[2]===alg);if(set.length!==5)throw Error('Missing group');const times=set.map(r=>r[3]).sort((a,b)=>a-b),mean=times.reduce((a,b)=>a+b,0)/5,sd=Math.sqrt(times.reduce((a,b)=>a+(b-mean)**2,0)/4);const count=set[0][4];if(set.some(r=>r[4]!==count))throw Error('Non-reproducible comparisons');points.push([Math.log(n),Math.log(count)]);row([alg?'Insertion':'qsort',String(n),times[2].toFixed(3),mean.toFixed(3)+' ± '+sd.toFixed(3),String(count)])}
 const mx=points.reduce((s,p)=>s+p[0],0)/3,my=points.reduce((s,p)=>s+p[1],0)/3,slope=points.reduce((s,p)=>s+(p[0]-mx)*(p[1]-my),0)/points.reduce((s,p)=>s+(p[0]-mx)**2,0);row([alg?'Insertion':'qsort','log-log slope','—','—',slope.toFixed(3)])}
 root.append(table);
 const chart=document.createElement('div');chart.className='comparison-chart';const maximum=Math.max(...rows.map(r=>r[4]));
 for(const n of [1000,2000,4000]){const group=document.createElement('div');group.className='comparison-group';const h=document.createElement('strong');h.textContent='N='+n;group.append(h);for(const alg of [0,1]){const count=rows.find(r=>r[0]===n&&r[2]===alg)![4];const row=document.createElement('div');row.className='comparison-row';const label=document.createElement('span');label.textContent=alg?'Insertion':'qsort';const track=document.createElement('div'),bar=document.createElement('div');bar.className=alg?'insertion':'quick';bar.style.width=100*count/maximum+'%';track.append(bar);const value=document.createElement('code');value.textContent=String(count);row.append(label,track,value);group.append(row)}chart.append(group)}root.append(chart);const note=document.createElement('p');note.textContent='每组 1 次预热、5 次测量；固定种子、同一输入、交替顺序；样本标准差不是置信区间。斜率拟合比较次数，不是时间复杂度证明。';root.append(note);const d=document.createElement('details'),s=document.createElement('summary'),pre=document.createElement('pre');s.textContent='原始 CSV 数据';pre.textContent='N,round,algorithm,ms,comparisons\n'+raw;d.append(s,pre);root.append(d)
}
