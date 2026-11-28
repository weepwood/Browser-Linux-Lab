import {fetchDistro} from 'unkernel/node';
import {createHash} from 'node:crypto';
import {mkdir,copyFile,readFile} from 'node:fs/promises';
await mkdir('public/images',{recursive:true});
const p=await fetchDistro('alpine',{onProgress:p=>{if(p.stage!=='download')console.log(p.stage,p.name)}});
if(createHash('sha256').update(await readFile(p)).digest('hex')!=='2b4d5ce3a4eaec57d772bce26d15647b1fd9fd48d52eeb2563b3a1bd66735115')throw Error('Pinned Alpine image hash mismatch');
await copyFile(p,'public/images/alpine.img');
console.log('Verified Alpine image ready');
