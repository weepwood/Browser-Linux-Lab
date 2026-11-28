export function inspectPcap(b:Uint8Array){
 if(b.length<24||b.length>256*1024)throw Error('PCAP size invalid');const v=new DataView(b.buffer,b.byteOffset,b.byteLength),magic=v.getUint32(0),little=magic===0xd4c3b2a1||magic===0x4d3cb2a1;
 if(!little&&magic!==0xa1b2c3d4&&magic!==0xa1b23c4d)throw Error('Not classic PCAP');const link=v.getUint32(20,little),frames:string[]=[];let pos=24;
 while(pos<b.length){if(pos+16>b.length||frames.length>=1000)throw Error('PCAP record limit');const n=v.getUint32(pos+8,little),orig=v.getUint32(pos+12,little);pos+=16;if(n>orig||pos+n>b.length)throw Error('Invalid record length');
 const p=b.subarray(pos,pos+n);let off=0,proto=0;if(link===1&&n>=14){off=14;proto=(p[12]<<8)|p[13]}else if(link===113&&n>=16){off=16;proto=(p[14]<<8)|p[15]}else if(link===276&&n>=20){off=20;proto=(p[0]<<8)|p[1]}
 let label='linktype '+link;if(proto===0x800&&n>=off+20){const ip=p.subarray(off),header=(ip[0]&15)*4;if(ip[0]>>4===4&&header>=20&&header<=ip.length){const a=(i:number)=>Array.from(ip.subarray(i,i+4)).join('.');label=a(12)+' → '+a(16)+' · '+({1:'ICMP',6:'TCP',17:'UDP'}[ip[9]]??'protocol '+ip[9]);const view=new DataView(ip.buffer,ip.byteOffset,ip.byteLength);label+=' · IPv4 IHL='+header+' total='+view.getUint16(2)+' TTL='+ip[8]+' ID='+view.getUint16(4)+' checksum=0x'+view.getUint16(10).toString(16).padStart(4,'0');if(ip[9]===1&&ip.length>=header+8)label+=' · ICMP type '+ip[header]+' code '+ip[header+1]+' id '+view.getUint16(header+4)+' seq '+view.getUint16(header+6)}}
 frames.push('#'+(frames.length+1)+' · '+n+'/'+orig+' bytes · '+label);pos+=n
 }return frames
}
