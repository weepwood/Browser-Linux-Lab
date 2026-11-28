// Local inspection only. This inventory does not certify redistribution rights.
import {readFile,writeFile,mkdir,readdir,stat,copyFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {join} from 'node:path';
const out='artifacts/release-candidate';
await mkdir(out,{recursive:true});
const sha=b=>createHash('sha256').update(b).digest('hex');
const lock=JSON.parse(await readFile('scripts/devtools-lock.json','utf8'));
const apks=[...new Map(Object.values(lock).flat().map(p=>[p.name,p])).values()];
for(const p of apks){
 const b=await readFile(join('dist/devtools',p.name));
 if(b.length!==p.size||sha(b)!==p.sha256)throw Error('Candidate APK mismatch: '+p.name);
 if(!/^[0-9a-f]{40}$/.test(p.sourceCommit)||!p.license||!p.origin)throw Error('Missing APK source metadata: '+p.name);
}
const image=await readFile('dist/images/alpine.img');
if(sha(image)!=='2b4d5ce3a4eaec57d772bce26d15647b1fd9fd48d52eeb2563b3a1bd66735115')throw Error('Alpine image mismatch');
const tiny=JSON.parse(await readFile('scripts/toolchain-lock.json','utf8'));
for(const p of tiny){const b=await readFile(join('dist/toolchain',p.name));if(b.length!==p.size||sha(b)!==p.sha256)throw Error('TinyCC APK mismatch: '+p.name)}
const pkg=JSON.parse(await readFile('package-lock.json','utf8'));
const dependencies=Object.entries(pkg.packages).filter(([path])=>path).map(([path,p])=>({path,version:p.version,license:p.license??null,integrity:p.integrity??null,dev:!!p.dev,optional:!!p.optional}));
const files=[];
async function walk(dir){for(const entry of (await readdir(dir,{withFileTypes:true})).sort((a,b)=>a.name.localeCompare(b.name))){const p=join(dir,entry.name);if(entry.isDirectory())await walk(p);else if(entry.isFile()){const b=await readFile(p);files.push({path:p.slice(5),bytes:b.length,sha256:sha(b)})}}}
await walk('dist');
const notices=[];
for(const name of ['unkernel','monaco-editor','@xterm/xterm','@xterm/addon-fit','lucide','marked','dompurify','@vscode/diff']){
 const base=join('node_modules',name),names=await readdir(base);
 for(const n of names.filter(n=>/^(license|third-party|notice)/i.test(n))){const p=join(base,n);if(!(await stat(p)).isFile())continue;const target=name.replaceAll('/','_')+'-'+n;await copyFile(p,join(out,target));notices.push({package:name,path:target})}
}
await writeFile(join(out,'inventory.json'),JSON.stringify({scope:'local candidate only; not a license clearance or production SBOM',dependencies,apks,tinycc:tiny,files,notices,blockers:['Corresponding source and redistribution terms for all binaries not yet independently verified','Browser compatibility beyond verified browsers incomplete','Legacy 128 MiB limit and browsers without native stream file picker remain; detached streamed recovery verified separately']},null,2)+'\n');
console.log('inventory:',files.length,'files;',files.reduce((a,f)=>a+f.bytes,0),'bytes;',apks.length,'development APKs;',notices.length,'license notices');
