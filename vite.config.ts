import {defineConfig} from 'vite'
const headers={'Cross-Origin-Opener-Policy':'same-origin','Cross-Origin-Embedder-Policy':'require-corp'}
const sdk='https://cdn.jsdelivr.net/npm/unkernel@0.2.0-261127-3b71fa5/dist/web.mjs'
export default defineConfig(({mode})=>{
 const pages=mode==='pages';
 return {base:pages?'/Browser-Linux-Lab/':'/',publicDir:pages?false:'public',
 server:{headers},preview:{headers:pages?{}:headers},optimizeDeps:{exclude:['unkernel/web']},worker:{format:'es'},
 plugins:pages?[{name:'external-upstream-runtime',enforce:'pre',resolveId(id){if(id==='unkernel/web')return {id:sdk,external:true}}}]:[],
 }
})
