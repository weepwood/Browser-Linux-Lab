import {icon} from './ui-icons';
type Tab={name:string;dirty:boolean};
export class EditorTabs{
 private nodes=new Map<string,{wrap:HTMLElement;button:HTMLButtonElement;close:HTMLButtonElement}>();
 constructor(private root:HTMLElement,private open:(name:string)=>void,private remove:(name:string)=>void){
 root.setAttribute('aria-label','Open documents');root.addEventListener('keydown',e=>{const tabs=[...root.querySelectorAll<HTMLButtonElement>('[role=tab]')],i=tabs.indexOf(document.activeElement as HTMLButtonElement);if(i<0)return;const n=e.key==='ArrowRight'?(i+1)%tabs.length:e.key==='ArrowLeft'?(i+tabs.length-1)%tabs.length:e.key==='Home'?0:e.key==='End'?tabs.length-1:-1;if(n>=0){e.preventDefault();tabs[n].focus()}});
 }
 render(tabs:Tab[],active:string|undefined,busy:boolean){
 const names=new Set(tabs.map(t=>t.name));for(const [name,n] of this.nodes)if(!names.has(name)){n.wrap.remove();this.nodes.delete(name)}
 for(const t of tabs){let n=this.nodes.get(t.name);if(!n){const wrap=document.createElement('span'),button=document.createElement('button'),close=document.createElement('button');button.setAttribute('role','tab');button.title=t.name;button.onclick=()=>this.open(t.name);close.append(icon('X',13));close.setAttribute('aria-label','Close tab '+t.name);close.onclick=()=>this.remove(t.name);wrap.append(button,close);this.root.append(wrap);n={wrap,button,close};this.nodes.set(t.name,n)}
 const selected=t.name===active,label=t.name.split('/').pop()+(t.dirty?' •':'');n.wrap.className='doc-tab'+(selected?' selected':'');n.button.setAttribute('aria-selected',String(selected));n.button.setAttribute('aria-label',t.name+(t.dirty?' •':''));n.button.tabIndex=selected?0:-1;if(n.button.textContent!==label)n.button.textContent=label;n.close.disabled=busy;n.button.setAttribute('aria-disabled',String(busy))}
 }
}
