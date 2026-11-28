import type {Workspace,Entry} from './workspace';
export interface Match {path:string;line:number;text:string}
export async function searchContent(workspace:Workspace,entries:Entry[],query:string){
 const matches:Match[]=[];let skipped=0,scanned=0,limited=false;
 const files=entries.filter(e=>!e.directory);
 for(const e of files){
  if(scanned>=200||matches.length>=300){limited=true;break}
  scanned++;let content:string;try{content=await workspace.read(e.path)}catch{skipped++;continue}
  const lines=content.split('\n');for(let i=0;i<lines.length;i++){if(lines[i].toLowerCase().includes(query.toLowerCase()))matches.push({path:e.path,line:i+1,text:lines[i].slice(0,180)});if(matches.length>=300){limited=true;break}}
 }
 return {matches,skipped,scanned,limited}
}
