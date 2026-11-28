// Piecewise affine deformation of actual DOM content, not a clipped rectangle.
// Only small built-in utility windows. No application iframe, canvas or live editor
// is copied. Ghosts are inert, bounded and removed at every cancellation.
type R=readonly [number,number,number,number,number];
const ROWS=24;
const svgNS='http://www.w3.org/2000/svg';
const iconTags=new Set(['svg','path','circle','rect','line','polyline','polygon','ellipse','g']);
const iconAttrs=new Set(['viewBox','width','height','fill','stroke','stroke-width','stroke-linecap','stroke-linejoin','d','cx','cy','r','rx','ry','x','y','x1','x2','y1','y2','points','transform']);
function copyIcon(source:SVGElement):SVGElement{
 if(!iconTags.has(source.localName))throw Error('Unsupported icon geometry');
 const el=document.createElementNS(svgNS,source.localName);
 for(const a of source.attributes)if(iconAttrs.has(a.name)){
  if(/url\s*\(/i.test(a.value))throw Error('External icon paint refused');
  el.setAttribute(a.name,a.value);
 }
 for(const child of source.children){if(!(child instanceof SVGElement))throw Error('Unsupported icon content');el.append(copyIcon(child))}
 return el;
}

const props=['display','box-sizing','flex-direction','flex','align-items','justify-content','gap','padding','margin','border','border-radius','background','color','font','line-height','letter-spacing','white-space','overflow','overflow-wrap','text-align','min-height','max-height','min-width','max-width','width','height','position','top','right','bottom','left','opacity'];
export class GenieMesh{
 private root:HTMLDivElement;
 private strips:HTMLDivElement[]=[];
 private width:number;
 private height:number;
 constructor(el:HTMLDialogElement,base:R){
  if(el.querySelector('iframe,canvas,video,img,svg:not(.ui-icon)')||el.querySelectorAll('*').length>160||base[2]<1||base[3]<1)throw Error('Window not eligible for DOM mesh');
  this.width=base[2];this.height=base[3];
  const template=document.createElement('div');
  const copy=(from:HTMLElement,to:HTMLElement)=>{
   const computed=getComputedStyle(from);for(const key of props)to.style.setProperty(key,computed.getPropertyValue(key));
   for(const child of from.childNodes){
    if(child.nodeType===Node.TEXT_NODE){to.append(document.createTextNode(child.textContent??''));continue}
    if(child instanceof SVGElement&&child.matches('svg.ui-icon')){
     const safe=copyIcon(child);safe.setAttribute('aria-hidden','true');const style=getComputedStyle(child);safe.style.width=style.width;safe.style.height=style.height;safe.style.color=style.color;safe.style.flexShrink=style.flexShrink;to.append(safe);continue;
    }
    if(!(child instanceof HTMLElement)||child.hidden)continue;
    // All content is represented by inert elements; select displays its selected value.
    const next=document.createElement(child.tagName==='PRE'?'pre':child.tagName==='LABEL'?'div':'span');
    if(child instanceof HTMLSelectElement){next.textContent=child.selectedOptions[0]?.textContent??child.value;const style=getComputedStyle(child);for(const key of props)next.style.setProperty(key,style.getPropertyValue(key))}
    else copy(child,next);
    to.append(next)
   }
  };
  copy(el,template);
  Object.assign(template.style,{display:'flex',flexDirection:'column',position:'absolute',width:this.width+'px',height:this.height+'px',maxWidth:'none',maxHeight:'none',left:'0',right:'auto',bottom:'auto',margin:'0',opacity:'1',transform:'none',overflow:'hidden'});
  this.root=document.createElement('div');this.root.className='genie-mesh';this.root.dataset.genieStrips=String(ROWS);this.root.setAttribute('aria-hidden','true');this.root.inert=true;
  Object.assign(this.root.style,{position:'fixed',left:'0',top:'0',width:'0',height:'0',pointerEvents:'none',zIndex:getComputedStyle(el).zIndex});
  const step=this.height/ROWS;
  for(let i=0;i<ROWS;i++){const strip=document.createElement('div'),content=template.cloneNode(true) as HTMLElement;Object.assign(strip.style,{position:'absolute',width:this.width+'px',height:(step+.35)+'px',overflow:'hidden',transformOrigin:'top left',pointerEvents:'none'});content.style.top=(-i*step)+'px';strip.append(content);this.root.append(strip);this.strips.push(strip)}
  document.body.append(this.root)
 }
 matches(base:R){return Math.abs(base[2]-this.width)<.5&&Math.abs(base[3]-this.height)<.5}
 draw(p:R,tile:DOMRect){
  const opacity=Math.max(0,Math.min(1,p[4])),warp=Math.sin(Math.PI*(1-opacity))*.65,sy=Math.max(.015,p[3]/this.height),step=this.height/ROWS;
  const middle=p[0]+p[2]/2,tileX=tile.left+tile.width/2;
  for(let i=0;i<ROWS;i++){const y=(i+.5)/ROWS,curve=y*y*(3-2*y),sx=Math.max(.015,p[2]/this.width*(1-warp*curve*.75)),cx=middle+(tileX-middle)*warp*curve;
   const x=cx-this.width*sx/2,top=p[1]+i*step*sy;this.strips[i].style.transform='translate3d('+x+'px,'+top+'px,0) scale('+sx+','+sy+')'}
  this.root.style.opacity=String(Math.min(1,opacity*1.3))
 }
 remove(){this.root.remove();this.strips=[]}
}
