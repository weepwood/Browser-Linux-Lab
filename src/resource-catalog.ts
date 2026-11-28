import {labs as basic} from './labs';
import {advancedLabs} from './advanced-labs';
import {deepLabs} from './deep-labs';
import {prerequisites} from './course-zh';
import {demoCatalog} from './demo-catalog';
import {projects} from './project-library';
import {cProjects} from './c-projects';
export const labs=[...basic,...advancedLabs,...deepLabs];
export const demos=demoCatalog(labs);
export {projects,cProjects};
export const resources=[
 ...labs.map(x=>({id:'lab:'+x.id,kind:'course/source',title:x.title,requires:'c',expected:x.expected,route:'sources',lesson:x.id,prerequisites:prerequisites[x.id]??[]})),
 ...demos.map(x=>({id:'demo:'+x.id,kind:'demo',title:x.title,requires:x.requires,expected:x.expected,route:'experiments',lesson:x.id.startsWith('c-')?x.id.slice(2):undefined})),
 ...projects.map(x=>({id:'python:'+x.id,kind:'project',title:x.title,requires:'python',expected:x.expected,route:'projects'})),
 ...cProjects.map(x=>({id:'c:'+x.id,kind:'project',title:x.title,requires:'c',expected:x.expected,route:'projects'}))
];

export type ResourceCapability={writable:boolean;busy:boolean;c:boolean;python:boolean};
export function canExecute(requirement:string,state:ResourceCapability){return state.writable&&!state.busy&&(requirement==='shell'||requirement==='c'&&state.c||requirement==='python'&&state.python)}
export function relatedLesson(id:string){const resource=resources.find(r=>r.id==='demo:'+id);return resource&&'lesson' in resource&&typeof resource.lesson==='string'?resource.lesson:undefined}
