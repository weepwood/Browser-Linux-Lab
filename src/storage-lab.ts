import type {Runtime} from './runtime';
export const storageSource=String.raw`import os,sys,tempfile,json,bisect,zlib,struct,subprocess
# B+ tree: data in linked leaves, internal separator keys are right-child minima.
class Node:
 def __init__(self,leaf=True):
  self.leaf=leaf; self.keys=[]; self.values=[]; self.children=[]; self.next=None
class Tree:
 def __init__(self): self.root=Node()
 def insert(self,k,v):
  def rec(n):
   if n.leaf:
    i=bisect.bisect_left(n.keys,k)
    if i<len(n.keys) and n.keys[i]==k: n.values[i]=v; return
    n.keys.insert(i,k);n.values.insert(i,v)
    if len(n.keys)<=3:return
    r=Node();r.keys=n.keys[2:];r.values=n.values[2:];n.keys=n.keys[:2];n.values=n.values[:2];r.next=n.next;n.next=r;return r.keys[0],r
   i=bisect.bisect_right(n.keys,k);s=rec(n.children[i])
   if not s:return
   key,r=s;n.keys.insert(i,key);n.children.insert(i+1,r)
   if len(n.keys)<=3:return
   r=Node(False);mid=n.keys[2];r.keys=n.keys[3:];r.children=n.children[3:];n.keys=n.keys[:2];n.children=n.children[:3];return mid,r
  s=rec(self.root)
  if s:
   r=Node(False);r.keys=[s[0]];r.children=[self.root,s[1]];self.root=r
 def get(self,k):
  n=self.root
  while not n.leaf:n=n.children[bisect.bisect_right(n.keys,k)]
  i=bisect.bisect_left(n.keys,k);return n.values[i] if i<len(n.keys) and n.keys[i]==k else None
 def items(self):
  n=self.root
  while not n.leaf:n=n.children[0]
  while n:
   yield from zip(n.keys,n.values);n=n.next
 def levels(self):
  rows=[];level=[self.root]
  while level:
   rows.append([n.keys for n in level]);level=[c for n in level for c in n.children]
  return rows
def syncdir(path):
 fd=os.open(path,os.O_RDONLY);os.fsync(fd);os.close(fd)
def write_run(path,values):
 tmp=path+'.tmp'
 with open(tmp,'w') as f:
  json.dump(sorted(values.items()),f);f.flush();os.fsync(f.fileno())
 os.replace(tmp,path);syncdir(os.path.dirname(path))
def read_run(path):
 with open(path) as f:return dict(json.load(f))
def frame(value):
 body=json.dumps(value,separators=(',',':')).encode()
 return struct.pack('<II',len(body),zlib.crc32(body))+body
def recover(path):
 state={};pending={};torn=False
 with open(path,'rb') as f:
  while True:
   h=f.read(8)
   if not h:break
   if len(h)!=8:torn=True;break
   n,crc=struct.unpack('<II',h)
   if n>4096:raise ValueError('invalid length')
   body=f.read(n)
   if len(body)!=n:torn=True;break
   if zlib.crc32(body)!=crc:raise ValueError('checksum mismatch')
   r=json.loads(body)
   if r[0]=='put':pending.setdefault(r[1],{})[r[2]]=r[3]
   elif r[0]=='commit':state.update(pending.pop(r[1],{}))
   else:raise ValueError('unknown record')
 return state,torn
if len(sys.argv)>1 and sys.argv[1]=='fault':
 with open(sys.argv[2],'ab') as f:
  f.write(frame(['put',2,'a',99]));f.flush();os.fsync(f.fileno())
  if sys.argv[3]=='commit':f.write(frame(['commit',2]));f.flush();os.fsync(f.fileno())
  elif sys.argv[3]=='torn':f.write(frame(['commit',2])[:5]);f.flush();os.fsync(f.fileno())
  os._exit(77)
with tempfile.TemporaryDirectory(prefix='bll-storage-') as d:
 tree=Tree();keys=[19,4,8,2,13,7,1,21,5,6,3,11,12,9,10,18,20,16,17,14,15]
 for k in keys:tree.insert(k,k*2)
 tree.insert(8,999);assert tree.get(8)==999 and tree.get(22)==None
 assert [k for k,v in tree.items()]==sorted(keys)
 assert all(tree.get(k)==(999 if k==8 else k*2) for k in keys)
 print('BPLUS_OK',json.dumps(tree.levels()),flush=True)
 # LSM sorted disk runs, newest run wins, None tombstone. Merge into new run.
 a=os.path.join(d,'run1');b=os.path.join(d,'run2');c=os.path.join(d,'compact')
 write_run(a,{1:10,2:20,3:30});write_run(b,{2:99,3:None,4:40})
 merged=read_run(a);merged.update(read_run(b));write_run(c,merged)
 assert read_run(c)=={1:10,2:99,3:None,4:40}
 print('LSM_OK',json.dumps(sorted(read_run(c).items())),flush=True)
 # Each case starts from identical committed WAL; child exits abruptly after fsync.
 for mode in ['uncommitted','torn','commit']:
  p=os.path.join(d,mode)
  with open(p,'wb') as f:
   f.write(frame(['put',1,'a',42])+frame(['commit',1]));f.flush();os.fsync(f.fileno())
  r=subprocess.run([sys.executable,__file__,'fault',p,mode],timeout=5)
  state,torn=recover(p)
  assert r.returncode==77 and state=={'a':99 if mode=='commit' else 42} and torn==(mode=='torn')
  print('WAL_CASE',mode,'exit',r.returncode,'value',state['a'],'torn',torn,flush=True)
 # Corruption is rejected rather than interpreted as committed data.
 p=os.path.join(d,'bad')
 with open(p,'wb') as f:
  b=bytearray(frame(['put',1,'a',42]));b[-1]^=1;f.write(b)
 try:recover(p)
 except ValueError as e:assert str(e)=='checksum mismatch';print('CORRUPTION_REJECTED',flush=True)
 else:raise AssertionError('corruption accepted')
print('STORAGE_LAB_OK')
`;
export async function storageLab(runtime:Runtime){
 runtime.assertWritable();const dir=(await runtime.checked('mktemp',['-d','/tmp/bll-storage-lab.XXXXXX'])).trim();if(!/^\/tmp\/bll-storage-lab\.[A-Za-z0-9]+$/.test(dir))throw Error('Invalid staging path');
 try{await runtime.checked('sh',['-c','cat > "$1"','stage',dir+'/lab.py'],{input:storageSource});return await runtime.checked('python3',[dir+'/lab.py'],{timeout:30000})}finally{await runtime.checked('rm',['-rf',dir]).catch(()=>{})}
}
export function renderStorage(root:HTMLElement,raw:string){
 root.replaceChildren();const m=raw.match(/^BPLUS_OK (.+)$/m);if(m){const tree=JSON.parse(m[1]) as number[][][];for(const [i,level] of tree.entries()){const row=document.createElement('div');row.className='bplus-level';row.setAttribute('aria-label','Level '+i);for(const node of level){const b=document.createElement('span');b.textContent=node.join(' | ');row.append(b)}root.append(row)}}const pre=document.createElement('pre');pre.textContent=raw;root.append(pre)
}
