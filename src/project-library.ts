export type Project={id:string;title:string;description:string;source:string;expected:string};
export const projects:Project[]=[
{id:'http',title:'HTTP Server',description:'回环 HTTP 服务、请求响应、临时端口及生命周期。',expected:'HTTP_PROJECT_OK',source:`from http.server import BaseHTTPRequestHandler
from socketserver import TCPServer
from threading import Thread
from urllib.request import urlopen
class Handler(BaseHTTPRequestHandler):
    def do_GET(self):
        body = b"hello linux"
        self.send_response(200)
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)
with TCPServer(("127.0.0.1", 0), Handler) as server:
    t = Thread(target=server.handle_request)
    t.start()
    try:
        with urlopen("http://127.0.0.1:%d/" % server.server_address[1], timeout=3) as r:
            assert r.status == 200 and r.read() == b"hello linux"
    finally:
        t.join(5)
print("HTTP_PROJECT_OK")
`},
{id:'tcp',title:'TCP Echo Server',description:'真实 TCP 连接、半关闭、字节流和回显验证。',expected:'TCP_PROJECT_OK',source:`import socket
from threading import Thread
with socket.socket() as server:
    server.bind(("127.0.0.1", 0))
    server.listen(1)
    server.settimeout(3)
    def echo():
        conn, _ = server.accept()
        with conn:
            conn.settimeout(3)
            while True:
                data = conn.recv(4096)
                if not data: break
                conn.sendall(data)
    t = Thread(target=echo)
    t.start()
    with socket.create_connection(server.getsockname(), timeout=3) as client:
        client.sendall(b"linux echo")
        client.shutdown(socket.SHUT_WR)
        result = b""
        while True:
            data = client.recv(4096)
            if not data: break
            result += data
    t.join(5)
    assert result == b"linux echo" and not t.is_alive()
print("TCP_PROJECT_OK")
`},
{id:'pool',title:'线程池',description:'使用标准库执行器分派任务、收集结果并验证归约。',expected:'POOL_PROJECT_OK',source:`from concurrent.futures import ThreadPoolExecutor
def work(n):
    return n*n
with ThreadPoolExecutor(max_workers=4) as pool:
    result = list(pool.map(work, range(1, 101)))
assert sum(result) == 338350
print("POOL_PROJECT_OK", sum(result))
`},
{id:'event',title:'事件循环',description:'selectors 驱动多个真实 socket 就绪事件。',expected:'EVENT_PROJECT_OK',source:`import selectors, socket
with selectors.DefaultSelector() as sel:
    pairs = [socket.socketpair() for _ in range(3)]
    try:
        for i, (reader, writer) in enumerate(pairs):
            reader.setblocking(False)
            sel.register(reader, selectors.EVENT_READ, i)
            writer.sendall(bytes([i]))
        seen = {}
        for key, mask in sel.select(timeout=3):
            seen[key.data] = key.fileobj.recv(1)[0]
        assert seen == {0:0, 1:1, 2:2}
        print("EVENT_PROJECT_OK", sorted(seen))
    finally:
        for a,b in pairs:
            a.close(); b.close()
`},
{id:'queue',title:'有界生产者消费者',description:'有界队列、阻塞背压、任务完成计数与退出哨兵。',expected:'QUEUE_PROJECT_OK',source:`from queue import Queue
from threading import Thread
q = Queue(maxsize=4)
results = []
def consumer():
    while True:
        item = q.get()
        try:
            if item is None: return
            results.append(item * item)
        finally:
            q.task_done()
t = Thread(target=consumer)
t.start()
for i in range(10): q.put(i)
q.put(None)
q.join()
t.join()
assert sum(results) == 285 and len(results) == 10
print("QUEUE_PROJECT_OK", sum(results))
`},
{id:'kv',title:'简易键值数据库',description:'JSON 文件存储、原子替换及重新打开；非事务数据库。',expected:'KV_PROJECT_OK',source:`import json, os, tempfile
from pathlib import Path
def store(path, data):
    fd, name = tempfile.mkstemp(dir=path.parent)
    try:
        with os.fdopen(fd, "w") as f:
            json.dump(data, f)
            f.flush()
            os.fsync(f.fileno())
        os.replace(name, path)
        d = os.open(path.parent, os.O_RDONLY)
        try: os.fsync(d)
        finally: os.close(d)
    finally:
        if os.path.exists(name): os.unlink(name)
with tempfile.TemporaryDirectory(prefix="bll-kv-") as directory:
    path = Path(directory) / "db.json"
    store(path, {"count":1})
    data = json.loads(path.read_text())
    data["count"] += 1
    store(path, data)
    assert json.loads(path.read_text()) == {"count":2}
print("KV_PROJECT_OK")
`}
];
