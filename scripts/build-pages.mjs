import {cp,mkdir,readdir,stat,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {spawnSync} from 'node:child_process';
const r=spawnSync(process.execPath,['node_modules/vite/bin/vite.js','build','--mode','pages','--outDir','dist-pages'],{stdio:'inherit'});if(r.status!==0)process.exit(r.status??1);
await cp('public/pages-isolation.js','dist-pages/pages-isolation.js');
await cp('public/favicon.svg','dist-pages/favicon.svg');
await mkdir('dist-pages/licenses',{recursive:true});
for(const p of ['monaco-editor','@xterm/xterm','@xterm/addon-fit','unkernel','lucide','marked','dompurify','@vscode/diff']){
 const base=join('node_modules',p);let count=0;
 for(const name of await readdir(base)){if(!/^(license|notice|third-party)/i.test(name))continue;const src=join(base,name);if((await stat(src)).isFile()){await cp(src,join('dist-pages/licenses',p.replaceAll('/','_')+'-'+name));count++}}
 if(!count)throw Error('Missing dependency notice '+p);
}
await writeFile('dist-pages/.nojekyll','');
for(const name of await readdir('dist-pages'))if(['images','toolchain','devtools'].includes(name))throw Error('Unreviewed binary assets in Pages output');
async function checkTree(dir){for(const entry of await readdir(dir,{withFileTypes:true})){const path=join(dir,entry.name);if(entry.isDirectory())await checkTree(path);else if(entry.isSymbolicLink()||/\.(wasm|apk|erofs|img|iso|tar|gz|xz|zip)$/i.test(entry.name))throw Error('Unreviewed asset '+path)}}
await checkTree('dist-pages');
console.log('Pages build: no Linux kernel, image or APK redistribution');
