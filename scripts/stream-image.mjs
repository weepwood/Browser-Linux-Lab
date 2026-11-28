// Node-side bounded-memory BLLSTREAM2 codec for offline recovery copies.
import {open,stat} from 'node:fs/promises';
import {createHash} from 'node:crypto';
const MAGIC=Buffer.from('BLLSTREAM2\n'),BLOCK=4096,BATCH=256,SIZE=4*1024**3,MAX=SIZE/BLOCK;
const sha=(...parts)=>{const h=createHash('sha256');for(const p of parts)h.update(p);return h.digest()};
const u32=n=>{const b=Buffer.alloc(4);b.writeUInt32LE(n);return b};
async function writeAll(f,b,pos){let n=0;while(n<b.length){const r=await f.write(b,n,b.length-n,pos+n);if(!r.bytesWritten)throw Error('Short write');n+=r.bytesWritten}}
export async function unpackStream(source,target,offset){
 const f=await open(source,'r');let pos=0;const length=(await f.stat()).size;
 const read=async n=>{if(n<0||pos+n>length)throw Error('Truncated stream');const b=Buffer.alloc(n);let i=0;while(i<n){const r=await f.read(b,i,n-i,pos+i);if(!r.bytesRead)throw Error('Short read');i+=r.bytesRead}pos+=n;return b};
 try{
 const header=await read(MAGIC.length+8);if(!header.subarray(0,MAGIC.length).equals(MAGIC)||header.readUInt32LE(MAGIC.length)!==MAX)throw Error('Bad stream header');
 const total=header.readUInt32LE(MAGIC.length+4);if(total>MAX||length>SIZE+MAX*8+Math.ceil(MAX/BATCH)*40+100)throw Error('Bad stream geometry');
 let last=-1,done=0,chain=sha(header);
 while(done<total){const h=await read(8),count=h.readUInt32LE(0),size=h.readUInt32LE(4);if(count!==Math.min(BATCH,total-done)||size<count*8||size>count*(BLOCK+8))throw Error('Bad stream chunk');
 const payload=await read(size);chain=sha(chain,h,payload);if(!chain.equals(await read(32)))throw Error('Stream checksum mismatch');let i=0;
 for(let j=0;j<count;j++){if(i+8>size)throw Error('Truncated record');const k=payload.readUInt32LE(i),n=payload.readUInt32LE(i+4);i+=8;if(k<=last||k>=MAX||![0,BLOCK].includes(n)||i+n>size)throw Error('Bad stream record');last=k;if(n)await writeAll(target,payload.subarray(i,i+n),offset+k*BLOCK);i+=n}
 if(i!==size)throw Error('Trailing chunk data');done+=count;
 }if(!chain.equals(await read(32))||pos!==length)throw Error('Stream final checksum mismatch');return total;
 }finally{await f.close()}
}
export async function packStream(path,output,offset){
 const f=await open(path,'r');let out;const buf=Buffer.alloc(1024*1024);const keys=[];
 try{
 if((await f.stat()).size!==SIZE+offset)throw Error('Unexpected disk geometry');
 for(let pos=0;pos<SIZE;pos+=buf.length){const r=await f.read(buf,0,buf.length,offset+pos);if(r.bytesRead!==buf.length)throw Error('Short disk scan');for(let i=0;i<buf.length;i+=BLOCK)if(buf.subarray(i,i+BLOCK).some(v=>v!==0))keys.push((pos+i)/BLOCK)}
 out=await open(output,'wx');let cursor=0;const put=async b=>{await writeAll(out,b,cursor);cursor+=b.length};
 const header=Buffer.concat([MAGIC,u32(MAX),u32(keys.length)]);let chain=sha(header);await put(header);
 for(let i=0;i<keys.length;i+=BATCH){const group=keys.slice(i,i+BATCH),payload=Buffer.alloc(group.length*(BLOCK+8));for(let j=0;j<group.length;j++){const p=j*(BLOCK+8);payload.writeUInt32LE(group[j],p);payload.writeUInt32LE(BLOCK,p+4);const r=await f.read(payload,p+8,BLOCK,offset+group[j]*BLOCK);if(r.bytesRead!==BLOCK)throw Error('Short disk read')}
 const h=Buffer.concat([u32(group.length),u32(payload.length)]);chain=sha(chain,h,payload);await put(h);await put(payload);await put(chain)}
 await put(chain);await out.sync();return {blocks:keys.length,bytes:cursor};
 }finally{await out?.close();await f.close()}
}
